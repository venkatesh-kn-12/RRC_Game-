import { baseline } from "./inference";
import { roomSocket } from "./roomSocket";
import { RoomMotion } from "./roomMotion";
import { roomCode } from "../shared/hosting";
import { runs } from "./records";
import type { Model } from "../sim/policy";
let selectedModel: Model | undefined;
import { config, builtins, esc, teams, save } from "./state";
import { botCount, raceCapacity } from "../shared/grid";
import { mapData, filters, attribution, inGroup } from "./maps";
import { tracks } from "../sim/tracks";
import { popup, modal, go, notice, btn } from "./main";
import { playerAids, type Car, type Input } from "../sim/physics";
import { icon } from "./icons";
import { botLevels as levels, racePace, botLevel } from "../shared/bots";
import "./lobby.css";
let socket: WebSocket | undefined,
  key = "",
  code = "",
  playing = false,
  loaded = false,
  attempt = 0,
  retries = 0;
export const net = {
  id: 0,
  bots: 0,
  jolt: false,
  model: undefined as Model | undefined,
  start: 0,
  names: [] as string[],
  colors: [] as string[],
  ceremony: true,
  brakeHelp: false,
  motion: new RoomMotion(),
  self: undefined as Car | undefined,
  send: (input: Input) => {
    if (socket && socket.bufferedAmount < 2048) send({ cmd: "drive", ...input });
  },
  loaded: () => {
    loaded = true;
    send({ cmd: "loaded" });
  },
  reset: () => send({ cmd: "reset" }),
  leave,
};
function send(message: unknown) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(message));
}
function leave() {
  attempt++;
  if (socket) {
    if (key) send({ cmd: "leave" });
    socket.onclose = null;
    socket.onmessage = null;
    socket.onopen = null;
    socket.close();
    socket = undefined;
  }
  key = code = "";
  playing = loaded = false;
  retries = 0;
  net.start = 0;
  net.bots = 0;
  net.jolt = false;
  net.motion.clear();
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
const weather = ["Clear", "Sunset", "Night", "Rain"];
type Rules = {
  jolt: boolean;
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
  jolt: config.jolt,
  track: config.track < builtins ? config.track : 0,
  laps: config.laps,
  bots: botCount(config.bots),
  weather: config.weather,
  skill: racePace(config.difficulty),
  ceremony: config.ceremony,
  contact: true,
  assist: playerAids.assist,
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
      )}</select></label><div class="entry"><div class="panel">${header("Host a race")}<p>Create a room and send the code to up to seven friends.</p><button class="primary" id="host">Create room ${icon("arrow", 18)}</button></div><div class="panel">${header(invitation ? "You’re invited" : "Race with friends")}<input placeholder="Room code" aria-label="Six-character room code" id="code" maxlength="6" autocomplete="off" spellcheck="false" value="${esc(invitation)}"><button class="${invitation ? "primary" : "secondary"}" id="join">Join room</button></div></div><p class="hint" id="connecting" role="status"></p><p class="error" role="alert"></p></section>`,
  );
  modal.addEventListener("close", cancel);
  $("host").onclick = () => connect("create");
  $("join").onclick = () => {
    code = roomCode($("code").value);
    if (!code) {
      modal.querySelector(".error")!.textContent =
        "Enter the six characters from your invite.";
      return;
    }
    connect("join");
  };
  $("code").onpaste = (e) => {
    const text = e.clipboardData?.getData("text").trim() || "";
    const pasted =
      roomCode(text) ||
      (URL.canParse(text)
        ? roomCode(new URL(text).searchParams.get("room") || "")
        : "");
    if (pasted) {
      e.preventDefault();
      $("code").value = pasted;
    }
  };
  if (invitation) $("join").focus();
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
 <section class="invite"><div><small class="tiny">Room code</small><div class="roomCode">${code}</div></div><div class="actions"><button class="secondary" id="copyCode">Copy code</button><button class="secondary" id="invite">Copy invite</button><button class="secondary" id="shareLink">Share</button></div></section>
 <p class="hint" id="feedback" role="status">${local ? "This link opens on this computer. Use the hosted game address to invite friends." : "Friends can enter this code in Multiplayer or open your invite link."}</p>
 <section class="lobbyGrid"><div class="panel roster">${header("Drivers · " + drivers.length + " / " + raceCapacity)}
 ${drivers.map((p, i) => `<div class="row" style="--paint:${p.color}"><div><b>${esc(p.name)}</b> ${i === id ? "(you)" : ""}${i === 0 ? "<br><small>Host</small>" : ""}</div><small class="${p.ready ? "ready" : ""}">${p.away ? "Reconnecting" : p.ready ? "Ready" : "In garage"}</small></div>`).join("")}
 <small>${m.bots ? "+ " + m.bots + " AI drivers · " + botLevel(m.skill) : "Human drivers only"}</small><small>Eight cars total. Friends replace AI drivers as the grid fills.</small><small>All drivers confirm again when the host changes race settings.</small>
 </div><div class="panel"><div class="preview"><div><h3>${esc(tracks[m.track].name)}</h3><small>${map.length.toFixed(3)} km · ${(map.length * m.laps).toFixed(1)} km total</small>${id ? "" : '<button id="change">Change circuit ' + icon("next", 14) + "</button>"}</div>${map.svg}</div>
 <div class="settingsGrid">${select(
   "laps",
   "Laps",
   Array.from({ length: 12 }, (_, i) => i + 1),
   m.laps,
 )}${select("weather", "Conditions", weather, m.weather)}${select(
   "bots",
   "AI drivers",
   Array.from({ length: raceCapacity - drivers.length + 1 }, (_, i) => i),
   m.bots,
 )}${select("pace", "AI pace", levels, botLevel(m.skill))}${select("contact", "Car contact", ["On", "Ghosts"], m.contact ? "On" : "Ghosts")}${select("ceremony", "Ceremony", ["On", "Off"], m.ceremony ? "On" : "Off")}${select("collisions", "Collisions", ["Classic", "Jolt (experimental)"], m.jolt ? "Jolt (experimental)" : "Classic")}</div>
 </div></section>
 <div class="actions">${btn("close", "Leave room")}<button class="${drivers[id].ready ? "secondary" : "primary"}" id="ready">${drivers[id].ready ? "Unready" : "Ready up"}</button>${id === 0 ? '<button class="primary" id="start" ' + (ready ? "" : "disabled") + ">Start race " + icon("arrow") + "</button>" : ""}</div></div>`,
  );
  const copy = async (text: string) => {
    const feedback = $("feedback");
    try {
      await navigator.clipboard.writeText(text);
      feedback.textContent =
        (text === code ? "Code copied · " : "Invite copied · ") + text;
    } catch {
      feedback.innerHTML = "Select and copy <code>" + esc(text) + "</code>";
    }
  };
  $("copyCode").onclick = () => copy(code);
  $("invite").onclick = () => copy(link.href);
  $("shareLink").onclick = async () => {
    if (!navigator.share) return copy(link.href);
    try {
      await navigator.share({
        title: "ApexLab",
        text: "Join my ApexLab race with code " + code,
        url: link.href,
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        await copy(link.href);
    }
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
          jolt: $("collisions").value === "Jolt (experimental)",
          skill: racePace($("pace").value),
          weather: $("weather").value,
          assist: playerAids.assist,
          ceremony: $("ceremony").value === "On",
          contact: $("contact").value === "On",
        });
    });
  }
}
function connectionFailed(message: string) {
  if (playing) {
    leave();
    go("Race");
    notice(message);
  } else {
    lobby(code);
    modal.querySelector(".error")!.textContent = message;
  }
}
async function connect(cmd: "create" | "join", deadline = Date.now() + 90000) {
  const sequence = ++attempt;
  if (socket) {
    socket.onclose = null;
    socket.onmessage = null;
    socket.close();
  }
  if ($("driver")) {
    $("host").disabled = $("join").disabled = $("code").disabled = true;
    $("connecting").textContent =
      "Connecting to the room server… The first visit can take a minute.";
    const seat = +$("pilotChoice").value;
    try {
      const model =
        seat < -1
          ? await baseline(seat === -2 ? "multi" : "single")
          : runs()[seat]?.model;
      if (sequence !== attempt) return;
      selectedModel = model;
    } catch (e) {
      if (sequence === attempt) connectionFailed(String(e));
      return;
    }
    net.model = selectedModel;
    config.driver = $("driver").value.trim() || "Guest Driver";
    save();
  }
  let ws: WebSocket;
  try {
    ws = roomSocket();
  } catch {
    return connectionFailed(
      "The multiplayer address is misconfigured. Contact the host.",
    );
  }
  socket = ws;
  let opened = false;
  const timeout = window.setTimeout(
    () => {
      if (socket === ws) ws.close();
    },
    key ? 5000 : Math.max(1, deadline - Date.now()),
  );
  ws.onopen = () => {
    if (socket !== ws) return;
    opened = true;
    send({
      cmd,
      code,
      key,
      name: config.driver,
      brakeHelp: config.setup.brakeHelp,
      model:
        selectedModel && !key
          ? { ...selectedModel, scores: [], note: "", name: "Driver" }
          : undefined,
      ...localRules(),
      color: config.color || teams[config.team][1],
    });
  };
  ws.onmessage = (e) => {
    if (socket !== ws) return;
    clearTimeout(timeout);
    const m = JSON.parse(e.data);
    if (m.error) return connectionFailed(m.error);
    if (m.cars) {
      if (net.motion.push(m.tick ?? m.self.tick, m.cars)) net.self = m.self;
      return;
    }
    code = m.code;
    key = m.key;
    net.id = m.id;
    const resumed = retries > 0;
    retries = 0;
    current = m;
    net.bots = current.bots;
    net.jolt = current.jolt === true;
    net.names = current.drivers.map((d) => d.name);
    net.colors = current.drivers.map((d) => d.color);
    net.ceremony = m.ceremony;
    net.brakeHelp = m.brakeHelp === true;
    if (m.start) {
      if (resumed) net.motion.clear();
      net.start = m.start - m.now + Date.now();
      if (resumed && loaded) net.loaded();
      if (!playing) {
        playing = true;
        Object.assign(config, {
          track: m.track,
          laps: m.laps,
          weather: m.weather,
        });
        go("online");
      }
      return;
    }
    if (!picker) roomView();
  };
  ws.onclose = () => {
    clearTimeout(timeout);
    if (socket !== ws) return;
    // A separate room service might still be waking from idle. Never replay
    // a create request after an established connection.
    if (
      !key &&
      !opened &&
      import.meta.env.VITE_ROOM_SERVER &&
      Date.now() + 3000 < deadline
    ) {
      setTimeout(() => {
        if (socket === ws) connect(cmd, deadline);
      }, 3000);
    } else if (key && retries++ < 8) {
      notice("Reconnecting…");
      setTimeout(() => {
        if (socket === ws) connect("join");
      }, 1300);
    } else {
      connectionFailed(
        "Room server unavailable. Check your connection and try again.",
      );
    }
  };
}
