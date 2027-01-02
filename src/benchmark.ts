import { choices } from "./graphics";
import { app, stage, go } from "./main";
import { config, download, esc } from "./state";
import { benchmarkGrid } from "../shared/grid";
import { defaults } from "../sim/physics";
import { tracks } from "../sim/tracks";
import { summarize } from "./frameStats";
import type { Sample } from "./capture";
import "./benchmark.css";

export function benchmark() {
  const cars = benchmarkGrid(new URLSearchParams(location.search), 4);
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
    cars,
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
  let requested = config.quality;
  const conditions = ["Clear", "Sunset", "Night", "Rain"];
  let weather = conditions.includes(config.weather) ? config.weather : "Clear";
  let device = navigator.platform || "Unknown device";
  let summary: Record<string, unknown> | undefined;
  let message = "";
  async function quick() {
    running = true;
    const id = ++runId;
    Object.assign(config, {
      quality: requested,
      track: 18,
      camera: 1,
      weather,
      bots: cars - 1,
      laps: 1,
      ceremony: false,
      intro: false,
      mute: true,
    });
    panel.className = "perf running";
    panel.innerHTML =
      '<span id="testTimer">Loading Spielberg</span><button class="secondary" id="perfStop">Stop test</button>';
    panel.querySelector<HTMLButtonElement>("#perfStop")!.onclick = () =>
      finish("Test cancelled.");
    app.innerHTML =
      '<div class="loading"><div class="assetStatus"><progress></progress><span>Preparing…</span></div></div>';
    try {
      const start = await (await import("./race")).prepareRace();
      if (id !== runId) return start.cancel();
      stop = start("benchmark", 0, () => {});
      const { apexCapture: c } = window as unknown as {
        apexCapture: {
          gpu: string;
          quality: string;
          samples: Record<string, Sample[]>;
        };
      };
      const timeout = performance.now() + 45000;
      let n = 0,
        total = 0;
      const check = () => {
        if (id !== runId) return;
        const r = c.samples.race ?? [];
        while (n < r.length) total += r[n++].ms;
        if (total >= 12000) {
          const result = summarize(r);
          const ms = +(total / r.length).toFixed(2);
          const canvas = stage.querySelector("canvas")!;
          summary = {
            device,
            gpu: c.gpu,
            browser: navigator.userAgent,
            level: c.quality,
            requested,
            cars,
            track: "Spielberg",
            weather,
            startGrid: c.samples.grid?.length > 15
              ? summarize(c.samples.grid.slice(15))
              : undefined,
            fps: result.averageFPS,
            frameTimeMs: ms,
            viewport: [innerWidth, innerHeight],
            buffer: [canvas.width, canvas.height],
            fpsLimit: config.frameTarget,
            seconds: total / 1000,
            ...result,
          };
          message =
            weather + " · " + c.quality +
            " · " +
            result.averageFPS +
            " FPS · " +
            ms +
            " ms per frame · " +
            result.p95Ms +
            " ms p95";
          finish(
            "Test complete. Send the JSON file to the developer to share your measurements.",
          );
          return;
        }
        if (performance.now() > timeout)
          return finish(
            "No complete sample. Check your graphics connection and try again.",
          );
        panel.querySelector("#testTimer")!.textContent = r.length
          ? Math.ceil((12000 - total) / 1000) + " s remaining"
          : c.quality + " · Starting grid";
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    } catch (e) {
      if (id === runId)
        finish("Unable to load the test. Check WebGL 2 support.");
    }
  }
  function dashboard(note: string) {
    panel.className = "perf";
    panel.innerHTML = `<div class="perf-box"><div class="tag"><i class="slashes"></i>APEXLAB / TEST SESSION</div><h2>Performance test</h2>
  <p>${esc(note)}</p>
  <p>Run a 12-second start at Spielberg with ${cars} cars. Keep this tab visible. Nothing is sent automatically.</p>
  <label class="field">Device<input id="testDevice" maxlength="60" value="${esc(device)}"></label>
  <label class="field">Graphics<select id="testLevel">${choices.map((l) => "<option " + (l === requested ? "selected" : "") + ">" + l + "</option>").join("")}</select></label>
  <label class="field">Conditions<select id="testWeather">${conditions.map((w) => "<option " + (w === weather ? "selected" : "") + ">" + w + "</option>").join("")}</select></label>
  <div class="actions"><button id="quickTest" class="primary">Start quick test</button>${summary ? '<button id="quickSave" class="secondary">Download result</button>' : ""}</div>
  ${summary ? '<p class="measured"><strong>' + esc(message) + "</strong><br>" + esc(String(summary.gpu)) + "</p>" : ""}
  <p>Extended test · Three circuits at Low, Medium and High. Allow 12–20 minutes.</p>
  ${rows.length ? `<table><thead><tr><th>Preset</th><th>Circuit</th><th>FPS</th><th>1% low</th><th>Scale</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.quality}</td><td>${esc(r.circuit)}</td><td>${r.race.averageFPS}</td><td>${r.race.low1FPS}</td><td>${r.race.scales.at(-1)?.scale.toFixed(2)}</td></tr>`).join("")}</tbody></table>` : ""}
  <div class="actions"><button id="perfRun" class="primary">${rows.length === 9 ? "Run again" : rows.length ? "Continue test" : "Start nine laps"}</button>
  ${rows.length ? '<button id="perfSave" class="secondary">Export JSON</button>' : ""}
  <a class="secondary" href="/">Back to racing</a></div></div>`;
    panel.querySelector<HTMLButtonElement>("#quickTest")!.onclick = () => {
      device =
        panel.querySelector<HTMLInputElement>("#testDevice")!.value.trim() ||
        navigator.platform;
      requested = panel.querySelector<HTMLSelectElement>("#testLevel")!.value;
      weather = panel.querySelector<HTMLSelectElement>("#testWeather")!.value;
      void quick();
    };
    const send = panel.querySelector<HTMLButtonElement>("#quickSave");
    if (send)
      send.onclick = () =>
        download("ApexLab-device.json", JSON.stringify(summary, null, 2));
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
      bots: cars - 1,
      laps: 1,
      weather: "Clear",
      camera: 0,
      frameTarget: "Display",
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
      if (id !== runId) return start.cancel();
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
  dashboard("Choose your device and graphics level.");
}
