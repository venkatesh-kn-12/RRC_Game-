import { app, stage, go } from "./main";
import { config, download, esc } from "./state";
import { defaults } from "../sim/physics";
import { tracks } from "../sim/tracks";
import { summarize } from "./frameStats";
import type { Sample } from "./capture";
import "./benchmark.css";

export function benchmark() {
  const schedule = ["Low", "Medium", "High"].flatMap((quality) =>
    [9, 0, 23].map((track) => ({ track, quality })),
  );
  const rows: {
    circuit: string;
    quality: string;
    time: number;
    race: ReturnType<typeof summarize>;
    grid: ReturnType<typeof summarize>;
  }[] = [];
  const saved = structuredClone(config);
  const fields = {
    browser: navigator.userAgent,
    viewport: [innerWidth, innerHeight],
    ratio: devicePixelRatio,
    reducedMotion: config.lowMotion,
    gpu: "",
    binsUpperMs: [16.7, 33.4, 50, 100, "above 100"],
  };
  const panel = document.createElement("section");
  panel.className = "perf";
  document.body.append(panel);
  let running = false,
    stop = () => {},
    runId = 0;
  function dashboard(note: string) {
    panel.className = "perf";
    panel.innerHTML = `<div class="perf-box"><div class="tag"><i class="slashes"></i>APEXLAB / TEST SESSION</div><h2>Performance test</h2>
  <p>${esc(note)}</p>
  <p>Three circuits at Low, Medium and High. The pilot drives with three opponents and automatic quality. Keep this tab visible and avoid resizing it. The report includes browser and graphics information. It stays on this device.</p>
  ${rows.length ? `<table><thead><tr><th>Preset</th><th>Circuit</th><th>FPS</th><th>1% low</th><th>Scale</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.quality}</td><td>${esc(r.circuit)}</td><td>${r.race.averageFPS}</td><td>${r.race.low1FPS}</td><td>${r.race.scales.at(-1)?.scale.toFixed(2)}</td></tr>`).join("")}</tbody></table>` : ""}
  <div class="actions"><button id="perfRun" class="primary">${rows.length === 9 ? "Run again" : rows.length ? "Continue test" : "Start nine laps"}</button>
  ${rows.length ? '<button id="perfSave" class="secondary">Export JSON</button>' : ""}
  <a class="secondary" href="/">Back to racing</a></div></div>`;
    panel.querySelector<HTMLButtonElement>("#perfRun")!.onclick = () => {
      if (rows.length === 9) rows.length = 0;
      running = true;
      void next(++runId);
    };
    const save = panel.querySelector<HTMLButtonElement>("#perfSave");
    if (save)
      save.onclick = () =>
        download(
          "ApexLab-benchmark.json",
          JSON.stringify(
            { ...fields, complete: rows.length === 9, rows },
            null,
            2,
          ),
        );
  }
  function finish(note: string) {
    running = false;
    runId++;
    stop();
    stop = () => {};
    stage.replaceChildren();
    Object.assign(config, structuredClone(saved));
    void go("Race");
    dashboard(note);
  }
  async function next(id: number) {
    if (id !== runId) return;
    if (rows.length === schedule.length)
      return finish(
        "All nine laps completed. Review the results and export your report.",
      );
    const { track, quality } = schedule[rows.length],
      circuit = tracks[track].name;
    Object.assign(config, {
      track,
      quality,
      setup: structuredClone(defaults),
      bots: 3,
      laps: 1,
      weather: "Clear",
      camera: 0,
      auto: true,
      ceremony: false,
      intro: false,
      density: 100,
      flashes: false,
      mute: true,
      difficulty: "Normal",
      line: true,
      team: 0,
    });
    panel.className = "perf running";
    panel.innerHTML = `<span>${rows.length + 1} / 9 &nbsp; ${esc(circuit)} · ${quality}</span><button class="secondary" id="perfStop">Stop test</button>`;
    panel.querySelector<HTMLButtonElement>("button")!.onclick = () =>
      finish("Stopped. Completed laps are available below.");
    app.replaceChildren();
    try {
      const start = await (await import("./race")).prepareRace();
      if (id !== runId) return;
      stop = start("benchmark", 0, (time) => {
        window.setTimeout(() => {
          if (id !== runId) return;
          try {
            const { samples, gpu } = (
              window as unknown as {
                apexCapture: { samples: Record<string, Sample[]>; gpu: string };
              }
            ).apexCapture;
            fields.gpu = gpu;
            rows.push({
              quality,
              circuit,
              time,
              race: summarize(samples.race),
              grid: summarize(samples.grid),
            });
            stop();
            stop = () => {};
            stage.replaceChildren();
            void next(id);
          } catch {
            finish("Incomplete frame sample. Try the lap again.");
          }
        }, 0);
      });
    } catch {
      finish("Unable to start this lap. Check WebGL 2 support.");
    }
  }
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && running) {
        event.preventDefault();
        event.stopImmediatePropagation();
        finish("Test stopped with Escape.");
      } else if (
        event.target === document.body ||
        (running &&
          event.key !== "Tab" &&
          event.key !== "Enter" &&
          event.key !== " ")
      )
        event.stopImmediatePropagation();
    },
    true,
  );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running)
      finish(
        "The test stopped when the tab was hidden. Resume this lap when ready.",
      );
  });
  window.addEventListener("resize", () => {
    if (running)
      finish("The viewport changed. Reload to start again at the new size.");
  });
  dashboard("Nine scripted laps · Allow about 12–20 minutes.");
}
