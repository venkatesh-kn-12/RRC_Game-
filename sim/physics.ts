import { sin, cos, atan, atan2, hypot } from "./math";
import base from "./car.json";
import { angle, Circuit, clamp, barrierOffset } from "./tracks";
import { raceTarget } from "./botPace";
import { botPace } from "../shared/bots";
export const defaults = base;
export type Setup = typeof base;
// Override legacy saved settings in both local races and multiplayer.
export const playerAids = { assist: "Assisted", tc: true, abs: true } as const;
export type Input = {
  steer: number;
  gas: number;
  brake: number;
  reverse?: boolean;
};
export const neutral = (): Input => ({ steer: 0, gas: 0, brake: 0 });
const reverseSpeed = 8; // m/s
const reverseRatio = 12.4;
const corner = () => ({
  load: 0,
  travel: 0,
  slip: 0,
  ratio: 0,
  fx: 0,
  fy: 0,
  usage: 0,
  temp: 78,
  disc: 90,
  wear: 0,
  omega: 0,
  surface: "tarmac",
  spin: 0,
});
export function grid(t: Circuit, id = 0, cfg = base, laps = 1) {
  const s = -7 * id - 4,
    d = id % 2 ? -2 : 2,
    p = t.at(s, d);
  return {
    id,
    s,
    d,
    x: p.x,
    z: p.z,
    yaw: p.yaw,
    y: cfg.height,
    roll: 0,
    pitch: 0,
    u: 0,
    v: 0,
    vy: 0,
    r: 0,
    pr: 0,
    rr: 0,
    ax: 0,
    az: 0,
    steer: 0,
    feedback: 0,
    gear: 1,
    reverseHold: 0,
    rpm: 4200,
    shift: 0,
    fuel: Math.max(cfg.fuel, Math.ceil(t.length * laps * 0.00085 + 2)),
    down: 0,
    drag: 0,
    damage: 0, // Kept at zero for older clients and recorded telemetry.
    hadContact: false,
    hit: 0,
    gas: 0,
    brake: 0,
    wheels: Array.from({ length: 4 }, corner),
    tick: 0,
    lap: 0,
    cp: 0,
    lastSplit: 0,
    lapStart: 0,
    laps: [] as number[],
    splits: [] as number[],
    done: false,
  };
}
export type Car = ReturnType<typeof grid>;
export interface Contacts {
  wall(
    c: Car,
    t: Circuit,
    at: ReturnType<Circuit["project"]>,
  ): boolean | undefined;
  pair(a: Car, b: Car): void;
  kerb(c: Car, t: Circuit, x: number, z: number): number | undefined;
  debris(
    t: Circuit,
    s: number,
    x: number,
    y: number,
    z: number,
  ): { x: number; y: number; z: number } | undefined;
}
const rnd = (v: number) => Math.round(v * 1e9) / 1e9;
export function reset(c: Car, t: Circuit, cfg = base) {
  const s = Math.min(c.s, (c.lap + 1) * t.length - 6),
    p = t.at(s);
  if (c.gear < 0) c.gas = c.brake = 0;
  Object.assign(c, {
    ...p,
    s,
    d: 0,
    y: cfg.height,
    roll: 0,
    pitch: 0,
    u: 0,
    v: 0,
    vy: 0,
    r: 0,
    pr: 0,
    rr: 0,
    steer: 0,
    gear: 1,
    reverseHold: 0,
    shift: 0,
    damage: 0,
    hadContact: false,
  });
  for (const w of c.wheels) w.omega = 0;
}
export function vertical(
  y: number,
  vy: number,
  force: number,
  m: number,
  h: number,
) {
  const a = force / m - 9.81;
  return [y + h * (vy + 0.5 * h * a), vy + h * a];
}
const compounds: Record<string, [number, number]> = {
  Soft: [1.07, 1.6],
  Medium: [1, 1],
  Hard: [0.94, 0.68],
};
export function step(
  c: Car,
  input: Input,
  t: Circuit,
  cfg = base,
  draft = 0,
  contacts?: Contacts,
) {
  if (c.done) return;
  const h = 1 / cfg.hz,
    m = cfg.mass + c.fuel,
    u = c.u,
    v = c.v,
    abs = Math.abs(u),
    // Players get one handling model. The AI drivers keep the tuning that
    // their pilot() was built for (botSetup).
    bot = cfg.assist === "Realistic",
    steering = bot ? 0.1 : 0;
  const err = angle(t.at(c.s + abs * 0.21).yaw - c.yaw),
    offset = -atan2(c.d, 12 + abs * 0.45);
  const lock = clamp(6.8 / cfg.rack / (1 + 0.00094 * u * u), 0.052, 0.54);
  // Reduce automatic centering while the driver is deliberately steering.
  const assistScale = steering * (1 - 0.75 * Math.abs(input.steer));
  const want = clamp(
    input.steer * lock + assistScale * (err + offset) * 0.45,
    -0.54,
    0.54,
  );
  const rate =
    (bot ? 1 : 1.2) *
    clamp(lock * 6, 0.45, 1.78) *
    (Math.abs(want) < Math.abs(c.steer) ? 1.42 : 1);
  c.steer += clamp(want - c.steer, -h * rate, h * rate);
  const bank = t.bank(c.s),
    grade = (t.elevation(c.s + 2) - t.elevation(c.s - 2)) / 4;
  const verticalCurve =
    (t.elevation(c.s + 4) + t.elevation(c.s - 4) - 2 * t.elevation(c.s)) / 16;
  const slopeGravity = (9.81 * grade) / Math.sqrt(1 + grade * grade);
  const normalGravity =
    (9.81 * cos(bank)) / Math.sqrt(1 + grade * grade) +
    clamp(u * u * verticalCurve, -6, 6) +
    clamp(u * c.r * sin(bank), -5, 10);
  const wet = t.data.surface === "wet";
  const [grip, wear] = compounds[cfg.compound];
  // Only an explicit driver request can select R. A brake command alone
  // (including an online disconnect) must always bring the car to rest.
  const backing =
    !bot && input.reverse === true && input.brake > 0 && input.gas === 0;
  c.reverseHold = backing && c.gear > 0 && abs < 0.08 ? c.reverseHold + h : 0;
  if (c.gear > 0 && c.reverseHold >= 0.3) {
    c.gear = -1;
    c.gas = c.brake = 0;
    c.shift = cfg.shift;
  } else if (c.gear < 0 && !backing && u >= -0.08) {
    c.gear = 1;
    c.gas = c.brake = 0;
    c.shift = cfg.shift;
  }
  const reverse = c.gear < 0;
  const direction = reverse ? -1 : 1;
  // Lift first for assisted braking. Manual braking always takes priority.
  const assisted = cfg.brakeHelp && !bot;
  const help = assisted && u > 25 ? pilot(c, t, [], 1.08).brake : 0;
  const wantBrake = reverse
    ? Number(!backing)
    : Math.max(clamp(input.brake, 0, 1), c.gas > 0 ? 0 : help);
  const brake = c.brake + clamp(wantBrake - c.brake, -h * 13, h * 16);
  // Feather the throttle near the reverse speed limit. Releasing the
  // pedal or pressing Gas brakes to a stop before first gear engages.
  const wantGas = reverse
    ? 0.32 * clamp(reverseSpeed + u, 0, 1)
    : help > 0
      ? 0
      : clamp(input.gas, 0, 1);
  const gas =
    (assisted || reverse) && brake > 0
      ? 0
      : c.gas + clamp(wantGas - c.gas, -h * 12, h * 6.5);
  const ratio = reverse ? -reverseRatio : cfg.gears[c.gear - 1];
  const rpm = abs * Math.abs(ratio) * 27.28;
  c.shift = Math.max(0, c.shift - h);
  if (!reverse && !c.shift) {
    const next = clamp(c.gear + (rpm > 12100 ? 1 : rpm < 8600 ? -1 : 0), 1, 8);
    if (next !== c.gear) {
      c.gear = next;
      c.shift = cfg.shift;
    }
  }
  c.rpm = Math.round(Math.max(3200 + gas * 2200, Math.min(cfg.limiter, rpm)));
  const idx = clamp((c.rpm / cfg.limiter) * 5, 0, 4.999),
    i0 = Math.floor(idx);
  const tq =
    cfg.torque[i0] + (cfg.torque[i0 + 1] - cfg.torque[i0]) * (idx - i0);
  const drive =
    c.shift || rpm > cfg.limiter || c.fuel <= 0
      ? 0
      : (tq * gas * ratio * 0.92) / 0.35;
  c.fuel = Math.max(0, c.fuel - h * (0.001 + gas * 0.034));
  c.down =
    cfg.downforce *
    (0.76 + cfg.wing * 0.02) *
    u *
    u *
    (1 - 0.24 * draft) *
    clamp(1 + (cfg.height - c.y) * 2, 0.68, 1.12);
  c.drag = (cfg.drag + 0.01 * cfg.wing) * u * abs * (1 - 0.33 * draft);
  let fx = -c.drag,
    fy = 0,
    mz = 0,
    rollTorque = 0,
    pitchTorque = 0,
    lift = 0;
  const diff =
    cfg.differential === "Open"
      ? 0
      : clamp(
          (c.wheels[2].omega - c.wheels[3].omega) * 8,
          -cfg.preload,
          cfg.preload,
        );
  for (let i = 0; i < 4; i++) {
    const w = c.wheels[i],
      front = i < 2,
      side = i % 2 ? 1 : -1;
    const x = (front ? 1 - cfg.front : -cfg.front) * cfg.wheelbase,
      z = (side * cfg.track) / 2;
    const gap = Math.abs(c.d + z) - t.data.width / 2;
    const bump = contacts?.kerb(c, t, x, z);
    const kerb = contacts ? bump !== undefined : gap > 0 && gap < t.data.kerb;
    w.surface = kerb
      ? "kerb"
      : gap <= 0
        ? t.data.surface
        : gap < 3
          ? "grass"
          : "gravel";
    const ground = kerb
      ? (bump ?? 0.014 + 0.009 * sin((c.s + x) * 4))
      : gap > 0
        ? 0.007 * sin((c.s + x) * 6)
        : 0.0007 * sin((c.s + x) * 1.4);
    const travel = cfg.height - c.y + ground - z * c.roll - x * c.pitch;
    const rate = -c.vy - z * c.rr - x * c.pr;
    w.travel = travel;
    const spring =
      cfg.spring * travel +
      rate * (rate > 0 ? cfg.bump : cfg.rebound) -
      cfg.antiRoll * 2 * c.roll * z;
    w.load = Math.max(
      0,
      m * 9.81 * (front ? cfg.front : 1 - cfg.front) * 0.5 +
        spring +
        Math.max(0, travel - cfg.height + 0.016) * 310000,
    );
    lift += w.load;
    pitchTorque += x * w.load;
    rollTorque += z * w.load;
    const steer = front ? c.steer : 0,
      cs = cos(steer),
      sn = sin(steer);
    const vx = (u - c.r * z) * cs + (v + c.r * x) * sn,
      vy = (v + c.r * x) * cs - (u - c.r * z) * sn;
    w.slip = atan2(vy, Math.max(4, Math.abs(vx)));
    const mu =
      (kerb ? 1.13 : gap <= 0 ? (wet ? 0.94 : 1.74) : gap < 3 ? 0.58 : 0.43) *
      grip *
      (1 - 0.32 * w.wear) *
      clamp(1 - ((w.temp - 92) / 107) ** 2, 0.52, 1) *
      (1 - Math.abs(cfg.camber - 2.3 + c.roll * side * 54) * 0.014);
    const peak = w.load * mu * clamp(1.06 - 0.000031 * w.load, 0.68, 1.1);
    const fade = clamp(1 - (w.disc - 790) / 640, 0.4, 1);
    const braking =
      brake *
      cfg.brakes *
      0.5 *
      (front ? cfg.brakeBias : 1 - cfg.brakeBias) *
      fade;
    const thrust = front ? 0 : drive * 0.5 + side * diff;
    const engineBrake =
      front || c.shift
        ? 0
        : (1 - gas) * clamp(abs / 8, 0, 1) * (85 + c.rpm * 0.018);
    const long =
      thrust -
      direction *
        Math.min(
          braking + engineBrake,
          Math.max(0, direction * ((m * vx) / (4 * h) + thrust)),
        ) -
      (gap > 0 ? (gap > 3 ? 250 : 95) : 26) * clamp(vx, -1, 1);
    // Quasi-static contact patch with compliant wheelspin beyond the peak.
    const over = long / Math.max(10, peak),
      controlled = direction * long > 0 ? cfg.tc : cfg.abs;
    w.ratio =
      clamp(over * 0.1, -0.1, 0.1) +
      (controlled
        ? 0
        : clamp(Math.abs(over) - 1, 0, 1) * Math.sign(over) * 0.8);
    w.omega = (vx + w.ratio * Math.max(1, Math.abs(vx))) / 0.35;
    w.spin = (w.spin + h * w.omega) % 6.283185307;
    const desired =
      -peak * sin(1.45 * atan(13 * w.slip)) * (1 - 0.76 * Math.abs(w.ratio));
    const lateral =
      w.fy + (desired - w.fy) * clamp((h * (Math.abs(vx) + 6)) / 0.14, 0, 1);
    const longitudinal =
      clamp(long, -peak, peak) *
      (1 - 0.31 * Math.max(0, Math.abs(w.ratio) - 0.1));
    const norm = hypot(longitudinal, lateral);
    const scale = Math.min(1, peak / (norm || 1));
    w.fx = longitudinal * scale;
    w.fy = lateral * scale;
    w.usage = (norm * scale) / Math.max(1, peak);
    const X = w.fx * cs - w.fy * sn,
      Y = w.fx * sn + w.fy * cs;
    fx += X;
    fy += Y;
    mz += x * Y - z * X;
    const friction = w.usage * (Math.abs(w.ratio) + Math.abs(w.slip)) * abs;
    w.temp += h * (friction * 0.46 - (w.temp - 26) * 0.011);
    w.wear = clamp(
      w.wear + h * wear * (friction * 0.000082 + abs * 0.000001),
      0,
      1,
    );
    w.disc +=
      h *
      (Math.min(braking, peak) * abs * 0.00095 -
        (w.disc - 26) * (0.035 + abs * 0.0015));
  }
  if (c.y <= 0.008) {
    lift += Math.max(0, (0.008 - c.y) * 800000 - c.vy * 20000);
    fx -= clamp(u, -1, 1) * 850;
  }
  c.ax = fx / m - slopeGravity;
  c.az = fy / m + 9.81 * sin(bank);
  const [ix, iy, iz] = cfg.inertia;
  c.rr += (h * (rollTorque + fy * cfg.cg + (iy - iz) * c.r * c.pr)) / ix;
  c.pr +=
    (h *
      (pitchTorque +
        fx * cfg.cg -
        c.down * (cfg.balance - cfg.front) * cfg.wheelbase +
        (iz - ix) * c.r * c.rr)) /
    iy;
  c.r += h * ((mz + (ix - iy) * c.rr * c.pr) / iz - c.r * (bot ? 0.25 : 1));
  c.roll += h * c.rr;
  c.pitch += h * c.pr;
  [c.y, c.vy] = vertical(
    c.y,
    c.vy,
    lift - c.down + m * (9.81 - normalGravity),
    m,
    h,
  );
  c.u = Math.max(reverse ? -reverseSpeed : -2, u + h * (c.ax + v * c.r));
  c.v = v + h * (c.az - u * c.r);
  if (direction * c.u < 0.08 && brake > 0.2 && Math.abs(c.v) < 0.2) c.u = 0;
  // Stability: turn only as hard as the tyres can hold, and stop slides.
  if (!bot) {
    const hold =
      c.wheels.reduce(
        (sum, w) =>
          sum +
          (w.surface === "gravel"
            ? 0.55
            : w.surface === "grass"
              ? 0.65
              : w.surface === "kerb"
                ? 0.9
                : wet
                  ? 0.7
                  : 1),
        0,
      ) / 4;
    const speed = Math.max(1, Math.abs(c.u));
    const maxYaw = Math.min(
      speed / 14,
      ((15 + 0.004 * speed * speed) * hold) / speed,
    );
    const target = clamp(c.steer / lock, -1, 1) * maxYaw * Math.sign(c.u);
    c.r += (target - c.r) * Math.min(1, h * 13);
    c.v -= c.v * Math.min(1, h * 5 * hold);
    // Never let the car swing round to face backwards.
    const heading = angle(c.yaw - t.at(c.s).yaw);
    if (Math.abs(heading) > 1 && heading * c.r > 0) c.r = 0;
  }
  c.yaw = rnd(angle(c.yaw + c.r * h));
  const cs = cos(c.yaw),
    sn = sin(c.yaw);
  c.x = rnd(c.x + (c.u * cs - c.v * sn) * h);
  c.z = rnd(c.z + (c.u * sn + c.v * cs) * h);
  c.hit = Math.max(0, c.hit - h);
  c.feedback = clamp(-(c.wheels[0].fy + c.wheels[1].fy) / 11000, -1, 1);
  let p = t.project(c.x, c.z, c.s);
  const side = Math.sign(p.d),
    limit = t.data.width / 2 + barrierOffset(t.data) - 1;
  if (contacts) {
    if (contacts.wall(c, t, p)) p = t.project(c.x, c.z, p.s);
  } else if (Math.abs(p.d) > limit) {
    const a = c.yaw - p.yaw,
      impact = (c.u * sin(a) + c.v * cos(a)) * side;
    if (impact > 0) {
      c.u -= 1.27 * impact * sin(a) * side;
      c.v -= 1.27 * impact * cos(a) * side;
      c.r *= 0.36;
      if (impact > 2) markContact(c);
    }
    c.x += (p.d - limit * side) * sin(p.yaw);
    c.z -= (p.d - limit * side) * cos(p.yaw);
  }
  c.tick++;
  c.gas = gas;
  c.brake = brake;
  const gate = t.data.checkpoints[c.cp] ?? 1;
  if (p.s >= (c.lap + gate) * t.length) {
    const time = (c.tick - c.lapStart) / cfg.hz;
    c.splits.push(time - c.lastSplit);
    c.lastSplit = time;
    if (++c.cp > t.data.checkpoints.length) {
      c.laps.push(time);
      c.cp = 0;
      c.lap++;
      c.lastSplit = 0;
      c.lapStart = c.tick;
    }
  }
  c.s = p.s;
  c.d = p.d;
}
// Contact affects the immediate impulse, feedback and clean-run eligibility.
// It never feeds back into the rack, aerodynamic load or car geometry.
export function markContact(c: Car) {
  c.hit = 1;
  c.hadContact = true;
}
export function collide(a: Car, b: Car) {
  if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) return;
  let penetration = Infinity,
    nx = 0,
    nz = 0;
  for (const theta of [a.yaw, b.yaw]) {
    for (const turn of [0, Math.PI / 2]) {
      const axis = theta + turn,
        cs = cos(axis),
        sn = sin(axis);
      const span = (yaw: number) =>
        2.53 * Math.abs(cos(yaw - axis)) + 0.96 * Math.abs(sin(yaw - axis));
      const dist = (a.x - b.x) * cs + (a.z - b.z) * sn,
        depth = span(a.yaw) + span(b.yaw) - Math.abs(dist);
      if (depth <= 0) return;
      if (depth < penetration) {
        penetration = depth;
        nx = cs * (Math.sign(dist) || 1);
        nz = sn * (Math.sign(dist) || 1);
      }
    }
  }
  const normal = (c: Car) => [
    nx * cos(c.yaw) + nz * sin(c.yaw),
    nz * cos(c.yaw) - nx * sin(c.yaw),
  ];
  const [ax, az] = normal(a),
    [bx, bz] = normal(b);
  const hit = Math.max(0, (b.u * bx + b.v * bz - a.u * ax - a.v * az) * 0.6);
  for (const c of [a, b]) {
    const sign = c === a ? 1 : -1,
      [x, z] = normal(c);
    c.x += sign * nx * penetration * 0.501;
    c.z += sign * nz * penetration * 0.501;
    c.u += sign * hit * x;
    c.v += sign * hit * z;
    if (hit > 1) markContact(c);
  }
}
export function pilot(c: Car, t: Circuit, others: Car[], skill = 1): Input {
  const v = Math.max(c.u, 0),
    wet = t.data.surface === "wet",
    s = c.s;
  const banking = t.data.type === "Oval" ? 3 : 0;
  const planned = skill >= botPace.Normal;
  const hard = skill >= botPace.Hard;
  let speed = planned ? raceTarget(t, s, v, skill) : 88 * skill,
    lane = planned ? 0 : sin(c.id * 7) * 0.9;
  if (!planned) for (let i = 0; i <= 208; i += 8) {
    const v0 = (s + i) / t.spacing,
      j = Math.floor(v0),
      a = t.get(j).k;
    const k = a + (t.get(j + 1).k - a) * (v0 - j);
    speed = Math.min(
      speed,
      Math.sqrt(
        ((wet ? 6 : 11) + banking) / Math.max(0.0001, Math.abs(k)) +
          Math.max(0, i - v * 0.485) * (wet ? 9 : 16),
      ) * skill,
    );
  }
  const l = clamp(6 + v * 0.4, 8, 32),
    cruising = speed >= v - 0.5;
  let traffic = 0,
    rivals = 0,
    obstacle: Car | undefined,
    separation = 0;
  for (const b of others) {
    if (b === c || b.done) continue;
    // Physical distance includes lapped cars on either side of the line.
    const delta = b.s - s;
    const gap = delta - t.length * Math.round(delta / t.length);
    if (gap < -55 || gap > 55) continue;
    traffic = Math.max(traffic, clamp((55 - Math.abs(gap)) / 35, 0, 1));
    rivals++;
    obstacle = b;
    separation = gap;
    if (gap <= 0 || Math.abs(b.d - c.d) > 2.65) continue;
    // Leave a speed-dependent gap and anticipate the leader's braking.
    const cushion = hard ? 6.5 + 0.045 * v : 7.2 + 0.055 * v;
    const follow = b.u + (gap - cushion) * 1.2 + Math.min(0, b.ax) * 0.24;
    speed = Math.min(speed, Math.max(1, follow));
  }
  if (!planned) lane += (1 - skill) * sin(c.id + c.tick * 0.004) * 5;
  // Hold the grid side in a pack. Switch sides only with a clear straight.
  let side = c.id % 2 ? -1 : 1;
  let width = Math.min(2.45, t.data.width / 2 - 2.1);
  if (rivals === 1 && obstacle) {
    const committed = side * c.d < -0.75;
    const canPass =
      separation > 7 &&
      cruising &&
      v > obstacle.u + (hard ? 0.65 : 1.5) &&
      Math.abs(t.at(s + l).k) < 0.002;
    if (side * obstacle.d > 0.8 && (committed || canPass)) side = -side;
    const clearance = Math.max(3.2 - Math.abs(obstacle.d), 2.45);
    width = Math.min(clearance, t.data.width / 2 - 1.8);
  }
  // Ease back toward the racing line after clearing the other car.
  lane += (side * width - lane) * traffic;
  if (traffic > 0 && Math.abs(c.d) < 3.3) {
    const reach = clamp(150 / Math.max(1, v) - 1.2, 1.4, 4.9);
    lane = clamp(lane, c.d - reach, c.d + reach);
  }
  const p = t.at(s + l, lane);
  const a = angle(atan2(p.z - c.z, p.x - c.x) - c.yaw);
  const lock = clamp(6.8 / 13 / (1 + 0.00094 * v * v), 0.052, 0.54);
  // At speed the old lateral-velocity correction can deepen a slide.
  // Track the yaw rate of the pursuit arc and countersteer excess rotation.
  const curve = 2 * sin(a) / l;
  const wheelAngle = planned
    ? atan(3.52 * curve) + a * 0.17 + c.v * 0.004 + 0.13 * clamp(v * curve - c.r, -0.8, 0.8)
    : atan((7.04 * sin(a)) / l) + a * 0.17 - c.v * 0.009;
  return {
    steer: clamp(wheelAngle / lock, -1, 1),
    gas: clamp(
      (speed - v) * 0.6,
      0,
      clamp(
        1.15 - Math.abs(c.az) * (planned ? (wet ? 0.095 : 0.051) : (wet ? 0.105 : 0.066)) - Math.abs(c.v) * 0.14,
        0.09,
        1,
      ),
    ),
    brake: clamp((v - speed) * 0.22, 0, 1),
  };
}
export const botSetup = { ...base, assist: "Realistic" };
export function advance(
  cars: Car[],
  t: Circuit,
  cfg: Setup,
  controls: Map<number, Input>,
  laps: number,
  skill: number,
  contact = true,
  driverSetups?: readonly Setup[],
  contacts?: Contacts,
) {
  for (const c of cars) {
    if (c.done) continue;
    if (
      !controls.has(c.id) &&
      c.tick > 4 * cfg.hz &&
      c.tick % cfg.hz === 0 &&
      (Math.abs(angle(t.at(c.s).yaw - c.yaw)) > 1.8 ||
        (Math.abs(c.d) > t.data.width / 2 && c.u < 4))
    )
      reset(c, t, cfg);
    const draft =
      contact &&
      cars.some(
        (b) =>
          b !== c &&
          !b.done &&
          b.s - c.s > 4 &&
          b.s - c.s < 30 &&
          Math.abs(b.d - c.d) < 2,
      )
        ? 1
        : 0;
    const input = controls.get(c.id);
    step(
      c,
      input ?? pilot(c, t, cars, skill),
      t,
      input ? (driverSetups?.[c.id] ?? cfg) : { ...botSetup, hz: cfg.hz },
      draft,
      contacts,
    );
    if (c.lap >= laps) c.done = true;
  }
  if (contact)
    for (let i = 0; i < cars.length; i++)
      for (let j = i + 1; j < cars.length; j++)
        if (
          !cars[i].done &&
          !cars[j].done &&
          (t.data.name !== "Suzuka" ||
            Math.abs(t.elevation(cars[i].s) - t.elevation(cars[j].s)) < 3)
        )
          (contacts?.pair ?? collide)(cars[i], cars[j]);
}
