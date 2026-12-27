/** Weather and depth: a few endless loops whose levels follow the hero, and odd small noises now and then. */
import { DAY, WORLD } from '../data/tune';
import type { BiomeId, ThingKind } from '../ids';
import type { State } from '../types';
import { rand } from './dsp';
import type { Mixer } from './mixer';

interface Place { wind: number; tone: number; low: number; fire: number; /** [sound, seconds between, only by day or night] */ odd: [string, number, ('day' | 'night')?][] }
const PLACES: Record<BiomeId, Place> = {
  grove: { wind: 0.022, tone: 420, low: 0, fire: 0, odd: [['a_cricket', 1.1, 'night'], ['a_frogs', 6, 'night'], ['a_owl', 24, 'night'], ['a_bird', 7, 'day'], ['a_bamboo', 6]] },
  snow: { wind: 0.055, tone: 540, low: 0.02, fire: 0, odd: [['a_gust', 9], ['a_belldistant', 45]] },
  dunes: { wind: 0.036, tone: 330, low: 0.012, fire: 0, odd: [['a_sand', 6], ['a_gust', 22], ['a_cricket', 5, 'night']] },
  roots: { wind: 0.006, tone: 200, low: 0.05, fire: 0, odd: [['a_drip', 2.6], ['a_rumble', 26], ['a_pebbles', 13]] },
  loess: { wind: 0.012, tone: 260, low: 0.05, fire: 0, odd: [['a_sand', 7], ['a_pebbles', 8], ['a_rumble', 18]] },
  silk: { wind: 0.014, tone: 760, low: 0.03, fire: 0, odd: [['a_skitter', 6], ['a_thread', 9], ['a_sigh', 26], ['a_drip', 11]] },
  kiln: { wind: 0.01, tone: 180, low: 0.085, fire: 0.05, odd: [['a_crackle', 1.7], ['a_blow', 12], ['a_clank', 10], ['a_rumble', 21]] },
};
const WARM: Partial<Record<ThingKind, number>> = { torch: 0.35, lantern: 0.15, brazier: 1, kiln: 1, still: 0.6, shrine: 0.3 };
interface Loop { tone: BiquadFilterNode; gain: GainNode }

export class Air {
  private readonly loops: AudioScheduledSourceNode[] = [];
  private readonly wind: Loop; private readonly low: Loop; private readonly fire: Loop; private readonly roll: Loop;
  private gust = 0; private look = 0; private warm = 0; private wait: Record<string, number> = {}; private place: BiomeId | null = null;
  /** 0-1 how far under. */ depth = 0;

  constructor(private readonly mix: Mixer) {
    const ctx = mix.ctx, hiss = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = hiss.getChannelData(0), edge = 2000;
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Fold the end into the start so the loop has no seam.
    for (let i = 0; i < edge; i++) d[i] = d[i]! * Math.sqrt(i / edge) + d[d.length - edge + i]! * Math.sqrt(1 - i / edge);
    const loop = (type: BiquadFilterType, frequency: number, q: number, rate: number, to: AudioNode): Loop => {
      const s = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true, loopEnd: 4 - edge / ctx.sampleRate, playbackRate: rate }), tone = new BiquadFilterNode(ctx, { type, frequency, Q: q }), gain = new GainNode(ctx, { gain: 0 });
      s.connect(tone).connect(gain).connect(to); s.start(0, rate); this.loops.push(s); return { tone, gain };
    };
    this.wind = loop('bandpass', 420, 0.9, 1, mix.bus.amb); this.low = loop('lowpass', 150, 0.6, 0.63, mix.bus.amb);
    this.fire = loop('bandpass', 300, 0.6, 0.8, mix.bus.amb); this.roll = loop('lowpass', 420, 1.2, 0.5, mix.bus.sfx);
  }
  close(): void { for (const s of this.loops) s.stop(); }

  update(s: State, dt: number, quiet: number): void {
    const now = this.mix.ctx.currentTime, h = s.hero, w = s.world, p = PLACES[s.biome];
    if (this.place !== s.biome) { this.place = s.biome; this.gust = 0; this.wait = {}; this.mix.want(...p.odd.map((o) => o[0])); }
    this.gust -= dt; this.look -= dt;
    if (this.look <= 0) {
      this.look = 0.5;
      const top = w.surface[Math.max(0, Math.min(w.w - 1, Math.floor(h.x)))] ?? WORLD.surface;
      this.depth = Math.max(0, Math.min(1, (top - 2 - h.y) / 12)); this.mix.depth(this.depth);
      // Anything burning within a few tiles crackles.
      let warm = 0;
      for (let y = -4; y <= 6; y++) for (let x = -8; x <= 8; x++) { const t = w.thing(Math.floor(h.x) + x, Math.floor(h.y) + y), k = t ? WARM[t.kind] : 0; if (k) warm = Math.max(warm, k * (1 - Math.hypot(x, y) / 11)); }
      this.warm = warm;
      this.fire.gain.gain.setTargetAtTime((p.fire + warm * 0.018) * quiet, now, 0.8);
    }
    if (this.gust <= 0) {
      this.gust = rand(2, 5); const above = 1 - this.depth * 0.75, high = Math.max(0, Math.min(1, (h.y - WORLD.surface) / 25));
      this.wind.gain.gain.setTargetAtTime(p.wind * above * (1 + high) * rand(0.5, 1.4) * quiet, now, 1.3); this.wind.tone.frequency.setTargetAtTime(p.tone * rand(0.75, 1.35), now, 1.7);
      this.low.gain.gain.setTargetAtTime(p.low * rand(0.6, 1.2) * quiet, now, 1.5); this.fire.tone.frequency.setTargetAtTime(rand(220, 420), now, 0.8);
    }
    const speed = h.state === 'boulder' && h.grounded ? Math.min(1, Math.abs(h.vx) / 14) : 0;
    this.roll.gain.gain.setTargetAtTime(speed * 0.3, now, 0.06); this.roll.tone.frequency.setTargetAtTime(180 + speed * 420, now, 0.06);
    const night = s.night || s.clock > DAY.dayPart;
    for (const [name, every, when] of p.odd) {
      if (when && (when === 'night') !== night) continue;
      const left = (this.wait[name] ?? every * rand(0.3, 1)) - dt;
      if (left > 0) { this.wait[name] = left; continue; }
      this.wait[name] = every * rand(0.5, 1.6);
      if (quiet > 0.5) this.mix.play(name, { bus: 'amb', pan: rand(-0.8, 0.8), wet: 0.25 + this.depth * 0.5, rank: 0, gain: rand(0.5, 1), rate: rand(0.93, 1.07) });
    }
    if (this.warm > 0.45 && Math.random() < dt * 0.7) this.mix.play('a_crackle', { bus: 'amb', pan: rand(-0.3, 0.3), rank: 0, gain: this.warm * 0.8 });
  }
}
