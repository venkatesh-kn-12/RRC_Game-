import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
});
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(process.env.APEX_URL || "http://localhost:5173");
  await page.click("[data-go=Academy]");
  await page.waitForSelector("#stats:not(:empty)");
  assert.equal(await page.locator("[data-index]").count(), 12);
  await page.locator("[data-param=speed]").fill("1.1");
  await page.screenshot({ path: "artifacts/academy.png" });
  await page.locator(".adjust summary").nth(1).click();
  const program = await page.inputValue("#program");
  assert.ok(program.includes("speed = 1.1"));
  await page.fill("#program", "speed = 400");
  await page.click("#apply");
  assert.match(await page.innerText("#effect"), /between/);
  await page.fill("#program", program.replace("1.1", "1.4"));
  await page.click("#apply");
  assert.equal(await page.inputValue("[data-param=speed]"), "1.4");
  for (let i = 0; i < 12; i++) {
    await page.click('[data-index="' + i + '"]');
    await page.click("[data-answer=true]");
  }
  await page.click("#classroom");
  const f = page.waitForEvent("download");
  await page.getByText("Export progress", { exact: true }).click();
  await page
    .locator(".classDialog input[type=file]")
    .setInputFiles({
      name: "student.json",
      mimeType: "application/json",
      buffer: await import("node:fs/promises").then(async (fs) =>
        fs.readFile((await (await f).path())!),
      ),
    });
  await page
    .getByText("1 of 1 matching submissions completed this lesson.")
    .waitFor();
  await page.reload();
  await page.click("[data-go=Academy]");
  await page.getByText(/12 \/ 12 complete/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "All lessons, slider and code parity, invalid input, saved progress and class report passed",
  );
} finally {
  await browser.close();
}
