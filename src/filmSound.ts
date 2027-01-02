// Mono mechanical foley. The editor and the game share the same timing and levels.
export const filmRate = 24000;

export function filmSamples(grid: boolean, effects = 1, motor = 1) {
  const count = filmRate * (grid ? 12 : 8);
  const samples = new Float32Array(count);
  let seed = 23841,
    body = 0,
    air = 0,
    fine = 0,
    phase = 0;
  const tau = Math.PI * 2;
  function swell(t: number, start: number, length: number) {
    const p = (t - start) / length;
    return p <= 0 || p >= 1 ? 0 : Math.sin(p * Math.PI) ** 1.6;
  }
  const knocks = [
    [1.86, 0.24, 610],
    [2.21, 0.2, 490],
    [7.99, 0.47, 1130],
    [8.05, 0.35, 780],
    [9.17, 0.23, 360],
  ];
  for (let i = 0; i < count; i++) {
    const t = i / filmRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    body += 0.054 * (noise - body);
    air += 0.36 * (noise - air);
    fine += 0.78 * (noise - fine);
    let fx = 0,
      engine = 0;
    if (grid) {
      const inhale =
        swell(t, 0.02, 1.5) +
        0.44 * swell(t, 3.2, 1.15) +
        1.2 * swell(t, 8.21, 1.03);
      const rub =
        swell(t, 1.43, 0.46) +
        0.8 * swell(t, 1.93, 0.34) +
        0.48 * swell(t, 7.52, 0.46);
      fx =
        (air - body) * (0.15 * inhale + 0.25 * rub) + (fine - air) * rub * 0.19;
      for (const [on, level, hz] of knocks) {
        const d = t - on;
        if (d >= 0 && d < 0.14)
          fx +=
            level * Math.exp(-d * 54) * (0.58 * Math.sin(tau * d * hz) + fine);
      }
      if (t >= 9.18 && t < 9.55)
        engine = (0.32 * body + 0.12 * air) * Math.sin((t - 9.18) * 56);
    }
    if (!grid || t >= 9.4) {
      const rise = grid ? Math.min(1, Math.max(0, (t - 9.94) / 2.1)) : 0;
      const rpm = grid
        ? 3480 +
          1700 * swell(t, 9.4, 0.62) +
          rise * 3980 +
          120 * Math.sin(t * 27)
        : 9740 +
          1220 * Math.sin((t * tau) / 4) -
          830 * Math.cos((t * tau) / 2) +
          320 * Math.sin(t * tau);
      phase += (tau * (rpm / 120)) / filmRate;
      const rev =
        Math.sin(phase * 2) * 0.14 +
        Math.sin(phase * 3 + 0.25) * 0.19 +
        Math.sin(phase * 6) * 0.32 +
        Math.sin(phase * 12 + 0.4) * 0.13 +
        Math.sin(phase * 18) * 0.057 +
        body * 0.56 +
        air * 0.06;
      const level = grid
        ? Math.min(1, (t - 9.4) * 19) * (0.34 + rise * 0.28)
        : 0.38 + 0.12 * Math.sin((t * tau) / 8);
      engine += level * rev;
    }
    const fade = Math.min(1, i / 360, (count - i) / 480);
    samples[i] = Math.tanh((fx * effects + engine * motor) * 1.32) * fade;
  }
  return samples;
}
