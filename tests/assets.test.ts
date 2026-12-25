import { test } from "node:test";
import assert from "node:assert/strict";
import { assetType } from "../server/assets";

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
