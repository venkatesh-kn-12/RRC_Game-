import test from "node:test";
import assert from "node:assert/strict";
import { botPace, botLevel, racePace } from "../shared/bots";
import { Circuit, tracks } from "../sim/tracks";
import { grid, step, botSetup, pilot } from "../sim/physics";

test("Low retains the previous Hard pilot and saved Easy settings migrate", () => {
  assert.equal(racePace("Low"), 1.04);
  assert.equal(botLevel("Easy"), "Low");
  assert.equal(botLevel(0.76), "Low");
  assert.equal(botLevel(NaN), "Normal");
  for (const [level, value] of Object.entries(botPace)) {
    assert.equal(botLevel(value), level);
    assert.equal(racePace(level), value);
  }
});

test("the same car finishes faster at each pace on a banked oval and road course", () => {
  for (const [id, wet] of [[9, false], [18, false], [9, true]] as const) {
    const t = new Circuit({ ...tracks[id], surface: wet ? "wet" : "tarmac" });
    let previous = Infinity;
    for (const pace of Object.values(botPace)) {
      const car = grid(t, 0, botSetup);
      let excursion = 0;
      while (!car.lap && car.tick < botSetup.hz * 210) {
        step(car, pilot(car, t, [], pace), t, botSetup);
        excursion = Math.max(excursion, Math.abs(car.d));
      }
      const context = JSON.stringify({ id, wet, pace, time: car.laps[0], previous, excursion });
      assert.ok(car.lap && !car.hadContact && excursion < t.data.width / 2, context);
      assert.ok(car.laps[0] < previous, context);
      previous = car.laps[0];
    }
  }
});
