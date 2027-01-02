import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { Circuit, tracks } from "../sim/tracks";
import { bankWeight, floodlights, lampIndices, lightStrip, selectBank } from "../src/night";
import { brakingSection, rubberRoad, rolledKerbs } from "../src/spielberg";

const track = new Circuit(tracks[18]);
const poles = lampIndices(track.path.length);
const banks = poles.map((i) => ({
  s: i * track.spacing,
  left: new T.Vector3(i, 10, -10),
  right: new T.Vector3(i, 10, 10),
}));

test("Spielberg light slots switch at zero intensity including the lap boundary and reverse", () => {
  assert.equal(poles.length, 90);
  for (const [i, bank] of banks.entries()) {
    const next = banks[i + 1]?.s ?? track.length;
    assert.equal(poles[i] % 2, 0);
    assert.equal(bankWeight(next - bank.s), 0);
    assert.equal(bankWeight(bank.s - next), 0);
    for (const offset of [-track.length, 0, track.length]) {
      assert.equal(selectBank(banks, track.length, bank.s + offset + .01), i);
      assert.equal(selectBank(banks, track.length, next + offset - .01), i);
    }
  }
});

test("Night keeps the fixed lamp layout on low settings and bounds dynamic lights", () => {
  for (const high of [false, true]) {
    const scene = new T.Scene();
    const update = floodlights(scene, banks, track.length, high);
    const lamps = scene.children.find((o) => o instanceof T.Points)!;
    const pool = scene.children.filter((o) => o instanceof T.PointLight);
    assert.equal(lamps.geometry.attributes.position.count, 2 * poles.length);
    assert.equal(pool.length, high ? 2 : 0);
    for (const s of [-1, 0, 27, 1300, track.length + 2]) {
      update(s, true);
      assert.ok(lamps.visible);
      if (high) assert.ok(pool.some((lamp) => lamp.intensity > 0));
      update(s, false);
      assert.equal(lamps.visible, false);
    }
  }
});

test("Baked pools alter colour only and join continuously across the Spielberg grid", () => {
  for (const kerb of [false, true]) {
    const mesh = kerb ? rolledKerbs(track) : rubberRoad(track, brakingSection(track)!.turn, true);
    const { color, position } = mesh.attributes;
    const before = position.array.slice();
    const oldColour = color.getX(0);
    lightStrip(mesh, track, poles, kerb);
    assert.deepEqual(position.array, before);
    assert.notEqual(color.getX(0), oldColour);
    assert.ok(color.array.every((x) => x >= 0 && Number.isFinite(x)));
    if (!kerb) {
      assert.ok(Math.abs(color.getX(0) - color.getX(color.count - 6)) < .00001);
      assert.ok(color.getX(0) > color.getX(36));
    }
    mesh.dispose();
  }
});
