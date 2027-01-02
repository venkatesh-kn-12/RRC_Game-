import { Episode, teacher, road, order, held } from "../sim/neural";
import { writeFileSync } from "node:fs";
const [name, ids, count, rays, seed] = process.argv.slice(2);
let state = +seed || 1;
const rng = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};
const list = ids.split(",").map(Number);
if (list.some((i) => held.includes(i))) throw Error("Held-out track");
const examples: number[][] = [];
for (let i = 0; examples.length < +count && i < 200; i++) {
  const idx = list[i % list.length],
    t = road(idx, i % 5 === 3, 6 * rng()),
    env = new Episode(t, +rays);
  const c = env.c;
  c.s = rng() * t.length * 0.9;
  c.d = 6 * rng() - 3;
  Object.assign(c, t.at(c.s, c.d));
  c.yaw += (rng() - 0.5) * 0.1;
  const chunk: number[][] = [];
  let x = env.obs();
  for (let j = 0; j < 600; j++) {
    const y = teacher(c, t);
    if (Math.abs(c.d) < t.data.width * 0.45) chunk.push([...x, ...y]);
    const act = [Math.min(1, Math.max(-1, y[0] + (rng() - 0.5) * 0.085)), y[1]];
    const r = env.next(act);
    x = r.obs;
    if (r.done) break;
  }
  if (!c.hadContact) examples.push(...chunk);
}
writeFileSync(
  name,
  JSON.stringify({ order: order(+rays), examples: examples.slice(0, +count) }),
);
console.log(examples.length, "clean teacher samples");
