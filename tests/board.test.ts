import { test } from "node:test";
import assert from "node:assert/strict";
import { Standings } from "../server/board";
import { Circuit, tracks } from "../sim/tracks";
import { grid, pilot, advance, defaults } from "../sim/physics";
test("independent ghost replay verifies standings and rejects altered times", () => {
  const t = new Circuit(tracks[9]),
    c = grid(t),
    copy = grid(t),
    b = new Standings();
  for (let i = 0; !c.done && i < 240 * 120; i++) {
    const u = new Map([[0, pilot(c, t, [])]]);
    for (const v of [c, copy]) advance([v], t, defaults, u, 1, 1, false);
  }
  assert.ok(b.record(9, c, copy, "Test", "Human", "Clear", "Assisted"));
  c.hadContact = true;
  assert.ok(!b.record(9, c, copy, "Test", "Human", "Clear", "Assisted"));
  c.hadContact = false;
  c.laps[0] = 1;
  assert.ok(!b.record(9, c, copy, "Test", "Human", "Clear", "Assisted"));
  assert.equal(b.list(9).length, 1);
});
