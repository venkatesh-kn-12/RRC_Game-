// Capture the local HyperFrames seek timeline at a fixed cadence, even on
// GPUs that cannot play the full-quality scene at 24 fps in real time.
import { chromium } from "playwright";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  for (const layout of ["wide", "phone"]) {
    if (process.argv[2] && process.argv[2] !== layout) continue;
    const dir = "artifacts/video-engine/grid-" + layout;
    execFileSync(process.execPath, ["tools/films/compose.mjs", "grid", layout, "720"]);
    const page = await browser.newPage();
    await page.goto(pathToFileURL(dir + "/index.html").href);
    await page.evaluate(() => window.__hf.buildReady.stage.then(() => true));
    const phone = layout === "phone";
    // The visor is closed throughout source frames 90–116. Keep the wrist,
    // shoulders, other vehicles and graphics entirely outside both gates.
    const crop = phone ? "306:544:556:0" : "928:522:170:6";
    const scale = phone ? "720:1280" : "1280:720";
    const filter = [
      "[1:v]trim=start_frame=90:end_frame=117,crop=" + crop +
      ",settb=1/24000,setpts=(PTS-STARTPTS)*2.25,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1," +
      "trim=end_frame=54,scale=" + scale + ":flags=lanczos,setsar=1,setpts=PTS+60[visor]",
      "[0:v][visor]overlay=enable='between(n,60,113)':eof_action=repeat," +
      "eq=contrast=1.04:saturation=0.94,vignette=PI/6,format=yuv420p[out]",
    ].join(";");
    const encoder = spawn("ffmpeg", [
      "-y", "-v", "error", "-f", "image2pipe", "-framerate", "24", "-c:v", "mjpeg", "-i", "-",
      "-i", "raw videos/Racing_driver_prepares_and_starts_6e957fb3.mp4",
      "-filter_complex", filter, "-map", "[out]", "-an", "-c:v", "libx264",
      "-threads", "4", "-crf", "16", "-movflags", "+faststart", dir + "/picture.mp4",
    ], { stdio: ["pipe", "ignore", "inherit"] });
    const done = once(encoder, "close");
    try {
      let frame;
      for (let i = 0; i < 288; i++) {
        if (i < 60 || i > 113) {
          const data = await page.evaluate((n) => {
            window.__timelines.main.seek(n / 24);
            return document.querySelector("canvas").toDataURL("image/jpeg", 0.98).split(",")[1];
          }, i);
          frame = Buffer.from(data, "base64");
        }
        if (!encoder.stdin.write(frame)) await once(encoder.stdin, "drain");
      }
    } finally {
      encoder.stdin.end();
      await page.close();
    }
    if ((await done)[0]) throw Error("Grid capture failed");
    console.log(layout, "PASS");
  }
} finally {
  await browser.close();
}
