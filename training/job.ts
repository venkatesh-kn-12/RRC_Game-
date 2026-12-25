import { readFileSync } from "node:fs";
import { checkModel, fresh, update, evaluate } from "../sim/policy";
const { model, count } = JSON.parse(readFileSync(0, "utf8"));
const m = model ? checkModel(model) : fresh();
if (!Number.isInteger(count) || count < 1 || count > 200)
  throw Error("Invalid update count");
for (let i = 0; i < count; i++)
  console.log(JSON.stringify({ model: m, metrics: update(m) }));
console.log(JSON.stringify({ model: m, evaluation: evaluate(m) }));
