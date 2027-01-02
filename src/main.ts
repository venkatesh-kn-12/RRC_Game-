import { frameTargets } from "./pacing";
import { levels, choices, level, filesFor, packBytes, warmArt, type Level } from "./graphics";
import { botLevels } from "../shared/bots";
import { icon, display, helmet } from "./icons";
import { fullscreenButton, toggleFullscreen } from "./fullscreen";
import { roomCode } from "../shared/hosting";
import { raceCapacity } from "../shared/grid";
import {
  config as cfg,
  modes,
  teams,
  save,
  restore,
  esc,
  download,
} from "./state";
import { mapData, filters, inGroup, attribution } from "./maps";
import { tracks } from "../sim/tracks";
import { audio } from "./sound";
export const app = document.querySelector<HTMLElement>("#app")!,
  modal = document.querySelector("dialog")!,
  stage = document.querySelector<HTMLElement>("#stage")!;
let mode = 0,
  page = "Race",
  cleanup = () => {},
  binding = "",
  timer = 0;
const logo =
  '<button class="brand" data-go="Race" aria-label="ApexLab home"><img src="/mark.svg" alt="">APEX<span>LAB</span></button>';
const pages = ["Race", "Garage", "Circuits", "Physics Lab", "Academy"];
export const btn = (id: string, text: string, css = "secondary") =>
  `<button data-go="${id}" class="${css}">${text}</button>`;
export const tool = (id: string, name: string, title: string, css = "") =>
  `<button data-go="${id}" class="${css}" title="${title}" aria-label="${title}">${icon(name)}</button>`;
export function notice(text: string) {
  const n = document.getElementById("notice")!;
  n.textContent = text;
  clearTimeout(timer);
  timer = window.setTimeout(() => (n.textContent = ""), 2400);
}
function style() {
  document.body.classList.toggle("still", cfg.lowMotion);
  document.body.classList.toggle("contrast", cfg.contrast);
}
function header() {
  return `<header>${logo}<nav>${pages.map((p) => btn(p, p, p === page ? "active" : "")).join("")}</nav><div class="tools">${fullscreenButton()}${tool("sound", cfg.mute ? "mute" : "sound", cfg.mute ? "Unmute" : "Mute")}${tool("settings", "gear", "Settings")}${btn("profile", helmet + "<span>" + esc(cfg.driver) + "</span>" + icon("down", 15), "driver")}</div></header>`;
}
export function popup(title: string, body: string, close = true) {
  modal.innerHTML = `<div class="row"><h2>${title}</h2>${close ? tool("close", "close", "Close", "square") : ""}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function home() {
  app.innerHTML = `<div class="scene"></div><div class="shell">${header()}<main><div class="hero"><div class="tag"><i class="slashes"></i>${["Single player", "Solo challenge", "Online race"][mode]}</div>
 <h1>${display(modes[mode])}</h1>
 <div class="meta">${btn("Circuits", icon("pin") + esc(tracks[cfg.track].name), "")}<i></i>${btn("setup", icon(mode === 1 ? "watch" : "flag") + (mode === 1 ? "Best lap" : cfg.laps + " Lap" + (cfg.laps === 1 ? "" : "s")), "")}<i></i>${btn("setup", icon(cfg.weather === "Rain" ? "cloud" : cfg.weather === "Night" ? "moon" : "sun") + cfg.weather, "")}</div>
 <div class="heroBtns">${btn("launch", ["Start Race", "Start Trial", "Enter Lobby"][mode] + icon("arrow", 23), "primary")}${btn("setup", icon("tune") + "Race Setup")}</div></div></main>
 <section class="modes"><div class="rule"><i class="slashes"></i>Game mode</div><div class="modeRow">
 ${modes.map((m, i) => `<button data-go="mode${i}" class="mode ${i === mode ? "selected" : ""}" style="--image:url(/mode${i}.webp)" aria-pressed="${i === mode}">${icon(["flag", "watch", "users"][i], 28)}${mode === i ? '<i class="tick">' + icon("check", 16) + "</i>" : ""}<b>${m}</b><span>${["Race against AI drivers", "Beat your best lap", "Race with friends"][i]}</span></button>`).join("")}</div></section>
 <footer><div class="foothelp"><kbd>←</kbd><kbd>→</kbd><span>Switch mode</span><kbd>Enter</kbd><span>Select</span><kbd>Esc</kbd><span>Back</span></div>${mode !== 2 ? btn("introAgain", "Watch intro", "") : ""}${btn("controls", icon("key", 22) + "Controls", "")}</footer></div>`;
}
export function field(
  key: string,
  name: string,
  options?: string[] | [number, number, number],
  hint = "",
) {
  const obj = key.startsWith("setup.") ? cfg.setup : cfg,
    k = key.split(".").at(-1)!,
    v = (obj as any)[k];
  const target = 'data-key="' + key + '"';
  let input =
    typeof v === "boolean"
      ? '<input type="checkbox" ' + target + " " + (v ? "checked" : "") + ">"
      : options && typeof options[0] === "string"
        ? `<select ${target}>${options.map((o, i) => `<option value="${typeof v === "number" ? i : o}" ${(typeof v === "number" ? i : o) === v ? "selected" : ""}>${esc(String(o))}</option>`).join("")}</select>`
        : options
          ? `<input type="range" ${target} min="${options[0]}" max="${options[1]}" step="${options[2]}" value="${v}"><output>${v}</output>`
          : `<input type="text" ${target} maxlength="16" value="${esc(v)}">`;
  return `<label class="field"><span>${name}${hint ? "<small>" + hint + "</small>" : ""}</span>${input}</label>`;
}
function blurHint() {
  if (cfg.lowMotion) return "Paused while Reduced motion is on in Settings.";
  if (cfg.weather === "Rain") return "Paused in Rain. Choose Clear, Sunset or Night.";
  return "Blurs nearby road textures as you gain speed.";
}
function motionBlurField() {
  return field("motionBlur", "Motion blur", undefined, blurHint());
}
function setup() {
  popup(
    "Race Setup",
    field(
      "track",
      "Circuit",
      tracks.map((t) => t.name),
      "Look above the start straight for the lights and race clock.",
    ) +
      motionBlurField() +
      (mode === 1
        ? ""
        : field("laps", "Laps", [1, 12, 1]) +
          field(
            "bots",
            "AI drivers",
            [0, raceCapacity - 1, 1],
            mode === 2
              ? "Friends take priority over AI drivers."
              : "Up to eight cars including yours.",
          ) +
          field("difficulty", "AI pace", botLevels)) +
      field(
        "jolt",
        "Jolt collisions",
        undefined,
        "Experimental. Leave off for classic collisions.",
      ) +
      field("setup.brakeHelp", "Brake help") +
      field("weather", "Conditions", ["Clear", "Sunset", "Night", "Rain"]) +
      field("camera", "Starting view", ["Chase", "Driver", "Top"]) +
      field("line", "Racing line") +
      field("intro", "Pre-race cinematic") +
      field("ceremony", "Podium ceremony") +
      field("burnout", "Victory burnout") +
      '<div class="actions">' +
      btn("tune", "Car setup") +
      btn("close", "Done", "primary") +
      "</div>",
  );
  refreshGraphics();
}
function tuning() {
  popup(
    "Car Setup",
    field(
      "setup.compound",
      "Tyres",
      ["Soft", "Medium", "Hard"],
      "Soft gives more grip and wears faster.",
    ) +
      field(
        "setup.wing",
        "Wing angle",
        [0, 24, 1],
        "Higher increases cornering grip and drag.",
      ) +
      field(
        "setup.height",
        "Ride height (m)",
        [0.035, 0.09, 0.005],
        "Raise for kerb clearance.",
      ) +
      field(
        "setup.spring",
        "Springs (N/m)",
        [90000, 175000, 5000],
        "Stiffer limits diving under brakes.",
      ) +
      field(
        "setup.brakeBias",
        "Front bias",
        [0.48, 0.68, 0.01],
        "Move forward for stable braking.",
      ) +
      field(
        "setup.differential",
        "Differential",
        ["Open", "Limited"],
        "Limited reduces wheel speed differences.",
      ) +
      "<small>Anti-lock brakes and traction control are always on.</small>" +
      cfg.setup.gears
        .map(
          (v, i) =>
            `<label class="field"><span>Gear ${i + 1} ratio</span><input type="range" data-ratio="${i}" min="3" max="15" step=".05" value="${v}"><output>${v}</output></label>`,
        )
        .join("") +
      '<small>Shorter gears use higher ratios for quicker acceleration.</small><div class="actions">' +
      btn("setup", "Race setup") +
      btn("close", "Done", "primary") +
      "</div>",
  );
}
function raceDownload(tier: Level) {
  const boards = tracks[cfg.track].venue?.name === "Spielberg";
  const files = filesFor(tier, boards, cfg.weather !== "Rain", false, true, cfg.ceremony || cfg.intro);
  return (packBytes(files) / 1e6).toFixed(2) + " MB";
}
function refreshGraphics() {
  const blur = modal.querySelector('[data-key="motionBlur"]')?.closest("label")?.querySelector("small");
  if (blur) blur.textContent = blurHint();
  const advanced = modal.querySelector<HTMLElement>(".advancedGraphics");
  const note = modal.querySelector<HTMLElement>(".gpuNote");
  if (!advanced || !note) return;
  advanced.hidden = cfg.quality !== "Custom";
  const slow =
    cfg.quality === "Ultra" ||
    cfg.quality === "High" ||
    (cfg.quality === "Custom" &&
      (cfg.resolution > 100 ||
        cfg.shadows ||
        cfg.rays ||
        cfg.bloom ||
        cfg.textures === "Ultra"));
  note.classList.toggle("warn", slow);
  note.textContent = slow
    ? "This choice may run slowly on integrated graphics or phones. Your selection stays active."
    : "Auto tests this device before loading art. Texture and model changes wait for the next race.";
  if (cfg.quality === "Custom")
    note.textContent += " Circuit art · " + raceDownload(level(cfg.textures));
}
function settings() {
  popup(
    "Settings",
    field(
      "quality",
      "Graphics",
      choices,
      "Low and Medium target 60 FPS. High targets 120 FPS on gaming laptops (untested).",
    ) +
      '<div class="gpuNote" role="status"></div>' +
      '<div class="advancedGraphics" hidden>' +
      field("resolution", "Render resolution (%)", [50, 200, 5]) +
      field("textures", "Textures and model detail", [...levels]) +
      field("shadows", "Dynamic shadows") +
      field("reflections", "Car reflections") +
      field("vegetation", "Distant vegetation") +
      field("particles", "Particles") +
      field("bloom", "Bloom") +
      field("rays", "God rays") +
      field("haze", "Heat haze") +
      "</div>" +
      motionBlurField() +
      field(
        "frameTarget",
        "FPS limit",
        frameTargets,
        "Limited by display refresh",
      ) +
      field("meter", "FPS and frame time") +
      '<details class="packSizes"><summary>Graphics downloads</summary>' +
      levels
        .map(
          (t) =>
            '<div class="row"><span>' +
            t +
            "</span><b>" +
            raceDownload(t) +
            "</b></div>",
        )
        .join("") +
      "<small>" + esc(tracks[cfg.track].name) + " · " + esc(cfg.weather) +
      " · Full grid. Model and environment files before transfer compression. Shared app files are separate.</small></details>" +
      '<a class="secondary testLink" href="/?benchmark">Run device benchmark</a>' +
      field("volume", "Master volume", [0, 100, 1]) +
      field("music", "Music", [0, 100, 1]) +
      field("engine", "Engine", [0, 100, 1]) +
      field("effects", "Effects", [0, 100, 1]) +
      field("crowd", "Spectators", [0, 100, 1]) +
      field("quiet", "Reduced audio") +
      field("density", "Crowd density", [0, 100, 5]) +
      field("flashes", "Camera flashes and flares") +
      field("lowMotion", "Reduced motion") +
      field("stable", "Stable horizon") +
      field("contrast", "Colour-safe sectors") +
      field("captions", "Sound captions") +
      '<details class="packSizes"><summary>Chase camera</summary>' +
      field("chaseDistance", "Distance (m)", [4.8, 10, 0.1]) +
      field("chaseHeight", "Height (m)", [1.3, 4.2, 0.1]) +
      field("chaseFov", "Vertical FOV (°)", [38, 75, 1], "Widens by up to 6° at speed.") +
      field("chaseShake", "Shake (%)", [0, 100, 5], "Set to 0 for no vibration. Reduced motion disables all chase effects.") +
      "</details>" +
      field("height", "Top view height", [20, 85, 1]) +
      field("eye", "Eye height (cm)", [-6, 12, 1]) +
      field("fov", "Horizontal FOV", [35, 120, 1]) +
      '<div class="actions">' +
      '<a class="secondary" href="/controllers.html">Test controls</a>' +
      btn("fov", "Calibrate FOV") +
      btn("controls", "Controls") +
      btn("close", "Done", "primary") +
      "</div>",
  );
  refreshGraphics();
}
function controls() {
  popup(
    "Controls",
    "<p>Hold Brake or ↓ after stopping to reverse. Press Gas or ↑ to drive forward. Space only brakes. Tap Reset to return to the track.</p><p>On a gamepad use the left stick, triggers, Y for the camera, X to reset and Start to pause.</p>" +
      Object.entries(cfg.keys)
        .map(
          ([k, v], i) =>
            '<div class="field">' +
            [
              "Accelerate",
              "Brake / reverse",
              "Steer left",
              "Steer right",
              "Camera",
              "Reset on track",
              "Pause",
              "Physics lab",
              "Performance",
              "Visor tear-off",
            ][i] +
            btn(
              "key-" + k,
              binding === k
                ? "Press a key"
                : v.replace(/^Key/, "").replace("Escape", "Esc"),
            ) +
            "</div>",
        )
        .join("") +
      '<div class="actions">' +
      btn("close", "Done", "primary") +
      "</div>",
  );
}
function circuits(group = "Real") {
  const buttons = Object.entries(filters)
    .map(([key, label]) => {
      const count = tracks.filter((_, i) => inGroup(i, key)).length;
      return count
        ? '<button data-filter="' +
            key +
            '" aria-pressed="' +
            (key === group) +
            '" class="' +
            (key === group ? "selected" : "") +
            '">' +
            label +
            " <span>" +
            count +
            "</span></button>"
        : "";
    })
    .join("");
  const cards = tracks
    .map((data, i) => {
      if (!inGroup(i, group)) return "";
      const { svg, length } = mapData(i);
      const detail = data.venue
        ? data.venue.turns + " turns"
        : data.type === "Oval"
          ? "Banked"
          : data.type === "World"
            ? "Original"
            : data.type;
      return (
        '<button data-go="track' +
        i +
        '" class="circuit ' +
        (cfg.track === i ? "selected" : "") +
        '">' +
        svg +
        "<h3>" +
        esc(data.name) +
        "</h3><small>" +
        length.toFixed(3) +
        " km · " +
        detail +
        "</small></button>"
      );
    })
    .join("");
  app.innerHTML =
    header() +
    '<section class="page catalog"><div class="row"><h2>Circuits</h2>' +
    btn("editor", "Circuit Editor") +
    '</div><div class="filter">' +
    buttons +
    '</div><div class="circuits">' +
    cards +
    "</div>" +
    (group === "Real" ? attribution : "") +
    "</section>";
  app.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((el) => {
    el.onclick = () => circuits(el.dataset.filter!);
  });
}
function garage() {
  app.innerHTML =
    header() +
    '<section class="page" style="pointer-events:none"><div class="garage panel" style="pointer-events:auto"><div class="row"><h2>Garage</h2>' +
    btn("tune", "Setup") +
    "</div><p>Car #12 · Select a team and livery.</p>" +
    teams
      .map(([name, c, b], i) =>
        btn(
          "team" + i,
          '<i class="swatch" style="background:linear-gradient(120deg,' +
            c +
            " 70%," +
            b +
            ' 70%)"></i>' +
            name +
            (i === cfg.team ? icon("check", 17) : ""),
          "choice " + (i === cfg.team ? "selected" : ""),
        ),
      )
      .join("") +
    `<label class="field">Body paint<input type="color" id="paint" value="${cfg.color || teams[cfg.team][1]}"></label><div class="actions">${btn("Race", "Use car", "primary")}</div>
    <p class="modelCredit">Model <a href="https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383" target="_blank" rel="noopener noreferrer">“2026 Redbull RB22”</a> by Dave Love (@Tyler_Dave), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, modified.<br>Visual reference only · <a href="https://sketchfab.com/3d-models/f1-ferrari-sf26-019a291542eb4a91a01772429fbb847d" target="_blank" rel="noopener noreferrer">F1-Ferrari SF26</a> by <a href="https://sketchfab.com/heynic" target="_blank" rel="noopener noreferrer">vecarz</a> (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a>).</p>
    </div><div class="garageHelp">Drag to rotate · Scroll to zoom</div></section>`;
}
let generation = 0;
function preparingGraphics(showTrack: boolean) {
  app.innerHTML = `<div class="loading filmLoad">
    <div class="assetStatus">
      ${showTrack ? mapData(cfg.track).svg : ""}
      <progress max="1" aria-label="Preparing graphics"></progress>
      <span aria-live="polite">Preparing graphics…</span>
    </div>
  </div>`;
  app.querySelector<HTMLElement>(".filmLoad")!.style.setProperty(
    "--paint", cfg.color || teams[cfg.team][1],
  );
}

// This is the only entry into the opening film. Returning to the menu and
// preparing a race never request the video again.
function opening() {
  page = "opening";
  const screen = matchMedia("(orientation: portrait)");
  app.innerHTML = `<section class="opening" aria-label="Opening film">
    <video muted playsinline aria-hidden="true"></video>
    <div class="openingControls">
      ${cfg.mute ? "" : '<button class="secondary" aria-label="Enable engine sound">' + icon("mute", 21) + '</button>'}
      <button class="secondary" data-go="Race">Skip ${icon("next", 16)}</button>
    </div>
  </section>`;
  const video = app.querySelector("video")!;
  const sound = app.querySelector<HTMLButtonElement>(".openingControls [aria-label]");
  let audible = false;
  let position = 0;
  let watchdog = 0;
  let cancel = () => {};
  const finish = () => { if (page === "opening") void go("Race"); };
  const arm = () => {
    clearTimeout(watchdog);
    watchdog = window.setTimeout(() => {
      if (!video.paused && video.readyState >= 2) return;
      app.querySelector<HTMLButtonElement>(".openingControls [data-go=Race]")?.focus();
    }, 10000);
  };
  const key = (e: KeyboardEvent) => {
    if (e.repeat || !["Enter", "Space", "Escape"].includes(e.code)) return;
    if (e.target === sound && e.code !== "Escape") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    finish();
  };
  if (sound) sound.onclick = () => {
    audio.unlock();
    audible = !audible;
    sound.setAttribute("aria-label", audible ? "Mute engine sound" : "Enable engine sound");
    sound.innerHTML = icon(audible ? "sound" : "mute", 21);
    if (!audible) audio.stopFilm();
    else if (!video.paused) audio.startFilm(false, video.currentTime);
  };
  function begin() {
    position = Math.max(position, video.currentTime);
    cancel();
    const controller = new AbortController();
    const { signal } = controller;
    let url = "";
    cancel = () => {
      controller.abort();
      clearTimeout(watchdog);
      audio.stopFilm();
      video.pause();
      video.removeAttribute("src");
      video.load();
      if (url) URL.revokeObjectURL(url);
    };
    arm();
    const retry = () => {
      if (signal.aborted || app.querySelector(".retryFilm")) return;
      const play = document.createElement("button");
      play.className = "secondary retryFilm";
      play.textContent = "Play opening";
      play.onclick = () => {
        play.remove();
        if (video.src && !video.error) void video.play().catch(retry);
        else begin();
      };
      app.querySelector(".openingControls")!.prepend(play);
    };
    video.addEventListener("error", retry, { signal });
    video.addEventListener("ended", finish, { signal });
    video.addEventListener("timeupdate", arm, { signal });
    video.addEventListener("playing", () => {
      if (audible) audio.startFilm(false, video.currentTime);
    }, { signal });
    video.addEventListener("loadedmetadata", () => {
      if (position > 0) video.currentTime = position;
    }, { signal });
    // Blob playback supports seeking on rotation with the game's non-range server.
    void fetch(screen.matches ? "/loading-phone.mp4" : "/loading-wide.mp4", { signal })
      .then((res) => {
        if (!res.ok) throw Error("Opening unavailable");
        return res.blob();
      })
      .then((blob) => {
        if (signal.aborted) return;
        url = URL.createObjectURL(blob);
        video.src = url;
        return video.play();
      })
      .catch(retry);
  }
  document.addEventListener("keydown", key, true);
  screen.addEventListener("change", begin);
  cleanup = () => {
    document.removeEventListener("keydown", key, true);
    screen.removeEventListener("change", begin);
    cancel();
  };
  begin();
}

export async function go(action: string) {
  if (!action) return;
  if (action === "fullscreen") return toggleFullscreen(notice);
  if (action === "close") {
    modal.close();
    binding = "";
    if (page === "Race") home();
    else if (page === "Garage") garage();
    else if (page === "Circuits") circuits();
    return;
  }
  if (action === "introAgain") {
    sessionStorage.apexWatchIntro = "1";
    return go("launch");
  }
  if (action === "sound") {
    cfg.mute = !cfg.mute;
    save();
    audio.volume();
    document.querySelector("[data-go=sound]")!.outerHTML = tool(
      "sound",
      cfg.mute ? "mute" : "sound",
      cfg.mute ? "Unmute" : "Mute",
    );
    return;
  }
  if (action === "settings") return settings();
  if (action === "profile")
    return popup(
      "Driver profile",
      field("driver", "Display name") +
        '<p>This browser stores settings, circuits, ghosts, lessons, training runs and driving samples. <a href="/guide.html" style="color:white" target="_blank" rel="noopener">Open guide</a></p><div class="actions">' +
        btn("export", "Export data") +
        btn("erase", "Clear data") +
        btn("close", "Done", "primary") +
        "</div>",
    );
  if (action === "erase")
    return popup(
      "Clear local data?",
      '<p>This clears all local ApexLab data including recorded driving samples, models, notes and progress. Room records remain until the server stops.</p><div class="actions">' +
        btn("close", "Cancel") +
        btn("eraseYes", "Delete", "primary") +
        "</div>",
    );
  if (action === "eraseYes") {
    for (const k of Object.keys(localStorage))
      if (k.startsWith("apex")) localStorage.removeItem(k);
    restore();
    location.reload();
    return;
  }
  if (action === "export")
    return download(
      "apexlab.json",
      JSON.stringify(
        Object.fromEntries(
          Object.keys(localStorage)
            .filter((k) => k.startsWith("apex"))
            .map((k) => [k, localStorage[k]]),
        ),
      ),
    );
  if (action === "controls") return controls();
  if (action.startsWith("key-")) {
    binding = action.slice(4);
    controls();
    return;
  }
  if (action === "fov")
    return popup(
      "Calibrate FOV",
      '<label class="field">Screen width (cm)<input id="width" type="number" min="1" value="60"></label><label class="field">Viewing distance (cm)<input id="distance" type="number" min="1" value="50"></label><div class="actions">' +
        btn("calculate", "Apply", "primary") +
        "</div>",
    );
  if (action === "calculate") {
    cfg.fov =
      Math.round(
        Math.max(
          35,
          Math.min(
            120,
            114.59 *
              Math.atan(
                Number(modal.querySelector<HTMLInputElement>("#width")!.value) /
                  2 /
                  +modal.querySelector<HTMLInputElement>("#distance")!.value,
              ),
          ),
        ),
      ) || 100;
    save();
    settings();
    return;
  }
  if (action === "setup") return setup();
  if (action === "tune") return tuning();
  if (action.startsWith("team")) {
    cfg.team = Number(action.slice(4));
    cfg.color = "";
    save();
    garage();
    return;
  }
  if (action.startsWith("track")) {
    cfg.track = +action.slice(5);
    save();
    action = "Race";
  }
  if (action.startsWith("mode")) {
    if (page !== "Race") await go("Race");
    mode = +action.slice(4);
    home();
    return;
  }
  if (action === "launch" && mode === 2) {
    const { lobby } = await import("./lobby");
    lobby();
    return;
  }
  if (![...pages, "launch", "editor", "online"].includes(action)) return;
  const g = ++generation;
  modal.close();
  cleanup();
  cleanup = () => {};
  stage.replaceChildren();
  page = action;
  if (page === "Race") {
    home();
    if (invitePending) {
      invitePending = false;
      const destination = new URL(location.href);
      destination.searchParams.delete("room");
      history.replaceState(null, "", destination);
      void import("./lobby").then(({ lobby }) => lobby(invite));
    }
    return;
  }
  if (page === "Circuits") {
    circuits();
    return;
  }
  if (page === "Academy") {
    app.innerHTML = header();
    const { academy } = await import("./academy");
    if (g === generation) cleanup = await academy();
    return;
  }
  if (page === "editor") {
    const { editor } = await import("./editor");
    app.innerHTML = header();
    editor();
    return;
  }
  preparingGraphics(page === "launch" || page === "online");
  try {
    const start = await (await import("./race")).prepareRace(page);
    if (g !== generation) return start.cancel();
    if (page === "Garage") garage();
    cleanup = start(page, mode);
  } catch (e) {
    if (g !== generation) return;
    console.error(e);
    go("Race");
    notice("Unable to load 3D. Check WebGL 2 support.");
  }
}
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  const key = el.dataset.key;
  if (el.id === "paint") cfg.color = el.value;
  else if (el.dataset.ratio) cfg.setup.gears[+el.dataset.ratio] = +el.value;
  else if (key) {
    const obj: any = key.startsWith("setup.") ? cfg.setup : cfg,
      k = key.split(".").at(-1)!;
    obj[k] =
      el.type === "checkbox"
        ? el.checked
        : typeof obj[k] === "number"
          ? +el.value
          : el.value;
  } else return;
  if (el.type === "range") el.nextElementSibling!.textContent = el.value;
  refreshGraphics();
  style();
  save();
  audio.volume();
});
document.addEventListener("click", (e) => {
  audio.unlock();
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-go]")
    ?.dataset.go;
  if (id) {
    audio.click();
    go(id);
  }
});
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  if (modal.querySelector("[data-go=close]")) go("close");
});
document.addEventListener("keydown", (e) => {
  if (binding) {
    e.preventDefault();
    const key = binding as keyof typeof cfg.keys;
    const old = (Object.keys(cfg.keys) as (keyof typeof cfg.keys)[]).find(
      (k) => cfg.keys[k] === e.code,
    );
    if (old) cfg.keys[old] = cfg.keys[key];
    cfg.keys[key] = e.code;
    save();
    binding = "";
    controls();
    return;
  }
  if (modal.open || e.repeat) return;
  if (!["Race", "Garage", "Circuits", "editor"].includes(page)) return;
  if (e.key === "Escape") go("Race");
  if (page !== "Race") return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    go("mode" + ((mode + (e.key === "ArrowLeft" ? 2 : 1)) % 3));
  }
  if (e.key === "Enter" && document.activeElement === document.body) {
    audio.unlock();
    go("launch");
  }
});
style();
const invite = roomCode(new URLSearchParams(location.search).get("room") || "");
let invitePending = !!invite;
if (new URLSearchParams(location.search).has("benchmark")) {
  home();
  import("./benchmark").then((m) => m.benchmark());
} else {
  if (invite) mode = 2;
  if (cfg.lowMotion) void go("Race");
  else opening();
  // Run downloads alongside the splash. A skipped or blocked movie never
  // prevents race preparation, which can also load any new selections.
  warmArt(["rb22-0.glb", "rb22-equipment.glb"]);
  void import("./race").then((m) => m.warmRace()).catch(() => {});
}
