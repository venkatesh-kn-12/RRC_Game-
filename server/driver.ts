import { Worker } from "node:worker_threads";
import type { Network } from "../sim/graph";
export class DriverWorker {
  private w = new Worker(new URL("./neural.mjs", import.meta.url), {
    resourceLimits: {
      maxOldGenerationSizeMb: 96,
      maxYoungGenerationSizeMb: 16,
    },
  });
  ready: Promise<void>;
  stopped = false;
  constructor(net: Network) {
    this.ready = this.ask({ net }, 15000).then(() => {});
    this.ready.catch(() => this.close());
  }
  private ask(msg: object, ms: number) {
    return new Promise<number[]>((resolve, reject) => {
      if (ms <= 0) return reject(Error("Policy inference timeout"));
      if (this.stopped) return reject(Error("Driver worker stopped"));
      const timer = setTimeout(
        () => fail(Error("Policy inference timeout")),
        ms,
      );
      const clear = () => {
        clearTimeout(timer);
        this.w.off("message", result);
        this.w.off("error", fail);
      };
      const fail = (e: Error) => {
        clear();
        this.close();
        reject(e);
      };
      const result = (m: { error?: string; y: number[] }) => {
        clear();
        if (m.error) fail(Error(m.error));
        else resolve(m.y);
      };
      this.w.once("error", fail);
      this.w.once("message", result);
      this.w.postMessage(msg);
    });
  }
  async run(x: number[], ms = 100) {
    await this.ready;
    return this.ask({ x }, ms);
  }
  close() {
    this.stopped = true;
    void this.w.terminate();
  }
}
