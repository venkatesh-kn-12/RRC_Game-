import { baseline } from "./inference";
import { roomSocket } from "./roomSocket";
import { runs, session } from "./records";
import { go } from "./main";
import { config, esc, formatTime, builtins } from "./state";
import { $, options } from "./academy";
import { tracks } from "../sim/tracks";
import "./training.css";
export function models(el: HTMLElement) {
  const list = runs(),
    choices =
      list
        .map(
          (r, i) =>
            '<option value="' +
            i +
            '">' +
            esc(r.model.name) +
            " · " +
            r.model.kind +
            " · " +
            r.model.updates +
            "</option>",
        )
        .join("") +
      '<option value="-2">BC+PPO · mixed</option><option value="-3">BC+PPO · single</option>';
  el.innerHTML = `<div class="eduHero" style="background-image:linear-gradient(90deg,#090911 2%,#0b0e17dd 43%,transparent),url(/mode0.webp)"><div class="tag"><i class="slashes"></i>Model races</div><h2>Race your driver</h2><p>Bring a saved policy to the grid. Compare two drivers or get behind the wheel yourself.</p></div><div class="labcols"><div class="adjust"><h3>Head to head</h3><label>Circuit<select id="duelTrack">${options(Math.min(config.track, builtins - 1))}</select></label><label>First seat<select id="seat"><option value="-1">You · manual</option>${choices}</select></label><label>Opponent<select id="versus">${choices || "<option>Train a driver first</option>"}</select></label><label>Neural driver assist<select id="pilotMix"><option value="0">Off · independent</option><option value="0.2">20% pilot input</option><option value="0.4">40% pilot input</option></select></label><label><input type="checkbox" id="modelCeremony" ${config.ceremony ? "checked" : ""}> Ceremony</label><button class="primary" id="duel" ${choices ? "" : "disabled"}>Start duel</button><p>One lap in dry conditions. Use C to change views.</p></div><div class="work"><div class="row"><h3 id="courseName"></h3><button class="secondary" id="refresh">Refresh</button></div><p>Verified one-lap room races with ghost contact, from this server session. A reset or hard impact disqualifies a run.</p><div id="board"></div></div><div class="adjust"><h3>Race with friends</h3><p>Enter a room with a saved policy or drive manually. Each player can bring a different policy. Only the weights and settings needed to drive are sent.</p><button id="onlineRace" class="primary">Enter lobby</button><p>Use external game adapters only with permission from the owner and other players. Bots can violate game rules.</p></div></div>`;
  const val = (s: string) => +$<HTMLSelectElement>(s).value;
  $("#duel").onclick = async () => {
    const seat = async (i: number) =>
      i < -1 ? baseline(i === -2 ? "multi" : "single") : list[i]?.model;
    session.watch = await seat(val("#seat"));
    session.opponent = await seat(val("#versus"));
    session.pilotMix = val("#pilotMix");
    config.ceremony = $<HTMLInputElement>("#modelCeremony").checked;
    config.track = val("#duelTrack");
    await go("mode0");
    await go("launch");
  };
  $("#onlineRace").onclick = async () => {
    config.track = val("#duelTrack");
    await go("mode2");
    await go("launch");
  };
  let socket: WebSocket | undefined;
  function refresh() {
    socket?.close();
    const index = val("#duelTrack");
    $("#courseName").textContent = tracks[index].name + " · Room records";
    const board = $("#board");
    board.textContent = "Loading records…";
    let ws: WebSocket;
    try {
      ws = roomSocket();
    } catch {
      board.textContent = "Room records are unavailable.";
      return;
    }
    socket = ws;
    ws.onopen = () => ws.send(JSON.stringify({ cmd: "board", track: index }));
    ws.onerror = () =>
      (board.textContent = "Records unavailable. Check the room server.");
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (!data.board) {
        board.textContent = "Records unavailable.";
        return;
      }
      board.innerHTML = ["Human", "PPO", "Imitation", "BC+PPO"]
        .map((category) => {
          const records = data.board.filter(
            (s: any) => s.category === category,
          );
          return (
            "<h3>" +
            category +
            "</h3>" +
            (records
              .map(
                (s: any, i: number) =>
                  "<p>" +
                  (i + 1) +
                  " · " +
                  esc(s.name) +
                  " · " +
                  formatTime(s.seconds) +
                  " · " +
                  esc(s.weather) +
                  " · " +
                  esc(s.assist) +
                  "</p>",
              )
              .join("") || "<p>No verified finishes yet</p>")
          );
        })
        .join("");
      ws.close();
    };
  }
  $("#refresh").onclick = $("#duelTrack").onchange = refresh;
  refresh();
  return () => socket?.close();
}
