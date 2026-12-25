import { baseline } from "./inference";
import { runs } from "./records";
import type { Model } from "../sim/policy";
let selectedModel: Model | undefined;
import { config, builtins, esc, teams, save } from "./state";
import { mapData, filters, attribution, inGroup } from "./maps";
import { tracks } from "../sim/tracks";
import { popup, modal, go, notice, btn } from "./main";
import { assists, type Car, type Input } from "../sim/physics";
import { icon } from "./icons";
import "./lobby.css";
let socket: WebSocket | undefined,
  key = "",
  code = "",
  playing = false,
  retries = 0;
export const net = {
  id: 0,
  model: undefined as Model | undefined,
  start: 0,
  names: [] as string[],
  colors: [] as string[],
  ceremony: true,
  assist: "Assisted",
  cars: [] as Car[],
  self: undefined as Car | undefined,
  send: (input: Input) => send({ cmd: "drive", ...input }),
  loaded: () => send({ cmd: "loaded" }),
  reset: () => send({ cmd: "reset" }),
  leave,
};
function send(message: unknown) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(message));
}
function leave() {
  if (socket) {
    socket.onclose = null;
    socket.close();
    socket = undefined;
  }
  key = code = "";
  playing = false;
  net.cars = [];
  net.model = undefined;
  selectedModel = undefined;
  net.names = [];
  net.colors = [];
  net.self = undefined;
  modal.removeEventListener("close", cancel);
}
function cancel() {
  if (!playing) leave();
}
const $ = (id: string) => modal.querySelector<HTMLInputElement>("#" + id)!;
const header = (s: string) =>
  '<div class="tag"><i class="slashes"></i>' + s + "</div>";
const skill = [0.76, 0.91, 1.04];
const levels = ["Easy", "Normal", "Hard"];
const weather = ["Clear", "Sunset", "Night", "Rain"];
type Rules = {
  track: number;
  weather: string;
  laps: number;
  bots: number;
  ceremony: boolean;
  contact: boolean;
  skill: number;
  assist: string;
};
type Room = Rules & {
  id: number;
  drivers: { name: string; ready: boolean; away: boolean; color: string }[];
};
const localRules = (): Rules => ({
  track: config.track < builtins ? config.track : 0,
  laps: config.laps,
  bots: Math.min(config.bots, 12),
  weather: config.weather,
  skill: skill[levels.indexOf(config.difficulty)],
  ceremony: config.ceremony,
  contact: true,
  assist: config.setup.assist,
});
let picker = "",
  current: Room;
export function lobby(invitation = "") {
  leave();
  picker = "";
  popup(
    "Multiplayer",
    `<section class="brief"><label class="field">Driver name <input maxlength="16" id="driver" value="${esc(config.driver)}"></label><label class="field">Controls<select id="pilotChoice"><option value="-1">Manual</option><option value="-2">BC+PPO · mixed</option><option value="-3">BC+PPO · single</option>${runs()
      .map(
        (r, i) =>
          '<option value="' +
          i +
          '">' +
          esc(r.model.name) +
          " · " +
          r.model.kind +
          "</option>",
      )
      .join(
        "",
      )}</select></label><div class="entry"><div class="panel">${header("Host a race")}<p>Pick a track and invite up to seven friends. Add AI drivers to fill the grid.</p><button class="primary" id="host">Create room ${icon("arrow", 18)}</button></div><div class="panel">${header("Race with friends")}<input placeholder="Room code" id="code" maxlength="6" autocomplete="off" value="${esc(invitation)}"><button class="secondary" id="join">Join room</button></div></div><p class="error"></p></section>`,
  );
  modal.addEventListener("close", cancel);
  $("host").onclick = () => connect("create");
  $("join").onclick = () => {
    code = $("code").value.toUpperCase().trim();
    if (!/^[0-9A-F]{6}$/.test(code)) {
      modal.querySelector(".error")!.textContent =
        "Enter the six characters from your invite.";
      return;
    }
    connect("join");
  };
  $("code").onkeydown = (e) => {
    if (e.key === "Enter") $("join").click();
  };
}
function select(
  k: string,
  label: string,
  values: (number | string)[],
  value: number | string,
) {
  return (
    "<label>" +
    label +
    '<select id="' +
    k +
    '" ' +
    (current.id ? "disabled" : "") +
    ">" +
    values
      .map(
        (v) =>
          "<option " + (v === value ? "selected" : "") + ">" + v + "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
const types = ["Real", "Oval", "Original"] as const;
function selectTrack() {
  const list = tracks
    .slice(0, builtins)
    .map((d, i) => ({ d, i }))
    .filter(({ i }) => inGroup(i, picker));
  popup(
    "Choose circuit",
    `<div class="brief"><div class="filter">${types.map((type) => '<button data-type="' + type + '" class="' + (picker === type ? "selected" : "") + '">' + filters[type] + "</button>").join("")}<button id="random">Random</button></div><div class="picker">${list.map(({ d, i }) => `<button class="${i === current.track ? "selected" : ""}" data-track="${i}">${mapData(i).svg}${esc(d.name)}<small>${mapData(i).length.toFixed(3)} km${d.venue ? " · " + d.venue.turns + " turns" : ""}</small></button>`).join("")}</div>${picker === "Real" ? attribution : ""}<div class="actions"><button id="cancelPicker" class="secondary">Back to grid</button></div></div>`,
  );
  modal.querySelectorAll<HTMLElement>("[data-type]").forEach((el) => {
    el.onclick = () => {
      picker = el.dataset.type!;
      selectTrack();
    };
  });
  function pick(i: number) {
    picker = "";
    send({
      ...current,
      drivers: undefined,
      key: undefined,
      cmd: "configure",
      track: i,
    });
  }
  modal.querySelectorAll<HTMLElement>("[data-track]").forEach((el) => {
    el.onclick = () => pick(+el.dataset.track!);
  });
  $("random").onclick = () =>
    pick(list[Math.floor(Math.random() * list.length)].i);
  $("cancelPicker").onclick = () => {
    picker = "";
    roomView();
  };
}
function roomView() {
  const m = current,
    { id, drivers } = m;
  const map = mapData(m.track),
    ready = drivers.every((d) => d.ready && !d.away);
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set("room", code);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  popup(
    "Race lobby",
    `<div class="brief">
 <section class="invite"><div><small class="tiny">Room code</small><div class="roomCode">${code}</div></div><div class="actions"><button class="secondary" id="invite">Copy invite</button><button class="secondary" id="shareLink">Share</button></div></section>
 <p class="hint" id="feedback">${local ? "This address works on this computer. For other devices, open the game using the server’s network address." : ""}</p>
 <section class="lobbyGrid"><div class="panel roster">${header("Drivers · " + drivers.length + " / 8")}
 ${drivers.map((p, i) => `<div class="row" style="--paint:${p.color}"><div><b>${esc(p.name)}</b> ${i === id ? "(you)" : ""}${i === 0 ? "<br><small>Host</small>" : ""}</div><small class="${p.ready ? "ready" : ""}">${p.away ? "Reconnecting" : p.ready ? "Ready" : "In garage"}</small></div>`).join("")}
 <small>${m.bots ? "+ " + m.bots + " AI drivers · " + levels[skill.indexOf(m.skill)] : "Human drivers only"}</small><small>All drivers confirm again when the host changes race settings.</small>
 </div><div class="panel"><div class="preview"><div><h3>${esc(tracks[m.track].name)}</h3><small>${map.length.toFixed(3)} km · ${(map.length * m.laps).toFixed(1)} km total</small>${id ? "" : '<button id="change">Change circuit ' + icon("next", 14) + "</button>"}</div>${map.svg}</div>
 <div class="settingsGrid">${select(
   "laps",
   "Laps",
   Array.from({ length: 12 }, (_, i) => i + 1),
   m.laps,
 )}${select("weather", "Conditions", weather, m.weather)}${select(
   "bots",
   "AI drivers",
   Array.from({ length: 13 }, (_, i) => i),
   m.bots,
 )}${select("pace", "AI pace", levels, levels[skill.indexOf(m.skill)])}${select("assist", "Driving aids", assists, m.assist)}${select("contact", "Car contact", ["On", "Ghosts"], m.contact ? "On" : "Ghosts")}${select("ceremony", "Ceremony", ["On", "Off"], m.ceremony ? "On" : "Off")}</div>
 </div></section>
 <div class="actions">${btn("close", "Leave room")}<button class="${drivers[id].ready ? "secondary" : "primary"}" id="ready">${drivers[id].ready ? "Unready" : "Ready up"}</button>${id === 0 ? '<button class="primary" id="start" ' + (ready ? "" : "disabled") + ">Start race " + icon("arrow") + "</button>" : ""}</div></div>`,
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.href);
      $("feedback").textContent = "Invite copied · " + link.href;
    } catch {
      $("feedback").innerHTML = "<code>" + esc(link.href) + "</code>";
    }
  };
  $("invite").onclick = copy;
  $("shareLink").onclick = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "ApexLab", url: link.href });
    } catch {}
  };
  $("ready").onclick = () => send({ cmd: "ready" });
  if (!id) {
    $("start").onclick = () => send({ cmd: "start" });
    $("change").onclick = () => {
      picker = "Real";
      selectTrack();
    };
    modal.querySelectorAll("select").forEach((s) => {
      s.onchange = () =>
        send({
          cmd: "configure",
          track: m.track,
          laps: +$("laps").value,
          bots: +$("bots").value,
          skill: skill[levels.indexOf($("pace").value)],
          weather: $("weather").value,
          assist: $("assist").value,
          ceremony: $("ceremony").value === "On",
          contact: $("contact").value === "On",
        });
    });
  }
}
async function connect(cmd: string) {
  if (socket) {
    socket.onclose = null;
    socket.close();
  }
  if ($("driver")) {
    const seat = +$("pilotChoice").value;
    try {
      selectedModel =
        seat < -1
          ? await baseline(seat === -2 ? "multi" : "single")
          : runs()[seat]?.model;
    } catch (e) {
      notice(String(e));
      return;
    }
    net.model = selectedModel;
    config.driver = $("driver").value.trim() || "Guest Driver";
    save();
  }
  const ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/rooms",
  );
  socket = ws;
  ws.onopen = () =>
    send({
      cmd,
      code,
      key,
      name: config.driver,
      model: selectedModel
        ? { ...selectedModel, scores: [], note: "", name: "Driver" }
        : undefined,
      ...localRules(),
      color: config.color || teams[config.team][1],
    });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.error) {
      if (playing) {
        leave();
        go("Race");
        notice(m.error);
      } else {
        lobby();
        modal.querySelector(".error")!.textContent = m.error;
      }
      return;
    }
    if (m.cars) {
      net.cars = m.cars;
      net.self = m.self;
      return;
    }
    code = m.code;
    key = m.key;
    net.id = m.id;
    retries = 0;
    current = m;
    net.names = current.drivers.map((d) => d.name);
    net.colors = current.drivers.map((d) => d.color);
    net.ceremony = m.ceremony;
    net.assist = m.assist;
    if (m.start) {
      net.start = m.start - m.now + Date.now();
      if (!playing) {
        playing = true;
        Object.assign(config, {
          track: m.track,
          laps: m.laps,
          bots: m.bots,
          weather: m.weather,
        });
        go("online");
      }
      return;
    }
    if (!picker) roomView();
  };
  ws.onclose = () => {
    if (key && retries++ < 8) {
      notice("Reconnecting…");
      setTimeout(() => {
        if (socket === ws) connect("join");
      }, 1300);
    } else {
      leave();
      go("Race");
      notice("Room server unavailable");
    }
  };
}
