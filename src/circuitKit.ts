import * as T from "three";
import { barrierOffset, type Circuit } from "../sim/tracks";
import { seeded, type Level } from "./graphics";

export const kitParts = [
  "PitBlock",
  "Tower",
  "Post",
  "Tent",
  "Guard",
  "Fir",
  "Tussock",
  "Stones",
] as const;
type Part = (typeof kitParts)[number];
export type Kit = Record<
  Part,
  T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
>;

const themes = {
  coast: { accent: 0x098caa, ground: 0x879258, trees: 8, tents: 2 },
  city: { accent: 0x335cd6, ground: 0x56565a, trees: 0, tents: 1 },
  forest: { accent: 0xdb4223, ground: 0x4a5a31, trees: 16, tents: 1 },
  desert: { accent: 0xe59629, ground: 0xcfb184, trees: 0, tents: 2 },
};

export function circuitTheme(t: Circuit): keyof typeof themes {
  const n = t.data.name;
  if (
    [
      "Solara Bay",
      "Port Azura",
      "Harbour Lights",
      "Miami",
      "Monaco",
      "Zandvoort",
      "Melbourne",
      "Jeddah",
      "Abu Dhabi",
    ].includes(n)
  )
    return "coast";
  if (["Sakhir", "Lusail", "Las Vegas", "Copper Ridge"].includes(n))
    return "desert";
  if (
    [
      "Baku",
      "Singapore",
      "Madrid",
      "Mexico City",
      "São Paulo",
      "Montréal",
      "Shanghai",
      "Short Oval",
    ].includes(n)
  )
    return "city";
  return "forest";
}

type Run = { x: number; z: number; count: number };
type Prop = { part: Part; x: number; z: number; turn: number; scale: number };
export type CircuitPlan = ReturnType<typeof planCircuit>;

// Everything is measured in the starting grid's frame. A second stretch of
// road can be behind the pits, even when the start line itself is straight.
export function planCircuit(t: Circuit) {
  const origin = t.at(0),
    c = Math.cos(origin.yaw),
    s = Math.sin(origin.yaw);
  const wall = t.data.width / 2 + barrierOffset(t.data);
  const path = t.path.map((p, i) => {
    const dx = p.x - origin.x,
      dz = p.z - origin.z;
    return {
      x: c * dx + s * dz,
      z: c * dz - s * dx,
      local: Math.min(i, t.path.length - i) * t.spacing < 146,
    };
  });
  const theme = circuitTheme(t),
    style = themes[theme];
  let seed = 701;
  if (t.data.venue?.name !== "Spielberg")
    for (const ch of t.data.name)
      seed = (Math.imul(31, seed) + ch.charCodeAt(0)) >>> 0;
  const rand = seeded(seed);
  // Expand by a wall radius along X, then bound entire path segments in Z.
  // This conservatively covers the road between samples, including the seam.
  function corridor(x: number, half: number, side: number) {
    const end = half + wall + 0.1;
    let front = 0,
      rear = Infinity,
      drift = 0;
    let a = path[path.length - 1];
    for (const b of path) {
      if (Math.min(a.x, b.x) <= x + end && Math.max(a.x, b.x) >= x - end) {
        const za = a.z * side,
          zb = b.z * side;
        if (a.local && b.local) {
          front = Math.max(front, za, zb);
          drift = Math.max(drift, Math.abs(za), Math.abs(zb));
        } else if (Math.max(za, zb) > 0)
          rear = Math.min(rear, Math.min(za, zb) - wall);
      }
      a = b;
    }
    return { front: wall + front, rear, drift };
  }

  function run(stand: boolean): Run {
    const side = stand ? -1 : 1,
      pitch = stand ? 24 : 20,
      x = stand ? 2 : 0;
    for (let count = stand ? 8 : 10; count > 0; count--) {
      const { front, rear, drift } = corridor(x, (count * pitch) / 2, side);
      if (drift > 3.1) continue;
      // The stand's angled wire return is 6.4 m in front of row one.
      // Only the pit apron narrows when space behind the garages is tight.
      const first = stand ? front + 6.4 : Math.min(front + 6.4, rear - 9.1);
      if (first < front + 1.6 || first + (stand ? 10.2 : 8.7) > rear - 0.12)
        continue;
      return { x, z: side * first, count };
    }
    return { x, z: 0, count: 0 };
  }
  const stand = run(true),
    pits = run(false);
  const props: Prop[] = [];
  const place = (part: Part, x: number, z: number, turn = 0, scale = 1) => {
    props.push({ part, x, z, turn, scale });
  };
  const nearEdge = stand.x - 12 * stand.count;
  const farEdge = stand.x + 12 * stand.count;
  if (stand.count) {
    for (const side of [-1, 1]) {
      const x = (side < 0 ? nearEdge : farEdge) + side * 3.6;
      const zone = corridor(x, 3.2, -1);
      if (zone.rear - zone.front < 10 || zone.drift > 5) continue;
      place("Post", x, -zone.front - 3.3);
      place("Guard", x, -zone.front - 1.18);
      if (side > 0 || style.tents === 2) place("Tent", x, -zone.front - 7.1);
    }
    // A broken line of firs, sand-coloured rocks or low verge vegetation.
    const trees = Math.round((style.trees * stand.count) / 8);
    for (let i = 0; i < trees; i++) {
      const x =
        nearEdge + ((i + 0.3 + 0.4 * rand()) * (farEdge - nearEdge)) / trees;
      const depth = -stand.z + 14 + rand() * 3;
      if (corridor(x, 4.5, -1).rear > depth + 4.5)
        place("Fir", x, -depth, rand() * Math.PI * 2, 0.76 + rand() * 0.49);
    }
    for (let j = 0; j < stand.count; j++) {
      const x = nearEdge + 12 + j * 24;
      if (theme !== "city") {
        if (theme === "desert" || theme === "coast")
          place(
            "Stones",
            x + 5,
            stand.z + 3.88,
            rand() * 0.36,
            0.69 + rand() * 0.41,
          );
        for (let k = 0; k < (theme === "desert" ? 2 : 7); k++) {
          place(
            "Tussock",
            x - 9 + rand() * 17,
            // Leave room for a full-sized clump rotated across the verge.
            stand.z + 2.42 + rand() * 1.82,
            rand() * 3,
            0.66 + rand() * 0.51,
          );
        }
      }
    }
  }
  if (pits.count) {
    for (let i = 0; i < pits.count; i++) {
      const x = pits.x + (i - (pits.count - 1) / 2) * 20;
      place("PitBlock", x, pits.z, Math.PI);
      if (i % 3 === 0 && pits.z - corridor(x, 10, 1).front > 4.5)
        place("Tower", x + 8, pits.z - 2.3, Math.PI);
    }
  }
  return { name: t.data.name, theme, style, seed, stand, pits, props, wall };
}

export function colourTrim(mesh: Kit[Part], plan: CircuitPlan) {
  if (plan.name === "Spielberg") return;
  const col = mesh.geometry.getAttribute("color");
  if (!col) return;
  const paint = new T.Color(plan.style.accent);
  for (let i = 0; i < col.count; i++) {
    const r = col.getX(i),
      g = col.getY(i),
      b = col.getZ(i);
    // Only the warm seat shells, rain lip and painted garage stripes.
    if (r > 0.28 && r > g * 2.8 && b < 0.09) {
      const v = r / 0.8;
      col.setXYZ(i, paint.r * v, paint.g * v, paint.b * v);
    }
  }
  col.needsUpdate = true;
}

export function placeKit(
  parent: T.Group,
  kit: Kit,
  plan: CircuitPlan,
  tier: Level,
) {
  // Local paved pads cover the start plateau, including circuits where
  // banking elsewhere puts the background terrain several metres lower.
  const compound = new T.Group();
  compound.name = plan.name + " · paddock";
  parent.add(compound);
  function apron(
    run: Run,
    span: number,
    from: number,
    to: number,
    colour: number,
  ) {
    if (!run.count) return;
    const surface = new T.Mesh(
      new T.PlaneGeometry(span, Math.abs(to - from)),
      new T.MeshStandardMaterial({ color: colour, roughness: 0.92 }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(run.x, -0.04, (from + to) / 2);
    surface.receiveShadow = true;
    compound.add(surface);
  }
  const { stand, pits } = plan;
  apron(pits, pits.count * 20, plan.wall + 0.12, pits.z + 8.78, 0x535860);
  apron(
    stand,
    stand.count * 24 + 14,
    stand.z - 10.28,
    -plan.wall - 0.12,
    plan.style.ground,
  );
  const transform = new T.Matrix4();
  for (const part of kitParts) {
    const source = kit[part],
      objects = plan.props.filter((p) => p.part === part);
    if (!objects.length) continue;
    if (part === "PitBlock" || part === "Tent") colourTrim(source, plan);
    const instances = new T.InstancedMesh(
      source.geometry,
      source.material,
      objects.length,
    );
    instances.name = part;
    if (part === "Tussock") source.material.side = T.DoubleSide;
    if (part === "PitBlock" || part === "Post") instances.layers.enable(7);
    instances.receiveShadow = tier !== "Low";
    objects.forEach(({ x, z, turn, scale }, i) => {
      transform
        .makeRotationY(turn)
        .scale(new T.Vector3(scale, scale, scale))
        .setPosition(x, 0, z);
      instances.setMatrixAt(i, transform);
    });
    compound.add(instances);
  }
}
