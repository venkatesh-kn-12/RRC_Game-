// Run from the project root after the Blender 5.3 gantry export.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const check = process.argv.includes("--check");
const local = "artifacts/jolt/meshopt/gltfpack.exe";
const packer = process.env.GLTFPACK || (existsSync(local) ? local : "gltfpack");
const manifest = "assets/graphics-sizes.json";
const sizes = JSON.parse(readFileSync(manifest, "utf8"));
try {
  for (const [i, tier] of ["low", "medium", "high", "ultra"].entries()) {
    const name = "spielberg-gantry-" + tier + ".glb";
    const file = "assets/" + name;
    if (!check) execFileSync(packer, [
      "-i", "artifacts/gantry/" + tier + ".glb", "-o", file, "-cc", "-km", "-kn",
      "-vpf", "-vtf", "-tc", "-tu", "-tq", "3", "-tj", "3", "-tl", i < 2 ? "512" : "1024",
    ], { windowsHide: true, stdio: "pipe" });
    const b = readFileSync(file);
    const glb = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
    const triangles = glb.meshes.flatMap(m => m.primitives)
      .reduce((n, p) => n + glb.accessors[p.indices].count / 3, 0);
    assert.ok(triangles <= 800 * 2 ** i, tier + " triangles " + triangles);
    assert.ok(glb.extensionsUsed.includes("EXT_meshopt_compression"));
    assert.ok(glb.images.length === 2 && glb.images.every(img => img.mimeType === "image/ktx2"));
    for (const part of ["Timing", "Fascia", "Start1", "Start2", "Start3", "Start4", "Start5"])
      assert.ok(glb.materials.some(m => m.name === part), tier + " missing " + part);
    if (check) assert.equal(sizes[name], b.length);
    sizes[name] = b.length;
  }
  if (!check) writeFileSync(manifest, JSON.stringify(sizes, null, 2) + "\n");
  console.log("PASS");
} catch (e) {
  console.error("FAIL", e.stderr?.toString().slice(-200) || e.message);
  process.exitCode = 1;
}
