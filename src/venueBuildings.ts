import * as T from "three";
import extract from "../assets/venue-footprints.json";
import { barrierOffset, type Circuit } from "../sim/tracks";

type Building = { id: number; h: number; by: string; p: number[] };
const records: Record<string, Building[]> = extract.venues;

// A long, narrow building can fit alongside a straight even if its bounding
// circle crosses the road. Check both its perimeter and its interior.
export function overlapsRoad(
  ring: T.Vector2[],
  x: number,
  z: number,
  margin: number,
) {
  let inside = false;
  let a = ring[ring.length - 1];
  for (const b of ring) {
    const dx = b.x - a.x,
      dz = b.y - a.y;
    const u = Math.min(
      1,
      Math.max(0, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)),
    );
    if ((a.x + u * dx - x) ** 2 + (a.y + u * dz - z) ** 2 <= margin * margin)
      return true;
    if (a.y > z !== b.y > z && x < a.x + (dx * (z - a.y)) / dz)
      inside = !inside;
    a = b;
  }
  return inside;
}

export function mappedBuildings(t: Circuit) {
  const venue = t.data.venue;
  if (!venue) return [];
  const origin = t.at(0),
    angle = (venue.bearing * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const tx = Math.cos(origin.yaw),
    tz = Math.sin(origin.yaw);
  const margin = t.data.width / 2 + barrierOffset(t.data) + t.spacing / 2 + 1.7;
  const result = [];
  for (const { id, p, h, by } of records[venue.name] ?? []) {
    const ring: T.Vector2[] = [];
    const center = new T.Vector2();
    for (let j = 0; j < p.length; j += 2) {
      const x = (p[j] * c + p[j + 1] * s) / 10,
        z = (p[j + 1] * c - p[j] * s) / 10;
      const vertex = new T.Vector2(x, z);
      ring.push(vertex);
      center.add(vertex);
    }
    center.divideScalar(ring.length);
    const r = Math.max(...ring.map((v) => v.distanceTo(center)));
    // Keep mapped blocks outside the custom paddock and the whole racing line.
    if (Math.abs(center.x) < 119 + r && Math.abs(center.y) < 43 + r) continue;
    const x = origin.x + tx * center.x - tz * center.y;
    const z = origin.z + tz * center.x + tx * center.y;
    for (const v of ring) {
      const dx = v.x,
        dz = v.y;
      v.set(origin.x + tx * dx - tz * dz, origin.z + tz * dx + tx * dz);
    }
    if (
      t.path.some(
        (v) =>
          (v.x - x) ** 2 + (v.z - z) ** 2 <= (margin + r) ** 2 &&
          overlapsRoad(ring, v.x, v.z, margin),
      )
    )
      continue;
    result.push({ id, x, z, r, h, by, ring });
  }
  return result;
}

type Block = ReturnType<typeof mappedBuildings>[number];

// Combine the mapped facades by material. UVs follow wall length so each
// facade texture row stays approximately one storey high around corners.
export function addBuildings(
  set: T.Group,
  blocks: Block[],
  materials: T.Material[],
  roof: T.Material,
) {
  const tops: number[] = [];
  for (let i = 0; i < materials.length; i++) {
    const positions: number[] = [],
      uv: number[] = [];
    for (const { ring, h, id } of blocks) {
      if (id % materials.length !== i) continue;
      const faces = T.ShapeUtils.triangulateShape(ring, []);
      for (const triangle of faces) {
        for (const v of triangle) {
          const p = ring[v];
          tops.push(p.x, h, p.y);
        }
      }
      let u = 0;
      for (let j = 0; j < ring.length; j++) {
        const a = ring[j],
          b = ring[(j + 1) % ring.length];
        const end = u + a.distanceTo(b) / 16,
          v = (h + 4.1) / 48;
        positions.push(
          a.x,
          -4.1,
          a.y,
          b.x,
          -4.1,
          b.y,
          b.x,
          h,
          b.y,
          a.x,
          -4.1,
          a.y,
          b.x,
          h,
          b.y,
          a.x,
          h,
          a.y,
        );
        uv.push(u, 0, end, 0, end, v, u, 0, end, v, u, v);
        u = end;
      }
    }
    if (!positions.length) continue;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const wall = materials[i];
    wall.side = T.DoubleSide;
    set.add(new T.Mesh(geo, wall));
  }
  if (!tops.length) return;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(tops, 3));
  geo.computeVertexNormals();
  const cap = roof.clone();
  cap.side = T.DoubleSide;
  set.add(new T.Mesh(geo, cap));
}
