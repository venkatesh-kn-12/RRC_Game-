// Vite-only test stage. Count onBeforeRender calls on unique chassis, including
// when two tiers are being drawn, rather than assuming every car is in frame.
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { vehicle, paint, mesh } from "../src/model.ts";
import { raceNumbers } from "../src/raceMarks.ts";
import { loadCars } from "../src/rb22.ts";
import { Circuit, tracks } from "../sim/tracks.ts";
import { grid } from "../sim/physics.ts";

export async function display(count) {
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  const levels = await loadCars(renderer);
  renderer.setSize(innerWidth, innerHeight);
  document.body.replaceChildren(renderer.domElement);
  renderer.domElement.style.cssText = "position:fixed;inset:0;z-index:9999";
  const camera = new T.PerspectiveCamera(
    29,
    innerWidth / innerHeight,
    0.05,
    200,
  );
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  scene.background = new T.Color("#191c24");
  const sun = new T.DirectionalLight(0xfff2eb, 2.2);
  sun.position.set(5, 7, -4);
  const rim = new T.DirectionalLight(0xa0caff, 2.6);
  rim.position.set(-2, 3, 6);
  scene.add(sun, rim, new T.HemisphereLight(0xeaf2ff, 0x998888, 0.55));
  const floor = mesh(
    scene,
    new T.PlaneGeometry(180, 180),
    paint("#292c34", 0.18, 0.65),
  );
  floor.rotation.x = -Math.PI / 2;
  const track = new Circuit(tracks[18]);
  const drawn = new Set();
  const numbers = raceNumbers(count, 0);
  const cars = Array.from({ length: count }, (_, i) => {
    const car = vehicle(levels, i, i === 0, numbers[i]),
      state = grid(track, i);
    state.x = count === 1 ? 0 : (1.5 - (i % 4)) * 5.86;
    state.z = count === 1 ? 0 : (Math.floor(i / 4) - 2) * 3.16;
    state.yaw = 0;
    scene.add(car.g);
    car.g.traverse((o) => {
      if (o.name === "shell") o.onBeforeRender = () => drawn.add(i);
    });
    car.pose(state);
    return car;
  });
  const intervals = [];
  let last = 0,
    start = 0,
    sampleStart = 0,
    min = count;
  return await new Promise((resolve) => {
    function frame(t) {
      start ||= t;
      const age = t - start;
      const orbit = sampleStart ? Math.min(t - sampleStart, 6000) : 0;
      const azimuth =
        count === 1 ? 0.94 + orbit * 0.000024 : 0.99 + orbit * 0.000012;
      const distance = count === 1 ? 6.5 : 27.7;
      camera.position.set(
        distance * Math.cos(azimuth),
        count === 1 ? 2.45 : 36,
        -distance * Math.sin(azimuth),
      );
      camera.lookAt(0, 0.49, 0);
      drawn.clear();
      for (const car of cars) car.chooseDetail(camera.position);
      renderer.render(scene, camera);
      if (age >= 1500) {
        sampleStart ||= t;
        if (last) intervals.push(t - last);
        min = Math.min(min, drawn.size);
        last = t;
      }
      if (!sampleStart || t - sampleStart < 6000) requestAnimationFrame(frame);
      else
        resolve({
          drawn: min,
          intervals,
          tris: renderer.info.render.triangles,
        });
    }
    requestAnimationFrame(frame);
  });
}
