// One shared mesh per level and a common 1K print sheet.
import { execFileSync } from "node:child_process";
for (const [name, options] of [
  ["near", []],
  ["far", ["-si", "0.18", "-se", "0.008", "-sa"]],
]) {
  execFileSync(
    process.env.GLTFPACK || "gltfpack",
    [
      "-i",
      "artifacts/phase2/boards/board.glb",
      "-o",
      "assets/spielberg-" + name + ".glb",
      "-cc",
      "-kn",
      "-km",
      "-vpf",
      "-vtf",
      "-vn",
      "10",
      "-tc",
      "-tq",
      "8",
      "-tj",
      "3",
      ...options,
    ],
    { stdio: "inherit" },
  );
}
