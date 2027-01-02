// Soften rotating rim highlights according to the arc exposed in one frame.
export function wheelExposure(omega: number, frameSeconds: number) {
  const speed = Math.abs(omega);
  const shutter = Math.max(1 / 60, Math.min(1 / 24, frameSeconds));
  const arc = speed * shutter;
  const t = Math.min(1, Math.max(0, (arc - 0.14) / 1.78));
  return t * t * (3 - 2 * t);
}
