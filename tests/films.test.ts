import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { makeDriver } from "../src/celebration";
import {
  garageBeat,
  garageDirection,
  garageSeconds,
} from "../src/garageDirection";
import { filmRate, filmSamples } from "../src/filmSound";
import { levels } from "../src/graphics";
import shots from "../src/opening.json";

test("the new cut fits twelve seconds before the single live countdown", () => {
  assert.equal(garageSeconds, 12);
  const clips = new Set<string>();
  let previous = 0;
  for (let i = 0; i <= 12 * 60; i++) {
    const { shot, travel, u } = garageBeat(i / 60);
    assert.ok(u >= 0 && u <= 1);
    assert.ok(!/[0-9]|apexlab|rb22/i.test(shot.cue));
    clips.add(shot.clip);
    assert.ok(travel >= previous);
    previous = travel;
  }
  assert.equal(previous, 8.6);
  assert.deepEqual(
    [...clips],
    shots.map((shot) => shot.clip),
  );
});

test("all four real driver packs retain a closed visor and frame the driver in both orientations", async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({
    name: "KHR_texture_basisu",
    loadTexture: async () => new T.Texture(),
  }));
  for (const level of levels) {
    const bytes = readFileSync(
      new URL(
        "../assets/celebration/driver-" + level.toLowerCase() + ".glb",
        import.meta.url,
      ),
    );
    const { scene, animations } = await loader.parseAsync(
      Uint8Array.from(bytes).buffer,
      "",
    );
    const { figure, bone } = makeDriver(
      { driver: scene, clip: animations.find((c) => c.name === "Victory")! },
      "#241024",
      "#ee4323",
    );
    const camera = new T.PerspectiveCamera(50, 16 / 9, 0.035, 2800);
    const stage = new T.Scene();
    const direct = garageDirection(
      stage,
      camera,
      figure,
      new T.Color("#f02313"),
      "Night",
      false,
    );
    const visor: T.SkinnedMesh[] = [];
    figure.traverse((o) => {
      if (o instanceof T.SkinnedMesh && o.material.name === "Blue mirror")
        visor.push(o);
    });
    assert.ok(visor.length);
    for (const aspect of [16 / 9, 9 / 16]) {
      camera.aspect = aspect;
      for (const sec of [0, 1.7, 3.6, 5.25, 6.8, 8.2, 9.6, 11.9, 3.6]) {
        const { seated } = direct(sec);
        stage.updateMatrixWorld(true);
        camera.updateMatrixWorld();
        assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
        assert.ok(
          visor.every(
            (mesh) =>
              mesh.visible &&
              !Array.isArray(mesh.material) &&
              mesh.material.opacity === 1 &&
              !mesh.material.transparent,
          ),
        );
        assert.equal(seated, sec >= 7.25);
        assert.equal(figure.visible, seated || (sec >= 2.5 && sec < 4.75));
        const target = bone("Head")
          .getWorldPosition(new T.Vector3())
          .project(camera);
        if (sec === 3.6)
          assert.ok(
            Math.abs(target.x) < 0.9 && Math.abs(target.y) < 0.9,
            level + " " + target.toArray(),
          );
        for (const name of ["LeftHand", "RightHand", "Head"])
          assert.ok(bone(name).matrixWorld.elements.every(Number.isFinite));
      }
    }
  }
});

test("original effects have bounded levels, silent ends and independent controls", () => {
  for (const grid of [false, true]) {
    const audio = filmSamples(grid);
    assert.equal(audio.length, (grid ? 12 : 8) * filmRate);
    assert.ok(audio.every((n) => Math.abs(n) < 1));
    assert.ok(audio.some((n) => Math.abs(n) > 0.1));
    assert.ok(Math.abs(audio[0]) + Math.abs(audio.at(-1)!) < 0.01);
  }
  const fx = filmSamples(true, 1, 0);
  const engine = filmSamples(true, 0, 1);
  assert.ok(engine.subarray(0, filmRate * 9).every((n) => n === 0));
  assert.ok(fx.subarray(0, filmRate * 9).some((n) => n !== 0));
  assert.ok(fx.subarray(filmRate * 10).every((n) => n === 0));
});

test("both films have silent fast-start video in both orientations", () => {
  for (const type of ["loading-wide", "loading-phone", "grid-wide", "grid-phone"]) {
    const data = readFileSync(
      new URL("../public/" + type + ".mp4", import.meta.url),
    );
    assert.equal(data.subarray(4, 8).toString(), "ftyp");
    assert.ok(
      data.indexOf("moov") > 0 && data.indexOf("moov") < data.indexOf("mdat"),
    );
    assert.ok(data.includes(Buffer.from("avc1")));
    assert.ok(!data.includes(Buffer.from("mp4a")));
  }
});
