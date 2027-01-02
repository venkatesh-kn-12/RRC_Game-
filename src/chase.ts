import { Vector3 } from "three";
import type { Car } from "../sim/physics";
import { angle, barrierOffset, clamp, type Circuit } from "../sim/tracks";
import type { Settings } from "./state";

type Pose = Pick<Car, "x" | "z" | "yaw" | "s" | "d" | "u">;
type Motion = Pick<Car, "ax" | "wheels">;
type Options = Pick<Settings,
  "chaseDistance" | "chaseHeight" | "chaseFov" | "chaseShake" | "lowMotion"
>;

// Exact critically damped response for a target held over the render frame.
// Spring the boom relative to the rendered chassis, so increasing speed
// doesn't add several metres of delay to the chosen follow distance.
class Spring {
  value = 0;
  velocity = 0;
  follow(target: number, frequency: number, dt: number, snap: boolean) {
    if (snap) {
      this.value = target;
      this.velocity = 0;
    } else {
      const error = this.value - target;
      const rate = this.velocity + frequency * error;
      const decay = Math.exp(-frequency * dt);
      this.value = target + (error + rate * dt) * decay;
      this.velocity = (this.velocity - rate * frequency * dt) * decay;
    }
    return this.value;
  }
}

function ground(t: Circuit, s: number, d: number) {
  return t.elevation(s) - d * Math.tan(t.bank(s));
}

// Intersect the whole boom with both barrier ribbons, inset for the lens,
// posts and boards. An endpoint alone misses the inside of a hairpin.
function wallFraction(t: Circuit, car: Pose, dx: number, dz: number, limit: number) {
  let fraction = 1;
  const centre = Math.round(car.s / t.spacing);
  const radius = Math.ceil((Math.hypot(dx, dz) + limit) / t.spacing) + 2;
  for (let side = -1; side <= 1; side += 2) {
    const d = limit * side;
    let x = 0, z = 0;
    for (let i = centre - radius; i <= centre + radius; i++) {
      const p = t.get(i);
      const nextX = p.x - Math.sin(p.yaw) * d - car.x;
      const nextZ = p.z + Math.cos(p.yaw) * d - car.z;
      const bx = nextX - x, bz = nextZ - z;
      const det = dx * bz - dz * bx;
      if (i > centre - radius && Math.abs(det) > 1e-8) {
        const along = (x * bz - z * bx) / det;
        const across = (x * dz - z * dx) / det;
        if (along >= 0 && along < fraction && across >= 0 && across <= 1)
          fraction = along;
      }
      x = nextX;
      z = nextZ;
    }
  }
  return fraction;
}

export class ChaseCamera {
  readonly eye = new Vector3();
  readonly focus = new Vector3();
  fov = 50;
  private heading = new Spring();
  private lead = new Spring();
  private boom = new Spring();
  private lift = new Spring();
  private zoom = new Spring();
  private kerb = new Spring();
  private time = 0;
  private initialized = false;

  update(
    t: Circuit, car: Pose, motion: Motion, cfg: Options,
    dt: number, reset: boolean, aspect: number,
  ) {
    const reduced = cfg.lowMotion;
    const snap = reset || !this.initialized || reduced;
    this.initialized = true;
    this.time = snap ? 0 : this.time + dt;
    const speed = Math.max(0, car.u);
    const v = clamp((speed - 8) / 82, 0, 1);
    const fast = reduced ? 0 : v * v * (3 - 2 * v);
    const load = reduced ? 0 : clamp(motion.ax / 34, -1, 1);
    const shake = reduced ? 0 : clamp(cfg.chaseShake / 100, 0, 1);
    const here = t.at(car.s);
    const ahead = t.at(car.s + 12 + fast * 19);
    const turn = clamp(angle(ahead.yaw - here.yaw), -.62, .62);
    const heading = this.heading.follow(
      this.heading.value + angle(car.yaw - this.heading.value), 19, dt, snap,
    );
    const anticipation = this.lead.follow(reduced ? 0 : turn * .24, 12, dt, snap);
    const reach = this.boom.follow(
      clamp(cfg.chaseDistance, 4.8, 10) + load * .24, 13, dt, snap,
    );
    let contact = 0;
    for (const wheel of motion.wheels) {
      if (wheel.surface === "kerb")
        contact = Math.max(contact, clamp(.45 + wheel.travel * 16, 0, 1));
    }
    const rumble = this.kerb.follow(contact * clamp(speed / 16, 0, 1), 40, dt, snap);
    const highSpeed = clamp((speed - 45) / 45, 0, 1);
    const vibration = shake * (.024 * highSpeed * highSpeed + .09 * rumble);
    const lateral = vibration * Math.sin(this.time * 53);
    const bounce = vibration * (.67 * Math.sin(this.time * 69) + .33 * Math.sin(this.time * 97));
    const cs = Math.cos(heading), sn = Math.sin(heading);
    let dx = -cs * reach - sn * lateral;
    let dz = -sn * reach + cs * lateral;
    const wall = t.data.width * .5 + barrierOffset(t.data);
    // Slide along the fence before shortening the boom. This keeps the
    // car framed even when it is running alongside a wall.
    const end = t.project(car.x + dx, car.z + dz, car.s);
    const over = end.d - clamp(end.d, 1.1 - wall, wall - 1.1);
    dx += Math.sin(end.yaw) * over;
    dz -= Math.cos(end.yaw) * over;
    const clear = wallFraction(t, car, dx, dz, wall - .65);
    dx *= clear;
    dz *= clear;
    const length = Math.hypot(dx, dz);
    const close = clamp((4.6 - length) / 4, 0, 1);
    const base = ground(t, car.s, car.d);
    const behind = t.project(car.x + dx, car.z + dz, car.s);
    const rise = ground(t, behind.s, behind.d) - base;
    const height = this.lift.follow(
      clamp(cfg.chaseHeight, 1.3, 4.2) + rise - .085 * load, 18, dt, snap,
    );
    // Hard clearance is applied after smoothing and shake, including the
    // segment from the chassis across a crest. Never spring through terrain.
    let y = base + height + bounce + close * 1.65;
    const anchor = base + .8;
    const steps = Math.max(1, Math.ceil(length));
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const p = t.project(car.x + dx * f, car.z + dz * f, car.s);
      const floor = ground(t, p.s, p.d) + .42;
      y = Math.max(y, anchor + (floor - anchor) / f);
    }
    this.eye.set(car.x + dx, y, car.z + dz);
    const distance = (5.8 + 3.3 * fast) * (1 - close);
    const aim = car.yaw + anticipation;
    const grade = ground(t, car.s + distance, car.d) - base;
    this.focus.set(
      car.x + distance * Math.cos(aim),
      base + .48 + grade + load * .055,
      car.z + distance * Math.sin(aim),
    );
    this.fov = this.zoom.follow(clamp(cfg.chaseFov, 38, 75) + 6 * fast, 7, dt, snap)
      + (aspect < 1 ? 19 : 0);
  }
}
