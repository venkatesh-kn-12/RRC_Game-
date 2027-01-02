import * as T from "three";

// Numbers are local livery choices, independent of grid order, timing and IDs.
// Assign once, so overtakes, replays and detail changes never renumber cars.
export function raceNumbers(
  count: number,
  player: number,
  random = Math.random,
) {
  const available = Array.from({ length: 90 }, (_, i) => 10 + i).filter(
    (n) => n !== 12,
  );
  return Array.from({ length: count }, (_, i) =>
    i === player
      ? 12
      : available.splice(Math.floor(random() * available.length), 1)[0],
  );
}

export function raceMarks(
  source: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
  number: number,
) {
  const material = source.material.clone();
  // Transparent coverage lets the graphic fade continuously before the
  // opponent changes to its distant mesh. The painted shell writes depth.
  material.transparent = true;
  material.depthWrite = false;
  material.side = T.FrontSide;
  material.alphaTest = 0.012;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -1;
  // Change only the two digit cells of the Blender atlas. The other vinyl
  // graphics use higher rows. Keep one shared vertex buffer for the field.
  const digits = new T.Vector2(Math.floor(number / 10) - 1, (number % 10) - 2);
  material.customProgramCacheKey = () => "rb22-vinyl";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.digitShift = { value: digits };
    shader.vertexShader =
      "uniform vec2 digitShift;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
      if (uv.y > 1. - 340./2048.) {
        vMapUv.x += (uv.x < 400./2048. ? digitShift.x : digitShift.y) * (200./2048.);
      }`,
      );
  };
  const overlay = new T.Mesh(source.geometry, material);
  overlay.name = "Race marks " + number;
  return overlay;
}
