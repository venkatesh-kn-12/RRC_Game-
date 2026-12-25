import { parentPort } from "node:worker_threads";
import { tsImport } from "tsx/esm/api";
const { runtime } = await tsImport("../sim/runtime.ts", import.meta.url);
let apply;
parentPort.on("message", async (data) => {
  try {
    if (data.net) {
      apply = await runtime(data.net);
      parentPort.postMessage({ ready: true });
      return;
    }
    parentPort.postMessage({ y: await apply(data.x) });
  } catch (e) {
    parentPort.postMessage({ error: String(e) });
  }
});
