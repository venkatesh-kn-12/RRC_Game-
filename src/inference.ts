import { validatePair, type Network } from "../sim/graph";
import { fresh } from "../sim/policy";
export function toModel(network: Network, name = "Neural driver") {
  const m = fresh();
  m.name = name;
  m.kind =
    network.meta.kind === "BC"
      ? "Imitation"
      : network.meta.kind === "PPO"
        ? "PPO"
        : "Hybrid";
  m.updates = network.meta.steps;
  m.network = network;
  return m;
}
export async function baseline(which: string) {
  const [meta, blob] = await Promise.all(
    ["json", "onnx"].map((ext) => fetch("/models/" + which + "." + ext)),
  );
  return toModel(
    await validatePair(
      new Uint8Array(await blob.arrayBuffer()),
      await meta.json(),
    ),
    which + " · neural",
  );
}
export class WebDriver {
  w = new Worker(new URL("./neural.worker.ts", import.meta.url), {
    type: "module",
  });
  ready: Promise<unknown>;
  constructor(net: Network) {
    this.ready = this.ask({ net });
    this.ready.catch(() => this.close());
  }
  ask(msg: object): Promise<any> {
    return new Promise((resolve, reject) => {
      this.w.onerror = (e) => reject(Error(e.message));
      this.w.onmessage = (e) =>
        e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
      this.w.postMessage(msg);
    });
  }
  async run(x: number[]): Promise<number[]> {
    await this.ready;
    return (await this.ask({ x })).y;
  }
  close() {
    this.w.terminate();
  }
}
