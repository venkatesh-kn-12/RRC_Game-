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
