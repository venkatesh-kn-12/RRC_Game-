import { test } from "node:test";
import assert from "node:assert/strict";
import { testRC, profile, chassis } from "../sim/rc";
import { Circuit, tracks } from "../sim/tracks";
test("RC disturbance trials repeat for a fixed seed and change for other conditions", () => {
  const t = new Circuit(tracks[9]),
    a = testRC(t, profile, 0.012, 30, "Camera");
  assert.ok(a.distance > 1 && Number.isFinite(a.mean));
  assert.deepEqual(a, testRC(t, profile, 0.012, 30, "Camera"));
  assert.notDeepEqual(
    a,
    testRC(t, { ...profile, noise: 0.12 }, 0.012, 16, "ToF"),
  );
  assert.match(chassis(profile), /L = 210/);
});
