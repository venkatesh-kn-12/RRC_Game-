import { test } from "node:test";
import assert from "node:assert/strict";
import { AutoScale, FramePacer, maxScale } from "../src/pacing";
import { brakingSection, rubberRoad } from "../src/spielberg";
import { Circuit, tracks, barrierOffset } from "../sim/tracks";
import { readFileSync } from "node:fs";

test("render targets respect display cadence and never burst after stalls", () => {
  for (const [hz, mode, expected] of [
    [60, "120", 60],
    [120, "60", 60],
    [144, "90", 90],
    [144, "120", 120],
    [144, "Display", 144],
  ] as const) {
    const pace = new FramePacer(mode);
    let count = 0;
    for (let i = 0; i < hz * 5; i++) if (pace.due((i * 1000) / hz)) count++;
    assert.ok(Math.abs(count - expected * 5) <= 1, String(count));
    assert.ok(Math.abs(1000 / pace.budget - expected) < 0.1);
    assert.ok(pace.due(10000));
    if (mode !== "Display") assert.equal(pace.due(10001), false);
  }
});
test("auto scale follows sustained GPU pressure and recovers slowly", () => {
  const c = new AutoScale(1),
    budget = 1000 / 60;
  const busy = { budget, frameMs: 27, cpuMs: 3, gpuMs: 20 };
  const light = { budget, frameMs: 16.67, cpuMs: 4, gpuMs: 7 };
  assert.equal(c.update(busy), 1);
  assert.equal(c.update(light), 1);
  assert.equal(c.update(busy), 1);
  assert.equal(c.update(busy), 0.85);
  assert.equal(c.update(light), 0.85);
  for (let i = 0; i < 20; i++) c.update(light);
  assert.equal(c.scale, 1);
  for (let i = 0; i < 20; i++) c.update(busy);
  assert.equal(c.scale, 0.62);
  assert.equal(maxScale("High", 3, true), 1.25);
  assert.equal(maxScale("High", 3, false), 2);
});
test("a stable 60 Hz presentation interval does not hide GPU work above 8.3 ms", () => {
  const c = new AutoScale(1);
  const sample = { frameMs: 16.67, cpuMs: 4, gpuMs: 8.3, budget: 16.67 };
  for (let i = 0; i < 5; i++) assert.equal(c.update(sample), 1);
  assert.equal(c.update({...sample, gpuMs: 8.6}), 1);
  assert.ok(c.update({...sample, gpuMs: 8.7}) < 1);
});
test("CPU stalls and hidden-tab gaps cannot ratchet down image quality", () => {
  const c = new AutoScale(1);
  for (const gpuMs of [undefined, 6, 11])
    for (let i = 0; i < 9; i++) {
      assert.equal(
        c.update({ frameMs: 29, cpuMs: 21, gpuMs, budget: 16.67 }),
        1,
      );
      assert.equal(
        c.update({ frameMs: 420, cpuMs: 4, gpuMs, budget: 16.67 }),
        1,
      );
    }
});
test("a browser without timer queries can adapt in both directions", () => {
  const c = new AutoScale(0.77);
  for (const frameMs of [29, 29, ...Array(25).fill(16.67)]) {
    c.update({ frameMs, cpuMs: 5, gpuMs: undefined, budget: 16.67 });
    if (frameMs === 29 && c.scale !== 0.77) assert.equal(c.scale, 0.62);
  }
  assert.equal(c.scale, 0.77);
});
test("Spielberg brake boards stand outside the wall and match the turn-in distances", () => {
  const track = new Circuit(tracks[18]);
  const zone = brakingSection(track)!;
  assert.deepEqual(
    zone.markers.map((p) => zone.turn - p.s),
    [150, 100, 50],
  );
  for (const p of zone.markers) {
    const centre = track.at(p.s);
    assert.ok(
      Math.hypot(p.x - centre.x, p.z - centre.z) >
        track.data.width / 2 + barrierOffset(track.data),
    );
  }
  assert.equal(brakingSection(new Circuit(tracks[0])), undefined);
  const g = rubberRoad(track, zone.turn);
  const vertices = g.attributes.position;
  for (const n of g.index!.array) assert.ok(n < vertices.count);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  assert.equal(g.attributes.color.count, vertices.count);
  assert.ok(g.attributes.color.array.some((n) => n < 0.75));
  assert.equal(
    g.index!.count / 3,
    2 * (vertices.count - 2) - 2 * track.path.length,
  );
});
test("both marker levels share one instanced print with a compressed 1K map", () => {
  for (const level of ["near", "far"]) {
    const b = readFileSync(
      new URL("../assets/spielberg-" + level + ".glb", import.meta.url),
    );
    const end = 20 + b.readUInt32LE(12);
    const g = JSON.parse(b.subarray(20, end).toString());
    assert.equal(g.nodes[0].name, "BrakeBoard");
    assert.equal(g.meshes[0].primitives.length, 1);
    assert.ok(g.extensionsUsed.includes("EXT_meshopt_compression"));
    assert.ok(
      g.accessors[g.meshes[0].primitives[0].indices].count / 3 <=
        (level === "near" ? 4000 : 500),
    );
    assert.equal(g.images[0].mimeType, "image/ktx2");
    const offset =
      end + 8 + (g.bufferViews[g.images[0].bufferView].byteOffset ?? 0);
    assert.equal(b.readUInt32LE(offset + 20), 1024);
  }
});
