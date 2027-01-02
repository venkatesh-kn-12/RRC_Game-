import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomMotion, LocalCorrection } from "../src/roomMotion";
import { grid } from "../sim/physics";
import { Circuit, tracks, angle } from "../sim/tracks";

const track = new Circuit(tracks[9]);
const car = (tick: number) => ({ ...grid(track), tick, x: tick * 0.25, z: 0,
  s: tick * 0.25, d: 0, u: 60, yaw: 0 });

test("irregular updates at racing speed give a continuous remote pose, then coast and stop", () => {
  const buffer = new RoomMotion(), field = [car(0),car(0)];
  let prev = 0;
  for (let frame = 1; frame < 240; frame++) {
    const tick = frame * 4;
    if (frame % 3 === 0 && frame % 21 !== 0)
      buffer.push(tick, [car(tick), car(tick)]);
    buffer.sample(1 / 60, field, 0);
    const delta = field[1].x - prev;
    if (frame > 12) assert.ok(delta >= 0.85 && delta < 1.15, String(delta));
    prev = field[1].x;
  }
  assert.equal(field[0].x, 0);
  assert.equal(buffer.push(30, [car(30)]), false);
  for (let i = 0; i < 60; i++) buffer.sample(1 / 60, field, 0);
  assert.ok(field[1].x <= 240 + 4.2);
  buffer.clear();
  assert.ok(buffer.push(1, [car(1)]));
});

test("local correction follows the short arc without changing the server state", () => {
  const correction = new LocalCorrection(), out = car(0);
  const a = { ...car(24), yaw: Math.PI - 0.04 };
  const b = { ...car(16), yaw: -Math.PI + 0.03 };
  correction.reconcile(a,b);
  correction.sample(out,b,0);
  assert.equal(out.x,a.x);
  assert.ok(Math.abs(angle(out.yaw-a.yaw)) < 1e-6);
  correction.sample(out,b,0.02);
  assert.ok(out.x < a.x && out.x > b.x);
  correction.sample(out,b,1);
  assert.ok(Math.abs(out.x-b.x)<0.001);
  assert.equal(b.x,4);
  correction.reconcile(b,car(500));
  assert.equal(correction.sample(out,car(500),0).x,125);
});
