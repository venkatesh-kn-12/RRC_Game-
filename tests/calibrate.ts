import { layout, Circuit } from "../sim/tracks";
import { grid, reset, step, defaults, neutral } from "../sim/physics";
export function calibration() {
  const t = new Circuit(
    layout("Straight", "Test", [
      [0, 0],
      [3000, 0],
      [6000, 0],
      [7000, 0],
      [7000, 1000],
      [-1000, 1000],
      [-1000, 0],
    ]),
  );
  const c = grid(t);
  c.s = 0;
  reset(c, t);
  const gas = { ...neutral(), gas: 1 },
    brake = { ...neutral(), brake: 1 };
  let hundred = 0,
    two = 0;
  for (let i = 0; i < 240 * 50; i++) {
    step(c, gas, t);
    if (!hundred && c.u >= 100 / 3.6) hundred = c.tick / 240;
    if (!two && c.u >= 200 / 3.6) two = c.tick / 240;
  }
  const max = c.u * 3.6,
    terminal = c.ax;
  c.u = 289 / 3.6;
  const s0 = c.s;
  let peak = 0;
  while (c.u > 92 / 3.6 && c.tick < 240 * 65) {
    step(c, brake, t);
    peak = Math.max(peak, -c.ax / 9.81);
  }
  const stop = c.s - s0;
  reset(c, t);
  c.u = 250 / 3.6;
  let lateral = 0;
  for (let i = 0; i < 90; i++) {
    step(c, { ...neutral(), steer: 1 }, t, {
      ...defaults,
      assist: "Simulator",
    });
    lateral = Math.max(lateral, Math.abs(c.az / 9.81));
  }
  return { hundred, two, max, terminal, peak, stop, lateral };
}
console.log(calibration());
