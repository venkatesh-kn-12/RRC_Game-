import * as T from "three";
import settings from "../sim/car.json";

// Layer 7 holds fixed scenery. Only the map refreshed every frame should
// contain moving cars, otherwise the far pass leaves shadows behind at speed.
export const carCasterLayer = 8;
export function castsCarShadow(part: string) {
  return part === "shell" || part === "wing" || part.startsWith("rotor");
}

export function wheelCentre(i: number) {
  return new T.Vector3(
    (i < 2 ? 1 - settings.front : -settings.front) * settings.wheelbase,
    0.354,
    ((i % 2 ? 1 : -1) * settings.track) / 2,
  );
}

const width = 256, height = 128, pixelsPerMetre = 40;

// Project the actual underside once per loaded pack. This soft, local
// occlusion remains when dynamic lighting is off. A texture row runs
// towards -Z after rotating the plane onto the road.
export function contactMap(
  tier: Record<string, T.BufferGeometry>,
  axles: { x: number; y: number; camber: number }[],
) {
  const coverage = new Float32Array(width * height);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (const [name, geometry] of Object.entries(tier)) {
    if (!castsCarShadow(name)) continue;
    const wheel = name.startsWith("rotor") ? Number(name.at(-1)) : -1;
    const transform = new T.Matrix4();
    if (wheel >= 0) {
      const { x, y, camber } = axles[wheel];
      const centre = wheelCentre(wheel);
      transform.makeRotationX(camber).setPosition(centre.x + x, centre.y + y, centre.z);
    }
    const positions = geometry.getAttribute("position");
    const indices = geometry.index!.array;
    function project(point: T.Vector3, index: number) {
      point.fromBufferAttribute(positions, index).applyMatrix4(transform);
      point.x = width / 2 - 0.5 + point.x * pixelsPerMetre;
      point.z = height / 2 - 0.5 - point.z * pixelsPerMetre;
    }
    for (let i = 0; i < indices.length; i += 3) {
      project(a, indices[i]);
      project(b, indices[i + 1]);
      project(c, indices[i + 2]);
      if (Math.min(a.y, b.y, c.y) > 0.65) continue;
      const bx = b.x - a.x, bz = b.z - a.z, cx = c.x - a.x, cz = c.z - a.z;
      const area = bx * cz - cx * bz;
      if (Math.abs(area) < 1e-6) continue;
      const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
      const right = Math.min(width - 1, Math.max(a.x, b.x, c.x));
      const top = Math.max(0, Math.ceil(Math.min(a.z, b.z, c.z)));
      const bottom = Math.min(height - 1, Math.max(a.z, b.z, c.z));
      for (let z = top; z <= bottom; z++) {
        for (let x = left; x <= right; x++) {
          const u = ((x - a.x) * cz - (z - a.z) * cx) / area;
          const v = (bx * (z - a.z) - bz * (x - a.x)) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const gap = a.y + u * (b.y - a.y) + v * (c.y - a.y);
          const pixel = z * width + x;
          coverage[pixel] = Math.max(coverage[pixel], Math.exp(-3.2 * Math.max(0, gap)));
        }
      }
    }
  }
  // Two separable box filters soften the silhouette without filling the
  // gaps around the nose and suspension. The padded border stays clear.
  const scratch = new Float32Array(coverage.length);
  for (const radius of [2, 3]) {
    const count = radius * 2 + 1;
    for (let i = radius; i < coverage.length - radius; i++) {
      let sum = 0;
      for (let j = -radius; j <= radius; j++) sum += coverage[i + j];
      scratch[i] = sum / count;
    }
    for (let i = radius * width; i < coverage.length - radius * width; i++) {
      let sum = 0;
      for (let j = -radius; j <= radius; j++) sum += scratch[i + j * width];
      coverage[i] = sum / count;
    }
  }
  const data = new Uint8Array(coverage.length * 4);
  for (let i = 0; i < coverage.length; i++)
    data[4 * i + 3] = Math.round(234 * coverage[i]);
  const map = new T.DataTexture(data, width, height);
  map.name = "RB22 ground contact";
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function contactShadow(map: T.DataTexture) {
  const shade = new T.Mesh(
    new T.PlaneGeometry(width / pixelsPerMetre, height / pixelsPerMetre),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  shade.name = map.name;
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.022;
  return shade;
}
