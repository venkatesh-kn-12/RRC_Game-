const el = (id) => document.getElementById(id);
function attach(weights) {
  if (globalThis.apexDispose) globalThis.apexDispose();
  if (!weights) return;
  const listen = (e) => {
    if (
      e.source !== window ||
      e.origin !== location.origin ||
      e.data?.type !== "apex-observation"
    )
      return;
    const x = e.data.observation;
    if (
      !Array.isArray(x) ||
      x.length !== weights.length / 2 ||
      !x.every((v) => Number.isFinite(v) && Math.abs(v) < 20)
    )
      return;
    const output = [0, 1].map((j) =>
      Math.max(
        -1,
        Math.min(
          1,
          x.reduce((s, v, i) => s + v * weights[2 * i + j], 0),
        ),
      ),
    );
    window.postMessage(
      {
        type: "apex-action",
        steerDelta: output[0] * 0.16,
        pedalDelta: output[1] * 0.24,
      },
      location.origin,
    );
  };
  const timer = setTimeout(() => globalThis.apexDispose(), 60000);
  globalThis.apexDispose = () => {
    clearTimeout(timer);
    window.removeEventListener("message", listen);
  };
  window.addEventListener("message", listen);
}
async function run(weights) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: attach,
    args: [weights],
  });
  el("status").textContent = weights
    ? "Listening for a cooperating page for 60 seconds."
    : "Stopped on this tab.";
}
el("stop").onclick = () =>
  run(null).catch((e) => (el("status").textContent = e.message));
el("start").onclick = async () => {
  try {
    const files = Array.from(el("files").files);
    if (
      !el("ok").checked ||
      files.length !== 2 ||
      files.some((f) => f.size > 64000)
    )
      throw Error("Confirm permission and load one ONNX and one JSON file.");
    const graph = new Uint8Array(
      await files.find((f) => f.name.endsWith(".onnx")).arrayBuffer(),
    );
    const meta = JSON.parse(
      await files.find((f) => f.name.endsWith(".json")).text(),
    );
    const m = meta.model;
    if (
      meta.physics !== "apexlab-0.1" ||
      m.version !== "apex-residual-1" ||
      m.actor.length !== 2 ||
      m.actor[0].length !== m.params.rays + 11 ||
      m.actor[0].length > 26
    )
      throw Error("Unsupported model.");
    const a = m.actor[0].flatMap((v, i) => [v, m.actor[1][i]]);
    if (!a.every((v) => Number.isFinite(v) && Math.abs(v) <= 100))
      throw Error("Invalid weight.");
    const view = new DataView(graph.buffer);
    let found = -1;
    for (let i = 0; i <= graph.length - 4 * a.length; i++)
      if (
        a.every((v, j) => view.getFloat32(i + j * 4, true) === Math.fround(v))
      ) {
        found = i;
        break;
      }
    if (found < 0) throw Error("ONNX weights do not match.");
    await run(a.map((_, i) => view.getFloat32(found + i * 4, true)));
  } catch (e) {
    el("status").textContent = e.message;
  }
};
