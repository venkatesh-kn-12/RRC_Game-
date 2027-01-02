import { type Car, type Input, botSetup, grid, pilot, reset } from "./physics";
import { Circuit, tracks, clamp, layout, type Point } from "./tracks";
import {
  features,
  move,
  reward,
  standard,
  script,
  parse,
  type Params,
} from "./learn";
import { unpack, type Network } from "./graph";
export type Example = {
  x: number[];
  y: number[];
  raw?: number[];
  track?: number;
};
export const version = "apex-residual-1";
export type Model = {
  network?: Network;
  version: string;
  kind: "PPO" | "Imitation" | "Hybrid";
  name: string;
  params: Params;
  actor: number[][];
  critic: number[];
  updates: number;
  train: number[];
  held: number;
  scores: number[];
  note: string;
};
export function fresh(p = standard, index = 12, mixed = false): Model {
  const row = () => Array(p.rays + 11).fill(0) as number[];
  return {
    version,
    name: "Driver " + new Date().toISOString().slice(5, 16).replace("T", " "),
    kind: "PPO",
    params: { ...p },
    actor: [row(), row()],
    critic: row(),
    updates: 0,
    train: mixed ? [index, 0, 9, 12, 19, 23, -1] : [index],
    held: index === 16 ? 20 : 16,
    scores: [],
    note: "",
  };
}
export function checkModel(m: Model) {
  if (
    !m ||
    m.version !== version ||
    !["PPO", "Imitation", "Hybrid"].includes(m.kind) ||
    typeof m.name !== "string" ||
    m.name.length > 48 ||
    typeof m.note !== "string" ||
    m.note.length > 180 ||
    !Number.isInteger(m.updates) ||
    m.updates < 0 ||
    !Array.isArray(m.actor) ||
    m.actor.length !== 2 ||
    !Array.isArray(m.scores) ||
    m.scores.length > 500 ||
    !m.scores.every(Number.isFinite) ||
    !Array.isArray(m.train) ||
    !m.train.length ||
    m.train.length > 12 ||
    !m.train.every((i) => Number.isInteger(i) && i >= -1 && i < 38) ||
    !Number.isInteger(m.held) ||
    m.held < 0 ||
    m.held >= 38 ||
    m.train.includes(m.held)
  )
    throw Error("Incompatible driver metadata.");
  if (m.network) {
    unpack(m.network);
    if (
      m.network.meta.kind !==
      { Hybrid: "BC+PPO", PPO: "PPO", Imitation: "BC" }[m.kind]
    )
      throw Error("Mismatched policy label.");
  }
  const p = parse(script(m.params));
  for (const w of [...m.actor, m.critic])
    if (
      !Array.isArray(w) ||
      w.length !== 11 + p.rays ||
      !w.every((x) => Number.isFinite(x) && Math.abs(x) <= 100)
    )
      throw Error("Invalid policy weights.");
  m.params = p;
  return m;
}
const dot = (w: number[], x: number[]) =>
  w.reduce((s, v, i) => s + v * x[i], 0);
export const predict = (m: Model, x: number[]) => m.actor.map((w) => dot(w, x));
export function action(base: Input, y: number[]) {
  const pedal = clamp(base.gas - base.brake + clamp(y[1], -1, 1) * 0.24, -1, 1);
  return {
    steer: clamp(base.steer + clamp(y[0], -1, 1) * 0.16, -1, 1),
    gas: Math.max(0, pedal),
    brake: Math.max(0, -pedal),
  };
}
export function drive(m: Model, c: Car, t: Circuit, others: Car[] = []) {
  return action(pilot(c, t, others), predict(m, features(c, t, m.params)));
}
export function example(c: Car, t: Circuit, input: Input, p: Params): Example {
  const ref = pilot(c, t, []);
  return {
    x: features(c, t, p),
    y: [
      clamp((input.steer - ref.steer) / 0.16, -1, 1),
      clamp((input.gas - input.brake - ref.gas + ref.brake) / 0.24, -1, 1),
    ],
  };
}
export function cloneDriving(m: Model, examples: Example[]) {
  if (
    examples.length < 30 ||
    examples.length > 15000 ||
    examples.some(
      (e) =>
        e.x.length !== m.critic.length ||
        e.y.length !== 2 ||
        ![...e.x, ...e.y].every(Number.isFinite),
    )
  )
    throw Error("Record at least 30 clean samples with the same ray count.");
  for (let epoch = 0; epoch < 4; epoch++)
    for (const { x, y } of examples) {
      const input = x.map((f, i) =>
        i > 0 ? f + 0.01 * (Math.random() - 0.5) : f,
      );
      const pred = predict(m, input);
      m.actor.forEach((w, j) => {
        w.forEach((v, k) => {
          w[k] = clamp(v + 0.002 * (y[j] - pred[j]) * input[k], -1, 1);
        });
      });
    }
  m.kind = "Imitation";
  return m;
}
export function generated(seed: number) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8,
      r = 1 + 0.12 * Math.cos(3 * a + seed) + 0.07 * Math.sin(4 * a);
    return [360 * r * Math.cos(a), 260 * r * Math.sin(a)] as Point;
  });
  return new Circuit(layout("Practice", "Generated", points));
}
export function update(m: Model, random = Math.random) {
  const p = m.params,
    index =
      m.train[
        m.updates % Math.min(m.train.length, 1 + Math.floor(m.updates / 2))
      ];
  const t = index < 0 ? generated(random() * 6) : new Circuit(tracks[index]);
  const c = grid(t);
  c.s = random() * t.length;
  reset(c, t);
  c.u = 16;
  const sd = Math.max(0.03, p.explore),
    normal = () =>
      Math.sqrt(-2 * Math.log(Math.max(1e-9, random()))) *
      Math.cos(2 * Math.PI * random());
  const batch: {
    x: number[];
    y: number[];
    old: number;
    r: number;
    v: number;
    a: number;
    stop: boolean;
  }[] = [];
  let last = 0,
    points = 0,
    dist = 0;
  for (let i = 0; i < 256; i++) {
    const x = features(c, t, p).map((v, k) =>
      k ? v + normal() * p.noise * 0.1 : v,
    );
    const mean = predict(m, x),
      z = [normal(), normal()],
      y = mean.map((v, j) => v + sd * z[j]),
      u = action(pilot(c, t, []), y);
    const s = c.s;
    move(c, t, u);
    const r = reward(c, t, c.s - s, u, last, p),
      stop = !!(c.hit || c.lap || Math.abs(c.d) > t.data.width * 0.48);
    batch.push({
      x,
      y,
      old: -0.5 * dot(z, z),
      r,
      v: dot(m.critic, x),
      a: 0,
      stop,
    });
    points += r;
    dist += c.s - s;
    last = u.steer;
    if (stop) {
      Object.assign(c, grid(t));
      last = 0;
    }
  }
  let v = dot(m.critic, features(c, t, p)),
    a = 0;
  for (let i = batch.length - 1; i >= 0; i--) {
    const b = batch[i];
    a = b.r - b.v + (b.stop ? 0 : 0.99 * (v + 0.95 * a));
    v = b.v;
    b.a = a;
  }
  const avg = batch.reduce((s, b) => s + b.a, 0) / batch.length;
  const spread = Math.sqrt(
    batch.reduce((s, b) => s + (b.a - avg) ** 2, 0) / batch.length + 0.00001,
  );
  let clipped = 0;
  for (let epoch = 0; epoch < 4; epoch++) {
    const ga = m.actor.map((w) => w.map(() => 0)),
      gv = m.critic.map(() => 0);
    for (const b of batch) {
      const mu = predict(m, b.x),
        diff = mu.map((v, j) => b.y[j] - v),
        adv = (b.a - avg) / spread;
      const ratio = Math.exp(
        clamp((-0.5 * dot(diff, diff)) / (sd * sd) - b.old, -15, 15),
      );
      const skip = adv >= 0 ? ratio > 1.2 : ratio < 0.8;
      if (skip) clipped++;
      const err = clamp(b.a + b.v - dot(m.critic, b.x), -5, 5);
      for (let k = 0; k < b.x.length; k++) {
        if (!skip)
          for (let j = 0; j < 2; j++)
            ga[j][k] += (ratio * adv * diff[j] * b.x[k]) / (sd * sd);
        gv[k] += err * b.x[k];
      }
    }
    for (const [j, w] of [...m.actor, m.critic].entries()) {
      const g = j === 2 ? gv : ga[j],
        norm = Math.max(batch.length, Math.sqrt(dot(g, g)));
      for (let k = 0; k < w.length; k++)
        w[k] = clamp(w[k] + (p.rate * g[k]) / norm, -10, 10);
    }
  }
  m.updates++;
  if (m.kind === "Imitation") m.kind = "Hybrid";
  m.scores.push(points / 256);
  if (m.scores.length > 500) m.scores.shift();
  return { dist, score: points / 256, clipped: clipped / 1024, index };
}
export function evaluate(m: Model, index = m.held) {
  const t = new Circuit(tracks[index]),
    c = grid(t);
  const samples: number[] = [];
  let points = 0,
    last = 0;
  for (let i = 0; i < 3600 && !c.lap && !c.hadContact; i++) {
    const u = drive(m, c, t),
      s = c.s;
    move(c, t, u);
    points += reward(c, t, c.s - s, u, last, m.params);
    last = u.steer;
    if (i % 15 === 0) samples.push(Math.round(c.u * 3.6));
  }
  return {
    index,
    progress: clamp(c.s / t.length, 0, 1),
    reward: points,
    time: c.laps[0] || 0,
    samples,
  };
}
export function metadata(m: Model) {
  return {
    model: checkModel(m),
    license: "MIT",
    physics: "apexlab-0.1",
    car: botSetup,
    observation: [
      "constant",
      "speed / 90",
      "offset / half width",
      "heading error",
      "lateral speed / 30",
      "yaw rate / 3",
      "four curvatures × 40",
      "surface grip",
      m.params.rays + " rays / horizon",
    ],
    action: ["steering residual × 0.16", "signed pedal residual × 0.24"],
    base: "ApexLab pilot",
    normalisation: "embedded in sim/learn.ts",
    frequency: 15,
  };
}
// Fixed ONNX MatMul graph, opset 13. A model import can only supply checked
// numeric parameters. No uploaded executable graph is run.
export function onnx(m: Model) {
  checkModel(m);
  const int = (n: number): number[] =>
    n < 128 ? [n] : [128 + (n % 128), ...int(Math.floor(n / 128))];
  const bytes = (i: number, d: string | number[]) => {
    const v = typeof d === "string" ? [...new TextEncoder().encode(d)] : d;
    return [...int(i * 8 + 2), ...int(v.length), ...v];
  };
  const num = (i: number, v: number) => [...int(i * 8), ...int(v)];
  const n = m.critic.length;
  const io = (name: string, size: number) => [
    ...bytes(1, name),
    ...bytes(
      2,
      bytes(1, [
        ...num(1, 1),
        ...bytes(2, [...bytes(1, num(1, 1)), ...bytes(1, num(1, size))]),
      ]),
    ),
  ];
  const arr = new Float32Array(
    m.critic.flatMap((_, k) => m.actor.map((w) => w[k])),
  );
  const tensor = [
    ...num(1, n),
    ...num(1, 2),
    ...num(2, 1),
    ...bytes(8, "W"),
    ...bytes(9, [...new Uint8Array(arr.buffer)]),
  ];
  const op = [
    ...bytes(1, "obs"),
    ...bytes(1, "W"),
    ...bytes(2, "residual"),
    ...bytes(4, "MatMul"),
  ];
  const graph = [
    ...bytes(1, op),
    ...bytes(2, "ApexLab"),
    ...bytes(5, tensor),
    ...bytes(11, io("obs", n)),
    ...bytes(12, io("residual", 2)),
  ];
  return new Uint8Array([
    ...num(1, 8),
    ...bytes(2, "ApexLab"),
    ...bytes(7, graph),
    ...bytes(8, num(2, 13)),
  ]);
}
