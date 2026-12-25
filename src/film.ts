import * as T from "three";
import shots from "./opening.json";
import { grid } from "../sim/physics";
import type { Circuit } from "../sim/tracks";
import {
  V,
  box,
  ball,
  rod,
  paint,
  flat,
  mesh,
  decal,
  vehicle,
  batch,
} from "./model";
import { teams, config } from "./state";
import { clamp } from "../sim/tracks";
import { audio } from "./sound";
function driver(color: string) {
  const figure = new T.Group(),
    helmet = new T.Bone(),
    suit = paint(color),
    black = paint("#15161d"),
    white = flat("#f6f7ff");
  const arms: T.Bone[] = [],
    legs: T.Bone[] = [];
  rod(figure, suit, [0, 0.85, 0], [0, 1.47, 0], 0.19, 0.238, 16).scale.z = 0.73;
  rod(figure, black, [0, 0.9, 0], [0, 0.98, 0], 0.204, 0.2, 12).scale.z = 0.77;
  rod(figure, black, [0, 1.46, 0], [0, 1.54, 0], 0.126);
  ball(figure, black, 0, 1.64, 0, 0.119, 0.15, 0.121);
  ball(figure, paint("#976040"), 0, 1.667, 0.098, 0.093, 0.038, 0.028);
  for (const sign of [-1, 1]) {
    ball(figure, black, 0.042 * sign, 1.665, 0.124, 0.017, 0.006, 0.006);
    rod(
      figure,
      black,
      [sign * 0.13, 1, -0.098],
      [sign * 0.15, 1.41, -0.128],
      0.023,
    );
    rod(
      figure,
      white,
      [sign * 0.045, 1.19, -0.165],
      [sign * 0.086, 1.318, -0.165],
      0.014,
    );
  }
  rod(figure, white, [-0.11, 1.36, -0.16], [0.11, 1.36, -0.16], 0.012);
  ball(helmet, suit, 0, 0, 0, 0.163, 0.18, 0.168);
  const visor = new T.Bone();
  helmet.add(visor);
  ball(visor, paint("#172233", 0.92, 0.1), 0, 0.01, 0.06, 0.166, 0.074, 0.149);
  ball(helmet, white, 0, 0.113, 0, 0.13, 0.03, 0.13);
  figure.add(helmet);
  helmet.position.y = 1.66;
  for (const s of [-1, 1]) {
    const a = new T.Bone(),
      l = new T.Bone();
    figure.add(a, l);
    arms.push(a);
    legs.push(l);
    a.position.set(s * 0.23, 1.414, 0);
    l.position.set(0.105 * s, 0.89, 0);
    ball(a, suit, 0, 0, 0, 0.095, 0.098, 0.095);
    rod(a, suit, [0, 0, 0], [0, -0.304, 0], 0.091, 0.07);
    rod(a, suit, [0, -0.29, 0], [0, -0.55, 0.131], 0.075, 0.057);
    ball(a, black, 0, -0.59, 0.151, 0.075, 0.105, 0.072);
    rod(a, black, [0, -0.43, 0.066], [0, -0.53, 0.12], 0.077, 0.07);
    rod(a, white, [0, -0.46, 0.076], [0, -0.48, 0.09], 0.078);
    ball(a, black, -s * 0.055, -0.575, 0.2, 0.044, 0.068, 0.031);
    rod(l, black, [0, -0.63, 0], [0, -0.78, 0], 0.083, 0.069);
    rod(l, white, [0, -0.65, 0], [0, -0.67, 0], 0.085);
    rod(a, white, [0, -0.13, 0], [0, -0.17, 0], 0.087);
    rod(l, suit, [0, 0, 0], [0, -0.421, 0], 0.105, 0.083);
    rod(l, suit, [0, -0.41, 0], [0, -0.8, 0], 0.085, 0.06);
    ball(l, black, 0, -0.824, 0.04, 0.075, 0.065, 0.142);
    rod(figure, white, [s * 0.13, 1.25, 0.139], [s * 0.14, 1.45, 0.144], 0.018);
    batch(a);
    batch(l);
  }
  batch(figure);
  batch(helmet);
  return { figure, arms, legs, helmet, visor };
}
export function cinematic(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  car: ReturnType<typeof vehicle>,
  track: Circuit,
  event: (name: string) => void,
) {
  const { figure, arms, legs, helmet, visor } = driver(teams[config.team][1]);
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
    const a = driver("#283243");
    scene.add(a.figure);
    a.figure.position.set(-1.42 + i * 0.28, 0, side * 1.52);
    a.figure.rotation.y = side > 0 ? 2.64 : 0.48;
    return a;
  });
  const state = grid(track);
  state.x = state.z = state.yaw = 0;
  let last = "",
    lastFoot = -1;
  const cloth = box(figure, paint("#151923"), 0, 1, -0.14, 0.34, 0.16, 0.058);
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
    cloth.rotation.x = gait * 0.14;
    figure.rotation.y = -1.97 - climb * 2.74;
    figure.visible = climb < 0.98;
    car.head.visible = climb >= 0.98 && last !== "breath";
    helmet.position.set(
      0,
      1.66 + clamp(1 - (time - 4.5) / 1.17, 0, 1) * 0.56,
      0,
    );
    helmet.visible = time > 4.5;
    visor.rotation.x = -0.9 * clamp((6.35 - time) * 2, 0, 1);
    helmet.rotation.y =
      0.42 * Math.sin(Math.PI * clamp((time - 6.25) / 0.75, 0, 1));
    legs.forEach((l, i) => {
      const sign = i ? 1 : -1;
      l.rotation.x = sign * gait * 0.5 - climb * 1.24;
      arms[i].rotation.x =
        last === "gloves"
          ? -1.28 + Math.sin(time * 8) * 0.12 * sign
          : last === "visor"
            ? -2.48 + q * 0.72
            : -sign * gait * 0.43 - climb * 1.45;
      arms[i].rotation.z =
        sign * (last === "gloves" ? -0.3 : last === "visor" ? -0.12 : 0.1);
      crew[i].arms[i].rotation.z =
        sign * (0.3 + Math.sin(time * 3) * 0.12 + roll * 1.9);
      crew[i].helmet.rotation.y = Math.sin(time * 0.73) * 0.26;
    });
    state.x = 6.5 * roll * roll;
    state.rpm = 4100 + Math.sin(time * 5) * 720 + roll * 3200;
    for (const wheel of state.wheels) wheel.spin = state.x / 0.35;
    car.pose(state, last === "breath");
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
  origin: T.Vector3,
  colors: string[],
  place: number,
) {
  const podium = new T.Group();
  scene.add(podium);
  podium.position.copy(origin);
  const actors: ReturnType<typeof driver>[] = [];
  const dark = paint("#10131d"),
    gold = paint("#ffbb24", 0.79, 0.2);
  [0, -1.42, 1.42].forEach((x, i) => {
    const h = [1, 0.69, 0.46][i];
    box(podium, dark, x, h / 2, 0, 1.38, h, 1.4);
    mesh(
      podium,
      new T.PlaneGeometry(1.2, 0.43),
      decal(String(i + 1), "#161923"),
      x,
      h * 0.5,
      0.702,
    );
    const actor = driver(colors[i] || "#c6c7d2");
    actors.push(actor);
    podium.add(actor.figure);
    actor.figure.position.set(x, h, 0);
  });
  box(podium, dark, 0, 2, -1, 7.5, 4, 0.3);
  box(podium, dark, 0, -0.1, 0, 10, 0.2, 4);
  mesh(
    podium,
    new T.PlaneGeometry(3, 0.68),
    decal("APEXLAB", "#121620"),
    0,
    3.53,
    -0.844,
  );
  const trophy = new T.Group();
  podium.add(trophy);
  rod(trophy, gold, [0, 0, 0], [0, 0.28, 0], 0.032, 0.135, 16);
  rod(trophy, gold, [0, 0, 0], [0, -0.096, 0], 0.044, 0.12);
  const rain = new T.InstancedMesh(
    new T.BoxGeometry(0.047, 0.09, 0.009),
    paint("#ffffff"),
    440,
  );
  podium.add(rain);
  for (let i = 0; i < 440; i++)
    rain.setColorAt(
      i,
      new T.Color(["#ff2626", "#fecd43", "#fff", "#00acf9"][i % 4]),
    );
  const jets = new T.InstancedMesh(
    new T.SphereGeometry(0.026, 4, 3),
    flat("#c1ebff"),
    125,
  );
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.04, 0.08, 0.04),
    flat("#ffd681"),
    100,
  );
  podium.add(jets, sparks);
  for (const x of [-1.42, 1.42])
    rod(
      podium,
      paint("#146257"),
      [x, 1.67, 0.33],
      [x * 0.88, 1.95, 0.37],
      0.055,
      0.028,
    );
  let burst = -1;
  const mat = new T.Matrix4();
  return (time: number, camera: T.PerspectiveCamera) => {
    const t = Math.max(0, time - 3.4),
      lift = config.lowMotion ? 1 : clamp(t / 1.5, 0, 1);
    podium.scale.y = 0.8 + 0.2 * lift;
    const cycle = t % 2.176;
    sparks.visible = !config.lowMotion && config.flashes;
    jets.visible = !config.lowMotion && lift > 0.8;
    rain.visible = !config.lowMotion;
    if (sparks.visible && burst !== Math.floor(t / 2.176)) {
      burst = Math.floor(t / 2.176);
      audio.score?.cue("burst");
    }
    for (let i = 0; i < 125; i++) {
      const p = (t * 0.91 + i * 0.113) % 1,
        side = i % 2 ? 1 : -1;
      mat.makeScale(1 - p * 0.72, 1 - p * 0.72, 1 - p * 0.72);
      mat.setPosition(
        side * (1.24 - p * 2.2),
        1.97 + p * 4.2 - p * p * 5 + Math.sin(i) * p * 0.36,
        0.4 + p * Math.cos(i) * 0.44,
      );
      jets.setMatrixAt(i, mat);
      if (i < 100) {
        const a = i * 2.39996;
        mat.makeScale(1, 1, 1);
        mat.setPosition(
          3.55 * side + Math.sin(a) * cycle,
          3.3 + Math.cos(a) * cycle - cycle * cycle * 0.57,
          -1.7,
        );
        sparks.setMatrixAt(i, mat);
      }
    }
    jets.instanceMatrix.needsUpdate = true;
    sparks.instanceMatrix.needsUpdate = true;
    actors.forEach((a, i) => {
      a.arms.forEach((arm, j) => {
        arm.rotation.z =
          (j === 0 ? -1 : 1) *
          (i === 0
            ? 0.5 + 2.28 * lift
            : i + 1 === place
              ? 0.34
              : 2.15 + Math.sin(time * 6) * 0.3);
      });
      a.helmet.rotation.x =
        place === i + 1 && place !== 1 ? 0.34 : Math.sin(time * 4) * 0.06;
    });
    trophy.position.set(0.43, 2.05 + 0.98 * lift, 0.19);
    for (let i = 0; i < 440; i++) {
      mat.makeRotationX(i + time * 5);
      mat.setPosition(
        Math.sin(i * 114) * 3.5,
        5 - ((time * 1.3 + i * 2.741) % 5),
        Math.cos(i * 93) * 1.8,
      );
      rain.setMatrixAt(i, mat);
    }
    rain.instanceMatrix.needsUpdate = true;
    camera.position.copy(origin).add(new V(0.5, 1.9, 6.8));
    camera.lookAt(origin.clone().add(new V(1.56, 1.85, 0)));
  };
}
