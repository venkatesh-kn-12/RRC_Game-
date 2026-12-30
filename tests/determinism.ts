import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { launch, engine } from "./engine";
import { Circuit, tracks } from "../sim/tracks";
import { grid, step, pilot } from "../sim/physics";
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.goto(process.env.APEX_DEV || "http://localhost:5173");
  const ids = [0, 9, 23];
  const actual = await page.evaluate(async (ids) => {
    const sim = await import("/sim/physics.ts" as string),
      courses = await import("/sim/tracks.ts" as string);
    const snapshots: string[] = [];
    for (const i of ids) {
      const t = new courses.Circuit(courses.tracks[i]),
        c = sim.grid(t);
      for (let j = 0; j < 4800; j++) {
        sim.step(c, sim.pilot(c, t, []), t);
        if (j % 240 === 239) snapshots.push(JSON.stringify(c));
      }
    }
    return {
      snapshots,
      gl: !!document.createElement("canvas").getContext("webgl2"),
    };
  }, ids);
  const expected: string[] = [];
  for (const i of ids) {
    const t = new Circuit(tracks[i]),
      c = grid(t);
    for (let j = 0; j < 4800; j++) {
      step(c, pilot(c, t, []), t);
      if (j % 240 === 239) expected.push(JSON.stringify(c));
    }
  }
  const digest = (a: string[]) =>
    createHash("sha256").update(a.join("\n")).digest("hex");
  console.log(
    engine,
    browser.version(),
    "WebGL2",
    actual.gl,
    "hash",
    digest(actual.snapshots),
  );
  assert.equal(digest(actual.snapshots), digest(expected));
  assert.deepEqual(actual.snapshots, expected);
  assert.ok(
    actual.gl,
    engine + " could not initialize WebGL2 on the test runner",
  );
} finally {
  await browser.close();
}
