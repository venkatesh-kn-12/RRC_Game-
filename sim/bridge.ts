import { createInterface } from "node:readline";
import { Circuit, tracks } from "./tracks";
import { step, grid, defaults, type Input } from "./physics";
let t = new Circuit(tracks[0]),
  c = grid(t),
  setup = defaults;
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const { track, hz, steps, actions } = JSON.parse(line);
    if (track !== undefined) {
      if (
        !Number.isInteger(track) ||
        !tracks[track] ||
        ![120, 240, 480].includes(hz)
      )
        throw Error("Invalid circuit or rate");
      t = new Circuit(tracks[track]);
      setup = { ...defaults, hz };
      c = grid(t);
    }
    for (const input of (actions || []) as Input[]) {
      if (![input.gas, input.brake, input.steer].every(Number.isFinite))
        throw Error("Invalid action");
      for (let i = 0; i < Math.min(steps ?? 1, 480); i++)
        step(c, input, t, setup);
    }
    console.log(JSON.stringify(c));
  } catch (e) {
    console.log(JSON.stringify({ error: String(e) }));
  }
}
