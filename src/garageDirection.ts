import * as T from "three";
import shots from "./opening.json";
import { filmLens, filmStage } from "./filmStage";

export const garageSeconds = shots[shots.length - 1].end;
export function garageBeat(elapsed: number) {
  const t = T.MathUtils.clamp(elapsed, 0, garageSeconds);
  const shot = shots.find((s) => s.end > t) ?? shots[shots.length - 1];
  const u = (t - shot.at) / (shot.end - shot.at);
  return { shot, t, u, travel: shot.clip === "roll" ? 8.6 * u * u : 0 };
}

export function garageDirection(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  figure: T.Object3D,
  carColor: T.Color,
  weather: string,
  trial: boolean,
) {
  const parts: T.SkinnedMesh[] = [];
  let head!: T.Bone;
  figure.traverse((o) => {
    if (o instanceof T.Bone && /Head$/.test(o.name)) head = o;
    if (o instanceof T.SkinnedMesh) parts.push(o);
  });
  const rest = head.quaternion.clone();
  const outside =
    weather === "Night" ? "#536cb3" :
    weather === "Sunset" ? "#ff9b50" :
    weather === "Rain" ? "#8298a8" : "#d2e7ff";
  const lights = filmStage(scene, carColor, outside);
  scene.add(figure);
  return (elapsed: number) => {
    const { shot, u, travel } = garageBeat(elapsed);
    const q = T.MathUtils.smootherstep(u, 0, 1);
    const visor = shot.clip === "visor";
    // Cut away to the wheel. The two poses are never interpolated.
    const seated = shot.clip === "ignition" || shot.clip === "roll";
    figure.visible = visor || seated;
    figure.position.set(seated ? 0.34 + travel : 1.6, seated ? -0.82 : 0, seated ? 0 : 2.18);
    figure.rotation.y = seated ? Math.PI / 2 : 0.54;
    for (const part of parts) {
      const name = part.name + " " + part.parent?.name;
      part.visible = !/Chest_marking/.test(name) &&
        (!seated || /Visor|Helmet_shell|Mirrored_visor|Shield_pivot/i.test(name));
    }
    head.quaternion.copy(rest);
    head.rotateY(visor ? 0.24 * q : 0);
    head.rotateX(visor ? 0.05 * Math.sin(u * Math.PI) : 0);
    lights(elapsed * 0.32, travel, 0.7 + shot.light * 0.12);
    const fov = visor ? 19 : shot.clip === "crowd" ? 31 :
      shot.clip === "garage" ? (trial ? 23 : 24) : 30;
    // Frame the entire car on narrow screens. Macro inserts keep a tight crop.
    const full = shot.clip === "roll" || shot.clip === "ignition";
    const detail = shot.clip === "crowd" && camera.aspect < 1;
    filmLens(camera, shot.a, shot.b, q,
      fov + (full && camera.aspect < 1 ? 12 : 0),
      visor ? figure.position.x : detail ? 0.36 : travel, 0, visor ? figure.position.z : 0);
    return { shot, travel, seated };
  };
}
