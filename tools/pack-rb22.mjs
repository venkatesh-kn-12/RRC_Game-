// Use the native gltfpack v0.22 binary with Basis Universal support.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("assets", { recursive: true });
for (const [level, ratio] of [1, 0.055, 0.013, 0.004].entries()) {
  const args = [
    "-i",
    "artifacts/car-review/studio.glb",
    "-o",
    "assets/rb22-" + level + ".glb",
    // Keep named nodes, slot labels and the original local axle space.
    "-cc",
    "-kn",
    "-km",
    "-vpf",
    "-vp",
    "16",
    "-vtf",
    "-vn",
    "10",
    "-tc",
    "-tj",
    "3",
    "-tq",
    "7",
  ];
  if (level) args.push("-si", String(ratio), "-sa", "-tl", "128");
  execFileSync(process.env.GLTFPACK || "gltfpack", args, { stdio: "inherit" });
}
