import { config } from "./state";
export class Sound {
  ctx?: AudioContext;
  master?: GainNode;
  motor?: GainNode;
  wind?: GainNode;
  crowd?: GainNode;
  osc: OscillatorNode[] = [];
  filter?: BiquadFilterNode;
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const ctx = new AudioContext(),
      master = ctx.createGain();
    this.ctx = ctx;
    this.master = master;
    master.connect(ctx.destination);
    this.volume();
    const filter = ctx.createBiquadFilter();
    this.filter = filter;
    filter.frequency.value = 3200;
    filter.connect(master);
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
  }
  volume() {
    if (this.master)
      this.master.gain.value = config.mute ? 0 : config.volume / 100;
  }
  click(freq = 610, duration = 0.06) {
    if (!this.ctx) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.09;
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
    this.motor!.gain.setTargetAtTime(rpm ? 0.058 : 0, time, 0.04);
    this.wind!.gain.setTargetAtTime(speed * 0.0015 + slip * 0.24, time, 0.1);
    this.crowd!.gain.setTargetAtTime(
      crowd * (cockpit ? 0.25 : 0.7),
      time,
      0.15,
    );
    this.filter!.frequency.setTargetAtTime(cockpit ? 1350 : 6200, time, 0.1);
  }
}
export const audio = new Sound();
