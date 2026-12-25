import { neuralPanel } from "./neuralPanel";
import { validatePair, unpack } from "../sim/graph";
import { toModel } from "./inference";
import { $, options, loadParams } from "./academy";
import { config, download, esc, formatTime, builtins } from "./state";
import { go, notice } from "./main";
import { tracks } from "../sim/tracks";
import { checkModel, fresh, metadata, onnx, type Model } from "../sim/policy";
import { recordings, runs, session, storeRun, type Run } from "./records";
import "./training.css";
export function training(el: HTMLElement) {
  const idx = Math.min(config.track, builtins - 1),
    p = loadParams();
  const demos = recordings().filter(
    (data) => data[0]?.x.length === p.rays + 11,
  );
  let active: Worker | undefined,
    current: Run | undefined,
    history = runs(),
    checkpoint: Model | undefined;
  el.innerHTML = `<div class="eduHero train"><div class="tag"><i class="slashes"></i>Training · local compute</div><h2>Train a driver</h2><p>Train an independent policy with Python or use the offline browser lab to experiment with corrections to a reference driver.</p></div>
 <div class="labcols"><div class="adjust"><h3>Offline lab</h3><label>Target<select id="target"><option>Game / browser</option><option>Real RC car</option></select></label><label>Start circuit<select id="trainTrack">${options(idx)}</select></label><label>Practice<select id="pool"><option>Single circuit</option><option>Mixed curriculum</option></select></label><label>Method<select id="method"><option>PPO</option><option ${demos.length ? "" : "disabled"}>Imitation</option><option ${demos.length ? "" : "disabled"}>Imitation + PPO</option></select></label>
 <label>Updates<select id="steps"><option>8</option><option>32</option><option>100</option><option>200</option></select></label><small>Using lesson settings · ${p.rays} rays · rate ${p.rate} · exploration ${Math.max(0.03, p.explore)}</small>
 <button class="primary" id="train">Start training</button><div class="actions"><button id="stop" class="secondary" disabled>Cancel</button><button id="resumeTrain" class="secondary" disabled>Continue</button></div>
 <details><summary>Learn from my driving</summary><p>Select a track, then record a manual time trial. Drive for at least two seconds and finish or leave. We keep clean samples from up to four runs, with small variations during fitting.</p><p>${demos.length} compatible recordings</p><button id="capture" class="secondary">Record trial</button></details></div>
 <div class="work"><div class="row"><h3>Mean reward per decision</h3><span class="data" id="counter">Ready</span></div><canvas id="trainingPlot" width="850" height="275"></canvas><p id="job" role="status">The first run starts from the reference policy. Adjust speed and penalties in Lessons.</p><div id="summaryRun"></div><div id="compare" hidden><h3>Speed · km/h by elapsed time</h3><canvas id="speedPlot" width="850" height="275"></canvas><p id="diagnosis"></p></div><div id="history"></div></div>
 <div class="adjust"><h3>Driver files</h3><p id="name">Select a saved run or train a new driver.</p><label>Notes<input id="notes" maxlength="180" placeholder="What changed?"></label><button class="secondary" id="note">Save note</button><button class="secondary" id="meta">Save metadata</button><button class="secondary" id="onnx">Save ONNX</button><details><summary>Import model</summary><p>Select the matching JSON and ONNX files together. Choose a v2 actor or a saved offline experiment.</p><input type="file" multiple id="files" accept=".onnx,.json"></details></div></div>`;
  $("#target").onchange = () =>
    $<HTMLButtonElement>('[data-ed="RC Studio"]').click();
  const byId = (s: string) => $<HTMLButtonElement>("#" + s);
  const input = (s: string) => $<HTMLInputElement>("#" + s);
  const report = (s: string) => ($("#job").textContent = s);
  function plot(
    values: number[],
    compare: number[] = [],
    id = "#trainingPlot",
  ) {
    const ctx = $<HTMLCanvasElement>(id).getContext("2d")!;
    const steps = Math.max(values.length, compare.length);
    const all = [...values, ...compare, 0],
      min = Math.min(...all),
      max = Math.max(...all, 0.1);
    ctx.clearRect(0, 0, 850, 275);
    ctx.font = "17px Arial";
    ctx.fillStyle = "#acb9c7";
    ctx.strokeStyle = "#29323f";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.fillText((max - (i * (max - min)) / 4).toFixed(2), 10, 29 + 57 * i);
      ctx.beginPath();
      ctx.moveTo(75, 24 + 57 * i);
      ctx.lineTo(832, 24 + 57 * i);
      ctx.stroke();
    }
    for (const [j, series] of [values, compare].entries()) {
      ctx.strokeStyle = j ? "#6b9ee3" : "#42e7b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      series.forEach((v, i) => {
        ctx.lineTo(
          75 +
            (750 * i) /
              Math.max(1, (id === "#speedPlot" ? steps : series.length) - 1),
          24 + (228 * (max - v)) / (max - min),
        );
      });
      ctx.stroke();
    }
  }
  function show(run: Run) {
    current = run;
    const m = run.model,
      v = run.evaluation;
    $("#name").textContent =
      m.name + " · " + m.kind + " · " + m.updates + " updates";
    input("notes").value = m.note;
    $("#counter").textContent = m.updates + " updates";
    $("#summaryRun").textContent = v
      ? "Held out · " +
        tracks[v.index].name +
        " · " +
        (v.progress * 100).toFixed(1) +
        "% · " +
        (v.time ? formatTime(v.time) : "incomplete") +
        " · reward " +
        v.reward.toFixed(1)
      : "Saved checkpoint";
    plot(m.scores, history.find((h) => h !== run)?.model.scores);
    byId("resumeTrain").disabled = !!active || !!m.network;
    $("#compare").hidden = !v;
    if (v) {
      const track = tracks[v.index];
      const key = track.venue
        ? track.venue.layout + "-tarmac"
        : JSON.stringify(track);
      let human: number[] = [];
      try {
        const ghost = JSON.parse(
          localStorage.getItem("apexGhost-" + key + "-" + config.setup.hz) ||
            "null",
        );
        if (ghost)
          human = ghost.frames
            .filter((_: unknown, i: number) => i % 15 === 0)
            .map((f: { u: number }) => Math.round(3.6 * f.u));
      } catch {}
      plot(v.samples, human, "#speedPlot");
      const difference = human
        .slice(0, v.samples.length)
        .map((u, i) => u - v.samples[i]);
      const loss = Math.max(...difference);
      $("#diagnosis").textContent =
        "Green shows the model at one-second intervals. " +
        (human.length
          ? "Blue shows your best dry time trial. " +
            (loss > 0
              ? "The largest speed deficit is " +
                loss +
                " km/h at " +
                difference.indexOf(loss) +
                " s. Compare the braking point and exit speed."
              : "Compare the total lap time as well as speed.")
          : "Complete a dry time trial at " +
            track.name +
            " for the blue comparison trace.") +
        (!v.time
          ? " This evaluation ended early. Reduce exploration or raise the track-limit cost and run again."
          : "");
    }
  }
  function list() {
    const table = $("#history");
    table.innerHTML =
      "<h3>Run history</h3><p>Green shows the selected run. Blue shows the latest alternative, scaled to its update count.</p>" +
      history
        .map(
          (h, i) =>
            '<button class="run" data-run="' +
            i +
            '">' +
            esc(h.model.name) +
            " · " +
            h.model.kind +
            "<small>" +
            h.model.updates +
            " updates · " +
            (h.evaluation?.time ? formatTime(h.evaluation.time) : "—") +
            "</small></button>",
        )
        .join("");
    table.querySelectorAll<HTMLButtonElement>("[data-run]").forEach((b) => {
      b.onclick = () => {
        if (!active) show(history[+b.dataset.run!]);
      };
    });
  }
  function stop() {
    active?.terminate();
    active = undefined;
    byId("train").disabled = false;
    byId("stop").disabled = true;
    byId("resumeTrain").disabled = !current || !!current.model.network;
  }
  function save(run: Run) {
    storeRun(run);
    history = runs();
    list();
    show(history[0]);
  }
  function start(cont = false) {
    if (active || (cont && current?.model.network)) return;
    const model =
      cont && current
        ? structuredClone(current.model)
        : fresh(
            p,
            +input("trainTrack").value,
            input("pool").value === "Mixed curriculum",
          );
    const method = cont ? "PPO" : input("method").value;
    checkpoint = undefined;
    const worker = new Worker(new URL("./trainer.worker.ts", import.meta.url), {
      type: "module",
    });
    active = worker;
    byId("train").disabled = byId("resumeTrain").disabled = true;
    byId("stop").disabled = false;
    report("Running locally. Leave this tab open during training.");
    worker.onmessage = (e) => {
      if (e.data.error) {
        report(e.data.error);
        stop();
        return;
      }
      checkpoint = e.data.model;
      if (e.data.done) {
        stop();
        save({ model: e.data.model, evaluation: e.data.evaluation });
        report(
          "Evaluation complete. The held-out lap ends on impact or after four minutes.",
        );
        return;
      }
      const { index, score, dist, clipped } = e.data.metrics;
      show({ model: e.data.model });
      report(
        (tracks[index]?.name || "Generated layout") +
          " · " +
          Math.round(dist) +
          " m · mean " +
          score.toFixed(3) +
          " · clipped " +
          (clipped * 100).toFixed(1) +
          "%",
      );
    };
    worker.onerror = () => {
      report("Training interrupted. Try a shorter run.");
      stop();
    };
    worker.postMessage({
      model,
      count: method === "Imitation" ? 0 : +input("steps").value,
      examples: method === "PPO" ? undefined : demos.flat(),
    });
  }
  byId("train").onclick = () => start();
  byId("stop").onclick = () => {
    stop();
    if (checkpoint) save({ model: checkpoint });
    report("Cancelled. Continue from any saved update.");
  };
  byId("resumeTrain").onclick = () => start(true);
  byId("capture").onclick = async () => {
    if (active) return;
    session.record = p;
    config.track = +input("trainTrack").value;
    await go("mode1");
    await go("launch");
  };
  byId("note").onclick = () => {
    if (!current || active) return;
    current.model.note = input("notes").value;
    localStorage.apexRuns = JSON.stringify(history);
    notice("Note saved");
  };
  byId("meta").onclick = () =>
    current
      ? download(
          "apex-driver.json",
          JSON.stringify(
            current.model.network?.meta ?? metadata(current.model),
            null,
            2,
          ),
        )
      : notice("Choose a run first");
  byId("onnx").onclick = () => {
    if (!current) return notice("Choose a run first");
    const link = document.createElement("a");
    link.download = "apex-driver.onnx";
    link.href = URL.createObjectURL(
      new Blob([
        current.model.network
          ? unpack(current.model.network).slice()
          : onnx(current.model),
      ]),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };
  input("files").onchange = async () => {
    try {
      const files = Array.from(input("files").files || []),
        json = files.find((f) => f.name.endsWith(".json")),
        net = files.find((f) => f.name.endsWith(".onnx"));
      if (!json || !net || json.size > 64000 || net.size > 160000)
        throw Error("Choose both small driver files.");
      const item = JSON.parse(await json.text());
      if (item.version) {
        save({
          model: toModel(
            await validatePair(new Uint8Array(await net.arrayBuffer()), item),
          ),
        });
        report("Imported and validated independent actor.");
        return;
      }
      const m = checkModel(item.model),
        expected = onnx(m),
        b = new Uint8Array(await net.arrayBuffer());
      if (
        item.physics !== metadata(m).physics ||
        JSON.stringify(item.car) !== JSON.stringify(metadata(m).car) ||
        expected.length !== b.length ||
        expected.some((n, i) => n !== b[i])
      )
        throw Error("The model, car settings or physics version differ.");
      save({ model: m });
      report("Imported and validated model weights.");
    } catch (e) {
      report((e as Error).message);
    }
  };
  const closePanel = neuralPanel(el, p, demos.flat(), (m) =>
    save({ model: m }),
  );
  plot([]);
  list();
  if (history.length) show(history[0]);
  return () => {
    closePanel();
    stop();
    if (
      checkpoint &&
      !history.some(
        (h) =>
          h.model.name === checkpoint!.name &&
          h.model.updates === checkpoint!.updates,
      )
    )
      storeRun({ model: checkpoint });
  };
}
