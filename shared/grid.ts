export const raceCapacity = 8;
export const benchmarkCapacity = 20;

// Count every human seat, including disconnected drivers awaiting a rejoin.
export function botCount(
  requested: unknown,
  drivers = 1,
  capacity = raceCapacity,
) {
  if (typeof requested !== "number" || !Number.isFinite(requested)) return 0;
  return Math.max(0, Math.min(Math.floor(requested), capacity - drivers));
}

// Only explicit local measurement sessions can override the normal grid.
export function benchmarkGrid(query: URLSearchParams, fallback: number) {
  if (!query.has("measure") && !query.has("benchmark")) return fallback;
  const cars = Number(query.get("cars"));
  return Number.isInteger(cars) && cars >= 1 && cars <= benchmarkCapacity
    ? cars
    : fallback;
}
