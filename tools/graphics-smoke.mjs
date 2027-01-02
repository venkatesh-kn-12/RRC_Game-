import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const server = spawn(process.execPath, ["--import", "tsx", "server/play.ts"], {
  windowsHide: true,
  env: { ...process.env, HOST: "127.0.0.1", PORT: "4797" },
  stdio: ["ignore", "pipe", "inherit"],
});
const weather = process.argv.includes("--night")
  ? "Night"
  : process.argv.includes("--sunset") ? "Sunset" : "Clear";
const dest = "artifacts/" + weather.toLowerCase() + "/device/";
const url = "http://127.0.0.1:4797/";
mkdirSync(dest, { recursive: true });
let browser;
const errors = [];
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({ channel: "chrome" });
  for (const [width, height] of [
    [1920, 1080],
    [844, 390],
    [390, 844],
  ]) {
    const mobile = width < 900;
    const detail = !mobile && weather !== "Clear" ? "High" : "Low";
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const shot = (name) =>
      p.screenshot({ path: dest + width + "-" + name + ".png" });
    const control = (s) => p.locator('[data-go="' + s + '"]:visible').first();
    const opt = (id) => p.locator('dialog [data-key="' + id + '"]');
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (
        m.type() === "error" ||
        /surface unavailable|INVALID_OPERATION|photo failed|Shader Error/.test(
          m.text(),
        )
      ) {
        console.log(m.text().slice(0, 380));
        errors.push(m.text().slice(0, 350));
      }
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await p.addInitScript((weather) => {
      if (!localStorage.apexSettings)
        localStorage.apexSettings = JSON.stringify({
          track: 18,
          camera: 1,
          bots: 3,
          weather,
          intro: false,
          mute: true,
        });
    }, weather);
    await p.goto(url + "?measure", { waitUntil: "networkidle" });
    await control("settings").click();
    assert.equal(await opt("quality").inputValue(), "Auto");
    await opt("quality").selectOption("Ultra");
    await p.locator(".gpuNote.warn").waitFor();
    await opt("quality").selectOption("Custom");
    await opt("textures").selectOption(detail);
    for (const k of ["shadows", "reflections", "particles", "vegetation"])
      await opt(k).uncheck();
    await opt("bloom").check();
    await opt("rays").check();
    await opt("resolution").evaluate((el) => {
      el.value = "75";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await shot("custom");
    await p.reload({ waitUntil: "networkidle" });
    await control("settings").click();
    assert.equal(await opt("quality").inputValue(), "Custom");
    assert.equal(await opt("resolution").inputValue(), "75");
    assert.equal(await opt("bloom").isChecked(), true);
    if (mobile) await opt("quality").selectOption("Auto");
    await p.keyboard.press("Escape");
    await control("launch").click();
    await p.waitForSelector(".lights i");
    await p.waitForTimeout(2150);
    await shot("grid");
    const canvas = p.locator("#stage canvas");
    console.log(width, await canvas.getAttribute("data-graphics"));
    if (mobile) {
      for (const id of ["gas", "brake", "left", "right"]) {
        const b = p.locator('[data-drive="' + id + '"]');
        const r = await b.boundingBox();
        assert.ok(
          r &&
            r.y + r.height <= height + 1 &&
            r.x + r.width <= width + 1 &&
            r.x >= 0,
        );
        await b.tap();
      }
      await control("reset").tap();
    } else {
      assert.equal(await canvas.getAttribute("data-graphics"), "Custom · " + detail);
      assert.equal(await canvas.evaluate((c) => c.width), 1440);
      await p.waitForFunction(
        () => window.apexCapture.samples.race?.length > 5,
      );
      await p.keyboard.down("w");
      await p.waitForTimeout(1850);
      await p.keyboard.up("w");
      await p.keyboard.press("Escape");
      await p.locator("#photo").click();
      await p.waitForSelector(".photoReview", { timeout: 60000 });
      const dl = p.waitForEvent("download");
      await p.locator("dialog a[download]").click();
      await (await dl).saveAs(dest + "ultra.png");
      const buf = readFileSync(dest + "ultra.png");
      assert.equal(buf.readUInt32BE(16), 3840);
      await p.locator("#resume").click();
      const i = await canvas.evaluate((c) => {
        const ext = c.getContext("webgl2").getExtension("WEBGL_lose_context");
        c.addEventListener(
          "webglcontextlost",
          () => setTimeout(() => ext.restoreContext(), 400),
          { once: true },
        );
        ext.loseContext();
        return window.apexCapture.samples.race.length;
      });
      await p.waitForFunction(
        (n) => window.apexCapture.samples.race.length > n + 50,
        i,
      );
      await shot("restored");
      await p.keyboard.press("c");
      await p.waitForTimeout(300);
      await p.keyboard.press("c");
      await p.waitForTimeout(300);
      await p.keyboard.press("c");
      await p.waitForTimeout(300);
      await p.keyboard.press("Escape");
      await p.locator("#resume").click();
    }
    await p.close();
  }
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url + "?benchmark&cars=8");
  await p.locator("#testLevel").selectOption("Medium");
  await p.locator("#testWeather").selectOption(weather);
  await p.locator("#testDevice").fill("HP 15s · i5 · Iris Xe");
  await p.locator("#quickTest").click();
  await p.locator("#quickSave").waitFor({ timeout: 65000 });
  await p.screenshot({ path: dest + "report.png" });
  const dl = p.waitForEvent("download");
  await p.locator("#quickSave").click();
  await (await dl).saveAs(dest + "report.json");
  const report = JSON.parse(readFileSync(dest + "report.json", "utf8"));
  assert.ok(
    report.gpu &&
      report.weather === weather &&
      report.startGrid.frames > 0 &&
      report.level === "Medium" &&
      report.fps > 0 &&
      report.frameTimeMs > 0,
  );
  console.log(report.device, report.level, report.fps, report.frameTimeMs);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.kill();
}
