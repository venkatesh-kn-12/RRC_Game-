import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

// Chromium's touch protocol lets a second finger steer or reset while a
// pedal stays down. A tap alone cannot exercise the reverse interlock.
const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage({
  viewport: { width: 844, height: 390 },
  isMobile: true,
  hasTouch: true,
});
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
const cdp = await page.context().newCDPSession(page);
const control = (id: string) =>
  page.locator(`[data-go="${id}"]:visible`).first();
const shot = (name: string) =>
  page.screenshot({ path: `artifacts/${name}.png` });
const waitForGear = (gear: string, speed: number) =>
  page.waitForFunction(
    ([g, v]) =>
      document.querySelector(".gear")?.textContent === g &&
      Number(document.querySelector(".speed")?.textContent) >= Number(v),
    [gear, speed],
  );
async function point(selector: string, id: number) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
}
async function touch(...selectors: string[]) {
  const touchPoints = await Promise.all(
    selectors.map((s, i) => point(s, i + 1)),
  );
  await cdp.send("Input.dispatchTouchEvent", {
    type: touchPoints.length ? "touchStart" : "touchEnd",
    touchPoints,
  });
}
const brake = "[data-drive=brake]";
try {
  mkdirSync("artifacts", { recursive: true });
  await page.addInitScript(() => {
    localStorage.apexSettings = JSON.stringify({
      track: 0,
      camera: 0,
      bots: 0,
      intro: false,
      mute: true,
    });
  });
  await page.goto(process.env.APEX_URL || "http://127.0.0.1:4173");
  await control("launch").waitFor();
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector(".hero")!).opacity === "1",
  );
  await shot("mobile-menu");
  await control("fullscreen").tap();
  await page.waitForFunction(
    () => document.fullscreenElement === document.documentElement,
  );
  await control("launch").tap();
  await page.locator(".lights i").first().waitFor();
  assert.equal(
    await control("fullscreen").getAttribute("aria-label"),
    "Exit fullscreen",
  );
  await control("fullscreen").tap();
  await page.waitForFunction(() => !document.fullscreenElement);
  await touch("[data-drive=gas]");
  await waitForGear("1", 25);
  await touch();
  await touch(brake);
  await waitForGear("R", 6);
  await shot("mobile-reverse");
  await touch(brake, "[data-drive=left]");
  await page.waitForFunction(
    () =>
      parseFloat(document.querySelector<HTMLElement>(".steer i")!.style.left) <
      40,
  );
  await touch();
  await control("reset").tap();
  await page.waitForFunction(
    () => document.querySelector(".cap")?.textContent === "Back on track",
  );
  await waitForGear("1", 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await control("view").tap();
  await page.waitForSelector(".hud.onboard");
  const map = (await page.locator(".map").boundingBox())!;
  assert.ok(
    map.y + map.height < (await page.locator(".touch").boundingBox())!.y,
  );
  await touch(brake);
  await waitForGear("R", 4);
  await shot("portrait-reverse");
  await touch();
  await touch("[data-drive=gas]");
  await waitForGear("1", 12);
  await touch();
  await control("reset").tap();
  await control("view").tap();
  await control("view").tap();
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const key of ["s", "ArrowDown"]) {
    await page.keyboard.down(key);
    await waitForGear("R", 8);
    await page.keyboard.up(key);
    await page.keyboard.down("ArrowUp");
    await waitForGear("1", 15);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.press("r");
  }
  await control("pause").tap();
  await page.locator('dialog [data-go="fullscreen"]').tap();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.locator("#resume").tap();
  await page.evaluate(() => document.exitFullscreen());
  await page.getByRole("button", { name: "Enter fullscreen" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Fullscreen, touch steering, pedals, reset, S and ArrowDown passed",
  );
} catch (error) {
  console.error(errors);
  await shot("controls-failure");
  throw error;
} finally {
  await browser.close();
}
