import { unpack, normalize, validatePair, type Network } from "./graph";
import * as ort from "onnxruntime-web/wasm";
export async function runtime(net: Network, wasm?: string, mjs?: string) {
  const bytes = unpack(net),
    m = net.meta;
  await validatePair(bytes, m);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  if (wasm) ort.env.wasm.wasmPaths = { wasm, mjs };
  const session = await ort.InferenceSession.create(bytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "disabled",
  });
  return async (x: number[]) => {
    const out = await session.run({
      obs: new ort.Tensor("float32", normalize(m, x), [1, x.length]),
    });
    const y = Array.from(out.action.data as Float32Array);
    if (y.length !== 2 || !y.every(Number.isFinite))
      throw Error("Invalid driver output");
    return y;
  };
}
