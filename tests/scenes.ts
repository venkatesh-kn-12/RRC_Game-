import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
const quality = process.env.QUALITY || "Medium",
  mode = process.env.RENDER || "normal",
  prefix = mode + "-" + quality;
const args = ["--enable-unsafe-swiftshader"];
if (mode !== "normal") args.push("--use-gl=angle", "--use-angle=swiftshader");
if (mode === "limited")
  args.push("--disable-gpu-rasterization", "--disable-accelerated-2d-canvas");
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args,
});
mkdirSync("artifacts/video", { recursive: true });
const demo = process.env.RECORD === "1",
  audioDemo = process.env.RECORD === "mix";
const ctx = await browser.newContext({
  viewport:
    mode === "normal"
      ? { width: 1100, height: 650 }
      : { width: 800, height: 450 },
  recordVideo: demo
    ? { dir: "artifacts/video", size: { width: 960, height: 568 } }
    : undefined,
});
const page = await ctx.newPage();
if (mode === "limited") {
  const cd = await ctx.newCDPSession(page);
  await cd.send("Emulation.setCPUThrottlingRate", { rate: 2 });
}
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 500));
});
page.setDefaultTimeout(60000);
const url =
  (process.env.APEX_URL || "http://127.0.0.1:4173") +
  "/?measure" +
  (audioDemo ? "&demoAudio" : "");
const read = () => page.evaluate(() => (window as any).apexCapture);
const go = (id: string) =>
  page
    .locator('[data-go="' + id + '"]:visible')
    .first()
    .click();
const shot = (name: string) =>
  page.screenshot({ path: "artifacts/" + prefix + "-" + name + ".png" });
try {
  await page.goto(url);
  await page.evaluate((q) => {
    localStorage.apexSettings = JSON.stringify({
      track: 9,
      laps: 1,
      bots: 3,
      intro: true,
      captions: true,
      quality: q,
      flashes: true,
      camera: 0,
    });
  }, quality);
  await page.reload();
  await go("Garage");
  await page.waitForFunction(
    () => (window as any).apexCapture?.samples.garage?.length > 14,
  );
  const garage = (await read()).samples.garage;
  await go("Race");
  await go("launch");
  await page.waitForSelector(".subtitle:not(:empty)");
  await shot("opening");
  if (audioDemo)
    await page.evaluate(() => {
      const canvas = document.querySelector("canvas") as HTMLCanvasElement;
      const stream = canvas.captureStream(24),
        a = (window as any).apexMix as MediaStream;
      if (!a?.getAudioTracks().length) throw Error("No audio mix");
      stream.addTrack(a.getAudioTracks()[0]);
      const recorder = new MediaRecorder(stream, {
        mimeType: "video/webm;codecs=vp8,opus",
        videoBitsPerSecond: 1350000,
      });
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.onstop = () => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob(parts, { type: "video/webm" }),
        );
        link.download = "ApexLab-drive.webm";
        link.click();
      };
      recorder.start(1000);
      (window as any).demo = recorder;
    });
  await page.waitForSelector(".lights i");
  await page.keyboard.press("l");
  await go("auto");
  await go("lab");
  await shot("grid");
  await page.waitForSelector(".result", { timeout: 210000 });
  await page.waitForTimeout(3200);
  await shot("podium");
  await page.click("#replay");
  await page.waitForTimeout(1700);
  if (audioDemo) {
    const download = page.waitForEvent("download");
    await page.evaluate(() => (window as any).demo.stop());
    await (await download).saveAs("artifacts/ApexLab-drive.webm");
  }
  const data = await read();
  data.samples.garage = garage;
  writeFileSync("artifacts/frames-" + prefix + ".json", JSON.stringify(data));
  const summary = Object.fromEntries(
    Object.keys(data.samples).map((k) => {
      const values = data.samples[k];
      const vals = (key: string) =>
        values.map((a: any) => a[key]).sort((a: number, b: number) => a - b);
      const ms = vals("ms");
      return [
        k,
        {
          frames: ms.length,
          p50: +ms[Math.floor(ms.length * 0.5)].toFixed(2),
          p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2),
          draws: vals("draws").at(-1),
          tris: vals("tris").at(-1),
          maps: vals("maps").at(-1),
          bins: [16.7, 33.4, 50, 100, 1e9].map(
            (b, i) =>
              ms.filter(
                (m: number) => m > [0, 16.7, 33.4, 50, 100][i] && m <= b,
              ).length,
          ),
          startScale: values[0].scale,
          scale: vals("scale").at(0),
          scales: values.flatMap((v: any, i: number) =>
            i === 0 || v.scale !== values[i - 1].scale
              ? [{ frame: i, scale: v.scale }]
              : [],
          ),
        },
      ];
    }),
  );
  console.log(prefix, summary, data.events);
  if (mode !== "normal" && summary.race.p50 > 40)
    assert.ok(
      summary.race.scale < summary.cinematic.startScale &&
        (summary.grid.startScale === 0.62
          ? summary.race.scale === 0.62
          : summary.race.scale < summary.grid.startScale),
      "Auto quality did not respond to slow rendering",
    );
  mkdirSync("docs/measurements", { recursive: true });
  writeFileSync(
    "docs/measurements/" + prefix + ".json",
    JSON.stringify({ summary, events: data.events, gpu: data.gpu }, null, 2),
  );
  for (const k of ["garage", "cinematic", "grid", "podium", "race", "replay"]) {
    const v = summary[k];
    assert.ok(v.frames > 0, k);
    if (quality === "Medium")
      assert.ok(
        v.draws <= 340 && v.tris <= 550000 && v.maps <= 96,
        JSON.stringify(v),
      );
  }
  for (const name of [
    "shot:visor",
    "grid:settled",
    "grid:first-red",
    "music:start",
    "crowd:start",
    "crowd:finish",
    "finish",
  ])
    assert.ok(
      data.events.some((v: any) => v.name === name),
      name,
    );
  assert.deepEqual(errors, []);
  console.log("Scene checks passed");
} catch (e) {
  await shot("error");
  console.log(errors);
  throw e;
} finally {
  const video = page.video();
  await ctx.close();
  if (video) await video.saveAs("artifacts/race-demo.webm");
  await browser.close();
}
