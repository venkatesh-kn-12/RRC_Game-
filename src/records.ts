import { type Example, type Model, checkModel } from "../sim/policy";
import { type Params } from "../sim/learn";
export const session: {
  record?: Params;
  watch?: Model;
  opponent?: Model;
  pilotMix?: number;
} = {};
export function recordings(): Example[][] {
  return JSON.parse(localStorage.apexExamples || "[]");
}
export function storeSamples(data: Example[]) {
  if (data.length < 30) return false;
  try {
    localStorage.apexExamples = JSON.stringify([
      ...recordings().slice(-3),
      data.slice(0, 2500),
    ]);
    return true;
  } catch {
    return false;
  }
}
export type Run = {
  model: Model;
  evaluation?: {
    progress: number;
    time: number;
    index: number;
    reward: number;
    samples: number[];
  };
};
export function runs(): Run[] {
  return JSON.parse(localStorage.apexRuns || "[]").map((r: Run) => ({
    ...r,
    model: checkModel(r.model),
  }));
}
export function storeRun(run: Run) {
  localStorage.apexRuns = JSON.stringify([run, ...runs().slice(0, 19)]);
}
