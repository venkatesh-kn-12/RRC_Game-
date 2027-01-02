import test from "node:test";
import assert from "node:assert/strict";
import shots from "../src/opening.json";
import {
  CrowdEvents,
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
  assert.ok(shots.length >= 8);
  for (const [i, s] of shots.entries()) {
    assert.equal(s.at, shots[i - 1]?.end || 0);
    assert.ok(s.end > s.at && s.cue && s.a.length === 6 && s.b.length === 6);
  }
  const total = shots.at(-1)!.end + 5.15;
  assert.ok(total >= 20 && total <= 30);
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
