import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Circuit, tracks } from "../sim/tracks";
import { kitParts, placeKit, planCircuit, type Kit } from "../src/circuitKit";
import { levels, packBytes, standFiles } from "../src/graphics";
import { seatPlan } from "../src/grandstand";

const plans = tracks.map((data) => {
  const t = new Circuit(data);
  return { t, plan: planCircuit(t) };
});

test("each built-in layout fits the original bay dimensions at the start line", () => {
  assert.equal(new Set(plans.map(({ plan }) => plan.theme)).size, 4);
  for (const { plan, t } of plans) {
    const { stand, pits, props, name } = plan;
    assert.ok(stand.count > 0 && pits.count > 0, name);
    assert.equal(seatPlan(stand.count, plan.seed).length, 340 * stand.count);
    assert.equal(props.filter((p) => p.part === "PitBlock").length, pits.count);
    assert.deepEqual(plan, planCircuit(t));
    if (name === "Spielberg")
      assert.deepEqual(stand, { x: 2, z: -16, count: 8 });
    if (name === "Monaco") assert.ok(stand.count < 5);
    if (name === "Zandvoort") assert.ok(pits.z < plan.wall + 6.4);
  }
});

test("all four GLBs decode with the game decoder and contain only their own eight parts", async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let previous = 0;
  for (const level of levels) {
    const files = standFiles(level);
    assert.equal(
      packBytes(files),
      files.reduce(
        (sum, f) =>
          sum + readFileSync(new URL("../assets/" + f, import.meta.url)).length,
        0,
      ),
    );
    const buffer = readFileSync(
      new URL(
        "../assets/circuit-kit-" + level.toLowerCase() + ".glb",
        import.meta.url,
      ),
    );
    const { scene } = await loader.parseAsync(
      Uint8Array.from(buffer).buffer,
      "",
    );
    assert.equal(scene.children.length, 8);
    const kit = {} as Kit;
    let triangles = 0;
    for (const part of kitParts) {
      const m = scene.getObjectByName(part);
      assert.ok(m instanceof T.Mesh, part);
      assert.ok(
        m.geometry.attributes.color &&
          m.geometry.attributes.normal &&
          m.material.vertexColors,
        part,
      );
      assert.equal(m.position.length(), 0);
      triangles += m.geometry.index.count / 3;
      kit[part] = m;
    }
    assert.ok(triangles > previous && triangles <= 18000, String(triangles));
    previous = triangles;
    if (level !== "Ultra") continue;
    for (const { t, plan } of plans) {
      const root = new T.Group();
      placeKit(root, kit, plan, level);
      const { stand, wall } = plan;
      const bounds = [
        {
          label: "stand",
          minX: stand.x - 12 * stand.count,
          maxX: stand.x + 12 * stand.count,
          minZ: stand.z - 10.2,
          maxZ: stand.z + 6.4,
        },
      ];
      root.traverse((o) => {
        if (!(o instanceof T.InstancedMesh)) return;
        o.geometry.computeBoundingBox();
        const mat = new T.Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, mat);
          const { min, max } = o.geometry
            .boundingBox!.clone()
            .applyMatrix4(mat);
          bounds.push({
            label: o.name,
            minX: min.x,
            maxX: max.x,
            minZ: min.z,
            maxZ: max.z,
          });
        }
      });
      const origin = t.at(0),
        c = Math.cos(origin.yaw),
        s = Math.sin(origin.yaw);
      for (const point of t.path) {
        const x = (point.x - origin.x) * c + (point.z - origin.z) * s;
        const z = (point.z - origin.z) * c - (point.x - origin.x) * s;
        if (Math.abs(x) > 135 || Math.abs(z) > 65) continue;
        for (const b of bounds) {
          const d = Math.hypot(
            Math.max(0, b.minX - x, x - b.maxX),
            Math.max(0, b.minZ - z, z - b.maxZ),
          );
          if (d < wall - 0.002)
            assert.fail([plan.name, b.label, d, wall, x, z].join(" "));
        }
      }
    }
  }
});
