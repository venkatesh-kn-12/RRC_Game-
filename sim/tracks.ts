import { sin, cos, atan, atan2, hypot } from "./math";
import venues from "./venues.json";
export type Point = [number, number];
export type Layout = {
  name: string;
  type: string;
  points: Point[];
  width: number;
  kerb: number;
  checkpoints: number[];
  surface: "tarmac" | "wet";
  start: number;
  venue?: Omit<(typeof venues)[number], "line">;
};
export const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, x));
export const mod = (x: number, n: number) => ((x % n) + n) % n;
export const angle = (a: number) => mod(a + Math.PI, Math.PI * 2) - Math.PI;
export function layout(
  name: string,
  type: string,
  points: Point[],
  width = 16,
): Layout {
  return {
    name,
    type,
    points,
    width,
    kerb: 1.1,
    checkpoints: [1 / 3, 2 / 3],
    surface: "tarmac",
    start: 0,
  };
}
export const tracks = [
  layout("Sierra Crest", "Mixed", [
    [0, 0],
    [240, 0],
    [430, -22],
    [555, -138],
    [515, -238],
    [350, -214],
    [260, -290],
    [160, -420],
    [30, -396],
    [20, -270],
    [-84, -195],
    [-230, -214],
    [-340, -122],
    [-280, -20],
    [-155, 0],
  ]),
  layout("Solara Bay", "Fast", [
    [0, 0],
    [315, 0],
    [580, 30],
    [760, 180],
    [690, 340],
    [540, 390],
    [200, 330],
    [110, 420],
    [-20, 470],
    [-340, 260],
    [-350, 80],
    [-205, 5],
  ]),
  layout("Kestrel Pass", "Technical", [
    [0, 0],
    [135, 0],
    [260, -70],
    [210, -145],
    [70, -155],
    [65, -230],
    [265, -315],
    [170, -430],
    [50, -372],
    [-30, -440],
    [-180, -428],
    [-235, -350],
    [-140, -222],
    [-200, -110],
    [-160, -15],
  ]),
  layout("Alto Verde", "Fast", [
    [0, 0],
    [220, 0],
    [470, -50],
    [530, -270],
    [440, -470],
    [285, -520],
    [116, -372],
    [-200, -262],
    [-480, -225],
    [-530, -155],
    [-395, -40],
    [-240, -5],
  ]),
  layout("Copper Ridge", "Technical", [
    [0, 0],
    [145, 0],
    [260, 75],
    [170, 180],
    [255, 270],
    [400, 240],
    [422, 375],
    [275, 445],
    [60, 410],
    [-25, 305],
    [10, 175],
    [-180, 120],
    [-200, 15],
  ]),
  layout("Port Azura", "Mixed", [
    [0, 0],
    [255, 0],
    [350, 110],
    [270, 260],
    [70, 330],
    [-40, 480],
    [-162, 420],
    [-105, 260],
    [-285, 218],
    [-415, 290],
    [-460, 125],
    [-310, 30],
    [-178, 0],
  ]),
];
for (const i of [2, 4, 5])
  tracks[i].points = tracks[i].points.map(([x, z]) => [
    x * (i === 5 ? 1.42 : 1.28),
    z * (i === 5 ? 1.42 : 1.28),
  ]);
// Original park, mountain and street layouts inspired by real circuit types.
const road = (name: string, points: Point[], scale: number) =>
  layout(
    name,
    "World",
    points.map(([x, z]) => [x * scale, z * scale]),
    17,
  );
tracks.push(
  road(
    "Parco Rosso",
    [
      [0, 0],
      [440, 0],
      [825, 0],
      [926, 36],
      [1028, -16],
      [1370, -84],
      [1580, -232],
      [1610, -418],
      [1520, -568],
      [1470, -792],
      [1324, -933],
      [1110, -919],
      [1052, -801],
      [946, -539],
      [861, -447],
      [479, -444],
      [267, -445],
      [167, -502],
      [62, -472],
      [-407, -442],
      [-578, -396],
      [-665, -276],
      [-648, -137],
      [-476, -26],
      [-325, 0],
    ],
    0.91,
  ),
  road(
    "Summit Ring",
    [
      [0, 0],
      [395, 0],
      [528, -66],
      [555, -273],
      [662, -552],
      [761, -900],
      [722, -1066],
      [577, -1096],
      [205, -934],
      [-196, -765],
      [-337, -644],
      [-312, -529],
      [-136, -502],
      [-65, -401],
      [-167, -285],
      [-479, -291],
      [-567, -167],
      [-476, -20],
      [-229, 0],
    ],
    1.12,
  ),
  road(
    "Harbour Lights",
    [
      [0, 0],
      [367, 0],
      [582, 81],
      [562, 244],
      [363, 305],
      [397, 426],
      [625, 473],
      [741, 608],
      [658, 724],
      [345, 733],
      [196, 611],
      [-50, 565],
      [-162, 447],
      [-335, 482],
      [-529, 440],
      [-658, 260],
      [-545, 127],
      [-304, 82],
      [-217, 3],
    ],
    1.38,
  ),
);
function oval(name: string, r: number, l: number) {
  const pts: Point[] = [[0, 0]],
    a = l / 2;
  const count = Math.ceil(a / (r * 0.45));
  for (let i = 1; i <= count; i++) pts.push([(a * i) / count, 0]);
  for (let i = 1; i <= 8; i++)
    pts.push([
      a + r * sin((i * Math.PI) / 8),
      r * (1 - cos((i * Math.PI) / 8)),
    ]);
  for (let i = 1; i <= count * 2; i++) pts.push([a - (a * i) / count, 2 * r]);
  for (let i = 1; i <= 8; i++)
    pts.push([
      -a - r * sin((i * Math.PI) / 8),
      r * (1 + cos((i * Math.PI) / 8)),
    ]);
  for (let i = 1; i < count; i++) pts.push([-a + (a * i) / count, 0]);
  return layout(name, "Oval", pts, 19);
}
tracks.push(
  oval("Short Oval", 82, 315),
  oval("Medium Oval", 153, 580),
  oval("Long Oval", 250, 1090),
);
export const realStart = tracks.length;
// CC BY 4.0 adaptations of julesr0y's layouts and F1DB facts. See ASSETS.md.
// Six base-36 characters per point encode signed centimetre deltas.
for (const { line, ...venue } of venues) {
  const points: Point[] = [];
  let x = 0,
    z = 0;
  for (let i = 0; i < line.length; i += 6) {
    x += parseInt(line.slice(i, i + 3), 36) - 2000;
    z += parseInt(line.slice(i + 3, i + 6), 36) - 2000;
    points.push([x / 100, z / 100]);
  }
  const width =
    venue.name === "Monaco"
      ? 10
      : [
            "Baku",
            "Singapore",
            "Montréal",
            "Jeddah",
            "Madrid",
            "Las Vegas",
          ].includes(venue.name)
        ? 12
        : 14;
  tracks.push({ ...layout(venue.name, "Real", points, width), venue });
}
export const realEnd = tracks.length;
export const barrierOffset = (data: Layout) =>
  data.type === "Oval"
    ? 1.15
    : data.venue
      ? data.width === 10
        ? 1.9
        : 2.6
      : 6;
export type Sample = { x: number; z: number; yaw: number; k: number };
export class Circuit {
  length = 0;
  path: Sample[] = [];
  spacing: number;
  constructor(public data: Layout) {
    const pts = data.points,
      n = pts.length;
    const raw: Point[] = [];
    const len: number[] = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map(
        (j) => pts[mod(i + j + data.start, n)],
      );
      const samples = data.venue ? 6 : 80;
      for (let j = 0; j < samples; j++) {
        const t = j / samples;
        const p = [0, 1].map(
          (q) =>
            b[q] +
            0.5 *
              t *
              (c[q] -
                a[q] +
                t *
                  (2 * a[q] -
                    5 * b[q] +
                    4 * c[q] -
                    d[q] +
                    t * (3 * (b[q] - c[q]) + d[q] - a[q]))),
        ) as Point;
        const last = raw.at(-1);
        if (last) this.length += hypot(p[0] - last[0], p[1] - last[1]);
        raw.push(p);
        len.push(this.length);
      }
    }
    this.length += hypot(
      raw[0][0] - raw.at(-1)![0],
      raw[0][1] - raw.at(-1)![1],
    );
    raw.push(raw[0]);
    len.push(this.length);
    if (data.venue) {
      const scale = data.venue.metres / this.length;
      for (let i = 0; i < raw.length; i++) {
        raw[i] = [raw[i][0] * scale, raw[i][1] * scale];
        len[i] *= scale;
      }
      this.length = data.venue.metres;
    }
    const count = Math.ceil(this.length / 4);
    this.spacing = this.length / count;
    for (let i = 0, j = 1; i < count; i++) {
      const s = i * this.spacing;
      while (len[j] < s) j++;
      const a = raw[j - 1],
        b = raw[j],
        f = (s - len[j - 1]) / (len[j] - len[j - 1] || 1);
      this.path.push({
        x: a[0] + f * (b[0] - a[0]),
        z: a[1] + f * (b[1] - a[1]),
        yaw: 0,
        k: 0,
      });
    }
    this.path.forEach((p, i) => {
      const a = this.get(i - 1),
        b = this.get(i + 1);
      p.yaw = atan2(b.z - a.z, b.x - a.x);
    });
    this.path.forEach(
      (p, i) =>
        (p.k =
          angle(this.get(i + 2).yaw - this.get(i - 2).yaw) /
          (4 * this.spacing)),
    );
  }
  get(i: number) {
    return this.path[mod(i, this.path.length)];
  }
  at(s: number, d = 0) {
    const v = s / this.spacing,
      i = Math.floor(v),
      a = this.get(i),
      b = this.get(i + 1),
      t = v - i;
    const yaw = a.yaw + angle(b.yaw - a.yaw) * t;
    return {
      x: a.x + t * (b.x - a.x) - sin(yaw) * d,
      z: a.z + t * (b.z - a.z) + cos(yaw) * d,
      yaw,
      k: a.k,
    };
  }
  bank(s: number) {
    if (this.data.name === "Zandvoort" && this.data.venue) {
      const a = mod(s, this.length);
      if (a > 700 && a < 1060)
        return -0.332 * sin(((a - 700) * Math.PI) / 360) ** 2;
      if (a > 3540 && a < 4080)
        return 0.314 * sin(((a - 3540) * Math.PI) / 540) ** 2;
    }
    if (this.data.type !== "Oval") return 0;
    let curvature = 0;
    for (let i = -10; i <= 10; i++)
      curvature += this.get(Math.round(s / this.spacing) + i).k;
    return clamp((curvature * 250) / 21, 0, 1) * 0.205;
  }
  elevation(s: number) {
    if (this.data.venue) {
      const heights = this.data.venue.heights;
      const d = mod(s, this.length);
      if (d < 115 || this.length - d < 115) return 0;
      const q = ((d - 115) / (this.length - 230)) * (heights.length - 1);
      const i = Math.floor(q),
        f = q - i;
      return heights[i] + (heights[i + 1] - heights[i]) * f * f * (3 - 2 * f);
    }
    if (
      this.length < 1600 ||
      this.data.type === "Oval" ||
      this.data.type === "Test"
    )
      return 0;
    const d = mod(s, this.length);
    if (d > 111 && d < 685) return 22 * sin(((d - 111) * Math.PI) / 574) ** 2;
    const u = (d - this.length * 0.52) / (this.length * 0.32);
    return u > 0 && u < 1 ? 17 * sin(Math.PI * u) ** 2 : 0;
  }
  project(x: number, z: number, s: number) {
    let best = Infinity,
      j = 0;
    for (
      let i = Math.round(s / this.spacing) - 3;
      i <= Math.round(s / this.spacing) + 3;
      i++
    ) {
      const p = this.get(i),
        v = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (v < best) {
        best = v;
        j = i;
      }
    }
    const p = this.get(j),
      cs = cos(p.yaw),
      sn = sin(p.yaw);
    return {
      s: j * this.spacing + (x - p.x) * cs + (z - p.z) * sn,
      d: (z - p.z) * cs - (x - p.x) * sn,
      yaw: p.yaw,
      k: p.k,
    };
  }
}
export function validate(data: Layout): Circuit {
  if (
    !data ||
    typeof data.name !== "string" ||
    !/^[- A-Za-z0-9]{1,26}$/.test(data.name) ||
    !Array.isArray(data.points) ||
    data.points.length < 5 ||
    data.points.length > 48 ||
    !data.points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((v) => Number.isFinite(v) && Math.abs(v) <= 1500),
    ) ||
    !Number.isInteger(data.start) ||
    data.start < 0 ||
    data.start >= data.points.length ||
    !Number.isFinite(data.width) ||
    data.width < 10 ||
    data.width > 24 ||
    !Number.isFinite(data.kerb) ||
    data.kerb < 0 ||
    data.kerb > 2 ||
    !["wet", "tarmac"].includes(data.surface) ||
    !Array.isArray(data.checkpoints) ||
    data.checkpoints.length < 1 ||
    data.checkpoints.length > 8 ||
    !data.checkpoints.every(
      (c, i) =>
        Number.isFinite(c) &&
        c > (data.checkpoints[i - 1] || 0) + 0.03 &&
        c < 0.97,
    )
  )
    throw Error(
      "Choose a name, 5–48 points, a valid start, width and ordered checkpoints.",
    );
  const track = new Circuit({
    ...data,
    type: tracks.includes(data) ? data.type : "Custom",
    venue: undefined,
  });
  if (track.length < 400 || track.length > 6000)
    throw Error("Keep the length between 400 m and 6 km.");
  for (let i = 0; i < track.path.length; i++) {
    const a = track.get(i);
    if (Math.abs(a.k) > 1 / 24)
      throw Error(
        "Open the tight bend near " +
          Math.round(i * track.spacing) +
          " m. Minimum radius is 24 m.",
      );
    for (let j = i + 16; j < track.path.length + i - 15; j++) {
      const b = track.get(j);
      if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 < (data.width + 14) ** 2)
        throw Error(
          "Separate crossing or overlapping sections near " +
            Math.round(i * track.spacing) +
            " m.",
        );
    }
  }
  return track;
}
