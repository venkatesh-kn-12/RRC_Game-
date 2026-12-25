import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
const local =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
const result = spawnSync(
  process.env.APEX_PYTHON || (existsSync(local) ? local : "python"),
  ["-m", ...process.argv.slice(2)],
  { stdio: "inherit" },
);
process.exitCode = result.status ?? 1;
