import { loadContacts } from "../sim/contacts";
import { fragments } from "../sim/fragments";
import type { Contacts } from "../sim/physics";
import { recorder } from "./capture";
import { benchmarkGrid, botCount } from "../shared/grid";
import { racePace } from "../shared/bots";
import { CrowdEvents, GridArrival, amplitude, frameIntervals, podiumAt, liftDelay, burnoutPower, victoryStop } from "./events";
import { finishTransition } from "./finishTransition";
import { textureBudget } from "./budget";
import { carCasterLayer } from "./carShadow";
import { hasDaylight } from "./sunset";
import { progress, filesFor, scaleLimit, profile, warmArt } from "./graphics";
import { selectGraphics, postFX, trackShadows, rememberLoad } from "./gpu";
import { tyreSmoke } from "./tyreSmoke";
import { captureRearProjection } from "./livery";
import { PassTimer } from "./passTimer";
import { AutoScale, FramePacer, frameTargets, gpuBudgetMs, maxScale, sampleMotion } from "./pacing";
import {
  daylight,
  circuitArtwork,
  clearPlan,
  featurePlan,
  skyLighting,
  sunMaps,
  type Daylight,
} from "./daylight";
import * as T from "three";
import { WebDriver } from "./inference";
import { assistedAction, observe, controls as toControls } from "../sim/neural";
import { session, storeSamples } from "./records";
import { drive as modelDrive, example, type Example } from "../sim/policy";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { app, stage, btn, go, modal, notice, popup } from "./main";
import {
  config as cfg,
  course,
  teams,
  esc,
  formatTime,
  names,
  download,
} from "./state";
import { Circuit, clamp, mod } from "../sim/tracks";
import { LocalCorrection } from "./roomMotion";
import { ChaseCamera } from "./chase";
import { Replay, recordPose, replayHz, type ReplayPose } from "./replay";
import { replayControls } from "./replayControls";
import {
  type Car,
  grid,
  neutral,
  reset,
  step,
  advance,
  defaults,
  playerAids,
  botSetup,
  pilot,
} from "../sim/physics";
import { audio } from "./sound";
import { net } from "./lobby";
import { loadCars } from "./rb22";
import { raceNumbers } from "./raceMarks";
import { loadBoards, placeBoards, type Boards } from "./spielberg";
import { loadGrandstand, type Grandstand } from "./grandstand";
import { vehicle, V, flat, opponentShadows } from "./model";
import { lights, studio, buildTrack, rise, slope } from "./world";
import { hud } from "./hud";
import { fullscreenButton } from "./fullscreen";
import { cinematic, celebration } from "./film";
import { garageSeconds } from "./garageDirection";
import { gridFilm, prepareGrid, warmGrid } from "./gridFilm";
import { loadCeremony, type CeremonyArt } from "./celebration";
type Frame = Pick<Car, "d" | "x" | "z" | "yaw" | "u" | "gear" | "steer" | "s">;
const sample = (c: Frame): Frame => ({
  d: c.d,
  x: c.x,
  z: c.z,
  yaw: c.yaw,
  u: c.u,
  gear: c.gear,
  steer: c.steer,
  s: c.s,
});
// Probe Auto once. Explicit graphics levels can start downloading without
// opening a WebGL context or allocating a second copy of the race scene.
let probe: Promise<void> | undefined;
export async function warmRace() {
  if (cfg.intro && !cfg.lowMotion) void warmGrid();
  let tier = profile(cfg, "Low").tier;
  if (cfg.quality === "Auto") {
    const renderer = new T.WebGLRenderer({ powerPreference: "high-performance" });
    probe = selectGraphics(renderer, cfg, null).then((gfx) => {
      tier = gfx.tier;
    }).finally(() => {
      renderer.dispose();
      renderer.forceContextLoss();
      probe = undefined;
    });
    await probe;
  }
  const plan = clearPlan(tier, location.search);
  const { spielberg, useSurface } = circuitArtwork(course(), cfg.weather, plan.forced);
  warmArt(filesFor(tier, spielberg, useSurface, false, true,
    cfg.ceremony || (cfg.intro && !cfg.lowMotion)));
}

export async function prepareRace(page = "benchmark") {
  if (probe) await probe.catch(() => {});
  let renderer = new T.WebGLRenderer({
    antialias:
      ["High", "Ultra"].includes(
        cfg.quality === "Custom" ? cfg.textures : cfg.quality,
      ) || page === "Garage",
    powerPreference: "high-performance",
  });
  const film = (page === "launch" || page === "online") && !cfg.lowMotion && (cfg.intro || sessionStorage.apexWatchIntro === "1")
    ? prepareGrid() : undefined;
  try {
    const enabled =
      page === "online" ? net.jolt : page !== "Garage" && cfg.jolt === true;
    const status = document.querySelector<HTMLElement>(".assetStatus");
    const gfx = await selectGraphics(renderer, cfg, status);
    if(gfx.auto && gfx.high && page!=="Garage"){
      renderer.dispose();
      renderer.forceContextLoss();
      renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
    }
    const plan = clearPlan(gfx.tier, location.search);
    const solo = page === "Garage" || page === "Physics Lab";
    const people = !solo && page !== "benchmark" &&
      ((page === "online" ? net.ceremony : cfg.ceremony) || cfg.intro || sessionStorage.apexWatchIntro === "1");
    const { spielberg, useSurface } = circuitArtwork(
      page === "Garage" ? undefined : course(), cfg.weather, plan.forced,
    );
    const report = progress(
      filesFor(
        gfx.tier,
        spielberg,
        useSurface,
        solo,
        page !== "Garage",
        people,
      ),
      status,
      gfx.label,
    );
    const [levels, contacts, boards, stand, day, cast] = await Promise.all([
      loadCars(renderer, gfx, report, solo),
      enabled ? loadContacts() : undefined,
      page !== "Garage"
        ? loadBoards(renderer, gfx.tier, spielberg, report)
        : undefined,
      page !== "Garage"
        ? loadGrandstand(renderer, gfx.tier, report)
        : undefined,
      useSurface
        ? daylight(renderer, plan, gfx.tier, report, cfg.weather).catch((error) => {
            console.warn("Circuit surface unavailable", error);
            return undefined;
          })
        : undefined,
      people ? loadCeremony(renderer, gfx.tier, report) : undefined,
      film?.ready,
    ]);
    return Object.assign(
      start.bind(null, levels, renderer, contacts, boards, stand, day, cast, film),
      {
        cancel: () => {
          film?.dispose();
          day?.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
        },
      },
    );
  } catch (error) {
    film?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}
function start(
  levels: Awaited<ReturnType<typeof loadCars>>,
  renderer: T.WebGLRenderer,
  contacts: Contacts | undefined,
  boards: Boards | undefined,
  stand: Grandstand | undefined,
  day: Daylight | undefined,
  cast: CeremonyArt | undefined,
  film: ReturnType<typeof prepareGrid> | undefined,
  page: string,
  mode: number,
  onLap?: (time: number) => void,
) {
  const abort = new AbortController(),
    options = { signal: abort.signal };
  const canvas = renderer.domElement;
  stage.append(canvas);
  canvas.style.touchAction = "none";
  const gfx = levels.graphics;
  canvas.dataset.graphics = gfx.label;
  let frameTarget = gfx.limit, pacer = new FramePacer(frameTarget);
  let liveQuality = "Original";
  const adaptive = gfx.auto && page !== "Garage";
  const high = gfx.high;
  const fixed =
    page === "Garage"
      ? Math.min(2, devicePixelRatio)
      : gfx.custom
        ? gfx.scale
        : high
          ? Math.min(gfx.ultra ? 2 : 1.5, devicePixelRatio)
          : gfx.scale;
  const cap = adaptive ? maxScale(gfx.tier, devicePixelRatio, true) : fixed;
  const resolution = new AutoScale(
    cap,
    adaptive ? Math.min(gfx.scale, cap) : fixed,
    high ? 0.62 : 0.52,
  );
  const feature = featurePlan(
    gfx,
    day?.plan ?? clearPlan(gfx.tier, ""),
    resolution,
  );
  let windows = 0,
    over = 0,
    texMiB = 64;
  let rain: ReturnType<typeof buildTrack>["rain"];
  let shadows: ReturnType<typeof trackShadows>;
  let lost = false;
  const limit = () =>
    scaleLimit(
      gfx,
      innerWidth,
      innerHeight,
      texMiB,
      renderer.capabilities.maxTextureSize,
      !!smoke,
    );
  let cascades: ReturnType<typeof sunMaps> | undefined;
  let scale = resolution.scale;
  const garage = page === "Garage",
    online = page === "online",
    sandbox = page === "Physics Lab",
    trial = mode === 1 && !online;
  const duel = !online && !sandbox && !garage && session.opponent,
    watch = online ? net.model : session.watch;
  const smoke = garage ? undefined : tyreSmoke(gfx, duel ? "Clear" : cfg.weather);
  const camera = new T.PerspectiveCamera(50, 1, 0.035, 2800),
    scene = new T.Scene(),
    podiumStage = new T.Scene(),
    room = new T.Scene();
  const size = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    scale = Math.min(limit(), resolution.scale);
    renderer.setDrawingBufferSize(innerWidth, innerHeight, scale);
  };
  size();
  window.addEventListener("resize", size, options);
  const generator = new T.PMREMGenerator(renderer),
    environment = new RoomEnvironment();
  let target = generator.fromScene(environment, 0.04, 0.1, 100);
  scene.environment = room.environment = target.texture;
  const skyTarget = day?.probe(generator);
  if (skyTarget) scene.environment = skyTarget.texture;
  scene.environmentIntensity = day ? 0.54 : 0.39;
  room.environmentIntensity = 0.56;
  const rearTarget = gfx.ultra
      ? new T.WebGLRenderTarget(1024, 192)
      : high
        ? new T.WebGLRenderTarget(512, 96)
        : new T.WebGLRenderTarget(320, 60),
    rearCamera = new T.PerspectiveCamera(34, 512 / 96, 0.18, 420);
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  let passTimer: PassTimer | undefined;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const gpuName =
    gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) ||
    "GPU unavailable";
  let pending: WebGLQuery | null = null,
    gpuTotal = 0,
    gpuSamples = 0,
    queryFrame = 0;
  environment.dispose();
  generator.dispose();
  let raf = 0,
    loadingFrames = 0;
  const capture = recorder(renderer, scene, room, gfx.label),
    audience = new CrowdEvents();
  const post = garage ? undefined : postFX(
    renderer, gfx, day?.sunset, day?.night, !duel && cfg.weather === "Rain", smoke,
  );
  const mix = duel ? (session.pilotMix ?? 0) : 0;
  session.pilotMix = undefined;
  session.watch = session.opponent = undefined;
  if (duel)
    net.names = [
      watch ? (watch.network?.meta.kind || watch.kind) + " · 1" : "You",
      (duel.network?.meta.kind || duel.kind) + " · 2",
    ];
  if (mix)
    net.names = net.names.map((label, i) =>
      (i ? duel || undefined : watch)?.network
        ? label + " + " + mix * 100 + "% assist"
        : label,
    );
  const recording = trial && !garage && !sandbox ? session.record : undefined;
  session.record = undefined;
  const recorded: Example[] = [];
  const brains = [watch, duel].map((m) =>
    !online && m && m.network
      ? {
          worker: new WebDriver(m.network),
          prev: [0, 0],
          rays: m.network.meta.rays,
          tick: -1,
          busy: false,
        }
      : undefined,
  );
  let crashedDemo = false;
  const disposeGraphics=()=>{
    for (const world of [scene, room, podiumStage])
      world.traverse((o) => {
        if (o instanceof T.Mesh && o.material.uniforms?.panorama)
          o.material.uniforms.panorama.value.dispose();
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
          if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
          for (const m of Array.isArray(o.material)
            ? o.material
            : [o.material]) {
            m.map?.dispose();
            m.roughnessMap?.dispose();
            m.dispose();
          }
        }
      });

    rain?.dispose();
    smoke?.dispose();
    post?.dispose();
    shadows?.dispose();
    cascades?.dispose();
    skyTarget?.dispose();
    day?.dispose();
    levels.rubber.dispose();levels.carbon.dispose();
    rearTarget.dispose();
    if (pending) gl.deleteQuery(pending);
    passTimer?.discard();
    target.dispose();
  };
  const clean = () => {
    for (const b of brains) b?.worker.close();
    if (crashedDemo) recorded.length = 0;
    if (recording)
      notice(
        storeSamples(recorded)
          ? "Saved clean samples for imitation"
          : "Too few clean samples to store",
      );
    cancelAnimationFrame(raf);
    abort.abort();
    audio.stopFilm();
    audio.update();
    audio.score?.set("menu");
    audio.spatial(1000, 0, 0, 0, 0);
    if (duel) net.names = [];
    if (online) net.leave();
    rememberLoad(gfx,windows,over);
    if(!lost)disposeGraphics();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
  // Keep the race state and all CPU-side source textures alive across
  // context loss. Three reconstructs WebGL handles on restoration.
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      lost = true;
      pending = null;
      passTimer = undefined;
      // Release Three's resource registrations in the old context. Trying
      // to delete old handles after restoration causes INVALID_OPERATION.
      disposeGraphics();
      cascades=undefined;
      notice("Graphics interrupted. Waiting for the GPU…");
    },
    options,
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      lost = false;
      ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      if (!garage) {
        prevTime =
          startTime =
          frames =
          ms =
          gpuTotal =
          gpuSamples =
          nextMirror =
            0;
      }
      const pm = new T.PMREMGenerator(renderer);
      const env = new RoomEnvironment();
      target = pm.fromScene(env, 0.04, 0.1, 100);
      room.environment = target.texture;
      podiumStage.environment = target.texture;
      if (!skyTarget) scene.environment = target.texture;
      if (day && skyTarget) day.probe(pm, skyTarget);
      // Recreate both cascades together. The far map normally draws only
      // every fourth frame and has no valid depth data after context loss.
      cascades?.dispose();
      cascades = undefined;
      day?.resetMaps();
      env.dispose();
      pm.dispose();
      size();
      notice("Graphics restored");
    },
    options,
  );
  const hero = vehicle(levels, cfg.team);
  hero.paintwork.color.set(cfg.color || teams[cfg.team][1]);
  hero.unoccupied();
  if (garage) {
    studio(room);
    room.add(hero.g);
    let a = 0.93,
      y = 0.285,
      zoom = 5.85,
      drag = false,
      last = 0;
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      drag = true;
    };
    canvas.onpointermove = (e) => {
      if (drag) {
        a -= e.movementX * 0.008;
        y = clamp(y + e.movementY * 0.006, 0.06, 1.52);
        last = performance.now();
      }
    };
    canvas.onlostpointercapture = () => (drag = false);
    canvas.onwheel = (e) => {
      e.preventDefault();
      zoom = clamp(zoom + e.deltaY * 0.007, 3.2, 10);
    };
    const render = (now: number) => {
      hero.paintwork.color.set(cfg.color || teams[cfg.team][1]);
      hero.trim.color.set(teams[cfg.team][2]);
      if (!drag && now - last > 2500 && !cfg.lowMotion) a += 0.0013;
      const radius =
        zoom *
        Math.max(1, (1.63 / camera.aspect) * (innerWidth <= 830 ? 0.59 : 1));
      camera.position.set(
        Math.cos(a) * radius * Math.cos(y),
        0.48 + radius * Math.sin(y),
        -Math.sin(a) * radius * Math.cos(y),
      );
      camera.lookAt(0, 0.5, 0);
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        innerWidth > 830 ? -innerWidth * 0.193 : 0,
        innerWidth <= 830 ? innerHeight * 0.19 : 0,
        innerWidth,
        innerHeight,
      );
      renderer.render(room, camera);
      capture.frame("garage", now, scale);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return clean;
  }
  const t = new Circuit(duel ? course(cfg.track, "Clear") : course()),
    setup = {
      ...(online ? defaults : structuredClone(cfg.setup)),
      ...playerAids,
      brakeHelp: online ? net.brakeHelp : cfg.setup.brakeHelp,
    },
    hz = setup.hz,
    h = 1 / hz,
    laps = sandbox ? 999 : trial || duel ? 1 : cfg.laps;
  const skill = racePace(cfg.difficulty);
  const player = online ? net.id : 0,
    total = duel
      ? 2
      : online
        ? net.names.length + net.bots
        : trial || sandbox
          ? 1
          : benchmarkGrid(
              new URLSearchParams(location.search),
              botCount(cfg.bots) + 1,
            );
  const cars = Array.from({ length: total }, (_, i) =>
      grid(t, i, setup, sandbox ? 1 : laps),
    ),
    me = cars[player];
  if (!duel && !online && !trial && !sandbox && total > 1) {
    const mid = Math.min(total - 1, Math.floor(total / 2));
    Object.assign(me, grid(t, mid, setup, sandbox ? 1 : laps), { id: 0 });
    Object.assign(cars[mid], grid(t, 0, setup, sandbox ? 1 : laps), {
      id: mid,
    });
  }
  const sky = lights(scene, t, day),
    world = buildTrack(scene, t, day, gfx, sky.material.uniforms.panorama.value, stand, boards?.gantry);
  rain = world.rain;
  world.updateSurface?.(feature("surface"));
  if (day) skyLighting(day, sky);
  const updateBoards = boards && placeBoards(scene, t, boards);
  const numbers = raceNumbers(cars.length, player);
  const models = cars.map((c, i) => {
    const obj = i === player ? hero : vehicle(levels, i, false, numbers[i]);
    if (online && net.colors[i]) obj.paintwork.color.set(net.colors[i]);
    scene.add(obj.g);
    obj.pose(c);
    return obj;
  });
  const updateShadows = opponentShadows(
    scene,
    models.filter((m) => m !== hero),
  );
  if (!day || !high) shadows = trackShadows(renderer, scene, gfx);
  if (gfx.phone) {
    texMiB = textureBudget(scene, room);
    size();
  }
  hero.finish.rear.value = rearTarget.texture;
  hero.mirror.map = rearTarget.texture;
  hero.mirror.color.set("#ffffff");
  const ghostKey =
    (contacts ? "apexGhost-jolt-" : "apexGhost-") +
    (t.data.venue
      ? t.data.venue.layout + "-" + t.data.surface
      : JSON.stringify(t.data)) +
    "-" +
    hz;
  let ghostData: { time: number; frames: Frame[] } | undefined;
  try {
    if (trial) ghostData = JSON.parse(localStorage.getItem(ghostKey) || "null");
  } catch {}
  const ghost = trial && ghostData ? vehicle(levels, 1, false) : null;
  if (ghost) {
    scene.add(ghost.g);
    // The translucent reference lap must not leave an opaque second car
    // shadow when the player catches it.
    ghost.shade.visible = false;
    ghost.g.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.layers.disable(carCasterLayer);
        m.material.transparent = true;
        m.material.opacity = 0.27;
        m.material.depthWrite = false;
      }
    });
  }
  let view = sandbox ? 0 : cfg.camera,
    lab = sandbox,
    auto = sandbox || !!onLap,
    debug = false,
    paused = false,
    finished = false;
  let replay: Replay | undefined;
  let panel: ReturnType<typeof replayControls> | undefined;
  const again = sessionStorage.apexWatchIntro === "1";
  if (!onLap) sessionStorage.removeItem("apexWatchIntro");
  const ceremony = online ? net.ceremony : cfg.ceremony;
  let intro =
      !onLap &&
      (!online || net.start > Date.now()) &&
      !sandbox &&
      !cfg.lowMotion &&
      (again || cfg.intro),
    filmTime = 0,
    count = sandbox ? 0 : 5.15,
    elapsed = 0;
  let sceneFilm: ReturnType<typeof cinematic> | undefined;
  let movie: ReturnType<typeof gridFilm> | undefined;
  let firstVideoFrame = true;
  if (intro && cast) {
    if (film && !film.closed) {
      movie = gridFilm(hero.paintwork.color, film);
      abort.signal.addEventListener("abort", movie.dispose);
    }
    const show = vehicle(levels, cfg.team);
    show.paintwork.color.copy(hero.paintwork.color);
    const rivalId = player === 0 ? 1 : 0;
    const rival = total > 1 ? vehicle(levels,rivalId,false) : undefined;
    if (rival) rival.paintwork.color.copy(models[rivalId].paintwork.color);
    sceneFilm = cinematic(room, camera, show, t, capture.event, cast, rival);
    void renderer.compileAsync(scene, camera).catch(() => {});
  } else {
    film?.dispose();
    intro = false;
  }
  const input = neutral(),
    controls = new Map([[player, input]]),
    held = new Set<string>();
  let arrival: GridArrival | undefined;
  let lastLap = 0,
    closeTime = 0,
    retired = false;
  let caption = "",
    until = 0,
    nextCaption = 0,
    finishElapsed = 0,
    victory = false,
    place = 0,
    showPodium: ReturnType<typeof celebration> | undefined;
  const follow = new ChaseCamera();
  let ceremonyTime = 0;
  let podiumVisible = false;
  let podiumEntered = false;
  let slidingWinner: Car | undefined;
  let transition: ReturnType<typeof finishTransition> | undefined;
  let snapCamera = true,
    camPosition = new V(),
    focus = new V(),
    lastHud = -1,
    prevTime = 0,
    acc = 0,
    lastLight = 0,
    prevGear = 1,
    wetUntil = 0,
    lastSend = 0,
    lastServer: Car | undefined;
  let frames = 0,
    nextMirror = 0,
    rate = 0,
    startTime = 0,
    ms = 0;
  // Reset on actual visibility changes. A slow but visible software
  // renderer still needs a complete F3 window, even below seven FPS.
  document.addEventListener("visibilitychange", () => { startTime = 0; }, options);
  let lastSnap = -1;
  const snaps: ReplayPose[][] = [],
    previous = cars.map(sample),
    presented = cars.map(sample);
  const correction = new LocalCorrection();
  const predictionTicks = Math.round(hz * 0.15);
  const recentInputs = Array.from({ length: online ? predictionTicks : 0 },
    () => ({ tick: -1, input: neutral() }));

  const effects = new T.InstancedMesh(
    new T.BoxGeometry(0.04, 0.04, 0.15),
    flat("#ffc345"),
    60,
  );
  scene.add(effects);
  effects.visible = false;
  const simulateChips = contacts ? fragments(contacts, t) : undefined;
  const chips = simulateChips
    ? new T.Points(
        new T.BufferGeometry().setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array(72), 3),
        ),
        new T.PointsMaterial({ size: 0.047, color: 0xffbc58 }),
      )
    : null;
  if (chips) {
    chips.frustumCulled = false;
    scene.add(chips);
  }
  const flame = new T.Matrix4();
  function say(s: string, duration = 1.6) {
    caption = s;
    until = elapsed + duration;
  }
  let photoURL = "";
  const discardPhoto = () => {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = "";
  };
  abort.signal.addEventListener("abort", discardPhoto);
  async function photo() {
    const shot = camera.clone();
    const driver = view === 1;
    const snapshot = structuredClone(cars);
    const colors = models.map((m, i) => {
      snapshot[i].x = m.g.position.x;
      snapshot[i].z = m.g.position.z;
      snapshot[i].yaw = -m.g.rotation.y;
      return m.paintwork.color.clone();
    });
    popup(
      "Photo mode",
      '<div class="assetStatus"><progress></progress><span>Preparing Ultra…</span></div><div class="actions"><button id="resume" class="secondary">Resume</button></div>',
      false,
    );
    const status = modal.querySelector<HTMLElement>(".assetStatus")!;
    modal.querySelector<HTMLButtonElement>("#resume")!.onclick = resume;
    try {
      const { still } = await import("./photo");
      if (!status.isConnected || !paused) return;
      const blob = await still(
        t,
        snapshot,
        player,
        colors,
        numbers,
        shot,
        driver,
        status,
        elapsed,
      );
      if (abort.signal.aborted || !status.isConnected || !paused) return;
      discardPhoto();
      photoURL = URL.createObjectURL(blob);
      status.outerHTML =
        '<img class="photoReview" alt="Ultra race still" src="' +
        photoURL +
        '"><div class="actions"><a class="primary" href="' +
        photoURL +
        '" download="ApexLab-Ultra.png">Save PNG</a></div>';
    } catch (error) {
      console.warn("Ultra photo failed", error);
      status.textContent =
        "The photo could not be rendered. Resume to return to the race.";
    }
  }
  function pause() {
    if (onLap) return;
    if (intro) {
      arrival = new GridArrival(filmTime >= garageSeconds && view === 0);
      intro = false;
      movie?.dispose();
      movie = undefined;
      audio.stopFilm();
      app.querySelector(".movie")?.remove();
      app.querySelector(".skip")?.remove();
      snapCamera = true;
      return;
    }
    if (finished) return;
    paused = true;
    held.clear();
    audio.update();
    const select = (id: string, name: string, choices: string[], active: string) =>
      `<label class="field"><span>${name}</span><select id="${id}">${choices.map(v =>
        `<option${v === active ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
    popup(
      online ? "Race continues online" : "Paused",
      "<p>" +
        esc(t.data.name) +
        " · Lap " +
        (me.lap + 1) +
        " of " +
        laps +
        '</p><details class="liveGraphics"><summary>Graphics</summary>' +
        select("raceGraphics", "Live quality", ["Original", "High", "Medium", "Low"], liveQuality) +
        select("raceTarget", "Frame limit", frameTargets, frameTarget) +
        '<p id="liveSummary"></p></details><div class="actions"><button class="primary" id="resume">Resume</button><button class="secondary" id="photo">Ultra photo</button>' +
        fullscreenButton("secondary") +
        (!online ? btn("launch", "Restart") : "") +
        (!online && !sandbox && !trial
          ? '<button class="secondary" id="retire">Retire</button>'
          : "") +
        btn("Race", "Exit race") +
        "</div>",
      false,
    );
    modal.querySelector<HTMLElement>("#resume")!.onclick = resume;
    const quality = modal.querySelector<HTMLSelectElement>("#raceGraphics")!;
    const targetRate = modal.querySelector<HTMLSelectElement>("#raceTarget")!;
    const describe = () => {
      modal.querySelector<HTMLElement>("#liveSummary")!.textContent =
        `This race only · ${Math.round(Math.min(resolution.scale, limit()) * 100)}% render scale · ${gfx.tier} textures. ` +
        (liveQuality === "Original" ? "Uses your saved graphics settings." :
          liveQuality === "Low" ? "Fewer effects, shadows and distant trees." :
          liveQuality === "Medium" ? "Reduced reflections and lighting effects." : "All loaded effects enabled.");
    };
    describe();
    quality.onchange = () => {
      liveQuality = quality.value;
      resolution.stage = liveQuality === "Low" ? 5 : liveQuality === "Medium" ? 2 : 0;
      resolution.scale = liveQuality === "Low" ? Math.min(fixed, 0.6) :
        liveQuality === "Medium" ? Math.min(fixed, 0.82) :
        liveQuality === "High" ? Math.max(1, fixed) : adaptive ? Math.min(gfx.scale, cap) : fixed;
      describe();
    };
    targetRate.onchange = () => {
      frameTarget = targetRate.value;
      pacer = new FramePacer(frameTarget);
      startTime = 0;
    };
    modal.querySelector<HTMLButtonElement>("#photo")!.onclick = () =>
      void photo();
    const retire = modal.querySelector<HTMLElement>("#retire");
    if (retire)
      retire.onclick = () => {
        retired = true;
        resume();
        results();
      };
  }
  function resume() {
    discardPhoto();
    paused = false;
    modal.close();
    prevTime = 0;
  }
  function action(id: string) {
    if (onLap) return;
    if (id === "view") {
      view = (view + 1) % 3;
      snapCamera = true;
      say(["Chase", "Driver", "Top"][view], 1);
    }
    if (id === "reset" && !finished) {
      smoke?.reset();
      if (online) net.reset();
      else reset(me, t, setup);
      snapCamera = true;
      say("Back on track");
    }
    if (id === "pause") pause();
    if (id === "lab") lab = !lab;
    if (id === "auto" && !online) {
      auto = !auto;
      say(auto ? "Auto drive" : "Manual control");
    }
    if (id === "debug") {
      debug = !debug;
      passTimer?.discard();
      passTimer = undefined;
    }
    if (id === "tear") wetUntil = elapsed + 5;
  }
  const { $, update } = hud(t, cars, me, laps, hz, action);
  if (boards?.gantry) {
    $("lights").classList.add("bridgeCountdown");
    // From the first two rows the bridge fills the space under the toolbar.
    $("lights").classList.toggle("nearBridge", me.s > -30);
  }
  function exitReplay() {
    panel?.dispose();
    panel = undefined;
    replay = undefined;
    held.clear();
    smoke?.reset();
    $("result").hidden = false;
  }
  const touch = matchMedia("(any-pointer: coarse)");
  const tags = cars.map(() => {
    const el = document.createElement("div");
    el.className = "rival";
    el.style.left = el.style.top = "0";
    $("hud").append(el);
    return el;
  });
  if (online || duel)
    $("lab").querySelector<HTMLElement>("[data-go=auto]")!.hidden = true;
  if (intro) {
    audio.startFilm(true);
    app
      .querySelector(".hud")!
      .insertAdjacentHTML(
        "afterend",
        '<div class="movie"><span class="subtitle" aria-live="polite"></span></div><button class="skip secondary">Skip  ·  Space</button>',
      );
    app.querySelector<HTMLElement>(".skip")!.onclick = pause;
  }
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat) return;
      if (panel) {
        held.add(e.code);
        panel.key(e);
        return;
      }
      if (paused) {
        if (e.code === "Escape" || e.code === cfg.keys.pause) {
          e.preventDefault();
          resume();
        }
        return;
      }
      if (intro) {
        if (["Escape", "Space", "Enter"].includes(e.code)) {
          e.preventDefault();
          pause();
        }
        return;
      }
      held.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
      for (const [id, key] of Object.entries(cfg.keys))
        if (key === e.code) {
          e.preventDefault();
          action(id);
        }
      if (e.code === "Escape" && cfg.keys.pause !== e.code) pause();
    },
    options,
  );
  document.addEventListener("keyup", (e) => held.delete(e.code), options);
  window.addEventListener(
    "blur",
    () => {
      held.clear();
      if (!paused && !online && !intro && !finished && !sandbox) pause();
    },
    options,
  );
  for (const b of app.querySelectorAll<HTMLElement>("[data-drive]")) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      held.add(b.dataset.drive!);
    };
    b.oncontextmenu = (e) => e.preventDefault();
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        () => held.delete(b.dataset.drive!);
  }
  const down = (k: keyof typeof cfg.keys, code: string) =>
    Number(held.has(cfg.keys[k]) || held.has(code) || held.has(k));
  let padButtons: boolean[] = [];
  function drive() {
    if (onLap) return;
    const pad = navigator.getGamepads?.()[0],
      axis = pad?.axes[0] || 0;
    if (pad) {
      for (const [index, id] of [
        [3, "view"],
        [2, "reset"],
        [9, "pause"],
      ] as const)
        if (pad.buttons[index]?.pressed && !padButtons[index]) action(id);
      padButtons = pad.buttons.map((b) => b.pressed);
    }
    input.gas = Math.max(down("gas", "ArrowUp"), pad?.buttons[7]?.value || 0);
    const pedal = down("brake", "ArrowDown");
    const stop = Math.max(
      pad?.buttons[6]?.value || 0,
      Number(held.has("Space")),
    );
    input.brake = Math.max(pedal, stop);
    input.reverse = !!pedal && !stop && !paused && !watch;
    input.steer =
      Math.abs(axis) > 0.09
        ? axis
        : down("right", "ArrowRight") - down("left", "ArrowLeft");
    if (auto && (input.gas || input.brake || input.steer)) {
      auto = false;
      say("Manual control");
    }
    if (online && paused) {
      input.gas = 0;
      input.brake = 1;
      input.steer = 0;
    }
    if (watch && !watch.network)
      Object.assign(input, modelDrive(watch, me, t, cars));
    if (online && watch?.network && net.self)
      Object.assign(input, { gas: net.self.gas, brake: net.self.brake });
    if (online && elapsed - lastSend > 1 / 40) {
      net.send(input);
      lastSend = elapsed;
    }
  }
  function results() {
    const order = [...cars].sort((a, b) =>
      a.done && b.done ? a.tick - b.tick : b.s - a.s,
    );
    place = order.indexOf(me) + 1;
    if (trial && (!ghostData || ghostData.time > me.laps[0])) {
      try {
        localStorage.setItem(
          ghostKey,
          JSON.stringify({ time: me.laps[0], frames: snaps.map((f) => sample(f[0])) }),
        );
      } catch {
        notice("Storage full. Ghost not saved.");
      }
    }
    finished = true;
    onLap?.(me.laps[0]);
    victory = !!(ceremony && cast && !cfg.lowMotion && !retired && !trial && place === 1);
    if (victory) {
      slidingWinner = { ...me, done: false, v: 0 };
      transition = finishTransition(app, cfg.burnout);
    }
    say("🏁  Chequered flag  ·  P" + place, 3);
    capture.event(retired ? "retirement" : "finish");
    audio.score?.cue(place === 1 && !retired ? "finish" : "best");
    const title = retired
      ? "Retired"
      : trial
        ? "Trial complete"
        : place === 1
          ? "Victory"
          : "Finished P" + place;
    $("result").innerHTML =
      '<div class="tag"><i class="slashes"></i>' +
      esc(t.data.name) +
      "</div><h2>" +
      title +
      "</h2><p>" +
      (retired
        ? "Returned to the garage. Review the last sector."
        : trial
          ? "Personal best · " +
            formatTime(Math.min(me.laps[0], ghostData?.time || Infinity))
          : place === 1
            ? "“We found the pace when it mattered.”"
            : place < 4
              ? "“We made the podium together.”"
              : "“I’ll take another look at the braking points.”") +
      "</p>" +
      order
        .slice(0, 5)
        .map(
          (c, i) =>
            '<div class="field"><b>P' +
            (i + 1) +
            " &nbsp; " +
            (c === me && !watch ? "You" : esc(net.names[c.id] || names[c.id])) +
            "</b>" +
            (c.done ? formatTime(c.tick / hz) : "Racing") +
            "</div>",
        )
        .join("") +
      "<p>Lap times</p>" +
      me.laps
        .map(
          (s, i) =>
            '<div class="row"><small>L' +
            (i + 1) +
            '</small><div style="background:#ff3027;height:6px;width:' +
            (65 * s) / Math.max(...me.laps) +
            '%"></div>' +
            formatTime(s) +
            "</div>",
        )
        .join("") +
      '<div class="actions"><button class="secondary" id="replay">Highlights</button><button class="secondary" id="share">Result card</button>' +
      btn("Race", "Main menu", "primary") +
      "</div>";
    const highlights = $("result").querySelector<HTMLButtonElement>("#replay")!;
    highlights.disabled = snaps.length < 2;
    highlights.onclick = () => {
      if (replay || snaps.length < 2) return;
      held.clear();
      replay = new Replay(snaps, cars, player, retired);
      panel = replayControls($("hud"), replay, camera, exitReplay);
      $("result").hidden = true;
    };
    $("result").querySelector<HTMLElement>("#share")!.onclick = () => {
      const c = document.createElement("canvas");
      c.width = 1200;
      c.height = 630;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#101015";
      ctx.fillRect(0, 0, 1200, 630);
      ctx.fillStyle = "#ff392a";
      ctx.font = "italic 900 60px Arial";
      ctx.fillText("APEXLAB     //     " + t.data.name, 65, 105, 1080);
      ctx.fillStyle = "white";
      ctx.font = "italic 900 150px Arial";
      ctx.fillText(title.toUpperCase(), 65, 334, 1060);
      ctx.font = "52px Arial";
      ctx.fillText(
        cfg.driver + "    •    " + formatTime(me.tick / hz),
        65,
        510,
      );
      const a = document.createElement("a");
      a.href = c.toDataURL();
      a.download = "ApexLab.png";
      a.click();
    };
    if (ceremony && !retired && cast) {
      const winner = cars.indexOf(order[0]);
      const display = vehicle(levels, winner, true, numbers[winner]);
      display.paintwork.color.copy(models[winner].paintwork.color);
      display.trim.color.copy(models[winner].trim.color);
      display.pose(grid(t));
      podiumStage.environment = room.environment;
      podiumStage.environmentIntensity = 0.63;
      showPodium = celebration(
        podiumStage,
        cast,
        display,
        order
          .slice(0, 3)
          .map((c) => models[cars.indexOf(c)].paintwork.color.getStyle()),
        gfx,
      );
    }
  }
  function sim(dt: number, countdownDelta: number) {
    drive();
    if (online) {
      count = Math.max(0, (net.start - Date.now()) / 1000);
      net.motion.sample(dt, cars, player);
      if (net.self && lastServer !== net.self) {
        lastServer = net.self;
        const before = sample(me);
        // Resume from the exact server state, then reapply only the recent
        // locally predicted controls up to our current physics tick.
        const target = Math.min(me.tick, lastServer.tick + predictionTicks);
        Object.assign(me, lastServer);
        while (!me.done && me.tick < target) {
          const past = recentInputs[me.tick % predictionTicks];
          step(me, past.tick === me.tick ? past.input : input, t, setup, 0, contacts);
        }
        correction.reconcile(before, me);
      }
      // Limit speculation during an outage. Scoring waits for the server.
      if (me.tick >= (lastServer?.tick ?? 0) + predictionTicks && !me.done) return;
    } else count = Math.max(0, count - countdownDelta);
    if (count > 0) return;
    acc += dt;
    while (acc >= h && !me.done) {
      if (!online && me.tick % Math.round(hz / 15) === 0) {
        brains.forEach((b, i) => {
          if (!b || b.busy || b.tick === me.tick || cars[i].done) return;
          b.busy = true;
          const tick = me.tick;
          b.worker
            .run(observe(cars[i], t, b.prev, b.rays))
            .then((y) => {
              const u = toControls(
                mix ? assistedAction(y, pilot(cars[i], t, []), mix) : y,
              );
              b.prev = [u.steer, u.gas - u.brake];
            })
            .catch(() => {
              b.prev = [0, -1];
              notice("Driver inference failed");
            })
            .finally(() => {
              b.tick = tick;
              b.busy = false;
            });
        });
        if (brains.some((b) => b?.busy)) {
          acc = Math.min(acc, 0.12);
          break;
        }
      }
      brains.forEach((b, i) => {
        if (b) {
          if (i === 0) Object.assign(input, toControls(b.prev));
          else controls.set(i, toControls(b.prev));
        }
      });
      if (!online)
        cars.forEach((c, i) => {
          const p = previous[i];
          p.x = c.x;
          p.z = c.z;
          p.yaw = c.yaw;
          p.s = c.s;
          p.d = c.d;
        });
      if (online) {
        const past = recentInputs[me.tick % predictionTicks];
        past.tick = me.tick;
        Object.assign(past.input, input);
        step(me, input, t, setup, 0, contacts);
      }
      else {
        if (
          recording &&
          !auto &&
          me.tick % Math.round(hz / 15) === 0 &&
          me.u > 4 &&
          !me.hadContact &&
          Math.abs(me.d) < t.data.width * 0.45 &&
          recorded.length < 2500
        )
          recorded.push({
            ...example(me, t, input, recording),
            track: cfg.track,
            raw: [
              ...observe(
                me,
                t,
                recorded.at(-1)?.raw?.slice(-2) ?? [0, 0],
                recording.rays,
              ),
              input.steer,
              input.gas - input.brake,
            ],
          });
        if (recording && me.hadContact) crashedDemo = true;
        if (watch && !watch.network && me.tick % Math.round(hz / 15) === 0)
          Object.assign(input, modelDrive(watch, me, t, cars));
        else if (auto && !watch) Object.assign(input, pilot(me, t, cars, 1));
        if (duel && !duel.network && me.tick % Math.round(hz / 15) === 0)
          controls.set(1, modelDrive(duel, cars[1], t, cars));
        if (sandbox && me.fuel < 1) me.fuel = setup.fuel;
        advance(
          cars,
          t,
          auto ? { ...botSetup, hz } : setup,
          controls,
          laps,
          skill,
          true,
          undefined,
          contacts,
        );
      }
      acc -= h;
      if (me.tick - lastSnap >= hz / replayHz) {
        snaps.push(cars.map(recordPose));
        lastSnap = me.tick;
        if (snaps.length > 16000) snaps.shift();
      }
    }
    if (me.done) {
      if (me.tick !== lastSnap) snaps.push(cars.map(recordPose));
      results();
    }
  }
  function cameraAt(c: Frame, dt: number, post = false) {
    if (view === 0 && !post) {
      follow.update(t, c, me, cfg, dt, snapCamera, camera.aspect);
      camera.position.copy(follow.eye);
      camera.lookAt(follow.focus);
      camera.fov = follow.fov;
      camera.updateProjectionMatrix();
      snapCamera = false;
      return;
    }
    const cs = Math.cos(c.yaw),
      sn = Math.sin(c.yaw);
    const height =
        view === 1 && !post
          ? models[player].g.position.y
          : rise(t, c.s) - t.project(c.x, c.z, c.s).d * Math.tan(t.bank(c.s)),
      grade = slope(t, c.s);
    const rel = (x: number, y: number, z = 0) =>
      new V(
        c.x + cs * x - sn * z,
        height + y + x * grade,
        c.z + sn * x + cs * z,
      );
    let eye: T.Vector3,
      look: T.Vector3,
      fov = 54;
    if (post) {
      const side = me.d > 0 ? 1 : -1;
      const margin = Math.max(1, t.data.width / 2 - 0.8);
      const p = t.at(c.s + 8.5, clamp(c.d + side * 6, -margin, margin));
      eye = new V(p.x, height + 2.25 + grade * 8.5, p.z);
      look = rel(0, 0.48);
      fov = Math.max(27, 2 * T.MathUtils.radToDeg(
        Math.atan(3.65 / (eye.distanceTo(look) * camera.aspect)),
      ));
      if (victory && cfg.burnout && finishElapsed < podiumAt) {
        if (finishElapsed < 2.7) {
          // Track from overhead down toward the edge of the circuit.
          const u = T.MathUtils.smootherstep(finishElapsed, 0.45, 2.65);
          const edge = t.at(c.s + 4.6, side * margin);
          const ground = rise(t, c.s + 4.6) - side * margin * Math.tan(t.bank(c.s + 4.6));
          eye = rel(-1.6, 15).lerp(new V(edge.x, ground + 1.05, edge.z), u);
          // Avoid passing through the car when the camera cranes down.
          eye.y += 2.4 * Math.sin(u * Math.PI);
          fov = clamp(2 * T.MathUtils.radToDeg(
            Math.atan(3.8 / (eye.distanceTo(look) * Math.min(1, camera.aspect))),
          ), 32, 92);
        } else {
          const push = T.MathUtils.smootherstep(finishElapsed, 2.7, 4.65);
          eye = rel(-3.32 + push * .68, .75 - push * .31, -side * (2.55 - .54 * push));
          look = rel(-1.62, .35, -side * .82);
          fov = camera.aspect < 1 ? 58 : 34;
        }
      }
    } else if (view === 1) {
      const y = 0.824 + cfg.eye / 100 + me.y - 0.059;
      eye = rel(
        0.404 + (cfg.lowMotion ? 0 : -me.ax * 0.00038),
        y,
        cfg.lowMotion ? 0 : clamp(me.az * 0.00034, -0.01, 0.01),
      );
      look = rel(24, y - 3.7 + (cfg.stable ? 0 : me.pitch * 15));
      fov =
        (2 *
          Math.atan(Math.tan((cfg.fov * Math.PI) / 360) / camera.aspect) *
          180) /
        Math.PI;
    } else {
      eye = rel(-cfg.height * 0.17, cfg.height);
      look = rel(7, 0);
      fov = 54;
    }
    // A horizontal 100° setting becomes almost 140° vertically on a phone,
    // exposing the inside of the driver model. Keep the wheel in frame.
    if (view === 1 && !post && camera.aspect < 1) fov = Math.min(fov, 86);
    if (camera.aspect < 1 && view !== 1 && !post) fov += 19;
    const snap = snapCamera || cfg.lowMotion || view === 1 || post;
    camPosition.lerp(eye, snap ? 1 : 1 - Math.exp(-dt * 15));
    focus.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 20));
    camera.position.copy(camPosition);
    camera.lookAt(focus);
    if (view === 1 && !cfg.stable && !cfg.lowMotion && !post)
      camera.rotateZ(-me.roll - t.bank(me.s));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    snapCamera = false;
  }
  function render(now: number) {
    if (lost || !pacer.due(now)) {
      raf = requestAnimationFrame(render);
      return;
    }
    const startCpu = performance.now();
    const { presentation, simulation: dt } = frameIntervals(prevTime, now);
    prevTime = now;
    if (paused && !online) {
      startTime = frames = ms = gpuTotal = gpuSamples = 0;
      passTimer?.resetWindow();
      raf = requestAnimationFrame(render);
      return;
    }
    // Resizing clears WebGL's drawing buffer. Do it before the next draw,
    // never between the last draw and the browser presenting that frame.
    if (scale !== Math.min(limit(), resolution.scale)) {
      scale = resolution.scale;
      size();
    }
    elapsed += dt;
    $("hud").hidden = intro || !!arrival?.lift;
    if (intro) {
      filmTime += presentation;
      const shot = sceneFilm!(filmTime);
      app.querySelector(".subtitle")!.textContent = cfg.captions
        ? shot.cue
        : "";
      if (!movie?.draw(renderer, camera.aspect, filmTime)) {
        const section = world.section;
        const stand = section?.audience.parent;
        if (shot.clip === "crowd" && section && stand && cfg.density > 0) {
          const u = (filmTime - shot.at) / (shot.end - shot.at);
          const x = stand.children.length % 2 === 1 ? 12 : 0;
          camera.position.copy(stand.localToWorld(new V(x + 3.65 + 1.15 * u, 3.34, 3.35)));
          camera.lookAt(stand.localToWorld(new V(x + 5 + 0.55 * u, 3.6, -2.1)));
          camera.fov = camera.aspect < 1 ? 39 : 29;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          section.update(camera, filmTime, "celebrate", cfg.density, false, true, canvas.height);
          renderer.render(scene, camera);
        } else renderer.render(room, camera);
      } else if (firstVideoFrame) {
        capture.event("film:video");
        firstVideoFrame = false;
      }
      capture.frame("cinematic", now, scale);
      if (filmTime >= garageSeconds) pause();
      raf = requestAnimationFrame(render);
      return;
    }
    if (arrival) {
      const moving = arrival.lift > 0;
      if (arrival.advance(presentation)) arrival = undefined;
      if (moving && !arrival?.lift) capture.event("grid:settled");
    }
    if (!finished) sim(dt, arrival ? 0 : presentation);
    else if (victory && !replay) finishElapsed += presentation;
    if (replay && !replay.advance(dt)) exitReplay();
    const frame = replay?.cars;
    const subject = frame?.[player] ?? me;
    const sceneTime = replay?.time ?? elapsed;
    const sceneStep = replay ? (replay.paused ? 0 : dt * replay.rate) : dt;
    const stopping = victory && finishElapsed < podiumAt;
    if (transition && !transition(finishElapsed, camera.aspect < 1)) transition = undefined;
    const power = stopping && cfg.burnout ? burnoutPower(finishElapsed) : 0;
    const podium = finished && !stopping && !replay;
    let stopSpeed = 0, stopSlip = 0, stopPosition = me.s;
    const particles = gfx.particles && resolution.enabled("particles");
    rain?.begin(sceneTime, cfg.lowMotion || podium || !particles, subject.u, subject.yaw);
    $("result").hidden = !podium;
    podiumStage.visible = podium;
    if (podium && showPodium) {
      // Highlights temporarily hide the stage. Resume from the same gesture.
      if (!podiumEntered) {
        podiumEntered = true;
        capture.event("podium:start");
      }
      if (!transition && !cfg.lowMotion) {
        if (!podiumVisible) {
          podiumVisible = true;
          capture.event("podium:visible");
        } else {
          const holding = ceremonyTime < liftDelay;
          ceremonyTime += presentation;
          if (holding && ceremonyTime >= liftDelay) capture.event("podium:lift");
        }
      }
      showPodium(Math.max(0, ceremonyTime - liftDelay), camera, $("result").getBoundingClientRect());
    } else {
      if (camera.view?.enabled) camera.clearViewOffset();
      cars.forEach((c, i) => {
        const model = models[i];
        let pose = frame ? frame[i] : c;
        if (stopping) {
          const stop = victoryStop(finishElapsed, c.u, c.d, t.data.width, i === player, cfg.burnout);
          const s = c.s + stop.distance;
          const point = t.at(s, stop.offset);
          pose = { ...c, ...point, s, d: stop.offset, yaw: point.yaw + stop.yaw,
            steer: stop.steer, u: stop.speed, brake: 1, gas: 0 };
          if (i === player) {
            stopSpeed = stop.speed;
            stopSlip = stop.slip;
            stopPosition = s;
          }
        }
        model.g.visible =
          i === player || Math.hypot(pose.x - subject.x, pose.z - subject.z) < 340;
        if (model.g.visible) {
          const interpolate = !online && !finished && count <= 0;
          const lag = interpolate ? clamp(h - acc, 0, h) : 0;
          model.pose(
            pose,
            i === player && view === 1 && !finished,
            sceneStep,
            lag,
            stopping || !!frame || online,
            i === player ? 80 * power : 0,
          );
          const point = online && i === player && !finished
            ? correction.sample(presented[i], c, dt)
            : interpolate
            ? sampleMotion(presented[i], previous[i], c, lag / h)
            : pose;
          const bank = t.bank(point.s);
          model.g.position.set(
            point.x,
            rise(t, point.s) - point.d * Math.tan(bank),
            point.z,
          );
          model.g.rotation.set(bank, -point.yaw, slope(t, point.s), "YZX");
          rain?.emit(model.g, pose.u);
        }
      });
      if (ghost && ghostData) {
        const f = ghostData.frames[Math.floor((me.tick / hz) * 15)];
        ghost.g.visible = !!f && !finished && me.tick > hz;
        if (f) {
          ghost.pose({ ...me, ...f }, false, dt, 0, true);
          ghost.g.position.y =
            rise(t, f.s) - (f.d || 0) * Math.tan(t.bank(f.s));
          ghost.g.rotation.order = "YZX";
          ghost.g.rotation.z = slope(t, f.s);
          ghost.g.rotation.x = t.bank(f.s);
        }
      }
      // Follow the rendered chassis so camera and car share one interpolation.
      const chassis = models[player].g;
      const smooth = sample(me);
      smooth.x = chassis.position.x;
      smooth.z = chassis.position.z;
      smooth.yaw = -chassis.rotation.y;
      if (stopping) {
        smooth.s = stopPosition;
        smooth.d = t.project(smooth.x, smooth.z, smooth.s).d;
      } else if (!finished && count <= 0) {
        smooth.s = presented[player].s;
        smooth.d = presented[player].d;
      }
      if (replay) {
        replay.camera(t, camera);
        panel?.update(dt, held);
      } else {
        cameraAt(smooth, dt, finished);
      }
      if (arrival?.lift && view === 0) {
        camera.position.y += 2.65 * arrival.lift;
        camera.lookAt(follow.focus.clone().lerp(
          new V(me.x, chassis.position.y + 0.58, me.z), arrival.lift * 0.7,
        ));
      }
    }
    camera.updateMatrixWorld();
    world.updateLights?.(subject.s, resolution.enabled("atmosphere"));
    updateBoards?.(camera.position);
    for (const model of models) model.chooseDetail(camera.position);
    updateShadows?.();
    ghost?.chooseDetail(camera.position);
    cars.forEach((c, i) => {
      const tag = tags[i],
        dist = c.s - me.s;
      tag.hidden = view !== 1 || finished || dist < 6 || dist > 65 || c.done;
      if (!tag.hidden) {
        const v = new V(c.x, models[i].g.position.y + 1.57, c.z).project(
          camera,
        );
        if (Math.abs(v.x) > 0.91 || v.z > 1) {
          tag.hidden = true;
          return;
        }
        tag.style.transform =
          "translate3d(" +
          (1 + v.x) * innerWidth * 0.5 +
          "px," +
          (1 - v.y) * innerHeight * 0.5 +
          "px,0) translate(-50%, -100%)";
        const rank = 1 + cars.filter((b) => b.s > c.s).length;
        if (tag.dataset.rank !== String(rank)) {
          tag.dataset.rank = String(rank);
          tag.innerHTML =
            rank +
            '<i style="background:' +
            teams[i % 6][1] +
            '"></i>' +
            esc(net.names[i] || names[i]);
        }
      }
    });
    sky.position.copy(camera.position);
    const tunnel = world.updateScenery(subject.s, view === 2 || finished);
    canvas.style.filter = tunnel ? "brightness(0.62)" : "none";
    const light = count > 0 ? clamp(Math.ceil(5.04 - count), 0, 5) : 0;
    if (lastLight !== light) {
      audio.click(light ? 540 : 1010, 0.32);
      lastLight = light;
      if (light === 1) capture.event("grid:first-red");
      if (!light) {
        say("GO!", 1.1);
        audio.score?.cue("start");
        capture.event("music:start");
      }
    }
    boards?.gantry.setTime(replay?.time ?? me.tick / hz);
    world.signals.forEach((m, i) => {
      m.color.set(i < light ? "#ff2014" : "#370709");
    });
    world.line.visible = cfg.line && !finished;
    world.treeRange.value = gfx.vegetation && resolution.enabled("vegetation") ? 2800 : 280;
    const crowd = Math.max(
      0,
      1 - Math.abs(mod(me.s + t.length / 2, t.length) - t.length / 2) / 150,
    );
    let nearest = 1000,
      side = 0,
      closing = 0,
      otherRPM = 0;
    for (const b of cars)
      if (b !== me) {
        const dist = Math.hypot(me.x - b.x, me.z - b.z);
        if (dist < nearest) {
          nearest = dist;
          side = b.d - me.d;
          otherRPM = b.rpm;
          closing = (me.u - b.u) * Math.sign(b.s - me.s);
        }
      }
    if (nearest < 12 && me.u > 8) closeTime = elapsed + 1;
    audio.spatial(
      nearest,
      side,
      closing,
      otherRPM,
      tunnel ? 0.24 : crowd * 0.09,
    );
    audio.score?.set(
      podium
        ? "podium"
        : me.lap === laps - 1 && count === 0
          ? "final"
          : closeTime > elapsed
            ? "tense"
            : "calm",
    );
    if (me.lap > lastLap) {
      lastLap = me.lap;
      if (me.laps.at(-1) === Math.min(...me.laps)) audio.score?.cue("best");
    }
    const change = audience.step(
      elapsed,
      count,
      me.lap,
      laps,
      crowd > 0.42,
      nearest < 12 && me.u > 8,
      me.hit > 0.5,
      finished,
    );
    if (change) {
      capture.event("crowd:" + change);
      if (change === "impact") audio.score?.cue(change);
    }
    world.animateCrowd(sceneTime, audience.state);
    world.section?.update(
      camera, sceneTime, audience.state, cfg.density, cfg.lowMotion, crowd > 0.42,
      canvas.height,
    );
    const sliding =
      Math.max(...me.wheels.map((a) => Math.abs(a.slip))) > 0.22 && me.u > 12;
    if (chips && simulateChips) {
      const positions = chips.geometry.getAttribute("position");
      let n = 0;
      if (!finished)
        for (const chip of simulateChips(me, dt)) {
          if (chip.life > 0)
            positions.setXYZ(n++, chip.x, rise(t, chip.s) + chip.y, chip.z);
        }
      chips.visible = particles && n > 0;
      chips.geometry.setDrawRange(0, n);
      if (n) positions.needsUpdate = true;
    }
    // Contact sparks have a separate trigger and budget from tyre smoke.
    effects.visible = particles && !finished && !contacts && me.hit > 0.45;
    if (effects.visible) {
      effects.material.color.set("#ffb024");
      effects.count = gfx.tier === "Low" ? 20 : 60;
      for (let i = 0; i < effects.count; i++) {
        const f = (i / effects.count + elapsed * 2) % 1;
        flame.makeRotationY(i + elapsed);
        flame.setPosition(
          me.x - Math.cos(me.yaw) * (2 + f * 3) + Math.cos(i),
          0.2 + rise(t, me.s) + Math.sin(i) * f,
          me.z - Math.sin(me.yaw) * (2 + f * 3) + Math.sin(i),
        );
        effects.setMatrixAt(i, flame);
      }
      effects.instanceMatrix.needsUpdate = true;
    }
    if (elapsed - lastHud > 0.066 || lastHud < 0) {
      const { change } = update(view, lab, auto);
      if (change && count === 0 && !finished) {
        audience.step(
          elapsed,
          count,
          me.lap,
          laps,
          crowd > 0.42,
          nearest < 12,
          me.hit > 0.5,
          false,
          true,
        );
        capture.event("crowd:pass");
        closeTime = elapsed + 3;
      }
      for (const cls of ["tower", "dash", "lap", "map", "raceBar", "touch"])
        $(cls).hidden = finished || (cls === "tower" && lab);
      if (view === 1) $("dash").hidden = true;
      if (finished) $("lab").hidden = true;
      $("lights").innerHTML =
        arrival ? "" : online && count > 6
          ? "<b>Waiting for drivers to load</b>"
          : count > 0
            ? "<div>" +
              [0, 1, 2, 3, 4]
                .map((i) => '<i class="' + (i < light ? "on" : "") + '"></i>')
                .join("") +
              "</div><b>Hold " +
              (touch.matches
                ? "Gas"
                : cfg.keys.gas.replace("Key", "") + " or ↑") +
              " to launch</b>"
            : "";
      $("visor").hidden = view !== 1 || finished;
      $("visor").classList.toggle(
        "wet",
        !!rain && particles && wetUntil < elapsed,
      );
      if (!finished && count <= 0) {
        if (me.hit > 0.96) say("Yellow flag · Contact");
        else if (change)
          say(
            (change > 0 ? "+" : "") +
              change +
              " position" +
              (Math.abs(change) > 1 ? "s" : ""),
          );
        else if (
          elapsed > until &&
          elapsed > nextCaption &&
          cfg.captions &&
          crowd > 0.5
        ) {
          say("Crowd cheering", 1);
          nextCaption = elapsed + 20;
        }
      }
      let hint = "";
      if (!finished && !count && me.u < 3) {
        if (me.gear < 0)
          hint = touch.matches
            ? "Gas to drive forward"
            : "Reverse · ↑ to drive forward";
        else
          hint = touch.matches
            ? "Hold Brake for reverse"
            : "↑ Accelerate   ·   Hold ↓ to reverse   ·   R Reset";
      }
      $("cap").textContent = replay ? "" : elapsed < until ? caption : hint;
      lastHud = elapsed;
    }
    if (prevGear !== me.gear) {
      audio.click(175, 0.14);
      prevGear = me.gear;
    }
    audio.update(
      stopping ? 2200 + 7100 * power + (me.rpm - 2200) * stopSpeed / Math.max(1, me.u) :
        finished ? 0 : count ? 3600 + input.gas * 4600 : me.rpm,
      finished ? stopSpeed : Math.abs(me.u),
      finished ? Math.max(power, stopSlip * 0.65) : sliding ? 0.55 : 0,
      finished ? 0.75 : crowd * (0.29 + Math.abs(amplitude[audience.state])),
      view === 1,
    );
    // Both mirrors use one rear view. Bound its refresh rate independently
    // of the display and refresh immediately when entering the cockpit.
    // Time the whole render, including mirrors. Poll asynchronously and
    // stagger probes to avoid sampling a single phase of mirror refresh.
    if (debug && ext) passTimer ??= new PassTimer(gl, ext.TIME_ELAPSED_EXT);
    const ready = pending && gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE);
    const partsReady = passTimer?.ready();
    if (ext && (ready || partsReady)) {
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      if (disjoint) passTimer?.discard();
      else if (partsReady) passTimer?.collect();
      if (!disjoint && ready && pending) {
        const elapsedMs = gl.getQueryParameter(pending, gl.QUERY_RESULT) / 1e6;
        if (elapsedMs > 0 && elapsedMs < 150) {
          gpuTotal += elapsedMs;
          gpuSamples++;
        }
      }
      if (pending && (ready || disjoint)) {
        gl.deleteQuery(pending);
        pending = null;
      }
    }
    const measure = ext && !pending && ++queryFrame % 7 === 0;
    if (measure) {
      pending = gl.createQuery();
      if (pending) gl.beginQuery(ext.TIME_ELAPSED_EXT, pending);
    }
    passTimer?.beginFrame(!!measure);
    const reflect = feature("reflection") && !finished;
    hero.finish.clearcoat.value = feature("paint") ? 1 : 0;
    hero.finish.reflectRear.value = reflect ? 1 : 0;
    shadows?.move(camera.position, feature("shadows"));
    if (day) {
      const flags = day.flags;
      flags.time.value = sceneTime;
      flags.haze.value = feature("haze") && !cfg.lowMotion ? 1 : 0;
      flags.relief.value = feature("surface") ? 1 : 0;
      flags.shade.value = high && feature("shadows") ? 1 : 0;
      flags.blur.value =
        gfx.motionBlur && !cfg.lowMotion && feature("blur")
          ? Math.min(0.024, Math.abs(subject.u) * 0.00032)
          : 0;
      if (flags.shade.value) {
        cascades ??= sunMaps(day, scene, renderer);
        passTimer?.start("Cascades");
        cascades.draw(camera);
        passTimer?.end();
      }
    }
    if (view !== 1 && !reflect) nextMirror = 0;
    if ((view === 1 || reflect) && !finished && now >= nextMirror) {
      nextMirror =
        now + (resolution.enabled("reflections") ? (high ? 49 : 96) : 145);
      const { x, z } = hero.g.position;
      const dx = Math.cos(-hero.g.rotation.y),
        dz = Math.sin(-hero.g.rotation.y);
      rearCamera.position.set(
        x - 2.4 * dx,
        0.91 + rise(t, me.s - 2.4),
        z - 2.4 * dz,
      );
      rearCamera.lookAt(x - 50 * dx, 0.2 + rise(t, me.s - 50), z - 50 * dz);
      hero.g.visible = false;
      world.line.visible = false;
      // A spectator is only a few pixels tall in a 96 px mirror.
      const showAudience = world.section?.audience.visible;
      if (world.section) world.section.audience.visible = false;
      if (!high) {
        for (const model of models)
          model.chooseDetail(rearCamera.position, true);
        world.mirrorDetails.visible = false;
      }
      renderer.setRenderTarget(rearTarget);
      // Fit the sky inside the 420 m rear camera frustum.
      if (day?.sunset || day?.night || rain) sky.scale.setScalar(0.2);
      passTimer?.start("Rear");
      renderer.render(scene, rearCamera);
      passTimer?.end();
      captureRearProjection(hero.finish.rearProjection.value, rearCamera);
      if (day?.sunset || day?.night || rain) {
        sky.scale.setScalar(1);
        sky.updateMatrixWorld();
      }
      if (!high) {
        world.mirrorDetails.visible = true;
        for (const model of models) model.chooseDetail(camera.position);
      }
      if (world.section) world.section.audience.visible = !!showAudience;
      renderer.setRenderTarget(null);
      world.line.visible = cfg.line;
      hero.g.visible = true;
      // The rear pass has already updated every object's world matrix.
      scene.matrixWorldAutoUpdate = false;
    }
    if (reflect && rain?.liveReflection) {
      passTimer?.start("Wet reflection");
      rain.reflect(renderer, camera, hero.g);
      passTimer?.end();
    }
    const shafts =
      gfx.rays &&
      hasDaylight(cfg.weather) &&
      resolution.enabled("atmosphere");
    const bloom = gfx.bloom && resolution.enabled("atmosphere");
    const reduced = cfg.lowMotion || !particles;
    if (smoke && replay?.cut) replay.rebuildSmoke(smoke, t, camera, reduced);
    let smokeVisible = false;
    if (smoke && !rain && count === 0) {
      if (stopping && slidingWinner && !reduced) {
        // Feed the existing rear-wheel emitters from the presentation pose.
        slidingWinner.u = stopSpeed;
        // Once the vapour reaches the lens, stop stacking full-screen
        // volumes behind an opaque transition.
        const plume = power * T.MathUtils.smoothstep(4.25 - finishElapsed, 0, .75);
        const strength = Math.round(Math.max(plume * 148, 140 * stopSlip * Math.min(1, stopSpeed / 9)));
        smokeVisible = smoke.update(sceneStep, [slidingWinner], [hero], camera, false,
          [{ smoke: (strength << 16) | (strength << 24) }]);
      } else if (!finished || replay) {
        smokeVisible = smoke.update(replay?.cut ? 0 : sceneStep, frame ?? cars, models, camera, reduced, replay?.smoke);
      }
    }
    if (replay) replay.cut = false;
    passTimer?.start("Main + post");
    if (podium && showPodium) renderer.render(podiumStage, camera);
    else if (post)
      post.present(scene, camera, shafts, bloom, resolution.enabled("atmosphere"), !!smokeVisible);
    else renderer.render(scene, camera);
    passTimer?.end();
    if (measure && pending) gl.endQuery(ext.TIME_ELAPSED_EXT);
    scene.matrixWorldAutoUpdate = true;
    capture.frame(
      podium
        ? "podium"
        : replay
          ? "replay"
          : finished
            ? "finish"
            : count > 0
              ? "grid"
              : "race",
      now,
      scale,
    );
    if (online && !arrival && ++loadingFrames === 2) net.loaded();
    if (!startTime || document.hidden) {
      startTime = now;
      frames = ms = gpuTotal = gpuSamples = 0;
      passTimer?.resetWindow();
    } else {
      frames++;
      ms += performance.now() - startCpu;
    }
    const windowMs = now - startTime;
    if (windowMs >= 1000 && frames) {
      const frameMs = windowMs / frames,
        cpuMs = ms / frames;
      const gpuMs = gpuSamples ? gpuTotal / gpuSamples : undefined;
      if (!finished && count <= 0) rain?.updateBudget(gpuMs, cpuMs);
      rate = Math.round(1000 / frameMs);
      if (cfg.meter)
        $("frameMeter").textContent =
          rate + " FPS · " + frameMs.toFixed(1) + " ms";
      if (!finished) {
        windows++;
        if (frameMs > pacer.budget * 1.2) over++;
      }
      if (debug) {
        const info = renderer.info.render;
        $("debug").textContent =
          rate +
          " FPS / " +
          Math.round(1000 / pacer.budget) +
          "  ·  " +
          cpuMs.toFixed(1) +
          " ms CPU\n" +
          info.calls +
          " draws  ·  " +
          Math.round(info.triangles / 1000) +
          "k tris · " +
          textureBudget(scene, room) +
          " MiB\n" +
          hz +
          " Hz  ·  " +
          scale.toFixed(2) +
          "×  ·  GPU " +
          (gpuMs === undefined ? "n/a" : gpuMs.toFixed(1) + " / " + gpuBudgetMs + " ms") +
          "\n" +
          gpuName +
          "\n" +
          canvas.width +
          " × " +
          canvas.height +
          " · " +
          gfx.label +
          " · Stage " +
          resolution.stage +
          (passTimer?.report() ?? "");
      }
      if (adaptive && liveQuality === "Original" && !finished)
        resolution.update({ frameMs, cpuMs, gpuMs, budget: pacer.budget });
      startTime = now;
      frames = ms = gpuTotal = gpuSamples = 0;
    }
    $("debug").hidden = !debug;
    raf = requestAnimationFrame(render);
  }
  raf = requestAnimationFrame(render);
  return clean;
}
