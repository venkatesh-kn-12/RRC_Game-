import { Circuit, tracks } from "../sim/tracks";
const distances = new Map<number, { svg: string; length: number }>();
export function mapData(i: number) {
  if (!distances.has(i)) {
    const t = new Circuit(tracks[i]),
      angle = ((t.data.venue?.bearing || 0) * Math.PI) / 180,
      cs = Math.cos(angle),
      sn = Math.sin(angle),
      xs = t.path.map((p) => cs * p.x - sn * p.z),
      zs = t.path.map((p) => sn * p.x + cs * p.z),
      x = Math.min(...xs),
      z = Math.min(...zs),
      w = Math.max(...xs) - x,
      h = Math.max(...zs) - z;
    const points = t.path
        .map((_, i) => xs[i].toFixed(0) + "," + zs[i].toFixed(0))
        .join(" "),
      r = Math.max(w, h) * 0.016;
    const svg = `<svg viewBox="${x - r * 4} ${z - r * 4} ${w + r * 8} ${h + r * 8}" aria-hidden="true"><polygon points="${points}" fill="none" stroke="#fafbff" stroke-width="${r * 1.8}" stroke-linejoin="round"/><circle cx="${xs[0]}" cy="${zs[0]}" r="${r * 1.8}" stroke="#fff" stroke-width="${r * 0.52}" fill="#ff3329"/></svg>`;
    distances.set(i, { svg, length: t.length / 1000 });
  }
  return distances.get(i)!;
}
export const attribution =
  '<p class="mapCredit">Adapted circuit outlines by <a href="https://github.com/julesr0y/f1-circuits-svg" target="_blank" rel="noopener">julesr0y</a> and data from <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener">F1DB</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Elevation and scenery are approximate.<br>' +
  'Building footprints © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a> · ' +
  '<a download="venue-footprints.json" href="' + new URL("../assets/venue-footprints.json", import.meta.url).href + '">Adapted data</a></p>';
export const filters = {
  Real: "Real circuits",
  Oval: "Banked ovals",
  Original: "Originals",
  Custom: "My circuits",
};
export function inGroup(i: number, group: string) {
  const d = tracks[i];
  if (group === "Original") return !["Real", "Oval", "Custom"].includes(d.type);
  return d.type === group;
}
