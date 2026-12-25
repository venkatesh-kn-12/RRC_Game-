import { Circuit, clamp, angle } from "./tracks";
import { grid } from "./physics";
import { features } from "./learn";
import { predict, type Model } from "./policy";
export const parts = {
  width: [100, 240, 5, 150, "Width · mm"],
  wheelbase: [100, 310, 5, 210, "Wheelbase · mm"],
  mass: [0.3, 3, 0.1, 1.1, "Mass · kg"],
  watts: [2, 60, 1, 12, "Motor power · W"],
  lock: [8, 40, 1, 28, "Steering lock · degrees"],
  servo: [60, 480, 10, 220, "Servo · degrees/s"],
  grip: [0.25, 1.2, 0.05, 0.75, "Tyre friction"],
  sag: [0, 0.5, 0.01, 0.12, "Voltage sag"],
  noise: [0, 0.12, 0.005, 0.025, "Sensor error · m"],
  dropout: [0, 0.5, 0.01, 0.05, "Dropout probability"],
  delay: [0, 240, 10, 60, "Actuation delay · ms"],
  cap: [0.3, 3, 0.1, 1.1, "Speed cap · m/s"],
  gain: [0.3, 1.7, 0.1, 1, "Steering gain"],
} as const;
export type RC = { -readonly [K in keyof typeof parts]: number };
export const profile = Object.fromEntries(
  Object.entries(parts).map(([k, v]) => [k, v[3]]),
) as RC;
export function testRC(
  t: Circuit,
  p: RC,
  scale: number,
  seed: number,
  mode: string,
  model?: Model,
  ideal = false,
) {
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const c = grid(t);
  let x = t.at(0).x * scale,
    z = t.at(0).z * scale,
    yaw = t.at(0).yaw;
  let s = 0,
    d = 0,
    v = 0,
    steer = 0,
    signal = 0,
    total = 0,
    peak = 0,
    slips = 0,
    elapsed = 0;
  const sensor =
    mode === "Camera"
      ? 1.45
      : mode === "ToF"
        ? 0.85
        : mode === "Encoder + IMU"
          ? 1.75
          : 0.65;
  const queue: number[] = [],
    path: number[][] = [];
  const dt = 1 / 60,
    L = p.wheelbase / 1000,
    half = Math.max(0.08, (t.data.width * scale) / 2 - p.width / 2000),
    lag = ideal ? 0 : Math.round(p.delay * 0.06);
  const friction = p.grip * (ideal ? 1 : 0.8 + 0.4 * rng()),
    cap = p.cap * (1 - (ideal ? 0 : p.sag));
  const seg = Math.max(0.1, (t.length * scale) / 12);
  for (let i = 0; i < 60 * 90 && s < t.length; i++) {
    const look = 0.22 + v * 0.34;
    const a = t.at(s + look / scale),
      q = (s * scale) / seg;
    const patch = !ideal && Math.floor(q) % 3 === 1;
    const mu = friction * (patch ? 0.58 : 0.99);
    const bump = patch && q % 1 < 0.08;
    if (ideal || rng() > p.dropout) {
      const error = ideal ? 0 : (rng() - 0.5) * 2 * p.noise * sensor;
      const avoid = patch && q % 1 > 0.35 && q % 1 < 0.62 ? half * 0.35 : 0;
      const heading = angle(Math.atan2(a.z * scale - z, a.x * scale - x) - yaw);
      signal =
        Math.atan((2 * L * Math.sin(heading + (error + avoid) / look)) / look) *
        p.gain;
    }
    let pedal = 1;
    if (model && i % 4 === 0) {
      Object.assign(c, {
        x: x / scale,
        z: z / scale,
        yaw,
        s,
        d: d / scale,
        u: (v / p.cap) * 55,
      });
      const out = predict(model, features(c, t, model.params));
      signal += clamp(out[0], -1, 1) * 0.05;
      pedal = 1 + clamp(out[1], -1, 1) * 0.12;
    }
    queue.push(
      clamp(signal, (-p.lock * Math.PI) / 180, (p.lock * Math.PI) / 180),
    );
    const target = queue.length > lag ? queue.shift()! : 0;
    steer += clamp(
      target - steer,
      (-p.servo * dt * Math.PI) / 180,
      (p.servo * dt * Math.PI) / 180,
    );
    const speed = Math.min(
      cap,
      Math.sqrt((mu * 5.7 * scale) / Math.max(0.001, Math.abs(a.k))) * pedal,
    );
    v += clamp(
      speed - v,
      -mu * 8 * dt,
      Math.min(mu * 5, p.watts / (p.mass * (v + 1))) * dt,
    );
    if (bump) v *= 0.993;
    const rate = (v * Math.tan(steer)) / L,
      limit = (mu * 9.81) / Math.max(0.2, v);
    if (Math.abs(rate) > limit) slips++;
    yaw += dt * clamp(rate, -limit, limit);
    x += Math.cos(yaw) * v * dt;
    z += Math.sin(yaw) * v * dt;
    const pr = t.project(x / scale, z / scale, s);
    s = pr.s;
    d = pr.d * scale;
    total += Math.abs(d);
    peak = Math.max(peak, Math.abs(d));
    elapsed = i + 1;
    if (i % 6 === 0) path.push([x / scale, z / scale]);
    if (Math.abs(d) > half) break;
  }
  return {
    distance: s * scale,
    progress: Math.max(0, Math.min(1, s / t.length)),
    peak,
    mean: total / elapsed,
    slips,
    path,
    elapsed: elapsed * dt,
    score: (s * scale) / (elapsed * dt + 2) - total / elapsed,
  };
}
export function chassis(p: RC) {
  return `// ApexLab educational rolling chassis, MIT. All dimensions in mm.
// Measure the actual hardware, tolerances and clearances before printing.
L = ${p.wheelbase}; W = ${p.width}; plate = 3; hole = 3.4;
$fn=40;
module deck(){
 difference(){
  translate([0,0,plate/2]) cube([L+18,W*.63,plate],center=true);
  for(s=[-1,1]) for(k=[-1,1]) translate([s*(L/2-7),k*W*.22,-1]) cylinder(h=plate+2,d=hole);
  for(s=[-1,1]) translate([0,s*W*.21,plate/2]) cube([L*.36,5,plate+2],center=true);
 }
}
module sensor_mount(){
 difference(){
  cube([34,18,4],center=true);
  for(s=[-1,1]) translate([s*12,0,-4]) cylinder(d=hole,h=8);
 }
}
deck(); translate([0,W*.35+14,2]) sensor_mount();`;
}
