import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/frameStats";
test("Frame summary uses actual elapsed time, the slowest percentile and ordered scale decisions", () => {
  const stats = summarize(
    Array.from({ length: 200 }, (_, i) => ({
      ms: i === 1 ? 120 : i === 3 ? 80 : 10,
      scale: i > 100 ? 0.82 : 1,
      tris: 0,
      maps: 0,
      draws: 0,
    })),
  );
  assert.equal(stats.averageFPS, 91.7);
  assert.equal(stats.low1FPS, 10);
  assert.deepEqual(stats.bins, [198, 0, 0, 1, 1]);
  assert.deepEqual(stats.scales, [
    { frame: 0, scale: 1 },
    { frame: 101, scale: 0.82 },
  ]);
  assert.throws(() => summarize([]));
});
