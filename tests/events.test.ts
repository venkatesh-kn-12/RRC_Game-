import test from "node:test";
import assert from "node:assert/strict";
import shots from "../src/opening.json";
import { CrowdEvents } from "../src/events";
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
