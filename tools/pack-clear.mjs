import { copyFileSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
for (const [suffix, scale] of [
  ["", "1"],
  ["-medium", "0.5"],
  ["-low", "0.25"],
])
  execFileSync(
    process.env.GLTFPACK || "gltfpack",
    [
      "-i",
      "artifacts/clear/surface.glb",
      "-o",
      `assets/spielberg-clear${suffix}.glb`,
      "-ts",
      scale,
      "-cc",
      "-kn",
      "-km",
      "-vpf",
      "-vtf",
      "-tc",
      "-tu",
      "normal",
      "-tq",
      "8",
      "-tj",
      "3",
    ],
    { stdio: "inherit" },
  );

copyFileSync(
  "artifacts/clear/kloofendal_48d_partly_cloudy_puresky_2k.hdr",
  "assets/spielberg-sun-ultra.hdr",
);
const files = [
  "rb22-0.glb",
  "rb22-1.glb",
  "rb22-2.glb",
  "rb22-3.glb",
  "rb22-equipment.glb",
  "spielberg-near.glb",
  "spielberg-far.glb",
  ...["low","medium","high","ultra"].map(t => "spielberg-gantry-"+t+".glb"),
  ...["low","medium","high","ultra"].flatMap(t => ["spielberg-fans-"+t+".glb","spielberg-bay-"+t+".glb"]),
  ...["low","medium","high","ultra"].map(t => "circuit-kit-"+t+".glb"),
  ...["low","medium","high","ultra"].flatMap(t => ["celebration/driver-"+t+".glb", "celebration/podium-"+t+".glb"]),
  "spielberg-clear.glb",
  "spielberg-clear-low.glb",
  "spielberg-clear-medium.glb",
  "spielberg-sun.hdr",
  "spielberg-sun-ultra.hdr",
];
writeFileSync(
  "assets/graphics-sizes.json",
  JSON.stringify(
    Object.fromEntries(files.map((f) => [f, statSync("assets/" + f).size])),
    null,
    2,
  ) + "\n",
);
