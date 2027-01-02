import * as T from "three";
import type { Car } from "../sim/physics";
import { angle, barrierOffset, clamp, type Circuit } from "../sim/tracks";
import { smokeIntensity, type TyreSmoke } from "./tyreSmoke";

export const replayHz = 15;
export const shots = [
  "Director",
  "Trackside",
  "Kerb",
  "Wheel",
  "Onboard",
  "Drone",
  "Free",
] as const;
export type Shot = (typeof shots)[number];
type Event = {
  kind: "Overtake" | "Impact" | "Finish";
  at: number;
  s: number;
  other?: number;
};
type Clip = { start: number; end: number };

// Keep the full wheel state out of the recording. Four bytes per sample
// retain smoke demand even when the live car has already stopped.
export function recordPose(c: Car) {
  const {
    x,
    z,
    s,
    d,
    yaw,
    u,
    v,
    steer,
    gear,
    rpm,
    brake,
    y,
    roll,
    pitch,
    hit,
  } = c;
  const speed = Math.hypot(u, v);
  let smoke = 0;
  for (let i = 0; i < 4; i++)
    smoke |= Math.round(smokeIntensity(c.wheels[i], speed, c, i >= 2) * 255) << (8 * i);
  return {
    x,
    z,
    s,
    d,
    yaw,
    u,
    v,
    steer,
    gear,
    rpm,
    brake,
    y,
    roll,
    pitch,
    hit,
    smoke,
  };
}
export type ReplayPose = ReturnType<typeof recordPose>;

export function replayEvents(
  frames: ReplayPose[][],
  player: number,
  retired: boolean,
) {
  const events: Event[] = [];
  let impact = -Infinity,
    pass = -Infinity;
  for (let i = 1; i < frames.length; i++) {
    const before = frames[i - 1][player],
      car = frames[i][player];
    const at = i / replayHz;
    if (car.hit > 0.65 && before.hit <= 0.65 && at - impact > 2) {
      events.push({ kind: "Impact", at, s: car.s });
      impact = at;
    }
    if (at - pass < 2 || car.u < 4 || Math.abs(car.s - before.s) > 9) continue;
    for (let j = 0; j < frames[i].length; j++) {
      if (j === player) continue;
      const old = frames[i - 1][j],
        other = frames[i][j];
      const wasBehind = before.s < old.s;
      const behind = car.s < other.s;
      if (
        wasBehind === behind ||
        Math.abs(other.s - old.s) > 9 ||
        Math.hypot(other.x - car.x, other.z - car.z) > 12
      )
        continue;
      events.push({ kind: "Overtake", at, s: car.s, other: j });
      pass = at;
      break;
    }
  }
  if (!retired && frames.length)
    events.push({
      kind: "Finish",
      at: (frames.length - 1) / replayHz,
      s: frames[frames.length - 1][player].s,
    });
  return events;
}

function highlights(events: Event[], end: number): Clip[] {
  if (end <= 12) return [{ start: 0, end }];
  const clips: Clip[] = [];
  for (const kind of ["Impact", "Overtake"]) {
    const e = events.filter((e) => e.kind === kind).at(-1);
    if (e && e.at < end - 3)
      clips.push({
        start: Math.max(0, e.at - 1.8),
        end: Math.min(end, e.at + 2.2),
      });
  }
  clips.sort((a, b) => a.start - b.start);
  clips.push({ start: end - (12 - clips.length * 4), end });
  const merged: Clip[] = [];
  for (const c of clips) {
    const last = merged.at(-1);
    if (last && last.end >= c.start) last.end = Math.max(last.end, c.end);
    else merged.push(c);
  }
  return merged;
}

const continuous = [
  "x",
  "z",
  "s",
  "d",
  "u",
  "v",
  "steer",
  "rpm",
  "brake",
  "y",
  "roll",
  "pitch",
] as const;
export class Replay {
  time = 0;
  rate = 1;
  paused = false;
  shot: Shot = "Director";
  full = false;
  cut = true;
  readonly cars: Car[];
  readonly events: Event[];
  readonly end: number;
  readonly clips: Clip[];
  private clip = 0;
  private readonly emitters;

  constructor(
    readonly frames: ReplayPose[][],
    cars: Car[],
    readonly player: number,
    retired: boolean,
  ) {
    this.cars = cars.map((c) => ({ ...c, done: false }));
    this.emitters = cars.map(() => ({ g: new T.Object3D() }));
    this.end = (frames.length - 1) / replayHz;
    this.events = replayEvents(frames, player, retired);
    this.clips = highlights(this.events, this.end);
    this.time = this.clips[0].start;
    this.sample();
  }

  seek(time: number) {
    this.time = clamp(time, 0, this.end);
    this.full = true;
    this.cut = true;
    this.sample();
  }
  restart() {
    this.full = false;
    this.clip = 0;
    this.time = this.clips[0].start;
    this.cut = true;
    this.sample();
  }
  advance(dt: number) {
    if (this.paused) return true;
    this.time += dt * this.rate;
    const current = this.clips[this.clip];
    if (
      !this.full &&
      this.time > current.end &&
      this.clip + 1 < this.clips.length
    ) {
      this.time = this.clips[++this.clip].start;
      this.cut = true;
    }
    if (this.time > this.end) return false;
    this.sample();
    return true;
  }
  get event() {
    const active = this.events.filter(
      (e) => e.at - this.time < 1.75 && this.time - e.at < 1.55,
    );
    return (
      active.find((e) => e.kind === "Finish") ??
      active.find((e) => e.kind === "Impact") ??
      active[0]
    );
  }
  get mode(): Exclude<Shot, "Director"> {
    if (this.shot !== "Director") return this.shot;
    const action = this.event;
    if (action) return action.kind === "Impact" ? "Drone" : "Trackside";
    const start = this.full ? 0 : this.clips[this.clip].start;
    const sequence = [
      "Trackside",
      "Kerb",
      "Onboard",
      "Drone",
      "Wheel",
    ] as const;
    return sequence[Math.floor((this.time - start) / 3) % sequence.length];
  }
  get sampleIndex() {
    return Math.min(this.frames.length - 1, Math.floor(this.time * replayHz));
  }
  get smoke() {
    return this.frames[this.sampleIndex];
  }

  // Recreate only the smoke that could still be alive at the selected
  // instant. The previous shot's trail must not follow a timeline jump.
  rebuildSmoke(
    smoke: TyreSmoke,
    t: Circuit,
    camera: T.Camera,
    reduced: boolean,
  ) {
    smoke.reset();
    const end = this.sampleIndex;
    const start = Math.max(0, end - Math.ceil(2.55 * replayHz));
    for (let i = start; i <= end; i++) {
      const row = this.frames[i];
      for (let j = 0; j < row.length; j++) {
        const f = row[j],
          g = this.emitters[j].g;
        const slope = Math.atan(
          (t.elevation(f.s + 2) - t.elevation(f.s - 2)) / 4,
        );
        g.position.set(
          f.x,
          t.elevation(f.s) - f.d * Math.tan(t.bank(f.s)),
          f.z,
        );
        g.rotation.set(t.bank(f.s), -f.yaw, slope, "YZX");
        this.cars[j].u = f.u;
        this.cars[j].v = f.v;
      }
      smoke.update(
        1 / replayHz,
        this.cars,
        this.emitters,
        camera,
        reduced,
        row,
      );
    }
    this.sample();
  }

  private sample() {
    const index = this.sampleIndex;
    const a = this.frames[index],
      b = this.frames[index + 1] ?? a;
    const f = this.time * replayHz - index;
    for (let i = 0; i < a.length; i++) {
      const c = this.cars[i],
        l = a[i],
        r = b[i];
      // A recovery teleport must never sweep the replay car across the track.
      const t = Math.hypot(r.x - l.x, r.z - l.z) > 12 ? 0 : f;
      for (const k of continuous) c[k] = l[k] + (r[k] - l[k]) * t;
      c.yaw = l.yaw + angle(r.yaw - l.yaw) * t;
      c.gear = l.gear;
      c.hit = l.hit;
    }
  }

  // Each trackside camera is fixed in circuit coordinates. Only the aim
  // and focal length change until the subject passes the next cut point.
  camera(t: Circuit, cam: T.PerspectiveCamera) {
    const c = this.cars[this.player];
    const shot = this.mode;
    if (shot === "Free") return;
    const height = (s: number, d: number) =>
      t.elevation(s) - d * Math.tan(t.bank(s));
    const floor = height(c.s, c.d);
    const aim = new T.Vector3(c.x, floor + 0.66, c.z);
    const cs = Math.cos(c.yaw),
      sn = Math.sin(c.yaw);
    const rel = (x: number, y: number, z: number) =>
      new T.Vector3(c.x + x * cs - z * sn, floor + y, c.z + x * sn + z * cs);
    let fov = 46;
    if (shot === "Trackside" || shot === "Kerb") {
      const kerb = shot === "Kerb";
      const action = this.shot === "Director" ? this.event : undefined;
      const spacing = kerb ? 58 : 100;
      const index = Math.floor((c.s + (kerb ? 40 : 70)) / spacing);
      const s = action
        ? action.s + (action.kind === "Finish" ? 7 : 4)
        : index * spacing;
      const k = t.at(s).k;
      const side =
        Math.abs(k) > 0.003
          ? Math.sign(k)
          : Math.abs(Math.round(s / spacing)) % 2 === 0
            ? 1
            : -1;
      const offset =
        side *
        (t.data.width * 0.5 + (kerb ? 0.28 : barrierOffset(t.data) - 0.7));
      const mount = t.at(s, offset);
      cam.position.set(
        mount.x,
        height(s, offset) + (kerb ? 0.24 : 4.35),
        mount.z,
      );
      if (action?.other !== undefined) {
        const rival = this.cars[action.other];
        if (Math.hypot(rival.x - c.x, rival.z - c.z) < 14)
          aim.lerp(
            new T.Vector3(rival.x, height(rival.s, rival.d) + 0.65, rival.z),
            0.5,
          );
      }
      const span =
        (action?.kind === "Overtake" ? 13 : 9.5) / Math.min(1.95, cam.aspect);
      fov = clamp(
        T.MathUtils.radToDeg(
          2 * Math.atan(span / (2 * cam.position.distanceTo(aim))),
        ),
        8,
        78,
      );
    } else if (shot === "Drone") {
      cam.position.copy(rel(-13, 14, 14));
      aim.copy(rel(3, 0.5, 0));
      fov = 39;
    } else {
      const wheel = shot === "Wheel";
      const slope = Math.atan(
        (t.elevation(c.s + 2) - t.elevation(c.s - 2)) / 4,
      );
      const q = new T.Quaternion().setFromEuler(
        new T.Euler(t.bank(c.s), -c.yaw, slope, "YZX"),
      );
      const mount = wheel
        ? new T.Vector3(0.3, 0.57, -1.18)
        : new T.Vector3(-1.21, 1.56, 0);
      cam.position
        .copy(mount.applyQuaternion(q))
        .add(new T.Vector3(c.x, floor, c.z));
      const look = wheel
        ? new T.Vector3(6, -0.68, 1.06)
        : new T.Vector3(12, -2.28, 0);
      aim.copy(look.applyQuaternion(q)).add(cam.position);
      fov = wheel ? 66 : 63;
    }
    cam.lookAt(aim);
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}
