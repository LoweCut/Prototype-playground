/** The graph: buses, one reverb, a limiter and a hard ceiling; and the one way anything gets played. */
import { known, render, variants } from './bank';
import { RATE, rand } from './dsp';

export type Bus = 'sfx' | 'music' | 'amb' | 'ui';
export interface Play {
  bus?: Bus; gain?: number; pan?: number; rate?: number; delay?: number;
  /** Extra reverb. */
  wet?: number;
  /** Higher survives when voices run out. */
  rank?: number;
}
interface Voice { end: number; rank: number; bus: Bus; gain: GainNode; source: AudioBufferSourceNode }

const LIMITS: Record<Bus, number> = { sfx: 22, music: 20, amb: 6, ui: 4 };
/** The same sound never starts twice closer than this. */
const GAP = 0.035;
const LEVEL = 1;

export class Mixer {
  readonly ctx: BaseAudioContext;
  readonly master: GainNode;
  readonly bus: Record<Bus, GainNode>;
  /** Pulls the music and air down together under big moments. */
  readonly duckGain: GainNode;
  readonly musicTone: BiquadFilterNode;
  private readonly reverbIn: GainNode;
  private voices: Voice[] = [];
  private cache = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();
  private turn = new Map<string, number>();

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (value: number, to: AudioNode) => { const g = new GainNode(ctx, { gain: value }); g.connect(to); return g; };
    // The ceiling is linear up to 0.7 and can never pass 0.87 (-1.2 dBFS).
    const curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = (i - 1024) / 1024, a = Math.abs(x);
      return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.17 * Math.tanh((a - 0.7) / 0.17));
    });
    const ceiling = new WaveShaperNode(ctx, { curve });
    ceiling.connect(ctx.destination);
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -7, knee: 4, ratio: 14, attack: 0.003, release: 0.2 });
    // The compressor adds make-up gain of its own; this takes it back.
    limiter.connect(gain(0.68, ceiling));
    const dc = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 28, Q: 0.5 });
    dc.connect(limiter);
    this.master = gain(LEVEL, dc);

    const reverb = new ConvolverNode(ctx, { buffer: this.room(2.8) });
    reverb.connect(gain(0.9, this.master));
    this.reverbIn = gain(1, reverb);

    this.duckGain = gain(1, this.master);
    this.musicTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 14000, Q: 0.5 });
    this.musicTone.connect(this.duckGain);
    const sfx = gain(1, this.master), music = gain(1, this.musicTone), amb = gain(1, this.duckGain), ui = gain(1, this.master);
    this.bus = { sfx, music, amb, ui };
    sfx.connect(gain(0.13, this.reverbIn));
    music.connect(gain(0.32, this.reverbIn));
    amb.connect(gain(0.2, this.reverbIn));
  }

  private room(seconds: number): AudioBuffer {
    const ctx = this.ctx, out = ctx.createBuffer(2, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = out.getChannelData(c);
      let low = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / ctx.sampleRate;
        // Darker as it decays, with a short pre-delay.
        low += (Math.random() * 2 - 1 - low) * Math.max(0.08, 0.7 - t * 0.35);
        d[i] = t < 0.018 ? 0 : low * Math.exp(-t * 2.3) * Math.min(1, (seconds - t) * 4);
      }
    }
    return out;
  }

  /** Synthesise ahead of need. True if there was work to do. */
  prepare(name: string, variant = 0): boolean {
    const key = `${name}:${variant}`;
    if (this.cache.has(key) || !known(name)) return false;
    const channels = render(name, variant), out = this.ctx.createBuffer(channels.length, channels[0]!.length, RATE);
    channels.forEach((d, i) => out.getChannelData(i).set(d));
    this.cache.set(key, out);
    return true;
  }

  play(name: string, o: Play = {}): void {
    const ctx = this.ctx, at = ctx.currentTime + (o.delay ?? 0), bus = o.bus ?? 'sfx';
    if (Math.abs(at - (this.last.get(name) ?? -9)) < GAP) return;
    const rank = o.rank ?? 2;
    this.voices = this.voices.filter((v) => v.end > ctx.currentTime);
    const mine = this.voices.filter((v) => v.bus === bus);
    if (mine.length >= LIMITS[bus]) {
      const least = mine.reduce((a, b) => (b.rank < a.rank || (b.rank === a.rank && b.end < a.end) ? b : a));
      if (least.rank > rank) return;
      least.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
      least.source.stop(ctx.currentTime + 0.05);
      this.voices.splice(this.voices.indexOf(least), 1);
    }
    this.last.set(name, at);
    // Never the same take twice running.
    if (!known(name)) return;
    const n = variants(name), v = n > 1 ? ((this.turn.get(name) ?? Math.floor(Math.random() * n)) + 1) % n : 0;
    this.turn.set(name, v);
    this.prepare(name, v);
    const buffer = this.cache.get(`${name}:${v}`)!;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: o.rate ?? 1 });
    const gain = new GainNode(ctx, { gain: (o.gain ?? 1) * rand(0.93, 1.05) });
    const nodes: AudioNode[] = [source, gain];
    let tail: AudioNode = source.connect(gain);
    if (o.pan) { const p = new StereoPannerNode(ctx, { pan: o.pan }); tail = tail.connect(p); nodes.push(p); }
    tail.connect(this.bus[bus]);
    if (o.wet) { const w = new GainNode(ctx, { gain: o.wet }); tail.connect(w).connect(this.reverbIn); nodes.push(w); }
    source.onended = () => { for (const node of nodes) node.disconnect(); };
    source.start(at);
    this.voices.push({ end: at + buffer.duration / (o.rate ?? 1), rank, bus, gain, source });
  }

  /** Drop the music and air to `depth` for `hold` seconds, then let them back. */
  duck(depth: number, hold: number, back = 0.35): void {
    const g = this.duckGain.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(depth, now, 0.012);
    g.setTargetAtTime(1, now + hold, back);
  }

  /** Cut off the tails of everything on a bus. */
  hush(bus: Bus): void {
    const now = this.ctx.currentTime;
    for (const v of this.voices) if (v.bus === bus) { v.gain.gain.setTargetAtTime(0, now, 0.05); v.source.stop(now + 0.4); }
    this.voices = this.voices.filter((v) => v.bus !== bus);
  }
}
