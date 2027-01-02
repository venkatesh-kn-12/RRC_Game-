import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = "artifacts/grandstand";
const dest = "assets";
const check = process.argv.includes("--check");
const peopleOnly = process.argv.includes("--people");
const kitOnly = process.argv.includes("--kit");
const report = {};
const fileName = (key) =>
  (key.startsWith("kit-") ? "circuit-" : "spielberg-") + key + ".glb";
function pack(input, file, ratio, error, limit = 0) {
  const path = join(dest, fileName(file));
  if (!check)
    execFileSync(
      process.env.GLTFPACK || "gltfpack",
      [
        "-i",
        join(source, input + ".glb"),
        "-o",
        path,
        "-kn",
        "-km",
        "-cc",
        "-vpf",
        "-vtf",
        ...(ratio < 1
          ? ["-si", String(ratio), "-se", String(error), "-sa"]
          : []),
        ...(limit
          ? ["-tc", "-tu", "-tq", "3", "-tj", "3", "-tl", String(limit)]
          : []),
      ],
      { stdio: "pipe", windowsHide: true },
    );
  const buf = readFileSync(path);
  const d = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
  if (!d.extensionsUsed.includes("EXT_meshopt_compression"))
    throw Error(file + " meshopt");
  if (limit && !d.extensionsUsed.includes("KHR_texture_basisu"))
    throw Error(file + " textures");
  const counts = {};
  for (const n of d.nodes.filter((n) => n.mesh !== undefined)) {
    const parts = d.meshes[n.mesh].primitives;
    counts[n.name] = parts.reduce(
      (s, p) => s + d.accessors[p.indices].count / 3,
      0,
    );
    if (
      input === "spectators" &&
      (parts.length !== 1 ||
        parts[0].targets?.length !== 3 ||
        parts[0].attributes.COLOR_0 === undefined ||
        counts[n.name] < 120)
    )
      throw Error(file + " " + n.name + " pose data");
  }
  const expected = input.startsWith("kit-")
    ? ["PitBlock", "Tower", "Post", "Tent", "Guard", "Fir", "Tussock", "Stones"]
    : input === "spectators"
      ? Array.from({ length: 8 }, (_, i) => "Fan" + i)
      : ["Bay", "Silhouettes"];
  if (d.nodes.filter((n) => n.mesh !== undefined).length !== expected.length)
    throw Error(file + " unexpected meshes " + Object.keys(counts).join(","));
  for (const id of expected) {
    if (!counts[id]) throw Error(file + " missing " + id);
  }
  report[file] = { bytes: buf.length, counts };
}
try {
  for (const [tier, ratio, limit] of [
    ["low", 0.02, 512],
    ["medium", 0.05, 768],
    ["high", 0.1, 1024],
    ["ultra", 0.195, 1024],
  ]) {
    if (!peopleOnly) pack("kit-" + tier, "kit-" + tier, 1, 0);
    if (kitOnly) continue;
    pack("spectators", "fans-" + tier, ratio, ratio < 0.04 ? 0.14 : 0.065);
    if (!peopleOnly) pack("bay-" + tier, "bay-" + tier, 1, 0, limit);
  }
  writeFileSync(
    join(source, kitOnly ? "kit-geometry.json" : "geometry.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  const manifest = join(dest, "graphics-sizes.json");
  const sizes = JSON.parse(readFileSync(manifest, "utf8"));
  for (const [key, r] of Object.entries(report)) {
    const file = fileName(key);
    if (check && sizes[file] !== r.bytes)
      throw Error(file + " size " + r.bytes);
    sizes[file] = r.bytes;
  }
  if (!check) writeFileSync(manifest, JSON.stringify(sizes, null, 2) + "\n");
  console.log("PASS");
} catch (e) {
  console.error("FAIL", e.stderr?.toString().slice(-200) || e.message);
  process.exitCode = 1;
}
