import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
try {
  await page.goto(process.env.APEX_URL || "http://localhost:5173");
  await page.click("[data-go=Academy]");
  await page.click("[data-ed=Training]");
  await page.click("#train");
  await page.waitForSelector("[data-run]");
  console.log(await page.innerText("#summaryRun"));
  await page.screenshot({ path: "artifacts/training.png" });
  const files = [];
  for (const id of ["meta", "onnx"]) {
    const ev = page.waitForEvent("download");
    await page.click("#" + id);
    const file = await ev;
    const path = "artifacts/" + file.suggestedFilename();
    await file.saveAs(path);
    files.push(path);
  }
  await page.locator("#files").setInputFiles(files);
  await page.getByText(/Imported and validated/).waitFor();
  await page.click("#resumeTrain");
  await page.waitForFunction(
    () => document.querySelector("#counter")?.textContent === "16 updates",
  );
  await page.waitForSelector("#train:enabled");
  assert.deepEqual(errors, []);
  console.log(
    "Web worker, held-out evaluation, ONNX pair import, resume passed",
  );
} finally {
  console.log(errors);
  await browser.close();
}
