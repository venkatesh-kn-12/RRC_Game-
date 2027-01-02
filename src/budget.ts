import * as T from "three";
// Estimate texture storage for unique colour maps, including generated mipmaps.
// The canvas backbuffer, MSAA/depth and browser caches are outside this budget.
export function textureBudget(...scenes: T.Scene[]) {
  const textures = new Set<T.Texture>();
  for (const scene of scenes) {
    if (scene.environment) textures.add(scene.environment);
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh || obj instanceof T.Points)) return;
      for (const m of Array.isArray(obj.material)
        ? obj.material
        : [obj.material]) {
        for (const property of Object.values(m))
          if (property instanceof T.Texture) textures.add(property);
        if (m.userData.carMaps)
          for (const t of m.userData.carMaps) textures.add(t);
        if (m.uniforms?.panorama) textures.add(m.uniforms.panorama.value);
        if (m.uniforms?.clouds) textures.add(m.uniforms.clouds.value);
      }
    });
  }
  let bytes = 0;
  for (const t of textures) {
    if (t instanceof T.CompressedTexture && t.mipmaps?.length) {
      for (const level of t.mipmaps) bytes += level.data.byteLength;
      continue;
    }
    const pixels = (t.image?.width || 0) * (t.image?.height || 0);
    bytes +=
      pixels *
      (t.type === T.HalfFloatType ? 8 : t.type === T.FloatType ? 16 : 4) *
      (t.generateMipmaps ? 4 / 3 : 1);
  }
  return Math.ceil(bytes / 1048576);
}
