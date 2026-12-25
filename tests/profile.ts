import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1366, height: 850 } });
const errors: string[] = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(45000);
try {
  await p.goto(process.env.APEX_URL || "http://localhost:5173");
  await p.evaluate(() => {
    localStorage.apexSettings = JSON.stringify({
      intro: false,
      camera: 0,
      track: 23,
      quality: "Low",
    });
  });
  await p.reload();
  await p.click("[data-go=Academy]");
  await p.click("[data-ed=Training]");
  await p.getByText("Learn from my driving", { exact: true }).click();
  await p.click("#capture");
  await p.waitForSelector(".lights i");
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => Number(document.querySelector(".speed")?.textContent) > 140,
  );
  await p.keyboard.up("w");
  await p.keyboard.press("Escape");
  await p.click("dialog [data-go=Race]");
  assert.ok(
    await p.evaluate(
      () => JSON.parse(localStorage.apexExamples)[0].length >= 30,
    ),
  );
  await p.click("[data-go=Academy]");
  await p.click("[data-ed=Training]");
  await p.selectOption("#method", "Imitation");
  await p.click("#train");
  await p.waitForSelector("[data-run]");
  assert.match(await p.innerText("[data-run]"), /Imitation/);
  await p.click("[data-go=profile]");
  const [guide] = await Promise.all([
    p.waitForEvent("popup"),
    p.click("a[href='/guide.html']"),
  ]);
  await guide.getByText("01 · Your first lap").waitFor();
  await guide.close();
  const saved = p.waitForEvent("download");
  await p.click("dialog [data-go=export]");
  assert.equal((await saved).suggestedFilename(), "apexlab.json");
  await p.click("dialog [data-go=erase]");
  await p.click("dialog [data-go=eraseYes]");
  await p.waitForFunction(
    () => !localStorage.apexExamples && !localStorage.apexRuns,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Manual demonstration, imitation, guide and guest export and deletion passed",
  );
} finally {
  console.log(errors);
  await browser.close();
}
