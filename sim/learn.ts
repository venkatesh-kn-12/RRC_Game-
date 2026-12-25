import { type Car, type Input, step, botSetup, pilot } from "./physics";
import { Circuit, clamp, angle } from "./tracks";
export const standard = {
  progress: 1,
  speed: 0.3,
  edge: 2,
  crash: 6,
  smooth: 0.2,
  rays: 7,
  noise: 0,
  explore: 0.03,
  rate: 0.003,
  horizon: 100,
};
export type Params = typeof standard;
export const terms = Object.keys(standard) as (keyof Params)[];
export const limits: Record<
  keyof Params,
  [number, number, number, string, string]
> = {
  progress: [
    0,
    3,
    0.1,
    "Forward progress",
    "0.5–2 rewards distance covered. Zero can make stopping attractive.",
  ],
  speed: [
    0,
    4,
    0.1,
    "Speed bonus",
    "0–1 encourages pace. Too much can encourage a late brake.",
  ],
  edge: [
    0,
    6,
    0.1,
    "Track limits",
    "1–3 rewards staying inside. Excess caution can slow every turn.",
  ],
  crash: [
    0,
    12,
    0.5,
    "Impact cost",
    "3–8 discourages collisions. It gives little guidance before the first hit.",
  ],
  smooth: [
    0,
    3,
    0.1,
    "Steering cost",
    "0–0.5 discourages jerks. Excess smoothing can miss a tight corner.",
  ],
  rays: [
    3,
    15,
    2,
    "Sensor rays",
    "5–11 beams cover most bends. Sparse sensing misses short openings.",
  ],
  noise: [
    0,
    0.6,
    0.01,
    "Sensor error",
    "0–0.1 tests small disturbances. High error can confuse steering.",
  ],
  explore: [
    0,
    0.6,
    0.01,
    "Exploration",
    "0.02–0.15 tries nearby actions. Too much can cause a spin.",
  ],
  rate: [
    0.001,
    0.05,
    0.001,
    "Learning rate",
    "0.001–0.01 makes small updates. Large updates can overshoot.",
  ],
  horizon: [
    10,
    180,
    5,
    "Look ahead · m",
    "60–120 metres gives time to react. Too short delays braking.",
  ],
};
export function script(p: Params) {
  return terms.map((k) => k + " = " + p[k]).join("\n");
}
export function parse(text: string) {
  if (text.length > 600) throw Error("Limit the program to 600 characters.");
  const result = { ...standard },
    seen = new Set<string>();
  for (const [i, line] of text.split("\n").entries()) {
    if (!line.trim()) continue;
    const m = /^\s*([a-z]+)\s*=\s*(\d*\.?\d+)\s*$/.exec(line),
      k = m?.[1] as keyof Params;
    if (!m || !terms.includes(k) || seen.has(k))
      throw Error("Line " + (i + 1) + " needs a unique parameter = number.");
    const v = +m[2],
      [lo, hi] = limits[k];
    if (
      !Number.isFinite(v) ||
      v < lo ||
      v > hi ||
      (k === "rays" && (!Number.isInteger(v) || !(v % 2)))
    )
      throw Error(
        k +
          " must be " +
          (k === "rays" ? "an odd integer " : "") +
          "between " +
          lo +
          " and " +
          hi +
          ".",
      );
    result[k] = v;
    seen.add(k);
  }
  if (seen.size !== terms.length) throw Error("Include each parameter once.");
  return result;
}
export function sensors(c: Car, t: Circuit, n = 7, max = 100) {
  return Array.from({ length: n }, (_, i) => {
    const a = c.yaw + (i / (n - 1) - 0.5) * 2.45,
      dx = Math.cos(a),
      dz = Math.sin(a);
    let s = c.s,
      r = 0;
    while (r < max) {
      r = Math.min(max, r + 2);
      const q = t.project(c.x + dx * r, c.z + dz * r, s);
      s = q.s;
      if (Math.abs(q.d) > t.data.width / 2) break;
    }
    return { x: c.x + dx * r, z: c.z + dz * r, d: r };
  });
}
export function reward(
  c: Car,
  t: Circuit,
  ds: number,
  u: Input,
  last: number,
  p: Params,
) {
  const e = (Math.abs(c.d) * 2) / t.data.width;
  return (
    p.progress * ds * 0.25 +
    (p.speed * c.u) / 65 -
    p.edge * (Math.max(0, e - 0.6) + (e > 1 ? 1 : 0)) -
    p.crash * c.hit -
    p.smooth * Math.abs(u.steer - last)
  );
}
export function demoAction(c: Car, t: Circuit, p: Params) {
  const beams = sensors(c, t, p.rays, p.horizon);
  const center = beams[(p.rays - 1) / 2].d;
  const u = pilot(
    c,
    t,
    [],
    clamp(
      0.83 + 0.14 * p.speed + 0.04 * p.progress - 0.016 * p.edge,
      0.65,
      1.15,
    ),
  );
  const noise = () => 2 * Math.random() - 1;
  const visible = clamp((center + 12) * 0.022, 0.55, 1);
  const reading = clamp((beams.at(-2)!.d - beams[1].d) / p.horizon, -1, 1);
  u.steer = clamp(
    u.steer + reading * 0.06 + noise() * p.noise + noise() * p.explore,
    -1,
    1,
  );
  u.gas *= visible;
  if (c.u > Math.sqrt(58 * center) + p.speed * 3)
    u.brake = Math.max(u.brake, 0.38);
  return { beams, u };
}
export function features(c: Car, t: Circuit, p = standard) {
  const a = t.at(c.s);
  const rays = sensors(c, t, p.rays, p.horizon);
  return [
    1,
    clamp(c.u / 90, -1, 1),
    clamp((2 * c.d) / t.data.width, -2, 2),
    angle(a.yaw - c.yaw),
    c.v / 30,
    c.r / 3,
    ...[0, 0.25, 0.5, 1].map((f) =>
      clamp(t.at(c.s + p.horizon * f).k * 40, -2, 2),
    ),
    t.data.surface === "wet" ? 0.54 : 1,
    ...rays.map((r) => r.d / p.horizon),
  ];
}
export function move(c: Car, t: Circuit, u: Input, hz = 120) {
  const cfg = { ...botSetup, hz };
  for (let i = 0; i < hz / 15; i++) step(c, u, t, cfg);
}
