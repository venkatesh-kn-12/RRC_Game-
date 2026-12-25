import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, script, standard, reward, features } from "../sim/learn";
import { grid, neutral } from "../sim/physics";
import { tracks, Circuit } from "../sim/tracks";
test("bounded lesson configuration round trips", () => {
  const code = script(standard);
  assert.deepEqual(parse(code), standard);
  for (const bad of [
    "alert(1)",
    code + "\nrays = 4",
    code.replace("rays = 7", "rays = 6"),
    "a".repeat(601),
  ])
    assert.throws(() => parse(bad));
});
test("sensor dimension and impact penalty", () => {
  const t = new Circuit(tracks[12]),
    c = grid(t);
  assert.equal(features(c, t).length, 18);
  const r = reward(c, t, 1, neutral(), 0, standard);
  c.hit = 1;
  assert.equal(reward(c, t, 1, neutral(), 0, standard), r - standard.crash);
});
