import { launch } from "./engine";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const url = process.env.APEX_URL || "http://localhost:5173";
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.addInitScript(
    "Object.defineProperty(navigator, 'getGamepads', {configurable:true,value:()=>[{id:'Mock wheel',index:0,mapping:'',axes:[.75,-.2],buttons:[{value:.35,pressed:true}]}]})",
  );
  await page.goto(url + "/controllers.html");
  await page.getByText("Mock wheel", { exact: false }).waitFor();
  await page.click("#toggle");
  await page.waitForSelector("#events:not(:empty)");
  const exportLog = page.waitForEvent("download");
  await page.click("#save");
  const fp = await (await exportLog).path();
  const pad = JSON.parse(readFileSync(fp, "utf8")).log[0].pads[0];
  assert.deepEqual(pad.axes, [0.75, -0.2]);
  assert.equal(pad.buttons[0], 0.35);
  await page.click("#toggle");
  await page.click("#clear");
  assert.equal(await page.innerText("#events"), "");
  await page.goto(url + "/?benchmark");
  await page.waitForSelector("#perfRun");
  const original = await page.evaluate(() =>
    localStorage.getItem("apexSettings"),
  );
  await page.click("#perfRun");
  await page.waitForFunction(
    () => Number(document.querySelector(".speed")?.textContent) > 30,
    undefined,
    { timeout: 80000 },
  );
  if (process.env.BENCH_LAP) {
    await page.waitForFunction(
      () =>
        document
          .querySelector(".perf.running span")
          ?.textContent?.includes("2 / 9"),
      undefined,
      { timeout: 220000 },
    );
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector("#perfRun");
  if (process.env.BENCH_LAP) {
    const save = page.waitForEvent("download");
    await page.click("#perfSave");
    const result = JSON.parse(readFileSync(await (await save).path(), "utf8"));
    assert.equal(result.rows.length, 1);
    assert.equal(result.complete, false);
    const r = result.rows[0];
    assert.ok(r.race.low1FPS > 0 && r.race.averageFPS >= r.race.low1FPS);
    assert.equal(
      r.race.bins.reduce((x: number, y: number) => x + y, 0),
      r.race.frames,
    );
    console.log(r);
  }
  assert.equal(
    await page.evaluate(() => localStorage.getItem("apexSettings")),
    original,
  );
  assert.equal(await page.locator("#stage canvas").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Simulated wheel, local export, benchmark and stop passed");
} finally {
  await browser.close();
}
