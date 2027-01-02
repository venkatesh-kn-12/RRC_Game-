import { gantryFile, loadArt, type Level, type Report } from "./graphics";
import { prepareGantry } from "./gantry";
import { bakedTint, kerbProfile } from "./daylight";
import * as T from "three";
import { barrierOffset, type Circuit } from "../sim/tracks";

export const markerDistances = [150, 100, 50] as const;

export function brakingSection(track: Circuit) {
  if (track.data.venue?.name !== "Spielberg") return;
  const turn = track.path.findIndex((p) => p.k > 0.004) * track.spacing;
  if (turn < 160) return;
  const offset = -(track.data.width / 2 + barrierOffset(track.data) + 0.6);
  const markers = markerDistances.map((distance) => {
    const s = turn - distance;
    const p = track.at(s, offset);
    const height = track.elevation(s) - offset * Math.tan(track.bank(s));
    return { s, x: p.x, z: p.z, height, yaw: p.yaw };
  });
  return { turn, markers };
}

export async function loadBoards(
  renderer: T.WebGLRenderer,
  tier: Level,
  spielberg: boolean,
  report?: Report,
) {
  const { createLoader } = await import("./carLoader");
  const { loader, ktx } = createLoader(renderer);
  try {
    const files = ["spielberg-near.glb", "spielberg-far.glb"] as const;
    const markers = spielberg ? files.slice(tier === "Low" ? 1 : 0) : [];
    const [levels, bridge] = await Promise.all([
      Promise.all(
        markers.map(async (file) => {
          const asset = await loadArt(loader, file, report);
          const mesh = asset.scene.getObjectByName("BrakeBoard");
          if (!(mesh instanceof T.Mesh) || !mesh.material.map)
            throw Error("Missing brake board print");
          return mesh as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
        }),
      ),
      loadArt(loader, gantryFile(tier), report),
    ]);
    return { levels, gantry: prepareGantry(bridge.scene) };
  } finally {
    ktx.dispose();
  }
}

export type Boards = Awaited<ReturnType<typeof loadBoards>>;
export function placeBoards(scene: T.Scene, t: Circuit, { levels }: Boards) {
  const section = brakingSection(t);
  if (!section || !levels.length) return;
  const material = levels[0].material;
  // The three enamel faces use successive strips on one Blender sheet.
  // Hardware UVs occupy the bottom 96 texels and stay fixed across instances.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      if (uv.y < 0.905) vMapUv.y -= float(gl_InstanceID) * (304. / 1024.);`,
    );
  };
  material.customProgramCacheKey = () => "spielberg-board";
  levels[1]?.material.map?.dispose();
  levels[1]?.material.dispose();
  const group = levels.map((source, i) => {
    const batch = new T.InstancedMesh(
      source.geometry,
      material,
      section.markers.length,
    );
    batch.name = i ? "Distant brake markers" : "Brake markers";
    batch.layers.enable(7);
    for (const [j, p] of section.markers.entries()) {
      batch.setMatrixAt(
        j,
        new T.Matrix4()
          .makeRotationY(-p.yaw - Math.PI / 2)
          .setPosition(p.x, p.height, p.z),
      );
    }
    batch.computeBoundingSphere();
    scene.add(batch);
    batch.visible = i === 0;
    return batch;
  });
  return (eye: T.Vector3) => {
    const { center, radius } = group[0].boundingSphere!;
    const distance = eye.distanceTo(center) - radius;
    if (!group[1]) {
      group[0].visible = distance < 470;
      return;
    }
    const close = distance < (group[0].visible ? 115 : 98);
    group[0].visible = close;
    group[1].visible = !close && distance < 470;
  };
}

// Keep the authored braking marks local. Elsewhere, follow each layout's
// curvature with a broad rubbered line that moves outside before the apex.
export function rubberRoad(t: Circuit, turn: number | undefined, scan = false) {
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const half = t.data.width / 2,
    n = t.path.length;
  const ahead = Math.round(42 / t.spacing);
  let prev = 0,
    prevCols = 0;
  for (let i = 0; i <= n; i++) {
    const s = i * t.spacing,
      rel = turn === undefined ? 0 : s - turn;
    const local = turn !== undefined && rel >= -170 && rel <= 108;
    const cols = local ? 72 : scan ? 5 : 1;
    const p = t.get(i),
      base = positions.length / 3;
    const h = t.elevation(s),
      bank = Math.tan(t.bank(s));
    const entrance = T.MathUtils.smoothstep(rel, -160, -20),
      exit = T.MathUtils.smoothstep(rel, 36, 98);
    const lock = local
      ? T.MathUtils.smoothstep(rel, -83, -63) * (1 - T.MathUtils.smoothstep(rel, -19, 8))
      : 0;
    const line = local
      ? -3.8 + 8 * T.MathUtils.smoothstep(rel, -29, 35) - 6 * exit
      : half * 0.55 * Math.tanh(65 * (p.k - 0.5 * (t.get(i + ahead).k + t.get(i - ahead).k)));
    for (let j = 0; j <= cols; j++) {
      const u = j / cols,
        d = half * (2 * u - 1);
      positions.push(
        p.x - Math.sin(p.yaw) * d,
        h - d * bank,
        p.z + Math.cos(p.yaw) * d,
      );
      if (scan)
        uv.push((u * 2 * half) / 2.2, (i * Math.round(t.length / 2.2)) / n);
      else uv.push(u, i * 0.32);
      const x = d - line;
      const broad = Math.exp(-x * x * 0.2);
      let shade = turn === undefined ? 1 - 0.15 * broad : 1;
      if (local) {
        const pair = Math.exp(-(((Math.abs(x) - 0.82) * 2.6) ** 2));
        const groove = Math.exp(
          -(((Math.abs(x + 0.4 + 0.3 * Math.sin(rel * 0.1)) - 0.85) * 5) ** 2),
        );
        shade -= entrance * (1 - exit) * (0.2 * broad + 0.14 * pair) + 0.29 * lock * groove;
      }
      if (scan) colors.push(...bakedTint(u, shade));
      else colors.push(shade, shade, shade);
    }
    // Stitch the two changes in subdivision without T-junctions.
    if (i > 0) {
      let a = 0,
        b = 0;
      while (a < prevCols || b < cols) {
        if (
          b === cols ||
          (a < prevCols && (a + 1) * cols <= (b + 1) * prevCols)
        ) {
          indices.push(prev + a, prev + a + 1, base + b);
          a++;
        } else {
          indices.push(prev + a, base + b + 1, base + b);
          b++;
        }
      }
    }
    prev = base;
    prevCols = cols;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Repeat the rolled Blender cross-section, with hard colour boundaries at
// each painted joint. Heights are visual only and follow the existing bank.
export function rolledKerbs(t: Circuit) {
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    idx: number[] = [];
  const profile = kerbProfile;
  const red = new T.Color("#db342b"),
    white = new T.Color("#f4f1e7");
  for (const side of [-1, 1])
    for (let i = 0; i < t.path.length; i++) {
      const color = i % 2 ? white : red;
      const base = pos.length / 3;
      for (const j of [i, i + 1]) {
        const p = t.get(j),
          s = j * t.spacing,
          h = t.elevation(s),
          bank = Math.tan(t.bank(s));
        for (const [u, y] of profile) {
          const d = side * (t.data.width / 2 + t.data.kerb * u);
          pos.push(
            p.x - Math.sin(p.yaw) * d,
            h - d * bank + y,
            p.z + Math.cos(p.yaw) * d,
          );
          uv.push(d / 2.2, s / 2.2);
          colors.push(color.r, color.g, color.b);
        }
      }
      for (let j = 0; j < profile.length - 1; j++) {
        const a = base + j,
          b = a + profile.length;
        if (side > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
        else idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geom.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return geom;
}
