export type Reaction =
  | "idle"
  | "cheer"
  | "flag"
  | "stand"
  | "jump"
  | "photo"
  | "gasp"
  | "celebrate"
  | "wave";
export class CrowdEvents {
  last = -100;
  state: Reaction = "idle";
  lap = -1;
  near = false;
  hit = false;
  fight = false;
  ended = false;
  started = false;
  step(
    t: number,
    count: number,
    lap: number,
    laps: number,
    near: boolean,
    fight: boolean,
    hit: boolean,
    end: boolean,
    pass = false,
  ) {
    let event = "";
    const fire = (kind: Reaction, why: string) => {
      this.last = t;
      this.state = kind;
      event = why;
    };
    if (end && !this.ended) fire("celebrate", "finish");
    else if (!end) {
      if (!this.started && count === 0) {
        this.started = true;
        fire("jump", "start");
      } else if (hit && !this.hit) fire("gasp", "impact");
      else if (this.state === "gasp" && t - this.last > 1 && !hit)
        fire("cheer", "recovery");
      else if (pass) fire("jump", "pass");
      else if (lap !== this.lap && lap === laps - 1 && lap > 0)
        fire("stand", "final");
      else if (near && !this.near && this.started) fire("flag", "grandstand");
      else if (fight && !this.fight && t - this.last > 1)
        fire("photo", "battle");
      else if (t - this.last > 4 && this.state !== "idle")
        fire("idle", "settle");
      else if (t - this.last > 10 && this.started) fire("wave", "wave");
    }
    this.lap = lap;
    this.near = near;
    this.hit = hit;
    this.fight = fight;
    this.ended = end;
    return event;
  }
}
export const amplitude = {
  idle: 0.02,
  cheer: 0.15,
  flag: 0.18,
  stand: 0.25,
  jump: 0.38,
  photo: 0.08,
  gasp: -0.15,
  celebrate: 0.39,
  wave: 0.32,
};

// The ceremony reads the race classification. It never sorts or edits it.
export function podiumPlaces(colors: readonly string[]) {
  return colors.slice(0, 3).map((color, i) => ({
    color,
    rank: i + 1,
    x: [0, -1.68, 1.68][i],
    height: [1.26, 1.02, 0.95][i],
  }));
}

export function podiumEffects(
  graphics: { particles: boolean; phone: boolean; tier: string },
  preferences: { lowMotion: boolean; flashes: boolean },
) {
  const compact = graphics.phone || graphics.tier === "Low";
  const particles = graphics.particles && !preferences.lowMotion;
  return {
    confetti: particles ? (compact ? 132 : 440) : 0,
    sparks: particles && preferences.flashes ? (compact ? 32 : 100) : 0,
  };
}

// Let the film and countdown follow wall time even below eight frames per second.
// Cap tab-resume jumps so the shortest shot is still visited.
export function frameIntervals(previous: number, now: number) {
  const presentation = previous
    ? Math.min(0.75, Math.max(0, (now - previous) / 1000))
    : 0;
  return { presentation, simulation: Math.min(0.12, presentation) };
}

// The local grid gets its own clock. Discard the first frame's load time
// and always present a stationary frame before starting the hold interval.
export class GridArrival {
  private move: number;
  private hold = 0.4;
  private first = true;
  constructor(glide: boolean) {
    this.move = glide ? 1.15 : 0;
  }
  get lift() {
    const u = this.move / 1.15;
    return u * u * (3 - 2 * u);
  }
  advance(seconds: number) {
    if (this.first) this.first = false;
    else if (this.move > 0) this.move = Math.max(0, this.move - seconds);
    else this.hold = Math.max(0, this.hold - seconds);
    return this.hold === 0;
  }
}

export const podiumAt = 5;
export const liftDelay = 1;
export function burnoutPower(elapsed: number) {
  const rise = Math.min(1, Math.max(0, (elapsed - 2.4) / 0.6));
  return rise * Math.min(1, Math.max(0, (podiumAt - elapsed) / 0.3));
}
export function podiumFade(elapsed: number) {
  const distance = Math.abs(elapsed - podiumAt);
  const u = Math.max(0, 1 - distance / 0.42);
  return u * u * (3 - 2 * u);
}

// Distance integrates the decreasing speed. The last fraction holds the
// stopped pose. Results and replay frames retain the actual finish state.
export function victoryStop(
  time: number, speed: number, offset: number, width: number,
  winner: boolean, burnout: boolean,
) {
  const braking = burnout ? 2.8 : 4.4;
  const u = Math.min(1, Math.max(0, time / braking));
  const start = Math.max(0, speed);
  const bend = u * u * (3 - 2 * u);
  const sign = offset > 0 ? -1 : 1;
  const slide = winner ? sign * Math.min(1, start / 16) : 0;
  const shift = Math.min(burnout ? 2.7 : 2.2, Math.max(0, width / 2 - 2.5));
  return {
    distance: start * braking * (u - u * u / 2),
    speed: start * (1 - u),
    offset: offset + slide * shift * bend,
    yaw: slide * ((burnout ? 1.12 : 0.84) * bend + 0.3 * Math.sin(Math.PI * u) ** 2),
    steer: -slide * 0.28 * Math.sin(Math.PI * u),
    slip: Math.abs(slide) * Math.sin(Math.PI * u),
  };
}
