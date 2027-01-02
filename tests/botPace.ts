// node --import tsx tests/botPace.ts
// Offline standing-start comparison, with identical cars, no draft and no resets.
import { Circuit, tracks } from "../sim/tracks";
import { grid, step, pilot, botSetup } from "../sim/physics";
import { botPace } from "../shared/bots";
import { mkdirSync, writeFileSync } from "node:fs";

const failures: string[] = [];
const results = [];
for (const layout of tracks) {
  for (const surface of ["tarmac", "wet"] as const) {
    const t = new Circuit({ ...layout, surface });
    const lap = (pace: number) => {
      const car = grid(t, 0, botSetup);
      let offset = 0;
      while (!car.lap && car.tick < botSetup.hz * 280 && !car.hadContact) {
        step(car, pilot(car, t, [], pace), t, botSetup);
        offset = Math.max(offset, Math.abs(car.d));
      }
      return car.lap && !car.hadContact && offset < layout.width / 2
        ? car.laps[0] : null;
    };
    const low = lap(botPace.Low), normal = lap(botPace.Normal), hard = lap(botPace.Hard);
    const row = { track: layout.name, surface, low, normal, hard };
    results.push(row);
    if (!normal || !hard || hard >= normal || (low && normal >= low))
      failures.push(JSON.stringify(row));
  }
}
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/bot-pace.json", JSON.stringify(results, null, 2));
if (failures.length) {
  console.error("FAIL", failures.join("\n"));
  process.exitCode = 1;
} else console.log("PASS");
