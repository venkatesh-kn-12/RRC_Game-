import { test } from "node:test";
import assert from "node:assert/strict";
import { Standings } from "../server/board";
import { Circuit, tracks, barrierOffset } from "../sim/tracks";
import { grid, pilot, advance, defaults } from "../sim/physics";
import { loadContacts } from "../sim/contacts";
import { fragments } from "../sim/fragments";

const t = new Circuit(tracks[9]);
const contacts = await loadContacts();
const driver = (s: number, d = 0) =>
  Object.assign(grid(t), t.at(s, d), { s, d });

test("Jolt separates cars with equal and opposite impulses", () => {
  const a = driver(0),
    b = driver(0);
  b.x += 4.95 * Math.cos(a.yaw);
  b.z += 4.95 * Math.sin(a.yaw);
  a.u = 17;
  contacts.pair(a, b);
  assert.ok(a.hadContact && b.hadContact);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 5.059);
  assert.ok(b.u > a.u && Math.abs(a.u + b.u - 17) < 0.0001);
  assert.ok(Math.abs(a.r) < 0.001 && Math.abs(b.r) < 0.001);
});

test("Jolt catches both barriers, wheel kerbs and loose fragments", () => {
  const half = t.data.width / 2,
    edge = half + barrierOffset(t.data);
  for (const sign of [-1, 1]) {
    const c = driver(0, sign * (edge - 0.75));
    c.v = sign * 10;
    c.u = 25;
    assert.ok(contacts.wall(c, t, t.project(c.x, c.z, c.s)));
    assert.ok(c.v * sign < 0 && c.hadContact && Math.abs(c.u - 25) < 0.1);
    const w = driver(0, sign * (half + t.data.kerb / 2 - 0.82));
    assert.ok((contacts.kerb(w, t, 1.9, sign * 0.82) ?? 0) > 0);
    assert.equal(contacts.kerb(w, t, 1.9, -sign * 0.82), undefined);
    const p = t.at(0, sign * edge);
    assert.equal(contacts.debris(t, 0, p.x, 0.3, p.z)?.y, 0);
    const emit = fragments(contacts, t);
    assert.equal(emit(c, 0.016).filter((p) => p.life > 0).length, 24);
    for (let i = 0; i < 90; i++) emit(c, 0.016);
    assert.ok(emit(c, 0.016).every((p) => p.life <= 0));
  }
  const p = t.at(0);
  assert.equal(contacts.debris(t, 0, p.x, 0.01, p.z)?.y, 1);
});

test("240 Hz clean lap and independent Jolt replay retain classic timing", () => {
  const classic = grid(t),
    candidate = grid(t),
    replica = grid(t);
  for (let i = 0; !classic.done && i < 240 * 120; i++) {
    const u = new Map([[0, pilot(classic, t, [])]]);
    advance([classic], t, defaults, u, 1, 1, false);
    for (const c of [candidate, replica])
      advance([c], t, defaults, u, 1, 1, false, undefined, contacts);
  }
  assert.ok(classic.done && candidate.done);
  assert.deepEqual(candidate.laps, classic.laps);
  assert.deepEqual(candidate, replica);
  assert.ok(
    new Standings().record(
      9,
      candidate,
      replica,
      "Test",
      "Human",
      "Clear",
      "Jolt",
    ),
  );
});
