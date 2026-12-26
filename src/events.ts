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

// Let the film and countdown follow wall time even below eight frames per second.
// Cap tab-resume jumps so the shortest shot is still visited.
export function frameIntervals(previous: number, now: number) {
  const presentation = previous
    ? Math.min(0.75, Math.max(0, (now - previous) / 1000))
    : 0;
  return { presentation, simulation: Math.min(0.12, presentation) };
}
