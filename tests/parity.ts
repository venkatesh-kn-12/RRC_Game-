import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { DriverWorker } from "../server/driver";
import { Episode, road } from "../sim/neural";
import { validatePair } from "../sim/graph";
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const data = read("artifacts/parity.json");
const net = await validatePair(
  new Uint8Array(readFileSync("public/models/multi.onnx")),
  read("public/models/multi.json"),
);
const server = new DriverWorker(net);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const diff = (rows: number[][]) =>
  Math.max(
    ...rows.map((v, i) =>
      Math.max(...v.map((x, j) => Math.abs(x - data.y[i][j]))),
    ),
  );
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await page.goto(process.env.APEX_DEV || "http://localhost:5173", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  const result = await page.evaluate(async (x) => {
    const { WebDriver, baseline } = await import("/src/inference.ts" as string);
    const { Episode, road } = await import("/sim/neural.ts" as string);
    const { network } = await baseline("multi");
    const w = new WebDriver(network);
    await w.ready;
    const { rows } = await w.ask({ batch: x });
    const sim = new Episode(road(9));
    let r: { done: boolean; limit: boolean; time: number };
    do {
      const y = await w.run(sim.obs());
      r = sim.next(y.map((v: number) => Math.min(1, Math.max(-1, v))));
    } while (!r.done && !r.limit);
    w.close();
    return { rows, time: r.time };
  }, data.x);
  const rows = [];
  for (const x of data.x) rows.push(await server.run(x));
  const sim = new Episode(road(9));
  let r: { done: boolean; limit: boolean; time: number };
  do {
    const y = await server.run(sim.obs());
    r = sim.next(y.map((v) => Math.max(-1, Math.min(1, v))));
  } while (!r.done && !r.limit);
  const report = {
    rows: rows.length,
    python: data.error,
    node: diff(rows),
    browser: diff(result.rows),
    times: [data.time, r.time, result.time],
  };
  console.log(report);
  assert.equal(report.rows, 1000);
  assert.equal(result.rows.length, 1000);
  assert.ok(
    [report.python, report.node, report.browser].every((e) => e < 1e-5),
  );
  assert.ok(
    report.times.every((t) => t > 0 && Math.abs(t - data.time) <= 1 / 120),
  );
  writeFileSync(
    "docs/measurements/parity.json",
    JSON.stringify(report, null, 2),
  );
} finally {
  server.close();
  await browser.close();
}
