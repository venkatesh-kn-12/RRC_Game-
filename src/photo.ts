import * as T from "three";
import { loadGrandstand } from "./grandstand";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { hasDaylight } from "./sunset";
import type { Circuit } from "../sim/tracks";
import { defaults, type Car } from "../sim/physics";
import { config } from "./state";
import { profile, progress, filesFor, scaleLimit } from "./graphics";
import { isPhone, postFX, trackShadows } from "./gpu";
import { textureBudget } from "./budget";
import { vehicle, opponentShadows } from "./model";
import { loadCars } from "./rb22";
import { captureRearProjection } from "./livery";
import { lights, buildTrack, rise, slope } from "./world";
import { loadBoards, placeBoards } from "./spielberg";
import {
  daylight,
  circuitArtwork,
  clearPlan,
  skyLighting,
  sunMaps,
  type Daylight,
} from "./daylight";

// Photo mode owns a separate WebGL context and an immutable race snapshot.
// It never changes the active race's renderer, choices, camera or physics.
export async function still(
  t: Circuit,
  cars: Car[],
  player: number,
  colors: T.Color[],
  numbers: number[],
  camera: T.PerspectiveCamera,
  driver: boolean,
  status: HTMLElement,
  time: number,
) {
  const p = profile({ ...config, quality: "Ultra" }, "Ultra", isPhone());
  const { spielberg, useSurface } = circuitArtwork(t.data, config.weather);
  const sunset = useSurface && config.weather === "Sunset";
  const night = useSurface && config.weather === "Night";
  const report = progress(
    filesFor("Ultra", spielberg, useSurface, cars.length === 1),
    status,
    "Ultra photo",
  );
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  const scene = new T.Scene();
  let day: Daylight | undefined, skyMap: T.WebGLRenderTarget | undefined;
  let shadows: ReturnType<typeof trackShadows>,
    maps: ReturnType<typeof sunMaps> | undefined;
  const rear = new T.WebGLRenderTarget(1024, 192);
  const post = postFX(renderer, p, sunset, night, t.data.surface === "wet");
  let rain: ReturnType<typeof buildTrack>["rain"];
  try {
    const [levels, boards, stand, pack] = await Promise.all([
      loadCars(renderer, p, report, cars.length === 1),
      loadBoards(renderer, "Ultra", spielberg, report),
      loadGrandstand(renderer, "Ultra", report),
      useSurface
        ? daylight(renderer, clearPlan("Ultra", ""), "Ultra", report, config.weather)
        : undefined,
    ]);
    day = pack;
    const pm = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    skyMap = day
      ? day.probe(pm)
      : pm.fromScene(room, 0.04, 0.1, 100);
    room.dispose();
    pm.dispose();
    scene.environment = skyMap.texture;
    scene.environmentIntensity = day ? 0.54 : 0.39;
    const sky = lights(scene, t, day),
      world = buildTrack(scene, t, day, p, sky.material.uniforms.panorama.value, stand, boards.gantry);
    boards.gantry.setTime(cars[player].tick / defaults.hz);
    world.updateSurface?.(true);
    world.updateLights?.(cars[player].s, true);
    if (day) skyLighting(day, sky);
    placeBoards(scene, t, boards)?.(camera.position);
    sky.position.copy(camera.position);
    rain = world.rain;
    rain?.begin(time, config.lowMotion, cars[player].u, cars[player].yaw);
    world.line.visible = false;
    world.animateCrowd(0, "quiet");
    world.section?.update(camera, 0, "idle", config.density, config.lowMotion);
    const models = cars.map((c, i) => {
      const m = vehicle(levels, i, i === player, numbers[i]);
      m.paintwork.color.copy(colors[i]);
      scene.add(m.g);
      m.pose(c, i === player && driver);
      const bank = t.bank(c.s);
      m.g.position.y = rise(t, c.s) - c.d * Math.tan(bank);
      m.g.rotation.set(bank, -c.yaw, slope(t, c.s), "YZX");
      rain?.emit(m.g, c.u);
      m.chooseDetail(camera.position);
      return m;
    });
    opponentShadows(
      scene,
      models.filter((_, i) => i !== player),
    )?.();
    const hero = models[player],
      me = cars[player];
    const view = new T.PerspectiveCamera(34, 512 / 96, 0.18, 420);
    const x = Math.cos(me.yaw),
      z = Math.sin(me.yaw);
    view.position.set(
      me.x - 2.4 * x,
      rise(t, me.s - 2.4) + 0.91,
      me.z - 2.4 * z,
    );
    view.lookAt(me.x - 50 * x, rise(t, me.s - 50) + 0.2, me.z - 50 * z);
    if (day) {
      day.flags.haze.value = day.flags.shade.value = day.flags.relief.value = 1;
      maps = sunMaps(day, scene, renderer);
      maps.draw(camera);
    } else {
      shadows = trackShadows(renderer, scene, p);
      shadows?.move(camera.position, true);
    }
    hero.g.visible = false;
    renderer.setRenderTarget(rear);
    if (sunset || night || rain) sky.scale.setScalar(0.2);
    renderer.render(scene, view);
    captureRearProjection(hero.finish.rearProjection.value, view);
    if (sunset || night || rain) sky.scale.setScalar(1);
    renderer.setRenderTarget(null);
    hero.g.visible = true;
    hero.mirror.map = hero.finish.rear.value = rear.texture;
    hero.mirror.color.set("#ffffff");
    hero.finish.reflectRear.value = hero.finish.clearcoat.value = 1;
    const long = p.phone ? 1920 : 3840;
    const width = Math.round(long * Math.min(1, camera.aspect)),
      height = Math.round(long / Math.max(1, camera.aspect));
    const scale = Math.min(
      1,
      scaleLimit(
        p,
        width,
        height,
        textureBudget(scene),
        renderer.capabilities.maxTextureSize,
      ),
    );
    renderer.setSize(
      Math.floor(width * scale),
      Math.floor(height * scale),
      false,
    );
    if (p.reflections) rain?.reflect(renderer, camera, hero.g);
    post!.draw(
      scene,
      camera,
      hasDaylight(config.weather),
      true,
    );
    return await new Promise<Blob>((resolve, reject) =>
      renderer.domElement.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Photo unavailable"))),
        "image/png",
      ),
    );
  } finally {
    rain?.dispose();
    post?.dispose();
    maps?.dispose();
    shadows?.dispose();
    day?.dispose();
    skyMap?.dispose();
    rear.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
