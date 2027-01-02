// Run against npm run dev. Use separate fresh browser contexts, never a user's save.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const jolt = process.argv.includes("--jolt");
const out = jolt ? "artifacts/rb22-jolt" : "artifacts/rb22";
mkdirSync(out, { recursive: true });
const url = (process.env.APEX_URL || "http://127.0.0.1:5173") + "/?measure";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const viewport = { width: 1920, height: 1080 };
const results = [];
const errors = [];
function metrics(ms) {
  const sorted = ms.slice().sort((a, b) => a - b);
  const seconds = ms.reduce((a, b) => a + b, 0) / 1000;
  return {
    frames: ms.length,
    seconds: +seconds.toFixed(3),
    fps: +(ms.length / seconds).toFixed(2),
    p95ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
  };
}
try {
  for (const count of process.argv.includes("--reverse") ? [20, 1] : [1, 20]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(
      ({ count, jolt }) => {
        localStorage.apexSettings = JSON.stringify({
          track: 18,
          jolt,
          bots: count - 1,
          laps: 3,
          intro: false,
          ceremony: false,
          camera: 0,
          auto: false,
          lowMotion: false,
          quality: "High",
          weather: "Clear",
          mute: true,
          volume: 0,
        });
      },
      { count, jolt },
    );
    await page.goto(url + "&cars=" + count, { waitUntil: "networkidle" });
    const click = (id) =>
      page
        .locator('[data-go="' + id + '"]:visible')
        .first()
        .click();
    const shot = (n) => page.screenshot({ path: out + "/" + n + ".png" });
    await click("launch");
    await page.waitForSelector(".lights i");
    await page.keyboard.press("l");
    await click("auto");
    await click("lab");
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForFunction(
      () => window.apexCapture?.samples.race?.length > 2,
    );
    await page.waitForTimeout(1600);
    const first = await page.evaluate(
      () => window.apexCapture.samples.race.length,
    );
    await page.waitForTimeout(10000);
    const { gpu, quality, frames } = await page.evaluate(
      (start) => ({
        gpu: window.apexCapture.gpu,
        quality: window.apexCapture.quality,
        frames: window.apexCapture.samples.race.slice(start),
      }),
      first,
    );
    assert.ok(frames.length > 5 && frames.every((f) => f.scale === 1));
    const result = {
      count,
      jolt,
      downloadedBytes: await page.evaluate(() =>
        [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ]
          .filter((entry) => entry.name.startsWith(location.origin))
          .reduce((total, entry) => total + entry.encodedBodySize, 0),
      ),
      gpu,
      quality,
      viewport,
      ...metrics(frames.map((f) => f.ms)),
      peakTris: Math.max(...frames.map((f) => f.tris)),
      peakDraws: Math.max(...frames.map((f) => f.draws)),
    };
    console.log("Chase", JSON.stringify(result));
    await shot("race-" + count);
    await page.keyboard.press("c");
    await page.waitForTimeout(850);
    await shot("cockpit-" + count);
    await page.waitForTimeout(2700);
    await shot("corner-" + count);
    await page.close();

    // A second, render-only measurement with every car on screen together.
    const studio = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    studio.on("pageerror", (e) => errors.push(e.message));
    studio.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await studio.goto(url);
    const field = await studio.evaluate(async (count) => {
      const { display } = await import("/tools/rb22-display.mjs");
      return await display(count);
    }, count);
    assert.equal(field.drawn, count);
    result.display = {
      drawn: field.drawn,
      ...metrics(field.intervals),
      tris: field.tris,
    };
    await studio.screenshot({ path: out + "/field-" + count + ".png" });
    console.log("Display", JSON.stringify(result.display));
    results.push(result);
    await studio.close();
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "/fps.json",
    JSON.stringify({ browser: browser.version(), results }, null, 2),
  );
} finally {
  await browser.close();
}
