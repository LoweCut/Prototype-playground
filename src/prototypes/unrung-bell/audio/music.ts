/**
 * Generative music that never sits still: a lyre riff in seven over frame drum and low strings on the way, hand
 * drums when something is awake, a driving pattern for each boss. Notes are written a fraction of a second ahead.
 */
import type { AreaId, FoeKind } from '../types';
import { rand } from './dsp';
import type { Mixer } from './mixer';
import { note } from './scale';

export interface Mood { area: AreaId; fighters: number; boss: FoeKind | null; phase: number; silent: boolean }

/** Which degree feels like home, what the wind and water do, and what stirs now and then. */
const AREA: Record<AreaId, { home: number; wind: number; tone: number; water: number; odd: string; every: number; bpm: number }> = {
  grove: { home: 0, wind: 0.03, tone: 380, water: 0.03, odd: 'chain', every: 7, bpm: 96 },
  stairs: { home: 2, wind: 0.06, tone: 240, water: 0.02, odd: 'crackle', every: 1.6, bpm: 108 },
  temple: { home: 3, wind: 0.04, tone: 460, water: 0, odd: 'moan', every: 9, bpm: 90 },
  lake: { home: 1, wind: 0.035, tone: 260, water: 0.03, odd: 'moan', every: 12, bpm: 84 },
};
/** The walking riffs, fourteen sixteenths to the bar (3+2+2), one pair a region; degrees above its home. */
const RIFFS: Record<AreaId, [string, string]> = {
  grove: ['0 . 0 2 . 3 0 . 2 . 1 . 0 .', '0 . 0 2 . 3 5 . 3 . 2 . 1 .'],
  stairs: ['0 0 . 3 . 2 0 . 0 3 4 . 3 .', '0 0 . 5 . 4 3 . 2 3 2 . 0 .'],
  temple: ['0 . 2 . 4 . 5 . 4 . 2 . 3 .', '0 . 2 . 4 . 7 . 5 . 4 . 2 .'],
  lake: ['0 . . 0 . 1 0 . . . -1 . 0 .', '0 . . 0 . 3 2 . . . 1 . -1 .'],
};

/** One bar of sixteen. x hard, o soft. `bow` and `reed` are degrees relative to the boss's home; '.' rests. */
interface Theme {
  home: number; bpm: [number, number];
  drums: [Record<string, string>, Record<string, string>];
  bow: (number | null)[][];
  /** A reed phrase: [step, degree, length in steps]. Heard one bar in `every`. */
  reed: [number, number, number][];
  every: number;
  /** Lyre riff, a bar of degrees above home, for the bosses that have one. */
  lyre?: (number | null)[][];
}
const bar = (s: string): (number | null)[] => s.split(' ').map((c) => (c === '.' ? null : Number(c)));
type BossTheme = 'general' | 'abbot' | 'belleater' | 'gaoler' | 'smith' | 'huntress';
const THEMES: Record<BossTheme, Theme> = {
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
  // Slow, a woodblock that never varies, long bowed notes.
  abbot: {
    home: 3, bpm: [78, 92],
    drums: [
      { m_block: 'x...x...x...x...', m_taiko: 'x...............', m_tek: '..........o..o..' },
      { m_block: 'x.x.x.x.x.x.x.xx', m_taiko: 'x.......x..x....', m_tek: '....o..o....o.oo', m_clash: 'x...............' },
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
  // A tide: slow heave, chains dragged on the off beat, a riff that keeps sinking.
  gaoler: {
    home: 1, bpm: [84, 100],
    drums: [
      { m_taiko: 'x.......o.......', m_dum: '......o.......o.', m_chain: '....x.......x...' },
      { m_taiko: 'x.....o.x.....o.', m_dum: '...o..o....o..o.', m_chain: '..o.x...o.o.x...', m_tek: '..........o.o.oo' },
    ],
    bow: [bar('0 . . . . . . . -1 . . . . . . .'), bar('-2 . . . . . . . -1 . . . 0 . . .')],
    lyre: [bar('5 . . 4 . . 3 . . 2 . . 1 . . .'), bar('4 . . 3 . . 2 . . 1 . . 0 . . .')],
    reed: [[0, 6, 6], [6, 5, 10]], every: 4,
  },
  // The forge: three blows of the hammer and a held one, over stamping fifths.
  smith: {
    home: 0, bpm: [100, 118],
    drums: [
      { m_anvil: 'x...x...x.......', m_taiko: 'x...x...x.....x.', m_wood: '..........o.o...' },
      { m_anvil: 'x..x..x.......x.', m_taiko: 'x..x..x.x...x.x.', m_dum: '..o..o.....o....', m_tek: '.o.o.o.o.o.o.o.o' },
    ],
    bow: [bar('0 . . . 0 . . . 0 . . . . . 3 .'), bar('0 . . . 0 . . . 1 . . . . . . .')],
    lyre: [bar('. . 0 . . . 0 . . . 3 . 2 . . .'), bar('. . 0 . . . 0 . . . 4 . 3 . 2 .')],
    reed: [[0, 5, 4], [4, 8, 4], [8, 7, 8]], every: 4,
  },
  // The chase: running lyre in sixteenths, light quick hands, hardly any weight until she breaks.
  huntress: {
    home: 3, bpm: [128, 146],
    drums: [
      { m_dum: 'x.....x...x.....', m_tek: '..o.x..o..o.x.oo', m_wood: '....x.......x...' },
      { m_taiko: 'x.....x...x..x..', m_tek: 'o.ooxo.oo.ooxooo', m_wood: '....x..x....x...', m_clash: 'x...............' },
    ],
    bow: [bar('0 . . . . . . . . . 2 . . . . .'), bar('-1 . . . . . . . . . 1 . . . . .')],
    lyre: [bar('5 7 8 . 7 5 . 7 8 . 9 . 8 7 5 .'), bar('4 7 8 . 7 4 . 7 9 . 10 . 9 8 7 .')],
    reed: [[0, 12, 3], [3, 13, 3], [6, 12, 2], [8, 10, 8]], every: 4,
  },
};
const themed = (kind: FoeKind): kind is BossTheme => Object.prototype.hasOwnProperty.call(THEMES, kind);

export class Score {
  private next = 0;
  private step = 0;
  private theme = '';
  private odd = 4;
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
    if (mood.silent) { this.next = 0; this.step = 0; return; }

    const theme = mood.boss ? (themed(mood.boss) ? mood.boss : 'general') : mood.fighters ? 'fight' : 'walk';
    if (theme !== this.theme) {
      this.theme = theme;
      this.step = 0;
      this.next = now + 0.08;
    }
    if (this.next < now - 0.3 || !this.next) this.next = now + 0.05;
    while (this.next < now + 0.22) {
      const delay = Math.max(0, this.next - now);
      const bpm = theme === 'walk' ? area.bpm : theme === 'fight' ? 108 : THEMES[theme].bpm[mood.phase > 1 ? 1 : 0];
      if (theme === 'walk') this.walk(delay, mood.area, 60 / bpm / 4);
      else if (theme === 'fight') this.hands(delay, mood.fighters, area.home);
      else this.boss(THEMES[theme], mood.phase > 1, delay, 60 / bpm / 4);
      this.step++;
      this.next += 60 / bpm / 4;
    }
  }

  /** On the way: eight bars of riff, four of drum and drone, and round again. */
  private walk(delay: number, place: AreaId, sixteenth: number): void {
    const s = this.step % 14, bars = Math.floor(this.step / 14), turn = bars % 12, home = AREA[place].home;
    const play = (name: string, gain: number, pan = 0) => this.mix.play(name, { bus: 'music', delay: delay + rand(0, 0.008), gain, pan, rank: 1, wet: 0.08 });
    if (s === 0) play('m_dum', 0.6);
    if (s === 6 || s === 10) play('m_tek', 0.6, 0.25);
    if (s === 13 && bars % 2) play('m_tek', 0.35, -0.25);
    if (s === 0 && turn % 4 === 0) this.bow(note(home - 5), sixteenth * 40, 0.02, delay);
    if (turn > 7) return;
    const d = RIFFS[place][bars % 4 === 3 ? 1 : 0].split(' ')[s]!;
    if (d === '.') return;
    play(`s_${home + 5 + Number(d)}`, s === 0 || s === 6 || s === 10 ? 0.75 : 0.5, -0.15);
    if (s === 0) play(`s_${home}`, 0.6, 0.15);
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
    const pick = theme.lyre?.[bars % theme.lyre.length]?.[s];
    if (pick !== null && pick !== undefined) this.mix.play(`s_${theme.home + pick}`, { bus: 'music', delay, gain: s % 4 ? 0.55 : 0.8, pan: -0.15, rank: 2 });
    // The reed speaks seldom, so it still means something.
    if (bars % theme.every === theme.every - 1) for (const [at, degree, len] of theme.reed) if (at === s) this.reed(note(theme.home + degree), len * sixteenth, delay);
  }

  private voice(nodes: AudioNode[], sources: OscillatorNode[], at: number, end: number): void {
    for (const o of sources) { o.start(at); o.stop(end); }
    sources[0]!.onended = () => { for (const n of [...nodes, ...sources]) n.disconnect(); };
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

  /** A double reed, like an aulos: nasal band, late vibrato, a scoop up into the note. */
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
