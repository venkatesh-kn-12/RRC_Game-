import type Jolt from "jolt-physics";
import { markContact, type Car, type Contacts } from "./physics";
import { angle, barrierOffset, clamp } from "./tracks";

// One synchronous scratch set per JS realm. No simulated bodies, track state
// or time are shared by races. Local coordinates preserve precision at Spa.
function queries(J: typeof Jolt) {
  const settings = new J.JoltSettings();
  const pairs = new J.ObjectLayerPairFilterTable(1);
  pairs.EnableCollision(0, 0);
  const broad = new J.BroadPhaseLayerInterfaceTable(1, 1);
  const layer = new J.BroadPhaseLayer(0);
  broad.MapObjectToBroadPhaseLayer(0, layer);
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = broad;
  settings.mObjectVsBroadPhaseLayerFilter =
    new J.ObjectVsBroadPhaseLayerFilterTable(broad, 1, pairs, 1);
  settings.mMaxBodies = 32;
  settings.mMaxBodyPairs = 32;
  settings.mMaxContactConstraints = 32;
  settings.mMaxWorkerThreads = 0;
  // Installs the dispatch table. Jolt never advances the car or the race clock.
  const world = new J.JoltInterface(settings);
  J.destroy(settings);
  J.destroy(layer);
  const unit = new J.Vec3(1, 1, 1),
    zero = new J.RVec3(0, 0, 0);
  const hit = new J.CollideShapeClosestHitCollisionCollector(),
    target = new J.TransformedShape();
  const config = new J.CollideShapeSettings(),
    filter = new J.ShapeFilter();
  const q = new J.Quat(0, 0, 0, 1),
    p = new J.RVec3(0, 0, 0);
  function box(x: number, y: number, z: number, r: number) {
    const ext = new J.Vec3(x, y, z),
      shape = new J.BoxShape(ext, r);
    shape.AddRef();
    J.destroy(ext);
    return shape;
  }
  // Planar collision shapes use extra vertical extent to prevent lifting the
  // car in an overlap. Height separation on overpasses is checked by advance.
  const car = box(2.53, 2, 0.96, 0.055),
    rail = box(8, 4, 4, 0.015);
  const kerb = box(1, 0.08, 0.5, 0.006),
    probe = new J.SphereShape(0.014);
  const chip = new J.SphereShape(0.022),
    road = box(8, 1, 8, 0.01);
  probe.AddRef();
  chip.AddRef();
  function contact(
    a: Jolt.Shape,
    b: Jolt.Shape,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    otherYaw = 0,
  ) {
    target.mShape = b;
    q.Set(0, -Math.sin(otherYaw / 2), 0, Math.cos(otherYaw / 2));
    target.SetWorldTransform(zero, q, unit);
    q.Set(0, -Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
    p.Set(x, y, z);
    const matrix = J.RMat44.prototype.sRotationTranslation(q, p);
    hit.Reset();
    target.CollideShape(a, unit, matrix, config, zero, hit, filter);
    J.destroy(matrix);
    if (!hit.HadHit()) return;
    const result = hit.mHit;
    if (result.mPenetrationDepth <= 0) return;
    return result;
  }
  // Resolve the Jolt contact in the game's longitudinal/lateral frame. Use
  // a bounded moment arm so a grazing impact does not override the yaw aid.
  function impulse(
    c: Car,
    nx: number,
    nz: number,
    amount: number,
    push: number,
    arm: number,
  ) {
    const cs = Math.cos(c.yaw),
      sn = Math.sin(c.yaw);
    c.x += nx * push;
    c.z += nz * push;
    c.u += amount * (nx * cs + nz * sn);
    c.v += amount * (nz * cs - nx * sn);
    c.r += clamp(amount * arm * 0.18, -0.55, 0.55);
  }
  const speed = (c: Car, x: number, z: number) =>
    c.u * (x * Math.cos(c.yaw) + z * Math.sin(c.yaw)) +
    c.v * (z * Math.cos(c.yaw) - x * Math.sin(c.yaw));
  const contacts: Contacts = {
    wall(c, t, at) {
      const edge = t.data.width / 2 + barrierOffset(t.data),
        d = Math.abs(at.d);
      if (d < edge - 2.71) return;
      const sign = Math.sign(at.d),
        delta = angle(c.yaw - at.yaw);
      const h = contact(car, rail, 0, 0, sign * (d - edge - 4), delta);
      if (!h) return;
      const nx = sign * Math.sin(at.yaw),
        nz = -sign * Math.cos(at.yaw);
      const closing = Math.max(0, -speed(c, nx, nz));
      const arm =
        Math.abs(Math.sin(delta)) < 0.015
          ? 0
          : -sign * h.mContactPointOn1.GetX();
      impulse(c, nx, nz, closing * 1.17, h.mPenetrationDepth + 0.0001, arm);
      if (closing > 2) markContact(c);
      return true;
    },
    pair(a, b) {
      const dx = a.x - b.x,
        dz = a.z - b.z;
      if (dx * dx + dz * dz > 29.5) return;
      const h = contact(car, car, dx, 0, dz, a.yaw, b.yaw);
      if (!h) return;
      const v = h.mPenetrationAxis,
        mag = Math.hypot(v.GetX(), v.GetZ());
      if (!mag) return;
      const nx = -v.GetX() / mag,
        nz = -v.GetZ() / mag;
      const force = 0.56 * Math.max(0, speed(b, nx, nz) - speed(a, nx, nz));
      const push = h.mPenetrationDepth * 0.501;
      // Use the centre of overlap for parallel faces, avoiding arbitrary
      // corner torque on a square, nose-to-tail impact.
      const pt = h.mContactPointOn1,
        parallel = Math.abs(Math.sin(a.yaw - b.yaw)) < 0.02;
      const x = parallel ? dx * 0.5 : pt.GetX(),
        z = parallel ? dz * 0.5 : pt.GetZ();
      impulse(a, nx, nz, force, push, (x - dx) * nz - (z - dz) * nx);
      impulse(b, -nx, -nz, force, push, z * nx - x * nz);
      if (force > 1) {
        markContact(a);
        markContact(b);
      }
    },
    kerb(c, t, x, z) {
      const { width, kerb: span } = t.data;
      if (!span || Math.abs(c.d) < width / 2 - 2.2) return;
      const cs = Math.cos(c.yaw),
        sn = Math.sin(c.yaw);
      const pos = t.project(
        c.x + x * cs - z * sn,
        c.z + z * cs + x * sn,
        c.s + x,
      );
      const gap = Math.abs(pos.d) - width / 2;
      if (gap < -0.02 || gap > span + 0.02) return;
      // A rounded shoulder sample at each wheel feeds the original springs.
      const lift = 0.014 + 0.009 * Math.sin(pos.s * 4);
      const h = contact(probe, kerb, 0, 0.094 - lift, gap / span - 0.5);
      return h ? Math.min(lift, h.mPenetrationDepth) : undefined;
    },
    debris(t, s, x, y, z) {
      const at = t.project(x, z, s),
        edge = t.data.width / 2 + barrierOffset(t.data);
      if (y <= 0.022 && contact(chip, road, 0, 1 + y, 0))
        return { x: 0, y: 1, z: 0 };
      if (
        Math.abs(at.d) >= edge - 0.022 &&
        contact(chip, rail, 0, 0, Math.abs(at.d) - edge - 4)
      ) {
        const sign = Math.sign(at.d);
        return {
          x: sign * Math.sin(at.yaw),
          y: 0,
          z: -sign * Math.cos(at.yaw),
        };
      }
    },
  };
  // Keep the interface and shape references alive for the module lifetime.
  return { world, contacts };
}
let runtime: Promise<ReturnType<typeof queries>> | undefined;
export async function loadContacts() {
  runtime ??= import("jolt-physics")
    .then(async ({ default: init }) => queries(await init()))
    .catch((e) => {
      runtime = undefined;
      throw e;
    });
  return (await runtime).contacts;
}
