import test from "node:test";
import assert from "node:assert/strict";
import shots from "../src/opening.json";
import {
  CrowdEvents,
  GridArrival,
  podiumAt,
  podiumFade,
  burnoutPower,
  liftDelay,
  victoryStop,
  frameIntervals,
  podiumEffects,
  podiumPlaces,
} from "../src/events";

test("the podium preserves order and doesn't add drivers to small fields", () => {
  const order = Object.freeze(["blue", "red", "gold", "silver"]);
  const places = podiumPlaces(order);
  assert.deepEqual(
    places.map((p) => p.color),
    ["blue", "red", "gold"],
  );
  assert.equal(places[0].x, 0);
  assert.ok(
    places[0].height > places[1].height && places[1].height > places[2].height,
  );
  assert.equal(podiumPlaces(["red"]).length, 1);
  assert.equal(podiumPlaces([]).length, 0);
});

test("podium has no spray and respects motion, flash and phone limits", () => {
  const gfx = { particles: true, tier: "High", phone: false };
  const normal = { lowMotion: false, flashes: true };
  const off = { confetti: 0, sparks: 0 };
  assert.deepEqual(podiumEffects(gfx, { ...normal, lowMotion: true }), off);
  assert.deepEqual(podiumEffects({ ...gfx, particles: false }, normal), off);
  assert.equal(podiumEffects(gfx, { ...normal, flashes: false }).sparks, 0);
  const phone = podiumEffects({ ...gfx, phone: true }, normal);
  const desktop = podiumEffects(gfx, normal);
  assert.equal("spray" in desktop, false);
  assert.ok(
    phone.confetti < desktop.confetti &&
      phone.sparks < desktop.sparks,
  );
});
test("Opening timeline has continuous shots and a live countdown", () => {
  assert.deepEqual(shots.map(s => s.clip), ["garage", "visor", "crowd", "ignition", "roll"]);
  for (const [i, s] of shots.entries()) {
    assert.equal(s.at, shots[i - 1]?.end || 0);
    assert.ok(s.end - s.at >= 2 && s.a.length === 6 && s.b.length === 6);
  }
  assert.equal(shots.at(-1)!.end, 12);
});
test("even a long frame or Skip must present a settled grid before countdown", () => {
  for (const glide of [false, true]) {
    const arrival = new GridArrival(glide);
    assert.equal(arrival.advance(0.75), false);
    if (glide) {
      assert.equal(arrival.lift, 1);
      assert.equal(arrival.advance(0.75), false);
      assert.equal(arrival.advance(0.75), false);
    }
    assert.equal(arrival.lift, 0);
    assert.equal(arrival.advance(0.39), false);
    assert.equal(arrival.advance(0.02), true);
    assert.equal(arrival.lift, 0);
  }
});
test("ordinary victory slides inward, brakes and holds still before the fade", () => {
  for (const side of [-1, 1]) {
    const pose = (t: number, win = true) => victoryStop(t, 60, 4 * side, 12, win, false);
    const start = pose(0), mid = pose(2.2), end = pose(5);
    assert.equal(start.distance, 0);
    assert.ok(mid.speed < start.speed && mid.speed > 0 && mid.slip > 0.9);
    assert.ok(mid.distance > 0 && mid.distance < end.distance);
    assert.ok(Math.abs(end.offset) < Math.abs(start.offset));
    assert.ok(end.yaw * side < -0.8);
    assert.equal(end.speed, 0);
    assert.deepEqual(end, pose(4.5));
    assert.deepEqual(end, pose(6));
    assert.equal(pose(1.5, false).slip, 0);
  }
});
test("show the stopped car, cover the scene change, then reveal the podium", () => {
  assert.equal(podiumAt, 5);
  assert.equal(liftDelay, 1);
  assert.equal(podiumFade(4.5), 0);
  assert.equal(podiumFade(podiumAt), 1);
  assert.equal(podiumFade(podiumAt + 0.5), 0);
});
test("the rear wheels spin on the stationary burnout close-up", () => {
  assert.equal(burnoutPower(0), 0);
  assert.equal(victoryStop(3.4, 60, 2, 12, true, true).speed, 0);
  assert.equal(burnoutPower(3.4), 1);
  assert.equal(burnoutPower(podiumAt), 0);
});
test("Crowd transitions respond to events and respect the final flag", () => {
  const c = new CrowdEvents();
  const step = (time: number, end = false, hit = false, pass = false) =>
    c.step(time, 0, 0, 3, true, false, hit, end, pass);
  assert.equal(step(1), "start");
  assert.equal(step(4, false, false, true), "pass");
  assert.equal(step(6, false, true), "impact");
  assert.equal(step(8), "recovery");
  assert.equal(step(16), "settle");
  assert.equal(step(28), "wave");
  assert.equal(step(34, true), "finish");
  assert.equal(step(35, true), "");
});

test("A three FPS renderer keeps the film in real time and retains the simulation cap", () => {
  let elapsed = 0;
  for (let i = 1; i <= 60; i++) {
    const { presentation, simulation } = frameIntervals(i * 333, (i + 1) * 333);
    elapsed += presentation;
    assert.equal(simulation, 0.12);
  }
  assert.ok(elapsed >= 19.8 && elapsed <= 20);
  assert.equal(frameIntervals(1, 60001).presentation, 0.75);
  assert.equal(frameIntervals(0, 9999).presentation, 0);
});
