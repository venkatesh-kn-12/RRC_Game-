// Run from the repo root with the path to the extracted source FBX.
// Dave Love (@Tyler_Dave), CC BY 4.0. Source and modifications in ASSETS.md.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { MeshoptSimplifier as opt } from "meshoptimizer";
import car from "../sim/car.json" with { type: "json" };

// Repair the converter's ASCII array syntax. Never import original artwork.
const text = readFileSync(process.argv[2], "utf8")
  .replace(/(Materials: \*1 \{\s+)0/g, "$1a: 0")
  .replace(/((?:Normals|UV|Colors): \*\d+ \{\r?\n)\t\t\ta:/g, "$1\t\t\t\ta:");
globalThis.window = { URL };
T.TextureLoader.prototype.load = () => new T.Texture();
const root = new FBXLoader().parse(new TextEncoder().encode(text).buffer, "");
root.updateMatrixWorld(true);
await opt.ready;
opt.useExperimentalFeatures = true;

// The game uses +X forwards, +Z right, with the sprung mass centred at the origin.
// Keep tyres round. Fit both overhangs independently outside the axles.
const front = (1 - car.front) * car.wheelbase,
  rear = -car.front * car.wheelbase;
const half = car.track / 2,
  axle = 1.701;
const groups = new Map();
function collect(part, id, geo) {
  const key = part + ":" + id;
  if (!groups.has(key))
    groups.set(key, {
      part,
      id,
      points: [],
      normals: [],
      ids: [],
      weld: new Map(),
    });
  const { points, normals, ids, weld } = groups.get(key);
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const xyz = [p.getX(i), p.getY(i), p.getZ(i)].map((x) =>
      Math.round(x * 10000),
    );
    const normal = [n.getX(i), n.getY(i), n.getZ(i)].map((x) =>
      Math.round(x * 127),
    );
    const code = xyz.join(",") + "/" + normal.join(",");
    if (!weld.has(code)) {
      weld.set(code, points.length / 3);
      points.push(...xyz);
      normals.push(...normal);
    }
    ids.push(weld.get(code));
  }
}
let total = 0;
root.traverse((o) => {
  if (!o.isMesh) return;
  const name = o.name,
    material = o.material.name.replace(/^redbull_/, "");
  total += o.geometry.attributes.position.count / 3;
  if (
    name.endsWith("__lr") ||
    /decals|number|vehicle_revs/.test(material) ||
    name.startsWith("LED_KERS")
  )
    return;
  const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  if (![...p.array, ...n.array].every(Number.isFinite))
    throw Error(name + " has malformed geometry");
  const steer = /^(STEER_|TAG_|steering_wheel|.*_dial|.*_paddle|LED_)/.test(
    name,
  );
  const spin = /^(wheel|tyre|disc)_[fbr][lr]/.test(name);
  const hub = name.startsWith("hub_caliper");
  const forward = p.getZ(0) > 0;
  const side = p.getX(0) > 0 ? -1 : 1;
  const corner = (forward ? 0 : 2) + (side > 0 ? 1 : 0);
  const part = spin
    ? "rotor" + corner
    : hub
      ? "hub" + corner
      : steer
        ? "steer"
        : name.startsWith("CINTURE_OFF")
          ? "empty"
          : name.startsWith("CINTURE_ON")
            ? "belt"
            : name.startsWith("MIRROR")
              ? "mirror"
              : name.startsWith("frontwing") || name.startsWith("frontspoiler")
                ? "wing"
                : "shell";
  // Material indices shared by all teams. No source UVs or material names ship.
  const id =
    material === "paint"
      ? name.startsWith("rearwing")
        ? 2
        : name.startsWith("hal_") || name === "safetycell013"
          ? 3
          : 1
      : material === "sidewall"
        ? 4
        : material === "tread_medium"
          ? 5
          : material === "wheel_hub"
            ? 6
            : material === "rear_light_2"
              ? 7
              : material === "discs"
                ? 8
                : material === "color" || material.includes("cinture")
                  ? 9
                  : material === "chrome.001" || material === "detail"
                    ? 10
                    : material === "carbon3" || material === "carbon.sw"
                      ? 11
                      : material === "steeringwheel.001" ||
                          material === "generics2"
                        ? 12
                        : material === "glass" || material.includes("mirror")
                          ? 13
                          : 0;
  for (let i = 0; i < p.count; i++) {
    let x = p.getZ(i),
      y = p.getY(i),
      z = -p.getX(i);
    let sx = 1,
      sz = 1;
    // The converter left the antenna stem above the car with its axis
    // along +Z. Reconnect it to the base and tip on the nose.
    if (name === "safetycell012") {
      [x, y, z] = [z, 0.712 + (x - 0.9328), y - 2.0645];
      n.setXYZ(i, -n.getY(i), n.getZ(i), -n.getX(i));
    }
    if (spin || hub) {
      x -= forward ? axle : -axle;
      y -= forward ? 0.322 : 0.324;
      sz = forward ? 0.76 : 0.65;
      z = (z - side * (forward ? 0.775 : 0.736)) * sz;
    } else if (steer) {
      x -= 0.66;
      y -= 0.579;
    } else {
      sx =
        x > axle
          ? (2.53 - front) / (2.94 - axle)
          : x < -axle
            ? (-2.53 - rear) / (-2.46 + axle)
            : car.wheelbase / (2 * axle);
      const anchor = Math.max(-axle, Math.min(axle, x));
      x =
        rear +
        ((anchor + axle) * car.wheelbase) / (2 * axle) +
        (x - anchor) * sx;
      // Preserve tyre clearance at the endplates despite the shorter overhang.
      if (part === "wing" && Math.abs(z) > 0.52) {
        const flare = Math.min(1, (Math.abs(z) - 0.52) / 0.15);
        x += (2.53 - x) * flare * 0.47;
        sx *= 1 - flare * 0.47;
      }
      y += 0.032;
      // Bring the outer ends of the suspension to the new wheel centres.
      if (name.startsWith("suspension")) {
        z +=
          Math.sign(z) *
          Math.max(0, Math.min(1, (Math.abs(z) - 0.22) / 0.32)) *
          (half - (forward ? 0.775 : 0.736));
      }
    }
    p.setXYZ(i, x, y, z);
    const v = new T.Vector3(
      n.getZ(i) / sx,
      n.getY(i),
      -n.getX(i) / sz,
    ).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  collect(part, id, geo);
});
if (total !== 281075)
  throw Error("Expected the supplied RB22 revision (281,075 triangles)");

// A compact shared helmet for opponents. The player's helmet is articulated.
for (const [id, x, y, w, h, d] of [
  [9, 0.34, 0.84, 0.145, 0.146, 0.131],
  [13, 0.416, 0.85, 0.104, 0.054, 0.135],
]) {
  collect(
    "helmet",
    id,
    new T.SphereGeometry(1, 12, 8)
      .scale(w, h, d)
      .translate(x, y, 0)
      .toNonIndexed(),
  );
}

// RB22 v1. Little-endian sections: XYZ in 0.1 mm, signed normals, surface and indices.
// The high tier keeps all original triangles except the excluded graphics/duplicates.
const sections = [],
  buffers = [];
for (const [level, ratio] of [1, 0.105, 0.027, 0.007].entries()) {
  const parts = new Map();
  for (const { part, id, points, normals, ids } of groups.values()) {
    if (!level && part === "helmet") continue;
    if (
      level &&
      (["empty", "belt", "mirror"].includes(part) ||
        part.startsWith("hub") ||
        id === 8)
    )
      continue;
    if (level > 1 && [10, 11, 12].includes(id) && part !== "steer") continue;
    const name = level && part === "helmet" ? "shell" : part;
    const src = new Uint32Array(ids);
    let selected = src;
    if (level) {
      // Weld split normals for the topology pass so disconnected seams can collapse.
      const map = new Map();
      for (let i = 0; i < src.length; i++) {
        const cell =
          (part === "steer"
            ? 0.65
            : id === 6
              ? 1.8
              : id === 4 || id === 5
                ? 0.4
                : 1) * [0, 100, 290, 630][level];
        const a = src[i] * 3,
          key = points
            .slice(a, a + 3)
            .map((x) => Math.round(x / cell))
            .join(",");
        if (!map.has(key)) map.set(key, src[i]);
        src[i] = map.get(key);
      }
      const target = Math.max(
        id === 4 || id === 5 ? [0, 220, 132, 100][level] : 6,
        Math.floor((src.length / 3) * ratio),
      );
      const faces = [];
      for (let i = 0; i < src.length; i += 3) {
        const a = src[i],
          b = src[i + 1],
          c = src[i + 2];
        if (a !== b && a !== c && b !== c) faces.push(a, b, c);
      }
      if (!faces.length) continue;
      const error =
        part === "steer" || id === 6 ? 0.22 : [0, 0.01, 0.02, 0.04][level];
      [selected] = opt.simplify(
        new Uint32Array(faces),
        Float32Array.from(points, (x) => x / 10000),
        3,
        Math.min(faces.length, 3 * target),
        error,
        ["Prune"],
      );
    }
    if (!selected.length) continue;
    if (!parts.has(name))
      parts.set(name, { pos: [], normal: [], surface: [], indices: [] });
    const dst = parts.get(name);
    const remap = new Map();
    for (const i of selected) {
      if (!remap.has(i)) {
        remap.set(i, dst.surface.length);
        dst.pos.push(...points.slice(i * 3, i * 3 + 3));
        dst.normal.push(...normals.slice(i * 3, i * 3 + 3));
        dst.surface.push(id);
      }
      dst.indices.push(remap.get(i));
    }
  }
  for (const [name, { pos, normal, surface, indices }] of parts) {
    const count = surface.length;
    sections.push({ level, name, count, indices: indices.length });
    for (const array of [
      new Int16Array(pos),
      new Int8Array(normal),
      new Uint8Array(surface),
      count > 65535 ? new Uint32Array(indices) : new Uint16Array(indices),
    ]) {
      buffers.push(
        Buffer.from(array.buffer),
        Buffer.alloc(-array.byteLength & 3),
      );
    }
  }
  console.log(
    "Level",
    level,
    [...parts].map(([k, s]) => k + "=" + s.indices.length / 3).join(" "),
    [...parts.values()].reduce((n, p) => n + p.indices.length / 3, 0),
    "triangles",
  );
}
const header = Buffer.from(JSON.stringify({ version: 1, sections }));
const size = Buffer.alloc(4);
size.writeUInt32LE(header.length);
writeFileSync(
  "public/models/rb22.bin",
  gzipSync(
    Buffer.concat([size, header, Buffer.alloc(-header.length & 3), ...buffers]),
    { level: 9 },
  ),
);
