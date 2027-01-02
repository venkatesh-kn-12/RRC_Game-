// Offline production tools are kept outside the browser and training environment.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const work = join(root, "artifacts", "video-engine");
const win = process.platform === "win32";
const python = join(work, "venv", win ? "Scripts/python.exe" : "bin/python");
const portable = join(work, "node-v22.24.0-win-x64", "node.exe");
const node = win && existsSync(portable) ? portable : process.execPath;
const launcher = join(
  homedir(),
  ".agents/skills/hyperframes/scripts/plugin-cli.mjs",
);
const hf = [node, launcher, "--cli-version", "0.10.87"];
const models = join(work, "models");
const commands = {
  hf,
  ffmpeg: ["ffmpeg", "-hide_banner"],
  ffprobe: ["ffprobe", "-hide_banner"],
  whisper: [
    python,
    "-m",
    "whisper",
    "--model_dir",
    models,
    "--model",
    "tiny.en",
    "--fp16",
    "False",
    "--output_dir",
    work,
  ],
  voice: [python, "-m", "edge_tts"],
};

function run(argv, capture = false) {
  const [file, ...args] = argv;
  const result = spawnSync(file, args, {
    windowsHide: true,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    env: {
      ...process.env,
      PATH: [dirname(node), process.env.PATH].join(delimiter),
      PYTHONUTF8: "1",
      DO_NOT_TRACK: "1",
      HYPERFRAMES_TELEMETRY_DISABLED: "1",
      HYPERFRAMES_NO_UPDATE_CHECK: "1",
    },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout?.trim();
}

function inventory() {
  for (const dir of ["raw videos", "style reference"]) {
    const path = join(root, dir);
    for (const name of readdirSync(path).filter((n) =>
      /\.(mp4|webm|mov|mkv)$/i.test(n),
    )) {
      const info = JSON.parse(
        run(
          [
            "ffprobe",
            "-v",
            "error",
            "-of",
            "json",
            "-show_entries",
            "stream=codec_type,codec_name,width,height:format=duration",
            join(path, name),
          ],
          true,
        ),
      );
      const video = info.streams.find((s) => s.codec_type === "video");
      if (!video) throw new Error(`No video stream in ${name}`);
      const sound = info.streams.find((s) => s.codec_type === "audio");
      const duration = info.format.duration
        ? Number(info.format.duration).toFixed(2) + "s"
        : "untimed";
      console.log(
        `${dir}/${name}  ${video.width}x${video.height}  ${duration}  ${video.codec_name}  ${sound?.codec_name ?? "silent"}`,
      );
    }
  }
}

const [command = "check", ...args] = process.argv.slice(2);
try {
  if (command === "check") {
    for (const tool of ["ffmpeg", "ffprobe"]) {
      console.log(run([tool, "-version"], true).split(/\r?\n/)[0]);
    }
    console.log("HyperFrames", run([...hf, "--version"], true));
    run([
      python,
      "-c",
      [
        "import sys, whisper, edge_tts",
        "from importlib.metadata import version",
        "print('edge-tts', version('edge-tts'))",
        "whisper.load_model(sys.argv[1], device='cpu')",
        "print('Whisper', version('openai-whisper'), 'tiny.en loaded')",
      ].join("\n"),
      join(models, "tiny.en.pt"),
    ]);
  } else if (command === "inventory") {
    inventory();
  } else if (Object.hasOwn(commands, command)) {
    run([...commands[command], ...args]);
  } else {
    throw new Error(
      "Use check, inventory, hf, ffmpeg, ffprobe, whisper or voice.",
    );
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
