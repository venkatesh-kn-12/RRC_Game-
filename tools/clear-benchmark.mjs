// npm run build first. Pass an output label, comma-separated cases, sample seconds and port. See docs/clear.md.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
const [label = "run", views = "1,8,8/Rain,20", duration = "10", port = "4782"] =
  process.argv.slice(2);
assert.match(label, /^[a-z0-9_-]+$/i);
const dest = "artifacts/clear/" + label;
fs.mkdirSync(dest, { recursive: true });
const server = spawn(process.execPath, ["--import", "tsx", "server/play.ts"], {
  windowsHide: true,
  env: { ...process.env, PORT: port, HOST: "127.0.0.1" },
  stdio: ["ignore", "pipe", "inherit"],
});

let browser;
const results = [];
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({
    channel: "chrome",
  });
  for (const id of views.split(",")) {
    const [code, weather = "Clear", fx = "auto", quality = "High"] =
        id.split("/"),
      count = Math.abs(+code),
      camera = +code > 0 ? 1 : 0,
      name =
        weather +
        "-" +
        (camera ? "driver-" : "chase-") +
        count +
        "-" +
        fx +
        "-" +
        quality;
    const p = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    });
    const errors = [];
    p.on("console", (m) => {
      if (
        m.type() === "error" ||
        /surface unavailable|GL_INVALID|Shader Error|WebGL: INVALID/.test(
          m.text(),
        )
      ) {
        errors.push(m.text());
        console.log(m.text().slice(0, 500));
      }
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    await p.addInitScript(
      ({ bots, camera, jolt, weather, fx, quality }) => {
        localStorage.apexSettings = JSON.stringify({
          track: 18,
          camera,
          bots,
          jolt,
          quality,
          weather,
          ...(quality === "Custom" && ["noPost", "bloomOnly", "raysOnly", "both"].includes(fx)
            ? {
                textures: "Ultra",
                bloom: ["bloomOnly", "both"].includes(fx),
                rays: ["raysOnly", "both"].includes(fx),
                resolution: 100,
              }
            : {}),
          motionBlur: fx === "blur",
          intro: false,
          graphicsVersion: 1,
          frameTarget: "Display",
          mute: true,
          lowMotion: false,
          laps: 3,
        });
        window.cpuTimes = [];
        window.gpuTimes = [];
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (fn) =>
          raf((now) => {
            const i = window.apexCapture?.samples.race?.length || 0,
              s = performance.now();
            fn(now);
            if (window.apexCapture?.samples.race?.length > i)
              window.cpuTimes.push(performance.now() - s);
          });
        const proto = WebGL2RenderingContext.prototype,
          get = proto.getQueryParameter;
        proto.getQueryParameter = function (q, k) {
          const t = get.call(this, q, k);
          if (k === this.QUERY_RESULT && t > 0) window.gpuTimes.push(t / 1e6);
          return t;
        };
      },
      {
        bots: count - 1,
        camera,
        weather,
        fx,
        quality,

        jolt: false,
      },
    );
    await p.goto(
      "http://127.0.0.1:" + port + "/?measure&cars=" + count + "&fx=" + fx,
      { waitUntil: "networkidle" },
    );
    const go = (id) =>
      p
        .locator('[data-go="' + id + '"]:visible')
        .first()
        .click();
    const shot = (kind) =>
      p.screenshot({ path: dest + "/" + name + kind + ".png" });
    await go("launch");
    p.setDefaultTimeout(25000);
    await p.locator(".lights i").first().waitFor();
    await p.waitForTimeout(1300);
    await shot("-start");
    await p.keyboard.press("l");
    await go("auto");
    await p.keyboard.press("l");
    await p.waitForFunction(() => window.apexCapture?.samples.race?.length > 1);

    const grid = await p.evaluate(() => {
      const samples = window.apexCapture.samples.grid.slice(15);
      return {
        n: samples.length,
        ms: samples.reduce((s, v) => s + v.ms, 0) / samples.length,
      };
    });
    const power = () =>
      p.evaluate(async () => {
        const b = (await navigator.getBattery?.()) ?? {};
        return { charging: b.charging, level: b.level };
      });
    const begin = await power();
    const stats = await p.evaluate(async (seconds) => {
      const { samples, gpu, quality } = window.apexCapture;
      const race = samples.race,
        i = race.length,
        t = performance.now();
      window.gpuTimes.length = 0;
      window.cpuTimes.length = 0;
      await new Promise((resolve) => {
        function step() {
          if (performance.now() - t >= seconds * 1000) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
      const f = race.slice(i);
      const ms = f.map((s) => s.ms),
        total = ms.reduce((a, b) => a + b, 0);
      const metric = (a) => {
        const list = a.slice().sort((a, b) => a - b);
        return {
          avg: a.reduce((s, n) => s + n, 0) / a.length,
          p95: list[Math.ceil(list.length * 0.95) - 1],
          n: a.length,
        };
      };
      const canvas = document.querySelector("#stage canvas");
      return {
        meter: document.querySelector(".frameMeter")?.textContent,
        gpu,
        quality,
        width: canvas.width,
        height: canvas.height,
        scale: f[0]?.scale,
        scales: [...new Set(f.map((v) => v.scale))],
        endScale: f.at(-1)?.scale,
        frames: f.length,
        seconds: total / 1000,
        fps: (f.length * 1000) / total,
        frame: metric(ms),
        cpu: metric(cpuTimes),
        gpuMs: metric(gpuTimes),
        draws: metric(f.map((s) => s.draws)),
        tris: metric(f.map((s) => s.tris)),
        speed: document.querySelector(".speed").textContent,
      };
    }, Number(duration));
    assert.doesNotMatch(
      stats.gpu,
      /SwiftShader|llvmpipe/i,
      "Software renderer active",
    );
    assert.match(stats.meter, /\d+ FPS · \d+\.\d ms/);
    if (["Clear", "Sunset", "Night"].includes(weather) && fx !== "base")
      assert.ok(
        await p.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .some((r) => r.name.includes("spielberg-clear")),
        ),
      );
    stats.grid = grid;
    stats.fetched = await p.evaluate(() =>
      [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ]
        .filter((r) => r.name.startsWith(location.origin))
        .map((r) => [new URL(r.name).pathname, r.encodedBodySize]),
    );
    stats.download = stats.fetched.reduce((s, r) => s + r[1], 0);
    console.log(
      name,
      JSON.stringify({ ...stats, fetched: undefined }, (_, v) =>
        typeof v === "number" ? +v.toFixed(2) : v,
      ),
    );
    results.push({
      name,
      begin,
      end: await power(),
      ...stats,
      browser: browser.version(),
    });
    fs.writeFileSync(dest + "/fps.json", JSON.stringify(results, null, 2));
    await shot("");
    if (
      label.includes("adaptive") &&
      camera &&
      count === 8 &&
      ["Clear", "Sunset", "Night"].includes(weather)
    ) {
      await p.waitForTimeout(1300);
      await shot("-turn");
      await p.keyboard.press("c");
      await p.waitForTimeout(550);
      await shot("-top");
      await p.keyboard.press("c");
      await p.waitForTimeout(600);
      await shot("-behind");
      await p.keyboard.press("c");
      await p.waitForTimeout(600);
      await p.keyboard.press("F3");
      await p.waitForTimeout(1400);
      await shot("-return");
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
