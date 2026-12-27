/**
 * Music that is mostly silence. A guqin says something short, thinks, says it again slightly wrong, and a flute answers
 * now and then. Blows wake a pair of drums. Each boss brings a pattern of its own. Notes are written a moment ahead.
 */
import type { BiomeId, BossId } from '../ids';
import { rand } from './dsp';
import type { Mixer, Play } from './mixer';

export interface Mood { biome: BiomeId; night: boolean; boss: BossId | null; phase: number; /** 0-1 how much fighting there has been lately */ heat: number; silent: boolean }
interface Place { /** degree that feels like home */ home: number; low: string; high: string; /** seconds of quiet between phrases */ rest: [number, number]; /** seconds a beat */ beat: number; /** chance of an answer */ flute: number; touch: string }
const PLACES: Record<BiomeId, Place> = {
  grove: { home: 0, low: 'qin', high: 'xiao', rest: [5, 11], beat: 0.62, flute: 0.4, touch: 'm_fish' },
  snow: { home: 3, low: 'harm', high: 'xiaolong', rest: [8, 16], beat: 0.85, flute: 0.6, touch: 'm_bell' },
  dunes: { home: 2, low: 'qin', high: 'xiao', rest: [6, 12], beat: 0.55, flute: 0.3, touch: 'm_rim' },
  roots: { home: -2, low: 'qin', high: 'chime', rest: [8, 15], beat: 0.8, flute: 0.25, touch: 'm_fishlow' },
  loess: { home: 1, low: 'qin', high: 'horn', rest: [7, 13], beat: 0.7, flute: 0.25, touch: 'm_fishlow' },
  silk: { home: 4, low: 'harm', high: 'chime', rest: [6, 13], beat: 0.75, flute: 0.35, touch: 'm_clack' },
  kiln: { home: -1, low: 'qin', high: 'horn', rest: [7, 14], beat: 0.8, flute: 0.35, touch: 'm_anvil' },
};
/** Steps from home, in degrees; a dot holds the last. Each keeps to one hand position. */
const MOTIFS = ['0 2 3 . 2 . 0', '5 . 4 3 . 2 .', '0 . 1 2 . . 0', '3 5 . 6 5 . 3 2', '7 . 5 6 . 3 .', '2 3 5 . 3 . . 0', '5 5 . 3 . 0', '0 3 . 2 . 1 0'];
const ANSWERS = [[2, 3, 0], [0, 2], [3, 2, 0], [-2, 0]];

interface Theme { home: number; steps: number; bpm: [number, number, number]; drums: [Record<string, string>, Record<string, string>]; /** a bar and its variation, each calm then hard */ riff: [string, string][]; /** instrument of the riff and of the lead */ low: string; lead: string; /** calm, hard: [step, degree] */ phrases: [number, number][][]; every: number }
const THEMES: Record<BossId, Theme> = {
  // A procession that has been going on for too long: bell on the one, wooden fish that never varies.
  cinderpaw: { home: 0, steps: 16, bpm: [88, 98, 110], low: 'bass', lead: 'horn', every: 4,
    drums: [{ m_taiko: 'x.....x...o.....', m_fishlow: 'x...x...x...x...', m_rim: '..o...o...o...oo' }, { m_taiko: 'x..x..x...x..o.o', m_fishlow: 'x.x.x.x.x.x.x.x.', m_low: '....x..x....x...', m_rim: 'o.oo..o.o.oo.ooo' }],
    riff: [['0 . . 0 . . 2 . 0 . . . 1 . . .', '0 . 0 . . 0 2 . 3 . 2 . 1 . 0 .'], ['0 . . 0 . . 3 . 2 . . . -1 . . .', '0 . 0 . . 0 3 . 5 . 3 . 2 . -1 .']],
    phrases: [[[0, 5]], [[0, 7], [8, 6]]] },
  // Opera percussion: clappers that hurry, a gong that sags, a reed with bad news.
  magistrate: { home: 2, steps: 16, bpm: [100, 112, 126], low: 'pipa', lead: 'suona', every: 4,
    drums: [{ m_ban: 'x..x..x.x.x.xxxx', m_low: 'x.......x.......', m_smallgong: '........x.......' }, { m_ban: 'x.xx.xx.x.xxxxxx', m_low: 'x..x..x.x..x..x.', m_smallgong: '....x.......x...', m_taiko: 'x.......x..x....' }],
    riff: [['0 . 0 0 . 2 . 3 0 . 0 0 . -1 . 1', '0 0 0 . 2 2 . 3 5 . 3 . 2 . 1 .'], ['0 . 0 0 . 3 . 5 3 . 3 2 . 1 . 0', '0 0 0 . 3 3 . 5 6 . 5 . 3 . 2 .']],
    phrases: [[[0, 5], [3, 6], [4, 5], [8, 3], [12, 2]], [[0, 7], [4, 6], [6, 5], [8, 7], [11, 5], [14, 3]]] },
  // Seven to the bar, no drum but the shuttle. She doesn't hurry, the threads do.
  loom: { home: 4, steps: 14, bpm: [104, 116, 130], low: 'pipa', lead: 'xiao', every: 3,
    drums: [{ m_clack: 'x...x...x.x...', m_rim: '..o...o.....oo' }, { m_clack: 'x.x.x.x.x.xx.x', m_rim: '.o.o.o.o.o.o.o', m_low: 'x.......x.....', m_taiko: 'x.............' }],
    riff: [['0 5 2 5 3 5 2 5 0 5 -1 5 1 5', '0 5 2 5 3 5 6 5 3 5 2 5 1 -1'], ['-2 3 0 3 2 3 0 3 -2 3 -1 3 1 3', '-2 3 5 3 2 3 5 3 6 3 5 3 2 1']],
    phrases: [[[0, 7], [6, 8], [8, 7]], [[0, 10], [4, 8], [8, 7], [11, 6]]] },
  // Slow and enormous, three-three-two on the anvil, and a chimney for a trombone.
  oldkiln: { home: -1, steps: 16, bpm: [76, 88, 104], low: 'bass', lead: 'horn', every: 2,
    drums: [{ m_taiko: 'x.......x.....o.', m_anvil: 'x.....x.....x...', m_low: '...o..o....o..o.' }, { m_taiko: 'x..x..x.x..x..xx', m_anvil: 'x.....x.....x...', m_low: '..o..o...oo..o..', m_ban: 'x.x.x.x.x.x.x.x.' }],
    riff: [['0 . . . . . 0 . . . . . 1 . . .', '0 . . 0 . . 0 . . 0 . . 3 . 1 .'], ['0 . . . . . -2 . . . . . -1 . . .', '0 . . 0 . . 5 . . 3 . . 2 . 1 .']],
    phrases: [[[0, 1]], [[0, 3], [8, 2]]] },
};
const parse = (s: string): (number | null)[] => s.split(' ').map((c) => (c === '.' ? null : Number(c)));
const RIFFS = Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, t.riff.map((r) => r.map(parse))])) as Record<BossId, (number | null)[][][]>;
const PAN: Record<string, number> = { m_rim: 0.3, m_clack: 0.3, m_ban: -0.3, m_smallgong: 0.2, m_anvil: -0.2 };

export class Score {
  private readonly notes: { at: number; name: string; o: Play }[] = [];
  private rest = 3; private motif = MOTIFS[0]!; private said = 0;
  private boss: BossId | null = null; private step = 0; private next = 0; private pulse = 0; private pulseNext = 0; private loud = 0;

  constructor(private readonly mix: Mixer) {}

  update(mood: Mood, dt: number): void {
    const now = this.mix.ctx.currentTime;
    // Only what's nearly due is handed over, so a change of mood is heard at once.
    for (let i = this.notes.length - 1; i >= 0; i--) { const n = this.notes[i]!; if (n.at > now + 0.15) continue; this.notes.splice(i, 1); if (n.at > now - 0.2) this.mix.play(n.name, { bus: 'music', rank: 2, ...n.o, delay: n.at - now }); }
    if (mood.silent) { this.notes.length = 0; this.boss = null; this.rest = Math.max(this.rest, 2.5); return; }
    if (mood.boss !== this.boss) { this.boss = mood.boss; this.step = 0; this.next = now + 0.1; this.notes.length = 0; this.rest = 6; }
    if (mood.boss) { this.fight(THEMES[mood.boss], RIFFS[mood.boss], mood.phase, now); return; }
    this.skirmish(mood, now, dt);
    this.rest -= dt * (mood.heat > 0.5 ? 0.3 : 1);
    if (this.rest <= 0) this.rest = this.phrase(mood, now + 0.4) + rand(...PLACES[mood.biome].rest) * (mood.night ? 1.3 : 1);
  }

  /** Writes one phrase and returns how long it lasts. */
  private phrase(mood: Mood, from: number): number {
    const p = PLACES[mood.biome], n = this.said++;
    // Say it, say it again, say it wrong, move on.
    if (n % 3 === 0) this.motif = MOTIFS[Math.floor(rand(0, MOTIFS.length))]!;
    const steps = this.motif.split(' '), beat = p.beat * rand(0.92, 1.1) * (mood.night ? 1.12 : 1), pan = rand(-0.25, 0.1), up = p.low === 'harm' ? 8 : 5;
    const reply = Math.random() < p.flute && n % 3 !== 0;
    let t = from;
    const put = (name: string, at: number, o: Play) => { this.notes.push({ at, name, o }); this.mix.want(name); };
    if (n % 3 === 0) put(p.touch, t, { gain: 0.55, pan: 0.3, wet: 0.35 });
    steps.forEach((c, i) => {
      const last = i >= steps.length - 2;
      if (c !== '.') {
        const d = p.home + up + Number(c) + (n % 3 === 2 && i === steps.length - 1 ? 1 : 0);
        put(p.low === 'qin' && Math.random() < 0.22 ? `qinup_${d}` : `${p.low}_${d}`, t, { gain: (i ? 0.62 : 0.85) * rand(0.85, 1.05), pan, wet: 0.12 });
        // An open string underneath, where the hand comes to rest.
        if (!i || last) put(`qin_${p.home + (last ? 0 : n % 2 ? -2 : 0)}`, t + 0.02, { gain: 0.5, pan: pan - 0.15, wet: 0.1 });
      }
      // Fingers aren't clocks: lines lean forward in the middle and settle at the end.
      t += beat * (last ? 1.25 : 0.9) * rand(0.94, 1.07);
    });
    if (n % 3 === 2) put(p.touch, t + 0.3, { gain: 0.45, pan: 0.3, wet: 0.35 });
    if (n % 5 === 4) put('m_bell', t + 0.6, { gain: 0.5, wet: 0.4 });
    if (reply) {
      t += beat * 1.5;
      const top = p.home + (p.high === 'horn' ? 0 : p.high === 'chime' ? 12 : 10), long = p.high === 'xiaolong' || p.high === 'horn';
      for (const d of ANSWERS[Math.floor(rand(0, ANSWERS.length))]!) { put(`${p.high}_${top + d}`, t, { gain: 0.6, pan: 0.25, wet: 0.45 }); t += long ? rand(2.3, 2.9) : rand(0.95, 1.4); }
    }
    return t - from;
  }

  /** Two drums under a scrap, there only while blows are landing. */
  private skirmish(mood: Mood, now: number, dt: number): void {
    this.loud += (mood.heat - this.loud) * (1 - Math.exp(-dt / (mood.heat > this.loud ? 0.5 : 2.5)));
    if (this.loud < 0.15) { this.pulseNext = 0; this.pulse = 0; return; }
    if (this.pulseNext < now - 0.2) this.pulseNext = now + 0.05;
    while (this.pulseNext < now + 0.15) {
      const s = this.pulse++ % 16, delay = Math.max(0, this.pulseNext - now), g = this.loud * 0.62, home = PLACES[mood.biome].home;
      const play = (name: string, gain: number, pan = 0) => this.mix.play(name, { bus: 'music', delay, gain: gain * g, pan, rank: 1 });
      if (s === 0 || s === 6 || s === 10) play('m_low', s ? 0.7 : 1);
      if (s === 4 || s === 12 || (s === 15 && this.loud > 0.7)) play('m_rim', 0.8, 0.25);
      if (this.loud > 0.6 && (s === 0 || s === 3 || s === 6 || s === 11)) play(`bass_${home - 5 + (s === 11 ? 1 : s === 6 ? 2 : 0)}`, 0.55, -0.15);
      this.pulseNext += 60 / 104 / 4;
    }
  }

  private fight(t: Theme, riffs: (number | null)[][][], phase: number, now: number): void {
    const hard = phase > 1 ? 1 : 0;
    if (this.next < now - 0.25) this.next = now + 0.05;
    while (this.next < now + 0.18) {
      const delay = Math.max(0, this.next - now), s = this.step % t.steps, bars = Math.floor(this.step / t.steps);
      const play = (name: string, gain: number, pan = 0, wet = 0) => this.mix.play(name, { bus: 'music', delay: delay + rand(0, 0.007), gain, pan, wet, rank: 3 });
      // Drums alone, then the ground, then someone to speak over it.
      const drums = t.drums[hard];
      for (const name in drums) { const c = drums[name]![s]; if (c !== '.') play(name, (c === 'x' ? 0.95 : 0.5) * (phase > 2 ? 1.05 : 0.92), PAN[name] ?? 0); }
      if (s === 0 && bars % 8 === 0) play('m_gong', 0.85, 0, 0.3); else if (s === 0 && bars % 4 === 0) play('m_bell', 0.6, 0, 0.3);
      if (bars >= 1) {
        const d = riffs[Math.floor(bars / 2) % 4 === 3 ? 1 : 0]![hard]![s];
        if (d !== null && d !== undefined) { play(`${t.low}_${t.home + d + (t.low === 'bass' ? -5 : 0)}`, s % 4 ? 0.62 : 0.85, -0.12, 0.05); if (hard && s === 0 && t.low !== 'bass') play(`bass_${t.home + d - 5}`, 0.7); }
      }
      if (bars >= 3 && bars % t.every === t.every - 1) for (const [at, d] of t.phrases[hard]!) if (at === s) play(`${t.lead}_${t.home + d}`, 0.8, 0.2, 0.3);
      this.step++; this.next += 60 / t.bpm[Math.max(0, Math.min(2, phase - 1))]! / 4;
    }
  }
  /** Names a boss's music needs, to make while its entrance plays. */
  static needs(id: BossId): string[] {
    const t = THEMES[id], out = new Set<string>(['m_gong', 'm_bell']);
    for (const d of t.drums) for (const k of Object.keys(d)) out.add(k);
    for (const r of RIFFS[id]) for (const row of r) for (const d of row) if (d !== null) out.add(`${t.low}_${t.home + d + (t.low === 'bass' ? -5 : 0)}`);
    for (const p of t.phrases) for (const [, d] of p) out.add(`${t.lead}_${t.home + d}`);
    return [...out];
  }
}
