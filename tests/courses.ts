import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { tracks } from "../sim/tracks";
const url = process.env.APEX_URL || "http://localhost:5173";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
mkdirSync("artifacts", { recursive: true });
try {
  for (const [name, weather] of [
    ["Melbourne", "Clear"],
    ["Monaco", "Clear"],
    ["Sakhir", "Sunset"],
    ["Singapore", "Night"],
    ["Suzuka", "Rain"],
    ["Spa", "Clear"],
  ]) {
    const i = tracks.findIndex((t) => t.name === name);
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const click = (a: string) =>
      page
        .locator('[data-go="' + a + '"]:visible')
        .first()
        .click();
    await page.goto(url, { waitUntil: "networkidle" });
    await click("Circuits");
    await click("track" + i);
    await click("setup");
    await page.locator("[data-key=intro]").uncheck();
    await page.locator("[data-key=weather]").selectOption(weather);
    await click("close");
    await click("launch");
    await page.waitForSelector(".lights i");
    await page.waitForTimeout(1700);
    await page.screenshot({ path: "artifacts/" + name + ".png" });
    await page.keyboard.press("F3");
    await page.keyboard.down("w");
    await page.waitForFunction(
      () => Number(document.querySelector(".speed")?.textContent) > 20,
    );
    const stats = await page.locator(".debug").innerText();
    console.log(name, weather, stats);
    const budget = stats.match(/(\d+) draws.*?(\d+)k tris.*?(\d+) MiB/);
    assert.ok(
      budget && +budget[1] <= 340 && +budget[2] <= 550 && +budget[3] <= 96,
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
