import { test } from "node:test";
import assert from "node:assert/strict";
import { assetType, acceptsGzip } from "../server/assets";

test("the production server accepts Vite module and worker filenames", () => {
  for (const file of [
    "assets/three.module-DHNvzdG6.js",
    "assets/trainer.worker-ISjL0rrX.js",
    "assets/race-CRdkktv1.js",
  ]) {
    assert.equal(assetType(file), "text/javascript; charset=utf-8");
  }
  assert.equal(assetType("index.html"), "text/html; charset=utf-8");
  assert.equal(assetType("showroom.webp"), "image/webp");
  assert.equal(assetType("loading-phone.mp4"), "video/mp4");
  assert.equal(assetType("loading-wide.mp4"), "video/mp4");
});

test("production assets reject empty segments, nested paths and unknown types", () => {
  for (const file of [
    "assets/../index.html",
    "assets/%2e%2e/index.html",
    "assets/.hidden.js",
    "assets/x..y.js",
    "assets/folder/script.js",
    "assets/..\\index.html",
    "assets/index.js.map",
    "file.constructor",
  ]) {
    assert.equal(assetType(file), undefined, file);
  }
});

test("Compressed transfer respects the requested encodings", () => {
  for (const value of ["gzip", "br, GZIP; q=0.3", "*;q=1"])
    assert.ok(acceptsGzip(value));
  for (const value of [
    "br",
    "",
    "gzip;q=0, *",
    "gzip;q=0.00",
    "xgzip",
    "*;q=0",
  ])
    assert.ok(!acceptsGzip(value));
  assert.equal(assetType("assets/a.js.gz"), undefined);
});
