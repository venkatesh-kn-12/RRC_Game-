import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Car } from "../sim/physics";
import { teams } from "./state";
import settings from "../sim/car.json";
import { lodMix, type loadCars } from "./rb22";
import { finishMaterial } from "./livery";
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
  open = false,
) {
  const start = new V(...a),
    end = new V(...b),
    delta = end.clone().sub(start);
  const o = mesh(
    g,
    new T.CylinderGeometry(r2, r, delta.length(), n, 1, open),
    m,
  );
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
export function vehicle(
  levels: Awaited<ReturnType<typeof loadCars>>,
  atlas: T.Texture,
  index: number,
  detail = true,
) {
  const g = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    steering = new T.Group(),
    wing = new T.Group();
  g.name = detail ? "RB22 player" : "RB22 opponent";
  g.add(body);
  body.add(head, steering, wing);
  steering.position.set(0.815, 0.63, 0);
  const team = teams[index % teams.length];
  const paintwork = paint(team[1], 0.45, 0.23),
    trim = paint(team[2]);
  const finish = {
    paint: paintwork.color,
    trim: trim.color,
    team: index % teams.length,
    number: detail ? 0 : index % 24,
    light: 0.32,
    heat: 0,
  };
  const mirror = new T.MeshBasicMaterial({
    color: 0xa6bed0,
    side: T.DoubleSide,
  });
  const wheels = Array.from({ length: 4 }, (_, i) => {
    const pivot = new T.Group(),
      rotor = new T.Group();
    pivot.position.set(
      (i < 2 ? 1 - settings.front : -settings.front) * settings.wheelbase,
      0.354,
      ((i % 2 ? 1 : -1) * settings.track) / 2,
    );
    g.add(pivot);
    pivot.add(rotor);
    return { pivot, rotor };
  });
  const tiers = (detail ? [levels[0]] : levels.slice(1)).map((level, i) => {
    const span = new T.Vector2(0, i ? 0 : 1);
    const m = finishMaterial(atlas, finish, span);
    const objects: T.Mesh[] = [];
    for (const [part, geometry] of Object.entries(level)) {
      const wheel = wheels[Number(part.at(-1))];
      const parent = part.startsWith("rotor")
        ? wheel.rotor
        : part.startsWith("hub")
          ? wheel.pivot
          : part === "steer"
            ? steering
            : part === "wing"
              ? wing
              : body;
      const item = mesh(parent, geometry, part === "mirror" ? mirror : m);
      item.name = part;
      item.visible = !i && part !== "empty";
      objects.push(item);
    }
    return { span, objects };
  });
  const shade = shadow(g, 6.35, 3.06);
  if (detail) {
    for (const { pivot } of wheels) {
      const contact = shadow(g, 0.94, 0.56);
      contact.position.x = pivot.position.x;
      contact.position.z = pivot.position.z;
    }
  }
  const cabin = detail ? cockpit(steering, trim) : null;
  const empty = body.getObjectByName("empty"),
    belt = body.getObjectByName("belt");
  if (detail) {
    ball(head, paintwork, 0, 0, 0, 0.145, 0.146, 0.131);
    ball(head, paint("#080b12"), 0.069, 0.008, 0, 0.108, 0.062, 0.135);
    ball(
      head,
      paint("#1f3556", 0.91, 0.11),
      0.074,
      0.008,
      0,
      0.109,
      0.049,
      0.136,
    );
    ball(head, trim, 0, 0.096, 0, 0.115, 0.038, 0.103);
    head.position.set(0.34, 0.84, 0);
  }
  function unoccupied() {
    head.visible = false;
    if (cabin) cabin.gloves.visible = false;
    if (empty) empty.visible = true;
    if (belt) belt.visible = false;
  }
  function chooseDetail(eye: T.Vector3) {
    if (detail || !g.visible) return;
    const coverage = lodMix(eye.distanceTo(g.position));
    let start = 0;
    for (let i = 0; i < tiers.length; i++) {
      const { span, objects } = tiers[i];
      const end = coverage[i];
      span.set(start, end);
      for (const o of objects) o.visible = end > start;
      start = end;
    }
    shade.material.opacity = start;
  }
  let startingFuel = 0;
  function pose(c: Car, driver = false) {
    startingFuel = Math.max(startingFuel, c.fuel);
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -c.yaw;
    body.position.y = c.y - settings.height;
    body.rotation.z = c.pitch;
    body.rotation.x = -c.roll;
    steering.rotation.x = c.steer * 4.3;
    cabin?.articulate();
    head.visible = !driver;
    if (cabin) cabin.gloves.visible = true;
    if (empty) empty.visible = false;
    if (belt) belt.visible = true;
    wing.visible = c.damage < 0.9;
    finish.light = c.brake > 0.1 ? 3 : 0.32;
    finish.heat = Math.max(0, (c.wheels[0].disc - 280) / 350);
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i],
        { pivot, rotor } = wheels[i];
      rotor.rotation.z = -w.spin;
      pivot.rotation.y = i < 2 ? -c.steer : 0;
      pivot.position.y = 0.354 + Math.max(0, w.travel + body.position.y) * 0.36;
    }
    if (cabin && driver) cabin.draw(c, startingFuel);
  }
  return {
    g,
    body,
    head,
    paintwork,
    trim,
    finish,
    pose,
    mirror,
    chooseDetail,
    unoccupied,
  };
}
