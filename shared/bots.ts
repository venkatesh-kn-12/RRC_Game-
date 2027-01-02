// Room messages carry numeric pace. The original Hard value retains the
// original pilot, including its steering, following and passing behaviour.
export const botLevels = ["Low", "Normal", "Hard"];
export const botPace = { Low: 1.04, Normal: 1.07, Hard: 1.1 } as const;
export function botLevel(value: unknown): keyof typeof botPace {
  if (value === "Hard" || value === botPace.Hard) return "Hard";
  if (value === "Low" || value === "Easy" || value === botPace.Low || value === 0.76) return "Low";
  return "Normal";
}
export function racePace(value: unknown) {
  return botPace[botLevel(value)];
}
