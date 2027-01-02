import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import carData from "../../artifacts/car-review/studio.glb";
import driverData from "../../artifacts/celebration/driver.glb";
import { filmStage, filmLens } from "../../src/filmStage.ts";
import { garageDirection } from "../../src/garageDirection.ts";

const canvas = document.querySelector("canvas");
const { width, height } = canvas;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(35, width / height, 0.02, 140);
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(width, height, false);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const loader = new GLTFLoader();
const lights =
  !GRID && filmStage(scene, new T.Color("#ff0624"), "#afb8ff", true);
const pmrem = new T.PMREMGenerator(renderer);
const studio = new RoomEnvironment();
scene.environment = pmrem.fromScene(studio, 0.025).texture;
scene.environmentIntensity = GRID ? 0.52 : 0.35;
studio.dispose();
pmrem.dispose();

function loading(time, car, rotors, driver) {
  const t = time % 8;
  const low = camera.aspect < 1;
  const cuts = [
    [
      2.1,
      [4.9, 0.72, 2.75, 0.6, 0.42, 0.18],
      [4.65, 0.32, 0.18, 0.42, 0.4, 0],
      32,
    ],
    [
      3.52,
      [2.68, 0.34, 1.73, 1.6, 0.39, 0.66],
      [0.85, 0.45, 1.99, 1.35, 0.36, 0.6],
      36,
    ],
    [
      5.4,
      [-4.5, 0.52, -2.6, -0.5, 0.42, 0],
      [-4, 0.33, 0.25, -0.4, 0.47, 0],
      32,
    ],
    [
      6.45,
      [0.45, 4.6, 0.02, 0.03, 0.1, 0],
      [2.15, 3.34, 0.02, 0.35, 0.2, 0],
      44,
    ],
    [
      8,
      [4.78, 0.52, -3.7, 0.22, 0.4, 0],
      [4.9, 0.72, 2.75, 0.6, 0.42, 0.18],
      32,
    ],
  ];
  const n = cuts.findIndex((s) => t < s[0]),
    [end, a, b, fov] = cuts[n];
  const start = n ? cuts[n - 1][0] : 0;
  filmLens(
    camera,
    a,
    b,
    (t - start) / (end - start),
    fov + (low && n !== 1 ? 4 : 0),
  );
  const speed = t * 30;
  rotors.forEach((o) => (o.rotation.z = -speed / 0.354));
  const phase = (1 - Math.cos((Math.PI * t) / 4)) * 3.6;
  scene.environmentRotation.y = 0.25 * phase;
  lights(t, 0, 0.88 + 0.1 * Math.sin(t * Math.PI * 2));
  driver.position.x = car.position.x;
}

async function prepare() {
  const [{ scene: car }, data] = await Promise.all([
    loader.parseAsync(carData.buffer, ""),
    loader.parseAsync(driverData.buffer, ""),
  ]);
  car.getObjectByName("RB_empty").visible = false;
  scene.add(car);
  const rotors = car.children.filter((o) => o.name.startsWith("RB_rotor"));
  const suit = data.scene;
  if (GRID)
    suit.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (
        o.material.name === "Team enamel" ||
        o.material.name === "Team panels"
      )
        o.material.color.set("#e12229");
      if (o.material.name === "Race twill") o.material.color.set("#38141d");
    });
  const action = new T.AnimationMixer(suit);
  action.clipAction(data.animations[0]).play();
  action.setTime(0.55);
  suit.updateMatrixWorld(true);
  const visor = new T.Group();
  // Extract the closed helmet from the existing skinned rig in its current pose.
  const box = new T.Box3();
  suit.traverse((o) => {
    if (
      !o.isSkinnedMesh ||
      ![o.name, o.parent.name].some((name) => name.startsWith("Visor"))
    )
      return;
    const geometry = o.geometry.clone(),
      p = geometry.attributes.position,
      point = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      o.getVertexPosition(i, point).applyMatrix4(o.matrixWorld);
      p.setXYZ(i, point.x, point.y, point.z);
      box.expandByPoint(point);
    }
    geometry.computeVertexNormals();
    visor.add(new T.Mesh(geometry, o.material));
  });
  const centre = box.getCenter(new T.Vector3());
  for (const part of visor.children)
    part.geometry.translate(-centre.x, -centre.y, -centre.z);
  visor.rotation.y = Math.PI / 2;
  visor.position.set(0.34, 0.84, 0);
  car.add(visor);
  const position = new T.Group();
  const direct =
    GRID &&
    garageDirection(
      scene,
      camera,
      suit,
      new T.Color("#fa181c"),
      "Clear",
      false,
    );
  visor.visible = !GRID;
  function garage(t) {
    const { seated, travel } = direct(t);
    car.position.x = travel;
    car.getObjectByName("RB_empty").visible = !seated;
    car.getObjectByName("RB_belt").visible = seated;
    rotors.forEach((o) => (o.rotation.z = -travel / 0.354));
  }
  const draw = (t) => {
    const time = REVIEW >= 0 ? REVIEW : t;
    if (GRID) garage(time);
    else loading(time, car, rotors, position);
    renderer.render(scene, camera);
  };
  window.paintFrame = draw;
  draw(0);
  window.addEventListener("hf-seek", (e) => draw(e.detail.time));
}
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady.stage = prepare();
