import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { Circuit, tracks, barrierOffset } from "../sim/tracks";
import {
  addBuildings,
  mappedBuildings,
  overlapsRoad,
} from "../src/venueBuildings";

test("footprint distance tests the edges and the interior of long buildings", () => {
  const ring = [
    [-40, -3],
    [40, -3],
    [40, 3],
    [-40, 3],
  ].map(([x, y]) => new T.Vector2(x, y));
  assert.ok(overlapsRoad(ring, 0, 0, 1));
  assert.ok(overlapsRoad(ring, 24, -5, 2));
  assert.ok(!overlapsRoad(ring, 24, -7, 2));
});

test("mapped geometry has finite roof and facade vertices and clears every road sample", () => {
  let venues = 0;
  for (const data of tracks) {
    const t = new Circuit(data);
    const blocks = mappedBuildings(t);
    if (!data.venue || data.name === "Jeddah") {
      assert.equal(blocks.length, 0, data.name);
      continue;
    }
    assert.ok(blocks.length > 0, data.name);
    venues++;
    const margin = data.width / 2 + barrierOffset(data);
    const group = new T.Group();
    addBuildings(
      group,
      blocks,
      [new T.MeshStandardMaterial()],
      new T.MeshStandardMaterial(),
    );
    assert.equal(group.children.length, 2);
    for (const mesh of group.children) {
      assert.ok(mesh instanceof T.Mesh);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
    }
    for (const block of blocks) {
      assert.ok(block.h > 0 && block.r > 0, String(block.id));
      for (const p of t.path) {
        if (
          Math.abs(block.x - p.x) > block.r + margin ||
          Math.abs(block.z - p.z) > block.r + margin
        )
          continue;
        assert.ok(
          !overlapsRoad(block.ring, p.x, p.z, margin),
          data.name + " " + block.id,
        );
      }
    }
  }
  assert.equal(venues, 25);
});
