import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { celebrationFiles, loadArt, type Level, type Report } from "./graphics";

export async function loadCeremony(
  renderer: T.WebGLRenderer,
  tier: Level,
  report?: Report,
) {
  const { createLoader } = await import("./carLoader");
  const { loader, ktx } = createLoader(renderer);
  try {
    const [driver, stage] = await Promise.all(
      celebrationFiles(tier).map((f) => loadArt(loader, f, report)),
    );
    const clip = driver.animations[0];
    if (!clip || !stage.scene.getObjectByName("Step1"))
      throw new Error("Incomplete podium assets");
    return { driver: driver.scene, clip, stage: stage.scene };
  } finally {
    ktx.dispose();
  }
}
export type CeremonyArt = Awaited<ReturnType<typeof loadCeremony>>;

// The reference separates a navy winner from graphite on the left and red
// on the right. The race colour is carried by the winner's trim and car.
export function podiumPalette(rank: number, car: string) {
  if (rank === 1) return { suit: "#192c54", accent: car };
  if (rank === 2) return { suit: "#10151d", accent: "#15cce0" };
  return { suit: "#dc2018", accent: "#171d2a" };
}

export function makeDriver(art: CeremonyArt, suit: string, accent: string) {
  const figure = clone(art.driver);
  const materials = new Map<T.Material, T.MeshStandardMaterial>();
  const bones = new Map<string, T.Bone>();
  figure.traverse((o) => {
    if (o instanceof T.Bone) bones.set(o.name.replace(/^mixamorig:?/, ""), o);
    if (!(o instanceof T.SkinnedMesh)) return;
    // The victory pose extends beyond the arms-down bind bounds.
    o.frustumCulled = false;
    const src = o.material as T.MeshStandardMaterial;
    const shade =
      src.name === "Race twill"
        ? suit
        : src.name === "Team panels" || src.name === "Team enamel"
          ? accent
          : undefined;
    if (!shade) return;
    let m = materials.get(src);
    if (!m) {
      m = src.clone();
      m.color.set(shade);
      materials.set(src, m);
    }
    o.material = m;
  });
  const mixer = new T.AnimationMixer(figure);
  const action = mixer.clipAction(art.clip);
  action.setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  // The retargeted garment, helmet and gloves share one closed rig.
  function pose(seconds: number) {
    mixer.setTime(Math.min(seconds, art.clip.duration - 0.01));
  }
  function bone(name: string) {
    const b = bones.get(name);
    if (!b) throw Error("Missing driver joint " + name);
    return b;
  }
  pose(0.55);
  return { figure, pose, bone };
}

export function podiumFraming(
  width: number,
  height: number,
  panel: { left: number; top: number },
) {
  const portrait = height > width;
  const w = portrait ? width : Math.max(1, panel.left);
  const h = portrait ? Math.max(1, panel.top) : height;
  // The parked car is 2.29 m closer than the rostrum. Allow the full wing
  // span and the front tyre contact patches within the unobscured region.
  const span = Math.max((4.65 * height) / h, (8.35 * height) / w);
  return {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    fov: T.MathUtils.radToDeg(2 * Math.atan(span / 28)),
  };
}
