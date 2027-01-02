import { Circuit, clamp, mod } from "./tracks";
import { botPace } from "../shared/bots";

// Cache one cyclic speed profile per circuit and difficulty. Plan the
// braking zones once for the entire field, including across the finish line.
const profiles = new WeakMap<Circuit, Map<number, Float64Array>>();
function plan(t: Circuit, skill: number) {
  const wet = t.data.surface === "wet", hard = skill >= botPace.Hard;
  // Sustained banked turns allow more lateral load than wet chicanes.
  const wetOval = wet && t.data.type === "Oval";
  const grip = wetOval ? (hard ? 8.2 : 7.55) :
    wet ? (hard ? 7.35 : 6.95) : hard ? 14 : 12.7;
  const aero = wet ? (hard ? 0.00105 : 0.00064) : hard ? 0.00215 : 0.00098;
  const braking = wet ? (hard ? 6.3 : 5.6) : hard ? 11.95 : 10.25;
  const n = t.path.length;
  const squared = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const k = t.get(i).k;
    const bank = clamp(t.bank(i * t.spacing) * Math.sign(k) * 9, -2, wet ? 2.3 : 3.4);
    // v² * curvature must fit within lateral grip plus speed-dependent load.
    squared[i] = Math.min(104 ** 2, (grip + bank) / Math.max(0.0001, Math.abs(k) - aero));
  }
  for (let i = 2 * n - 1; i >= 0; i--) {
    const j = i % n;
    const next = squared[(j + 1) % n];
    const decel = braking + (wet ? 0.00024 : 0.00086) * next;
    squared[j] = Math.min(squared[j], next + 2 * decel * t.spacing);
  }
  return squared;
}

export function raceTarget(t: Circuit, s: number, v: number, skill: number) {
  let cache = profiles.get(t);
  if (!cache) {
    cache = new Map();
    profiles.set(t, cache);
  }
  let speeds = cache.get(skill);
  if (!speeds) {
    speeds = plan(t, skill);
    cache.set(skill, speeds);
  }
  const start = s / t.spacing;
  const end = start + (v * (skill >= botPace.Hard ? 0.4 : 0.45)) / t.spacing;
  // Allow time to release the brakes before turning in. There is less
  // combined longitudinal and lateral grip in the wet.
  const preview = t.data.surface === "wet" ? end + 0.035 * v / t.spacing : end;
  let limit = Infinity;
  // Keep the apex constraint until the car has passed it. This also avoids
  // accelerating early when the next section is a long straight.
  for (let i = Math.floor(start); i <= Math.ceil(preview); i++)
    limit = Math.min(limit, speeds[mod(i, speeds.length)]);
  return Math.sqrt(limit);
}
