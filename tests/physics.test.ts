import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Circuit, tracks, validate, layout, type Point } from "../sim/tracks";
import {
  grid,
  step,
  neutral,
  advance,
  vertical,
  pilot,
  botSetup,
  reset,
  defaults,
  collide,
} from "../sim/physics";
import { calibration } from "./calibrate";
test("all circuits validate and a bot can complete them at both rates", () => {
  for (const data of tracks) {
    const t = data.venue ? new Circuit(data) : validate(data);
    if (data.venue) assert.equal(t.length, data.venue.metres);
    const laps = [120, 240].map((hz) => {
      const c = grid(t),
        cfg = { ...botSetup, hz };
      let maxOffset = 0;
      for (let i = 0; !c.lap && i < 210 * hz; i++) {
        step(c, pilot(c, t, []), t, cfg);
        maxOffset = Math.max(maxOffset, Math.abs(c.d));
      }
      assert.equal(c.lap, 1);
      assert.equal(c.splits.length, 3);
      assert.ok(maxOffset < Math.min(5, data.width / 2), data.name);
      return c.laps[0];
    });
    assert.ok(Math.abs(laps[1] - laps[0]) < 0.1);
  }
});
test("reject invalid layout and crossings", () => {
  for (const change of [
    { name: "<a>" },
    { start: -1 },
    { checkpoints: [0.8, 0.4] },
    { width: 0 },
    {
      points: [
        [0, 0],
        [200, 200],
        [0, 200],
        [200, 0],
        [0, -100],
      ],
    },
  ])
    assert.throws(() =>
      validate({ ...tracks[0], ...change } as (typeof tracks)[number]),
    );
});
const run = () => {
  const t = new Circuit(tracks[0]),
    c = grid(t);
  for (let i = 0; i < 580; i++)
    step(
      c,
      i < 480 ? { ...neutral(), gas: 1 } : { steer: 0.3, gas: 0.6, brake: 0 },
      t,
    );
  return c;
};
test("repeatable state digest and identical Python worker", () => {
  const hash = (a: unknown) =>
    createHash("sha256").update(JSON.stringify(a)).digest("hex");
  const state = run();
  assert.equal(hash(state), hash(run()));
  const fromPython = JSON.parse(
    execFileSync("python", ["sim/apex.py"], { encoding: "utf8" }),
  );
  assert.deepEqual(fromPython, state);
});
test("free-fall specific energy", () => {
  let y = 40,
    v = 1;
  for (let i = 0; i < 360; i++) [y, v] = vertical(y, v, 0, 800, 1 / 240);
  assert.ok(Math.abs((v * v) / 2 + 9.81 * y - (0.5 + 40 * 9.81)) < 1e-8);
});
test("terminal equilibrium, acceleration, braking and lateral ranges", () => {
  const { hundred, max, terminal, peak, stop, lateral } = calibration();
  assert.ok(
    hundred > 2 &&
      hundred < 3.5 &&
      max > 275 &&
      max < 360 &&
      Math.abs(terminal) < 0.01,
  );
  assert.ok(
    peak > 3 &&
      peak < 5 &&
      stop > 75 &&
      stop < 125 &&
      lateral > 2.5 &&
      lateral < 4.5,
  );
});
test("left and right steering symmetry on a flat straight", () => {
  const t = new Circuit(
    layout("Test", "Test", [
      [0, 0],
      [300, 0],
      [500, 0],
      [500, 600],
      [-400, 600],
      [-300, 0],
    ]),
  );
  const results = [-1, 1].map((steer) => {
    const c = grid(t);
    c.s = 20;
    reset(c, t);
    c.u = 26;
    for (let i = 0; i < 90; i++)
      step(c, { ...neutral(), steer: steer * 0.2 }, t, {
        ...defaults,
        assist: "Simulator",
      });
    return c;
  });
  const [a, b] = results;
  assert.ok(Math.abs(a.z + b.z) < 1e-6 && Math.abs(a.yaw + b.yaw) < 1e-6);
});
test("steady circle, lateral acceleration follows v²/R", () => {
  const t = new Circuit(
    layout(
      "Ring",
      "Test",
      Array.from(
        { length: 32 },
        (_, i) =>
          [
            140 * Math.cos((i * Math.PI) / 16),
            140 * Math.sin((i * Math.PI) / 16),
          ] as Point,
      ),
    ),
  );
  const c = grid(t);
  c.u = 29;
  for (let i = 0; i < 1500; i++) step(c, pilot(c, t, [], 0.8), t, botSetup);
  assert.ok(Math.abs(c.d) < 3 && Math.abs(c.az - (c.u * c.u) / 140) < 1);
});
test("repeated car and barrier hits preserve steering and downforce without a reset", () => {
  const t = new Circuit(tracks[0]),
    a = grid(t),
    b = grid(t);
  for (let i = 0; i < 12; i++) {
    Object.assign(b, { x: a.x + 4, z: a.z, yaw: a.yaw, u: 0 });
    a.u = 15;
    collide(a, b);
    assert.ok(b.u > 0 && a.u < 15 && b.hadContact && a.hadContact);
    assert.equal(a.damage + b.damage, 0);
    const d = t.data.width / 2 + 15;
    Object.assign(b, t.at(0, d), { s: 0, d, u: 25, v: 12, hit: 0 });
    step(b, neutral(), t);
    assert.equal(b.hit, 1);
    assert.equal(b.damage, 0);
  }
  // Compare at identical velocity and wheel loads, without repairing the car.
  const clean = structuredClone(b);
  clean.hadContact = false;
  clean.hit = 0;
  for (const steer of [0, 0.7, -0.7, 0]) {
    for (const car of [b, clean]) step(car, { ...neutral(), steer }, t);
    assert.equal(b.steer, clean.steer);
    assert.equal(b.down, clean.down);
    assert.equal(b.yaw, clean.yaw);
  }
  reset(b, t);
  assert.equal(b.hadContact, false);
});
test("twenty car launch performance", () => {
  const t = new Circuit(tracks[0]),
    cars = Array.from({ length: 20 }, (_, i) => grid(t, i)),
    now = performance.now();
  for (let i = 0; i < 2400; i++) advance(cars, t, botSetup, new Map(), 1, 0.95);
  const elapsed = (performance.now() - now) / 48000;
  console.log("20-car ms per car per step", elapsed);
  assert.ok(elapsed < 1 && cars.every((c) => c.s > 280 && Math.abs(c.d) < 6));
});

test("bots anticipate a braking car one lap ahead across the line", () => {
  const t = new Circuit(tracks[11]);
  const bot = grid(t, 1), lead = grid(t);
  Object.assign(bot, t.at(-12, -2), { s: -12, d: -2, u: 58 });
  Object.assign(lead, t.at(8, -2), { s: t.length + 8, d: -2, u: 45, ax: -20 });
  assert.equal(pilot(bot, t, []).brake, 0);
  assert.ok(pilot(bot, t, [bot, lead]).brake > 0);
  lead.done = true;
  assert.equal(pilot(bot, t, [bot, lead]).brake, 0);
});

test("a faster bot passes a slower car on either side without contact", () => {
  const t = new Circuit(tracks[11]);
  for (const d of [-2.2, 0, 2.2]) {
    for (const id of [1, 2]) {
      const lead = grid(t),
        bot = grid(t, id);
      Object.assign(lead, t.at(60, d), { s: 60, d, u: 31 });
      Object.assign(bot, t.at(38, d), { s: 38, d, u: 39 });
      const pedal = neutral(),
        controls = new Map([[0, pedal]]);
      const cars = [lead, bot];
      for (let i = 0; i < 8 * botSetup.hz && bot.s < lead.s + 8; i++) {
        pedal.gas = lead.u < 31 ? 0.4 : 0;
        advance(cars, t, botSetup, controls, 1, 0.95);
        if (Math.abs(lead.s - bot.s) < 5.1)
          assert.ok(Math.abs(bot.d - lead.d) > 2.1);
      }
      assert.ok(bot.s >= lead.s + 8);
      assert.ok(!lead.hadContact && !bot.hadContact);
    }
  }
});

test("Suzuka separates its bridge and underpass and keeps a smooth approach", () => {
  const t = new Circuit(tracks.find((d) => d.name === "Suzuka")!);
  const a = t.at(2320),
    b = t.at(4691);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 5);
  assert.ok(t.elevation(4691) - t.elevation(2320) > 8);
  assert.ok(Math.abs(b.k) < 0.008);
});
test("long events receive enough fuel and venue metadata cannot be injected", () => {
  const spa = tracks.find((d) => d.name === "Spa")!;
  const t = new Circuit(spa);
  assert.ok(grid(t, 0, defaults, 12).fuel > 60);
  assert.equal(
    validate({ ...tracks[0], venue: spa.venue }).data.venue,
    undefined,
  );
});
