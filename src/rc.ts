import { profile, parts, testRC, type RC, chassis } from "../sim/rc";
import { Circuit, tracks } from "../sim/tracks";
import { viewer } from "./chassis";
import { runs } from "./records";
import { config, download, esc, builtins } from "./state";
import { $, options } from "./academy";
import "./training.css";
import "./rc.css";
function floor(t: Circuit, scale: number) {
  const xs = t.path.map((a) => a.x * scale * 1000),
    zs = t.path.map((a) => a.z * scale * 1000);
  const lane = t.data.width * scale * 1000,
    x = Math.min(...xs) - lane,
    y = Math.min(...zs) - lane;
  const w = Math.max(...xs) - x + lane,
    h = Math.max(...zs) - y + lane,
    cols = Math.ceil(w / 190),
    rows = Math.ceil(h / 260);
  if (cols * rows > 250)
    return "This plan exceeds 250 sheets. Choose a smaller footprint.";
  const sheets = document.createElement("section");
  sheets.id = "sheets";
  const points = xs
    .map((v, i) => v.toFixed(2) + "," + zs[i].toFixed(2))
    .join(" ");
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const page = document.createElement("article");
      page.innerHTML = `<svg width="190mm" height="260mm" viewBox="${x + i * 190} ${y + j * 260} 190 260"><polygon points="${points}" stroke="black" stroke-linejoin="round" stroke-width="${lane}" fill="none"/><polygon points="${points}" stroke="white" stroke-linejoin="round" stroke-width="${Math.max(0.5, lane - 2)}" fill="none"/><polygon points="${points}" stroke="#666" stroke-width=".55" stroke-dasharray="5 4" fill="none"/><path transform="translate(${xs[0]} ${zs[0]}) rotate(${(t.at(0).yaw * 180) / Math.PI})" d="M0 ${-lane / 2}v${lane}" stroke="#c12" stroke-width="3"/></svg><div>${esc(t.data.name)} · Column ${i + 1}/${cols} · Row ${j + 1}/${rows} · ${lane.toFixed(1)} mm lane · print at 100%</div><div style="border-bottom:1px solid black;width:50mm">50 mm check</div>`;
      sheets.appendChild(page);
    }
  document.body.append(sheets);
  window.addEventListener("afterprint", () => sheets.remove(), { once: true });
  window.print();
  return (
    rows * cols +
    " A4 sheets. Match row and column labels after trimming margins."
  );
}
export function rc(el: HTMLElement) {
  let t = new Circuit(tracks[9]),
    p: RC = { ...profile };
  const saved = runs();
  const knob = (k: keyof RC) => {
    const [lo, hi, step, , label] = parts[k];
    return (
      '<label class="knob"><span>' +
      label +
      "<output>" +
      p[k] +
      '</output></span><input type="range" min="' +
      lo +
      '" max="' +
      hi +
      '" step="' +
      step +
      '" value="' +
      p[k] +
      '" data-rc="' +
      k +
      '"></label>'
    );
  };
  const knobs = (Object.keys(parts) as (keyof RC)[]).map(knob);
  el.innerHTML = `<div class="eduHero"><div class="tag"><i class="slashes"></i>RC studio · simulation only</div><h2>From circuit to floor</h2><p>Check the scale, sensor limits and response of a small vehicle. The preview is an engineering estimate. No hardware is connected.</p></div>
 <div class="labcols"><div class="adjust"><h3>Vehicle setup</h3><label>Sensor<select id="sensor"><option>ToF</option><option>Camera</option><option>Lidar</option><option>Encoder + IMU</option></select></label><label>Policy<select id="driverRC"><option value="-1">Path follower</option>${saved.map((r, i) => '<option value="' + i + '">' + esc(r.model.name) + "</option>").join("")}</select></label>
 ${knobs.slice(0, 6).join("")}<details open><summary>Disturbances</summary>${knobs.slice(6).join("")}</details></div>
 <div class="work"><div class="row"><h3>Chassis preview</h3><button class="secondary" id="assembly">Play assembly</button></div>
 <div id="viewer"></div><small>Drag to rotate · red battery, steering servo, controller and distance sensor</small>
 <h3>Robustness report</h3><p id="reportRC"></p><canvas id="rcPlot" width="720" height="330"></canvas>
 <small>White shows the route. Mint shows the first simulated trial. Three runs vary grip, lagged control measurements and sensor dropouts. Rough sections model bumps, slippery patches and a small avoidance manoeuvre.</small>
 <button id="fit" class="secondary">Tune across random conditions</button><p id="fitResult"></p>
 <details><summary>Calibration and troubleshooting</summary><p>Measure the wheelbase between axle centres and weigh the complete chassis. Check steering direction, neutral, travel limits, sensor offsets and signal latency with drive power isolated. Compare one parameter at a time.</p>
 <select id="problem"><option>Steering wobble</option><option>Runs wide</option><option>Too slow</option><option>Drifts to one side</option></select><p id="advice"></p></details>
 <details><summary>Build guide and safety</summary><p>Start with a compatible chassis, steering servo, brushed motor and rated controller, distance sensor, protected power system and an independent stop. Sliders describe simulation ranges, not compatible part ratings.</p>
 <pre>Battery → fuse / disconnect → motor controller → motor
Regulated logic → controller board ← sensors
Controller board → steering signal / drive demand
Independent stop → hardware drive disable</pre>
 <p>Check each manufacturer's pinout and voltage ratings. Fit steering and drivetrain first, mount electronics on standoffs, restrain the battery and secure cables away from wheels. Verify control polarity and cutoff with the drive disconnected. Use a stable stand for wheels-up checks. Test signal loss before floor trials.</p>
 <p>Use a compatible balance charger under supervision away from flammable materials. Stop using damaged, hot or swollen packs. Follow the pack maker’s limits. Keep people clear of moving parts.</p>
 <p><a href="https://my.spektrumrc.com/ProdInfo/Files/54892_Lithium_Battery_Safety.pdf" target="_blank" rel="noopener">Battery precautions</a> · <a href="https://www.pololu.com/docs/0J44/all" target="_blank" rel="noopener">Motor control and timeout reference</a></p></details></div>
 <div class="adjust"><h3>Floor plan</h3><label>Circuit<select id="rcTrack">${options(9)}</select></label>
 <label>Longest side · metres<input type="number" id="floor" min="0.3" max="50" step="0.1" value="5"></label><p id="size"></p>
 <button class="secondary" id="plan">Print tiled PDF</button><small>Use A4 and actual size. Check the 50 mm ruler. Course geometry is preserved even when the lane is too narrow for your car.</small><p id="printReport"></p>
 <h3>Workshop files</h3><button class="secondary" id="cad">OpenSCAD chassis</button><button class="secondary" id="profile">Simulation settings</button><p>Export a trained model under Training. Dry-run Python and C++ starter files are included in the repository's hardware folder.</p></div></div>`;
  const val = (id: string) => $<HTMLInputElement>("#" + id).value;
  const scale = () =>
    Math.min(50, Math.max(0.3, +val("floor") || 5)) /
    Math.max(
      ...["x", "z"].map((k) => {
        const a = t.path.map((v) => v[k as "x" | "z"]);
        return Math.max(...a) - Math.min(...a);
      }),
    );
  let view = viewer($("#viewer"), p);
  function run(seed: number, ideal = false) {
    return testRC(
      t,
      p,
      scale(),
      seed,
      val("sensor"),
      saved[+val("driverRC")]?.model,
      ideal,
    );
  }
  function refresh() {
    const s = scale(),
      width = t.data.width * s,
      min = s / Math.max(...t.path.map((a) => Math.abs(a.k))),
      radius = p.wheelbase / 1000 / Math.tan((p.lock * Math.PI) / 180);
    $("#size").textContent =
      "Lap " +
      (t.length * s).toFixed(2) +
      " m · lane " +
      (1000 * width).toFixed(0) +
      " mm. Tightest radius " +
      min.toFixed(2) +
      " m." +
      (width <= p.width / 1000 || min < radius
        ? " Too tight for this car. Enlarge the plan or choose a wider oval."
        : "");
    const ideal = run(23, true),
      all = [run(23), run(43), run(101)],
      first = all[0],
      mean = all.reduce((a, r) => a + r.progress, 0) / 3;
    $("#reportRC").textContent =
      "Clean reference " +
      (ideal.progress * 100).toFixed(1) +
      "% of lap · disturbed mean " +
      (mean * 100).toFixed(1) +
      "% · change " +
      ((mean - ideal.progress) * 100).toFixed(1) +
      " percentage points. Peak deviation " +
      (first.peak * 100).toFixed(1) +
      " cm. " +
      first.slips +
      " grip-limited steps.";
    const ctx = $<HTMLCanvasElement>("#rcPlot").getContext("2d")!;
    const xs = t.path.map((a) => a.x),
      zs = t.path.map((a) => a.z),
      dx = Math.min(...xs),
      dz = Math.min(...zs);
    const k = Math.min(
      660 / (Math.max(...xs) - dx),
      270 / (Math.max(...zs) - dz),
    );
    ctx.clearRect(0, 0, 720, 330);
    ctx.lineJoin = "round";
    function line(path: number[][], color: string, w: number) {
      ctx.beginPath();
      path.forEach(([x, z]) =>
        ctx.lineTo(30 + (x - dx) * k, 30 + (z - dz) * k),
      );
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    const pts = t.path.map((a) => [a.x, a.z]);
    pts.push(pts[0]);
    line(pts, "#ced6e2", Math.max(6, t.data.width * k));
    line(pts, "#2d3945", Math.max(4, t.data.width * k - 3));
    line(first.path, "#47f3b1", 3);
  }
  el.querySelectorAll<HTMLInputElement>("[data-rc]").forEach(
    (slider) =>
      (slider.oninput = () => {
        const key = slider.dataset.rc as keyof RC;
        p[key] = +slider.value;
        slider.parentElement!.querySelector("output")!.textContent =
          slider.value;
        if (key === "width" || key === "wheelbase") {
          view.destroy();
          view = viewer($("#viewer"), p);
        }
        refresh();
      }),
  );
  for (const id of ["#floor", "#sensor", "#driverRC"]) $(id).oninput = refresh;
  $("#rcTrack").onchange = () => {
    t = new Circuit(tracks[+val("rcTrack")]);
    refresh();
  };
  $("#assembly").onclick = () => {
    view.toggle();
    $("#assembly").textContent =
      $("#assembly").textContent === "Play assembly"
        ? "Pause"
        : "Play assembly";
  };
  $("#fit").onclick = () => {
    let best = p.gain,
      score = -Infinity;
    for (let k = 4; k <= 16; k += 2) {
      p.gain = k / 10;
      const n = [19, 91, 166].reduce((a, seed) => {
        const r = run(seed);
        return a + r.progress + r.score * 0.1;
      }, 0);
      if (n > score) {
        best = p.gain;
        score = n;
      }
    }
    p.gain = best;
    const input = $<HTMLInputElement>("[data-rc=gain]");
    input.value = String(best);
    input.dispatchEvent(new Event("input"));
    $("#fitResult").textContent =
      "Selected gain " +
      best +
      " from 21 trials. The report uses three different seeds. Measure and validate independently before adapting a physical controller.";
  };
  $("#problem").onchange = () =>
    ($("#advice").textContent = [
      "Check backlash, reduce steering gain and check latency.",
      "Measure grip and steering range, then lower approach speed.",
      "Check battery condition, drag and sensor false stops before adjusting the target.",
      "Check alignment, steering neutral and sensor bias. Recalibrate before retraining.",
    ][$<HTMLSelectElement>("#problem").selectedIndex]);
  $("#problem").dispatchEvent(new Event("change"));
  $("#cad").onclick = () => download("apex.scad", chassis(p), "text/plain");
  $("#profile").onclick = () =>
    download(
      "rc-settings.json",
      JSON.stringify(
        { p, scale: scale(), track: t.data.name, sensor: val("sensor") },
        null,
        2,
      ),
    );
  $("#plan").onclick = () =>
    ($("#printReport").textContent = floor(t, scale()));
  refresh();
  return () => view.destroy();
}
