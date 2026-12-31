/** Buses, a small room, the limiter and the pool of effect voices. */
import type { Kind } from '../types';
import { materialOf, RECIPES, render, type SoundName } from './sfx';
import { seeded, toAudio } from './synth';

export interface PlayOpts { strength?: number; pan?: number; kind?: Kind }
export type BusName = 'sfx' | 'music' | 'amb';

const MAX_VOICES = 14, TAKES = 3, MIN_GAP = 0.04;
interface Voice { src: AudioBufferSourceNode; gain: GainNode; end: number; rank: number }

export class Mixer {
  readonly bus: Record<BusName, GainNode>;
  readonly master: GainNode;
  /** Music only; ducked under big hits, so it never fights the pause level on the bus. */
  private readonly ducker: GainNode;
  private readonly musicIn: GainNode;
  private readonly send: GainNode;
  private voices: Voice[] = [];
  private cache = new Map<string, AudioBuffer>();
  private last = new Map<SoundName, { at: number; take: number }>();
  private seed = 1;

  constructor(readonly ctx: BaseAudioContext) {
    // Compressor first, then a soft clip that can never pass 0.97 whatever goes in.
    const comp = new DynamicsCompressorNode(ctx, { threshold: -12, knee: 8, ratio: 12, attack: 0.003, release: 0.22 });
    const curve = new Float32Array(1025);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 512 - 1) * 2, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
    }
    const pre = new GainNode(ctx, { gain: 0.5 }), clip = new WaveShaperNode(ctx, { curve });
    this.master = new GainNode(ctx);
    this.master.connect(comp).connect(pre).connect(clip).connect(ctx.destination);

    this.bus = { sfx: new GainNode(ctx, { gain: 1.35 }), music: new GainNode(ctx), amb: new GainNode(ctx) };
    this.ducker = new GainNode(ctx);
    // Music and air pass through a dull low-pass: heard off an old speaker.
    this.musicIn = new GainNode(ctx, { gain: 0.72 });
    const dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5200, Q: 0.5 });
    this.musicIn.connect(dull).connect(this.ducker).connect(this.bus.music).connect(this.master);
    this.bus.sfx.connect(this.master);
    this.bus.amb.connect(this.master);

    const room = new ConvolverNode(ctx), r = seeded(77);
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.1), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let low = 0;
      for (let i = 0; i < d.length; i++) {
        low += 0.35 * (r() * 2 - 1 - low);
        d[i] = low * (1 - i / d.length) ** 3;
      }
    }
    room.buffer = ir;
    this.send = new GainNode(ctx, { gain: 0.36 });
    this.send.connect(room).connect(this.ducker);
  }

  /** Where music voices plug in: `dry` is always heard, `wet` adds the room. */
  get musicDry(): AudioNode { return this.musicIn; }
  get musicWet(): AudioNode { return this.send; }

  duck(depth: number, hold: number): void {
    const g = this.ducker.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(depth, now, 0.015);
    g.setTargetAtTime(1, now + hold, 0.25);
  }

  play(name: SoundName, opts: PlayOpts = {}): void {
    const recipe = RECIPES[name];
    if (!recipe) return;
    const ctx = this.ctx, now = ctx.currentTime, prev = this.last.get(name);
    if (prev && now - prev.at < MIN_GAP) return;
    const strength = Math.max(0, Math.min(1, opts.strength ?? 0.5));
    const material = materialOf(opts.kind), weight = strength > 0.66 ? 2 : strength > 0.33 ? 1 : 0;
    // Never the same take twice running.
    const take = prev ? (prev.take + 1 + Math.floor(Math.random() * (TAKES - 1))) % TAKES : 0;
    this.last.set(name, { at: now, take });
    const key = `${name}/${material ?? ''}/${weight}/${take}`;
    let buf = this.cache.get(key);
    if (!buf) {
      buf = toAudio(ctx, render(name, seeded(this.seed++ * 7919), material, weight / 2));
      this.cache.set(key, buf);
    }

    this.voices = this.voices.filter((v) => v.end > now);
    if (this.voices.length >= MAX_VOICES) {
      let worst = 0;
      this.voices.forEach((v, i) => { if (v.rank < this.voices[worst]!.rank) worst = i; });
      if (this.voices[worst]!.rank > recipe.rank) return;
      const [old] = this.voices.splice(worst, 1);
      old!.gain.gain.setTargetAtTime(0, now, 0.008);
      old!.src.stop(now + 0.05);
    }

    const rate = 1 + (Math.random() * 2 - 1) * recipe.vary;
    const src = new AudioBufferSourceNode(ctx, { buffer: buf, playbackRate: rate });
    const gain = new GainNode(ctx, { gain: (0.7 + strength * 0.6) * (0.9 + Math.random() * 0.2) });
    const pan = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, opts.pan ?? 0)) });
    src.connect(gain).connect(pan).connect(this.bus.sfx);
    src.onended = () => pan.disconnect();
    src.start(now);
    this.voices.push({ src, gain, end: now + buf.duration / rate, rank: recipe.rank });

    if (name === 'boss-die') this.duck(0.15, 2);
    else if (name === 'die') this.duck(0.5, 0.35);
    else if (name === 'hurt' || (name === 'hit' && strength > 0.66)) this.duck(0.45, 0.2);
    else if (name === 'level' || name === 'curse') this.duck(0.4, 0.9);
  }

  close(): void {
    for (const v of this.voices) v.src.stop();
    this.voices = [];
    this.cache.clear();
    this.master.disconnect();
  }
}
