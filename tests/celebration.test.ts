import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { levels, celebrationFiles, packBytes } from "../src/graphics";
import { makeDriver, podiumPalette, podiumFraming } from "../src/celebration";
import { podiumPlaces } from "../src/events";

test("the four ceremony packs contain closed helmets, independent Mixamo rigs and three steps", async () => {
  // Inspect KTX2 payloads here. GPU texture transcoding belongs to a device check.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({
    name: "KHR_texture_basisu",
    loadTexture: async () => new T.Texture(),
  }));
  for (const level of levels) {
    const files = celebrationFiles(level);
    const bytes = files.map((f) =>
      readFileSync(new URL("../assets/" + f, import.meta.url)),
    );
    assert.equal(packBytes([...files]), bytes[0].length + bytes[1].length);
    const b = bytes[0];
    const stop = 20 + b.readUInt32LE(12);
    const doc = JSON.parse(b.toString("utf8", 20, stop));
    assert.equal(doc.images.length, 1);
    assert.equal(doc.images[0].mimeType, "image/ktx2");
    const offset =
      stop + 8 + (doc.bufferViews[doc.images[0].bufferView].byteOffset ?? 0);
    assert.equal(b.toString("ascii", offset + 1, offset + 7), "KTX 20");
    assert.ok(b.readUInt32LE(offset + 20) <= 512);
    assert.ok(
      !/skin |hair|teeth|lashes|eyebrow|iris|face/i.test(
        JSON.stringify([doc.materials, doc.nodes]),
      ),
    );
    const [driver, stage] = await Promise.all(
      bytes.map((data) => loader.parseAsync(Uint8Array.from(data).buffer, "")),
    );
    const art = {
      driver: driver.scene,
      stage: stage.scene,
      clip: driver.animations[0],
    };
    const places = podiumPlaces(["#e13c23", "#3344ff", "#0000aa"]);
    const actors = places.map(({ rank, color }) => {
      const { suit, accent } = podiumPalette(rank, color);
      assert.ok(stage.scene.getObjectByName("Step" + rank));
      const actor = makeDriver(art, suit, accent);
      const colors = new Map<string, string>();
      actor.figure.traverse((o) => {
        if (o instanceof T.SkinnedMesh) {
          colors.set(o.material.name, "#" + o.material.color.getHexString());
          if (o.material.name === "Blue mirror") {
            assert.equal(o.material.transparent, false);
            assert.equal(o.material.opacity, 1);
          }
          assert.equal(o.skeleton.bones.length, 52);
        }
      });
      assert.equal(colors.get("Race twill"), suit);
      assert.equal(colors.get("Team enamel"), accent);
      assert.ok(colors.has("Blue mirror"));
      for (const name of [
        "Head",
        "LeftArm",
        "RightArm",
        "LeftUpLeg",
        "RightUpLeg",
      ])
        assert.ok(actor.bone(name));
      return actor;
    });
    const wrist = (i: number) =>
      actors[i].bone("LeftHand").getWorldPosition(new T.Vector3());
    const original = wrist(1);
    assert.ok(original.y > 0.6 && original.y < 1.5, String(original.y));
    actors[0].pose(2.4);
    assert.ok(
      wrist(0).distanceTo(original) > 0.45,
      String(wrist(0).distanceTo(original)),
    );
    assert.ok(wrist(1).equals(original));
    assert.notEqual(actors[0].bone("Head"), actors[1].bone("Head"));
  }
});

test("the winner's car and helmets fit in the space left by the results panel", () => {
  for (const [w, h, left, top] of [
    [1440, 900, 980, 80],
    [864, 486, 418, 44],
    [390, 844, 12, 320],
    [844, 390, 414, 34],
  ]) {
    const { x, y, fov } = podiumFraming(w, h, { left, top });
    const camera = new T.PerspectiveCamera(fov, w / h, 0.035, 2800);
    camera.position.set(0, 2.15, 14);
    camera.lookAt(0, 1.74, 0);
    camera.setViewOffset(w, h, x, y, w, h);
    camera.updateMatrixWorld();
    for (const side of [-1, 1]) {
      for (const v of [
        new T.Vector3(2.98 * side, 0, 3.25),
        new T.Vector3(2.1 * side, 3.2, 0),
      ]) {
        v.project(camera);
        const px = ((v.x + 1) * w) / 2,
          py = ((1 - v.y) * h) / 2;
        assert.ok(
          px >= 0 &&
            py >= 0 &&
            px < (w > h ? left : w) &&
            py < (w > h ? h : top),
          JSON.stringify({ w, h, px, py }),
        );
      }
    }
  }
});
