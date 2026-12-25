import { tracks, Circuit } from "../sim/tracks";
import { grid, pilot, step, botSetup } from "../sim/physics";
for (const d of tracks.filter((t) => t.venue)) {
  const t = new Circuit(d);
  const results = [240, 120].map((hz) => {
    const cfg = { ...botSetup, hz },
      c = grid(t);
    let off = 0;
    while (!c.lap && c.tick < hz * 230 && off < d.width * 0.5) {
      step(c, pilot(c, t, []), t, cfg);
      off = Math.max(off, Math.abs(c.d));
    }
    return c.lap
      ? c.laps[0].toFixed(3) + "/" + off.toFixed(1)
      : "FAIL " + c.s.toFixed(0);
  });
  console.log(
    d.name,
    t.length,
    (1 / Math.max(...t.path.map((p) => Math.abs(p.k)))).toFixed(1),
    ...results,
  );
}
