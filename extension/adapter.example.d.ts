export interface DrivingAdapter {
  getObservation(): number[];
  applyAction(action: [number, number]): void;
  isRunning(): boolean;
  start?(rays: number): void;
  stop?(): void;
}
export function attachAdapter(
  game: DrivingAdapter,
  node: HTMLElement,
): () => void;
