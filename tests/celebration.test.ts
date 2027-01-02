import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { levels, celebrationFiles, packBytes } from "../src/graphics";
import {
  ceremonyArt,
  makeDriver,
  podiumPalette,
  podiumFraming,
  podiumGesture,
} from "../src/celebration";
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
    const art = ceremonyArt(driver.scene, driver.animations, stage.scene);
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
    const players = places.map(({ height, x, rank }) => {
      const actor = makeDriver(
        { driver: art.driver, clip: rank === 1 ? art.lift : art.clap },
        "#182334",
        "#ed5117",
      );
      actor.figure.position.set(x, height, 0);
      art.stage.add(actor.figure);
      return actor;
    });
    const gesture = podiumGesture(art, players);
    const gap = (i: number) =>
      players[i]
        .bone("LeftHandMiddle1")
        .getWorldPosition(new T.Vector3())
        .distanceTo(
          players[i].bone("RightHandMiddle1").getWorldPosition(new T.Vector3()),
        );
    gesture(0, false);
    const initial = art.cup.position.y;
    const gaps: number[][] = [[], []];
    for (let frame = 0; frame <= 120; frame++) {
      gesture(frame / 60, false);
      for (const [side, name] of [
        [-1, "Right"],
        [1, "Left"],
      ] as const) {
        const point = players[0]
          .bone(name + "HandMiddle1")
          .getWorldPosition(new T.Vector3());
        const grip = art.cup.position.clone();
        grip.x += 0.17 * side;
        assert.ok(
          point.distanceTo(grip) < 0.035,
          level + " grip " + frame + " " + point.distanceTo(grip),
        );
      }
      if (frame === 12) assert.ok(art.cup.position.y > initial + 0.025);
      gaps[0].push(gap(1));
      gaps[1].push(gap(2));
    }
    assert.ok(art.cup.position.y > initial + 0.57);
    for (const cycle of gaps) {
      assert.ok(
        Math.min(...cycle) < 0.06 && Math.max(...cycle) > 0.29,
        level + " clap",
      );
      assert.ok(
        cycle.filter((d, i) => i && d < 0.09 && cycle[i - 1] >= 0.09).length >=
          3,
      );
    }
    const high = art.cup.position.clone();
    gesture(0, true);
    assert.ok(art.cup.position.distanceTo(high) < 0.001);
    assert.ok(gap(1) < 0.06 && gap(2) < 0.06);
    for (const count of [1, 2]) {
      const partial = podiumGesture(art, players.slice(0, count));
      partial(0, false);
      assert.ok(Math.abs(art.cup.position.y - initial) < 0.001);
    }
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
        new T.Vector3(0.21 * side, 3.5, 0.53),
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
