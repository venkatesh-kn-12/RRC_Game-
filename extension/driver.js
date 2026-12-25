import { runtime } from "../sim/runtime";
let infer;
self.onmessage = async ({ data }) => {
  try {
    if (data.net) {
      infer = await runtime(
        data.net,
        new URL("engine.wasm", self.location.href).href,
        new URL("engine.mjs", self.location.href).href,
      );
      postMessage({ ready: true });
    } else if (data.batch) {
      const rows = [];
      for (const x of data.batch) rows.push(await infer(x));
      postMessage({ rows });
    } else postMessage({ y: await infer(data.x) });
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
