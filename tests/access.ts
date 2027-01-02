import { launch } from "./engine";
import assert from "node:assert/strict";
const browser = await launch();
const page = await browser.newPage();
page.setDefaultTimeout(50000);
try {
  await page.goto(process.env.APEX_URL || "http://127.0.0.1:4173");
  await page.waitForSelector(".opening");
  await page.keyboard.press("Space");
  await page.locator("[data-go=launch]").focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(".movie .subtitle:not(:empty)");
  await page.keyboard.press("Space");
  await page.waitForSelector(".lights i");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  assert.equal(await page.locator(".opening").count(), 0);
  await page.locator("[data-go=launch]").focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(".lights i");
  assert.equal(await page.locator(".movie").count(), 0);
  console.log("Keyboard start, captions, skip and reduced motion passed");
} finally {
  await browser.close();
}
