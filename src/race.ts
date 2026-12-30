import { recorder } from "./capture";
import { CrowdEvents, amplitude, frameIntervals } from "./events";
import { textureBudget } from "./budget";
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
import { angle, Circuit, clamp, mod, barrierOffset } from "../sim/tracks";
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
import { liveryAtlas } from "./livery";
import { vehicle, V, flat } from "./model";
import { lights, studio, buildTrack, rise, slope } from "./world";
import { hud } from "./hud";
import { fullscreenButton } from "./fullscreen";
import { cinematic, celebration } from "./film";
type Frame = Pick<Car, "d" | "x" | "z" | "yaw" | "u" | "gear" | "steer" | "s">;
const sample = (c: Car): Frame => ({
  d: c.d,
  x: c.x,
  z: c.z,
  yaw: c.yaw,
  u: c.u,
  gear: c.gear,
  steer: c.steer,
  s: c.s,
});
export async function prepareRace() {
  const levels = await loadCars();
  return start.bind(null, levels);
}
function start(
  levels: Awaited<ReturnType<typeof loadCars>>,
  page: string,
  mode: number,
  onLap?: (time: number) => void,
) {
  const abort = new AbortController(),
    options = { signal: abort.signal };
  const renderer = new T.WebGLRenderer({
    antialias: cfg.quality !== "Low",
    powerPreference: "high-performance",
  });
  const canvas = renderer.domElement;
  stage.append(canvas);
  canvas.style.touchAction = "none";
  let scale =
    cfg.quality === "High"
      ? Math.min(devicePixelRatio, 2)
      : cfg.quality === "Medium"
        ? 1
        : 0.77;
  const garage = page === "Garage",
    online = page === "online",
    sandbox = page === "Physics Lab",
    trial = mode === 1 && !online;
  const camera = new T.PerspectiveCamera(50, 1, 0.035, 2800),
    scene = new T.Scene(),
    room = new T.Scene();
  const size = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight, false);
  };
  size();
  window.addEventListener("resize", size, options);
  const generator = new T.PMREMGenerator(renderer),
    environment = new RoomEnvironment(),
    target = generator.fromScene(environment, 0.04, 0.1, 100);
  scene.environment = room.environment = target.texture;
  scene.environmentIntensity = 0.39;
  room.environmentIntensity = 0.56;
  const rearTarget = new T.WebGLRenderTarget(512, 96),
    rearCamera = new T.PerspectiveCamera(34, 512 / 96, 0.18, 420);
  const gl = renderer.getContext() as WebGL2RenderingContext,
    ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  let pending: WebGLQuery | null = null,
    gpu = "n/a";
  environment.dispose();
  generator.dispose();
  let raf = 0,
    loadingFrames = 0;
  const capture = recorder(renderer, scene, room),
    audience = new CrowdEvents();
  const duel = !online && !sandbox && !garage && session.opponent,
    watch = online ? net.model : session.watch;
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
    audio.update();
    audio.score?.set("menu");
    audio.spatial(1000, 0, 0, 0, 0);
    if (duel) net.names = [];
    if (online) net.leave();
    for (const world of [scene, room])
      world.traverse((o) => {
        if (o instanceof T.Mesh && o.material.uniforms?.panorama)
          o.material.uniforms.panorama.value.dispose();
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
          for (const m of Array.isArray(o.material)
            ? o.material
            : [o.material]) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
    rearTarget.dispose();
    if (pending) gl.deleteQuery(pending);
    target.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
  const atlas = liveryAtlas();
  const hero = vehicle(levels, atlas, cfg.team);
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
      hero.finish.team = cfg.team;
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
  const skill =
    cfg.difficulty === "Easy" ? 0.76 : cfg.difficulty === "Hard" ? 1.04 : 0.91;
  const player = online ? net.id : 0,
    total = duel
      ? 2
      : online
        ? net.names.length + cfg.bots
        : trial || sandbox
          ? 1
          : cfg.bots + 1;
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
  const sky = lights(scene, t),
    world = buildTrack(scene, t);
  const models = cars.map((c, i) => {
    const obj = i === player ? hero : vehicle(levels, atlas, i, false);
    obj.finish.number = i % 24;
    if (online && net.colors[i]) obj.paintwork.color.set(net.colors[i]);
    scene.add(obj.g);
    obj.pose(c);
    return obj;
  });
  hero.mirror.map = rearTarget.texture;
  hero.mirror.color.set("#ffffff");
  const ghostKey =
    "apexGhost-" +
    (t.data.venue
      ? t.data.venue.layout + "-" + t.data.surface
      : JSON.stringify(t.data)) +
    "-" +
    hz;
  let ghostData: { time: number; frames: Frame[] } | undefined;
  try {
    if (trial) ghostData = JSON.parse(localStorage.getItem(ghostKey) || "null");
  } catch {}
  const ghost = trial && ghostData ? vehicle(levels, atlas, 1, false) : null;
  if (ghost) {
    scene.add(ghost.g);
    ghost.g.traverse((m) => {
      if (m instanceof T.Mesh) {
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
    finished = false,
    replay = false;
  const again = sessionStorage.apexWatchIntro === "1";
  if (!onLap) sessionStorage.removeItem("apexWatchIntro");
  const ceremony = online ? net.ceremony : cfg.ceremony;
  let intro =
      !onLap &&
      !online &&
      !sandbox &&
      !cfg.lowMotion &&
      (again || (cfg.intro && (!cfg.once || !localStorage.apexSeen))),
    filmTime = 0,
    count = sandbox ? 0 : 5.15,
    elapsed = 0;
  let sceneFilm: ReturnType<typeof cinematic> | undefined;
  if (intro) {
    studio(room);
    const show = vehicle(levels, atlas, cfg.team);
    show.paintwork.color.copy(hero.paintwork.color);
    room.add(show.g);
    sceneFilm = cinematic(room, camera, show, t, capture.event);
    void renderer.compileAsync(scene, camera).catch(() => {});
  }
  const input = neutral(),
    controls = new Map([[player, input]]),
    held = new Set<string>();
  let cinematicLaunch = false,
    lastLap = 0,
    closeTime = 0,
    retired = false;
  let caption = "",
    until = 0,
    nextCaption = 0,
    finishTime = 0,
    place = 0,
    showPodium: ReturnType<typeof celebration> | undefined;
  let chase = true,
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
    rate = 0,
    startTime = 0,
    ms = 0,
    slow = 0;
  let playingTime = 0,
    lastSnap = -1;
  const snaps: Frame[][] = [],
    previous = cars.map(sample);

  const effects = new T.InstancedMesh(
    new T.BoxGeometry(0.04, 0.04, 0.15),
    flat("#ffc345"),
    60,
  );
  scene.add(effects);
  effects.visible = false;
  const flame = new T.Matrix4();
  function say(s: string, duration = 1.6) {
    caption = s;
    until = elapsed + duration;
  }
  function pause() {
    if (onLap) return;
    if (intro) {
      if (filmTime >= 19.8) {
        cinematicLaunch = true;
        localStorage.apexSeen = "1";
        view = 0;
      }
      intro = false;
      filmTime = 20;
      app.querySelector(".movie")?.remove();
      app.querySelector(".skip")?.remove();
      chase = true;
      return;
    }
    if (finished) return;
    paused = true;
    held.clear();
    audio.update();
    popup(
      online ? "Race continues online" : "Paused",
      "<p>" +
        esc(t.data.name) +
        " · Lap " +
        (me.lap + 1) +
        " of " +
        laps +
        '</p><div class="actions"><button class="primary" id="resume">Resume</button>' +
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
    const retire = modal.querySelector<HTMLElement>("#retire");
    if (retire)
      retire.onclick = () => {
        retired = true;
        resume();
        results();
      };
  }
  function resume() {
    paused = false;
    modal.close();
    prevTime = 0;
  }
  function action(id: string) {
    if (onLap) return;
    if (id === "view") {
      view = (view + 1) % 3;
      chase = true;
      say(["Chase", "Driver", "Top"][view], 1);
    }
    if (id === "reset" && !finished) {
      if (online) net.reset();
      else reset(me, t, setup);
      chase = true;
      say("Back on track");
    }
    if (id === "pause") pause();
    if (id === "lab") lab = !lab;
    if (id === "auto" && !online) {
      auto = !auto;
      say(auto ? "Auto drive" : "Manual control");
    }
    if (id === "debug") debug = !debug;
    if (id === "tear") wetUntil = elapsed + 5;
  }
  const { $, update } = hud(t, cars, me, laps, hz, action);
  const touch = matchMedia("(any-pointer: coarse)");
  const tags = cars.map(() => {
    const el = document.createElement("div");
    el.className = "rival";
    $("hud").append(el);
    return el;
  });
  if (online || duel)
    $("lab").querySelector<HTMLElement>("[data-go=auto]")!.hidden = true;
  if (intro) {
    app
      .querySelector(".hud")!
      .insertAdjacentHTML(
        "afterend",
        '<div class="movie"><h2></h2><span class="subtitle"></span></div><button class="skip secondary">Skip  ·  Space</button>',
      );
    app.querySelector<HTMLElement>(".skip")!.onclick = pause;
  }
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat) return;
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
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () =>
      held.delete(b.dataset.drive!);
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
          JSON.stringify({ time: me.laps[0], frames: snaps.map((f) => f[0]) }),
        );
      } catch {
        notice("Storage full. Ghost not saved.");
      }
    }
    finished = true;
    onLap?.(me.laps[0]);
    finishTime = elapsed;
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
    $("result").querySelector<HTMLElement>("#replay")!.onclick = () => {
      replay = true;
      playingTime = 0;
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
    if (ceremony && !retired)
      showPodium = celebration(
        scene,
        new V(me.x, 14, me.z),
        order
          .slice(0, 3)
          .map((c) =>
            c === me ? cfg.color || teams[cfg.team][1] : teams[c.id % 6][1],
          ),
        place,
      );
  }
  function sim(dt: number, countdownDelta: number) {
    drive();
    if (online) {
      count = Math.max(0, (net.start - Date.now()) / 1000);
      if (net.self && lastServer !== net.self) {
        lastServer = net.self;
        Object.assign(me, net.self);
      }
      cars.forEach((c, i) => {
        const b = net.cars[i];
        if (b && c !== me) {
          const x = c.x,
            z = c.z,
            a = c.yaw,
            f = 1 - Math.exp(-dt * 24);
          Object.assign(c, b);
          c.x = x + (b.x - x) * f;
          c.z = z + (b.z - z) * f;
          c.yaw = a + angle(b.yaw - a) * f;
        }
      });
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
        });
      if (online) step(me, input, t, setup);
      else {
        if (
          recording &&
          !auto &&
          me.tick % Math.round(hz / 15) === 0 &&
          me.u > 4 &&
          me.damage === 0 &&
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
        if (recording && me.damage) crashedDemo = true;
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
        );
      }
      acc -= h;
      if (me.tick - lastSnap >= hz / 15) {
        snaps.push(cars.map(sample));
        lastSnap = me.tick;
        if (snaps.length > 16000) snaps.shift();
      }
    }
    if (me.done) results();
  }
  function cameraAt(c: Frame, dt: number, post = false) {
    const cs = Math.cos(c.yaw),
      sn = Math.sin(c.yaw),
      v = Math.max(0, c.u);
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
      const tv = Math.floor(playingTime / 4) % 2 === 0,
        p = t.at(c.s + (tv ? 18 : 2), tv ? 11 : -26);
      eye = new V(p.x, height + (tv ? 4.15 : 24), p.z);
      look = rel(0, 0.48);
      fov = tv ? 22 : 36;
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
    } else if (view === 2) {
      eye = rel(-cfg.height * 0.17, cfg.height);
      look = rel(7, 0);
      fov = 54;
    } else {
      const lift = cfg.lowMotion ? 0 : me.wheels[0].travel * 0.89;
      eye = rel(-6.72 - v * 0.013, 2.39 + lift);
      look = rel(5.8 + v * 0.047, 0.48);
      fov = 49 + (cfg.lowMotion ? 0 : v * 0.098);
    }
    if (camera.aspect < 1 && view !== 1) fov += 19;
    const snap = chase || cfg.lowMotion || view === 1 || post;
    camPosition.lerp(eye, snap ? 1 : 1 - Math.exp(-dt * 15));
    focus.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 20));
    // Keep the chase camera on the track side of the fence.
    if (view === 0 && !post) {
      const p = t.project(camPosition.x, camPosition.z, me.s);
      const max = t.data.width / 2 + barrierOffset(t.data) - 1.6;
      const over = p.d - clamp(p.d, -max, max);
      camPosition.x += over * Math.sin(p.yaw);
      camPosition.z -= over * Math.cos(p.yaw);
    }
    camera.position.copy(camPosition);
    camera.lookAt(focus);
    if (view === 1 && !cfg.stable && !cfg.lowMotion && !post)
      camera.rotateZ(-me.roll - t.bank(me.s));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    chase = false;
  }
  function tune(fps: number) {
    if (cfg.auto && fps < 46 && scale > 0.62 && ++slow >= 2) {
      scale = Math.max(0.62, scale * 0.82);
      size();
      slow = 0;
    }
  }
  let filmWindow = 0,
    filmFrames = 0;
  function render(now: number) {
    const { presentation, simulation: dt } = frameIntervals(prevTime, now);
    prevTime = now;
    if (paused && !online) {
      raf = requestAnimationFrame(render);
      return;
    }
    elapsed += dt;
    $("hud").hidden = intro;
    if (intro) {
      filmTime += presentation;
      if (!filmWindow) filmWindow = now;
      filmFrames++;
      if (now - filmWindow >= 1000) {
        tune((1000 * filmFrames) / (now - filmWindow));
        filmFrames = 0;
        filmWindow = now;
      }
      const shot = sceneFilm!(filmTime);
      app.querySelector(".subtitle")!.textContent = cfg.captions
        ? shot.cue
        : "";
      app.querySelector(".movie h2")!.textContent =
        filmTime > 16 ? "APEXLAB" : "";
      renderer.render(room, camera);
      capture.frame("cinematic", now, scale);
      if (filmTime >= 19.8) pause();
      raf = requestAnimationFrame(render);
      return;
    }
    if (!finished) sim(dt, presentation);
    const since = elapsed - finishTime,
      podium =
        finished &&
        since > (cfg.lowMotion || retired || !ceremony ? 0.15 : 3.4) &&
        !replay;
    if (finished) playingTime += dt;
    $("result").hidden = !podium;
    if (podium && showPodium) {
      camera.fov = 43;
      camera.updateProjectionMatrix();
      showPodium(since, camera);
    } else {
      const frame = replay
        ? snaps[Math.max(0, snaps.length - 180) + Math.floor(playingTime * 15)]
        : undefined;
      if (replay && (!frame || playingTime >= 12)) replay = false;
      cars.forEach((c, i) => {
        const model = models[i];
        const pose = frame
          ? { ...c, ...frame[i] }
          : finished && !cfg.lowMotion && !retired
            ? { ...c }
            : c;
        if (finished && !frame && !cfg.lowMotion && !retired) {
          const a = Math.min(1, since / 3.4);
          pose.s = c.s + Math.min(60, c.u * 1.7) * (2 * a - a * a);
          pose.d = c.d * (1 - a) + a * (i === player ? 2 : -2);
          Object.assign(pose, t.at(pose.s, pose.d));
          if (cfg.burnout && place === 1 && i === player)
            pose.yaw += Math.PI * 2 * a;
        }
        model.g.visible =
          i === player || Math.hypot(pose.x - me.x, pose.z - me.z) < 340;
        if (model.g.visible) {
          model.pose(pose, i === player && view === 1 && !finished);
          const bank = t.bank(pose.s);
          model.g.position.y = rise(t, pose.s) - pose.d * Math.tan(bank);
          model.g.rotation.order = "YZX";
          model.g.rotation.z = slope(t, pose.s);
          model.g.rotation.x = bank;
          if (!online && !finished && count <= 0) {
            const p = previous[i],
              f = clamp(1 - acc / h, 0, 1);
            model.g.position.x += (p.x - c.x) * f;
            model.g.position.z += (p.z - c.z) * f;
            model.g.rotation.y -= angle(p.yaw - c.yaw) * f;
          }
        }
      });
      if (ghost && ghostData) {
        const f = ghostData.frames[Math.floor((me.tick / hz) * 15)];
        ghost.g.visible = !!f && !finished && me.tick > hz;
        if (f) {
          ghost.pose({ ...me, ...f });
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
      cameraAt(
        frame?.[player] ||
          (finished && !cfg.lowMotion && !retired
            ? {
                ...me,
                ...t.at(
                  me.s +
                    Math.min(60, me.u * 1.7) *
                      (2 * clamp(since / 3.4, 0, 1) -
                        clamp(since / 3.4, 0, 1) ** 2),
                ),
              }
            : smooth),
        dt,
        finished,
      );
      if (cinematicLaunch && !finished && me.tick < hz * 1.6) {
        const k = clamp(count / 5.15 + (0.28 - (me.tick / hz) * 0.175), 0, 1);
        camera.position.y += 3.3 * k;
        camera.lookAt(me.x, models[player].g.position.y + 0.65, me.z);
      }
    }
    camera.updateMatrixWorld();
    for (const model of models) model.chooseDetail(camera.position);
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
        tag.style.left = 50 + v.x * 50 + "%";
        tag.style.top = 50 - v.y * 50 + "%";
        if (elapsed - lastHud > 0.066)
          tag.innerHTML =
            1 +
            cars.filter((b) => b.s > c.s).length +
            '<i style="background:' +
            teams[i % 6][1] +
            '"></i>' +
            esc(net.names[i] || names[i]);
      }
    });
    sky.position.copy(camera.position);
    const tunnel = world.updateScenery(me.s, view === 2 || finished);
    canvas.style.filter = tunnel ? "brightness(0.62)" : "none";
    const light = count > 0 ? clamp(Math.ceil(5.04 - count), 0, 5) : 0;
    if (lastLight !== light) {
      audio.click(light ? 540 : 1010, 0.32);
      lastLight = light;
      if (!light) {
        say(cinematicLaunch ? "APEXLAB · GO!" : "GO!", 1.1);
        audio.score?.cue("start");
        capture.event("music:start");
      }
    }
    world.signals.forEach((m, i) => {
      m.color.set(i < light ? "#ff2014" : "#370709");
    });
    world.line.visible = cfg.line && !finished;
    world.rain.position.copy(camera.position);
    world.rain.position.y -= (elapsed * 15) % 3;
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
    world.pulse.value = cfg.lowMotion ? 0 : amplitude[audience.state];
    world.wave.value = audience.state === "wave" ? 1 : 0;
    world.animateCrowd(elapsed, audience.state, scale);
    world.cheer.value = cfg.lowMotion
      ? 0
      : elapsed * (finished ? 14 : 5 + crowd * 3);
    world.crowd.visible =
      podium ||
      camera.position.distanceTo(world.stands.getWorldPosition(new V())) < 230;
    const sliding =
      Math.max(...me.wheels.map((a) => Math.abs(a.slip))) > 0.22 && me.u > 12;
    effects.visible =
      !finished &&
      (me.hit > 0.45 || sliding || (t.data.surface === "wet" && me.u > 13));
    if (effects.visible) {
      effects.material.color.set(me.hit > 0.45 ? "#ffb024" : "#b5bcc2");
      for (let i = 0; i < 60; i++) {
        const f = (i / 60 + elapsed * 2) % 1;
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
        online && count > 6
          ? "<b>Waiting for drivers to load</b>"
          : count > 0
            ? "<div>" +
              [0, 1, 2, 3, 4]
                .map((i) => '<i class="' + (i < light ? "on" : "") + '"></i>')
                .join("") +
              "</div><b>Hold " +
              (touch.matches ? "Gas" : cfg.keys.gas.replace("Key", "") + " or ↑") +
              " to launch</b>"
            : "";
      $("visor").hidden = view !== 1 || finished;
      $("visor").classList.toggle(
        "wet",
        cfg.weather === "Rain" && wetUntil < elapsed,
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
          hint = touch.matches ? "Gas to drive forward" : "Reverse · ↑ to drive forward";
        else
          hint = touch.matches
            ? "Hold Brake for reverse"
            : "↑ Accelerate   ·   Hold ↓ to reverse   ·   R Reset";
      }
      $("cap").textContent = elapsed < until ? caption : hint;
      lastHud = elapsed;
    }
    if (prevGear !== me.gear) {
      audio.click(175, 0.14);
      prevGear = me.gear;
    }
    audio.update(
      finished ? 0 : count ? 3600 + input.gas * 4600 : me.rpm,
      finished ? 0 : Math.abs(me.u),
      sliding ? 0.55 : 0,
      finished ? 0.75 : crowd * (0.29 + Math.abs(amplitude[audience.state])),
      view === 1,
    );
    if (view === 1 && !finished && frames % 3 === 0) {
      const x = Math.cos(me.yaw),
        z = Math.sin(me.yaw);
      rearCamera.position.set(
        me.x - 2.4 * x,
        0.91 + rise(t, me.s - 2.4),
        me.z - 2.4 * z,
      );
      rearCamera.lookAt(me.x - 50 * x, 0.2 + rise(t, me.s - 50), me.z - 50 * z);
      hero.g.visible = false;
      renderer.setRenderTarget(rearTarget);
      renderer.render(scene, rearCamera);
      renderer.setRenderTarget(null);
      hero.g.visible = true;
    }
    if (
      ext &&
      pending &&
      gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE)
    ) {
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
        gpu =
          (gl.getQueryParameter(pending, gl.QUERY_RESULT) / 1e6).toFixed(1) +
          " ms";
      gl.deleteQuery(pending);
      pending = null;
    }
    const measure = ext && !pending && frames % 12 === 0;
    if (measure) {
      pending = gl.createQuery();
      if (pending) gl.beginQuery(ext.TIME_ELAPSED_EXT, pending);
    }
    renderer.render(scene, camera);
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
    if (online && ++loadingFrames === 2) net.loaded();
    if (measure && pending) gl.endQuery(ext.TIME_ELAPSED_EXT);
    frames++;
    ms += performance.now() - now;
    if (!startTime) startTime = now;
    if (now - startTime > 1000) {
      rate = Math.round((frames * 1000) / (now - startTime));
      const info = renderer.info.render;
      $("debug").textContent =
        rate +
        " FPS  ·  " +
        (ms / frames).toFixed(1) +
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
        gpu;
      tune(rate);
      startTime = now;
      frames = ms = 0;
    }
    $("debug").hidden = !debug;
    raf = requestAnimationFrame(render);
  }
  raf = requestAnimationFrame(render);
  return clean;
}
