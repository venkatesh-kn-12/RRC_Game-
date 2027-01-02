// Offline only. Keep identifying tags and raw API responses out of the game.
// Run from the repository root after placing the two source files in artifacts/grandstand/.
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const locations = read("artifacts/grandstand/circuits.geojson").features;
const extract = read("artifacts/grandstand/venue-buildings.json");
const coast = read("artifacts/grandstand/jeddah-buildings.json");
const names = {
  Montréal: "Montreal",
  Spa: "Spa Francorchamps",
  "Abu Dhabi": "Yas Marina",
};
const data = {
  source: "© OpenStreetMap contributors. Building outlines, adapted.",
  licence: "https://opendatacommons.org/licenses/odbl/1-0/",
  copyright: "https://www.openstreetmap.org/copyright",
  acquired: extract.osm3s.timestamp_osm_base,
  jeddah: coast.osm3s.timestamp_osm_base,
  origin: "Tomislav Bacinger, f1-circuits (MIT). See THIRD_PARTY.md.",
  units:
    "OSM way ID, height in metres, source (m, levels or estimate), east/south perimeter offsets in decimetres from the start.",
  venues: {},
};
if (extract.remark) throw Error(extract.remark);
for (const { name } of read("sim/venues.json")) {
  const site = locations.find(
    (f) => f.properties.Location === (names[name] || name),
  );
  const [lon, lat] = site.geometry.coordinates[0];
  const east = 111320 * Math.cos((lat * Math.PI) / 180);
  const buildings = [];
  const radius = name === "Jeddah" ? 760 : 300;
  for (const w of (name === "Jeddah" ? coast : extract).elements) {
    if (
      !w.tags?.building ||
      !w.geometry ||
      w.nodes[0] !== w.nodes.at(-1) ||
      [
        "no",
        "ruins",
        "construction",
        "roof",
        "grandstand",
        "stands",
        "shed",
      ].includes(w.tags.building)
    )
      continue;
    const p = w.geometry
      .slice(0, -1)
      .map((q) => [
        Math.round((q.lon - lon) * east * 10),
        Math.round((lat - q.lat) * 1109500),
      ]);
    if (
      p.length < 3 ||
      p.length > 160 ||
      !p.some(([x, z]) => x * x + z * z < (radius * 10) ** 2)
    )
      continue;
    const ring = p.filter(
      ([x, z], i) => x !== p.at(i - 1)[0] || z !== p.at(i - 1)[1],
    );
    const area =
      Math.abs(
        ring.reduce(
          (a, [x, z], i) => a + x * ring.at(i - 1)[1] - z * ring.at(i - 1)[0],
          0,
        ),
      ) / 200;
    if (area < 38 || area > 19000) continue;
    const metres = parseFloat(w.tags.height),
      levels = Number(w.tags["building:levels"]);
    const h =
      metres > 0
        ? metres
        : levels > 0
          ? 3.2 * levels
          : area > 800
            ? 10
            : area > 250
              ? 7
              : 4;
    buildings.push({
      id: w.id,
      h: Math.min(180, Math.round(h * 10) / 10),
      by: metres > 0 ? "m" : levels > 0 ? "levels" : "estimate",
      p: ring.flat(),
    });
  }
  data.venues[name] = buildings;
}
const result = JSON.stringify(data) + "\n";
const path = "assets/venue-footprints.json";
if (process.argv.includes("--check")) {
  if (readFileSync(path, "utf8") !== result) throw Error(path + " mismatch");
} else writeFileSync(path, result);
console.log("PASS");
