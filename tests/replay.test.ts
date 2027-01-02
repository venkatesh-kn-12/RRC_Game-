import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { grid } from "../sim/physics";
import { Circuit, tracks } from "../sim/tracks";
import { defaultGraphics } from "../src/graphics";
import { tyreSmoke } from "../src/tyreSmoke";
import { Replay, recordPose, replayHz, shots } from "../src/replay";

const t = new Circuit(tracks[18]);
const cars = [grid(t), grid(t, 1)];
const start = recordPose(cars[0]);
function row(s: number, d = 0) {
  const { x, z, yaw } = t.at(s, d);
  return { ...start, x, z, yaw, s, d, u: 30 };
}
function run() {
  return Array.from({ length: replayHz * 26 + 1 }, (_, i) => {
    const s = i * 2;
    const player = { ...row(s), hit: i >= 165 && i < 178 ? 0.95 : 0 };
    return [player, row(s + Math.max(-8, Math.min(8, (60 - i) * 0.6)), 3)];
  });
}

test("director selects a close pass, impact and finish, with bounded highlights", () => {
  const r = new Replay(run(), cars, 0, false);
  assert.deepEqual(
    r.events.map((e) => e.kind),
    ["Overtake", "Impact", "Finish"],
  );
  assert.ok(r.clips.reduce((sum, c) => sum + c.end - c.start, 0) <= 12.001);
  const seen = new Set<string>();
  for (let i = 0; i < 900 && r.advance(1 / 60); i++) {
    if (r.event) seen.add(r.event.kind + "/" + r.mode);
  }
  assert.deepEqual(
    [...seen],
    ["Overtake/Trackside", "Impact/Drone", "Finish/Trackside"],
  );
  assert.equal(r.advance(0.05), false);
  r.restart();
  assert.ok(r.advance(0.1));
  const retired = new Replay(run(), cars, 0, true);
  assert.ok(!retired.events.some((e) => e.kind === "Finish"));
});

test("pause, quarter speed, seek, heading wrap and recovery leave live cars untouched", () => {
  const snapshot = structuredClone(cars);
  const frames = run();
  frames[0][0].yaw = Math.PI - 0.04;
  frames[1][0].yaw = -Math.PI + 0.04;
  frames[2][0].x += 100;
  const r = new Replay(frames, cars, 0, true);
  r.seek(0);
  r.rate = 0.25;
  r.advance(2 / replayHz);
  assert.ok(Math.abs(r.cars[0].yaw - Math.PI) < 0.001);
  assert.equal(r.cars[0].s, 1);
  r.paused = true;
  r.advance(2);
  assert.equal(r.cars[0].s, 1);
  r.seek(1.5 / replayHz);
  assert.equal(r.cars[0].x, frames[1][0].x);
  r.seek(999);
  assert.equal(r.time, r.end);
  assert.deepEqual(cars, snapshot);
});

test("trackside holds its mount, pans, zooms and cuts after the car passes", () => {
  const r = new Replay(run(), cars, 0, true);
  const cam = new T.PerspectiveCamera(50, 16 / 9, 0.035, 2800);
  r.shot = "Trackside";
  r.seek(1.2);
  r.camera(t, cam);
  const eye = cam.position.clone(),
    angle = cam.quaternion.clone(),
    fov = cam.fov;
  r.seek(2.9);
  r.camera(t, cam);
  assert.ok(cam.position.equals(eye));
  assert.ok(cam.quaternion.angleTo(angle) > 0.01);
  assert.ok(cam.fov > fov);
  r.seek(4.5);
  r.camera(t, cam);
  assert.ok(cam.position.distanceTo(eye) > 45);
  for (const mode of shots) {
    r.shot = mode;
    const last = cam.position.clone();
    r.camera(t, cam);
    assert.ok(cam.projectionMatrix.elements.every(Number.isFinite));
    assert.ok(cam.position.toArray().every(Number.isFinite));
    if (mode === "Free") assert.ok(cam.position.equals(last));
    if (mode === "Drone")
      assert.ok(cam.position.y > t.elevation(r.cars[0].s) + 10);
  }
});

test("smoke scrubbing reconstructs a previous slide and clears it on a clean cut", () => {
  const frames = run();
  for (let i = 20; i < 55; i++) frames[i][0].smoke = 0xffff0000;
  const r = new Replay(frames, cars, 0, true);
  const camera = new T.PerspectiveCamera(50, 16 / 9, 0.035, 2800);
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  r.shot = "Drone";
  for (const [time, visible] of [
    [3, true],
    [10, false],
    [3, true],
  ] as const) {
    r.seek(time);
    r.camera(t, camera);
    r.rebuildSmoke(smoke, t, camera, false);
    assert.equal(
      smoke.update(
        0,
        r.cars,
        cars.map(() => ({ g: new T.Group() })),
        camera,
        false,
        r.smoke,
      ),
      visible,
    );
  }
  smoke.dispose();
});
