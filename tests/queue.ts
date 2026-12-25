import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.APEX_URL || "http://localhost:5173");
  await page.click("[data-go=Academy]");
  await page.click("[data-ed=Training]");
  await page.selectOption("#nnMethod", "ppo");
  await page.click("#nnStart");
  await page.waitForSelector("#nnResume:enabled", { timeout: 180000 });
  assert.match(await page.innerText("#nnStatus"), /256 steps/);
  await page.click("#nnResume");
  await page.waitForFunction(
    () =>
      document.querySelector("#nnStatus")?.textContent?.includes("512 steps"),
    undefined,
    { timeout: 180000 },
  );
  await page.click("#nnStart");
  await page.click("#nnStop:enabled");
  await page.waitForFunction(() =>
    document.querySelector("#nnStatus")?.textContent?.includes("cancelled"),
  );
  assert.deepEqual(errors, []);
  console.log("UI PPO, saved model, resume and cancel passed");
} finally {
  await browser.close();
}
