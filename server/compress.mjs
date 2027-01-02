import { readdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
const dir = new URL("../dist/assets/", import.meta.url);
for (const name of await readdir(dir)) {
  if (!/\.(?:m?js|css|wasm|glb)$/.test(name)) continue;
  const data = await readFile(new URL(name, dir));
  const compressed = gzipSync(data, { level: 9 });
  await writeFile(new URL(name + ".gz", dir), compressed);
  console.log(name, data.length, "bytes", compressed.length, "gzip");
}
