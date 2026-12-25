import { attachAdapter } from "../extension/adapter.example.js";
import { Episode, road } from "../sim/neural";
import "./adapterPage.css";
const mock = location.pathname.endsWith("mock.html");
const t = road(9),
  canvas = document.querySelector("canvas")!,
  g = canvas.getContext("2d")!;
const id = (k: string) => document.getElementById(k)!;
document.querySelector("h1")!.textContent = mock
  ? "Adapter harness"
  : "Short Oval · 1 lap";
const el = id("adapter");
let sim = new Episode(t),
  running = false,
  n = 0;
const keys = new Set<string>();
for (const name of ["keydown", "keyup"] as const)
  document.addEventListener(name, (e) => {
    if (!["KeyW", "KeyS", "KeyA", "KeyD"].includes(e.code)) return;
    if (name === "keyup") keys.delete(e.code);
    else keys.add(e.code);
    el.dataset.pressed = String(keys.size);
    id("keys").textContent = String(++n);
  });
const xs = t.path.map((p) => p.x),
  zs = t.path.map((p) => p.z);
const xc = (Math.max(...xs) + Math.min(...xs)) / 2,
  zc = (Math.max(...zs) + Math.min(...zs)) / 2;
const k = Math.min(
  750 / (Math.max(...xs) - Math.min(...xs)),
  270 / (Math.max(...zs) - Math.min(...zs)),
);
function draw() {
  g.clearRect(0, 0, 880, 370);
  g.beginPath();
  for (const p of t.path) g.lineTo(440 + k * (p.x - xc), 185 + k * (p.z - zc));
  g.closePath();
  g.strokeStyle = "#495166";
  g.lineWidth = 28;
  g.stroke();
  g.setLineDash([6, 7]);
  g.lineWidth = 1;
  g.strokeStyle = "#c6cdd8";
  g.stroke();
  g.setLineDash([]);
  const c = sim.c;
  g.fillStyle = "#f2393a";
  g.beginPath();
  g.arc(440 + k * (c.x - xc), 185 + k * (c.z - zc), 9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.font = "bold 36px monospace";
  g.textAlign = "center";
  g.fillText((c.tick / 120).toFixed(3) + " s", 440, 195);
  id("progress").textContent = Math.round(c.s) + " m";
  id("speed").textContent = Math.round(c.u * 3.6) + " km/h";
}
draw();
attachAdapter(
  {
    start(rays) {
      sim = new Episode(t, rays);
      running = true;
      id("state").textContent = "Running";
      el.dataset.pressed = "0";
      draw();
    },
    getObservation() {
      return sim.obs();
    },
    isRunning() {
      return running;
    },
    applyAction(a) {
      const r = sim.next(
        mock ? [0, keys.has("KeyW") ? 1 : keys.has("KeyS") ? -1 : 0] : a,
      );
      draw();
      if (r.done || r.limit || (mock && sim.steps >= 75)) {
        running = false;
        id("state").textContent = r.time
          ? "Lap complete"
          : mock
            ? "Test complete"
            : "Stopped";
        el.dataset.time = String(r.time);
      }
    },
    stop() {
      if (running) id("state").textContent = "Stopped";
      running = false;
    },
  },
  el,
);
