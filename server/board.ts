import type { Car } from "../sim/physics";
export type Score = {
  name: string;
  category: string;
  seconds: number;
  weather: string;
  assist: string;
};
export class Standings {
  entries = new Map<number, Score[]>();
  list(track: number) {
    return this.entries.get(track) || [];
  }
  record(
    track: number,
    car: Car,
    replica: Car,
    name: string,
    category: string,
    weather: string,
    assist: string,
  ) {
    if (
      !car.done ||
      car.lap !== 1 ||
      car.laps[0] !== replica.laps[0] ||
      car.tick !== replica.tick ||
      car.s !== replica.s ||
      car.damage !== 0
    )
      return false;
    const next = [
      ...this.list(track),
      { name, category, weather, assist, seconds: car.laps[0] },
    ].sort((a, b) => a.seconds - b.seconds);
    this.entries.set(
      track,
      next.filter(
        (v, i) =>
          next.slice(0, i).filter((o) => o.category === v.category).length < 10,
      ),
    );
    return true;
  }
}
