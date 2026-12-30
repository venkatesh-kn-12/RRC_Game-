import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Box3, Vector3 } from "three";
import { assetType } from "../server/assets";
import settings from "../sim/car.json";
import { lodMix, unpack } from "../src/rb22";

const compressed = readFileSync(
  new URL("../public/models/rb22.bin", import.meta.url),
);
const tiers = unpack(Uint8Array.from(gunzipSync(compressed)).buffer);

test("the production server exposes the RB22 pack only at its intended path", () => {
  assert.equal(assetType("models/rb22.bin"), "application/octet-stream");
  assert.equal(assetType("rb22.bin"), undefined);
  assert.equal(assetType("models/other.bin"), undefined);
});

test("the full RB22 and all opponent tiers retain the rig and fit the existing collision envelope", () => {
  let last = Infinity;
  for (const [level, tier] of tiers.entries()) {
    let triangles = 0;
    const box = new Box3();
    for (const name of [
      "shell",
      "wing",
      "steer",
      "rotor0",
      "rotor1",
      "rotor2",
      "rotor3",
    ])
      assert.ok(tier[name], name);
    for (const [name, geo] of Object.entries(tier)) {
      assert.equal(geo.attributes.position.count, geo.attributes.normal.count);
      assert.equal(geo.attributes.position.count, geo.attributes.surface.count);
      const indices = geo.index!;
      assert.equal(indices.count % 3, 0);
      assert.ok(indices.array.every((n) => n < geo.attributes.position.count));
      triangles += indices.count / 3;
      geo.computeBoundingBox();
      const b = geo.boundingBox!.clone();
      if (name === "steer") b.translate(new Vector3(0.815, 0.63, 0));
      if (/^(rotor|hub)/.test(name)) {
        const i = Number(name.at(-1));
        if (name.startsWith("rotor")) {
          assert.ok(Math.abs(b.min.y + 0.354) < 0.018);
          assert.ok(Math.abs(b.max.x - 0.354) < 0.024);
          assert.ok(
            b.min.x > -0.36 &&
              b.max.y < 0.36 &&
              b.min.z > -0.15 &&
              b.max.z < 0.15,
          );
        }
        b.translate(
          new Vector3(
            (i < 2 ? 1 - settings.front : -settings.front) * settings.wheelbase,
            0.354,
            ((i % 2 ? 1 : -1) * settings.track) / 2,
          ),
        );
      }
      box.union(b);
    }
    assert.ok(
      box.max.x <= 2.531 &&
        box.min.x >= -2.531 &&
        box.max.z < 0.962 &&
        box.min.z > -0.962,
      JSON.stringify(box),
    );
    assert.ok(box.max.x > 2.45 && box.min.x < -2.44);
    assert.ok(box.min.y > -0.002 && box.max.y < 1.2);
    assert.ok(triangles < last);
    if (level === 0) {
      assert.ok(triangles >= 260000 && tier.steer.index!.count / 3 >= 20000);
      assert.ok(tier.mirror.attributes.uv);
    } else assert.ok(triangles < 35000);
    last = triangles;
  }
});

test("bot detail uses continuous complementary coverage with a soft far cutoff", () => {
  let prior = lodMix(0);
  assert.deepEqual(prior, [1, 1, 1]);
  for (let i = 1; i <= 2800; i++) {
    const spans = lodMix(i / 10);
    assert.ok(spans[0] <= spans[1] && spans[1] <= spans[2]);
    for (let j = 0; j < 3; j++)
      assert.ok(spans[j] <= prior[j] && prior[j] - spans[j] < 0.02);
    prior = spans;
  }
  assert.deepEqual(prior, [0, 0, 0]);
  assert.equal(lodMix(18)[0], 0.5);
  assert.equal(lodMix(54)[1], 0.5);
});
