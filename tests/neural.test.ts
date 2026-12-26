import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assistedAction, Episode, rewardTerms, road } from "../sim/neural";
import { inspect, normalize, validatePair } from "../sim/graph";
import { DriverWorker } from "../server/driver";
const meta = JSON.parse(readFileSync("public/models/multi.json", "utf8")),
  bytes = new Uint8Array(readFileSync("public/models/multi.onnx"));
test("Independent actor observation bounds, terms and truncation", () => {
  const a = new Episode(road(9), 7, "Soft", 1),
    x = a.obs();
  assert.equal(x.length, 23);
  assert.ok(x.every((v) => Math.abs(v) <= 1));
  const r = a.next([0, 1]);
  assert.equal(r.limit, true);
  assert.equal(r.done, false);
  const w = rewardTerms(4, 65, 1.2, true, 0.5, 50, 55);
  assert.deepEqual(w, {
    progress: 1,
    speed: 0.3,
    offTrack: -3.2,
    contact: -6,
    smoothness: -0.1,
    finish: 25,
    personalBest: 25,
  });
  assert.equal(rewardTerms(0, 0, 0, false, 0, 56, 55).personalBest, 0);
  assert.ok(normalize(meta, meta.mean).every((v) => !v));
});
test("Reject untrusted graphs, mismatched metadata and wrong file pairs", async () => {
  inspect(bytes, meta);
  assert.throws(() => inspect(bytes, { ...meta, physics: "old" }));
  assert.throws(() =>
    inspect(bytes, { ...meta, order: meta.order.toReversed() }),
  );
  const bad = bytes.slice();
  bad.set(new TextEncoder().encode("Evil"), Buffer.from(bad).indexOf("Gemm"));
  assert.throws(() => inspect(bad, meta));
  await assert.rejects(
    validatePair(bytes, { ...meta, sha256: "0".repeat(64) }),
  );
  assert.throws(() => inspect(new Uint8Array(170000), meta));
});
test("Node actor worker obeys a per-step deadline", async () => {
  const worker = new DriverWorker(await validatePair(bytes, meta));
  try {
    await worker.ready;
    await assert.rejects(worker.run(meta.mean, 0), /timeout/);
  } finally {
    worker.close();
  }
});

test("Optional duel assistance blends signed pedals and steering only when enabled", () => {
  const teacher = { gas: 0, brake: 1, steer: -0.5 };
  assert.deepEqual(assistedAction([0.5, 1], teacher, 0), [0.5, 1]);
  assert.deepEqual(assistedAction([0.5, 1], teacher, 0.25), [0.25, 0.5]);
});
