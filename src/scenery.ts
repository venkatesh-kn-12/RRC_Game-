import * as T from "three";
import { Circuit, barrierOffset, mod } from "../sim/tracks";
import { box, flat, paint, mesh, texture, batch } from "./model";
import { circuitTheme } from "./circuitKit";
import { addBuildings, mappedBuildings } from "./venueBuildings";

export function setting(t: Circuit) {
  const name = t.data.venue?.name || "";
  const theme = circuitTheme(t);
  const desert = theme === "desert" || [
    "Abu Dhabi",
    "Lusail",
    "Sakhir",
    "Jeddah",
    "Las Vegas",
  ].includes(name);
  const city = theme === "city" || [
    "Las Vegas",
    "Jeddah",
    "Singapore",
    "Madrid",
    "Baku",
    "Monaco",
  ].includes(name);
  const skyline =
    city ||
    [
      "Miami",
      "Melbourne",
      "São Paulo",
      "Montréal",
      "Mexico City",
      "Abu Dhabi",
      "Shanghai",
    ].includes(name);
  return {
    desert,
    city,
    skyline,
    alpine:
      !skyline &&
      !desert &&
      ((!name && theme === "forest") ||
        [
          "Spa",
          "Spielberg",
          "Suzuka",
          "Barcelona",
          "Budapest",
          "Imola",
          "Monza",
        ].includes(name)),
  };
}

// Build the skyline in the track's local coordinates. Reserve a continuous
// corridor for every segment so distant parts of a loop remain driveable.
export function scenery(
  set: T.Group,
  t: Circuit,
  night: boolean,
  rng: () => number,
  brakingTurn?: number,
) {
  const { city, skyline, desert } = setting(t);
  const w = t.data.width / 2;
  const concrete = paint("#9c9ca2");
  const mapped = mappedBuildings(t);
  if (skyline || mapped.length) {
    const coast = t.data.name === "Monaco";
    const facade = Array.from({ length: 3 }, (_, k) => {
      const map = texture(256, 512, (c) => {
        c.fillStyle = night ? "#23283a" : ["#e1d8c7", "#918773", "#668396"][k];
        c.fillRect(0, 0, 256, 512);
        for (let y = 0; y < 512; y += 32) {
          for (let x = 0; x < 256; x += 32) {
            c.fillStyle = night
              ? rng() > 0.66
                ? ["#ffe5ba", "#ffcd8a", "#aff0ff"][k]
                : "#111b2c"
              : rng() > 0.2
                ? ["#415d72", "#344350", "#678fa9"][k]
                : "#c1c2bd";
            c.fillRect(x + 2, y + 3, k === 2 ? 29 : 23, 22);
            c.fillStyle = "#0d142144";
            c.fillRect(x, y, 32, 6);
          }
          c.fillStyle = night ? "#3c4352" : k === 2 ? "#b0cadb" : "#eee6d9";
          c.fillRect(0, y + 26, 256, 3);
          c.fillStyle = "#00000055";
          c.fillRect(0, y + 29, 256, 2);
        }
      });
      map.wrapS = map.wrapT = T.RepeatWrapping;
      return new T.MeshStandardMaterial({
        map,
        roughness: 0.52,
        metalness: k === 2 ? 0.46 : 0.07,
        emissive: night ? 0xffffff : 0x0,
        emissiveIntensity: 0.62,
        emissiveMap: night ? map : null,
      });
    });
    const neon = [flat("#3cf2f4"), flat("#fc9b44"), flat("#ff3674")];
    addBuildings(set, mapped, facade, concrete);
    const used: { x: number; z: number; r: number }[] = [...mapped];
    for (let i = 0; skyline && i < (city ? 790 : 300); i++) {
      const s = rng() * t.length,
        side = rng() > 0.5 ? 1 : -1;
      if (coast && s > 1550 && s < 2900 && side < 0) continue;
      const r = 10 + rng() * 10,
        distance = (city ? 14 : 160) + r + rng() ** 1.8 * (city ? 125 : 245);
      const p = t.at(s, side * distance);
      if (
        (Math.abs(p.x) < 130 && Math.abs(p.z) < 45) ||
        (mapped.length > 0 && Math.hypot(p.x, p.z) < 300) ||
        t.path.some(
          (a) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < (w + 6 + r) ** 2,
        ) ||
        used.some(
          (a) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < (a.r + r - 1) ** 2,
        )
      )
        continue;
      used.push({ ...p, r });
      const h =
        (coast ? 12 : 21) + rng() ** 1.8 * (coast ? 34 : 95) + t.elevation(s);
      const k = Math.floor(rng() * (coast ? 2 : 3)),
        angle = -p.yaw;
      const b = box(set, facade[k], p.x, h / 2, p.z, r * 1.55, h, r * 1.2);
      b.rotation.y = angle;
      box(set, concrete, p.x, h + 1.4, p.z, r * 0.9, 2.9, r * 0.66).rotation.y =
        angle;
      box(
        set,
        night ? neon[k] : concrete,
        p.x,
        h,
        p.z,
        r * 1.57,
        0.56,
        r * 1.23,
      ).rotation.y = angle;
    }
  }
  if (desert) {
    const sand = paint("#c49968", 0, 0.95);
    for (let i = 0; i < 110; i++) {
      const p = t.at(
        rng() * t.length,
        (rng() < 0.5 ? -1 : 1) * (190 + rng() * 520),
      );
      if (t.path.some((a) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 160 ** 2))
        continue;
      const dune = mesh(
        set,
        new T.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        sand,
        p.x,
        -1,
        p.z,
      );
      dune.scale.set(140, 9 + 38 * rng(), 90);
    }
  }
  const tunnel = new T.Group();
  if (t.data.name === "Monaco" && t.data.venue) {
    const panels = paint("#282832", 0.1, 0.9),
      light = flat("#fff5d1");
    for (let s = 1600; s < 1860; s += 5) {
      const p = t.at(s),
        y = t.elevation(s);
      box(tunnel, panels, p.x, y + 6.4, p.z, 5.2, 0.5, 16).rotation.y = -p.yaw;
      for (const side of [-1, 1]) {
        const wall = t.at(s, side * (w + 2.2)),
          bulb = t.at(s, side * 3);
        box(
          tunnel,
          concrete,
          wall.x,
          y + 3,
          wall.z,
          side > 0 ? 5.25 : 0.8,
          6.4,
          0.5,
        ).rotation.y = -p.yaw;
        box(
          tunnel,
          light,
          bulb.x,
          y + 6.1,
          bulb.z,
          3.2,
          0.12,
          0.27,
        ).rotation.y = -p.yaw;
      }
    }
    batch(tunnel);
    set.add(tunnel);
  }
  // Boards mark the distance to turn-in on the approach to a tight bend.
  const boards = [50, 100, 150].map(
    (distance) =>
      new T.MeshBasicMaterial({
        map: texture(192, 128, (c) => {
          c.fillStyle = "#fbfaf2";
          c.fillRect(0, 0, 192, 128);
          c.fillStyle = "#11121b";
          c.font = "bold 100px Arial";
          c.textAlign = "center";
          c.fillText(String(distance), 96, 100, 184);
        }),
      }),
  );
  for (let i = 0; i < t.path.length; i++) {
    const k = t.get(i).k;
    if (Math.abs(k) < 0.013 || Math.abs(t.get(i - 1).k) >= 0.013) continue;
    // The trackside kit supplies the entire first-corner approach.
    if (brakingTurn !== undefined && Math.abs(i * t.spacing - brakingTurn) < 80)
      continue;
    const offset = -Math.sign(k) * (w + barrierOffset(t.data) - 0.95);
    for (let j = 0; j < 3; j++) {
      const s = i * t.spacing - 50 * (j + 1);
      if (Math.abs(t.at(s).k) > 0.008) break;
      const p = t.at(s, offset),
        h = t.elevation(s) - offset * Math.tan(t.bank(s));
      mesh(
        set,
        new T.PlaneGeometry(1.65, 1.15),
        boards[j],
        p.x,
        h + 2.33,
        p.z,
      ).rotation.y = -p.yaw - Math.PI / 2;
    }
  }
  return (s: number, overhead: boolean) => {
    const distance = mod(s, t.length);
    tunnel.visible = !overhead;
    return (
      !overhead &&
      tunnel.children.length > 0 &&
      distance >= 1600 &&
      distance < 1860
    );
  };
}
