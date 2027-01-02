import { angle, clamp, Circuit, tracks } from "./tracks";
import { grid, pilot, step, botSetup, type Car, type Input } from "./physics";
import { sensors, standard } from "./learn";
import { generated } from "./policy";
import { order as columns } from "./graph";
export const spec = "apex-observation-2",
  physics = "apexlab-0.1",
  held = [9, 0, 23];
export function order(n: number) {
  if (!Number.isInteger(n) || n < 3 || n > 15 || !(n % 2))
    throw Error("Choose 3 to 15 odd rays.");
  return columns(n);
}
export function observe(c: Car, t: Circuit, prev = [0, 0], n = 7) {
  const p = t.at(c.s + clamp(6 + c.u * 0.4, 8, 32)),
    wet = t.data.surface === "wet";
  return [
    c.u / 90,
    angle(t.at(c.s).yaw - c.yaw) / 0.6,
    (2 * c.d) / t.data.width,
    c.r / 3,
    c.v / 15,
    (wet ? 0.65 : 1) - Math.abs(c.v) * 0.06,
    ...prev,
    angle(Math.atan2(p.z - c.z, p.x - c.x) - c.yaw) / 0.6,
    wet ? 1 : 0,
    ...[0, 10, 25, 50, 100, 160].map((x) => t.at(c.s + x).k * 25),
    ...sensors(c, t, n).map((r) => r.d / 100),
  ].map((x) => Math.fround(clamp(x, -1, 1)));
}
export function assistedAction(y: number[], u: Input, ratio: number) {
  const w = clamp(ratio, 0, 1);
  return [
    clamp(y[0], -1, 1) * (1 - w) + u.steer * w,
    clamp(y[1], -1, 1) * (1 - w) + (u.gas - u.brake) * w,
  ];
}
export function controls(y: number[]): Input {
  return {
    steer: clamp(y[0], -1, 1),
    gas: clamp(y[1], 0, 1),
    brake: clamp(-y[1], 0, 1),
  };
}
export function rewardTerms(
  ds: number,
  speed: number,
  edge: number,
  contact: boolean,
  delta: number,
  lap: number,
  beat = 0,
  p = standard,
) {
  return {
    progress: p.progress * ds * 0.25,
    speed: (p.speed * speed) / 65,
    offTrack: -p.edge * (Math.max(0, edge - 0.6) + (edge > 1 ? 1 : 0)),
    contact: contact ? -p.crash : 0,
    smoothness: -p.smooth * delta,
    finish: lap ? 25 : 0,
    personalBest: lap && lap < beat ? 25 : 0,
  };
}
export function road(index: number, wet = false, seed = 0) {
  const t = index === -1 ? generated(seed) : new Circuit({ ...tracks[index] });
  t.data.surface = wet ? "wet" : "tarmac";
  return t;
}
export class Episode {
  c: Car;
  previous = [0, 0];
  steps = 0;
  off = 0;
  outside = false;
  constructor(
    public t: Circuit,
    public rays = 7,
    public compound = "Medium",
    public limit = 3600,
    public beat = 0,
    public params = standard,
  ) {
    this.c = grid(t);
    order(rays);
  }
  obs() {
    return observe(this.c, this.t, this.previous, this.rays);
  }
  next(a: number[]) {
    if (
      a.length !== 2 ||
      !a.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)
    )
      throw Error("Invalid action");
    const { c, t } = this,
      s = c.s,
      u = controls(a),
      cfg = { ...botSetup, compound: this.compound, hz: 120 };
    for (let j = 0; j < 8 && !c.lap && !c.hadContact; j++) step(c, u, t, cfg);
    const edge = (Math.abs(c.d) * 2) / t.data.width,
      contact = c.hadContact;
    if (edge > 1 && !this.outside) this.off++;
    this.outside = edge > 1;
    const parts = rewardTerms(
      c.s - s,
      c.u,
      edge,
      contact,
      Math.abs(a[0] - this.previous[0]) + Math.abs(a[1] - this.previous[1]),
      c.laps[0],
      this.beat,
      this.params,
    );
    this.previous = a;
    this.steps++;
    const done = !!(c.lap || contact);
    return {
      obs: this.obs(),
      score: Object.values(parts).reduce((a, b) => a + b, 0),
      parts,
      done,
      limit: !done && this.steps >= this.limit,
      distance: c.s,
      time: c.laps[0] || 0,
      off: this.off,
      contact: +contact,
    };
  }
}
// A speed-capped teacher is used only when collecting examples.
export function teacher(c: Car, t: Circuit) {
  const u = pilot(c, t, []);
  return [u.steer, clamp(Math.min(u.gas - u.brake, (34 - c.u) * 0.32), -1, 1)];
}
