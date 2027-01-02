import { filmRate, filmSamples } from "./filmSound";

self.onmessage = ({ data }) => {
  const samples = filmSamples(data.grid, data.effects / 100, data.engine / 100);
  self.postMessage({ samples, rate: filmRate }, { transfer: [samples.buffer] });
};
