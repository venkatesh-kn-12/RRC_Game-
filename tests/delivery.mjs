import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { request } from "node:http";
import { gunzipSync } from "node:zlib";
const origin = process.env.APEX_URL || "http://127.0.0.1:4173";
function fetchAsset(file, encoding) {
  return new Promise((resolve, reject) => {
    const req = request(
      origin + "/assets/" + file,
      { headers: { "Accept-Encoding": encoding } },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            bytes: Buffer.concat(chunks),
            status: res.statusCode,
            encoding: res.headers["content-encoding"],
            vary: res.headers.vary,
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}
const report = [];
for (const file of readdirSync("dist/assets").filter((f) =>
  f.endsWith(".gz"),
)) {
  const short = file.slice(0, -3);
  const r = await fetchAsset(short, "deflate, gzip");
  assert.equal(r.status, 200);
  assert.equal(r.encoding, "gzip");
  assert.equal(r.vary, "Accept-Encoding");
  const plain = readFileSync("dist/assets/" + short);
  assert.ok(gunzipSync(r.bytes).equals(plain));
  report.push({ asset: short, bytes: plain.length, gzip: r.bytes.length });
}
for (const re of [/three\.module/, /\.wasm$/, /^index-.*\.js$/]) {
  const resource = report.find((v) => re.test(v.asset));
  assert.ok(resource);
  const identity = await fetchAsset(resource.asset, "gzip;q=0, *;q=1");
  assert.ok(!identity.encoding);
  assert.equal(identity.bytes.length, resource.bytes);
}
console.table(report);
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/delivery.json", JSON.stringify(report, null, 2));
