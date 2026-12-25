import { createInterface } from "node:readline";
import { Circuit, tracks } from "./tracks";
import { grid } from "./physics";
import { features, move, reward, standard } from "./learn";
let t = new Circuit(tracks[0]),
  c = grid(t),
  last = 0;
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const { track, action, weather } = JSON.parse(line);
    if (track !== undefined) {
      if (!Number.isInteger(track) || !tracks[track])
        throw Error("Invalid circuit");
      t = new Circuit({
        ...tracks[track],
        surface: weather === "wet" ? "wet" : "tarmac",
      });
      c = grid(t);
      last = 0;
    }
    let score = 0;
    if (action) {
      if (
        action.length !== 2 ||
        !action.every((x: number) => Number.isFinite(x) && Math.abs(x) <= 1)
      )
        throw Error("Invalid action");
      const u = {
        steer: action[0],
        gas: Math.max(0, action[1]),
        brake: Math.max(0, -action[1]),
      };
      const s = c.s;
      move(c, t, u);
      score = reward(c, t, c.s - s, u, last, standard);
      last = u.steer;
    }
    console.log(
      JSON.stringify({
        obs: features(c, t),
        score,
        done: !!(c.lap || c.damage),
        limit: c.tick >= 120 * 240,
        distance: c.s,
      }),
    );
  } catch (e) {
    console.log(JSON.stringify({ error: String(e) }));
  }
}
