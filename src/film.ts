import * as T from "three";
import { grid } from "../sim/physics";
import type { Circuit } from "../sim/tracks";
import { paint, flat, vehicle } from "./model";
import { config } from "./state";
import { audio } from "./sound";
import { garageDirection } from "./garageDirection";
import { podiumEffects, podiumPlaces } from "./events";
import type { Graphics } from "./graphics";
import {
  makeDriver,
  podiumPalette,
  podiumFraming,
  podiumGesture,
  type CeremonyArt,
} from "./celebration";

type CarModel = ReturnType<typeof vehicle>;
export function cinematic(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  car: CarModel,
  track: Circuit,
  event: (name: string) => void,
  art: CeremonyArt,
  rival?: CarModel,
) {
  // The player's name selects a suit shade locally. Never write the name
  // into the film or send it to an audio or video service.
  let seed = 0;
  for (const ch of config.driver)
    seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const color = car.paintwork.color;
  const fabric = new T.Color(
    [0x192338, 0x272327, 0x192d30, 0x311b27][seed % 4],
  ).lerp(color, 0.04);
  const { figure } = makeDriver(art, fabric.getStyle(), color.getStyle());
  const direct = garageDirection(
    scene,
    camera,
    figure,
    color,
    config.weather,
    !rival,
  );
  const state = grid(track);
  state.x = state.z = state.yaw = 0;
  for (const model of [car, rival]) {
    if (!model) continue;
    model.g.traverse((o) => {
      if (
        o.name.startsWith("Race marks ") ||
        o.name === "Telemetry" ||
        o.name === "Wheel trim"
      )
        o.visible = false;
    });
    scene.add(model.g);
  }
  if (rival) {
    rival.unoccupied();
    rival.g.position.set(2, 0, -3.2);
  }
  let last = "";
  return (time: number) => {
    const { shot, travel, seated } = direct(time);
    if (last !== shot.clip) {
      last = shot.clip;
      event("shot:" + last);
    }
    state.x = travel;
    for (const wheel of state.wheels) wheel.spin = travel / 0.354;
    car.pose(state);
    if (!seated) car.unoccupied();
    // The closed MPFB helmet follows the driver into the car.
    car.head.visible = false;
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
    const actor = makeDriver(
      { driver: art.driver, clip: rank === 1 ? art.lift : art.clap },
      suit,
      accent,
    );
    actor.figure.position.set(x, height, 0);
    if (rank !== 1) actor.figure.rotation.y = rank === 2 ? 0.42 : -0.42;
    podium.add(actor.figure);
    const plinth = podium.getObjectByName("Step" + rank);
    plinth?.traverse((o) => {
      if (o instanceof T.Mesh && o.material.name === "Band" + rank)
        o.material.color.set(accent);
    });
    return actor;
  });
  const gesture = podiumGesture(art, actors);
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
    sparks.visible = counts.sparks > 0 && !config.lowMotion;
    confetti.visible = counts.confetti > 0 && !config.lowMotion;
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
    gesture(t, config.lowMotion);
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
