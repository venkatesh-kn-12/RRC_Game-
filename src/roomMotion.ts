import { angle, clamp } from "../sim/tracks";
import type { Car } from "../sim/physics";
import { defaults } from "../sim/physics";

type Pose = Pick<Car, "x" | "z" | "yaw" | "s" | "d">;
type Packet = { tick: number; cars: Car[] };
const fields = ["x", "z", "s", "d", "y", "roll", "pitch", "steer", "u", "v", "r", "rpm"] as const;
const hz = defaults.hz;

// Interpolate at a continuous simulation time. Packet arrivals can be
// irregular, batched or briefly missing. Never advance the clock per packet.
export class RoomMotion {
  private frames: Packet[] = [];
  private clock = 0;
  private readonly delay = hz * 0.085;
  private readonly coast = hz * 0.07;
  clear() {
    this.frames.length = 0;
    this.clock = 0;
  }
  push(tick: number, cars: Car[]) {
    const last = this.frames.at(-1);
    if (last && tick <= last.tick) return false;
    if (!last || tick - last.tick > hz * 0.5) {
      this.clear();
      this.clock = tick - this.delay;
    }
    this.frames.push({ tick, cars });
    if (this.frames.length > 12) this.frames.shift();
    return true;
  }
  sample(dt: number, cars: Car[], player: number) {
    const latest = this.frames.at(-1);
    if (!latest) return;
    const error = latest.tick - this.delay - this.clock;
    const rate = clamp(1 + error / hz * 2.5, 0.92, 1.1);
    this.clock = Math.min(latest.tick + this.coast,
      Math.max(this.clock + dt * hz * rate, latest.tick - hz * 0.25));
    while (this.frames.length > 2 && this.frames[1].tick <= this.clock)
      this.frames.shift();
    const a = this.frames[0], b = this.frames[1] ?? a;
    const u = b === a ? 1 : clamp((this.clock - a.tick) / (b.tick - a.tick), 0, 1);
    for (let i = 0; i < cars.length; i++) {
      if (i === player) continue;
      const c = cars[i], from = a.cars[i], to = b.cars[i];
      if (!from || !to) continue;
      // Use current scoring even while drawing earlier poses.
      Object.assign(c, latest.cars[i]);
      if (Math.abs(to.s - from.s) > 16 || Math.abs(to.d - from.d) > 5) continue;
      for (const key of fields) c[key] = from[key] + (to[key] - from[key]) * u;
      c.yaw = from.yaw + angle(to.yaw - from.yaw) * u;
      if (this.clock > b.tick && !to.done) {
        const seconds = (this.clock - b.tick) / hz;
        const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
        c.x += seconds * (cs * c.u - sn * c.v);
        c.z += seconds * (sn * c.u + cs * c.v);
        c.s += seconds * c.u;
        c.yaw += seconds * c.r;
      }
    }
  }
}

// Keep authoritative physics separate from the visible chassis. Small
// corrections are paid down over several frames. A reset snaps immediately.
export class LocalCorrection {
  private x = 0;
  private z = 0;
  private yaw = 0;
  private s = 0;
  private d = 0;
  reconcile(before: Pose, after: Pose) {
    this.x += before.x - after.x;
    this.z += before.z - after.z;
    this.s += before.s - after.s;
    this.d += before.d - after.d;
    this.yaw += angle(before.yaw - after.yaw);
    if (Math.hypot(this.x, this.z) > 7 || Math.abs(this.yaw) > 0.75 || Math.abs(this.d) > 2.4)
      this.x = this.z = this.yaw = this.s = this.d = 0;
  }
  sample(out: Pose, car: Pose, dt: number) {
    const decay = Math.exp(-dt * 11);
    this.x *= decay;
    this.z *= decay;
    this.yaw *= decay;
    this.s *= decay;
    this.d *= decay;
    out.x = car.x + this.x;
    out.z = car.z + this.z;
    out.yaw = car.yaw + this.yaw;
    out.s = car.s + this.s;
    out.d = car.d + this.d;
    return out;
  }
}
