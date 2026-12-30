import assert from "node:assert/strict";
import { test } from "node:test";
import { tracks, Circuit } from "../sim/tracks";
import { advance, grid, neutral, step, reset, defaults } from "../sim/physics";
function sample(
  s: number,
  u: number,
  wet = false,
  index = 0,
  steer = 0,
  brake = 0,
  gas = 0,
  n = 50,
) {
  const data = { ...tracks[index] };
  if (wet) data.surface = "wet";
  const t = new Circuit(data),
    c = grid(t);
  c.s = s;
  reset(c, t);
  c.u = u;
  for (let i = 0; i < n; i++)
    step(c, { gas, brake, steer }, t, { ...defaults, assist: "Simulator" });
  return c;
}
test("less longitudinal grip on a wet straight", () => {
  const dry = sample(0, 55, false, 0, 0, 1),
    wet = sample(0, 55, true, 0, 0, 1);
  assert.ok(wet.u > dry.u + 1);
});
test("combined slip takes lateral force away under heavy braking", () => {
  const coast = sample(0, 49, false, 0, 0.76),
    hard = sample(0, 49, false, 0, 0.76, 1);
  assert.ok(Math.abs(hard.az) < Math.abs(coast.az));
});
test("grade and crest load affect motion", () => {
  const climb = sample(250, 40),
    descent = sample(535, 40);
  assert.ok(climb.u < descent.u);
  const flat = sample(10, 58),
    crest = sample(395, 58);
  const load = (c: typeof flat) => c.wheels.reduce((a, w) => a + w.load, 0);
  assert.ok(load(crest) < load(flat));
});
test("bank smoothly increases on an oval and contributes inward acceleration", () => {
  const t = new Circuit(tracks[10]);
  assert.ok(t.bank(0) === 0 && t.bank(510) > 0.18);
  assert.ok(sample(510, 40, false, 10, 0, 0, 0, 1).az > 1.6);
});
test("low speed braking has less available deceleration", () => {
  const slow = sample(0, 27, false, 0, 0, 1),
    fast = sample(0, 76, false, 0, 0, 1);
  assert.ok(-fast.ax > -slow.ax + 8);
});
test("rear-wheel power oversteer is reduced by traction control", () => {
  const t = new Circuit(tracks[0]);
  function drive(tc: boolean) {
    const c = grid(t);
    c.u = 19;
    for (let i = 0; i < 95; i++)
      step(c, { ...neutral(), gas: 1, steer: 0.29 }, t, {
        ...defaults,
        assist: "Simulator",
        tc,
      });
    return c;
  }
  const unassisted = drive(false),
    assisted = drive(true);
  assert.ok(unassisted.wheels[2].ratio > assisted.wheels[2].ratio);
});

test("brake help is opt-in per driver and lifts before braking", () => {
  const t = new Circuit(tracks[9]);
  const cars = [grid(t), grid(t, 1)];
  for (const c of cars) {
    c.s = 110;
    reset(c, t);
    c.u = 63;
    c.gas = 1;
  }
  const full = { ...neutral(), gas: 1 };
  const controls = new Map([[0, full], [1, full]]);
  const setups = [defaults, { ...defaults, brakeHelp: true }];
  let intervened = false;
  assert.equal(defaults.brakeHelp, false);
  for (let i = 0; i < 90; i++) {
    const previousGas = cars[1].gas;
    advance(cars, t, defaults, controls, 1, 1, false, setups);
    assert.equal(cars[0].brake, 0);
    assert.equal(cars[0].gas, 1);
    if (cars[1].brake > 0) {
      intervened = true;
      assert.equal(previousGas, 0);
      assert.equal(cars[1].gas, 0);
    }
  }
  assert.ok(intervened);
  step(cars[0], { ...neutral(), brake: 1 }, t);
  assert.ok(cars[0].brake > 0);
});
