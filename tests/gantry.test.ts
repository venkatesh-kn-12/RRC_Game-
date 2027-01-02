import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { tracks, barrierOffset, Circuit } from "../sim/tracks";
import { planCircuit } from "../src/circuitKit";
import { fitGantry, prepareGantry, raceClock } from "../src/gantry";
import { gantryFile, levels, packBytes } from "../src/graphics";

test("clock handles race start, minute changes and replay scrubbing", () => {
  assert.equal(raceClock(-3), "00:00:00");
  assert.equal(raceClock(59.9), "00:00:59");
  assert.equal(raceClock(60), "00:01:00");
  assert.equal(raceClock(3672.5), "01:01:12");
});

test("all 38 circuits clear the walls, retain round lights and select their own sign at every tier", async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({name:"KHR_texture_basisu", loadTexture: async () => new T.Texture()}));
  const circuits = tracks.map(data => {
    const track = new Circuit(data);
    return {track, plan: planCircuit(track)};
  });
  assert.equal(circuits.length, 38);
  for (const tier of levels) {
    const b = readFileSync(new URL("../assets/" + gantryFile(tier), import.meta.url));
    const {scene} = await loader.parseAsync(Uint8Array.from(b).buffer, "");
    // The ten-sided Medium lens has a slightly smaller vertical extent.
    // Compare each fitted bank to its own Blender source, including quantization.
    scene.updateMatrixWorld(true);
    const source = scene.getObjectByName("Start3") as T.Mesh;
    const pos = source.geometry.getAttribute("position");
    const lensBounds = new T.Box3();
    for (let i = 0; i < pos.count; i++) {
      const point = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(source.matrixWorld);
      if (point.z > 0 && point.y < 5.52) lensBounds.expandByPoint(point);
    }
    const originalSize = lensBounds.getSize(new T.Vector3());
    assert.ok(originalSize.y > .42 && originalSize.z > .42);
    for (const {track, plan} of circuits) {
      const label = plan.name + " " + tier;
      const root = scene.clone();
      root.traverse(o => {
        if (o instanceof T.Mesh) {
          o.geometry = o.geometry.clone();
          o.material = o.material.clone();
        }
      });
      prepareGantry(root, {map:new T.Texture(), draw:()=>{}});
      const sign = new T.CanvasTexture({} as HTMLCanvasElement);
      const printed: string[] = [];
      fitGantry(root, track, plan, (name, accent) => {
        printed.push(name);
        assert.equal(accent, plan.style.accent, label);
        return sign;
      });
      const local = track.data.venue?.name === "Spielberg";
      assert.deepEqual(printed, local ? [] : [plan.name], label);
      const fascia = root.getObjectByName("Fascia") as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
      assert.equal(fascia.material.map === sign, !local, label);

      const start = new T.Group(), origin = track.at(0), axis = track.at(22);
      start.position.set(origin.x, 0, origin.z);
      start.rotation.y = -origin.yaw;
      start.add(root);
      start.updateMatrixWorld(true);
      const centre = root.getWorldPosition(new T.Vector3());
      assert.ok(Math.hypot(centre.x - axis.x, centre.z - axis.z) < .02, label);
      const v = new T.Vector3();
      const localMatrix = root.matrixWorld.clone().invert();
      const nearby = track.path.filter(p => Math.hypot(p.x - axis.x, p.z - axis.z) < 40);
      let clearance = Infinity;
      root.traverse(o => {
        if (!(o instanceof T.Mesh)) return;
        const pos = o.geometry.getAttribute("position");
        const lens = new T.Box3();
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (v.y < 4.3) {
            for (const p of nearby)
              clearance = Math.min(clearance, Math.hypot(v.x - p.x, v.z - p.z) - plan.wall);
          }
          if (o.name === "Start3") {
            v.applyMatrix4(localMatrix);
            if (v.z > 0 && v.y < 5.52) lens.expandByPoint(v);
          }
        }
        if (o.name === "Start3") {
          const size = lens.getSize(v);
          assert.ok(size.distanceTo(originalSize) < .001, label + " " + size.toArray());
        }
      });
      assert.ok(Number.isFinite(clearance) && clearance > .1, label + " clearance " + clearance);
    }
  }
});

test("all four gantries straddle the barriers and wire each signal in grid order", async () => {
  const t = tracks.find(layout => layout.venue?.name === "Spielberg")!;
  const wall = t.width / 2 + barrierOffset(t);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Inspect the embedded textures separately. No GPU transcoder in Node.
  loader.register(() => ({name:"KHR_texture_basisu", loadTexture: async () => new T.Texture()}));
  for (const [index, tier] of levels.entries()) {
    const file = gantryFile(tier);
    const b = readFileSync(new URL("../assets/" + file, import.meta.url));
    assert.equal(b.length, packBytes([file]));
    const end = 20 + b.readUInt32LE(12);
    const d = JSON.parse(b.toString("utf8", 20, end));
    assert.equal(d.images.length, 2);
    for (const img of d.images) {
      assert.equal(img.mimeType, "image/ktx2");
      const offset = end + 8 + (d.bufferViews[img.bufferView].byteOffset ?? 0);
      assert.equal(b.toString("ascii", offset + 1, offset + 7), "KTX 20");
      assert.ok(b.readUInt32LE(offset + 20) <= (index < 2 ? 512 : 1024));
    }
    const { scene } = await loader.parseAsync(Uint8Array.from(b).buffer, "");
    const ticks: string[] = [];
    const bridge = prepareGantry(scene, {map: new T.Texture(), draw: label => ticks.push(label)});
    bridge.setTime(0.9);
    bridge.setTime(63);
    bridge.setTime(1);
    assert.deepEqual(ticks, ["00:00:00","00:01:03","00:00:01"]);
    assert.equal(new Set(bridge.signals).size, 5);
    scene.updateMatrixWorld(true);
    let triangles = 0;
    const v = new T.Vector3();
    scene.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      const pos = o.geometry.attributes.position;
      triangles += o.geometry.index.count / 3;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        assert.ok(v.y >= 4.3 || Math.abs(v.z) > wall, tier + " " + v.toArray());
      }
    });
    assert.ok(triangles <= 800 * 2 ** index, String(triangles));
    const previous = [-Infinity, -Infinity];
    bridge.signals.forEach((signal, i) => {
      const lamp = scene.getObjectByName("Start" + (i+1)) as T.Mesh;
      assert.equal(lamp.material, signal);
      const pos = lamp.geometry.attributes.position;
      const banks = [new T.Box3(), new T.Box3()];
      for (let j = 0; j < pos.count; j++) {
        v.fromBufferAttribute(pos, j).applyMatrix4(lamp.matrixWorld);
        assert.ok(Math.abs(v.z) > 3.2, tier + " lamp in centre " + v.toArray());
        banks[v.z < 0 ? 0 : 1].expandByPoint(v);
      }
      banks.forEach((bounds, side) => {
        assert.ok(
          !bounds.isEmpty() && bounds.min.y > 4.8 && bounds.max.y < 6.2 && bounds.min.z > previous[side],
          tier + " bank " + side + " lamp " + (i + 1) + " " + JSON.stringify(bounds),
        );
        previous[side] = bounds.max.z;
      });
    });
  }
});
