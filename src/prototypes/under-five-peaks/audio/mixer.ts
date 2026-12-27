/** The graph: buses, one reverb that turns into a cave, a limiter and a hard ceiling; and the one way anything gets played. */
import { recipe, render } from './bank';
import { RATE, rand } from './dsp';

export type Bus = 'sfx' | 'music' | 'amb' | 'ui';
export interface Play { bus?: Bus; gain?: number; pan?: number; rate?: number; delay?: number; /** Extra reverb. */ wet?: number; /** Higher survives when voices run out. */ rank?: number; /** Least seconds between two of these. */ gap?: number }
interface Voice { start: number; end: number; rank: number; bus: Bus; gain: GainNode; source: AudioBufferSourceNode }

const LIMITS: Record<Bus, number> = { sfx: 20, music: 16, amb: 5, ui: 4 };
const GAP = 0.035;
/** How late a sound may start if it was still being made. */
const LATE = 0.12;

export class Mixer {
  readonly master: GainNode; readonly bus: Record<Bus, GainNode>;
  /** Voices connected right now, and nodes behind them: for tests. */ liveNodes = 0;
  private readonly duckGain: GainNode; private readonly reverbIn: GainNode; private readonly reverbTone: BiquadFilterNode; private readonly send: GainNode; private readonly outside: BiquadFilterNode;
  private voices: Voice[] = [];
  private readonly cache = new Map<string, AudioBuffer>(); private readonly asked = new Set<string>(); private queue: [string, number][] = []; private inHand = 0;
  private readonly last = new Map<string, number>(); private readonly turn = new Map<string, number>();
  private worker: Worker | null = null;
  bytes = 0;

  constructor(readonly ctx: BaseAudioContext) {
    const gain = (value: number, to: AudioNode) => { const g = new GainNode(ctx, { gain: value }); g.connect(to); return g; };
    // The ceiling is linear up to 0.7 and can never pass 0.87 (-1.2 dBFS).
    const curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i - 1024) / 1024, a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.17 * Math.tanh((a - 0.7) / 0.17)); });
    const ceiling = new WaveShaperNode(ctx, { curve }); ceiling.connect(ctx.destination);
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 4, ratio: 14, attack: 0.003, release: 0.18 });
    // The compressor adds make-up gain of its own; this takes it back.
    limiter.connect(gain(0.62, ceiling));
    const dc = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 30, Q: 0.5 }); dc.connect(limiter);
    this.master = gain(1, dc);

    const reverb = new ConvolverNode(ctx, { buffer: this.room(2.2) });
    this.reverbTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 4500, Q: 0.4 });
    reverb.connect(this.reverbTone).connect(gain(0.9, this.master));
    this.reverbIn = gain(1, reverb);
    this.duckGain = gain(1, this.master);
    // Weather and birds, heard through however much earth is overhead.
    this.outside = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: Math.min(9000, ctx.sampleRate * 0.45), Q: 0.4 }); this.outside.connect(this.duckGain);
    const sfx = gain(1, this.master), music = gain(1, this.duckGain), amb = gain(1, this.outside), ui = gain(1, this.master);
    this.bus = { sfx, music, amb, ui };
    this.send = gain(0.06, this.reverbIn); sfx.connect(this.send);
    music.connect(gain(0.3, this.reverbIn)); amb.connect(gain(0.2, this.reverbIn));
    if (typeof Worker !== 'undefined' && typeof AudioContext !== 'undefined' && ctx instanceof AudioContext) {
      try {
        const worker = (this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
        worker.onmessage = ({ data: [name, v, d] }: MessageEvent<[string, number, Float32Array<ArrayBuffer>]>) => { this.inHand--; this.store(name, v, d); this.feed(); };
        // A blocked worker only means making them here instead.
        worker.onerror = () => { this.worker?.terminate(); this.worker = null; this.queue.unshift(...[...this.asked].filter((k) => !this.cache.has(k)).map((k): [string, number] => { const [n, v] = k.split(':'); return [n!, Number(v)]; })); };
      } catch { this.worker = null; }
    }
  }
  private room(seconds: number): AudioBuffer {
    const ctx = this.ctx, out = ctx.createBuffer(2, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = out.getChannelData(c); let low = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / ctx.sampleRate;
        // Darker as it decays, with a short pre-delay.
        low += (Math.random() * 2 - 1 - low) * Math.max(0.07, 0.6 - t * 0.35); d[i] = t < 0.014 + c * 0.003 ? 0 : low * Math.exp(-t * 2.8) * Math.min(1, (seconds - t) * 4);
      }
    }
    return out;
  }
  /** 0 open air, 1 deep: more echo, and duller. */
  depth(k: number): void {
    const now = this.ctx.currentTime;
    this.send.gain.setTargetAtTime(0.05 + k * 0.2, now, 0.4); this.reverbTone.frequency.setTargetAtTime(4500 - k * 3000, now, 0.4); this.outside.frequency.setTargetAtTime(Math.min(9000 - k * 4500, this.ctx.sampleRate * 0.45), now, 0.6);
  }

  private store(name: string, v: number, d: Float32Array<ArrayBuffer>): void {
    const out = this.ctx.createBuffer(1, d.length, RATE); out.copyToChannel(d, 0); this.cache.set(`${name}:${v}`, out); this.bytes += d.length * 4;
  }
  /** Have these ready soon, every take of them. */
  want(...names: string[]): void {
    for (const name of names) for (let v = 0; v < recipe(name).variants; v++) { const key = `${name}:${v}`; if (this.asked.has(key)) continue; this.asked.add(key); this.queue.push([name, v]); }
    this.feed();
  }
  private feed(): void { if (this.worker) while (this.inHand < 2 && this.queue.length) { this.inHand++; this.worker.postMessage(this.queue.shift()!); } }
  /** Without a worker: make one a frame, if it's short. */
  tick(): void {
    if (this.worker) return;
    const next = this.queue.shift(); if (next && !this.cache.has(`${next[0]}:${next[1]}`)) this.store(next[0], next[1], render(next[0], next[1]) as Float32Array<ArrayBuffer>);
  }
  private take(name: string, v: number): AudioBuffer | null {
    const key = `${name}:${v}`, have = this.cache.get(key); if (have) return have;
    // Any other take will do while this one is made.
    const n = recipe(name).variants;
    if (this.worker) {
      if (!this.asked.has(key)) { this.asked.add(key); this.queue.unshift([name, v]); this.feed(); }
      for (let i = 0; i < n; i++) { const other = this.cache.get(`${name}:${i}`); if (other) return other; }
      // Long things aren't worth a dropped frame.
      if (recipe(name).seconds > 1.2) return null;
    }
    this.asked.add(key); this.store(name, v, render(name, v) as Float32Array<ArrayBuffer>); return this.cache.get(key)!;
  }

  play(name: string, o: Play = {}): void {
    const ctx = this.ctx, now = ctx.currentTime, bus = o.bus ?? 'sfx', rank = o.rank ?? 2, at = now + Math.max(0, o.delay ?? 0);
    if (Math.abs(at - (this.last.get(name) ?? -9)) < (o.gap ?? GAP) || (o.gain ?? 1) < 0.02) return;
    let w = 0, count = 0, least: Voice | null = null;
    for (const v of this.voices) {
      if (v.end <= now) continue;
      this.voices[w++] = v; if (v.bus !== bus) continue;
      count++; if (!least || v.rank < least.rank || (v.rank === least.rank && v.start < least.start)) least = v;
    }
    this.voices.length = w;
    if (count >= LIMITS[bus] && least) {
      if (least.rank > rank) return;
      least.gain.gain.setTargetAtTime(0, now, 0.008); least.source.stop(now + 0.05); this.voices.splice(this.voices.indexOf(least), 1);
    }
    // Never the same take twice running.
    const n = recipe(name).variants, v = n > 1 ? ((this.turn.get(name) ?? Math.floor(Math.random() * n)) + 1 + Math.floor(Math.random() * (n - 1))) % n : 0, buffer = this.take(name, v);
    if (!buffer) { if (rank >= 7) this.later(name, v, o, at); return; }
    this.last.set(name, at); this.turn.set(name, v);
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: o.rate ?? 1 }), gain = new GainNode(ctx, { gain: (o.gain ?? 1) * rand(0.92, 1.04) }), nodes: AudioNode[] = [source, gain];
    let tail: AudioNode = source.connect(gain);
    if (o.pan) { const p = new StereoPannerNode(ctx, { pan: o.pan }); tail = tail.connect(p); nodes.push(p); }
    tail.connect(this.bus[bus]);
    if (o.wet) { const wet = new GainNode(ctx, { gain: o.wet }); tail.connect(wet).connect(this.reverbIn); nodes.push(wet); }
    this.liveNodes += nodes.length;
    source.onended = () => { for (const node of nodes) node.disconnect(); this.liveNodes -= nodes.length; };
    source.start(at);
    this.voices.push({ start: at, end: at + buffer.duration / (o.rate ?? 1), rank, bus, gain, source });
  }
  /** Big moments wait a beat for their sound rather than lose it. */
  private later(name: string, v: number, o: Play, at: number, tries = 0): void {
    setTimeout(() => { if (this.cache.has(`${name}:${v}`)) this.play(name, { ...o, delay: Math.max(0, at - this.ctx.currentTime) }); else if (tries < 12) this.later(name, v, o, at, tries + 1); }, LATE * 1000 / 2);
  }
  /** Drop the music and air to `depth` for `hold` seconds, then let them back. */
  duck(depth: number, hold: number, back = 0.35): void {
    const g = this.duckGain.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setTargetAtTime(depth, now, 0.012); g.setTargetAtTime(1, now + hold, back);
  }
  /** Let go of everything on a bus. */
  hush(bus: Bus, over = 0.08): void {
    const now = this.ctx.currentTime;
    for (const v of this.voices) if (v.bus === bus) { v.gain.gain.setTargetAtTime(0, now, over); v.source.stop(now + over * 6); }
    this.voices = this.voices.filter((v) => v.bus !== bus);
  }
  close(): void { this.worker?.terminate(); this.worker = null; this.queue = []; this.master.disconnect(); if (typeof AudioContext !== 'undefined' && this.ctx instanceof AudioContext) void this.ctx.close().catch(() => {}); }
}
