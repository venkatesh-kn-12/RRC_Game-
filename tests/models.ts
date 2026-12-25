import { chromium } from "playwright";
import { fresh } from "../sim/policy";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
page.setDefaultTimeout(45000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(process.env.APEX_URL || "http://localhost:5173");
  await page.evaluate((m) => {
    localStorage.apexRuns = JSON.stringify([{ model: m }]);
    localStorage.apexSettings = JSON.stringify({ intro: false, track: 9 });
  }, fresh());
  await page.reload();
  await page.click("[data-go=Academy]");
  await page.click("[data-ed=Models]");
  await page.getByText("No verified finishes yet").first().waitFor();
  await page.selectOption("#seat", "0");
  await page.click("#duel");
  await page.waitForSelector(".hud");
  await page.waitForFunction(
    () => Number(document.querySelector(".speed")?.textContent) > 25,
  );
  assert.match(await page.innerText(".tower"), /PPO/);
  await page.reload();
  await page.click("[data-go=mode2]");
  await page.click("[data-go=launch]");
  await page.selectOption("#pilotChoice", "0");
  await page.click("#host");
  await page.locator(".roster").getByText(/PPO/).waitFor();
  await page.click("#ready");
  await page.click("#start");
  await page.waitForFunction(
    () => Number(document.querySelector(".speed")?.textContent) > 25,
  );
  assert.deepEqual(errors, []);
  console.log("Labelled model duel and server controlled policy launched");
} finally {
  console.log(errors);
  await browser.close();
}
