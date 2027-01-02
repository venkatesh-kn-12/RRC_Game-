import * as T from "three";
import { clamp } from "../sim/tracks";
import { Replay, shots, type Shot } from "./replay";
import "./replay.css";

function clock(t: number) {
  const seconds = Math.floor(t);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function replayControls(
  hud: HTMLElement,
  replay: Replay,
  camera: T.PerspectiveCamera,
  close: () => void,
) {
  const root = document.createElement("section");
  root.className = "replayPanel";
  root.setAttribute("aria-label", "Race replay");
  root.innerHTML = `<div class="replayBadge"><b>REPLAY</b><span></span></div>
  <div class="replayFly" hidden>
   <small>Drag to look · WASD to fly · Q/E for height</small>
   <div>${[
     ["KeyA", "Left"],
     ["KeyW", "Forward"],
     ["KeyS", "Back"],
     ["KeyD", "Right"],
     ["KeyQ", "Down"],
     ["KeyE", "Up"],
   ]
     .map(
       ([key, label]) =>
         '<button data-fly="' + key + '">' + label + "</button>",
     )
     .join("")}</div>
  </div>
  <div class="replayDock">
    <div class="replayScrub"><time></time><input type="range" aria-label="Race time" min="0" max="${replay.end}" value="${replay.time}" step="any"><time>${clock(replay.end)}</time></div>
    <div class="replayRow">
      <button class="replayPlay" title="Space">Pause</button>
      <select aria-label="Replay camera" title="Cycle with C">${shots.map((s) => "<option>" + s + "</option>").join("")}</select>
      <select aria-label="Replay speed"><option value="1">1×</option><option value="0.5">½×</option><option value="0.25">¼×</option></select>
      <button class="replayRange">Full race</button>
      <button class="replayExit" title="Escape">Exit</button>
    </div>
  </div>`;
  hud.append(root);
  const find = <E extends HTMLElement>(q: string) => root.querySelector<E>(q)!;
  const play = find<HTMLButtonElement>(".replayPlay"),
    range = find<HTMLButtonElement>(".replayRange");
  const time = find("time"),
    scrub = find<HTMLInputElement>("input"),
    badge = find(".replayBadge span"),
    fly = find(".replayFly");
  const [cameraSelect, speed] = root.querySelectorAll("select");
  const pressed = new Set<string>();
  const angles = new T.Euler(0, 0, 0, "YXZ");
  function changeShot(shot: Shot) {
    replay.shot = shot;
    cameraSelect.value = shot;
    root.classList.toggle("flying", shot === "Free");
    fly.hidden = shot !== "Free";
    if (shot === "Free") angles.setFromQuaternion(camera.quaternion, "YXZ");
    pressed.clear();
  }
  function toggle() {
    if (replay.paused && replay.time >= replay.end) replay.seek(0);
    replay.paused = !replay.paused;
  }
  cameraSelect.onchange = () => changeShot(cameraSelect.value as Shot);
  speed.onchange = () => {
    replay.rate = Number(speed.value);
  };
  scrub.oninput = () => {
    replay.paused = true;
    replay.seek(scrub.valueAsNumber);
  };
  range.onclick = () => {
    if (replay.full) replay.restart();
    else replay.seek(0);
  };
  play.onclick = toggle;
  find(".replayExit").onclick = close;
  for (const btn of root.querySelectorAll<HTMLElement>("[data-fly]")) {
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId);
      pressed.add(btn.dataset.fly!);
    };
    btn.onlostpointercapture = () => pressed.delete(btn.dataset.fly!);
  }
  let drag = -1,
    x = 0,
    y = 0;
  root.onpointerdown = (e) => {
    if (replay.shot !== "Free" || e.target !== root) return;
    drag = e.pointerId;
    x = e.clientX;
    y = e.clientY;
    root.setPointerCapture(drag);
  };
  root.onpointermove = (e) => {
    if (e.pointerId !== drag) return;
    angles.y -= (e.clientX - x) * 0.004;
    angles.x = clamp(angles.x - (e.clientY - y) * 0.004, -1.53, 1.53);
    x = e.clientX;
    y = e.clientY;
  };
  root.onlostpointercapture = (e) => {
    if (e.pointerId === drag) drag = -1;
  };
  root.onwheel = (e) => {
    if (replay.shot !== "Free") return;
    e.preventDefault();
    camera.fov = clamp(camera.fov + e.deltaY * 0.035, 12, 92);
    camera.updateProjectionMatrix();
  };
  return {
    key(e: KeyboardEvent) {
      if (e.code === "Escape") close();
      else if (e.code === "KeyC")
        changeShot(shots[(shots.indexOf(replay.shot) + 1) % shots.length]);
      else if (e.code === "Space") toggle();
      else if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
        if (
          e.target instanceof HTMLSelectElement ||
          e.target instanceof HTMLInputElement
        )
          return;
        replay.paused = true;
        replay.seek(replay.time + (e.code === "ArrowLeft" ? -1 : 1));
      } else return;
      e.preventDefault();
    },
    update(dt: number, keys: Set<string>) {
      if (replay.shot === "Free") {
        const down = (k: string) => Number(keys.has(k) || pressed.has(k));
        const travel = dt * (down("ShiftLeft") ? 46 : 12);
        camera.quaternion.setFromEuler(angles);
        camera.translateX((down("KeyD") - down("KeyA")) * travel);
        camera.translateZ((down("KeyS") - down("KeyW")) * travel);
        camera.position.y += (down("KeyE") - down("KeyQ")) * travel;
      }
      const title =
        replay.mode + (replay.event ? " · " + replay.event.kind : "");
      if (badge.textContent !== title) badge.textContent = title;
      const text = clock(replay.time);
      if (time.textContent !== text) time.textContent = text;
      scrub.value = String(replay.time);
      const state = replay.paused ? "Play" : "Pause";
      if (play.textContent !== state) play.textContent = state;
      const mode = replay.full ? "Highlights" : "Full race";
      if (range.textContent !== mode) range.textContent = mode;
    },
    dispose: () => root.remove(),
  };
}
