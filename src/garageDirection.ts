import * as T from "three";
import shots from "./opening.json";
import { filmLens, filmStage } from "./filmStage";

export const garageSeconds = 12;
export function garageBeat(elapsed: number) {
  // Retain the original edits as source time. Playback runs on the race's presentation clock.
  const t =
    T.MathUtils.clamp(elapsed / garageSeconds, 0, 1) *
    shots[shots.length - 1].end;
  const shot = shots.find((s) => s.end > t) ?? shots[shots.length - 1];
  const u = (t - shot.at) / (shot.end - shot.at);
  return { shot, t, u, travel: shot.clip === "roll" ? 6.5 * u * u : 0 };
}

const V = T.Vector3;
const helmetPart = (o: T.Object3D) =>
  /Visor|Helmet_shell|Mirrored_visor|Shield_pivot/i.test(
    o.name + " " + o.parent?.name,
  );

function reach(
  arm: T.Bone,
  fore: T.Bone,
  hand: T.Bone,
  target: T.Vector3,
  pole: T.Vector3,
) {
  const a = arm.getWorldPosition(new V()),
    b = fore.getWorldPosition(new V());
  const length = a.distanceTo(b),
    lower = b.distanceTo(hand.getWorldPosition(new V()));
  const direction = target.clone().sub(a);
  const span = T.MathUtils.clamp(
    direction.length(),
    Math.abs(length - lower) + 0.001,
    length + lower - 0.001,
  );
  direction.normalize();
  const along = (span * span + length * length - lower * lower) / (2 * span);
  const elbow = pole
    .addScaledVector(direction, -pole.dot(direction))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, length * length - along * along)))
    .addScaledVector(direction, along)
    .add(a);
  function aim(joint: T.Bone, end: T.Bone, goal: T.Vector3) {
    const base = joint.getWorldPosition(new V());
    const delta = new T.Quaternion().setFromUnitVectors(
      end.getWorldPosition(new V()).sub(base).normalize(),
      goal.clone().sub(base).normalize(),
    );
    joint.quaternion.copy(
      joint
        .parent!.getWorldQuaternion(new T.Quaternion())
        .invert()
        .multiply(delta)
        .multiply(joint.getWorldQuaternion(new T.Quaternion())),
    );
  }
  aim(arm, fore, elbow);
  aim(fore, hand, target);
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
  const joints = new Map<string, T.Bone>();
  figure.traverse((o) => {
    if (o instanceof T.Bone) joints.set(o.name.replace(/^mixamorig:?/, ""), o);
    if (o instanceof T.SkinnedMesh) parts.push(o);
  });
  const bone = (name: string) => joints.get(name)!;
  const resting = [...joints.values()].map(
    (b) => [b, b.quaternion.clone()] as const,
  );
  const outside =
    weather === "Night"
      ? "#536cb3"
      : weather === "Sunset"
        ? "#ff9b50"
        : weather === "Rain"
          ? "#8298a8"
          : "#d2e7ff";
  const lights = filmStage(scene, carColor, outside);
  const offset = new V();
  scene.add(figure);
  return (elapsed: number) => {
    const { t, shot, u, travel } = garageBeat(elapsed);
    const q = T.MathUtils.smootherstep(u, 0, 1);
    const clip = shot.clip;
    const walk = T.MathUtils.clamp((t - 7) / 3.3, 0, 1);
    const climb = T.MathUtils.smootherstep(t, 10.3, 13);
    const seated = t >= 13;
    const step = Math.sin(walk * Math.PI * 4);
    const breath = Math.sin(t * 2.7);
    for (const [b, rest] of resting) b.quaternion.copy(rest);
    figure.position.set(
      1.6 - 1.26 * walk + travel,
      0.03 * Math.abs(step) + 0.48 * Math.sin(climb * Math.PI) - 0.82 * climb,
      2.18 - 1.05 * walk - 1.13 * climb,
    );
    figure.rotation.y = -2.29 - 0.12 * walk - 2.3 * climb;
    for (const part of parts)
      part.visible =
        (!seated || helmetPart(part)) && !/Chest_marking/.test(part.name);
    bone("Head").rotateX(0.06 * breath + 0.13 * Math.sin(Math.PI * u));
    bone("Head").rotateY(0.12 * Math.sin(t * 1.3));
    if (!seated) {
      for (const [side, name] of [
        [1, "Left"],
        [-1, "Right"],
      ] as const) {
        bone(name + "UpLeg").rotateX(step * 0.47 * side - 0.93 * climb);
        bone(name + "Leg").rotateX(
          0.35 * Math.max(0, -step * side) + 0.74 * climb,
        );
        const glove = clip === "gloves" ? Math.sin(Math.PI * u) : 0;
        const point = new V(
          side * 0.122 + 0.034 * glove,
          1.21 - 0.028 * side + 0.04 * glove,
          0.315 + 0.02 * side,
        );
        if (clip === "gloves" && side < 0) point.x += 0.075 * glove;
        if (clip === "visor") point.set(side * 0.22, 1.04, 0.145);
        if (clip === "walk")
          point.set(0.255 * side, 0.955, 0.16 * side * step + 0.065);
        if (clip === "climb") point.set(0.24 * side, 1.02 - 0.08 * climb, 0.29);
        reach(
          bone(name + "Arm"),
          bone(name + "ForeArm"),
          bone(name + "Hand"),
          figure.localToWorld(point),
          new V(side * 0.7, -1, -0.3).applyQuaternion(figure.quaternion),
        );
      }
    }
    lights(elapsed, travel, 0.7 + shot.light * 0.12);
    // Anchored shots stay centred across changing aspect ratios and paint choices.
    const anchor =
      shot.anchor === "driver"
        ? figure.position
        : offset.set(shot.anchor === "car" ? travel : 0, 0, 0);
    const fov =
      shot.fov +
      (clip === "breath" ? breath * 0.48 : trial && clip === "bag" ? -4 : 0);
    filmLens(
      camera,
      shot.a,
      shot.b,
      0.56 * u + 0.44 * q,
      fov,
      anchor.x,
      anchor.y,
      anchor.z,
    );
    return { shot, travel, seated };
  };
}
