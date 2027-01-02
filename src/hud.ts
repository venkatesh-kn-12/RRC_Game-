import { config, esc, formatTime, names, teams } from "./state";
import { app, tool, btn } from "./main";
import { fullscreenButton } from "./fullscreen";
import { icon } from "./icons";
import { type Car } from "../sim/physics";
import { Circuit, clamp } from "../sim/tracks";
import { net } from "./lobby";
import "./onboard.css";
import "./hud.css";
export function hud(
  t: Circuit,
  cars: Car[],
  me: Car,
  laps: number,
  hz: number,
  events: (id: string) => void,
) {
  app.innerHTML = `<section class="hud">
 <div class="visor" hidden></div><div class="tower hudBox"></div><div class="lap hudBox"></div>
 <div class="raceBar">
   ${tool("view", "camera", "Switch camera (C)", "square")}
   <button data-go="reset" class="square reset" title="Reset on track">${icon("restart")}<span>Reset</span></button>
   ${tool("lab", "tune", "Physics lab (L)", "square")}
   ${fullscreenButton("square")}
   ${tool("pause", "pause", "Pause", "square")}
 </div>
 <canvas width="550" height="360" class="map"></canvas><div class="dash hudBox"></div>
 <div class="touch">
   <button data-drive="left" aria-label="Steer left">${icon("prev", 30)}</button>
   <button data-drive="right" aria-label="Steer right">${icon("next", 30)}</button>
   <button data-drive="brake" aria-label="Brake, hold to reverse"><span>Brake<small>Hold for R</small></span><span>R<small>Reverse</small></span></button>
   <button data-drive="gas">Gas</button>
 </div>
 <div class="lights"></div><div class="cap"></div>
 <div class="panel lab" hidden><div class="row"><h3>Physics Lab</h3>${tool("lab", "close", "Close lab")}</div><canvas width="660" height="540"></canvas><div id="values"></div><div class="actions">${btn("auto", "Toggle auto drive")}${btn("Race", "Exit")}</div></div>
 <div class="frameMeter" ${config.meter ? "" : "hidden"}>— FPS &nbsp; — ms</div>
 <div class="hudBox debug" hidden></div><section class="result panel" hidden></section></section>`;
  const $ = (cls: string) => app.querySelector<HTMLElement>("." + cls)!;
  for (const b of app.querySelectorAll<HTMLElement>("[data-go]"))
    b.onclick = () => events(b.dataset.go!);
  const ctx = app.querySelector<HTMLCanvasElement>(".map")!.getContext("2d")!;
  const angle = ((t.data.venue?.bearing || 0) * Math.PI) / 180,
    cs = Math.cos(angle),
    sn = Math.sin(angle);
  const xs = t.path.map((p) => cs * p.x - sn * p.z),
    zs = t.path.map((p) => sn * p.x + cs * p.z),
    minX = Math.min(...xs),
    minZ = Math.min(...zs);
  const scale = Math.min(
    490 / (Math.max(...xs) - minX),
    300 / (Math.max(...zs) - minZ),
  );
  const X = (x: number) => 30 + (x - minX) * scale,
    Y = (z: number) => 30 + (z - minZ) * scale;
  // The circuit never moves. Rasterise it once and redraw just the dots.
  const outline = document.createElement("canvas");
  outline.width = 550;
  outline.height = 360;
  const pen = outline.getContext("2d")!;
  pen.beginPath();
  xs.forEach((x, i) => {
    pen.lineTo(X(x), Y(zs[i]));
  });
  pen.closePath();
  pen.strokeStyle = "#080811b8";
  pen.lineWidth = 19;
  pen.stroke();
  pen.lineWidth = 9;
  pen.strokeStyle = "#fff";
  pen.stroke();
  const history: number[][] = [];
  function graph() {
    const ctx = app
      .querySelector<HTMLCanvasElement>(".lab canvas")!
      .getContext("2d")!;
    ctx.clearRect(0, 0, 660, 540);
    const c = me,
      w = c.wheels;
    const peak = (f: (i: (typeof w)[0]) => number) => Math.max(...w.map(f));
    history.push([
      peak((a) => Math.hypot(a.fx, a.fy)) / 11000,
      peak((a) => Math.abs(a.slip)) / 0.55,
      peak((a) => a.load) / 11000,
      peak((a) => a.usage),
      c.down / 20800,
      peak((a) => a.disc) / 900,
      peak((a) => Math.abs(a.travel)) / 0.065,
    ]);
    if (history.length > 100) history.shift();
    ctx.font = "bold 19px Segoe UI";
    [
      "Force  kN",
      "Slip  °",
      "Load  kN",
      "Grip  %",
      "Aero  kN",
      "Brake  °C",
      "Travel  mm",
    ].forEach((label, i) => {
      const y = 56 + i * 67;
      ctx.fillStyle = "#fff";
      ctx.fillText(label, 0, y - 16);
      ctx.fillStyle = "#ffffff11";
      ctx.fillRect(120, y - 45, 275, 46);
      ctx.strokeStyle = [
        "#76dbfa",
        "#ff9860",
        "#ffe96c",
        "#72f2ac",
        "#8aafff",
        "#ff594e",
        "#c8aaff",
      ][i];
      ctx.beginPath();
      history.forEach((v, j) => {
        ctx.lineTo(120 + j * 2.75, y - clamp(v[i], 0, 1) * 44);
      });
      ctx.stroke();
    });
    ctx.strokeStyle = "#ffffff80";
    ctx.beginPath();
    ctx.arc(535, 162, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.fillText("Friction circle", 464, 35);
    ctx.fillText("FL / FR / RL / RR", 447, 305);
    w.forEach((a, i) => {
      const peak = Math.hypot(a.fx, a.fy) || 1;
      ctx.fillStyle = ["#66dcff", "#ffd961", "#fa8174", "#77f5c1"][i];
      ctx.beginPath();
      ctx.arc(
        535 + (a.fy / peak) * a.usage * 101,
        162 - (a.fx / peak) * a.usage * 101,
        7,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.fillText(
        Math.round(a.load) + " N   " + Math.round(a.usage * 100) + "%",
        451,
        341 + i * 32,
      );
    });
    ctx.fillStyle = "#ddd";
    ctx.fillText("Peak per wheel • " + hz + " Hz", 1, 520);
    $("lab").querySelector("#values")!.textContent =
      "Downforce " +
      Math.round(c.down) +
      " N    ·    Drag " +
      Math.round(c.drag) +
      " N    ·    " +
      c.wheels[0].surface;
  }
  let rank = 0;
  function update(view: number, lab: boolean, auto: boolean) {
    const order = [...cars].sort(
      (a, b) =>
        b.lap - a.lap || (a.done && b.done ? a.tick - b.tick : b.s - a.s),
    );
    const pos = order.indexOf(me) + 1;
    $("lab").hidden = !lab;
    $("tower").hidden = lab;
    if (lab) graph();
    $("tower").innerHTML =
      "<h3>P" +
      pos +
      " <small>/ " +
      cars.length +
      "</small></h3>" +
      order
        .map((c, i) =>
          Math.abs(i - pos + 1) < 4
            ? `<div class="order ${c === me ? "me" : ""}"><b>${i + 1}</b><i style="background:${teams[c.id % 6][1]}"></i><span>${c === me && !net.model && !net.names[c.id]?.endsWith(" · 1") ? "YOU" : esc(net.names[c.id] || names[c.id])}</span><strong>${c.done ? "FIN" : i === 0 ? "LEAD" : "+" + Math.max(0, (order[0].s - c.s) / Math.max(c.u, 22)).toFixed(1)}</strong></div>`
            : "",
        )
        .join("");
    const parts = t.data.checkpoints.length + 1;
    if (view !== 1)
      $("lap").innerHTML =
        `<div class="row"><strong>LAP ${Math.min(me.lap + 1, laps)}/${laps}</strong><b>${formatTime((me.tick - me.lapStart) / hz)}</b></div><small>Best &nbsp; ${me.laps.length ? formatTime(Math.min(...me.laps)) : "–:––.–––"}</small><div class="sectors">${Array.from(
          { length: parts },
          (_, i) => {
            const s = me.splits[me.lap * parts + i],
              best = Math.min(...me.splits.filter((_, j) => j % parts === i));
            const color = !s
              ? ""
              : s === best
                ? "#be6afd"
                : s <= 1.02 * best
                  ? config.contrast
                    ? "#6ecaff"
                    : "#44dc89"
                  : "#ffce46";
            return '<i style="background:' + color + '"></i>';
          },
        ).join("")}</div>`;
    const temp = me.wheels.reduce((p, w) => p + w.temp, 0) / 4,
      wear = Math.max(...me.wheels.map((w) => w.wear));
    const bar = (p: number, col: string) =>
      '<div class="bar"><i style="width:' +
      clamp(p * 100, 0, 100) +
      "%;background-color:" +
      col +
      '"></i></div>';
    $("dash").innerHTML =
      `<div class="row"><b class="gear">${me.gear < 0 ? "R" : me.gear}</b><div><b class="speed">${Math.round(Math.abs(me.u) * 3.6)}</b> km/h</div></div><div class="rev">${bar(me.rpm / 13000, "red")}</div>
 <div class="row"><small>GAS</small><div style="flex:1">${bar(me.gas, config.contrast ? "#6ecaff" : "#36dd98")}</div><small>BRK</small><div style="flex:1">${bar(me.brake, "#ff433a")}</div></div>
 <div class="steer"><i style="left:${45 + me.steer * 80}%"></i></div><div class="row"><small>${Math.round(temp)}°C · ${Math.round(wear * 100)}% wear</small><small>${auto ? "AUTO" : ["Chase", "Driver", "Top"][view]}</small></div>`;
    ctx.clearRect(0, 0, 550, 360);
    ctx.drawImage(outline, 0, 0);
    ctx.strokeStyle = "#fff";
    for (const c of [...cars.filter((c) => c !== me), me]) {
      ctx.beginPath();
      ctx.arc(
        X(cs * c.x - sn * c.z),
        Y(sn * c.x + cs * c.z),
        c === me ? 14 : 9,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = c === me ? "#ff3625" : "#3e6feb";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    $("hud").classList.toggle("onboard", view === 1);
    $("hud").classList.toggle("reversing", me.gear < 0);
    if (view === 1) {
      const slots = t.data.checkpoints.length + 1;
      const text = $("tower").querySelector("h3")!;
      text.textContent =
        laps === 999
          ? "PHYSICS LAB"
          : "LAP  " + Math.min(me.lap + 1, laps) + " / " + laps;
      $("tower")
        .querySelectorAll(".order")
        .forEach((row, i) => {
          if (i > 4) row.remove();
        });
      $("lap").innerHTML =
        '<div class="row"><b>' +
        pos +
        " / " +
        cars.length +
        "</b><b>" +
        formatTime((me.tick - me.lapStart) / hz) +
        '</b></div><div class="sectors">' +
        Array.from(
          { length: slots },
          (_, i) =>
            '<i style="border-color:' +
            (i < me.cp ? "#67c3ec" : "#888") +
            '">S' +
            (i + 1) +
            "</i>",
        ).join("") +
        "</div>";
    }
    const change = rank ? rank - pos : 0;
    rank = pos;
    return { pos, change };
  }
  return { $, update };
}
