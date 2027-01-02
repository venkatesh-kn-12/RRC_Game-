// Run after the isolated Blender cockpit export. Keep coordinate precision
// on the fitted glyphs, original pivot names and the 2K detail atlas.
import { execFileSync } from "node:child_process";

execFileSync(
  process.env.GLTFPACK || "gltfpack",
  [
    "-i",
    "artifacts/phase2/car/equipment.glb",
    "-o",
    "assets/rb22-equipment.glb",
    "-cc",
    "-kn",
    "-km",
    "-vpf",
    "-vp",
    "18",
    "-vtf",
    "-vn",
    "10",
    "-tc",
    "-tu",
    "-tq",
    "8",
    "-tj",
    "3",
  ],
  { stdio: "inherit" },
);
