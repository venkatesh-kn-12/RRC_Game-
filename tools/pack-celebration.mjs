// Run celebration_awards.py on the Blender driver before packing the ceremony.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const cache = join(root, "artifacts", "celebration");
const dest = join(root, "assets", "celebration");
const local = join(root, "artifacts", "jolt", "meshopt", "gltfpack.exe");
const packer = process.env.GLTFPACK || (existsSync(local) ? local : "gltfpack");
mkdirSync(dest, { recursive: true });
const tiers = [
  ["low", 4000, 512],
  ["medium", 8000, 1024],
  ["high", 16000, 1024],
  ["ultra", 32000, 2048],
];
const inspect = (file) => {
  const b = readFileSync(file);
  const doc = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
  const parts = doc.meshes.flatMap((m) => m.primitives);
  const triangles = parts.reduce(
    (n, p) => n + doc.accessors[p.indices].count / 3,
    0,
  );
  return { doc, triangles, bytes: b.length };
};
try {
  const sizes = {};
  for (const [tier, budget, texture] of tiers) {
    const input = join(cache, "awards.glb");
    const output = join(dest, "driver-" + tier + ".glb");
    const ratio = process.argv.includes("--check")
      ? 1
      : Math.min(1, (budget * 0.965) / inspect(input).triangles);
    if (!process.argv.includes("--check"))
      execFileSync(
        packer,
        [
          "-i",
          input,
          "-o",
          output,
          "-cc",
          "-kn",
          "-km",
          "-vpf",
          "-vtf",
          "-af",
          "30",
          "-tc",
          "-tu",
          "normal",
          "-tq",
          "3",
          "-tj",
          "3",
          "-tl",
          String(texture),
          "-si",
          String(ratio),
          "-sa",
          "-se",
          "0.1",
          "-sv",
        ],
        { windowsHide: true, stdio: "pipe" },
      );
    const { doc, bytes, triangles } = inspect(output);
    const duration = (name) =>
      Math.max(
        ...doc.animations
          .find((a) => a.name === name)
          .samplers.map((s) => doc.accessors[s.input].max[0]),
      );
    const seconds = duration("Victory");
    if (
      triangles > budget ||
      triangles < budget * 0.48 ||
      doc.skins?.[0].joints.length !== 52 ||
      doc.skins.length !== 1 ||
      doc.animations?.length !== 3 ||
      Math.abs(duration("Lift") - 1.6) > 0.04 ||
      Math.abs(duration("Applause") - 28 / 60) > 0.04 ||
      Math.abs(seconds - 512 / 60) > 0.05 ||
      doc.nodes.some((n) => n.mesh != null && n.skin !== 0) ||
      !doc.extensionsUsed.includes("EXT_meshopt_compression") ||
      !doc.extensionsUsed.includes("KHR_texture_basisu") ||
      doc.images?.length !== 1 ||
      doc.images[0].mimeType !== "image/ktx2" ||
      doc.materials.some((m) =>
        /iris|skin|eye|teeth|hair|face/i.test(m.name),
      ) ||
      !["Blue mirror", "Team enamel", "Race twill", "Team panels"].every((n) =>
        doc.materials.some((m) => m.name === n),
      )
    )
      throw Error(
        JSON.stringify({
          tier,
          triangles,
          budget,
          seconds,
          materials: doc.materials.map((m) => m.name),
        }),
      );
    sizes[tier] = { triangles, bytes, seconds };
    const stage = join(dest, "podium-" + tier + ".glb");
    if (!process.argv.includes("--check"))
      execFileSync(
        packer,
        [
          "-i",
          join(cache, "podium-" + tier + ".glb"),
          "-o",
          stage,
          "-cc",
          "-kn",
          "-km",
          "-vpf",
        ],
        { windowsHide: true, stdio: "pipe" },
      );
    const venue = inspect(stage);
    if (
      !["Stage", "Step1", "Step2", "Step3", "WinnersCup"].every((label) =>
        venue.doc.nodes.some((n) => n.name === label),
      ) ||
      !venue.doc.extensionsUsed.includes("EXT_meshopt_compression")
    )
      throw Error("Missing podium nodes " + tier);
    sizes[tier].podium = { triangles: venue.triangles, bytes: venue.bytes };
  }
  const manifest = join(root, "assets", "graphics-sizes.json");
  const files = JSON.parse(readFileSync(manifest, "utf8"));
  const check = process.argv.includes("--check");
  for (const [tier, driver] of Object.entries(sizes)) {
    for (const [kind, size] of [
      ["driver", driver.bytes],
      ["podium", driver.podium.bytes],
    ]) {
      const name = `celebration/${kind}-${tier}.glb`;
      if (check && files[name] !== size)
        throw Error(`${name} expected ${size}, recorded ${files[name]}`);
      files[name] = size;
    }
  }
  if (!check) {
    writeFileSync(manifest, JSON.stringify(files, null, 2) + "\n");
    writeFileSync(
      join(cache, "driver-sizes.json"),
      JSON.stringify(sizes, null, 2),
    );
  }
  console.log("PASS");
} catch (e) {
  console.error("FAIL", e.stderr?.toString().slice(-220) || e.message);
  process.exitCode = 1;
}
