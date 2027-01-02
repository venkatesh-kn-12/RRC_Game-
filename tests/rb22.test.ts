import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Box3, Vector3, BufferGeometry, Matrix4 } from "three";
import { shellCount } from "../src/rb22";
import { raceNumbers } from "../src/raceMarks";
import { assetType } from "../server/assets";
import settings from "../sim/car.json";
import { axles, cockpitDepth, lodMix, geometryTier } from "../src/rb22";
import { wheelExposure } from "../src/rolling";
import { contactMap, contactShadow, wheelCentre } from "../src/carShadow";

// Node has no GPU transcoder. Decode actual production geometry here and
// exercise the embedded KTX2 images in the browser checks.
const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => ({
    name: "headlessGeometry",
    beforeRoot: async () => {
      assert.ok(
        parser.json.extensionsRequired.includes("EXT_meshopt_compression"),
      );
      assert.ok(parser.json.extensionsRequired.includes("KHR_texture_basisu"));
      for (const m of parser.json.materials)
        delete m.pbrMetallicRoughness?.baseColorTexture;
    },
  }));
test("fresh grids reserve 12 for the local player and keep every other number unique", () => {
  for (const count of [1, 8, 20])
    for (let i = 0; i < count; i++) {
      for (const pick of [0, 0.5, 0.999999]) {
        const numbers = raceNumbers(count, i, () => pick);
        assert.equal(numbers[i], 12);
        assert.equal(new Set(numbers).size, count);
        assert.ok(
          numbers.every((n) => Number.isInteger(n) && n >= 10 && n <= 99),
        );
      }
    }
});

test("equipment shares one 2K KTX2, retains the shaft pivot and fits its triangle budget", async () => {
  const data = readFileSync(
    new URL("../assets/rb22-equipment.glb", import.meta.url),
  );
  const end = 20 + data.readUInt32LE(12);
  const gltf = JSON.parse(data.subarray(20, end).toString());
  assert.equal(gltf.images.length, 1);
  const image = gltf.images[0];
  assert.equal(image.mimeType, "image/ktx2");
  const offset = end + 8 + (gltf.bufferViews[image.bufferView].byteOffset ?? 0);
  assert.equal(data.readUInt32LE(offset + 20), 2048);
  assert.equal(data.readUInt32LE(offset + 24), 2048);
  const { scene } = await loader.parseAsync(Uint8Array.from(data).buffer, "");
  let triangles = 0;
  for (const name of ["WheelTrim", "WheelDisplay", "Gauntlets", "RaceMarks"]) {
    const part = scene.getObjectByName(name);
    assert.ok(
      part && "geometry" in part && part.geometry instanceof BufferGeometry,
    );
    const g = part.geometry;
    assert.equal(g.attributes.position.count, g.attributes.uv.count);
    assert.ok(g.index && g.index.count > 0);
    if (name === "RaceMarks") {
      assert.equal(part.position.length(), 0);
      const uv = g.attributes.uv;
      const glyphs = new Set<number>();
      for (let i = 0; i < uv.count; i++)
        if (uv.getY(i) > 1 - 340 / 2048)
          glyphs.add(Math.floor((uv.getX(i) * 2048) / 200));
      assert.deepEqual([...glyphs].sort(), [1, 2]);
    } else {
      assert.ok(part.position.distanceTo(new Vector3(0.815, 0.63, 0)) < 1e-5);
      triangles += g.index.count / 3;
    }
  }
  assert.ok(triangles > 0 && triangles < 10000);
});

const tiers = await Promise.all(
  [0, 1, 2, 3].map(async (level) => {
    const data = readFileSync(
      new URL("../assets/rb22-" + level + ".glb", import.meta.url),
    );
    const model = await loader.parseAsync(Uint8Array.from(data).buffer, "");
    return geometryTier(model.scene, level);
  }),
);

test("the production server serves packed GLBs and excludes source packs", () => {
  assert.equal(assetType("assets/rb22-0-1Asd.glb"), "model/gltf-binary");
  assert.equal(assetType("models/rb22.bin"), undefined);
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
          assert.equal(geo.attributes.surface.itemSize, 2);
          for (let j = 0; j < geo.attributes.surface.count; j++)
            assert.equal(geo.attributes.surface.getY(j), i);
          assert.ok(Math.abs(b.min.y + 0.354) < 0.018);
          assert.ok(Math.abs(b.max.x - 0.354) < 0.024);
          assert.ok(
            b.min.x > -0.36 &&
              b.max.y < 0.36 &&
              b.min.z > -0.15 &&
              b.max.z < 0.15,
          );
          // Check the fitted envelope after restoring the source camber.
          const { camber, x, y } = axles[i];
          b.makeEmpty();
          const point = new Vector3();
          const axis = new Vector3(1, 0, 0);
          const offset = new Vector3(x, y, 0);
          for (let j = 0; j < geo.attributes.position.count; j++) {
            point.fromBufferAttribute(geo.attributes.position, j);
            b.expandByPoint(point.applyAxisAngle(axis, camber).add(offset));
          }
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

test("the shared contact map follows the RB22 floor, tyres and open wheel gaps", () => {
  const map = contactMap(tiers[0], axles);
  const player = contactShadow(map);
  const rival = contactShadow(map);
  assert.equal(player.material.map, rival.material.map);
  assert.equal(player.material.depthWrite, false);
  assert.equal(player.rotation.x, -Math.PI / 2);
  const { data, width, height } = map.image;
  const { width: length, height: span } = player.geometry.parameters;
  function alpha(x: number, z: number) {
    const col = Math.floor((0.5 + x / length) * width);
    const row = Math.floor((0.5 - z / span) * height);
    return data[4 * (row * width + col) + 3];
  }
  for (let i = 0; i < 4; i++) {
    const { x, z } = wheelCentre(i);
    assert.ok(alpha(x, z) > 125, "tyre " + i + ": " + alpha(x, z));
    assert.equal(alpha(x, Math.sign(z) * 1.18), 0);
  }
  assert.ok(alpha(0, 0) > 100, "floor: " + alpha(0, 0));
  for (const sign of [-1, 1]) {
    assert.ok(alpha(1.86, sign * 0.45) < 60, "open front suspension");
    assert.equal(alpha(sign * 2.8, 0), 0);
    assert.equal(alpha(0, sign * 1.3), 0);
  }
});

test("high-detail tread centres run true on all four independent axles", () => {
  for (let i = 0; i < 4; i++) {
    const { position: p, surface } = tiers[0]["rotor" + i].attributes;
    const radii: number[] = [];
    for (let j = 0; j < p.count; j++) {
      if (surface.getX(j) === 5 && Math.abs(p.getZ(j)) < 0.022)
        radii.push(Math.hypot(p.getX(j), p.getY(j)));
    }
    assert.ok(radii.length > 20);
    assert.ok(Math.max(...radii) - Math.min(...radii) < 0.0006);
  }
});

test("only triangles entirely behind the eye are skipped by the cockpit", () => {
  const shell = tiers[0].shell;
  const camera = new Matrix4().makeRotationY(Math.PI / 2);
  camera.elements[14] = 0.404;
  const count = shellCount(shell, camera);
  const ix = shell.index!;
  assert.ok(count > 0 && count < ix.count);
  for (let i = count; i < ix.count; i++) {
    assert.ok(shell.attributes.position.getX(ix.array[i]) < 0.06);
  }
  camera.elements[14] = -8;
  assert.equal(shellCount(shell, camera), ix.count);
});

test("cockpit depth reuses real shell faces without replacing full detail", () => {
  const shell = tiers[0].shell;
  const depth = cockpitDepth(shell);
  assert.equal(depth.attributes.position, shell.attributes.position);
  assert.ok(depth.index!.count > 0 && depth.index!.count / 3 <= 14000);
  const original = shell.index!.array,
    subset = depth.index!.array;
  let j = 0;
  for (let i = 0; i < original.length && j < subset.length; i += 3) {
    if (
      original[i] === subset[j] &&
      original[i + 1] === subset[j + 1] &&
      original[i + 2] === subset[j + 2]
    )
      j += 3;
  }
  assert.equal(j, subset.length);
});

test("exposure follows signed wheel speed and reaches a stable band at 150 km/h", () => {
  const omega = (kmh: number) => kmh / 3.6 / 0.35;
  for (const fps of [20, 30, 60, 120]) {
    assert.equal(wheelExposure(0, 1 / fps), 0);
    const rolling = wheelExposure(omega(50), 1 / fps);
    assert.ok(rolling > 0 && rolling < 1);
    assert.equal(rolling, wheelExposure(omega(-50), 1 / fps));
    for (const speed of [150, 250, 320])
      assert.equal(wheelExposure(omega(speed), 1 / fps), 1);
  }
});

test("full-resolution KTX2 paint, compound and twill are embedded in the car", () => {
  const bytes = readFileSync(new URL("../assets/rb22-0.glb", import.meta.url));
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + length).toString());
  const sizes = [];
  for (const image of json.images) {
    assert.equal(image.mimeType, "image/ktx2");
    const offset = 28 + length + json.bufferViews[image.bufferView].byteOffset;
    assert.equal(
      bytes.readUInt32LE(offset + 20),
      bytes.readUInt32LE(offset + 24),
    );
    sizes.push(bytes.readUInt32LE(offset + 20));
  }
  assert.deepEqual(
    sizes.sort((a, b) => a - b),
    [1024, 1024, 2048],
  );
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
