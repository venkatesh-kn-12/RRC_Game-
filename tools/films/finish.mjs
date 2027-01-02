// node --import tsx tools/films/finish.mjs loading|grid
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { filmRate, filmSamples } from "../../src/filmSound.ts";

const [film, only] = process.argv.slice(2);
if (!["loading", "grid"].includes(film)) throw Error("Choose loading or grid");
const grid = film === "grid";
const work = "artifacts/video-engine",
  destination = "artifacts/films";
mkdirSync(destination, { recursive: true });
const sound = work + "/" + film + ".f32le";
writeFileSync(sound, Buffer.from(filmSamples(grid).buffer));
const ff = (...args) =>
  execFileSync("ffmpeg", ["-y", "-v", "error", "-nostdin", ...args], {
    stdio: "inherit",
  });

function verify(path, phone, movie) {
  const { streams } = JSON.parse(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_streams",
      "-of",
      "json",
      path,
    ]),
  );
  const [s, a] = streams;
  const width = movie || grid ? 1280 : 768,
    height = movie || grid ? 720 : 432;
  if (
    s.codec_name !== "h264" ||
    s.width !== (phone ? height : width) ||
    s.height !== (phone ? width : height) ||
    +s.nb_frames !== (grid ? 288 : 192) ||
    +s.duration !== (grid ? 12 : 8) ||
    (movie
      ? a?.codec_name !== "aac" ||
        Math.abs(Number(a.duration) - Number(s.duration)) > 0.05
      : !!a)
  )
    throw Error("Invalid output " + path);
  ff("-xerror", "-i", path, "-f", "null", "-");
  console.log(path, Math.round(statSync(path).size / 1024), "KiB PASS");
}
for (const orientation of ["wide", "phone"]) {
  if (only && only !== orientation) continue;
  const phone = orientation === "phone";
  const input = work + "/" + film + "-" + orientation + "/picture.mp4";
  const file =
    destination +
    "/" +
    (grid ? "Garage-to-grid" : "Night-run") +
    "-" +
    orientation +
    ".mp4";
  ff(
    "-i",
    input,
    "-f",
    "f32le",
    "-ar",
    String(filmRate),
    "-ac",
    "1",
    "-i",
    sound,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "96k",
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
    "-map_metadata",
    "-1",
    file,
  );
  verify(file, phone, true);
  if (grid) {
    const runtime = "public/grid-" + orientation + ".mp4";
    ff("-i", input, "-an", "-c:v", "libx264", "-threads", "3", "-crf", "20",
      "-preset", "slow", "-movflags", "+faststart", "-map_metadata", "-1", runtime);
    verify(runtime, phone, false);
  } else {
    const runtime = "public/loading-" + orientation + ".mp4";
    ff(
      "-i",
      input,
      "-an",
      "-vf",
      phone ? "scale=432:768:flags=lanczos" : "scale=768:432:flags=lanczos",
      "-threads",
      "3",
      "-c:v",
      "libx264",
      "-crf",
      "23",
      "-preset",
      "medium",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-map_metadata",
      "-1",
      runtime,
    );
    verify(runtime, phone, false);
  }
}
