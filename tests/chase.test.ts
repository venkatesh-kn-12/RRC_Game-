import assert from "node:assert/strict";
import { test } from "node:test";
import { ChaseCamera } from "../src/chase";
import { angle, barrierOffset, Circuit, tracks } from "../sim/tracks";
import { grid, step, pilot, botSetup } from "../sim/physics";

const cfg = {
  chaseDistance: 6.8, chaseHeight: 2.4, chaseFov: 50, chaseShake: 0, lowMotion: false,
};
const t = new Circuit(tracks.find(data => data.venue?.name === "Spielberg")!);
const aspect = 16 / 9;

function pose(track: Circuit, s: number, d = 0, u = 0) {
  return { ...track.at(s, d), s, d, u };
}
function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-6, JSON.stringify({ actual, expected }));
}

test("spring follows the shortest yaw arc and settles independently of frame rate", () => {
  const car = pose(t, 0);
  const motion = grid(t);
  function follow(rate: number) {
    const rig = new ChaseCamera();
    rig.update(t, { ...car, yaw: Math.PI - .05 }, motion, cfg, 0, true, aspect);
    for (let i = 0; i < rate / 10; i++) {
      rig.update(t, { ...car, yaw: -Math.PI + .05, u: 90 }, motion, cfg, 1 / rate, false, aspect);
    }
    assert.ok(rig.eye.x > car.x);
    assert.ok(rig.fov > 50 && rig.fov < 56);
    return rig;
  }
  const a = follow(30), b = follow(120);
  close(a.eye.distanceTo(b.eye), 0);
  close(a.fov, b.fov);
});

test("distance, height and FOV reset on a camera cut, with bounded speed widening", () => {
  const rig = new ChaseCamera(), motion = grid(t), car = pose(t, 0);
  rig.update(t, car, motion, cfg, 0, true, aspect);
  close(Math.hypot(rig.eye.x - car.x, rig.eye.z - car.z), cfg.chaseDistance);
  close(rig.eye.y, cfg.chaseHeight);
  const custom = { ...cfg, chaseDistance: 8, chaseHeight: 3.2, chaseFov: 58 };
  rig.update(t, { ...car, u: 115 }, motion, custom, .01, true, aspect);
  close(rig.fov, 64);
  close(rig.eye.y, 3.2);
  close(Math.hypot(rig.eye.x - car.x, rig.eye.z - car.z), 8);
  rig.update(t, car, motion, custom, 0, true, .6);
  close(rig.fov, 77);
});

test("corner lead follows the bend, braking closes the gap and acceleration opens it", () => {
  const rig = new ChaseCamera(), motion = grid(t);
  const start = pose(t, 0, 0, 60);
  const distance = (ax: number) => {
    motion.ax = ax;
    rig.update(t, start, motion, cfg, 0, true, aspect);
    return Math.hypot(rig.eye.x - start.x, rig.eye.z - start.z);
  };
  assert.ok(distance(-27) < distance(0) && distance(0) < distance(12));
  const bend = pose(t, t.path.findIndex(p => p.k > .007) * t.spacing, 0, 60);
  rig.update(t, bend, motion, cfg, 0, true, aspect);
  const heading = Math.atan2(rig.focus.z - bend.z, rig.focus.x - bend.x);
  const change = angle(heading - bend.yaw);
  assert.ok(change > 0 && change <= .15, String(change));
});

test("vibration responds to kerbs and high speed, with hard off and reduced motion", () => {
  function vibration(speed: number, kerb: boolean, shake: number, reduced = false) {
    const rig = new ChaseCamera(), car = pose(t, 0, 0, speed), motion = grid(t);
    if (kerb) motion.wheels[2].surface = "kerb";
    const options = { ...cfg, chaseShake: shake, lowMotion: reduced };
    rig.update(t, car, motion, options, 0, true, aspect);
    const start = rig.eye.clone();
    rig.update(t, car, motion, options, .02, false, aspect);
    return start.distanceTo(rig.eye);
  }
  close(vibration(20, false, 100), 0);
  assert.ok(vibration(20, true, 100) > .01);
  assert.ok(vibration(92, false, 100) > .005);
  close(vibration(92, true, 0), 0);
  close(vibration(92, true, 100, true), 0);
});

test("the camera clears both walls and the banked surface across crests, spins and lap seams", () => {
  const rig = new ChaseCamera();
  for (const layout of tracks.filter(x =>
    x.type === "Oval" || ["Spielberg", "Zandvoort", "Suzuka"].includes(x.venue?.name ?? ""))) {
    const track = new Circuit(layout);
    const motion = grid(track);
    const wall = layout.width / 2 + barrierOffset(layout);
    const options = { ...cfg, chaseDistance: 10, chaseHeight: 1.3, chaseShake: 100 };
    for (let i = -1; i <= track.path.length; i += 3) {
      for (const side of [-1, 1]) {
        const car = pose(track, track.spacing * i, side * (wall - 1), 80);
        car.yaw += side * Math.sin(i * .43) * Math.PI;
        rig.update(track, car, motion, options, 1 / 60, true, aspect);
        const start = track.elevation(car.s) - car.d * Math.tan(track.bank(car.s)) + .8;
        for (let j = 1; j <= 12; j++) {
          const f = j / 12;
          const p = track.project(car.x + (rig.eye.x - car.x) * f, car.z + (rig.eye.z - car.z) * f, car.s);
          const clearance = start + f * (rig.eye.y - start) -
            (track.elevation(p.s) - p.d * Math.tan(track.bank(p.s)));
          if (Math.abs(p.d) > wall - .18 || clearance < .2)
            assert.fail(JSON.stringify({ track: layout.name, i, side, f, wall, d: p.d, clearance }));
        }
      }
    }
  }
});

test("240 Hz driven check keeps the view finite and leaves simulated state untouched", () => {
  const car = grid(t, 0, botSetup), rig = new ChaseCamera();
  const vehicles = [car];
  let topSpeed = 0;
  for (let tick = 0; tick < 240 * 32; tick++) {
    step(car, pilot(car, t, vehicles), t, botSetup);
    if (tick % 4) continue;
    const before = JSON.stringify(car);
    rig.update(t, car, car, { ...cfg, chaseShake: 35 }, 1 / 60, tick === 0, aspect);
    assert.equal(JSON.stringify(car), before);
    assert.ok(Number.isFinite(rig.eye.distanceTo(rig.focus)));
    assert.ok(rig.fov >= 50 && rig.fov <= 56.001, String(rig.fov));
    topSpeed = Math.max(topSpeed, car.u);
  }
  assert.ok(topSpeed > 35, String(topSpeed));
});
