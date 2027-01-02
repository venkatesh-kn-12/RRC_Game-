import { launch, softwareGL } from "./engine";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { tracks } from "../sim/tracks";
import type { Sample } from "../src/capture";
const url = process.env.APEX_URL || "http://localhost:5173";
const browser = await launch();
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
    if (softwareGL) page.setDefaultTimeout(90000);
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
    await page.goto(new URL("/?measure", url).href, {
      waitUntil: "networkidle",
    });
    // The Medium preset now scales to 74%. Exercise its assets at the
    // full original drawing-buffer resolution, regardless of the Auto probe.
    await click("settings");
    await page.selectOption("dialog [data-key=quality]", "Custom");
    await page.selectOption("dialog [data-key=textures]", "Medium");
    for (const key of ["shadows", "reflections", "haze"])
      await page.uncheck(`dialog [data-key=${key}]`);
    await click("close");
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
      () => Number(document.querySelector(".speed")?.textContent) > 20 &&
        document.querySelector(".debug")?.textContent?.includes("draws"),
    );
    const stats = await page.locator(".debug").innerText();
    console.log(name, weather, stats);
    // Check both the full grid and the first acceleration.
    assert.match(await page.locator("#stage canvas").getAttribute("data-graphics") ?? "", /Custom.*Medium/);
    const grid = await page.evaluate(() => {
      const { apexCapture } = window as unknown as {
        apexCapture: { samples: { grid: Sample[] } };
      };
      return apexCapture.samples.grid[0];
    });
    console.log(name, "full grid", grid.tris, "triangles");
    assert.equal(grid.scale, 1);
    assert.ok(
      grid.draws <= 340 && grid.tris <= 550000 && grid.maps <= 96,
      name + " starting grid: " + JSON.stringify(grid),
    );
    const budget = stats.match(/(\d+) draws.*?(\d+)k tris.*?(\d+) MiB/);
    assert.ok(
      budget && +budget[1] <= 340 && +budget[2] <= 550 && +budget[3] <= 96,
      name + " in race: " + stats,
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
