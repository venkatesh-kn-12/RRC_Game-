import { grid, advance, step, botSetup, pilot } from "../sim/physics";
import { Circuit, tracks, validate } from "../sim/tracks";
for (const data of tracks) {
  const t = new Circuit(data);
  if (!data.venue) validate(data);
  for (const hz of [240, 120]) {
    const c = grid(t),
      cfg = { ...botSetup, hz },
      now = performance.now();
    let off = 0,
      max = 0,
      peakG = 0;
    while (!c.lap && c.tick < hz * 210) {
      step(c, pilot(c, t, []), t, cfg);
      off = Math.max(off, Math.abs(c.d));
      max = Math.max(max, c.u);
      peakG = Math.max(peakG, Math.abs(c.az) / 9.81);
    }
    console.log(data.name, {
      hz,
      s: Math.round(c.s),
      lap: c.laps[0],
      off: off.toFixed(2),
      speed: Math.round(max * 3.6),
      g: peakG.toFixed(2),
      realtime: Math.round((c.tick * 1000) / hz / (performance.now() - now)),
    });
  }
}
const t = new Circuit(tracks[0]),
  cars = Array.from({ length: 20 }, (_, i) => grid(t, i)),
  now = performance.now();
for (let i = 0; i < 2400; i++) advance(cars, t, botSetup, new Map(), 2, 0.95);
console.log(
  "ms per car-step",
  (performance.now() - now) / 48000,
  cars.map((c) => [Math.round(c.s), Math.round(c.d)]),
);
