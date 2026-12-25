import * as T from "three";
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
    helmet = new T.Group(),
    suit = paint(color),
    black = paint("#15161d"),
    white = flat("#f6f7ff");
  const arms: T.Group[] = [],
    legs: T.Group[] = [];
  rod(figure, suit, [0, 0.85, 0], [0, 1.47, 0], 0.19, 0.238, 16).scale.z = 0.73;
  rod(figure, black, [0, 0.9, 0], [0, 0.98, 0], 0.204, 0.2, 12).scale.z = 0.77;
  rod(figure, black, [0, 1.46, 0], [0, 1.54, 0], 0.126);
  ball(figure, paint("#bd886e"), 0, 1.64, 0, 0.11, 0.14, 0.1);
  ball(helmet, suit, 0, 0, 0, 0.163, 0.18, 0.168);
  ball(helmet, black, 0, 0.01, 0.06, 0.166, 0.074, 0.149);
  ball(helmet, white, 0, 0.113, 0, 0.13, 0.03, 0.13);
  figure.add(helmet);
  helmet.position.y = 1.66;
  for (const s of [-1, 1]) {
    const a = new T.Group(),
      l = new T.Group();
    figure.add(a, l);
    arms.push(a);
    legs.push(l);
    a.position.set(s * 0.23, 1.414, 0);
    l.position.set(0.105 * s, 0.89, 0);
    ball(a, suit, 0, 0, 0, 0.095, 0.098, 0.095);
    rod(a, suit, [0, 0, 0], [0, -0.304, 0], 0.091, 0.07);
    rod(a, suit, [0, -0.29, 0], [0, -0.55, 0.131], 0.075, 0.057);
    ball(a, black, 0, -0.59, 0.151, 0.075, 0.105, 0.072);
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
  return { figure, arms, legs, helmet };
}
export function cinematic(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  car: ReturnType<typeof vehicle>,
  s: number,
) {
  const actor = driver(teams[config.team][1]),
    { figure, arms, legs, helmet } = actor;
  scene.add(figure);
  let last = 0;
  return (time: number) => {
    const walk = clamp((time - 5) / 5, 0, 1),
      climb = clamp((time - 10) / 3, 0, 1);
    figure.position.set(
      1.9 * (1 - walk),
      Math.sin(Math.PI * climb) * 0.82 - climb * 0.83,
      2.1 - walk - 0.98 * climb,
    );
    figure.rotation.y = -1.97 - climb * 2.7;
    figure.visible = climb < 0.98;
    car.head.visible = climb >= 0.98;
    helmet.position.set(0, 1.66 + Math.max(0, 1 - time / 2) * 0.31, 0);
    legs.forEach((l, i) => {
      const sign = i ? 1 : -1;
      l.rotation.x = sign * Math.sin(walk * Math.PI * 8) * 0.48 - climb * 1.2;
      arms[i].rotation.x =
        time < 2.7
          ? -2.1 - 0.35 * Math.max(0, 1 - time / 2)
          : time < 5
            ? -1.3 + sign * 0.18 * Math.sin(time * 8)
            : -l.rotation.x - climb * 2;
      arms[i].rotation.z = sign * (time < 5 ? -0.16 : 0.08);
    });
    const glance = (
      x: number,
      y: number,
      z: number,
      a: number,
      b: number,
      c: number,
    ) => {
      camera.position.set(x, y, z);
      camera.lookAt(a, b, c);
    };
    if (time < 5)
      glance(0.18 + time * 0.06, 1.74, 1.98, 1.9, 1.69 - time * 0.063, 2.1);
    else if (time < 10)
      glance(-3 + walk, 1, 3.5, figure.position.x, 1, figure.position.z);
    else if (time < 13) glance(2.1, 1.6 + climb, 2, 0, 1, 0);
    else if (time < 16)
      glance(0.84, 0.93, 0.23, -0.09, 0.84 + Math.sin(time * 4) * 0.008, 0);
    else glance(5.1 - (time - 16) * 0.19, 1.06, 4.1, 0, 0.54, 0);
    if (time >= 13 && last < 13) audio.click(1300, 0.13);
    last = time;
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
  box(podium, dark, 0, 2, -1, 6.6, 4, 0.3);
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
  const mat = new T.Matrix4();
  return (time: number, camera: T.PerspectiveCamera) => {
    actors.forEach((a, i) => {
      a.arms.forEach(
        (arm, j) =>
          (arm.rotation.z =
            (j === 0 ? -1 : 1) *
            (i === 0
              ? 2.78
              : i + 1 === place
                ? 0.34
                : 2.15 + Math.sin(time * 6) * 0.3)),
      );
      a.helmet.rotation.x =
        place === i + 1 && place !== 1 ? 0.34 : Math.sin(time * 4) * 0.06;
    });
    trophy.position.set(0.43, 3.03, 0.19);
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
    camera.position.copy(origin).add(new V(0.65, 1.9, 6));
    camera.lookAt(origin.clone().add(new V(1.65, 1.85, 0)));
  };
}
