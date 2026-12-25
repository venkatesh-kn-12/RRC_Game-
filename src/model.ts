import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Car } from "../sim/physics";
import { teams } from "./state";
import { cockpit } from "./cockpit";
export const V = T.Vector3;
type Material = T.Material;
export const paint = (color: string, metalness = 0.25, roughness = 0.42) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export const flat = (color: string) => new T.MeshBasicMaterial({ color });
export function mesh(
  g: T.Object3D,
  geometry: T.BufferGeometry,
  m: Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const obj = new T.Mesh(geometry, m);
  obj.position.set(x, y, z);
  g.add(obj);
  return obj;
}
export function box(
  g: T.Object3D,
  m: Material,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  w: number,
) {
  return mesh(g, new T.BoxGeometry(l, h, w), m, x, y, z);
}
export function rod(
  g: T.Object3D,
  m: Material,
  a: number[],
  b: number[],
  r: number,
  r2 = r,
  n = 8,
) {
  const start = new V(...a),
    end = new V(...b),
    delta = end.clone().sub(start);
  const o = mesh(g, new T.CylinderGeometry(r2, r, delta.length(), n), m);
  o.position.lerpVectors(start, end, 0.5);
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), delta.normalize());
  return o;
}
export function ball(
  g: T.Object3D,
  m: Material,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
) {
  const o = mesh(g, new T.SphereGeometry(1, 20, 14), m, x, y, z);
  o.scale.set(a, b, c);
  return o;
}
export function texture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function decal(label: string, bg: string, fg = "white") {
  return new T.MeshBasicMaterial({
    transparent: bg === "",
    map: texture(512, 128, (c) => {
      if (bg) {
        c.fillStyle = bg;
        c.fillRect(0, 0, 512, 128);
      }
      c.fillStyle = fg;
      c.textAlign = "center";
      c.font = "italic 1000 102px Arial";
      c.fillText(label, 256, 102, 485);
    }),
  });
}
// Bake static sub-assemblies into one geometry per material.
export function batch(g: T.Object3D) {
  const groups = new Map<Material, T.BufferGeometry[]>();
  for (const o of [...g.children]) {
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh) continue;
    o.updateMatrix();
    const geo = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone();
    geo.applyMatrix4(o.matrix);
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material)!.push(geo);
    g.remove(o);
  }
  for (const [m, geos] of groups) {
    const result = mergeGeometries(geos, false);
    if (result) mesh(g, result, m);
  }
}
// Longitudinal stations [x, bottom, top, half-width, centre z] form rounded sections.
function hull(g: T.Object3D, m: Material, profile: number[][], n = 16) {
  const verts: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  profile.forEach(([x, b, t, w, z = 0], j) => {
    for (let i = 0; i < n; i++) {
      const theta = (i * 2 * Math.PI) / n,
        S = (v: number) => Math.sign(v) * Math.abs(v) ** 0.66;
      verts.push(
        x,
        (b + t) * 0.5 + (t - b) * 0.5 * S(Math.cos(theta)),
        z + w * S(Math.sin(theta)),
      );
      uv.push(i / n, j / profile.length);
      const a = j * n + i,
        b0 = j * n + ((i + 1) % n);
      if (j) indices.push(a - n, b0 - n, b0, a - n, b0, a);
    }
  });
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geom.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return mesh(g, geom, m);
}
export function shadow(g: T.Group, l: number, w: number) {
  const map = texture(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 16, 64, 64, 64);
    grad.addColorStop(0, "#000e");
    grad.addColorStop(0.65, "#0009");
    grad.addColorStop(1, "#0000");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  const o = mesh(
    g,
    new T.PlaneGeometry(l, w),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    0,
    0.022,
  );
  o.rotation.x = -Math.PI / 2;
  return o;
}
export function vehicle(index: number, detail = true) {
  const g = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    wing = new T.Group();
  g.add(body);
  body.add(head, wing);
  const team = teams[index % teams.length];
  const paintwork = new T.MeshPhysicalMaterial({
    color: team[1],
    metalness: 0.54,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.17,
    side: T.DoubleSide,
  });
  const black = paint("#101117", 0.46, 0.34),
    alloy = paint("#777c84", 0.85, 0.27),
    trim = paint(team[2]),
    rubber = paint("#161619", 0.06, 0.78),
    glass = paint("#172334", 0.91, 0.12);
  const disc = paint("#393335", 0.8, 0.4),
    mirror = new T.MeshBasicMaterial({ color: 0xa6bed0 });
  if (detail) {
    const weave = texture(64, 64, (c) => {
      for (let x = 0; x < 16; x++)
        for (let y = 0; y < 16; y++) {
          c.fillStyle = (x + y) % 4 < 2 ? "#999" : "#eee";
          c.fillRect(x * 4, y * 4, 4, 4);
        }
    });
    weave.wrapS = weave.wrapT = T.RepeatWrapping;
    weave.repeat.set(4, 4);
    black.map = weave;
    black.roughness = 0.39;
  }
  const wheels: T.Group[] = [],
    rotors: T.Group[] = [];
  // floor, monocoque, tapered engine fairing and undercut sidepods
  box(body, black, -0.43, 0.101, 0, 3.05, 0.075, 1.72);
  const tub = new T.Group();
  body.add(tub);
  hull(
    tub,
    paintwork,
    [
      [-2.12, 0.17, 0.34, 0.11],
      [-1.67, 0.135, 0.51, 0.23],
      [-0.85, 0.12, 0.7, 0.37],
      [-0.48, 0.1, 0.76, 0.4],
      [0.4, 0.12, 0.64, 0.36],
      [0.92, 0.18, 0.548, 0.27],
      [1.72, 0.25, 0.435, 0.18],
      [2.48, 0.16, 0.248, 0.126],
      [2.68, 0.13, 0.19, 0.102],
      [2.71, 0.15, 0.16, 0],
    ],
    detail ? 28 : 10,
  );
  hull(body, paintwork, [
    [-2.16, 0.27, 0.42, 0.06],
    [-1.58, 0.32, 0.71, 0.125],
    [-1.04, 0.42, 0.97, 0.17],
    [-0.61, 0.51, 1.17, 0.22],
    [-0.43, 0.58, 1.18, 0.205],
    [-0.32, 0.65, 1.08, 0.14],
    [-0.29, 0.66, 0.72, 0],
  ]);
  ball(body, black, -0.322, 1.056, 0, 0.058, 0.109, 0.14);
  rod(body, black, [-0.57, 1.18, 0], [-0.57, 1.232, 0], 0.018);
  box(body, black, -0.57, 1.238, 0, 0.07, 0.035, 0.32);
  const seat = new T.Group();
  body.add(seat);
  ball(seat, black, 0, 0.664, 0, 0.442, 0.054, 0.275);
  // driver
  ball(head, paintwork, 0, 0, 0, 0.171, 0.193, 0.168);
  ball(head, black, 0.076, 0.018, 0, 0.142, 0.077, 0.171);
  ball(head, glass, 0.083, 0.018, 0, 0.143, 0.06, 0.172);
  ball(head, trim, 0, 0.12, 0, 0.145, 0.042, 0.137);
  head.position.set(-0.09, 0.856, 0);
  const wheel = new T.Group();
  body.add(wheel);
  wheel.position.set(0.337, 0.746, 0);
  const dashboard = texture(256, 128, () => {});
  box(wheel, black, 0, 0, 0, 0.053, 0.152, 0.294);
  const lcd = mesh(
    wheel,
    new T.PlaneGeometry(0.215, 0.105),
    new T.MeshBasicMaterial({ map: dashboard }),
    -0.028,
    0.006,
    0,
  );
  lcd.rotation.y = -Math.PI / 2;
  for (const side of [-1, 1]) {
    const z = side * 0.55;
    hull(body, paintwork, [
      [-1.67, 0.175, 0.265, 0.03, z * 0.48],
      [-1.33, 0.128, 0.35, 0.18, z * 0.72],
      [-0.85, 0.115, 0.49, 0.278, z * 0.93],
      [-0.52, 0.146, 0.59, 0.32, z],
      [-0.11, 0.22, 0.632, 0.31, z],
      [0.21, 0.295, 0.63, 0.275, z],
      [0.31, 0.345, 0.56, 0.23, z],
      [0.34, 0.38, 0.53, 0, z],
    ]);
    ball(body, black, 0.294, 0.484, z, 0.062, 0.113, 0.25);
    rod(
      body,
      trim,
      [-1.3, 0.26, side * 0.598],
      [-0.09, 0.534, side * 0.847],
      0.022,
      0.036,
    );
    rod(
      body,
      trim,
      [0.64, 0.568, side * 0.205],
      [2.45, 0.244, side * 0.087],
      0.016,
      0.009,
    );
    rod(body, black, [0.475, 0.624, 0], [0.48, 1.086, 0], 0.022, 0.014);
    const hoop = new T.CatmullRomCurve3(
      [
        [0.48, 1.086, 0],
        [0.34, 1.09, 0.229 * side],
        [-0.04, 1.061, 0.308 * side],
        [-0.31, 0.962, 0.326 * side],
        [-0.445, 0.715, 0.313 * side],
      ].map((a) => new V(...a)),
    );
    mesh(
      body,
      new T.TubeGeometry(hoop, detail ? 22 : 7, 0.024, 8, false),
      black,
    );
    rod(
      body,
      black,
      [0.43, 0.525, 0.285 * side],
      [0.57, 0.766, 0.592 * side],
      0.016,
    );
    box(body, paintwork, 0.59, 0.782, 0.598 * side, 0.099, 0.111, 0.246);
    const panel = mesh(
      body,
      new T.PlaneGeometry(0.218, 0.084),
      mirror,
      0.538,
      0.782,
      0.598 * side,
    );
    panel.rotation.y = -Math.PI / 2;
    const uv = panel.geometry.attributes.uv;
    for (let i = 0; i < 4; i++)
      uv.setX(i, (side > 0 ? 1 : 0.5) - uv.getX(i) * 0.5);
    rod(wheel, black, [0, -0.092, 0.16 * side], [0, 0.1, 0.16 * side], 0.026);
    ball(wheel, paintwork, -0.016, 0, 0.176 * side, 0.055, 0.079, 0.046);
    rod(
      wheel,
      black,
      [-0.03, -0.024, 0.175 * side],
      [-0.125, -0.134, 0.218 * side],
      0.044,
      0.062,
    );
    // wing endplates and split front planes
    box(body, black, 2.449, 0.177, side * 0.978, 0.55, 0.24, 0.031);
    const tip = box(
      body,
      paintwork,
      2.41,
      0.274,
      side * 0.995,
      0.46,
      0.118,
      0.018,
    );
    tip.rotation.z = -0.21;
    box(wing, paintwork, -2.222, 0.813, side * 0.593, 0.563, 0.484, 0.035);
    box(wing, black, -2.17, 0.526, side * 0.59, 0.41, 0.199, 0.024);
    rod(
      body,
      black,
      [-1.84, 0.3, 0.08 * side],
      [-2.135, 0.815, 0.185 * side],
      0.035,
    );
    for (let j = 0; j < 4; j++) {
      const plane = box(
        body,
        j === 3 ? paintwork : black,
        2.67 - j * 0.128,
        0.08 + j * 0.054,
        0.547 * side,
        0.22,
        0.038,
        0.91,
      );
      plane.rotation.z = -0.21 - j * 0.05;
    }
    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? 1.69 : -1.74,
        width = i ? 0.415 : 0.347;
      for (const h of [0.21, 0.434]) {
        for (const dx of [-0.37, 0.37])
          rod(
            body,
            black,
            [x + dx, h + 0.047, 0.188 * side],
            [x, h, side * 0.81],
            0.024,
          );
      }
      rod(
        body,
        alloy,
        [x - 0.27, 0.515, side * 0.156],
        [x, 0.219, side * 0.8],
        0.016,
      );
      const hub = new T.Group(),
        tire = new T.Group();
      hub.add(tire);
      g.add(hub);
      wheels.push(hub);
      rotors.push(tire);
      hub.position.set(x, 0.352, 0.81 * side);
      const profile = [
        [0.221, -0.48],
        [0.318, -0.505],
        [0.343, -0.463],
        [0.354, -0.385],
        [0.354, 0.385],
        [0.343, 0.463],
        [0.318, 0.505],
        [0.221, 0.48],
        [0.221, -0.48],
      ].map(([r, z]) => new T.Vector2(r, z * width));
      const lathe = mesh(
        tire,
        new T.LatheGeometry(profile, detail ? 52 : 20),
        rubber,
      );
      lathe.rotation.x = Math.PI / 2;
      const edge = side * width * 0.493;
      rod(
        tire,
        black,
        [0, 0, -edge],
        [0, 0, edge],
        0.226,
        0.226,
        detail ? 40 : 14,
      );
      mesh(
        tire,
        new T.RingGeometry(0.29, 0.306, detail ? 56 : 24),
        paintwork,
        0,
        0,
        side * width * 0.508,
      ).rotation.y = side < 0 ? Math.PI : 0;
      if (detail) {
        rod(
          tire,
          disc,
          [0, 0, edge],
          [0, 0, edge + 0.004 * side],
          0.179,
          0.179,
          28,
        );
        mesh(tire, new T.TorusGeometry(0.218, 0.01, 6, 44), alloy, 0, 0, edge);
        for (let a = 0; a < Math.PI; a += Math.PI / 7) {
          box(
            tire,
            black,
            0,
            0,
            edge + 0.012 * side,
            0.428,
            0.022,
            0.018,
          ).rotation.z = a;
        }
        rod(
          tire,
          paintwork,
          [0, 0, edge],
          [0, 0, edge + 0.032 * side],
          0.053,
          0.044,
          10,
        );
      }
      batch(tire);
    }
  }
  for (let j = 0; j < 3; j++) {
    const flap = box(
      wing,
      j === 2 ? paintwork : black,
      -2.064 - j * 0.159,
      0.82 + 0.096 * j,
      0,
      0.232,
      0.064,
      1.2,
    );
    flap.rotation.z = -0.29;
  }
  box(body, black, -2.116, 0.198, 0, 0.4, 0.194, 1.25);
  for (let j = -3; j <= 3; j++)
    box(body, black, -2.164, 0.134, j * 0.19, 0.424, 0.205, 0.022);
  rod(body, alloy, [-2.3, 0.428, 0], [-1.75, 0.428, 0], 0.072);
  rod(body, black, [-2.305, 0.428, 0], [-2.31, 0.428, 0], 0.061);
  const brake = flat("#ff2417");
  box(body, brake, -2.342, 0.295, 0, 0.038, 0.138, 0.112);
  if (detail) {
    const logo = mesh(
      wing,
      new T.PlaneGeometry(1.068, 0.166),
      decal("APEXLAB", "#101116"),
      -2.51,
      0.953,
      0,
    );
    logo.rotation.y = -Math.PI / 2;
    const number = mesh(
      body,
      new T.PlaneGeometry(0.55, 0.31),
      decal("27", ""),
      1.855,
      0.426,
      0,
    );
    number.rotation.order = "YXZ";
    number.rotation.y = Math.PI / 2;
    number.rotation.x = -Math.PI / 2 + 0.215;
  }
  batch(body);
  batch(head);
  batch(wing);
  shadow(g, 6.6, 3.48);
  const cabin = detail ? cockpit(body, paintwork, trim) : null;
  if (cabin) cabin.interior.visible = false;
  let startingFuel = 0;
  function pose(c: Car, driver = false) {
    startingFuel = Math.max(startingFuel, c.fuel);
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -c.yaw;
    body.position.y = c.y - 0.059;
    body.rotation.z = c.pitch;
    body.rotation.x = -c.roll;
    wheel.rotation.x = c.steer * 8;
    head.visible = !driver;
    wing.visible = c.damage < 0.9;
    brake.color.set(c.brake > 0.1 ? "#ff3416" : "#821100");
    disc.emissive.setRGB(Math.max(0, (c.wheels[0].disc - 280) / 350), 0.018, 0);
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i];
      rotors[i].rotation.z = -w.spin;
      wheels[i].rotation.y = i % 2 === 0 ? -c.steer : 0;
      wheels[i].position.y =
        0.352 + Math.max(0, w.travel + body.position.y) * 0.36;
    }
    tub.visible = seat.visible = wheel.visible = !driver;
    if (cabin) cabin.interior.visible = driver;
    if (driver && cabin) {
      cabin.draw(c, startingFuel);
      return;
    }
    if (driver) {
      const ctx = dashboard.image.getContext("2d") as CanvasRenderingContext2D;
      ctx.fillStyle = "#080d15";
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 60px Arial";
      ctx.fillText(String(Math.round(c.u * 3.6)), 6, 86);
      ctx.fillStyle = "#5dfab4";
      ctx.fillText(String(c.gear), 184, 86);
      ctx.font = "bold 23px Arial";
      ctx.fillText("KM/H   L" + (c.lap + 1), 10, 119);
      for (let i = 0; i < c.rpm / 900; i++) {
        ctx.fillStyle = i > 9 ? "red" : "#48fbac";
        ctx.fillRect(6 + i * 17, 4, 13, 13);
      }
      dashboard.needsUpdate = true;
    }
  }
  return { g, body, head, paintwork, trim, pose, mirror };
}
