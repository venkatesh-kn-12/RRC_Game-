import * as T from "three";
import shots from "./opening.json";
import { grid } from "../sim/physics";
import type { Circuit } from "../sim/tracks";
import { V, box, rod, paint, flat, vehicle } from "./model";
import { config } from "./state";
import { clamp } from "../sim/tracks";
import { audio } from "./sound";
import { podiumEffects, podiumPlaces } from "./events";
import type { Graphics } from "./graphics";
import {
  makeDriver,
  podiumPalette,
  podiumFraming,
  type CeremonyArt,
} from "./celebration";

function garageDriver(art: CeremonyArt, suit: string, trim: string) {
  const actor = makeDriver(art, suit, trim);
  const motion = (name: string) => {
    const joint = actor.bone(name);
    const neutral = joint.quaternion.clone();
    return (angle: number, lateral = 0) => {
      joint.quaternion.copy(neutral);
      joint.rotateX(angle);
      joint.rotateZ(lateral);
    };
  };
  return {
    figure: actor.figure,
    head: motion("Head"),
    arms: [motion("LeftArm"), motion("RightArm")],
    legs: [motion("LeftUpLeg"), motion("RightUpLeg")],
  };
}
export function cinematic(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  car: ReturnType<typeof vehicle>,
  track: Circuit,
  event: (name: string) => void,
  art: CeremonyArt,
) {
  const { figure, arms, legs, head } = garageDriver(
    art,
    "#192c54",
    car.paintwork.color.getStyle(),
  );
  scene.add(figure);
  const key = new T.PointLight(
    config.weather === "Sunset"
      ? 0xffbc80
      : config.weather === "Night"
        ? 0x6388ce
        : 0xe9f3ff,
    3,
    7,
  );
  key.position.set(1, 2.5, 1.3);
  scene.add(key);
  const dark = paint("#171820"),
    white = flat("#fefefe");
  const bag = new T.Group();
  scene.add(bag);
  box(bag, dark, 0, 0, 0, 0.52, 0.34, 0.35);
  rod(bag, white, [-0.14, 0.19, 0], [0.14, 0.19, 0], 0.016);
  bag.position.set(2.35, 0.19, 2.41);
  const crew = [-1, 1].map((side, i) => {
    const a = garageDriver(art, "#141b24", side < 0 ? "#17b8ca" : "#eb4024");
    scene.add(a.figure);
    a.figure.position.set(-1.42 + i * 0.28, 0, side * 1.52);
    a.figure.rotation.y = side > 0 ? 2.64 : 0.48;
    return a;
  });
  const state = grid(track);
  state.x = state.z = state.yaw = 0;
  let last = "",
    lastFoot = -1;
  const lane = paint("#424856");
  box(scene, lane, 5.55, 0, 0, 8, 0.008, 4);
  for (const side of [-1, 1])
    box(scene, white, 5.55, 0.006, side * 1.85, 8, 0.009, 0.085);
  return (time: number) => {
    const shot = shots.find((a) => a.end > time) ?? shots[shots.length - 1];
    const phase = clamp((time - shot.at) / (shot.end - shot.at), 0, 1);
    const q = phase * phase * (3 - 2 * phase);
    const coords = shot.a.map((x, i) => x + (shot.b[i] - x) * q);
    if (last !== shot.clip) {
      last = shot.clip;
      event("shot:" + last);
      audio.click(
        last === "buckle" ? 1350 : last === "visor" ? 820 : 175,
        last === "buckle" ? 0.16 : 0.055,
      );
    }
    const walk = clamp((time - 7) / 3.3, 0, 1),
      climb = clamp((time - 10.3) / 2.7, 0, 1),
      roll = clamp((time - 16.6) / 3.2, 0, 1);
    const gait = Math.sin(walk * Math.PI * 6);
    if (last === "walk" && lastFoot !== Math.floor(walk * 6)) {
      lastFoot = Math.floor(walk * 6);
      audio.click(106, 0.1);
    }
    figure.position.set(
      1.9 * (1 - walk),
      Math.abs(gait) * 0.05 + Math.sin(Math.PI * climb) * 0.82 - climb * 0.83,
      2.1 - walk - 0.99 * climb,
    );
    figure.rotation.y = -1.97 - climb * 2.74;
    figure.visible = climb < 0.98;
    head(0, 0.24 * Math.sin(Math.PI * clamp((time - 6.25) / 0.75, 0, 1)));
    legs.forEach((move, i) => {
      const sign = i ? 1 : -1;
      move(sign * gait * 0.45 - climb * 0.85);
      const reach = last === "gloves" ? 0.42 : last === "visor" ? 0.62 : 0;
      arms[i](-sign * gait * 0.36 - climb * 0.58 - reach, sign * 0.06);
      crew[i].arms[i](sign * (0.13 + Math.sin(time * 3) * 0.08 + roll * 0.64));
      crew[i].head(0, Math.sin(time * 0.73) * 0.19);
    });
    state.x = 6.5 * roll * roll;
    state.lapStart = state.tick = Math.round(time * 240);
    state.rpm = 4100 + Math.sin(time * 5) * 720 + roll * 3200;
    for (const wheel of state.wheels) wheel.spin = state.x / 0.35;
    car.pose(state, last === "breath");
    if (climb < 0.98) car.unoccupied();
    if (time >= 14.6)
      audio.update(state.rpm, roll * 5, 0, 0.04, last === "breath");
    key.intensity = shot.light;
    camera.position.set(
      coords[0],
      coords[1] + (last === "breath" ? Math.sin(time * 4) * 0.008 : 0),
      coords[2],
    );
    camera.lookAt(coords[3], coords[4], coords[5]);
    return shot;
  };
}
export function celebration(
  scene: T.Scene,
  art: CeremonyArt,
  parked: ReturnType<typeof vehicle>,
  colors: string[],
  graphics: Graphics,
) {
  const podium = art.stage;
  const places = podiumPlaces(colors);
  const counts = podiumEffects(graphics, config);
  scene.background = new T.Color("#062a22");
  const key = new T.DirectionalLight(0xfff4e6, 2.05);
  key.position.set(-3, 5, 4);
  scene.add(key, new T.HemisphereLight(0xe9f4ff, 0x7b869a, 1.05), podium);
  parked.unoccupied();
  parked.g.rotation.y = Math.PI;
  parked.g.position.set(0, 0, 2.29);
  scene.add(parked.g);
  for (let rank = 1; rank <= 3; rank++) {
    const step = podium.getObjectByName("Step" + rank);
    if (step) step.visible = rank <= places.length;
  }
  const actors = places.map(({ x, rank, color, height }) => {
    const { suit, accent } = podiumPalette(rank, color);
    const actor = makeDriver(art, suit, accent);
    actor.figure.position.set(x, height, 0);
    podium.add(actor.figure);
    const plinth = podium.getObjectByName("Step" + rank);
    plinth?.traverse((o) => {
      if (o instanceof T.Mesh && o.material.name === "Band" + rank)
        o.material.color.set(accent);
    });
    return actor;
  });
  const confetti = new T.InstancedMesh(
    new T.BoxGeometry(0.047, 0.09, 0.009),
    paint("#ffffff"),
    counts.confetti,
  );
  podium.add(confetti);
  for (let i = 0; i < counts.confetti; i++)
    confetti.setColorAt(
      i,
      new T.Color(["#ff2626", "#fecd43", "#fff", "#00acf9"][i % 4]),
    );
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.04, 0.08, 0.04),
    flat("#ffd681"),
    counts.sparks,
  );
  podium.add(sparks);
  let burst = -1;
  const mat = new T.Matrix4();
  return (time: number, camera: T.PerspectiveCamera, panel: DOMRect) => {
    const t = config.lowMotion ? 0 : time;
    const cycle = t % 2.176;
    sparks.visible = counts.sparks > 0 && t > 4;
    confetti.visible = counts.confetti > 0 && t > 4;
    if (sparks.visible && burst !== Math.floor(t / 2.176)) {
      burst = Math.floor(t / 2.176);
      audio.score?.cue("burst");
    }
    for (let i = 0; sparks.visible && i < counts.sparks; i++) {
      const a = i * 2.39996;
      mat.makeTranslation(
        (i % 2 ? 3.55 : -3.55) + Math.sin(a) * cycle,
        3.3 + Math.cos(a) * cycle - cycle * cycle * 0.57,
        -1.7,
      );
      sparks.setMatrixAt(i, mat);
    }
    if (sparks.visible) sparks.instanceMatrix.needsUpdate = true;
    // Hold the presentation pose first. Only the winner opens both arms.
    actors.forEach((a, i) => {
      const idle = 0.48 + i * 0.17 + Math.sin(t * 1.35 + i) * 0.17;
      a.pose(i === 0 && t > 2.8 ? Math.min(8.25, t - 2.8 + 0.52) : idle);
    });
    for (let i = 0; confetti.visible && i < counts.confetti; i++) {
      mat.makeRotationX(i + t * 5);
      mat.setPosition(
        Math.sin(i * 114) * 3.5,
        5 - ((t * 1.3 + i * 2.741) % 5),
        Math.cos(i * 93) * 1.8,
      );
      confetti.setMatrixAt(i, mat);
    }
    if (confetti.visible) confetti.instanceMatrix.needsUpdate = true;
    const frame = podiumFraming(innerWidth, innerHeight, panel);
    camera.position.set(0, 2.15, 14);
    camera.lookAt(0, 1.74, 0);
    camera.fov = frame.fov;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      frame.x,
      frame.y,
      innerWidth,
      innerHeight,
    );
  };
}
