import { angle } from "../sim/tracks";

export const frameTargets = ["Display", "60", "90", "120"];

type Motion = { x: number; z: number; yaw: number; s: number; d: number };
// Evaluate the camera and chassis at the same sub-tick, including track
// grade and banking. Both inputs belong to the simulation, so write only
// to a reusable graphics sample.
export function sampleMotion(
  out: Motion,
  prev: Motion,
  car: Motion,
  lagFraction: number,
) {
  out.x = car.x + (prev.x - car.x) * lagFraction;
  out.z = car.z + (prev.z - car.z) * lagFraction;
  out.yaw = car.yaw + angle(prev.yaw - car.yaw) * lagFraction;
  out.s = car.s + (prev.s - car.s) * lagFraction;
  out.d = car.d + (prev.d - car.d) * lagFraction;
  return out;
}

// Bound the auto starting resolution on high-DPI devices. Explicit High
// retains the existing native option. Scale is relative to CSS dimensions.
export function maxScale(quality: string, dpr: number, auto: boolean) {
  if (quality === "Low") return 0.77;
  if (quality !== "High") return 1;
  return Math.min(auto ? 1.25 : 2, Math.max(0.62, dpr));
}

export class FramePacer {
  private last = -1;
  private next = -1;
  private readonly limit: number;
  private period = 1000 / 60;
  private fast = 0;
  private fastTotal = 0;

  constructor(target: string) {
    this.limit =
      frameTargets.includes(target) && target !== "Display"
        ? 1000 / Number(target)
        : 0;
  }

  get budget() {
    return Math.max(this.period, this.limit);
  }

  // Sample every native callback, including the ones between capped frames.
  // Confirm a quicker display over multiple ticks. Slow race frames do not
  // reclassify a fast display as a slower one.
  due(now: number) {
    const elapsed = now - this.last;
    if (this.last >= 0 && elapsed >= 3 && elapsed < this.period * 0.92) {
      this.fastTotal += elapsed;
      if (++this.fast >= 6) {
        this.period = this.fastTotal / this.fast;
        this.fast = this.fastTotal = 0;
      }
    }
    this.last = now;
    if (!this.limit) return true;
    if (now + 0.55 < this.next) return false;
    // Keep fractional deadlines without queuing catch-up frames after a stall.
    this.next =
      this.next < 0 || now - this.next > this.limit
        ? now + this.limit
        : this.next + this.limit;
    return true;
  }
}

type WindowStats = {
  frameMs: number;
  cpuMs: number;
  gpuMs: number | undefined;
  budget: number;
};

// First reduce the buffer. The remaining rungs trade secondary effects
// for time in this order. Keep the player meshes and maps intact.
export const cuts = [
  "reflections",
  "atmosphere",
  "shadows",
  "particles",
  "vegetation",
] as const;
// The display interval includes vsync wait. Compare the 8.3 ms render
// target with GPU work separately, including on 60 Hz displays.
export const gpuBudgetMs = 8.3;
export type Cut = (typeof cuts)[number];
export class AutoScale {
  stage = 0;
  enabled(effect: Cut) {
    return this.stage <= cuts.indexOf(effect);
  }
  private slow = 0;
  private spare = 0;
  private cool = 0;
  private average = 0;
  private previousProbe = 0;
  private probeWait = 0;
  constructor(
    readonly ceiling: number,
    public scale = ceiling,
    readonly floor = 0.62,
  ) {}

  // Each sample represents a second of active rendering. Change at most
  // once per two seconds and only restore after sustained spare capacity.
  update({ frameMs, cpuMs, gpuMs, budget }: WindowStats) {
    if (!(frameMs > 0 && cpuMs >= 0 && budget > 0) || frameMs > 150)
      return this.scale;
    const timed = gpuMs !== undefined && Number.isFinite(gpuMs) && gpuMs > 0;
    const renderBudget = Math.min(budget, gpuBudgetMs);
    const cost = Math.max(frameMs / budget, timed ? gpuMs / renderBudget : 0);
    this.average = this.average ? this.average * 0.42 + cost * 0.58 : cost;
    if (this.probeWait > 0) this.probeWait--;
    if (this.cool > 0) {
      this.cool--;
      return this.scale;
    }
    const overloaded = (this.average > 1.055 && cost > 1.045) ||
      (timed && gpuMs > renderBudget);
    const cpuBound = cpuMs >= budget * 0.9 && (!timed || gpuMs < cpuMs);
    const pressure = timed ? gpuMs > budget * 0.42 : cpuMs < budget * 0.85;
    const spare =
      cost < 1.035 &&
      this.average < 1.05 &&
      cpuMs < budget * 0.77 &&
      (timed ? gpuMs < Math.min(budget * 0.46, renderBudget * 0.87) : !this.probeWait);
    if (overloaded && this.previousProbe > 0) {
      this.probeWait = 25;
      this.previousProbe = 0;
    }
    this.slow = overloaded && !cpuBound && pressure ? this.slow + 1 : 0;
    this.spare = spare ? this.spare + 1 : 0;
    if (
      this.slow >= 2 &&
      this.scale <= this.floor &&
      this.stage < cuts.length
    ) {
      this.stage++;
    } else if (this.slow >= 2 && this.scale > this.floor) {
      const step = this.average > 1.35 ? 0.15 : 0.08;
      this.scale = Math.max(this.floor, +(this.scale - step).toFixed(3));
    } else if (this.spare >= 4 && this.stage > 0) {
      this.stage--;
    } else if (this.spare >= (timed ? 4 : 7) && this.scale < this.ceiling) {
      // Without GPU timers (e.g. some mobile browsers) probe gently and
      // back off if the probe misses its budget.
      if (!timed) this.previousProbe = this.scale;
      this.scale = Math.min(this.ceiling, +(this.scale + 0.05).toFixed(3));
    } else return this.scale;
    this.cool = 1;
    this.slow = this.spare = this.average = 0;
    return this.scale;
  }
}
