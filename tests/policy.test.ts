import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkModel,
  fresh,
  update,
  cloneDriving,
  evaluate,
  onnx,
  predict,
  generated,
} from "../sim/policy";
import { mkdirSync, writeFileSync } from "node:fs";
test("PPO and demonstration fitting, held-out evaluation and model export", () => {
  const m = fresh(undefined, 12, true),
    x = m.critic.map(() => 0.5);
  assert.ok(generated(2).length > 1000);
  cloneDriving(
    m,
    Array.from({ length: 64 }, () => ({ x, y: [0.4, -0.3] })),
  );
  assert.ok(predict(m, x)[0] > 0.05);
  const before = JSON.stringify(m.actor);
  let seed = 37;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 3; i++) assert.ok(Number.isFinite(update(m, rng).score));
  assert.notEqual(JSON.stringify(m.actor), before);
  assert.equal(m.updates, 3);
  assert.equal(m.kind, "Hybrid");
  assert.throws(() => checkModel({ ...m, actor: [[]] }));
  const ev = evaluate(m);
  assert.ok(ev.samples.length > 2 && !m.train.includes(ev.index));
  mkdirSync("artifacts", { recursive: true });
  writeFileSync("artifacts/test.onnx", onnx(m));
  writeFileSync("artifacts/test.json", JSON.stringify({ x, y: predict(m, x) }));
});
