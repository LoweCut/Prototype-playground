/**
 * Generative music: a music box, a wheezy reed organ and some tin percussion. Nothing is written down;
 * each district has a mode, a metre and a tempo, and phrases are made up, repeated once or twice with
 * changes, then thrown away.
 */
import type { Mixer } from './mixer';
import { buffer, fades, level, midiHz, noise, seeded, toAudio, tone, type Rand } from './synth';

export type Mood = 'map' | 'battle' | 'boss' | 'rest' | 'title' | 'dead' | 'won';
export type District = 0 | 1 | 2;
type Voice = 'box' | 'organ' | 'bass' | 'thud' | 'tick' | 'pot';

export interface Instruments { buffers: Record<Voice, AudioBuffer> }

export function instruments(ctx: BaseAudioContext): Instruments {
  const r = seeded(4242);
  // Music box, at C5: a struck tine, slightly out with itself.
  const box = buffer(2.2), c5 = midiHz(72);
  for (const [mul, a, d] of [[1, 0.8, 0.45], [1.004, 0.4, 0.4], [3.98, 0.16, 0.09], [6.3, 0.07, 0.035]] as const) tone(box, { hz: c5 * mul, amp: a, decay: d });
  noise(box, { dur: 0.012, hz: 3000, mode: 'band', amp: 0.2 }, r);
  // Reed organ, at A2: whole cycles in two seconds, so it loops without a seam.
  const organ = buffer(2);
  for (let i = 0; i < organ.length; i++) {
    const t = i / 22050, w = 2 * Math.PI * t;
    let s = 0;
    for (const [hz, a] of [[110, 1], [110.5, 0.7], [220, 0.45], [221, 0.3], [330, 0.28], [439.5, 0.14], [550, 0.1], [770.5, 0.05]] as const) s += a * Math.sin(w * hz);
    organ[i] = s * (1 + 0.08 * Math.sin(w * 4.5));
  }
  const bass = buffer(0.8);
  tone(bass, { hz: 110, amp: 1, decay: 0.16, shape: 'tri' });
  tone(bass, { hz: 221, amp: 0.3, decay: 0.08 });
  const thud = buffer(0.35);
  tone(thud, { hz: 150, to: 55, amp: 1, decay: 0.07 });
  noise(thud, { dur: 0.05, hz: 500, amp: 0.5 }, r);
  const tick = buffer(0.09);
  noise(tick, { dur: 0.06, hz: 2800, mode: 'band', q: 3, decay: 0.012 }, r);
  const pot = buffer(0.5);
  for (const [hz, a] of [[320, 1], [517, 0.6], [873, 0.35], [1391, 0.2]] as const) tone(pot, { hz, amp: a, decay: 0.06 });
  const make = (d: Float32Array, loud: number, ends = true) => {
    if (ends) fades(d);
    return toAudio(ctx, level(d, loud));
  };
  return {
    buffers: {
      box: make(box, 0.2), organ: make(organ, 0.2, false), bass: make(bass, 0.22),
      thud: make(thud, 0.24), tick: make(tick, 0.08), pot: make(pot, 0.13),
    },
  };
}

const BASE_MIDI: Record<Voice, number> = { box: 72, organ: 45, bass: 45, thud: 0, tick: 0, pot: 0 };

interface Palette {
  /** Lowest note of the organ's register (MIDI). */
  root: number; scale: readonly number[]; bpm: number;
  /** Lengths of the steps in one bar, in beats; uneven ones limp. */
  bar: readonly number[];
  /** Chord roots (scale degrees) a progression may draw from. */
  chords: readonly number[];
  box: number; organ: number; drums: 'none' | 'soft' | 'kiln';
}
const PALETTES: readonly Palette[] = [
  // Frost Cellars: cold and slow, open and high.
  { root: 40, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 56, bar: [1, 1, 1, 1], chords: [0, 5, 2, 6, 3], box: 0.42, organ: 0.55, drums: 'none' },
  // Mildew Exchange: damp and lopsided, seven uneven steps.
  { root: 41, scale: [0, 2, 4, 6, 7, 9, 10], bpm: 70, bar: [0.66, 0.34, 0.66, 0.34, 0.5, 0.66, 0.34], chords: [0, 1, 4, 6], box: 0.5, organ: 0.6, drums: 'soft' },
  // Kilnworks: low and percussive.
  { root: 36, scale: [0, 1, 3, 5, 7, 8, 11], bpm: 84, bar: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5], chords: [0, 1, 3, 5], box: 0.3, organ: 0.7, drums: 'kiln' },
];
const WARM = { scale: [0, 2, 4, 7, 9, 11, 12], bpm: 62, bar: [1, 1, 1], chords: [0, 3, 1, 4] } as const;

function shape(district: District, mood: Mood): Palette {
  const p = PALETTES[district]!;
  if (mood === 'rest') return { ...p, ...WARM, root: p.root + 3, box: 0.6, organ: 0.8, drums: 'none' };
  if (mood === 'won') return { ...p, ...WARM, root: p.root + 5, bpm: 88, box: 0.85, organ: 0.7, drums: 'soft' };
  if (mood === 'title') return { ...PALETTES[0]!, bpm: 52, box: 0.5 };
  if (mood === 'dead') return { ...p, bpm: 40, bar: [1, 1, 1], chords: [0, 5, 3], box: 0.22, organ: 0.5, drums: 'none' };
  if (mood === 'battle') return { ...p, bpm: p.bpm * 1.22 };
  if (mood === 'boss') return { ...p, bpm: p.bpm * 1.42, box: Math.min(0.75, p.box + 0.25), organ: 0.75 };
  return p;
}

/** One mood playing: its own fader, its own clock, its own tunes. */
export class Song {
  readonly dry: GainNode;
  private readonly wet: GainNode;
  private readonly p: Palette;
  private readonly lfo: OscillatorNode[] = [];
  private readonly wow: GainNode;
  private next: number;
  private step = 0;
  private barNo = 0;
  private progression: number[] = [0];
  /** Per step of four bars: a scale degree or null. */
  private phrase: (number | null)[] = [];
  private repeats = 0;
  private ends: number[] = [];
  private stopAt = Infinity;

  constructor(private readonly mix: Mixer, private readonly inst: Instruments, readonly district: District, readonly mood: Mood, private readonly r: Rand, fade: number) {
    const ctx = mix.ctx, now = ctx.currentTime;
    this.p = shape(district, mood);
    this.dry = new GainNode(ctx, { gain: 0 });
    this.wet = new GainNode(ctx, { gain: 0 });
    for (const [node, to] of [[this.dry, mix.musicDry], [this.wet, mix.musicWet]] as const) {
      node.gain.setValueAtTime(0, now);
      node.gain.linearRampToValueAtTime(1, now + fade);
      node.connect(to);
    }
    // Tape wow and flutter, shared by every voice in this song.
    this.wow = new GainNode(ctx, { gain: 1 });
    for (const [hz, depth] of [[0.31, mood === 'dead' ? 0.012 : 0.0035], [5.3, 0.0012]] as const) {
      const osc = new OscillatorNode(ctx, { frequency: hz }), amount = new GainNode(ctx, { gain: depth });
      osc.connect(amount).connect(this.wow);
      osc.start();
      this.lfo.push(osc);
    }
    this.next = now + 0.06;
  }

  fadeOut(seconds: number): void {
    const now = this.mix.ctx.currentTime;
    for (const g of [this.dry.gain, this.wet.gain]) {
      const v = g.value;
      g.cancelScheduledValues(now);
      g.setValueAtTime(v, now);
      g.linearRampToValueAtTime(0, now + seconds);
    }
    this.stopAt = now + seconds;
  }

  get done(): boolean { return this.mix.ctx.currentTime > this.stopAt + 3; }

  close(): void {
    for (const o of this.lfo) o.stop();
    this.dry.disconnect();
    this.wet.disconnect();
  }

  private note(voice: Voice, midi: number, at: number, gain: number, hold: number, wet: number, pan: number): void {
    this.ends = this.ends.filter((e) => e > at);
    if (this.ends.length >= 14) return;
    const ctx = this.mix.ctx, buffer = this.inst.buffers[voice], base = BASE_MIDI[voice];
    const detune = (this.r() - 0.5) * 0.14;
    const rate = base ? 2 ** ((midi + detune - base) / 12) : 1 + (this.r() - 0.5) * 0.12;
    const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate, loop: voice === 'organ' });
    const amp = new GainNode(ctx, { gain: 0 }), panner = new StereoPannerNode(ctx, { pan });
    const level = gain * (0.85 + this.r() * 0.3);
    let end: number;
    if (voice === 'organ') {
      // Slow bellows in and out.
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(level, at + Math.min(0.9, hold * 0.4));
      amp.gain.setValueAtTime(level, at + hold);
      amp.gain.linearRampToValueAtTime(0, at + hold + 0.9);
      end = at + hold + 0.95;
    } else {
      amp.gain.setValueAtTime(level, at);
      end = at + buffer.duration / rate + 0.05;
    }
    if (base) this.wow.connect(src.playbackRate);
    src.connect(amp).connect(panner);
    panner.connect(this.dry);
    if (wet > 0) panner.connect(new GainNode(ctx, { gain: wet })).connect(this.wet);
    src.onended = () => {
      if (base) this.wow.disconnect(src.playbackRate);
      panner.disconnect();
    };
    src.start(at);
    src.stop(end);
    this.ends.push(end);
  }

  private midi(degree: number): number {
    const s = this.p.scale, n = s.length;
    return this.p.root + Math.floor(degree / n) * 12 + s[((degree % n) + n) % n]!;
  }

  private invent(): void {
    const { p, r } = this, steps = p.bar.length;
    if (this.repeats > 0) {
      this.repeats--;
      // Keep the tune, bend a few notes.
      this.phrase = this.phrase.map((d) => (d !== null && r() < 0.2 ? d + (r() < 0.5 ? -1 : 1) : d));
      return;
    }
    this.repeats = r() < 0.55 ? 1 : 2;
    const pick = () => p.chords[Math.floor(r() * p.chords.length)]!;
    this.progression = [0, pick(), pick(), pick()];
    this.phrase = [];
    let at = Math.floor(r() * 5);
    for (let bar = 0; bar < 4; bar++) {
      for (let s = 0; s < steps; s++) {
        const strong = s === 0 || s === Math.floor(steps / 2);
        // The fourth bar mostly breathes.
        if (r() > p.box * (strong ? 1.35 : 0.85) * (bar === 3 ? 0.5 : 1)) { this.phrase.push(null); continue; }
        at += r() < 0.75 ? (r() < 0.5 ? -1 : 1) : (r() < 0.5 ? -3 : 3);
        if (strong) {
          // Land on a chord tone near where the line already is.
          const root = this.progression[bar]!;
          let best = root, gap = 99;
          for (const t of [0, 2, 4, 7, 9]) if (Math.abs(root + t - at) < gap) { gap = Math.abs(root + t - at); best = root + t; }
          at = best;
        }
        at = at < -2 ? at + 4 : at > 9 ? at - 4 : at;
        this.phrase.push(at);
      }
    }
  }

  /** Schedules every step that starts before `until`. */
  tick(until: number): void {
    const now = this.mix.ctx.currentTime, p = this.p, beat = 60 / p.bpm, steps = p.bar.length;
    // After a sleep, don't machine-gun the missed steps.
    if (this.next < now - 0.1) this.next = now + 0.05;
    while (this.next < Math.min(until, this.stopAt)) {
      const t = this.next, s = this.step;
      if (s === 0) {
        if (this.barNo % 4 === 0) this.invent();
        this.chord(t, beat * p.bar.reduce((a, b) => a + b, 0));
      }
      const degree = this.phrase[(this.barNo % 4) * steps + s];
      if (degree !== null && degree !== undefined) {
        const late = (this.r() - 0.5) * 0.025 + 0.015;
        const up = this.mood === 'dead' ? 24 : 36;
        this.note('box', this.midi(degree) + up, t + late, this.mood === 'battle' ? 0.34 : 0.42, 0, 0.7, (this.r() - 0.5) * 0.6);
      }
      this.pulse(t, s, steps);
      this.next += beat * p.bar[s]!;
      this.step = (s + 1) % steps;
      if (this.step === 0) this.barNo++;
    }
  }

  private chord(t: number, length: number): void {
    const root = this.progression[this.barNo % 4] ?? 0, loud = this.p.organ;
    const busy = this.mood === 'battle' || this.mood === 'boss';
    this.note('organ', this.midi(root), t, 0.26 * loud, length * 0.95, 0.35, -0.15);
    this.note('organ', this.midi(root + 4), t + 0.05, 0.17 * loud, length * 0.9, 0.35, 0.2);
    if (!busy) this.note('organ', this.midi(root + 9), t + 0.12, 0.1 * loud, length * 0.8, 0.5, 0.05);
    // A sour second reed leans on the boss.
    if (this.mood === 'boss' && this.barNo % 2) this.note('organ', this.midi(root) + 13, t + length * 0.4, 0.09, length * 0.5, 0.4, -0.3);
  }

  private pulse(t: number, s: number, steps: number): void {
    const busy = this.mood === 'battle' || this.mood === 'boss', boss = this.mood === 'boss';
    const root = this.progression[this.barNo % 4] ?? 0, half = Math.floor(steps / 2);
    if (busy) {
      // The pulse: bass under every step, the fifth on the off ones.
      this.note('bass', this.midi(root) + (s % 2 ? (boss ? 12 : 7) : 0), t, s === 0 ? 0.42 : 0.27, 0, 0.05, 0);
      if (s === 0 || s === half) this.note('thud', 0, t, 0.5, 0, 0.1, 0);
      if (s % 2 || boss) this.note('tick', 0, t, boss ? 0.4 : 0.3, 0, 0.2, 0.3);
      if (boss && (s === half + 1 || s === steps - 1)) this.note('pot', 0, t, 0.35, 0, 0.3, -0.4);
      if (boss && s === steps - 1 && this.barNo % 4 === 3) this.note('thud', 0, t + 0.12, 0.5, 0, 0.2, 0);
    }
    if (this.p.drums === 'soft' && !busy && (s === 0 || (s === half + 1 && this.r() < 0.5))) this.note('tick', 0, t, 0.3, 0, 0.6, 0.35);
    if (this.p.drums === 'kiln') {
      if (!busy && s === 0) this.note('thud', 0, t, 0.3, 0, 0.3, -0.1);
      if (s === half || (s === steps - 1 && this.r() < 0.4)) this.note('pot', 0, t, busy ? 0.34 : 0.24, 0, 0.55, this.r() - 0.5);
    }
  }
}
