import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
const outdir = "artifacts/extension";
await mkdir(outdir, { recursive: true });
for (const f of [
  "background.js",
  "bridge.js",
  "manifest.json",
  "panel.html",
  "README.md",
  "LICENSE.txt",
])
  await copyFile("extension/" + f, outdir + "/" + f);
for (const ext of ["mjs", "wasm"])
  await copyFile(
    "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded." + ext,
    outdir + "/engine." + ext,
  );
await build({
  entryPoints: ["extension/panel.js", "extension/driver.js"],
  bundle: true,
  format: "esm",
  target: "chrome120",
  outdir,
  minify: true,
  legalComments: "inline",
});
console.log(outdir);
