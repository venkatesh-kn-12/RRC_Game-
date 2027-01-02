import { launch, softwareGL } from "./engine";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { grid, step } from "../sim/physics";
import { Circuit, tracks } from "../sim/tracks";
const url = process.env.APEX_URL || "http://localhost:5173";
mkdirSync("artifacts", { recursive: true });
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.setDefaultTimeout(softwareGL ? 90000 : 20000);
const click = (name: string) =>
  page
    .locator('[data-go="' + name + '"]:visible')
    .first()
    .click();
const shot = (name: string) =>
  page.screenshot({ path: "artifacts/" + name + ".png" });
try {
  await page.goto(url, { waitUntil: "networkidle" });
  const expected = grid(new Circuit(tracks[0]));
  const t = new Circuit(tracks[0]);
  for (let i = 0; i < 580; i++)
    step(
      expected,
      i < 480
        ? { gas: 1, steer: 0, brake: 0 }
        : { gas: 0.6, steer: 0.3, brake: 0 },
      t,
    );
  if (
    await page.evaluate(() => !!document.querySelector('script[src*="vite"]'))
  ) {
    const actual = await page.evaluate(async () => {
      const sim = await import("/sim/" + "physics.ts"),
        courses = await import("/sim/" + "tracks.ts");
      const t = new courses.Circuit(courses.tracks[0]),
        c = sim.grid(t);
      for (let i = 0; i < 580; i++)
        sim.step(
          c,
          i < 480
            ? { gas: 1, steer: 0, brake: 0 }
            : { gas: 0.6, steer: 0.3, brake: 0 },
          t,
        );
      return JSON.stringify(c);
    });
    assert.deepEqual(JSON.parse(actual), expected);
    console.log("Browser state matches Node");
  }
  await shot("home");
  await click("setup");
  await page.locator("[data-key=laps]").fill("1");
  await page.locator("[data-key=camera]").selectOption("0");
  await page.locator("[data-key=intro]").uncheck();
  await click("close");
  await click("Circuits");
  assert.equal(await page.locator(".circuit").count(), 26);
  await shot("catalog");
  await page.locator("[data-filter=Oval]").click();
  assert.equal(await page.locator(".circuit").count(), 3);
  await click("editor");
  const svg = (await page.locator(".editor").boundingBox())!;
  for (const [x, y] of [
    [0.4, 0.2],
    [0.7, 0.2],
    [0.85, 0.45],
    [0.72, 0.8],
    [0.43, 0.84],
    [0.13, 0.65],
    [0.15, 0.29],
  ])
    await page.mouse.click(svg.x + x * svg.width, svg.y + y * svg.height);
  assert.match(await page.locator("#status").innerText(), /Valid/);
  await page.locator("#save").click();
  await click("Circuits");
  await page.locator("[data-filter=Original]").click();
  await click("track0");
  // Keep the WebGL garage interactive on CPU-only runners. Check
  // selection after each real input before moving on to the next screen.
  if (softwareGL) await page.setViewportSize({ width: 960, height: 540 });
  await click("Garage");
  await page.locator('[data-go="team1"]').press("Enter");
  await page.locator('[data-go="team1"].selected').waitFor();
  await shot("showroom");
  await click("team0");
  await page.locator('[data-go="team0"].selected').waitFor();
  if (softwareGL) await page.keyboard.press("Escape");
  else await click("Race");
  await page.locator('[data-go="mode2"]').waitFor();
  if (softwareGL) await page.setViewportSize({ width: 1280, height: 720 });
  await click("mode2");
  await click("launch");
  await page.locator("#host").click();
  await page.waitForSelector("#ready");
  await page.locator("#ready").click();
  await page.locator("#start:enabled").waitFor();
  await click("close");
  await click("mode0");
  await click("launch");
  await page.locator(".lights i").first().waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#resume").click();
  await page.keyboard.press("F3");
  await page.keyboard.press("l");
  await click("auto");
  await page.waitForTimeout(2000);
  await shot("telemetry");
  await click("lab");
  await page.waitForFunction(
    () =>
      Number(document.querySelector(".speed")?.textContent) > 10 &&
      document.querySelector(".debug")?.textContent?.includes("draws"),
  );
  const debug = await page.locator(".debug").innerText();
  console.log(debug);
  const budget = debug.match(/(\d+) draws.*?([0-9]+)k tris/);
  const maps = debug.match(/([0-9]+) MiB/);
  assert.ok(maps && +maps[1] > 0 && +maps[1] <= 96);
  assert.ok(budget && +budget[1] <= 340 && +budget[2] <= 550);
  await shot("racing");
  await page.keyboard.press("c");
  await page.waitForTimeout(750);
  await shot("driver");
  await page.keyboard.press("c");
  await page.waitForTimeout(550);
  await shot("above");
  await page.keyboard.press("c");
  await page.keyboard.press("F3");
  // The game caps catch-up at 120 ms per frame. At 1 FPS, even a minute
  // of simulation needs over eight minutes on a CPU renderer.
  if (softwareGL) await page.setViewportSize({ width: 640, height: 360 });
  await page
    .locator(".result")
    .waitFor({ timeout: softwareGL ? 660000 : 112000 });
  if (softwareGL) await page.setViewportSize({ width: 1280, height: 720 });
  await shot("finish");
  await page.locator("#replay").click();
  await page.waitForTimeout(950);
  await shot("replay");
  await page
    .locator(".result")
    .waitFor({ timeout: softwareGL ? 180000 : 20000 });
  await click("Race");
  await click("Circuits");
  await click("track23");
  await click("mode1");
  await click("launch");
  await page.locator(".lights i").first().waitFor();
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => Number(document.querySelector(".speed")?.textContent) > 10,
  );
  assert.ok(Number(await page.locator(".speed").innerText()) > 10);
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.keyboard.press("Escape");
  await page.locator("dialog [data-go=Race]").click();
  assert.deepEqual(errors, []);
  console.log("Browser scenarios passed");
} catch (e) {
  await shot("browser-fail");
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
