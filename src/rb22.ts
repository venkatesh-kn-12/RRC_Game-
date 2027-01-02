import {
  defaultGraphics,
  filesFor,
  loadArt,
  type Graphics,
  type Report,
} from "./graphics";
import * as T from "three";
import { contactMap } from "./carShadow";

type Tier = Record<string, T.BufferGeometry>;
// Measured from the two sidewall planes and the tread bands of the supplied
// mesh, in metres and radians. The front camber is baked into the source.
// These are local art transforms, independent of the tyre physics setup.
export const axles = [
  { camber: 0.0375, x: 0.00045, y: -0.0002 },
  { camber: -0.0375, x: 0.00045, y: 0 },
  { camber: 0, x: -0.0003, y: -0.0002 },
  { camber: 0, x: -0.0003, y: -0.0002 },
];

// Order the unchanged player shell triangles in shallow depth bands from the
// driver's eye. The depth-only pass below reuses the same positions and faces.
function orderShell(geometry: T.BufferGeometry) {
  const p = geometry.getAttribute("position");
  const ix = geometry.index!.array;
  const bands: number[][] = Array.from({ length: 96 }, () => []);
  const rear: number[] = [];
  const bounds = new T.Box3(),
    corner = new T.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    // Preserve every triangle, but keep the rear in one contiguous range.
    if (Math.max(p.getX(ix[i]), p.getX(ix[i + 1]), p.getX(ix[i + 2])) < 0.06) {
      for (let j = 0; j < 3; j++) {
        rear.push(ix[i + j]);
        bounds.expandByPoint(corner.fromBufferAttribute(p, ix[i + j]));
      }
      continue;
    }
    const distance = Math.abs(p.getX(ix[i]) - 0.404);
    bands[Math.min(95, Math.floor(distance * 64))].push(
      ix[i],
      ix[i + 1],
      ix[i + 2],
    );
  }
  let offset = 0;
  for (const band of bands) {
    ix.set(band, offset);
    offset += band.length;
  }
  ix.set(rear, offset);
  geometry.userData.rear = { bounds, offset };
}

// Test the camera plane in chassis coordinates. Unlike a fixed cut,
// this also handles changing camera pitch, replays and off-axis views.
export function shellCount(geometry: T.BufferGeometry, eye: T.Matrix4) {
  const { bounds, offset } = geometry.userData.rear;
  const e = eye.elements;
  // The camera looks down negative Z. Use the minimum view-space Z to
  // prove that the entire rear box is behind the eye.
  const minZ =
    e[14] +
    e[2] * (e[2] > 0 ? bounds.min.x : bounds.max.x) +
    e[6] * (e[6] > 0 ? bounds.min.y : bounds.max.y) +
    e[10] * (e[10] > 0 ? bounds.min.z : bounds.max.z);
  return minZ > 0 ? offset : geometry.index!.count;
}

// Only the painted shoulders and halo near the driver are worth a second
// draw. The regular colour pass still draws the complete high-detail shell.
export function cockpitDepth(shell: T.BufferGeometry) {
  const p = shell.getAttribute("position");
  const surface = shell.getAttribute("surface");
  const ix = shell.index!.array;
  const front: number[] = [];
  for (let i = 0; i < ix.length; i += 3) {
    const k = ix[i],
      id = surface.getX(k),
      x = p.getX(k);
    if ((id === 1 || id === 3) && x > 0.38 && x < 1.25 && p.getY(k) > 0.56)
      front.push(k, ix[i + 1], ix[i + 2]);
  }
  const depth = new T.BufferGeometry();
  depth.setAttribute("position", p);
  depth.setIndex(front);
  return depth;
}

// Keep the Blender pivot of each part in local space. The existing animation
// rig supplies its transform. Batch material groups once per part and LOD.
export function geometryTier(scene: T.Group, level: number) {
  const tier: Tier = {};
  for (const part of scene.children) {
    if (!part.name.startsWith("RB_")) continue;
    const name = part.name.slice(3);
    if (level && !/^(shell|wing|steer|rotor[0-3])$/.test(name)) continue;
    const pieces: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
    part.traverse((child) => {
      if (child instanceof T.Mesh) pieces.push(child);
    });
    const count = pieces.reduce(
      (n, p) => n + p.geometry.attributes.position.count,
      0,
    );
    const position = new T.BufferAttribute(new Float32Array(count * 3), 3);
    const normal = new T.BufferAttribute(new Int16Array(count * 3), 3, true);
    const uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
    const tag = new T.BufferAttribute(new Uint8Array(count * 2), 2);
    const indices: number[] = [];
    const rotor = name.startsWith("rotor"),
      slot = rotor ? Number(name.at(-1)) : 0;
    let offset = 0;
    for (const piece of pieces) {
      const id = Number(/^S(\d+)_/.exec(piece.material.name)?.[1]);
      if (!Number.isInteger(id))
        throw Error("Unknown RB22 material " + piece.material.name);
      const { position: p, normal: n, uv: tex } = piece.geometry.attributes;
      for (let i = 0; i < p.count; i++) {
        const k = offset + i;
        position.setXYZ(k, p.getX(i), p.getY(i), p.getZ(i));
        normal.setXYZ(k, n.getX(i), n.getY(i), n.getZ(i));
        tag.setXY(k, id, slot);
        if (tex) uv.setXY(k, tex.getX(i), tex.getY(i));
        if (name === "mirror") {
          const z = p.getZ(i);
          const u = (Math.abs(z) - 0.488) / 0.187;
          uv.setXY(k, z > 0 ? u : 1 - u, (p.getY(i) - 0.742) / 0.05);
        }
      }
      for (const i of piece.geometry.index!.array) indices.push(offset + i);
      offset += p.count;
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", position);
    geometry.setAttribute("normal", normal);
    geometry.setAttribute("surface", tag);
    geometry.setAttribute("uv", uv);
    geometry.setIndex(indices);
    if (rotor) {
      const { camber, x, y } = axles[slot];
      geometry.translate(-x, -y, 0).rotateX(-camber);
    }
    if (level === 0 && name === "shell") orderShell(geometry);
    geometry.computeBoundingSphere();
    geometry.name = "RB22/" + level + "/" + name;
    tier[name] = geometry;
  }
  return tier;
}

export async function loadCars(
  renderer: T.WebGLRenderer,
  graphics: Graphics = defaultGraphics,
  report?: Report,
  solo = false,
) {
  const { createLoader } = await import("./carLoader");
  const { loader, ktx } = createLoader(renderer);
  try {
    const files = filesFor(graphics.tier, false, false, solo, false).filter(
      (f) => f !== "rb22-equipment.glb",
    );
    const maps = new Map<string, T.Texture>();
    const [equipment, tiers] = await Promise.all([
      loadArt(loader, "rb22-equipment.glb", report),
      Promise.all(
        files.map(async (file) => {
          const level = Number(file[5]);
          const { scene } = await loadArt(loader, file, report);
          if (level === 0)
            scene.traverse((o) => {
              if (o instanceof T.Mesh && o.material.map)
                maps.set(o.material.name, o.material.map);
            });
          return geometryTier(scene, level);
        }),
      ),
    ]);
    const gear = (name: string) => {
      const part = equipment.scene.getObjectByName(name);
      if (!(part instanceof T.Mesh))
        throw Error("Missing RB22 component " + name);
      if (part.material.map)
        part.material.map.anisotropy = Math.min(
          8,
          renderer.capabilities.getMaxAnisotropy(),
        );
      return part as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    };
    const get = (name: string) => {
      const tex = maps.get(name);
      if (!tex) throw Error("Missing RB22 texture " + name);
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return tex;
    };
    return {
      tiers,
      graphics,
      contact: contactMap(tiers[0], axles),
      parts: {
        marks: gear("RaceMarks"),
        panel: gear("WheelTrim"),
        screen: gear("WheelDisplay"),
        gloves: gear("Gauntlets"),
      },
      paint: get("S01_Paint"),
      carbon: get("S00_Carbon"),
      rubber: get("S04_Sidewall"),
    };
  } finally {
    ktx.dispose();
  }
}
// Contiguous pixel intervals give adjacent tiers complementary coverage.
export function lodMix(distance: number) {
  const ramp = (a: number, b: number) => T.MathUtils.smoothstep(distance, a, b);
  return [1 - ramp(14, 22), 1 - ramp(44, 64), 1 - ramp(242, 275)];
}
