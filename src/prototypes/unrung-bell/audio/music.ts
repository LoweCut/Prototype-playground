/**
 * Restrained, generative music: pads, sparse strings and long silences by area; hand drums when something
 * is awake; a driving pattern for each boss. Notes are written a fraction of a second ahead.
 */
import type { AreaId, FoeKind } from '../types';
import { rand } from './dsp';
import type { Mixer } from './mixer';
import { note } from './scale';

export interface Mood { area: AreaId; fighters: number; boss: FoeKind | null; phase: number; silent: boolean }

/** Which degree feels like home, what the wind and water do, and what stirs now and then. */
const AREA: Record<AreaId, { home: number; wind: number; tone: number; water: number; odd: string; every: number }> = {
  grove: { home: 0, wind: 0.035, tone: 520, water: 0.028, odd: 'drip', every: 2.6 },
  stairs: { home: 2, wind: 0.085, tone: 780, water: 0, odd: 'farwood', every: 17 },
  temple: { home: 3, wind: 0.05, tone: 300, water: 0, odd: 'farwood', every: 11 },
  lake: { home: 1, wind: 0.02, tone: 420, water: 0.02, odd: 'drip', every: 6 },
};

/** One bar of sixteen. x hard, o soft. `bow` and `reed` are degrees relative to the boss's home; '.' rests. */
interface Theme {
  home: number; bpm: [number, number];
  drums: [Record<string, string>, Record<string, string>];
  bow: (number | null)[][];
  /** A reed phrase: [step, degree, length in steps]. Heard one bar in `every`. */
  reed: [number, number, number][];
  every: number;
}
const bar = (s: string): (number | null)[] => s.split(' ').map((c) => (c === '.' ? null : Number(c)));
const THEMES: Record<'general' | 'abbot' | 'belleater', Theme> = {
  // Marching and square: a teacher's drill.
  general: {
    home: 0, bpm: [108, 122],
    drums: [
      { m_taiko: 'x.....o.x.......', m_wood: '....x.......x.x.', m_tek: '..o...o...o...oo' },
      { m_taiko: 'x..o..x.x..o..o.', m_wood: '....x..x....x.x.', m_tek: 'o.o.o.o.o.o.oooo', m_clash: '............x...' },
    ],
    bow: [bar('0 . . 0 . . 1 . 0 . . . . . . .'), bar('0 . . 0 . . 2 . 3 . . . 2 . 1 .')],
    reed: [[0, 8, 3], [3, 10, 5], [8, 9, 2], [10, 8, 2], [12, 7, 4]], every: 4,
  },
  // Slow, a fish drum that never varies, long bowed notes.
  abbot: {
    home: 3, bpm: [78, 92],
    drums: [
      { m_fish: 'x...x...x...x...', m_taiko: 'x...............', m_tek: '..........o..o..' },
      { m_fish: 'x.x.x.x.x.x.x.xx', m_taiko: 'x.......x..x....', m_tek: '....o..o....o.oo', m_clash: 'x...............' },
    ],
    bow: [bar('0 . . . . . . . . . . . . . . .'), bar('-1 . . . . . . . 1 . . . . . . .')],
    reed: [[0, 9, 6], [6, 11, 2], [8, 10, 8]], every: 4,
  },
  // Heavy, lopsided, with gongs.
  belleater: {
    home: 0, bpm: [96, 128],
    drums: [
      { m_taiko: 'x.....x.x.......', m_dum: '...o.......o..o.', m_wood: '............x...' },
      { m_taiko: 'x..x..x.x..x.x..', m_dum: '.o..o....o..o.oo', m_wood: '....x.......x...', m_tek: 'o.o.o.o.o.o.o.o.' },
    ],
    bow: [bar('0 . 0 . . . -1 . 0 . . . . . . .'), bar('0 . 0 . . . 1 . 0 . -1 . -2 . . .')],
    reed: [[0, 10, 2], [2, 11, 6], [8, 9, 2], [10, 8, 6]], every: 3,
  },
};

export class Score {
  private next = 0;
  private step = 0;
  private theme = '';
  private phrase = 2;
  private pad = 0;
  private padTurn = 0;
  private odd = 4;
  private bird = 9;
  private readonly wind: { tone: BiquadFilterNode; gain: GainNode };
  private readonly water: GainNode;
  private readonly loops: AudioScheduledSourceNode[] = [];
  private gust = 0;

  constructor(private readonly mix: Mixer) {
    const ctx = mix.ctx, hiss = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, frequency: number, q: number, rate: number) => {
      const s = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true, playbackRate: rate });
      const tone = new BiquadFilterNode(ctx, { type, frequency, Q: q }), gain = new GainNode(ctx, { gain: 0 });
      s.connect(tone).connect(gain).connect(mix.bus.amb);
      s.start();
      this.loops.push(s);
      return { tone, gain };
    };
    this.wind = loop('bandpass', 500, 0.9, 1);
    const water = loop('lowpass', 650, 0.4, 0.71);
    this.water = water.gain;
    // Water laps: a slow swell on the filter.
    const lfo = new OscillatorNode(ctx, { frequency: 0.23 }), depth = new GainNode(ctx, { gain: 260 });
    lfo.connect(depth).connect(water.tone.frequency);
    lfo.start();
    this.loops.push(lfo);
  }

  close(): void {
    for (const s of this.loops) s.stop();
  }

  update(mood: Mood, dt: number): void {
    const ctx = this.mix.ctx, now = ctx.currentTime, area = AREA[mood.area];
    this.gust -= dt;
    if (this.gust <= 0) {
      this.gust = rand(2, 5);
      const loud = mood.silent ? 0.25 : rand(0.5, 1.3);
      this.wind.gain.gain.setTargetAtTime(area.wind * loud, now, 1.4);
      this.wind.tone.frequency.setTargetAtTime(area.tone * rand(0.75, 1.3), now, 1.8);
      this.water.gain.setTargetAtTime(mood.silent ? 0 : area.water, now, 1.5);
    }
    this.odd -= dt;
    if (this.odd <= 0) {
      this.odd = area.every * rand(0.5, 1.7);
      this.mix.play(area.odd, { bus: 'amb', pan: rand(-0.8, 0.8), wet: 0.6, rank: 0, gain: rand(0.6, 1) });
    }
    this.bird -= dt;
    if (this.bird <= 0) {
      this.bird = rand(9, 24);
      if (mood.area === 'grove' && !mood.fighters && !mood.boss) this.mix.play('chirp', { bus: 'amb', pan: rand(-0.9, 0.9), rank: 0, wet: 0.5 });
    }
    if (mood.silent) { this.next = 0; this.phrase = Math.max(this.phrase, 3); this.pad = Math.max(this.pad, 2); return; }

    const theme = mood.boss ? (mood.boss === 'abbot' || mood.boss === 'belleater' ? mood.boss : 'general') : mood.fighters ? 'fight' : '';
    if (theme !== this.theme) {
      this.theme = theme;
      this.step = 0;
      this.next = now + 0.08;
      if (!theme) this.phrase = rand(2.5, 5);
    }
    if (!theme) return this.quiet(area.home, dt);
    if (this.next < now - 0.3 || !this.next) this.next = now + 0.05;
    while (this.next < now + 0.22) {
      const delay = Math.max(0, this.next - now);
      const bpm = theme === 'fight' ? 92 : THEMES[theme].bpm[mood.phase > 1 ? 1 : 0];
      if (theme === 'fight') this.hands(delay, mood.fighters, area.home);
      else this.boss(THEMES[theme], mood.phase > 1, delay, 60 / bpm / 4);
      this.step++;
      this.next += 60 / bpm / 4;
    }
  }

  private quiet(home: number, dt: number): void {
    this.pad -= dt;
    if (this.pad <= 0) {
      this.pad = rand(11, 19);
      // Two or three soft voices, an octave apart from the strings, then nothing for a while.
      const shape = [[0, 3], [-2, 1, 3], [0, 2], [1, 4]][this.padTurn++ % 4]!;
      shape.forEach((d, i) => this.swell(note(home + d + 5), rand(7, 10), 0.013, (i - 1) * 0.45, i * 0.7));
    }
    this.phrase -= dt;
    if (this.phrase > 0) return;
    this.phrase = rand(4.5, 11);
    let degree = home + 5 + Math.floor(rand(0, 4)), at = 0;
    const count = 1 + Math.floor(rand(0, 4)), pan = rand(-0.4, 0.4);
    for (let i = 0; i < count; i++) {
      // Walk by step, and end at home.
      if (i === count - 1 && count > 2) degree = home + 5;
      this.mix.play(`s_${degree}`, { bus: 'music', delay: at, pan, rank: 1, gain: rand(0.55, 0.9), wet: 0.3 });
      at += rand(0.28, 0.5) * (i === 1 ? 2.2 : 1);
      degree += [-2, -1, 1, 1, 2][Math.floor(rand(0, 5))]!;
    }
  }

  /** The skirmish: a frame drum and fingers, thicker with more foes. */
  private hands(delay: number, fighters: number, home: number): void {
    const s = this.step % 16, play = (name: string, gain: number, pan = 0) => this.mix.play(name, { bus: 'music', delay, gain, pan, rank: 2 });
    if (s === 0 || s === 10) play('m_dum', 0.8);
    if (s === 7 && this.step % 32 > 16) play('m_dum', 0.5);
    if (s === 4 || s === 12) play('m_tek', 0.9, 0.25);
    if (fighters > 1 && (s === 2 || s === 14 || (s === 15 && this.step % 64 > 48))) play('m_tek', 0.5, -0.25);
    if (fighters > 2 && s % 4 === 2) play('m_wood', 0.45, 0.4);
    if (s === 0 && this.step % 64 === 0) this.bow(note(home - 5), 7, 0.022, delay);
  }

  private boss(theme: Theme, second: boolean, delay: number, sixteenth: number): void {
    const s = this.step % 16, bars = Math.floor(this.step / 16);
    for (const [name, row] of Object.entries(theme.drums[second ? 1 : 0])) {
      if (row[s] === '.') continue;
      const gain = (row[s] === 'x' ? 1 : 0.55) * (name === 'm_clash' && bars % 2 ? 0 : 1);
      if (gain) this.mix.play(name, { bus: 'music', delay: delay + rand(0, 0.006), gain, pan: name === 'm_wood' ? 0.35 : name === 'm_tek' ? -0.3 : 0, rank: 3 });
    }
    if (bars % (second ? 4 : 8) === 0 && s === 0) this.mix.play('m_gong', { bus: 'music', delay, rank: 3, wet: 0.3 });
    const row = theme.bow[bars % theme.bow.length]!, d = row[s];
    if (d !== null && d !== undefined) {
      let len = 1;
      while (s + len < 16 && row[s + len] === null) len++;
      this.bow(note(theme.home + d - 5), Math.min(len, 12) * sixteenth, 0.05, delay);
      if (second) this.bow(note(theme.home + d), Math.min(len, 3) * sixteenth, 0.022, delay);
    }
    // The reed speaks seldom, so it still means something.
    if (bars % theme.every === theme.every - 1) for (const [at, degree, len] of theme.reed) if (at === s) this.reed(note(theme.home + degree), len * sixteenth, delay);
  }

  private voice(nodes: AudioNode[], sources: OscillatorNode[], at: number, end: number): void {
    for (const o of sources) { o.start(at); o.stop(end); }
    sources[0]!.onended = () => { for (const n of [...nodes, ...sources]) n.disconnect(); };
  }

  /** A soft pad note: two detuned triangles. */
  private swell(f: number, length: number, volume: number, pan: number, delay: number): void {
    const ctx = this.mix.ctx, at = ctx.currentTime + delay;
    const gain = new GainNode(ctx, { gain: 0 }), place = new StereoPannerNode(ctx, { pan });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + length * 0.4);
    gain.gain.linearRampToValueAtTime(0, at + length);
    gain.connect(place).connect(this.mix.bus.music);
    const sources = [-7, 8].map((detune) => new OscillatorNode(ctx, { type: 'triangle', frequency: f, detune }));
    for (const o of sources) o.connect(gain);
    this.voice([gain, place], sources, at, at + length + 0.05);
  }

  /** Low bowed string: saws through a filter that opens as the bow bites. */
  private bow(f: number, length: number, volume: number, delay: number): void {
    const ctx = this.mix.ctx, at = ctx.currentTime + delay, end = at + Math.max(0.2, length) + 0.12;
    const gain = new GainNode(ctx, { gain: 0 }), tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: f * 2, Q: 1.4 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.06);
    gain.gain.setTargetAtTime(volume * 0.6, at + 0.06, 0.2);
    gain.gain.setTargetAtTime(0, end - 0.12, 0.025);
    tone.frequency.setValueAtTime(f * 2, at);
    tone.frequency.linearRampToValueAtTime(f * 7, at + 0.12);
    tone.connect(gain).connect(this.mix.bus.music);
    const sources = [-6, 7].map((detune) => new OscillatorNode(ctx, { type: 'sawtooth', frequency: f, detune }));
    for (const o of sources) o.connect(tone);
    this.voice([gain, tone], sources, at, end);
  }

  /** A suona-like double reed: nasal band, late vibrato, a scoop up into the note. */
  private reed(f: number, length: number, delay: number): void {
    const ctx = this.mix.ctx, at = ctx.currentTime + delay, end = at + length + 0.1;
    const gain = new GainNode(ctx, { gain: 0 }), nose = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1500, Q: 1.8 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.05, at + 0.04);
    gain.gain.setTargetAtTime(0, end - 0.1, 0.022);
    nose.connect(gain).connect(this.mix.bus.music);
    const main = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f }), edge = new OscillatorNode(ctx, { type: 'square', frequency: f, detune: 6 });
    const lfo = new OscillatorNode(ctx, { frequency: 6 }), depth = new GainNode(ctx, { gain: 0 });
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(f * 0.012, at + Math.min(length, 0.5));
    lfo.connect(depth);
    for (const o of [main, edge]) {
      o.frequency.setValueAtTime(f * 0.95, at);
      o.frequency.exponentialRampToValueAtTime(f, at + 0.07);
      depth.connect(o.frequency);
      o.connect(nose);
    }
    this.voice([gain, nose, depth], [main, edge, lfo], at, end);
  }
}
