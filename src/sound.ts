import { Score } from "./score";
import { config } from "./state";
export class Sound {
  private filmSource?: AudioBufferSourceNode;
  private filmWorker?: Worker;
  private filmBuffers = new Map<
    boolean,
    { key: string; buffer: AudioBuffer }
  >();
  startFilm(grid: boolean) {
    this.stopFilm();
    if (!this.ctx || !this.master || config.mute) return;
    if (this.score) {
      this.score.film = true;
      this.score.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
    }
    const ctx = this.ctx,
      master = this.master,
      start = ctx.currentTime;
    const key = config.effects + "/" + config.engine;
    const play = (buffer: AudioBuffer) => {
      const offset = ctx.currentTime - start;
      if (grid && offset >= buffer.duration) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = !grid;
      source.connect(master);
      source.start(0, offset % buffer.duration);
      this.filmSource = source;
    };
    const entry = this.filmBuffers.get(grid);
    if (entry?.key === key) return play(entry.buffer);
    // Keep first-use synthesis off the render thread. A short load can
    // finish before the worker returns, in which case no sound is started.
    if (typeof Worker === "undefined") return;
    try {
      const worker = new Worker(
        new URL("./filmSound.worker.ts", import.meta.url),
        { type: "module" },
      );
      this.filmWorker = worker;
      worker.onmessage = ({ data }) => {
        if (this.filmWorker !== worker) return;
        worker.terminate();
        this.filmWorker = undefined;
        const buffer = ctx.createBuffer(1, data.samples.length, data.rate);
        buffer.getChannelData(0).set(data.samples);
        this.filmBuffers.set(grid, { key, buffer });
        play(buffer);
      };
      worker.postMessage({
        grid,
        effects: config.effects,
        engine: config.engine,
      });
    } catch {
      // A blocked audio worker must not prevent starting a race.
    }
  }
  stopFilm() {
    this.filmWorker?.terminate();
    this.filmWorker = undefined;
    this.filmSource?.stop();
    this.filmSource?.disconnect();
    this.filmSource = undefined;
    if (this.score) this.score.film = false;
  }
  score?: Score;
  side?: StereoPannerNode;
  pass?: OscillatorNode;
  passVolume?: GainNode;
  echo?: GainNode;
  stands?: StereoPannerNode;
  ctx?: AudioContext;
  master?: GainNode;
  motor?: GainNode;
  wind?: GainNode;
  crowd?: GainNode;
  osc: OscillatorNode[] = [];
  filter?: BiquadFilterNode;
  unlock() {
    if (
      typeof AudioContext === "undefined" ||
      !AudioContext.prototype.createStereoPanner
    )
      return;
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        // Following a room invite can unload the page before Firefox
        // settles a pending resume. The next gesture can retry playback.
        void this.ctx.resume().catch((error) => {
          if (error.name !== "InvalidStateError") console.error(error);
        });
      }
      return;
    }
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
    const master = ctx.createGain();
    this.ctx = ctx;
    this.master = master;
    master.connect(ctx.destination);
    if (new URLSearchParams(location.search).has("demoAudio")) {
      const mix = ctx.createMediaStreamDestination();
      master.connect(mix);
      Object.assign(window, { apexMix: mix.stream });
    }
    this.score = new Score(ctx, master);
    this.volume();
    const filter = ctx.createBiquadFilter();
    this.filter = filter;
    filter.frequency.value = 3200;
    filter.connect(master);
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.098;
    this.echo = ctx.createGain();
    this.echo.gain.value = 0;
    filter.connect(delay).connect(this.echo).connect(master);
    this.side = ctx.createStereoPanner();
    this.pass = ctx.createOscillator();
    this.pass.type = "sawtooth";
    this.passVolume = ctx.createGain();
    this.passVolume.gain.value = 0;
    this.pass.connect(this.passVolume).connect(this.side).connect(filter);
    this.pass.start();
    this.motor = ctx.createGain();
    this.motor.gain.value = 0;
    this.motor.connect(filter);
    for (const f of ["sawtooth", "triangle", "square"] as const) {
      const o = ctx.createOscillator();
      o.type = f;
      o.connect(this.motor);
      o.start();
      this.osc.push(o);
    }
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = (hz: number) => {
      const n = ctx.createBufferSource(),
        g = ctx.createGain(),
        b = ctx.createBiquadFilter();
      b.type = "bandpass";
      b.frequency.value = hz;
      b.Q.value = 1;
      n.buffer = buffer;
      n.loop = true;
      n.connect(b);
      b.connect(g);
      g.gain.value = 0;
      g.connect(filter);
      n.start();
      return g;
    };
    this.wind = noise(3300);
    this.crowd = noise(660);
    this.stands = ctx.createStereoPanner();
    this.crowd.disconnect();
    this.crowd.connect(this.stands).connect(filter);
    const roar = noise(1180);
    roar.disconnect();
    roar.gain.value = 0.35;
    roar.connect(this.crowd);
  }
  spatial(
    distance: number,
    lateral: number,
    closing: number,
    rpm: number,
    zone: number,
  ) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.side!.pan.setTargetAtTime(
      Math.max(-1, Math.min(1, lateral / 5)),
      t,
      0.035,
    );
    this.pass!.frequency.setTargetAtTime(
      Math.max(
        40,
        ((rpm / 24) * 343) / (343 - Math.max(-120, Math.min(120, closing))),
      ),
      t,
      0.05,
    );
    this.passVolume!.gain.setTargetAtTime(
      (config.quiet ? 0 : 0.00044 * config.engine) /
        (1 + distance * distance * 0.025),
      t,
      0.08,
    );
    this.echo!.gain.setTargetAtTime(config.quiet ? 0 : zone, t, 0.18);
    this.stands!.pan.setTargetAtTime(-0.58, t, 0.2);
  }
  volume() {
    if (this.master)
      this.master.gain.value = config.mute
        ? 0
        : config.volume / (config.quiet ? 225 : 100);
  }
  click(freq = 610, duration = 0.06) {
    if (!this.ctx) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.0012 * config.effects;
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    o.connect(g);
    g.connect(this.master!);
    o.start();
    o.stop(c.currentTime + duration);
  }
  update(rpm = 0, speed = 0, slip = 0, crowd = 0, cockpit = false) {
    if (!this.ctx) return;
    const time = this.ctx.currentTime;
    this.osc.forEach((o, i) => {
      o.frequency.setTargetAtTime((rpm / 60) * [1, 3, 2.02][i], time, 0.04);
    });
    this.motor!.gain.setTargetAtTime(
      rpm ? 0.00068 * config.engine : 0,
      time,
      0.04,
    );
    this.wind!.gain.setTargetAtTime(
      ((speed * 0.0015 + slip * 0.24) * config.effects) / 100,
      time,
      0.1,
    );
    this.crowd!.gain.setTargetAtTime(
      (crowd * (cockpit ? 0.25 : 0.7) * config.crowd) / 100,
      time,
      0.15,
    );
    this.filter!.frequency.setTargetAtTime(cockpit ? 1350 : 6200, time, 0.1);
  }
}
export const audio = new Sound();
