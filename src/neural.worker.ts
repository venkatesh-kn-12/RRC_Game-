import { runtime } from "../sim/runtime";
import mjs from "../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import wasm from "../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";
let apply: Awaited<ReturnType<typeof runtime>>;
self.onmessage = async ({ data }) => {
  try {
    if (data.net) {
      apply = await runtime(
        data.net,
        new URL(wasm, self.location.href).href,
        new URL(mjs, self.location.href).href,
      );
      postMessage({ ready: true });
      return;
    }
    if (data.batch) {
      const rows = [];
      for (const x of data.batch) rows.push(await apply(x));
      postMessage({ rows });
      return;
    }
    postMessage({ y: await apply(data.x) });
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
