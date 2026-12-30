import { order, unpack, validatePair } from "../sim/graph";
import { held } from "../sim/neural";
import { tracks } from "../sim/tracks";
import type { Params } from "../sim/learn";
import type { Example, Model } from "../sim/policy";
import { baseline, toModel } from "./inference";
import { esc } from "./state";
import "./neural.css";
export function neuralPanel(
  root: HTMLElement,
  p: Params,
  examples: Example[],
  save: (m: Model) => void,
) {
  const node = document.createElement("section");
  node.className = "neuralBox";
  root.querySelector(".eduHero")!.after(node);
  node.innerHTML = `<div class="neuralHead"><div><span class="tag"><i class="slashes"></i>Independent policy</span><h3>Neural drivers</h3></div><strong>${16 + p.rays} inputs → 64 → 64 → 2 controls</strong></div>
 <p>The actor learns steering and pedal pressure. The critic estimates the future reward. Each hidden layer uses tanh to combine cues from the road.</p>
 <div class="neuralGrid"><div><label>Method<select id="nnMethod"><option value="hybrid">Teacher + PPO</option><option value="bc">Behaviour cloning</option><option value="ppo">PPO from scratch</option>${examples.length >= 30 ? '<option value="human">My samples + PPO</option>' : ""}</select></label>
 <label>Practice<select id="nnTrack"><option value="mixed">Mixed curriculum</option>${tracks
   .slice(0, 38)
   .map((t, i) =>
     held.includes(i)
       ? ""
       : '<option value="' + i + '">' + esc(t.name) + "</option>",
   )
   .join("")}</select></label>
 <label>Steps<select id="nnSteps"><option>256</option><option>512</option><option>2048</option><option>8192</option></select></label>
 <label>Beat my time in seconds<input type="number" id="nnBeat" value="0" min="0" max="600"></label>
 <button class="primary" id="nnStart">Queue PPO job</button> <button id="nnStop" class="secondary" disabled>Cancel job</button> <button id="nnResume" class="secondary" disabled>Resume PPO</button></div>
 <div><b>Held-out results · five seeds</b><p>Mixed training finished every test lap. Single-track training failed on Monza. This gap can indicate overfitting.</p>
 <table><thead><tr><th>Driver</th><th>Short oval</th><th>Sierra</th><th>Monza</th></tr></thead><tbody id="nnScores"></tbody></table>
 <button id="useMulti" class="secondary">Save mixed driver</button> <button id="useSingle" class="secondary">Save single driver</button></div></div>
 <p id="nnStatus" role="status">Start the local Python service with npm run train. Saved drivers are available in Models.</p>
 <canvas width="860" height="120" id="nnCurve" hidden aria-label="Mean rollout reward or negative cloning loss"></canvas>
 <details><summary>How training settings change driving</summary><p>More steps collect more experience but take longer. The CLI can gather observations from parallel workers. A rollout collects 256 decisions per worker. A batch of 64 balances gradient noise and speed. Four epochs reuse each batch. The learning rate of 0.00003 limits how far the weights move. The initial log standard deviation of −2.7 keeps exploration small. A seed repeats the starting conditions. The observations use your Academy ray count. Additional rays provide detail at a higher cost. Mixed training introduces other layouts after the first quarter of the step budget. Use 2,048 steps or more for several episodes. A positive target time adds 25 points for beating that time. Use zero to disable it. A short queue job demonstrates the process. The shipped drivers had longer cloning runs.</p></details></section>`;
  const q = (id: string) => node.querySelector<HTMLButtonElement>("#" + id)!;
  const status = (s: string) => (q("nnStatus").textContent = s);
  fetch("/models/scores.json")
    .then((r) => r.json())
    .then((scores: any[]) => {
      for (const name of new Set(scores.map((s) => s[0]))) {
        const row = (
          q("nnScores") as unknown as HTMLTableSectionElement
        ).insertRow();
        row.insertCell().textContent = name;
        for (const v of scores.filter((s) => s[0] === name))
          row.insertCell().textContent = v[3] ? v[3] + " s" : "0 / 5";
      }
    })
    .catch(() => status("Results unavailable"));
  for (const b of ["Single", "Multi"])
    q("use" + b).onclick = async () => {
      try {
        save(await baseline(b.toLowerCase()));
        status("Saved. Open Models to race.");
      } catch (e) {
        status(String(e));
      }
    };
  // The optional Python queue accepts local requests only. Online players
  // still have browser training, saved drivers and the bundled ONNX models.
  if (
    !/^http:\/\/(localhost|127\.0\.0\.1):(5173|4173)$/.test(location.origin)
  ) {
    q("nnStart").parentElement!.innerHTML =
      "<b>Train in your browser</b><p>Use the training controls below, or save a pre-trained driver to race now. Custom Python PPO jobs run in the local edition.</p>";
    status("Open Models to race your saved drivers.");
    return () => {};
  }
  let key = "",
    disposed = false;
  const url = "http://127.0.0.1:8787";
  async function request(path: string, data?: unknown) {
    const response = await fetch(
      url + path,
      data
        ? {
            method: "POST",
            body: JSON.stringify(data),
            headers: { "Content-Type": "application/json" },
          }
        : {},
    );
    const body = await response.json();
    if (!response.ok) throw Error(body.error || "Queue is busy");
    return body;
  }
  const start = async (resume = false) => {
    const method = q("nnMethod").value;
    const samples = examples.filter(
      (v) => v.raw && v.track !== undefined && !held.includes(v.track),
    );
    if (method === "human" && samples.length < 30) {
      status("Record a clean practice circuit outside the held-out set.");
      return;
    }
    q("nnResume").disabled = q("nnStart").disabled = true;
    try {
      const track = q("nnTrack").value;
      const rows = samples
        .filter((_, i) => i % Math.ceil(samples.length / 85) === 0)
        .map((v) => v.raw!.map((x) => +x.toFixed(5)));
      const job = await request("/jobs", {
        type: "neural",
        track: track === "mixed" ? track : +track,
        method: method === "human" ? "hybrid" : method,
        steps: +q("nnSteps").value,
        beat: +q("nnBeat").value,
        rays: p.rays,
        params: p,
        resume: resume ? key : undefined,
        recording:
          method === "human"
            ? { order: order(p.rays), examples: rows }
            : undefined,
      });
      key = job.id;
      q("nnStop").disabled = false;
      status("Queued");
      while (!disposed) {
        await new Promise((r) => setTimeout(r, 450));
        if (disposed) return;
        const result = await request("/jobs/" + key);
        const s = result.latest;
        status(
          result.state +
            (s
              ? " · " + s.phase + " · " + s.step + " · " + s.value.toFixed(4)
              : ""),
        );
        const curve = result.curve
          ?.filter((v: any) => v.phase === s?.phase)
          .map((v: any) => v.value);
        if (curve?.length) {
          const cv = node.querySelector("canvas")!,
            ctx = cv.getContext("2d")!;
          cv.hidden = false;
          ctx.clearRect(0, 0, 860, 120);
          ctx.strokeStyle = "#79f5cc";
          ctx.lineWidth = 3;
          const lo = Math.min(...curve),
            hi = Math.max(...curve);
          ctx.beginPath();
          curve.forEach((v: number, i: number) => {
            ctx.lineTo(
              5 + (i * 850) / Math.max(1, curve.length - 1),
              110 - (100 * (v - lo)) / (hi - lo || 1),
            );
          });
          ctx.stroke();
        }
        if (result.state === "done") {
          const n = result.network;
          await validatePair(unpack(n), n.meta);
          save(toModel(n, n.meta.kind + " · Python"));
          status("Saved · " + n.meta.steps + " steps");
          q("nnResume").disabled = false;
          break;
        }
        if (["cancelled", "failed"].includes(result.state)) {
          q("nnResume").disabled = result.state === "failed";
          break;
        }
      }
    } catch (e) {
      status(
        String(e) +
          " · Check npm run train and use localhost on port 5173 or 4173.",
      );
    } finally {
      q("nnStart").disabled = false;
      q("nnStop").disabled = true;
    }
  };
  q("nnStart").onclick = () => start();
  q("nnResume").onclick = () => start(true);
  q("nnStop").onclick = () => request("/cancel/" + key, {});
  return () => {
    disposed = true;
  };
}
