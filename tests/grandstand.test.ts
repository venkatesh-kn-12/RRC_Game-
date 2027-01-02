import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { levels, standFiles, filesFor } from "../src/graphics";
import { CrowdEvents } from "../src/events";
import { Circuit, tracks } from "../sim/tracks";
import { planCircuit } from "../src/circuitKit";
import {
  fanRange,
  placeGrandstand,
  seatPlan,
  standReaction,
} from "../src/grandstand";

test("the seeded section has eight bases and no seats in the aisles", () => {
  const seats = seatPlan();
  assert.equal(seats.length, 8 * 340);
  assert.equal(new Set(seats.map((s) => s.actor)).size, 8);
  assert.equal(new Set(seats.map((s) => s.x + "/" + s.y)).size, seats.length);
  assert.deepEqual(
    seats.map((s) => s.actor),
    seatPlan().map((s) => s.actor),
  );
  for (const seat of seats) {
    assert.ok(Math.abs(((seat.x + 96) % 24) - 12) > 1.11, String(seat.x));
    assert.ok(seat.y >= 1.6 && seat.y < 6.11, String(seat.y));
  }
});

test("races share the selected track kit and mid-distance actors, the garage skips both", () => {
  for (const tier of levels) {
    const files = standFiles(tier);
    assert.equal(new Set(files).size, files.length);
    assert.equal(files.length, tier === "Low" ? 3 : 4);
    assert.ok(files.includes("spielberg-fans-low.glb"));
    for (const file of files) {
      assert.ok(filesFor(tier, true, false).includes(file));
      assert.ok(filesFor(tier, false, false).includes(file));
      assert.ok(!filesFor(tier, false, false, true, false).includes(file));
    }
    assert.deepEqual(
      [10, 32, 75].map((m) => fanRange(m * m, tier)),
      [0, 1, 2],
    );
  }
});

test("start, nearby passes and finish amplify crowd reactions", () => {
  const events = new CrowdEvents();
  const step = (t: number, pass = false, finished = false) =>
    events.step(t, 0, 0, 1, true, false, false, finished, pass);
  assert.equal(step(0), "start");
  assert.equal(standReaction(events.state, true), 1);
  assert.equal(step(6, true), "pass");
  assert.equal(standReaction(events.state, true), 1);
  assert.equal(standReaction(events.state, false), standReaction("idle", true));
  assert.equal(step(7, false, true), "finish");
  assert.equal(standReaction(events.state, true), 1);
});

test("compact buffers keep nearby spectators and use the animated atlas for small figures", () => {
  assert.deepEqual([8, 16, 30].map(m => fanRange(m * m, "Medium", 560)), [0, 1, 2]);
  assert.equal(fanRange(30 ** 2, "Medium", 1100), 1);
});

test("the distance batches keep one instance per occupied seat and respect density", () => {
  const parent = new T.Group();
  const geo = new T.BufferGeometry();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial());
  const actors = Array.from({ length: 8 }, () => new T.BufferGeometry());
  const section = placeGrandstand(
    parent,
    {
      bay: mesh,
      card: new T.Mesh(new T.BufferGeometry(), mesh.material),
      near: actors,
      middle: actors,
      tier: "Medium",
    },
    planCircuit(new Circuit(tracks[18])),
  );
  const camera = new T.PerspectiveCamera();
  const occupied = () =>
    section.audience.children.reduce(
      (n, batch) => n + (batch as T.InstancedMesh).count,
      0,
    );
  const cards = section.audience.children.at(-1) as T.InstancedMesh;
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, 20);
  camera.updateMatrixWorld();
  section.update(camera, 1, "idle", 100, false);
  assert.equal(cards.count, occupied());
  camera.lookAt(0, 2, -20);
  camera.updateMatrixWorld();
  section.update(camera, 1, "idle", 100, false);
  assert.ok(cards.count < occupied());
  for (const x of [0, 70, 175]) {
    camera.position.x = x;
    section.update(camera, 1, "idle", 100, false);
    assert.equal(occupied(), seatPlan().filter((s) => s.density < 93).length);
  }
  section.update(camera, 2, "jump", 0, true);
  assert.equal(section.audience.visible, false);
  section.update(camera, 3, "jump", 50, false);
  assert.equal(occupied(), seatPlan().filter((s) => s.density < 46.5).length);
  camera.position.x = 500;
  section.update(camera, 4, "idle", 100, false);
  assert.equal(section.audience.visible, false);
});
