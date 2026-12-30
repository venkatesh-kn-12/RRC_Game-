import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
mkdirSync("artifacts", { recursive: true });
const scenarios = process.env.SCENARIOS?.split(",") || [
  "determinism",
  "browser",
  "friends",
  "academy",
  "training",
  "models",
  "rc",
  "courses",
  "profile",
  "access",
  "neural-browser",
];
let failures = 0;
const path =
  "artifacts/results-" +
  (process.env.APEX_BROWSER || "all").replace(/[^a-z]/g, "-") +
  ".json";
const results = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
for (const engine of (
  process.env.APEX_BROWSER || "chromium,firefox,webkit,chrome,msedge"
).split(",")) {
  results[engine] ??= {};
  for (const test of scenarios) {
    if (!/^[a-z-]+$/.test(test) || !/^[a-z]+$/.test(engine))
      throw Error("Bad test name");
    const name = engine + "-" + test;
    const start = Date.now();
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "tests/" + test + ".ts"],
      {
        env: { ...process.env, APEX_BROWSER: engine },
        encoding: "utf8",
        // Software GL can take several seconds per frame. Bound the full lap
        // and six-course sweep separately from the shorter UI checks.
        timeout:
          process.env.LIBGL_ALWAYS_SOFTWARE === "1" &&
          (test === "browser" || test === "courses")
            ? 900000
            : 330000,
      },
    );
    writeFileSync(
      "artifacts/" + name + ".log",
      result.stdout + result.stderr + (result.error?.message || ""),
    );
    if (result.status !== 0) {
      failures++;
      console.error(
        name,
        (result.stderr || result.error?.message || result.stdout).slice(-1600),
      );
    }
    results[engine][test] = {
      pass: result.status === 0,
      seconds: (Date.now() - start) / 1000,
      ...(test === "determinism" ? { version: result.stdout.trim() } : {}),
    };
    console.log(
      name,
      result.status === 0 ? "pass" : "FAIL",
      results[engine][test].seconds,
    );
    writeFileSync(path, JSON.stringify(results, null, 2));
  }
}
if (failures) process.exitCode = 1;
