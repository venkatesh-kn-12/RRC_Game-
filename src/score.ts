import { config } from "./state";
// Original 5+3 pulse pattern. Voices and envelopes are synthesized at playback.
export type Mood = "menu" | "calm" | "tense" | "final" | "podium";
const cells: Record<Mood, number[]> = {
  menu: [0, 7, 10, 14, 19, 15, 7, 2],
  calm: [0, 0, 7, 0, 10, 7, 0, 2],
  tense: [3, 10, 15, 10, 5, 12, 10, 0],
  final: [0, 12, 7, 15, 19, 12, 10, 17],
  podium: [5, 9, 12, 16, 14, 21, 19, 12],
};
export class Score {
  film = false;
  mood: Mood = "menu";
  step = 0;
  next = 0;
  gain: GainNode;
  lastCue = -10;
  intensity = 0;
  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.next = ctx.currentTime;
    window.setInterval(() => this.schedule(), 60);
  }
  private voice(
    note: number,
    at: number,
    length: number,
    level: number,
    type: OscillatorType,
  ) {
    const c = this.ctx,
      o = c.createOscillator(),
      v = c.createGain();
    o.type = type;
    o.frequency.value = 55 * 2 ** (note / 12);
    v.gain.setValueAtTime(0.0001, at);
    v.gain.linearRampToValueAtTime(level, at + 0.012);
    v.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(v);
    v.connect(this.gain);
    o.start(at);
    o.stop(at + length + 0.02);
  }
  cue(event: string) {
    const notes: Record<string, number[]> = {
      start: [12, 19, 26],
      best: [19, 27, 31, 34],
      impact: [6, 1, -4],
      finish: [17, 21, 24, 33],
      burst: [24, 31],
    };
    const at = this.ctx.currentTime;
    this.lastCue = at;
    notes[event]?.forEach((n, i) => {
      this.voice(n, at + i * 0.09, 0.33, 0.32, "triangle");
    });
  }
  set(m: Mood) {
    if (m !== this.mood) {
      this.mood = m;
      this.step = 0;
    }
  }
  schedule() {
    const c = this.ctx;
    if (c.state !== "running") return;
    const t = c.currentTime,
      soft = this.film || config.quiet || config.mute || !config.music;
    this.gain.gain.setTargetAtTime(
      soft
        ? 0
        : config.music *
            0.003 *
            (this.mood === "menu" || this.mood === "podium" ? 1 : 0.6) *
            (t - this.lastCue < 0.22 ? 0.55 : 1),
      t,
      0.15,
    );
    this.next = Math.max(this.next, t);
    while (this.next < t + 0.16) {
      const i = this.step % 8,
        root = [0, -5, -2, 3][Math.floor(this.step / 16) % 4],
        n = cells[this.mood][i];
      const goal =
        this.mood === "final" ? 1 : this.mood === "tense" ? 0.7 : 0.1;
      this.intensity += (goal - this.intensity) * 0.28;
      if (!soft) {
        if (i === 0 || i === 5) this.voice(root, this.next, 0.62, 0.29, "sine");
        if (i % 2 === 0 || this.mood === "podium")
          this.voice(root + n + 12, this.next, 0.34, 0.15, "triangle");
        if (this.intensity > 0.12)
          this.voice(
            root + 12 + (i % 3) * 7,
            this.next,
            0.117,
            0.14 * this.intensity,
            "triangle",
          );
        if (i === 0 || i === 4)
          this.voice(root - 3, this.next, 0.12, 0.3, "sine");
      }
      this.next += 0.136;
      this.step++;
    }
  }
}
