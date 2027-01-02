// Run locally with node tools/effect-benchmark.mjs rain|dry|auto|particles [track index] [seconds].
// Isolated Chrome profile, no screen capture. A full grid uses eight cars.
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const [group = "rain", index = "18", seconds = "4"] = process.argv.slice(2);
const cases = {
  auto: ["Clear/auto", "Rain/auto"],
  particles: ["Clear/normal", "Clear/plume", "Rain/noParticles", "Rain/sky"],
  rain: ["Rain/sky", "Rain/screen", "Rain/planar", "Rain/planar", "Rain/screen", "Rain/sky"],
  dry: ["Clear/base", "Clear/sky", "Clear/surface", "Clear/paint", "Clear/reflection",
    "Clear/haze", "Clear/shadows", "Clear/blur", "Sunset/normal", "Sunset/rays",
    "Night/normal", "Night/bloom"],
};
assert.ok(Object.hasOwn(cases, group) && /^\d+$/.test(index) && +seconds >= 2 && +seconds <= 30);
const dir = "artifacts/effects";
mkdirSync(dir, { recursive: true });
const file = dir + "/" + group + "-" + index + "-" + Date.now() + ".json";
const results = [];
const vite = await createServer({
  logLevel: "error",
  // Feed the existing replay input a constant two-rear-wheel demand in
  // the benchmark only. The driver, handling and production files stay intact.
  plugins: group === "particles" ? [{
    name: "benchmark-rear-plume",
    enforce: "pre",
    transform(source, id) {
      if (!id.endsWith("/src/race.ts")) return;
      const sample = "reduced, replay?.smoke)";
      assert.ok(source.includes(sample), "Smoke replay input changed");
      return source.replace("const smoke = garage ?", `const samplePlume = location.search.includes("fx=plume")
        ? Array.from({ length: 8 }, (_, i) => ({ smoke: i === 0 ? 0xffff0000 : 0 }))
        : undefined;
        const smoke = garage ?`).replace(sample, "reduced, samplePlume ?? replay?.smoke)");
    },
  }] : [],
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, open: false },
});
let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const id of cases[group]) {
    const [weather, fx] = id.split("/");
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", msg => {
      if (msg.type() === "error" || /surface unavailable|Shader Error|GL_INVALID|WebGL: INVALID/.test(msg.text()))
        errors.push(msg.text().slice(0, 170));
    });
    await page.addInitScript(({ track, weather, fx }) => {
      localStorage.apexSettings = JSON.stringify({
        graphicsVersion: 1, track, weather, camera: 0, bots: 7, laps: 3,
        quality: fx === "auto" ? "Auto" : "Custom", textures: "High", resolution: 100, vegetation: true,
        particles: fx !== "noParticles", shadows: true, reflections: true, haze: true,
        bloom: fx === "bloom", rays: fx === "rays", motionBlur: fx === "blur",
        frameTarget: "Display", mute: true, jolt: false, lowMotion: false,
        intro: false, ceremony: false,
      });
      const timing = window.effectTiming = { cpu: [], gpu: [], passes: 0 };
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => raf(now => {
        const n = window.apexCapture?.samples.race?.length ?? 0;
        const start = performance.now();
        fn(now);
        if (window.apexCapture?.samples.race?.length > n)
          timing.cpu.push(performance.now() - start);
      });
      const gl = WebGL2RenderingContext.prototype;
      const query = gl.getQueryParameter;
      gl.getQueryParameter = function(q, key) {
        const v = query.call(this, q, key);
        if (key === this.QUERY_RESULT && v > 0) timing.gpu.push(v / 1e6);
        return v;
      };
      const uniform = gl.uniform1i;
      const getLocation = gl.getUniformLocation;
      const modes = new WeakSet();
      gl.getUniformLocation = function(program, name) {
        const location = getLocation.call(this, program, name);
        if (location && name === "rainMode") modes.add(location);
        return location;
      };
      gl.uniform1i = function(location, v) {
        if (v && modes.has(location)) timing.passes |= v;
        uniform.call(this, location, v);
      };
    }, { track: +index, weather, fx });
    const query = new URLSearchParams({measure: "1", cars: "8"});
    if (weather === "Rain" && fx !== "auto") query.set("rainReflection", fx === "noParticles" ? "sky" : fx);
    else query.set("fx", fx);
    await page.goto(vite.resolvedUrls.local[0] + "?" + query, {waitUntil: "networkidle"});
    const go = name => page.locator('[data-go="' + name + '"]:visible').first().click();
    await go("launch");
    await page.locator(".lights i").first().waitFor();
    await page.waitForTimeout(1200);
    await page.keyboard.press("l");
    await go("auto");
    await page.keyboard.press("l");
    await page.waitForFunction(() => window.apexCapture?.samples.race?.length > 12)
      .catch(e => { throw new Error(errors[0] ?? e.message); });
    const row = await page.evaluate(async duration => {
      const {samples, gpu, quality} = window.apexCapture;
      const timing = window.effectTiming;
      const start = samples.race.length;
      timing.cpu.length = timing.gpu.length = 0;
      await new Promise(resolve => setTimeout(resolve, duration * 1000));
      const frames = samples.race.slice(start);
      const stat = a => {
        const sorted = a.slice().sort((a,b) => a-b);
        return a.length ? {n: a.length, mean: a.reduce((s,v) => s+v,0)/a.length,
          p95: sorted[Math.ceil(a.length * .95) - 1]} : null;
      };
      const canvas = document.querySelector("#stage canvas");
      return {gpu, quality, width: canvas.width, height: canvas.height,
        scales: [...new Set(frames.map(f => f.scale))],
        frame: stat(frames.map(f=>f.ms)), draws: stat(frames.map(f=>f.draws)),
        cpu: stat(timing.cpu), gpuMs: stat(timing.gpu), live: timing.passes,
        charging: (await navigator.getBattery?.())?.charging,
        speed: document.querySelector(".speed")?.textContent};
    }, +seconds);
    assert.ok(!errors.length, errors[0]);
    assert.ok(row.frame && row.width > 0 && row.height > 0, JSON.stringify(row));
    if (fx !== "auto") assert.ok(row.width === 1280 && row.height === 720, JSON.stringify(row));
    if (weather === "Rain" && fx !== "auto") assert.equal(row.live, {sky:0, noParticles:0, planar:1, screen:2}[fx], id);
    results.push({id, track: +index, seconds: +seconds, browser: browser.version(), cars: 8, ...row});
    writeFileSync(file, JSON.stringify(results,null,2) + "\n");
    await page.close();
  }
  console.log("PASS", file);
} catch (e) {
  console.error("FAIL", cases[group][results.length], e.message.slice(0,350));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await vite.close();
}
