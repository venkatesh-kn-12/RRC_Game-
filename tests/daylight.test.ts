import {
  customDefaults,
  chooseLevel,
  scaleLimit,
  profile,
  filesFor,
  levels,
  packBytes,
} from "../src/graphics";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { AutoScale, cuts, sampleMotion } from "../src/pacing";
import { clearPlan, featurePlan, hasSurfacePack } from "../src/daylight";
import { eveningSun, hasDaylight } from "../src/sunset";
import { rolledKerbs, rubberRoad, brakingSection } from "../src/spielberg";
import { Circuit, tracks } from "../sim/tracks";

test("Spielberg shares one daytime pack and keeps the low sun above the start straight", () => {
  assert.deepEqual(
    ["Clear", "Sunset", "Rain", "Night"].filter(hasDaylight),
    ["Clear", "Sunset"],
  );
  const t = new Circuit(tracks[18]);
  const yaw = t.at(0).yaw;
  const elevation = Math.asin(eveningSun.y) * 180 / Math.PI;
  assert.ok(Math.abs(eveningSun.length() - 1) < 1e-6);
  assert.ok(elevation > 6 && elevation < 14);
  const bearing = Math.atan2(eveningSun.z, eveningSun.x) - yaw;
  assert.ok(bearing > 0.15 && bearing < 0.6);
  for (const level of levels) {
    const files = (weather: string) =>
      filesFor(level, true, hasSurfacePack(weather));
    assert.deepEqual(files("Sunset"), files("Clear"));
    assert.ok(!files("Rain").some((f) => f.endsWith(".hdr")));
    assert.deepEqual(files("Night"), files("Clear"));
  }
});

test("slow-device fallback exhausts resolution before effects, then restores in reverse", () => {
  const state = new AutoScale(0.74, 0.74, 0.52);
  const slow = { frameMs: 27, cpuMs: 3, gpuMs: 23, budget: 1000 / 60 };
  const fast = { frameMs: 16.67, cpuMs: 3, gpuMs: 5, budget: 1000 / 60 };
  const disabled = () => cuts.filter((k) => !state.enabled(k));
  assert.deepEqual(cuts, [
    "reflections",
    "atmosphere",
    "shadows",
    "particles",
    "vegetation",
  ]);
  const paths: number[] = [];
  for (const [window, n] of [
    [slow, 30],
    [fast, 60],
  ] as const)
    for (let i = 0; i < n; i++) {
      const before = state.stage;
      state.update(window);
      if (state.stage !== before) paths.push(state.stage);
      if (state.stage) assert.equal(state.scale, 0.52);
      assert.deepEqual(disabled(), cuts.slice(0, state.stage));
    }
  assert.deepEqual(paths, [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]);
  assert.equal(state.scale, 0.74);
});
test("manual levels stay fixed on a slow device, only Auto drops light effects", () => {
  const state = new AutoScale(1);
  assert.equal(clearPlan("High", "?fx=shadows").preview, false);
  for (const quality of levels) {
    const p = profile(
      { ...customDefaults, quality, frameTarget: "Display", motionBlur: false },
      "Low",
      true,
    );
    const plan = featurePlan(p, clearPlan(p.tier, ""), state);
    assert.equal(p.tier, quality);
    assert.equal(plan("surface"), p.high);
    assert.equal(plan("shadows"), p.high);
    assert.equal(plan("blur"), false);
    assert.equal(p.auto, false);
    assert.equal(p.bloom, quality === "Ultra");
    assert.ok(scaleLimit(p, 4096, 2160, 92, 8192) < 1);
  }
  const auto = profile(
    {
      ...customDefaults,
      quality: "Auto",
      frameTarget: "60",
      motionBlur: false,
    },
    "Ultra",
    false,
  );
  const plan = featurePlan(auto, clearPlan(auto.tier, ""), state);
  state.stage = 2;
  assert.equal(plan("reflection"), false);
  assert.equal(plan("haze"), false);
  assert.ok(plan("surface"));
  assert.ok(plan("shadows"));
  assert.equal(chooseLevel(20, false), "Low");
  assert.equal(chooseLevel(0.3, false), "Ultra");
  assert.equal(chooseLevel(0.3, true), "Medium");
});
test("level packs resolve exact file sizes and never pull the other texture sets", () => {
  let previous = 0;
  for (const quality of levels) {
    const files = filesFor(quality, true, true);
    assert.equal(
      files.filter((f) => f.startsWith("spielberg-clear")).length,
      1,
    );
    assert.equal(files.filter((f) => f.startsWith("spielberg-sun")).length, 1);
    const bytes = files.reduce(
      (sum, file) =>
        sum +
        readFileSync(new URL("../assets/" + file, import.meta.url)).length,
      0,
    );
    assert.equal(packBytes(files), bytes);
    assert.ok(bytes > previous);
    previous = bytes;
    assert.deepEqual(
      filesFor(quality, false, true),
      files.filter((f) => !/^spielberg-(near|far)/.test(f)),
    );
    assert.ok(!filesFor(quality, true, true, true, false).some((f) => f.startsWith("spielberg-")));
  }
});

test("opt-in road blur is available at every dry tier and follows the atmosphere cut", () => {
  for (const quality of levels) {
    const gfx = profile({ ...customDefaults, quality, frameTarget: "Display", motionBlur: true }, quality);
    const budget = new AutoScale(1);
    const enabled = featurePlan(gfx, clearPlan(quality, ""), budget);
    assert.equal(enabled("blur"), true, quality);
    budget.stage = cuts.indexOf("atmosphere") + 1;
    assert.equal(enabled("blur"), false, quality);
  }
});

test("240 Hz motion advances evenly at 60, 120 and 144 Hz, including over yaw wrap", () => {
  const h = 1 / 240;
  const car = (time: number) => ({
    x: time * 70,
    z: -time * 20,
    yaw: Math.atan2(Math.sin(3 + time), Math.cos(3 + time)),
    s: time * 73,
    d: time * 0.5,
  });
  for (const hz of [60, 120, 144]) {
    const out = car(0);
    let tick = 0,
      acc = 0;
    for (let i = 1; i <= hz * 3; i++) {
      acc += 1 / hz;
      while (acc >= h) {
        acc -= h;
        tick++;
      }
      const now = Object.freeze(car(tick * h)),
        previous = Object.freeze(car((tick - 1) * h));
      sampleMotion(out, previous, now, 1 - acc / h);
      const ref = car(i / hz - h);
      for (const k of ["x", "z", "s", "d"] as const)
        assert.ok(Math.abs(out[k] - ref[k]) < 1e-8);
      assert.ok(Math.abs(1 - Math.cos(out.yaw - ref.yaw)) < 1e-10);
    }
  }
});
test("Spielberg scans use compressed PBR textures and finite repeating strip coordinates", () => {
  const b = readFileSync(
    new URL("../assets/spielberg-clear.glb", import.meta.url),
  );
  const end = 20 + b.readUInt32LE(12);
  const glb = JSON.parse(b.subarray(20, end).toString());
  assert.ok(glb.extensionsUsed.includes("EXT_meshopt_compression"));
  assert.ok(glb.extensionsUsed.includes("KHR_texture_basisu"));
  assert.deepEqual(
    glb.nodes.map((n: { name: string }) => n.name),
    ["Asphalt030", "Clouds"],
  );
  assert.equal(glb.images.length, 4);
  for (const img of glb.images) {
    assert.equal(img.mimeType, "image/ktx2");
    const off = end + 8 + (glb.bufferViews[img.bufferView].byteOffset ?? 0);
    assert.ok([1024, 2048].includes(b.readUInt32LE(off + 20)));
    assert.ok(b.readUInt32LE(off + 40) > 1);
  }
  const t = new Circuit(tracks[18]);
  const geometry = rubberRoad(t, brakingSection(t)!.turn, true);
  const uv = geometry.attributes.uv;
  assert.equal(uv.getY(uv.count - 1), Math.round(t.length / 2.2));
  for (const geo of [rolledKerbs(t), geometry]) {
    const n = geo.attributes.position.count;
    for (const attr of Object.values(geo.attributes)) {
      assert.equal(attr.count, n);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(geo.index!.array.every((v) => v < n));
  }
});
