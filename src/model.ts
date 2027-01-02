import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Car } from "../sim/physics";
import { teams } from "./state";
import settings from "../sim/car.json";
import { axles, cockpitDepth, lodMix, type loadCars, shellCount } from "./rb22";
import { wheelExposure } from "./rolling";
import { finishMaterial } from "./livery";
import { cockpit } from "./cockpit";
import { raceMarks } from "./raceMarks";
import { carCasterLayer, castsCarShadow, contactShadow, wheelCentre } from "./carShadow";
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
    const geo = o.geometry.clone();
    geo.applyMatrix4(o.matrix);
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material)!.push(geo);
    g.remove(o);
  }
  for (const [m, geos] of groups) {
    // Most structures and track strips already share vertices. Only
    // flatten a mixed group, since Three requires matching index modes.
    const mixed = geos.some((g) => !!g.index !== !!geos[0].index);
    const result = mergeGeometries(
      mixed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos,
      false,
    );
    if (result) mesh(g, result, m);
  }
}
// Nearby opponents share the same contact texture. Keep an individual
// draw only during the distant fade where their opacity differs.
export function opponentShadows(
  scene: T.Scene,
  cars: ReturnType<typeof vehicle>[],
) {
  if (cars.length < 2) return;
  const source = cars[0].shade;
  const batch = new T.InstancedMesh(
    source.geometry,
    source.material.clone(),
    cars.length,
  );
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.name = "Grid contact shadows";
  scene.add(batch);
  const matrix = new T.Matrix4();
  source.updateMatrix();
  return () => {
    batch.count = 0;
    for (const { g, shade } of cars) {
      const opacity = shade.material.opacity;
      shade.visible = opacity > 0 && opacity < 1;
      if (!g.visible || opacity < 1) continue;
      g.updateMatrix();
      batch.setMatrixAt(
        batch.count++,
        matrix.multiplyMatrices(g.matrix, source.matrix),
      );
    }
    batch.visible = batch.count > 0;
    batch.instanceMatrix.needsUpdate = true;
  };
}
export function vehicle(
  levels: Awaited<ReturnType<typeof loadCars>>,
  index: number,
  detail = true,
  number = 12,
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
    light: 0.32,
    heat: 0,
    exposure: new T.Vector4(0, 0, 0, 0),
    clearcoat: { value: 0 },
    rear: { value: null as T.Texture | null },
    rearProjection: { value: new T.Matrix3() },
    reflectRear: { value: 0 },
  };
  const mirror = new T.MeshBasicMaterial({
    color: 0xa6bed0,
    side: T.DoubleSide,
  });
  const wheels = Array.from({ length: 4 }, (_, i) => {
    const pivot = new T.Group(),
      rotor = new T.Group();
    pivot.position.copy(wheelCentre(i));
    g.add(pivot);
    pivot.add(rotor);
    const axle = axles[i];
    rotor.position.set(axle.x, axle.y, 0);
    // XYZ Euler composition applies the local Z spin before the fixed tilt.
    rotor.rotation.x = axle.camber;
    return { pivot, rotor };
  });
  const tiers = (detail ? [levels.tiers[0]] : levels.tiers.slice(1)).map(
    (level, i) => {
      const span = new T.Vector2(0, i ? 0 : 1);
      const m = finishMaterial(levels, finish, span, detail);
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
        if (castsCarShadow(part)) item.layers.enable(carCasterLayer);
        if (detail && part === "shell") {
          const eye = new T.Matrix4();
          item.onBeforeRender = (_r, _s, camera) => {
            eye.multiplyMatrices(camera.matrixWorldInverse, item.matrixWorld);
            geometry.setDrawRange(0, shellCount(geometry, eye));
          };
          item.onAfterRender = () => geometry.setDrawRange(0, Infinity);
        }
        item.visible = !i && part !== "empty";
        objects.push(item);
      }
      return { span, objects };
    },
  );
  const shade = contactShadow(levels.contact);
  g.add(shade);
  const stickers = raceMarks(levels.parts.marks, number);
  body.add(stickers);
  const cabin = detail ? cockpit(steering, levels.parts) : null;
  const depth = detail
    ? mesh(
        body,
        cockpitDepth(levels.tiers[0].shell),
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          colorWrite: false,
        }),
      )
    : null;
  if (depth) {
    depth.visible = false;
    depth.renderOrder = -1;
    depth.name = "Cockpit depth";
    // Write the near car before the track, including the groups nested
    // under the steering wheel. Transparent decals keep their normal pass.
    g.traverse((o) => {
      if (o instanceof T.Group) o.renderOrder = -1;
    });
  }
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
  function chooseDetail(eye: T.Vector3, mirror = false) {
    if (detail || !g.visible) return;
    const distance = mirror
      ? Math.max(70, eye.distanceTo(g.position))
      : eye.distanceTo(g.position);
    // Opponent LOD follows projected size on the smaller laptop buffers.
    const coverage = mirror
      ? lodMix(distance)
      : lodMix(
          distance *
            (levels.graphics.tier === "Low"
              ? 1.75
              : levels.graphics.tier === "Medium"
                ? 1.35
                : 1),
        );
    stickers.visible = distance < 32;
    stickers.material.opacity = 1 - T.MathUtils.smoothstep(distance, 18, 32);
    let start = 0;
    for (let i = 0; i < tiers.length; i++) {
      const { span, objects } = tiers[i];
      const end = coverage[i + coverage.length - tiers.length];
      span.set(start, end);
      for (const o of objects) o.visible = end > start;
      start = end;
    }
    shade.material.opacity = start;
  }
  let startingFuel = 0,
    exposureTime = 1 / 60;
  function pose(c: Car, driver = false, dt = 0, lag = 0, estimateSpin = false, rearSpin = 0) {
    if (depth) depth.visible = driver;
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
    finish.light = c.brake > 0.1 ? 3 : 0.32;
    finish.heat = Math.max(0, (c.wheels[0].disc - 280) / 350);
    const settle = dt > 0 ? 1 - Math.exp(-dt * 36) : 1;
    exposureTime +=
      (Math.min(dt, 1 / 24) - exposureTime) * (1 - Math.exp(-dt * 5));
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i],
        { pivot, rotor } = wheels[i];
      // Ghosts, replays and remote snapshots only carry chassis velocity.
      // The local car always retains each tyre's own signed rotation.
      const omega = estimateSpin ? c.u / 0.35 + (i >= 2 ? rearSpin : 0) : w.omega;
      finish.exposure.setComponent(i, wheelExposure(omega, exposureTime));
      rotor.rotation.z = estimateSpin
        ? (rotor.rotation.z - omega * dt) % (Math.PI * 2)
        : -w.spin + omega * lag;
      pivot.rotation.y = i < 2 ? -c.steer : 0;
      const height = 0.354 + Math.max(0, w.travel + body.position.y) * 0.36;
      pivot.position.y += (height - pivot.position.y) * settle;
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
    shade,
    chooseDetail,
    unoccupied,
  };
}
