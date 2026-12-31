/** The air of a place: wind and fire loop; drips and far trains arrive when they please. */
import type { Mixer } from './mixer';
import type { District, Mood } from './music';
import { buffer, fades, level, loopable, noise, seeded, toAudio, tone, type Rand } from './synth';

interface Air { wind: number; fire: number; drips: number; trains: number }
function airFor(district: District, mood: Mood): Air {
  if (mood === 'rest') return { wind: 0.2, fire: 1, drips: 0, trains: 0.3 };
  if (mood === 'title') return { wind: 0.8, fire: 0, drips: 0.1, trains: 1 };
  if (mood === 'won') return { wind: 0.35, fire: 0, drips: 0, trains: 1 };
  if (mood === 'dead') return { wind: 0.7, fire: 0, drips: 0.25, trains: 0 };
  const calm = mood === 'map' ? 1 : 0.5;
  const base = [
    { wind: 1, fire: 0, drips: 0.15, trains: 0.6 },
    { wind: 0.3, fire: 0, drips: 1, trains: 0.35 },
    { wind: 0.2, fire: 0.8, drips: 0, trains: 0.25 },
  ][district]!;
  return { wind: base.wind * calm, fire: base.fire * calm, drips: base.drips * calm, trains: mood === 'boss' ? 0 : base.trains * calm };
}

export class Ambience {
  private readonly wind: GainNode;
  private readonly fire: GainNode;
  private readonly running: (AudioBufferSourceNode | OscillatorNode)[] = [];
  private readonly drips: AudioBuffer[];
  private readonly train: AudioBuffer;
  private readonly r: Rand = seeded((Math.random() * 1e9) | 0);
  private air: Air = { wind: 0, fire: 0, drips: 0, trains: 0 };
  private nextDrip = 0;
  private nextTrain = 0;

  constructor(private readonly mix: Mixer) {
    const ctx = mix.ctx, r = seeded(901);

    const gusts = buffer(6);
    noise(gusts, { dur: 6, hz: 420, q: 1.4, mode: 'band', attack: 0.001, decay: 1e6 }, r);
    const crackle = buffer(5);
    noise(crackle, { dur: 5, hz: 260, attack: 0.001, decay: 1e6, amp: 0.5 }, r);
    for (let i = 0; i < 70; i++) noise(crackle, { at: r() * 4.95, dur: 0.01 + r() * 0.02, hz: 900 + r() * 2200, mode: 'band', q: 3, amp: 0.3 + r() ** 3 * 2 }, r);

    const loop = (data: Float32Array, loud: number, through: AudioNode) => {
      const src = new AudioBufferSourceNode(ctx, { buffer: toAudio(ctx, level(loopable(data, 0.5), loud, 0.5)), loop: true });
      src.connect(through);
      src.start();
      this.running.push(src);
    };
    const sway = (param: AudioParam, hz: number, depth: number) => {
      const osc = new OscillatorNode(ctx, { frequency: hz });
      osc.connect(new GainNode(ctx, { gain: depth })).connect(param);
      osc.start();
      this.running.push(osc);
    };

    this.wind = new GainNode(ctx, { gain: 0 });
    this.wind.connect(mix.bus.amb);
    const howl = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 620, Q: 3 }), swell = new GainNode(ctx, { gain: 0.8 });
    howl.connect(swell).connect(this.wind);
    sway(howl.frequency, 0.073, 260);
    sway(swell.gain, 0.117, 0.35);
    loop(gusts, 0.09, howl);

    this.fire = new GainNode(ctx, { gain: 0 });
    this.fire.connect(mix.bus.amb);
    loop(crackle, 0.05, this.fire);

    this.drips = [0, 1, 2, 3].map(() => {
      const d = buffer(0.3), hz = 700 + r() * 900;
      tone(d, { hz, to: hz * (1.5 + r() * 0.4), amp: 1, decay: 0.035 });
      tone(d, { at: 0.11, hz: hz * 1.3, to: hz * 1.8, amp: 0.18, decay: 0.03 });
      fades(d);
      return toAudio(ctx, level(d, 0.07));
    });

    // A far train: a breathy two-reed horn, then wheels over rail joints dying away.
    const t = buffer(6);
    for (const [hz, a] of [[233, 1], [235, 0.6], [311, 0.7], [466, 0.15]] as const) tone(t, { hz, amp: a * 0.5, decay: 0.55, attack: 0.35 });
    for (let i = 0; i < 9; i++) {
      for (const off of [0, 0.13]) noise(t, { at: 1.4 + i * 0.48 + off, dur: 0.12, hz: 330, amp: 1.6 * (1 - i / 10), decay: 0.03 }, r);
    }
    noise(t, { at: 1, dur: 5, hz: 180, amp: 0.35, attack: 1.5, decay: 2 }, r);
    fades(t, 0.05, 0.5);
    this.train = toAudio(ctx, level(t, 0.07));
    this.nextDrip = ctx.currentTime + 1;
    this.nextTrain = ctx.currentTime + 4;
  }

  place(district: District, mood: Mood): void {
    this.air = airFor(district, mood);
    const now = this.mix.ctx.currentTime;
    this.wind.gain.setTargetAtTime(this.air.wind, now, 0.7);
    this.fire.gain.setTargetAtTime(this.air.fire, now, 0.7);
  }

  private once(buffer: AudioBuffer, at: number, gain: number, rate: number, pan: number): void {
    const ctx = this.mix.ctx;
    const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const panner = new StereoPannerNode(ctx, { pan });
    src.connect(new GainNode(ctx, { gain })).connect(panner).connect(this.mix.bus.amb);
    src.onended = () => panner.disconnect();
    src.start(at);
  }

  tick(until: number): void {
    const now = this.mix.ctx.currentTime, r = this.r;
    if (this.nextDrip < now) this.nextDrip = now + r();
    while (this.nextDrip < until) {
      if (this.air.drips > 0) this.once(this.drips[Math.floor(r() * this.drips.length)]!, this.nextDrip, (0.4 + r() * 0.6) * Math.min(1, this.air.drips * 2), 0.85 + r() * 0.3, r() * 1.6 - 0.8);
      this.nextDrip += (0.5 + r() * 2.5) / Math.max(0.2, this.air.drips);
    }
    if (this.nextTrain < now) this.nextTrain = now + 2;
    while (this.nextTrain < until) {
      if (this.air.trains > 0) this.once(this.train, this.nextTrain, this.air.trains, 0.9 + r() * 0.18, r() * 1.4 - 0.7);
      this.nextTrain += 25 + r() * 35;
    }
  }

  close(): void {
    for (const s of this.running) s.stop();
    this.wind.disconnect();
    this.fire.disconnect();
  }
}
