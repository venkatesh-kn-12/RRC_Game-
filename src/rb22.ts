import * as T from "three";

type Tier = Record<string, T.BufferGeometry>;
interface Section {
  level: number;
  name: string;
  count: number;
  indices: number;
}

// Decode the offline mesh pack once. All cars share these immutable buffers.
export function unpack(bytes: ArrayBuffer) {
  const size = new DataView(bytes).getUint32(0, true);
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 4, size)),
  );
  if (header.version !== 1) throw Error("Unsupported RB22 mesh pack");
  let offset = (size + 7) & ~3;
  const levels: Tier[] = [{}, {}, {}, {}];
  for (const { level, name, count, indices } of header.sections as Section[]) {
    const geometry = new T.BufferGeometry();
    const points = new Int16Array(bytes, offset, count * 3);
    const position = new T.BufferAttribute(
      Float32Array.from(points, (n) => n / 10000),
      3,
    );
    geometry.setAttribute("position", position);
    offset += (points.byteLength + 3) & ~3;
    const normals = new Int8Array(bytes, offset, count * 3);
    geometry.setAttribute("normal", new T.BufferAttribute(normals, 3, true));
    offset += (normals.byteLength + 3) & ~3;
    geometry.setAttribute(
      "surface",
      new T.BufferAttribute(new Uint8Array(bytes, offset, count), 1),
    );
    offset += (count + 3) & ~3;
    const index = new (count > 65535 ? Uint32Array : Uint16Array)(
      bytes,
      offset,
      indices,
    );
    geometry.setIndex(new T.BufferAttribute(index, 1));
    offset += (index.byteLength + 3) & ~3;
    if (name === "mirror") {
      const uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
      for (let i = 0; i < count; i++)
        uv.setXY(
          i,
          ((Math.abs(position.getZ(i)) - 0.488) / 0.187) *
            (position.getZ(i) > 0 ? 1 : -1) +
            (position.getZ(i) > 0 ? 0 : 1),
          (position.getY(i) - 0.742) / 0.05,
        );
      geometry.setAttribute("uv", uv);
    }
    geometry.computeBoundingSphere();
    geometry.name = "RB22/" + level + "/" + name;
    levels[level][name] = geometry;
  }
  if (offset !== bytes.byteLength) throw Error("Incomplete RB22 pack");
  return levels;
}

let pending: Promise<Tier[]> | undefined;
export function loadCars() {
  pending ??= fetch("/models/rb22.bin")
    .then(async (res) => {
      if (!res.ok || !res.body) throw Error("Missing RB22 pack");
      const stream = res.body.pipeThrough(new DecompressionStream("gzip"));
      return unpack(await new Response(stream).arrayBuffer());
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    });
  return pending;
}

// Contiguous pixel intervals give adjacent tiers complementary coverage.
export function lodMix(distance: number) {
  const ramp = (a: number, b: number) => T.MathUtils.smoothstep(distance, a, b);
  return [1 - ramp(14, 22), 1 - ramp(44, 64), 1 - ramp(242, 275)];
}
