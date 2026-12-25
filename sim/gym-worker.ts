import { createInterface } from "node:readline";
import { Episode, road } from "./neural";
import { pilot } from "./physics";
import { tracks } from "./tracks";
import { standard } from "./learn";
let env: Episode;
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const a = JSON.parse(line);
    if (a.track !== undefined) {
      if (!Number.isInteger(a.track) || !(a.track === -1 || tracks[a.track]))
        throw Error("Invalid circuit");
      env = new Episode(
        road(a.track, a.weather === "wet", a.seed),
        a.rays,
        a.compound,
        a.limit,
        a.beat,
        { ...standard, ...a.params },
      );
      const c = env.c;
      if (a.offset !== undefined) {
        c.d = a.offset;
        Object.assign(c, env.t.at(c.s, c.d));
        c.yaw += a.yaw || 0;
      }
      console.log(
        JSON.stringify({
          obs: env.obs(),
          score: 0,
          done: false,
          limit: false,
          distance: c.s,
        }),
      );
    } else {
      const e = env!,
        u = a.pilot ? pilot(e.c, e.t, []) : null;
      console.log(
        JSON.stringify(e.next(u ? [u.steer, u.gas - u.brake] : a.action)),
      );
    }
  } catch (e) {
    console.log(JSON.stringify({ error: String(e) }));
  }
}
