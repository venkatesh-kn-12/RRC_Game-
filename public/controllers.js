const get = (id) => document.getElementById(id);
const log = [];
let recording = false,
  started = performance.now(),
  previous = "";
function status() {
  get("toggle").textContent = recording ? "Pause recording" : "Start recording";
  get("status").textContent =
    (recording ? "Recording" : "Monitor only") +
    " · " +
    log.length +
    " samples";
}
function update() {
  const round = (n) => Math.round(n * 1000) / 1000;
  let pads = [];
  try {
    pads = Array.from(navigator.getGamepads?.() ?? [])
      .filter(Boolean)
      .map((p) => ({
        slot: p.index,
        id: p.id,
        mapping: p.mapping,
        axes: p.axes.map(round),
        buttons: p.buttons.map((b) => round(b.value)),
        pressed: p.buttons.map((b) => b.pressed),
      }));
  } catch {
    get("live").textContent =
      "Controller access is unavailable in this browser.";
    return;
  }
  const snapshot = JSON.stringify(pads);
  if (snapshot !== previous) {
    previous = snapshot;
    const live = get("live");
    live.replaceChildren();
    if (!pads.length)
      live.textContent = navigator.getGamepads
        ? "Waiting for a controller…"
        : "Gamepad API unavailable. Use HTTPS or localhost.";
    for (const p of pads) {
      const title = document.createElement("h2");
      title.textContent = p.id + " · " + (p.mapping || "custom mapping");
      live.append(title);
      for (const group of ["axes", "buttons"]) {
        p[group].forEach((v, i) => {
          const label = document.createElement("label");
          label.className = "meter";
          const meter = document.createElement("progress");
          meter.max = group === "axes" ? 2 : 1;
          meter.value = group === "axes" ? 1 + v : v;
          const value = document.createElement("output");
          value.textContent = v.toFixed(3);
          label.append(
            (group === "axes" ? "Axis " : "Button ") + i,
            meter,
            value,
          );
          live.append(label);
        });
      }
    }
    if (recording) {
      log.push({ ms: Math.round(performance.now() - started), pads });
      if (log.length > 10000) log.shift();
      get("events").textContent = log
        .slice(-8)
        .reverse()
        .map(
          (r) =>
            r.ms +
            " ms  " +
            r.pads
              .map(
                (p) =>
                  "Slot " +
                  p.slot +
                  "   [" +
                  p.axes.join(", ") +
                  "]   pressed " +
                  p.pressed.flatMap((on, i) => (on ? [i] : [])).join(","),
              )
              .join("  "),
        )
        .join("\n");
      status();
    }
  }
  requestAnimationFrame(update);
}
get("toggle").onclick = () => {
  recording = !recording;
  previous = "";
  status();
};
get("clear").onclick = () => {
  log.length = 0;
  started = performance.now();
  previous = "";
  get("events").textContent = "";
  status();
};
get("save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ browser: navigator.userAgent, log })], {
      type: "application/json",
    }),
  );
  a.download = "ApexLab-controller.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
status();
update();
