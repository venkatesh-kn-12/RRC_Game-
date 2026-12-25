import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors: string[] = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
try {
  await p.goto(process.env.APEX_URL || "http://127.0.0.1:4173");
  await p.evaluate(() => {
    localStorage.apexSettings = JSON.stringify({
      track: 9,
      quality: "Low",
      intro: false,
      assist: "Realistic",
    });
  });
  await p.reload();
  await p.click("[data-go=Academy]");
  await p.click("[data-ed=Training]");
  await p.waitForSelector("#nnScores tr");
  await p.screenshot({ path: "artifacts/nn-training.png" });
  await p.click("#useMulti");
  await p.waitForSelector("[data-run]");
  await p.click("[data-ed=Models]");
  await p.selectOption("#seat", "0");
  await p.selectOption("#versus", "-3");
  await p.click("#duel");
  await p.waitForFunction(
    () => Number(document.querySelector(".speed")?.textContent) > 45,
    undefined,
    { timeout: 60000 },
  );
  assert.match(await p.innerText(".tower"), /BC\+PPO/);
  console.log(
    "Two independent neural drivers in browser",
    await p.innerText(".speed"),
  );
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser.close();
}
