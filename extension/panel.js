import { validatePair } from "../sim/graph";
const el = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search),
  tabId = Number(params.get("source")),
  site = params.get("site");
el("site").textContent = el("target").textContent = site;
let network,
  worker,
  port,
  timer,
  seconds,
  sequence = 0;
function report(text) {
  el("status").textContent = text;
}
function stop(why = "Stopped") {
  sequence++;
  clearTimeout(timer);
  worker?.terminate();
  worker = undefined;
  const active = port;
  port = undefined;
  active?.disconnect();
  el("start").disabled = false;
  el("stop").disabled = true;
  report(why);
}
el("start").onclick = async () => {
  try {
    if (!el("ok").checked) throw Error("Confirm you have permission first.");
    const files = Array.from(el("files").files),
      json = files.find((f) => f.name.endsWith(".json")),
      onnx = files.find((f) => f.name.endsWith(".onnx"));
    if (!json || json.size > 64000 || !onnx || onnx.size > 160000)
      throw Error("Select a small ONNX file and matching JSON.");
    seconds = Number(el("seconds").value);
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 180)
      throw Error("Choose 1 to 180 seconds.");
    network = await validatePair(
      new Uint8Array(await onnx.arrayBuffer()),
      JSON.parse(await json.text()),
    );
    el("duration").textContent = String(seconds);
    el("review").showModal();
  } catch (e) {
    report(String(e));
  }
};
el("cancel").onclick = () => el("review").close();
el("confirm").onclick = async () => {
  el("review").close();
  el("start").disabled = true;
  el("stop").disabled = false;
  const id = ++sequence;
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || new URL(tab.url).origin !== site)
      throw Error("The active site changed. Open the extension again.");
    report("Loading the local actor…");
    worker = new Worker(chrome.runtime.getURL("driver.js"), { type: "module" });
    worker.onerror = (e) => stop(e.message || "Worker failed");
    worker.onmessage = async (e) => {
      try {
        if (id !== sequence) return;
        if (e.data.error) throw Error(e.data.error);
        if (e.data.ready) {
          await chrome.scripting.executeScript({
            target: { tabId },
            files: ["bridge.js"],
          });
          if (id !== sequence) return;
          port = chrome.tabs.connect(tabId, { name: "apex-local" });
          port.onDisconnect.addListener(() => {
            if (id === sequence) stop("Stopped · tab closed or emergency stop");
          });
          port.onMessage.addListener((msg) => {
            if (msg.stop) stop(msg.stop);
            else if (msg.x) worker?.postMessage({ x: msg.x });
          });
          timer = setTimeout(() => stop("Time limit reached"), seconds * 1000);
          port.postMessage({ site, seconds, rays: network.meta.rays });
          report("Driving on " + site + " · Escape to stop");
        } else if (e.data.y) port?.postMessage(e.data);
      } catch (err) {
        stop(String(err));
      }
    };
    worker.postMessage({ net: network });
  } catch (e) {
    stop(String(e));
  }
};
el("stop").onclick = () => stop();
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") stop();
});
window.addEventListener("pagehide", () => stop());
