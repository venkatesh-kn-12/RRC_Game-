import type { Sample } from "./capture";
export function summarize(samples: Sample[]) {
  const frames = samples
    .map((s) => s.ms)
    .filter((m) => Number.isFinite(m) && m > 0)
    .sort((a, b) => a - b);
  if (!frames.length) throw Error("No rendered frames");
  const hz = (values: number[]) =>
    Math.round((10000 * values.length) / values.reduce((a, b) => a + b, 0)) /
    10;
  const cuts = [16.7, 33.4, 50, 100, Infinity];
  const hist = cuts.map(
    (high, i) =>
      frames.filter((m) => m > (cuts[i - 1] ?? 0) && m <= high).length,
  );
  const scales = samples.flatMap((v, i) =>
    i === 0 || v.scale !== samples[i - 1].scale
      ? [{ frame: i, scale: +v.scale.toFixed(4) }]
      : [],
  );
  return {
    frames: frames.length,
    averageFPS: hz(frames),
    low1FPS: hz(frames.slice(-Math.ceil(frames.length * 0.01))),
    p95Ms: +frames[Math.ceil(0.95 * frames.length) - 1].toFixed(2),
    bins: hist,
    scales,
  };
}
