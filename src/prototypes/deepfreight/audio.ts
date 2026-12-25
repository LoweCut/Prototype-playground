/**
 * All sound is synthesised here. Effects keep their body at 150-400 Hz so phone speakers carry the weight.
 * The music is one eight-bar tune played live: a lazy out-of-tune bossa by day that loses its players at dusk
 * and comes back from under the water at night. Fights add a layer that thickens with the danger.
 * The last arena has its own: a clock, then the sender's theme climbing with its phases, silence, and the first tune at dawn.
 */
import type { EnemyKind, GameEvent, GameView, ItemId, ShotKind, StageId } from './types';
import { stamped } from './view/feel';

/** The band has its own allowance, so music never costs a hit its sound. */
const MAX_VOICES = 28, MAX_BAND = 38, LEVEL = 0.8;
type Player = 'uke' | 'organ' | 'box' | 'reed' | 'glass';
/** Each place has a key (semitones from C), a speed, a lead and a second player. `minor` flattens thirds and sixths. */
const PLACE: Record<StageId, { key: number; bpm: number; lead: Player; second: Player; minor: boolean; hiss: number; wind: number }> = {
  shallows: { key: 0, bpm: 104, lead: 'uke', second: 'organ', minor: false, hiss: 520, wind: 0.05 },
  stacks: { key: -3, bpm: 96, lead: 'box', second: 'reed', minor: false, hiss: 760, wind: 0.09 },
  return: { key: -7, bpm: 126, lead: 'organ', second: 'reed', minor: true, hiss: 150, wind: 0.1 },
  kiln: { key: 2, bpm: 112, lead: 'reed', second: 'uke', minor: true, hiss: 260, wind: 0.07 },
  quiet: { key: -5, bpm: 84, lead: 'glass', second: 'box', minor: true, hiss: 190, wind: 0.05 },
};
/** Roots in semitones and chord shapes, a bar each: a turnaround that leans on its sixths and sevenths. */
const CHORDS: readonly (readonly [number, readonly number[]])[] = [
  [0, [0, 4, 7, 9]], [9, [0, 3, 7, 10]], [2, [0, 3, 7, 10]], [7, [0, 4, 10, 14]],
  [0, [0, 4, 7, 11]], [5, [0, 4, 7, 9]], [2, [0, 3, 7, 10]], [7, [0, 4, 9, 10]],
];
/** The tune: bar, eighth, semitones above the key, length in eighths. Its first five notes are the calling card. */
const TUNE: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 7, 1], [0, 1, 9, 2], [0, 3, 12, 1], [0, 5, 11, 2], [1, 0, 9, 3], [1, 4, 7, 1], [1, 5, 4, 2],
  [2, 1, 5, 1], [2, 2, 9, 2], [2, 5, 7, 1], [2, 6, 5, 2], [3, 1, 2, 5],
  [4, 0, 7, 1], [4, 1, 9, 2], [4, 3, 12, 1], [4, 5, 14, 2], [5, 0, 12, 2], [5, 3, 9, 4],
  [6, 0, 5, 1], [6, 1, 7, 1], [6, 2, 9, 1], [6, 4, 5, 2], [6, 7, 2, 1], [7, 1, 0, 5],
];
/** Where the strums fall, in eighths: a bossa that's in no hurry. */
const STRUMS = [0, 3, 6], STRUMS_B = [2, 5];
const SCALE = [0, 2, 4, 7, 9];
/** The sender's theme, eight bars in the minor: where the bass sits each bar, and its figure in eighths. */
const DOOM: readonly number[] = [0, 0, -4, -2, 0, 0, 1, -5], PACE: readonly number[] = [0, 0, 12, 0, 0, 8, 7, 3];
/** The calling card again, turned minor. */
const DEMAND: readonly number[] = [7, 8, 12, 0, 11, 8, 7, 0];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const vary = (f: number, by = 0.05) => f * rand(1 - by, 1 + by);
const semis = (n: number) => 2 ** (n / 12);
const C4 = 261.63;

interface Tone { type?: OscillatorType; to?: number; attack?: number; bus?: AudioNode; wobble?: number; rate?: number; detune?: number; must?: boolean }
interface Noise { type?: BiquadFilterType; to?: number; q?: number; attack?: number; bus?: AudioNode; must?: boolean }

export class Sound {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  /** All that ducks and falls quiet. */
  private bed!: GainNode;
  private band!: GainNode;
  private deep!: GainNode;
  private fight!: GainNode;
  private talk!: GainNode;
  private white!: AudioBuffer;
  private windGain!: GainNode;
  private windTone!: BiquadFilterNode;
  private seaGain!: GainNode;
  private droneGain!: GainNode;
  private drones: OscillatorNode[] = [];
  private engine!: { a: OscillatorNode; b: OscillatorNode; putt: OscillatorNode; gain: GainNode; tone: BiquadFilterNode; rush: GainNode };
  private loops: AudioScheduledSourceNode[] = [];
  private on = true;
  private paused = false;
  private voices = 0;
  private players = 0;
  private last = new Map<string, number>();
  private stage: StageId = 'shallows';
  private next = 0;
  private eighth = 0;
  private mood = { dark: 0, dread: 0, fight: 0, boss: false, dusk: false };
  /** Nothing in the band plays before this. */
  private hush = 0;
  private heart = 0;
  private bird = 3;
  private creak = 5;
  private wash = 1;
  private threat = 1;
  /** The last arena: whether its sender is up, its phase, whether it's dead, and whether the boat has taken the Lift home. */
  private sender = { up: false, phase: 0, dead: false, home: false };
  /** Seconds of loose paper still in the air. */
  private flutter = 0;
  private words: { osc: OscillatorNode; at: number }[] = [];

  /** The factory lets a test render through an OfflineAudioContext. */
  constructor(private make: () => BaseAudioContext = () => new AudioContext()) {}

  /** Browsers only allow sound after a press, so call this from one. */
  start(): void {
    if (this.ctx) return this.wake();
    const ctx = (this.ctx = this.make());
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -12, knee: 5, ratio: 16, attack: 0.002, release: 0.16 });
    this.master = new GainNode(ctx, { gain: this.on ? LEVEL : 0 });
    // The compressor adds make-up gain, and lets the first 2 ms through: the shaper stops those short of full scale.
    const ceiling = new WaveShaperNode(ctx, { curve: Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * 1.6) * 0.92) });
    this.master.connect(limiter).connect(new GainNode(ctx, { gain: 0.5 })).connect(ceiling).connect(ctx.destination);
    const bus = (gain: number, to: AudioNode) => { const g = new GainNode(ctx, { gain }); g.connect(to); return g; };
    this.sfx = bus(1, this.master);
    this.talk = bus(1, this.master);
    this.bed = bus(1, this.master);
    this.band = bus(0.9, this.bed);
    this.fight = bus(0, this.bed);
    // The night band plays through water: everything above 900 Hz is gone, and it comes back twice.
    this.deep = bus(0.9, this.bed);
    const under = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1100, Q: 0.6 });
    const echo = new DelayNode(ctx, { maxDelayTime: 1.5, delayTime: 0.62 }), back = new GainNode(ctx, { gain: 0.46 });
    this.deep.disconnect();
    this.deep.connect(under).connect(this.bed);
    under.connect(echo).connect(back).connect(echo);
    back.connect(this.bed);

    this.white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.white.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const hiss = (type: BiquadFilterType, frequency: number, q: number): [BiquadFilterNode, GainNode] => {
      const s = new AudioBufferSourceNode(ctx, { buffer: this.white, loop: true, playbackRate: rand(0.9, 1) });
      const f = new BiquadFilterNode(ctx, { type, frequency, Q: q }), g = bus(0, this.bed);
      s.connect(f).connect(g);
      s.start(0, Math.random());
      this.loops.push(s);
      return [f, g];
    };
    [this.windTone, this.windGain] = hiss('bandpass', 500, 0.7);
    [, this.seaGain] = hiss('lowpass', 420, 0.3);
    const [, rush] = hiss('bandpass', 1500, 0.5);

    this.droneGain = bus(0, this.bed);
    for (const f of [65.4, 98, 98.9]) {
      const o = new OscillatorNode(ctx, { type: 'triangle', frequency: f });
      o.connect(this.droneGain);
      o.start();
      this.drones.push(o);
      this.loops.push(o);
    }
    // Engine: two rough oscillators chopped by a slow one. Putt, putt, putt.
    const gain = bus(0, this.bed), chop = new GainNode(ctx, { gain: 0.5 }), depth = new GainNode(ctx, { gain: 0.5 });
    const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420, Q: 2 });
    const a = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 82 }), b = new OscillatorNode(ctx, { type: 'square', frequency: 123 }), putt = new OscillatorNode(ctx, { type: 'triangle', frequency: 7 });
    a.connect(tone); b.connect(tone);
    tone.connect(chop).connect(gain);
    putt.connect(depth).connect(chop.gain);
    for (const o of [a, b, putt]) { o.start(); this.loops.push(o); }
    this.engine = { a, b, putt, gain, tone, rush };
    this.next = ctx.currentTime + 0.4;
  }

  setOn(on: boolean): void {
    this.on = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? LEVEL : 0, this.ctx.currentTime, 0.03);
  }
  /** Menus: the world goes quiet and the band plays on from the next room. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    this.bed.gain.setTargetAtTime(paused ? 0.4 : 1, this.ctx.currentTime, 0.12);
  }
  private wake(): void {
    const ctx = this.ctx as AudioContext;
    if (ctx.state === 'suspended') void ctx.resume();
  }
  close(): void {
    this.hushVoice();
    for (const s of this.loops) s.stop();
    this.loops = [];
    this.drones = [];
    void (this.ctx as AudioContext | null)?.close?.();
    this.ctx = null;
    this.voices = this.players = 0;
    this.last.clear();
    this.sender = { up: false, phase: 0, dead: false, home: false };
    this.flutter = 0;
  }

  // ---------- Voices ----------

  private gap(key: string, seconds: number): boolean {
    const now = this.ctx!.currentTime;
    if (now - (this.last.get(key) ?? -9) < seconds) return false;
    this.last.set(key, now);
    return true;
  }
  private room(o: { bus?: AudioNode; must?: boolean }): boolean {
    return o.bus && o.bus !== this.sfx ? this.players < MAX_BAND : this.voices < MAX_VOICES + (o.must ? 14 : 0);
  }
  private claim(source: AudioScheduledSourceNode, tail: AudioNode[], bus: AudioNode = this.sfx): void {
    const count = bus === this.sfx ? 'voices' : 'players';
    this[count]++;
    source.onended = () => {
      this[count]--;
      source.disconnect();
      for (const n of tail) n.disconnect();
    };
  }
  private envelope(at: number, length: number, volume: number, attack: number): GainNode {
    const gain = new GainNode(this.ctx!, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0006, at + Math.max(length, attack + 0.01));
    return gain;
  }
  private tone(frequency: number, delay: number, length: number, volume: number, o: Tone = {}): void {
    const ctx = this.ctx!;
    if (!this.room(o)) return;
    const at = ctx.currentTime + delay;
    const osc = new OscillatorNode(ctx, { type: o.type ?? 'sine', frequency, detune: o.detune ?? 0 });
    if (o.to) { osc.frequency.setValueAtTime(frequency, at); osc.frequency.exponentialRampToValueAtTime(o.to, at + length); }
    const gain = this.envelope(at, length, volume, o.attack ?? 0.004), tail: AudioNode[] = [gain];
    if (o.wobble) {
      const lfo = new OscillatorNode(ctx, { frequency: o.rate ?? 5 }), depth = new GainNode(ctx, { gain: frequency * o.wobble });
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(at); lfo.stop(at + length);
      tail.push(lfo, depth);
    }
    osc.connect(gain).connect(o.bus ?? this.sfx);
    this.claim(osc, tail, o.bus);
    osc.start(at); osc.stop(at + length + 0.02);
  }
  private noise(delay: number, length: number, volume: number, frequency: number, o: Noise = {}): void {
    const ctx = this.ctx!;
    if (!this.room(o)) return;
    const at = ctx.currentTime + delay;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.white, loop: true });
    const filter = new BiquadFilterNode(ctx, { type: o.type ?? 'lowpass', frequency, Q: o.q ?? 0.8 });
    if (o.to) { filter.frequency.setValueAtTime(frequency, at); filter.frequency.exponentialRampToValueAtTime(o.to, at + length); }
    const gain = this.envelope(at, length, volume, o.attack ?? 0.002);
    source.connect(filter).connect(gain).connect(o.bus ?? this.sfx);
    this.claim(source, [filter, gain], o.bus);
    source.start(at, Math.random() * 1.5); source.stop(at + length + 0.02);
  }
  /** Stretched overtones make metal and glass. */
  private metal(base: number, ratios: readonly number[], length: number, volume: number, delay = 0, o: Tone = {}): void {
    ratios.forEach((r, i) => this.tone(base * r, delay, length / (1 + i * 0.5), volume / (1 + i * 0.7), o));
  }

  // ---------- The band ----------

  private play(who: Player, f: number, delay: number, length: number, v: number, bus: AudioNode, bend = 0): void {
    const o = { bus, detune: bend + rand(-7, 7) };
    if (who === 'uke') {
      this.tone(f, delay, Math.min(0.9, 0.35 + length * 0.4), v, { ...o, type: 'triangle' });
      this.tone(f * 2.004, delay, 0.22, v * 0.4, o);
      this.noise(delay, 0.018, v * 0.5, 2400, { type: 'bandpass', bus });
    } else if (who === 'organ') {
      this.tone(f, delay, length + 0.1, v * 0.62, { ...o, attack: 0.03, wobble: 0.006, rate: 5.6 });
      this.tone(f * 2, delay, length + 0.1, v * 0.26, { ...o, attack: 0.03 });
    } else if (who === 'box') {
      this.tone(f * 2, delay, 1.3, v * 0.75, o);
      this.tone(f * 6.02, delay, 0.3, v * 0.18, o);
    } else if (who === 'reed') {
      this.tone(f, delay, length + 0.12, v * 0.3, { ...o, type: 'square', attack: 0.04, wobble: 0.005, rate: 4.6 });
      this.tone(f, delay, length + 0.12, v * 0.45, { ...o, type: 'triangle', attack: 0.03, detune: o.detune + 9 });
    } else {
      this.tone(f, delay, length + 1.1, v * 0.7, { ...o, attack: 0.12, wobble: 0.003, rate: 3.1 });
      this.tone(f * 2.76, delay, 0.6, v * 0.12, { ...o, attack: 0.03 });
    }
  }

  /** One eighth note, written just before it's due. */
  private step(delay: number, beat: number): void {
    const place = PLACE[this.stage], { dark, dread, fight, boss, dusk } = this.mood;
    const bar = Math.floor(this.eighth / 8) % 8, e = this.eighth % 8, turn = Math.floor(this.eighth / 64);
    const [root, shape] = CHORDS[bar]!;
    const fit = (n: number) => (place.minor && (((n % 12) + 12) % 12 === 4 || ((n % 12) + 12) % 12 === 9) ? n - 1 : n);
    const hz = (n: number) => C4 * semis(place.key + fit(n));
    const swing = e % 2 ? beat * 0.14 : 0, at = delay + swing + rand(0, 0.012);
    // Dread pulls the band apart, a few hundredths of a semitone at a time.
    const sour = () => rand(-1, 1) * (5 + dread * 0.42);
    // Players go home one at a time: whistle and shaker first, then strums, then the bass.
    const day = 1 - dark, quiet = fight > 0.3 ? 0.35 : 1;

    if (day > 0.12) {
      const v = (0.35 + 0.65 * day) * quiet;
      const strums = [...STRUMS, ...(day > 0.75 && bar % 2 ? STRUMS_B : [])];
      if (day > 0.3 && strums.includes(e)) {
        const second = turn % 4 === 3 && this.stage === 'shallows';
        shape.forEach((n, i) => this.play(second ? 'organ' : place.lead === 'uke' ? 'uke' : place.second, hz(root + n - (root > 5 ? 12 : 0)), at + i * 0.014, beat * 0.8, 0.036 * v * (e ? 0.8 : 1), this.band, sour()));
      }
      if (e === 0 || e === 3 || (e === 4 && day > 0.6)) this.tone(hz(root + (e === 4 ? 7 : 0) - (root > 5 ? 24 : 12)), at, beat * (e === 3 ? 0.8 : 2.2), 0.13 * v, { type: 'triangle', bus: this.band, attack: 0.012, detune: sour() * 0.5 });
      if (day > 0.85 && !dusk) this.noise(at, 0.04, (e % 2 ? 0.022 : 0.012) * v, 6500, { type: 'highpass', bus: this.band });
      if (day > 0.7 && !dusk && (e === 2 || e === 6)) this.noise(at, 0.03, 0.04 * v, 1900, { type: 'bandpass', q: 4, bus: this.band });
    }
    // The tune rests every third time round, so it stays welcome.
    if (turn % 3 !== 2 && day > 0.2) for (const [b, s, n, len] of TUNE) if (b === bar && s === e) {
      const who = turn % 2 ? place.second : place.lead;
      this.play(who, hz(n), at + rand(0, 0.02), len * beat * 0.9, 0.105 * quiet * Math.min(1, day * 1.4), this.band, sour());
    }
    if (dark > 0.55 && fight < 0.5) {
      // Under water: the same tune, half remembered, an octave down and flat.
      const flat = -28 - dread * 0.5;
      for (const [b, s, n, len] of TUNE) if (b === bar && s === e && (n >= 9 || s === 0) && (turn + bar) % 2 === 0 && Math.random() < 0.8)
        this.play(place.second === 'uke' ? 'box' : place.lead === 'glass' ? 'glass' : 'box', hz(n - 12), at, len * beat * 2, 0.15 * dark, this.deep, flat + sour());
      if (e === 0 && bar % 2 === 0) this.tone(hz(root - 24 - (root > 5 ? 12 : 0)), at, beat * 14, 0.13 * dark, { type: 'triangle', attack: 1.2, bus: this.deep, detune: flat });
    }
    if (fight > 0.05) this.battle(e, bar, at, beat, hz, root, shape, boss);
    this.eighth++;
  }

  /** One eighth note in the last arena, instead of `step`. */
  private arena(delay: number, beat: number): void {
    const e = this.eighth % 8, bar = Math.floor(this.eighth / 8) % 8, at = delay;
    const { up, dead, phase, home } = this.sender;
    if (dead) this.morning(e, bar, at, beat, home);
    else if (up) this.reckoning(e, bar, at, beat, phase);
    // Before it comes up there is only a clock, somewhere.
    else if (e % 2 === 0) this.tick(at, e % 4 ? 0.75 : 1, this.band);
    this.eighth++;
  }
  private tick(at: number, pitch: number, bus: AudioNode, v = 1): void {
    this.noise(at, 0.025, 0.2 * v, 3000 * pitch, { type: 'bandpass', q: 7, bus });
    this.tone(1250 * pitch, at, 0.05, 0.07 * v, { type: 'triangle', bus });
  }
  /**
   * The sender's theme. Phase 0: bass, kettle drum, organ and the demand. 1 adds a snare and a reed running above.
   * 2 doubles the drum, puts glass an octave over the top, horns, and the clock back at double time. Each phase sits a tone higher.
   */
  private reckoning(e: number, bar: number, at: number, beat: number, phase: number): void {
    const bus = this.fight, root = PLACE.return.key - 12 + phase * 2 + DOOM[bar]!;
    const hz = (n: number) => C4 * semis(root + n);
    this.tone(hz(PACE[e]!), at, beat * 0.9, 0.14, { type: 'sawtooth', to: hz(PACE[e]!) * 0.99, attack: 0.006, bus });
    if (e % 2 === 0) this.tone(hz(0) / 2, at, beat * 1.7, 0.17, { type: 'triangle', bus });
    if (e === 0 || e === 3 || e === 4 || (phase === 2 && e % 2 === 0)) { this.tone(170, at, 0.24, e ? 0.3 : 0.46, { to: 48, bus, must: true }); this.noise(at, 0.06, 0.18, 700, { bus }); }
    if (e === 0 || e === 5) for (const n of phase < 2 ? [12, 15, 19] : [15, 19]) this.play('organ', hz(n), at, beat * (e ? 1.5 : 3.5), 0.062, bus);
    if (bar % 4 >= 2 && DEMAND[e]) {
      const f = C4 * semis(PLACE.return.key + phase * 2 + DEMAND[e]!);
      this.play('organ', f, at, beat * 0.9, 0.13, bus);
      if (phase === 2) this.play('glass', f * 2, at, beat * 0.1, 0.085, bus);
    }
    if (phase < 1) return;
    if (e === 2 || e === 6) this.noise(at, 0.12, 0.22, 1700, { type: 'bandpass', q: 0.7, bus });
    this.play('reed', hz([24, 27, 31, 27, 32, 31, 27, 26][e]!), at, beat * 0.4, 0.07, bus);
    if (phase < 2) return;
    this.tick(at + beat / 2, e % 2 ? 0.75 : 1.2, bus, 0.55);
    if (e === 0) for (const n of [12, 19]) this.tone(hz(n), at, beat * 7, 0.07, { type: 'sawtooth', attack: beat * 3, bus });
  }
  /** Dawn: the first place's tune, major and unhurried. `home` once the Lift is taken: everyone joins in. */
  private morning(e: number, bar: number, at: number, beat: number, home: boolean): void {
    const bus = this.band, [root, shape] = CHORDS[bar]!, hz = (n: number) => C4 * semis(n), v = home ? 1 : 0.6;
    for (const [b, s, n, len] of TUNE) if (b === bar && s === e) {
      this.play(home ? 'organ' : 'box', hz(n), at, len * beat, 0.11 * v, bus);
      if (home) this.play('box', hz(n + 12), at, len * beat, 0.08, bus);
      else this.play('uke', hz(n), at, len * beat, 0.04, bus);
    }
    if (e === 0) {
      this.tone(hz(root - (root > 5 ? 24 : 12)), at, beat * 7, 0.11 * v, { type: 'triangle', attack: beat, bus });
      shape.slice(0, home ? 4 : 3).forEach((n, i) => this.play('glass', hz(root + n - (root > 5 ? 12 : 0)), at + i * (home ? 0.09 : 0.2), beat * 5, 0.042 * v, bus));
    }
    if (home && STRUMS.includes(e)) for (const n of shape) this.play('uke', hz(root + n - (root > 5 ? 12 : 0)), at + n * 0.002, beat * 0.8, 0.028, bus);
  }

  /** The driving layer: a low pulse, a kettle drum, and then a stab at the top end as it gets worse. */
  private battle(e: number, bar: number, at: number, beat: number, hz: (n: number) => number, root: number, shape: readonly number[], boss: boolean): void {
    const bus = this.fight, push = Math.min(1, this.mood.fight), wild = Math.min(1, (this.threat - 1) / 5);
    // It walks down a dark ladder instead of following the sunny chords.
    const low = [0, 0, -4, -2, 0, 0, -5, -1][bar]!;
    const f = C4 * semis(PLACE[this.stage].key + low - 12);
    this.tone(f * (e % 4 === 3 ? 1.5 : 1), at, beat * 0.85, 0.15, { type: 'sawtooth', bus, to: f * 0.99, attack: 0.006 });
    this.tone(f / 2, at, beat * 0.9, 0.16, { type: 'triangle', bus });
    if (e % 4 === 0 || (boss && e === 6)) { this.tone(190, at, 0.17, 0.4, { to: 62, bus, must: true }); this.noise(at, 0.05, 0.2, 900, { bus }); }
    if (e === 2 || e === 6) { this.noise(at, 0.11, 0.18 * push, 1700, { type: 'bandpass', q: 0.7, bus }); this.tone(240, at, 0.06, 0.12, { type: 'triangle', to: 180, bus }); }
    if (push > 0.5) this.noise(at, 0.035, 0.05, 7000, { type: 'highpass', bus });
    if (boss || wild > 0.3) {
      if (e === 0 || e === 3) for (const n of [0, 3, 7]) this.play('reed', f * 4 * semis(n), at, beat, 0.075, bus);
      // The calling card again, in the wrong mood.
      const card = [7, 8, 12, 0, 11, 11, 8, 0][e]!;
      if (bar % 4 >= 2 && card) this.play(PLACE[this.stage].lead, C4 * semis(PLACE[this.stage].key + card), at, beat * 0.8, 0.11, bus, rand(-12, 12));
    } else if (e === 0 && bar % 2 === 0) for (const n of shape) this.play('reed', hz(root + n - 12), at, beat * 2, 0.03, bus);
    if (wild > 0.6 && e % 2) this.tone(f * 8, at, 0.05, 0.045 * wild, { type: 'square', bus });
  }

  // ---------- Every frame ----------

  update(view: GameView, dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime, { boat } = view, place = PLACE[view.stage.id];
    if (view.stage.id !== this.stage) { this.stage = view.stage.id; this.eighth = 0; this.next = now + 1; }
    const ease = (p: AudioParam, v: number, t = 0.12) => p.setTargetAtTime(v, now, t);
    const still = this.paused || view.mode === 'over' || view.mode === 'choice';

    // How bad it is: near enemies, and any boss at all.
    let danger = 0, boss = false;
    for (const e of view.enemies) {
      if (e.state === 'dying' || e.phantom && view.dread < 50) continue;
      if (e.boss) { boss = true; danger = 1; } else if (e.state !== 'arrive') danger += Math.max(0, 1 - Math.hypot(e.x - boat.x, e.z - boat.z) / 38) * 0.45;
    }
    if (still || boat.docked) danger = 0;
    const m = this.mood;
    m.fight += (Math.min(1, danger) - m.fight) * (1 - Math.exp(-dt / (danger > m.fight ? 0.6 : 2.6)));
    m.dark = view.dark; m.dread = view.dread; m.boss = boss; m.dusk = view.phase === 'dusk';
    this.threat = view.threat;
    const arena = view.stage.id === 'return', it = arena ? view.enemies.find((e) => e.kind === 'sender' && e.state !== 'dying') : undefined;
    this.sender.up = !!it;
    this.sender.phase = it?.phase ?? 0;
    const silent = now < this.hush;
    ease(this.fight.gain, silent ? 0 : m.fight * 1.25, 0.2);
    ease(this.band.gain, silent ? 0 : 1.1 * (1 - m.fight * 0.55), 0.25);
    ease(this.deep.gain, silent ? 0 : 0.95 * (1 - m.fight), 0.25);

    // Fewer than one bar ahead, so the mood is never late. Skip what was missed in a hidden tab.
    let beat = 30 / (place.bpm * (1 + 0.12 * m.fight) * (1 - 0.2 * view.dark * (1 - m.fight)));
    // In the arena: a second a tick, the theme quicker each phase, and a slow morning.
    if (arena) beat = this.sender.dead ? 30 / 80 : it ? 30 / (place.bpm + 14 * this.sender.phase) : 0.5;
    if (this.next < now - 0.25) this.next = now + 0.05;
    while (this.next < now + 0.14) {
      if (this.next >= this.hush && (view.mode !== 'over' || this.sender.home)) {
        if (arena) this.arena(Math.max(0, this.next - now), beat);
        else this.step(Math.max(0, this.next - now), beat);
      }
      this.next += beat;
    }

    // The arena holds its breath until something is in it.
    const calm = silent ? 0.15 : arena && !it && !this.sender.dead ? 0.35 : 1, speed = still || boat.docked ? 0 : Math.min(1.6, Math.hypot(boat.vx, boat.vz) / 9.5);
    ease(this.windGain.gain, (place.wind + 0.05 * view.dark + 0.0006 * view.dread) * calm * (0.8 + 0.4 * Math.sin(now * 0.31)), 0.5);
    ease(this.windTone.frequency, place.hiss * (1 + 0.3 * Math.sin(now * 0.23)) * (1 - 0.3 * view.dark), 0.5);
    ease(this.seaGain.gain, (0.1 + 0.05 * Math.sin(now * 0.7)) * calm, 0.4);
    ease(this.droneGain.gain, (0.02 * view.dark + 0.0004 * view.dread) * calm, 0.6);
    this.drones.forEach((o, i) => ease(o.frequency, [65.4, 98, 98.9][i]! * semis(place.key + (i === 2 ? view.dread * 0.012 : 0)), 0.8));

    const g = this.engine, boost = boat.boosting ? 1.35 : 1, weak = boat.overheated ? 0.7 : 1;
    ease(g.gain.gain, still ? 0 : boat.docked ? 0.008 : (0.02 + 0.034 * speed) * boost * calm, 0.09);
    ease(g.a.frequency, (62 + 46 * speed) * boost * weak, 0.12);
    ease(g.b.frequency, (93 + 71 * speed) * boost * weak, 0.12);
    ease(g.putt.frequency, (5 + 13 * speed) * boost * weak * (boat.overheated ? rand(0.6, 1.2) : 1), 0.1);
    ease(g.tone.frequency, 260 + 420 * speed * boost, 0.1);
    ease(g.rush.gain, still ? 0 : 0.05 * speed * speed * boost, 0.15);
    // All that paper on the wind.
    if (this.flutter > 0 && !this.paused) {
      this.flutter -= dt;
      if (this.flutter < 8.5 && Math.random() < dt * 11) this.noise(0, rand(0.03, 0.09), rand(0.03, 0.09) * Math.min(1, this.flutter / 3), rand(1800, 5200), { type: 'bandpass', q: 1.6, attack: 0.015, bus: this.bed });
    }
    if (still) return;

    // Small things now and then.
    this.wash -= dt;
    if (this.wash < 0) { this.wash = rand(1.5, 4); this.noise(0, rand(0.9, 1.6), rand(0.05, 0.1) * calm, rand(500, 900), { to: 240, attack: 0.4, bus: this.bed }); }
    this.creak -= dt * (0.5 + speed + Math.abs(boat.turn));
    if (this.creak < 0) { this.creak = rand(5, 11); const f = vary(230, 0.2); for (let i = 0; i < 3; i++) this.tone(f * (1 + i * 0.07), i * 0.07, 0.09, 0.03, { type: 'sawtooth', to: f * 0.8, attack: 0.02, bus: this.bed }); }
    this.bird -= dt;
    if (this.bird < 0) {
      this.bird = rand(5, 13);
      // Gulls by day. By night, something that has heard gulls. Nothing at all once the dread sets in.
      if (view.dread < 35 && view.stage.id !== 'quiet' && !arena && !silent) for (let i = 0, n = 1 + Math.floor(rand(1, 4)); i < n; i++) {
        const night = view.dark > 0.6, f = vary(night ? 330 : 980, 0.08);
        this.tone(f, i * 0.24, 0.2, night ? 0.025 : 0.035, { type: 'triangle', to: f * 0.68, attack: 0.05, wobble: 0.02, rate: 19, bus: night ? this.deep : this.bed });
      }
    }
    if (view.dread > 45 && !boat.docked) {
      this.heart -= dt;
      if (this.heart < 0) {
        const k = (view.dread - 45) / 55;
        this.heart = 1.15 - 0.5 * k;
        this.tone(92, 0, 0.2, 0.26 + 0.24 * k, { to: 48, attack: 0.012, bus: this.bed });
        this.tone(180, 0, 0.09, 0.1 + 0.1 * k, { type: 'triangle', to: 90, attack: 0.01, bus: this.bed });
        this.tone(78, 0.19, 0.18, 0.18 + 0.2 * k, { to: 42, attack: 0.012, bus: this.bed });
      }
    }
  }

  // ---------- What happened ----------

  handle(events: readonly GameEvent[], view: GameView): void {
    if (!this.ctx) return;
    for (const e of events) this.one(e, view);
  }
  /** Loudness from how far away it is. */
  private far(view: GameView, x: number, z: number): number {
    return Math.max(0.12, 1 - Math.hypot(x - view.boat.x, z - view.boat.z) / 55);
  }
  /** Pulls everything else down for a moment under something big. */
  private duck(to: number, seconds: number): void {
    const g = this.bed.gain, now = this.ctx!.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(to, now, 0.02);
    g.setTargetAtTime(this.paused ? 0.4 : 1, now + seconds, 0.35);
  }

  private one(e: GameEvent, view: GameView): void {
    const { boat } = view;
    switch (e.type) {
      case 'stage': {
        this.sender = { up: false, phase: 0, dead: false, home: false };
        this.flutter = 0;
        // The last place has no hello: just the clock.
        if (e.stage === 'return') break;
        const k = PLACE[e.stage].key;
        [0, 7, 9, 12, 16].forEach((n, i) => this.play(PLACE[e.stage].lead, C4 * semis(k + n), i * 0.13, 0.5, 0.17, this.sfx));
        break;
      }
      case 'phase':
        if (e.phase === 'dusk') this.bell();
        else if (e.phase === 'night') { this.tone(98, 0, 3.4, 0.2, { type: 'triangle', to: 65, attack: 0.7, must: true }); this.noise(0, 2.6, 0.1, 700, { to: 160, attack: 0.9 }); }
        else if (e.phase === 'dawn' && view.stage.id !== 'return') [0, 4, 7, 12, 14].forEach((n, i) => this.play('box', C4 * semis(PLACE[this.stage].key + n), i * 0.17, 0.6, 0.13, this.sfx));
        break;
      case 'threat': [0, 1, 0].forEach((n, i) => this.tone(147 * semis(n), i * 0.22, 0.34, 0.2, { type: 'sawtooth', attack: 0.02, must: true })); this.tone(73, 0, 1, 0.28, { must: true }); break;
      case 'dread':
        if (e.up && e.band) { [0, 1, 6.5].forEach((n, i) => this.tone(233 * semis(n - e.band * 2), i * 0.06, 1.9, 0.085, { attack: 0.5, wobble: 0.01, rate: 3.3, must: true })); this.noise(0, 1.6, 0.13, 300, { type: 'bandpass', to: 900, q: 3, attack: 1.1 }); }
        else if (!e.up) [7, 12].forEach((n, i) => this.play('box', C4 * semis(n), i * 0.12, 0.5, 0.08, this.sfx));
        break;
      case 'shot': this.shoot(e.kind, this.far(view, e.x, e.z)); break;
      case 'hurt': {
        const v = this.far(view, e.x, e.z);
        if (e.crit && this.gap('crit', 0.05)) { this.metal(vary(880), [1, 1.5, 2.4], 0.16, 0.11 * v); this.thump(0.6, v); }
        else if (this.gap('hurt', 0.045)) { this.tone(vary(300, 0.08), 0, 0.07, 0.22 * v, { type: 'triangle', to: 150 }); this.noise(0, 0.045, 0.2 * v, vary(1500), { type: 'bandpass' }); }
        break;
      }
      case 'killed':
        if (e.kind === 'sender') this.end();
        else this.die(e.kind, e.r, e.boss, this.far(view, e.x, e.z)); break;
      case 'phantom': if (this.gap('phantom', 0.1)) { this.noise(0, 0.5, 0.13, 2600, { type: 'bandpass', to: 6000, attack: 0.02 }); [12, 11, 6].forEach((n, i) => this.tone(C4 * semis(n), i * 0.07, 0.35, 0.07, { to: C4 * semis(n + 2) })); } break;
      case 'telegraph':
        if (!this.gap('tell' + e.kind, 0.18)) break;
        if (e.kind === 'sender') this.demand(e.move, e.dur);
        else this.tell(e.kind, e.dur, this.far(view, e.x, e.z));
        break;
      case 'boss-phase': this.rip(); break;
      case 'strike':
        if (stamped(e, view)) { if (this.gap('stamp', 0.2)) this.stampDown(this.far(view, e.x, e.z)); }
        // The gulp that ends a recall.
        else if (e.kind === 'sender' && e.r > 20) { this.tone(320, 0, 0.5, 0.4, { to: 45, must: true }); this.noise(0, 0.45, 0.3, 2400, { to: 150, attack: 0.05, must: true }); }
        else if (this.gap('strike', 0.05)) { const v = this.far(view, e.x, e.z); this.thump(e.big ? 1.1 : 0.7, v); this.water(e.big ? 1 : 0.6, v); } break;
      case 'boat-hit': {
        const p = Math.min(1, 0.45 + (e.amount / Math.max(1, boat.maxHull)) * 2.5);
        this.thump(p + 0.25, 1.1);
        this.tone(vary(330), 0, 0.09, 0.2, { type: 'square', to: 120, must: true });
        this.noise(0.01, 0.12, 0.3, vary(1100), { type: 'bandpass', q: 2.5, must: true });
        this.duck(0.45, 0.12 + p * 0.15);
        break;
      }
      case 'blocked': this.metal(vary(520), [1, 1.51, 2.7], 0.28, 0.16); this.tone(vary(240), 0, 0.09, 0.2, { type: 'triangle' }); break;
      case 'bump': { const p = Math.min(1, e.force * 0.12); if (this.gap('bump', 0.12)) { this.thump(0.3 + p, 0.8); this.noise(0, 0.14, 0.24 * p + 0.06, 700, { type: 'bandpass', q: 1.5 }); } break; }
      case 'breach': this.crack(1); this.noise(0.08, 1.1, 0.24, 1500, { type: 'bandpass', to: 500, attack: 0.05, must: true }); this.thump(1.2, 1); if (e.lost) this.tone(520, 0.3, 0.3, 0.1, { to: 190 }); this.duck(0.3, 0.45); break;
      case 'board': this.crack(0.5); for (let i = 0; i < 5; i++) this.noise(0.05 + i * 0.06, 0.03, 0.4, vary(1300, 0.2), { type: 'bandpass', q: 4 }); break;
      case 'shake-off': this.water(0.8, 1); this.tone(300, 0, 0.18, 0.15, { type: 'triangle', to: 620 }); break;
      case 'boost':
        if (e.on) { this.tone(110, 0, 0.42, 0.24, { type: 'sawtooth', to: 300, attack: 0.02 }); this.noise(0, 0.5, 0.26, 500, { type: 'bandpass', to: 2100, attack: 0.03 }); this.thump(0.5, 0.8); }
        else if (this.gap('unboost', 0.2)) this.noise(0, 0.3, 0.09, 1400, { type: 'bandpass', to: 380 });
        break;
      case 'overheat': this.noise(0, 1.3, 0.24, 3400, { type: 'highpass', attack: 0.02, must: true }); this.tone(410, 0, 0.55, 0.13, { type: 'square', to: 95 }); for (let i = 0; i < 3; i++) this.tone(vary(170), 0.15 + i * 0.13, 0.07, 0.2, { type: 'triangle', to: 90 }); break;
      case 'ability':
        if (e.id === 'flare') { this.noise(0, 0.85, 0.24, 700, { type: 'bandpass', to: 4200, attack: 0.03, must: true }); this.thump(0.9, 1); [12, 16, 19, 24].forEach((n, i) => this.play('glass', C4 * semis(n), 0.25 + i * 0.07, 0.9, 0.1, this.sfx)); }
        else if (e.id === 'ram') { this.horn(185, 0.75, 0.22); this.noise(0, 0.9, 0.3, 380, { type: 'bandpass', to: 1500, attack: 0.05, must: true }); this.thump(1, 1); }
        else { this.water(0.9, 1); [0, 7].forEach((n, i) => this.metal(C4 * 2 * semis(n), [1, 2.4], 0.4, 0.13, 0.12 + i * 0.12)); }
        break;
      case 'proc': this.proc(e.item, this.far(view, e.x, e.z)); break;
      case 'cast': this.noise(0, 0.28, 0.17, 900, { type: 'bandpass', to: 2600, q: 1.5, attack: 0.09 }); this.water(0.3, 0.8, 0.32); this.tone(620, 0.34, 0.12, 0.12, { to: 330 }); break;
      case 'reel': this.reel(e.good, e.gold, e.streak); break;
      case 'caught': {
        this.water(1, 1);
        const big = Math.min(1, e.value / 80), k = PLACE[this.stage].key;
        (e.aberrant ? [0, 6, 7, 13, 18] : [0, 4, 7, 12, 16].slice(0, 4 + Math.round(big))).forEach((n, i) => this.play(e.aberrant ? 'glass' : 'uke', C4 * semis(k + n + (e.aberrant ? -5 : 0)), 0.1 + i * 0.085, 0.5, 0.2, this.sfx, e.aberrant ? -25 : 0));
        if (e.aberrant) this.tone(110, 0.1, 1.7, 0.18, { type: 'triangle', to: 78, attack: 0.3, wobble: 0.03, rate: 4 });
        else this.noise(0.1, 0.5, 0.05, 5200, { type: 'highpass', attack: 0.1 });
        break;
      }
      case 'stowed': this.ui('place'); break;
      case 'discard': this.water(0.6, 0.9); break;
      case 'pickup':
        if (e.kind === 'scrip') { if (this.gap('scrip', 0.05)) this.coin(0); } else { this.water(0.45, 0.8); this.tone(vary(330), 0, 0.12, 0.17, { type: 'triangle', to: 500 }); }
        break;
      case 'item': {
        this.crack(0.55);
        [0, 7, 12, 16, 19, 24].forEach((n, i) => this.play(i % 2 ? 'box' : 'organ', C4 * semis(PLACE[this.stage].key + n), 0.12 + i * 0.075, 0.45, 0.17, this.sfx));
        this.duck(0.5, 0.8);
        break;
      }
      case 'poi':
        if (e.kind === 'shrine') { [0, 1, 7].forEach((n, i) => this.tone(196 * semis(n), i * 0.1, 2, 0.12, { attack: 0.25, wobble: 0.008, rate: 2.6 })); this.metal(147, [1, 2.01, 2.76, 5.4], 2.2, 0.15); }
        else if (e.kind === 'pod' || e.kind === 'bigpod' || e.kind === 'wreck') { this.noise(0, 0.35, 0.18, 2600, { type: 'bandpass', to: 700 }); this.metal(vary(330), [1, 2.3, 3.8], 0.4, 0.14); }
        break;
      case 'denied': this.ui('deny'); break;
      case 'dock': this.metal(784, [1, 2.76], 0.9, 0.13); this.metal(988, [1, 2.76], 0.9, 0.11, 0.14); this.thump(0.35, 0.8); break;
      case 'undock': this.horn(247, 0.4, 0.13); this.noise(0, 0.3, 0.1, 700, { type: 'bandpass' }); break;
      case 'sold': for (let i = 0, n = Math.min(9, 2 + e.count); i < n; i++) this.coin(i, i * 0.07); this.metal(1568, [1, 2.76], 0.9, 0.12, Math.min(9, 2 + e.count) * 0.07); break;
      case 'repaired': for (let i = 0; i < 4; i++) { const at = i * 0.13 + (i > 1 ? 0.06 : 0); this.tone(vary(290), at, 0.07, 0.26, { type: 'triangle', to: 170 }); this.noise(at, 0.03, 0.22, vary(2100), { type: 'bandpass', q: 3 }); } break;
      case 'bought': this.ui('buy'); [0, 4, 7, 12].forEach((n, i) => this.play('organ', C4 * semis(n), 0.18 + i * 0.09, 0.4, 0.15, this.sfx)); break;
      case 'boss': this.herald(e.kind); break;
      case 'ring':
        if (e.phase === 'charging') { this.metal(98, [1, 2.0, 2.76, 4.1], 3, 0.24, 0, { must: true }); [0, 5, 7].forEach((n, i) => this.tone(131 * semis(n), i * 0.35, 2.4, 0.11, { type: 'sawtooth', attack: 0.5, must: true })); }
        else if (e.phase === 'open' && view.stage.id === 'return') { this.noise(0, 4.5, 0.2, 900, { to: 3200, type: 'bandpass', q: 0.5, attack: 0.8, must: true }); this.noise(0, 3.5, 0.2, 320, { to: 120, attack: 0.3, must: true }); [0, 7, 16].forEach((n, i) => this.play('glass', C4 * semis(n), 0.6 + i * 0.5, 2.5, 0.09, this.sfx)); }
        else if (e.phase === 'open') { [0, 4, 7, 11, 14, 19].forEach((n, i) => this.play('organ', C4 * semis(PLACE[this.stage].key + n), i * 0.11, 1.8, 0.16, this.sfx)); this.noise(0, 1.8, 0.14, 500, { type: 'bandpass', to: 5000, attack: 0.9 }); this.thump(1.1, 1); }
        break;
      case 'revive': this.duck(0.05, 1.3); [0, 7, 12, 16, 24].forEach((n, i) => this.play('glass', C4 * semis(n), 0.15 + i * 0.16, 1.4, 0.17, this.sfx)); this.thump(1.2, 1); break;
      case 'over':
        if (e.outcome === 'won' && view.stage.id === 'return') {
          // No fanfare over the tune: it opens out under a rising chord.
          this.sender.home = true;
          this.eighth = 0;
          [-12, 0, 7, 12, 16, 19].forEach((n, i) => this.play('organ', C4 * semis(n), i * 0.22, 4, 0.11, this.sfx));
          [24, 28, 31, 36].forEach((n, i) => this.play('glass', C4 * semis(n), 1.4 + i * 0.17, 2, 0.08, this.sfx));
          break;
        }
        this.hush = this.ctx!.currentTime + 3.5;
        if (e.outcome === 'won') { this.horn(262, 1.1, 0.16); [0, 4, 7, 12, 11, 7, 12, 16].forEach((n, i) => this.play(i % 2 ? 'uke' : 'organ', C4 * semis(n), 0.5 + i * 0.18, 0.6, 0.19, this.sfx)); }
        else { this.water(1.4, 1); this.crack(1); this.noise(0.2, 2.8, 0.24, 900, { to: 120, attack: 0.2, must: true }); [12, 9, 7, 0].forEach((n, i) => this.play('box', C4 * semis(n - 12), 0.9 + i * 0.42, 0.9, 0.17, this.sfx, -20 - i * 14)); }
        break;
    }
  }

  // ---------- Recipes ----------

  private thump(weight: number, v: number): void {
    this.tone(vary(230 - weight * 50), 0, 0.09 + weight * 0.17, (0.26 + weight * 0.26) * v, { type: 'triangle', to: 78 - weight * 20, must: weight > 0.8 });
    this.noise(0, 0.05 + weight * 0.09, (0.16 + weight * 0.22) * v, vary(560), { must: weight > 0.8 });
  }
  private water(size: number, v: number, delay = 0): void {
    this.noise(delay, 0.16 + size * 0.42, (0.13 + 0.15 * size) * v, vary(1500 - size * 500), { to: 260, attack: 0.008 + size * 0.02 });
    for (let i = 0; i < 2 + size * 2; i++) this.tone(vary(520, 0.3), delay + 0.05 + i * rand(0.04, 0.08), 0.06, 0.06 * v, { to: vary(950, 0.2) });
  }
  private crack(v: number): void {
    for (let i = 0; i < 4; i++) this.noise(i * rand(0.015, 0.035), 0.05, 0.34 * v, vary(1000 + i * 260, 0.2), { type: 'bandpass', q: 2.2 });
    this.tone(vary(270), 0, 0.12, 0.26 * v, { type: 'triangle', to: 120 });
  }
  /** Each coin in a row a step higher. */
  private coin(n: number, delay = 0): void {
    const f = 880 * semis(SCALE[n % 5]! + 12 * Math.floor(n / 5));
    this.tone(vary(f, 0.01), delay, 0.05, 0.12, { type: 'triangle' });
    this.tone(vary(f * 1.335, 0.01), delay + 0.045, 0.2, 0.12, { type: 'triangle' });
    this.noise(delay, 0.03, 0.05, 4200, { type: 'bandpass' });
  }
  private horn(f: number, length: number, v: number): void {
    for (const [r, d] of [[1, -6], [1.5, 5], [2, 0]] as const) this.tone(f * r, 0, length, v / r, { type: 'sawtooth', attack: 0.05, detune: d, to: f * r * 0.985, must: true });
  }
  /** The dusk bell: three slow strokes, and the band listens. */
  private bell(): void {
    for (let i = 0; i < 3; i++) this.metal(196, [0.5, 1, 1.19, 1.5, 2, 2.74, 4.07], 3.2, 0.17, i * 1.25, { must: true });
    this.hush = this.ctx!.currentTime + 3.2;
  }
  private reel(good: boolean, gold: boolean, streak: number): void {
    if (!good) { this.tone(vary(185), 0, 0.14, 0.2, { type: 'triangle', to: 105 }); this.noise(0, 0.1, 0.12, 1200, { type: 'bandpass', to: 400 }); return; }
    // Up a five-note scale with the streak, resting at the top.
    const n = Math.min(14, Math.max(0, streak - 1)), f = C4 * semis(PLACE[this.stage].key + SCALE[n % 5]! + 12 * Math.floor(n / 5));
    for (let i = 0; i < 4; i++) this.noise(i * 0.026, 0.014, 0.17, vary(2700), { type: 'bandpass', q: 3 });
    this.tone(f, 0, 0.2, 0.2, { type: 'triangle' });
    this.tone(f * 2, 0, 0.09, 0.08);
    if (gold) this.metal(f * 2, [1, 1.5, 2], 0.7, 0.13, 0.05);
  }
  private shoot(kind: ShotKind, v: number): void {
    if (!this.gap(kind, 0.06)) return;
    if (kind === 'harpoon' || kind === 'crit') {
      this.tone(vary(kind === 'crit' ? 250 : 310), 0, 0.1, 0.24, { type: 'triangle', to: 110 });
      this.noise(0, 0.06, 0.24, vary(1300), { to: 350 });
      this.noise(0.02, 0.1, 0.07, vary(3000), { type: 'bandpass', to: 1500 });
    } else if (kind === 'buoyshot') { this.tone(vary(470), 0, 0.07, 0.14 * v, { type: 'triangle', to: 210 }); this.noise(0, 0.03, 0.12 * v, 1700); }
    else if (kind === 'flare') { this.noise(0, 0.4, 0.17, 900, { type: 'bandpass', to: 3600, attack: 0.03 }); this.tone(vary(400), 0, 0.3, 0.09, { to: 900 }); }
    else if (kind === 'spark' || kind === 'beam') this.zap(v);
    else if (kind === 'bolt') { this.tone(vary(620), 0, 0.17, 0.13 * v, { type: 'square', to: 190 }); this.tone(vary(310), 0, 0.14, 0.15 * v, { type: 'triangle', to: 150 }); }
    else if (kind === 'orb') { this.tone(vary(210), 0, 0.3, 0.17 * v, { to: 340, wobble: 0.04, rate: 14 }); this.tone(vary(520), 0, 0.16, 0.07 * v, { to: 700 }); }
    // A curtain of post: one dry flick.
    else if (kind === 'letter') { this.noise(0, 0.16, 0.2 * v, vary(3400), { type: 'bandpass', q: 1.2, to: 900, attack: 0.02 }); this.tone(vary(360), 0, 0.08, 0.09 * v, { type: 'triangle', to: 200 }); }
    else if (kind === 'tar') { this.tone(vary(130), 0, 0.2, 0.24 * v, { to: 310 }); this.noise(0, 0.16, 0.18 * v, 600, { to: 200 }); }
    else if (kind === 'note') { this.metal(vary(740), [1, 1.06, 2.4], 0.3, 0.1 * v); this.noise(0, 0.12, 0.08 * v, 3400, { type: 'bandpass' }); }
    else { this.thump(0.8, v); this.noise(0, 0.3, 0.15 * v, 420, { type: 'bandpass', to: 900, attack: 0.05 }); }
  }
  private zap(v: number): void {
    this.tone(vary(1150), 0, 0.11, 0.08 * v, { type: 'square', to: 210 });
    this.noise(0, 0.12, 0.15 * v, 3800, { type: 'highpass' });
    this.tone(vary(270), 0, 0.09, 0.13 * v, { type: 'triangle', to: 160 });
  }
  /** Wind-ups: every kind says something of its own, rising toward the blow. */
  private tell(kind: EnemyKind, dur: number, v: number): void {
    const d = Math.min(1.4, Math.max(0.25, dur));
    if (kind === 'bellmaw' || kind === 'bellmother') for (let i = 0; i < 3; i++) this.metal((kind === 'bellmaw' ? 392 : 196) * semis(i), [1, 2.4, 3.9], 0.5, 0.13 * v, (i * d) / 3);
    else if (kind === 'lampwisp') this.tone(vary(420), 0, d, 0.11 * v, { type: 'triangle', to: 1050, attack: d * 0.7, wobble: 0.02, rate: 12 });
    else if (kind === 'tarpot') for (let i = 0; i < 5; i++) this.metal(vary(480, 0.1), [1, 2.7], 0.08, 0.11 * v, (i * d) / 5);
    else if (kind === 'buoyling') { this.tone(vary(700), 0, 0.12, 0.13 * v, { type: 'square', to: 350 }); this.noise(0.05, d * 0.6, 0.11 * v, 1800, { type: 'bandpass', attack: d * 0.4 }); }
    else if (kind === 'trawler') this.horn(116, Math.max(0.7, d), 0.17 * v);
    else if (kind === 'hush') this.noise(0, d, 0.19 * v, 260, { type: 'bandpass', to: 2400, q: 2, attack: d * 0.85 });
    else if (kind === 'stitcher' || kind === 'hullmite') this.tone(vary(240), 0, d, 0.13 * v, { type: 'sawtooth', to: 720, attack: d * 0.8 });
    else { this.tone(vary(110), 0, d, 0.2 * v, { type: 'sawtooth', to: 220, attack: d * 0.8, must: true }); this.noise(0, d, 0.15 * v, 300, { type: 'bandpass', to: 1100, attack: d * 0.8 }); }
  }
  /** The sender's wind-ups, one sound a move, so they can be told apart with your eyes on the water. */
  private demand(move: number, dur: number): void {
    const d = Math.min(1.6, Math.max(0.5, dur)), must = true;
    if (move === 0) { // stamp: a ratchet winding up, quicker and higher
      for (let i = 0; i < 6; i++) this.noise(d * (1 - (1 - i / 6) ** 1.7), 0.04, 0.3, 700 + i * 170, { type: 'bandpass', q: 6, must });
      this.tone(92, 0, d, 0.17, { type: 'square', to: 185, attack: d * 0.7, must });
    } else if (move === 1) { // post: a thumb riffling a stack
      for (let i = 0; i < 16; i++) this.noise(i * d * 0.05, 0.028, 0.14 + i * 0.012, 3200 + i * 180, { type: 'bandpass', q: 2, must });
    } else if (move === 2) { // postmark: two drums, one for each hand, and two horns
      for (let i = 0; i < 8; i++) this.tone(i % 2 ? 150 : 112, d * (1 - (1 - i / 8) ** 1.6), 0.16, 0.18 + i * 0.035, { type: 'triangle', to: i % 2 ? 85 : 62, must });
      this.horn(98, d, 0.13);
      this.horn(139, d, 0.09);
    } else if (move === 3) { // inspection: a thin whine climbing
      this.tone(620, 0, d, 0.12, { to: 2300, attack: d * 0.6, wobble: 0.015, rate: 17, must });
      this.tone(930, 0, d, 0.06, { type: 'triangle', to: 3450, attack: d * 0.7, must });
    } else if (move === 4) { // recall: a long breath in
      this.noise(0, d + 0.3, 0.34, 220, { type: 'bandpass', to: 2600, q: 2.5, attack: d * 0.9, must });
      this.tone(520, 0, d, 0.13, { type: 'sawtooth', to: 130, attack: d * 0.5, wobble: 0.05, rate: 6, must });
    } else { // final notice: the office bell, ringing and ringing
      for (let i = 0; i < 11; i++) this.metal(i % 2 ? 1180 : 1320, [1, 2.76], 0.14, 0.11, (i * d) / 11, { must });
    }
  }
  private stampDown(v: number): void {
    const w = 0.6 + 0.4 * v;
    this.tone(130, 0, 0.55, 0.65 * w, { to: 34, must: true });
    this.tone(260, 0, 0.24, 0.4 * w, { type: 'triangle', to: 70, must: true });
    this.noise(0, 0.32, 0.42 * w, 640, { must: true });
    this.noise(0, 0.05, 0.3 * w, 2600, { type: 'bandpass', must: true });
    this.water(1, w, 0.08);
    this.duck(0.5, 0.15);
  }
  /** Paper tearing, strings snapping, and something very big shifting. */
  private rip(): void {
    this.duck(0.2, 1.4);
    for (let i = 0; i < 14; i++) this.noise(i * 0.045 + rand(0, 0.02), 0.07, 0.2 + i * 0.015, vary(900 + i * 230, 0.2), { type: 'bandpass', q: 1.4, must: true });
    [0.5, 0.74, 0.86].forEach((at, i) => this.tone(520 - i * 70, at, 0.22, 0.22, { type: 'sawtooth', to: 90, wobble: 0.06, rate: 31, must: true }));
    this.tone(62, 0.1, 2.2, 0.45, { to: 38, attack: 0.15, wobble: 0.05, rate: 9, must: true });
    this.tone(186, 0.1, 1.8, 0.2, { type: 'triangle', to: 108, attack: 0.15, wobble: 0.05, rate: 9, must: true });
  }
  /** The sender dies: one long voice going down, then nothing but paper, until morning. */
  private end(): void {
    this.sender.dead = true;
    this.eighth = 0;
    this.hush = this.ctx!.currentTime + 8;
    this.flutter = 10;
    this.duck(0.25, 3.5);
    for (const [f, type, v] of [[233, 'sawtooth', 0.2], [350, 'triangle', 0.16], [117, 'triangle', 0.3]] as const) this.tone(f, 0.1, 4.2, v, { type, to: f * 0.2, attack: 0.25, wobble: 0.025, rate: 4.5, must: true });
    this.noise(0.1, 3.8, 0.13, 900, { type: 'bandpass', q: 3, to: 140, attack: 0.5, must: true });
  }
  private die(kind: EnemyKind, r: number, boss: boolean, v: number): void {
    if (boss) {
      // Silence, one long groan, then everything.
      this.duck(0.02, 2.6);
      this.hush = this.ctx!.currentTime + 4.5;
      this.tone(220, 0, 1.4, 0.22, { type: 'sawtooth', to: 62, wobble: 0.03, rate: 7, must: true });
      this.tone(165, 0, 1.4, 0.22, { type: 'triangle', to: 49, must: true });
      for (let i = 0; i < 5; i++) this.noise(i * i * 0.04, 0.14, 0.3, vary(900), { type: 'bandpass', must: true });
      this.tone(150, 1.35, 1.6, 0.6, { to: 34, must: true });
      this.tone(290, 1.35, 0.7, 0.4, { type: 'triangle', to: 70, must: true });
      this.noise(1.35, 2.6, 0.5, 2600, { to: 130, must: true });
      [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.play(i % 2 ? 'box' : 'organ', C4 * semis(PLACE[this.stage].key + n), 2.4 + i * 0.13, 1.3, 0.2, this.sfx));
      return;
    }
    if (!this.gap('kill', 0.05)) return;
    this.thump(0.4 + Math.min(0.5, r * 0.3), v);
    this.water(Math.min(1, r * 0.5), v);
    if (kind === 'bellmaw' || kind === 'lampwisp') this.metal(vary(660), [1, 1.42, 2.6], 0.4, 0.15 * v);
    else if (kind === 'slatejaw' || kind === 'tarpot') this.crack(0.7 * v);
    else if (kind === 'trawler') this.horn(98, 1.5, 0.2 * v);
    else if (kind === 'hush') this.noise(0, 0.7, 0.18 * v, 1600, { type: 'bandpass', to: 200 });
    else this.tone(vary(560), 0, 0.2, 0.13 * v, { type: 'square', to: 130 });
  }
  private proc(item: ItemId, v: number): void {
    if (!this.gap(item, 0.09)) return;
    if (item === 'eel') this.zap(v);
    else if (item === 'tooth') { this.tone(1400, 0, 0.28, 0.11, { type: 'sawtooth', to: 340 }); this.tone(330, 0, 0.26, 0.2, { type: 'triangle', to: 120 }); }
    else if (item === 'bell') { this.metal(262, [1, 2.4, 3.9], 1.2, 0.2); this.thump(0.8, 1); }
    else if (item === 'gull') { this.tone(1100, 0, 0.16, 0.08, { type: 'triangle', to: 760 }); this.coin(2, 0.1); }
    else if (item === 'matches') this.noise(0, 0.35, 0.15 * v, 2400, { type: 'bandpass', to: 900, attack: 0.03 });
    else if (item === 'whalefall' || item === 'organ') [0, 7, 14].forEach((n, i) => this.play('glass', C4 * semis(n), i * 0.09, 0.4, 0.08, this.sfx));
    else if (item === 'hungry') { this.noise(0, 0.1, 0.28, 700, { to: 250 }); this.noise(0.16, 0.12, 0.26, 600, { to: 200 }); this.tone(110, 0.05, 0.3, 0.2, { type: 'triangle', to: 70 }); }
    else if (item === 'metronome') for (let i = 0; i < 2; i++) this.noise(i * 0.12, 0.025, 0.3, 1500 + i * 500, { type: 'bandpass', q: 6 });
  }
  /** Quiet first. Then a call from below. */
  private herald(kind: EnemyKind): void {
    this.hush = this.ctx!.currentTime + 1.7;
    this.duck(0.04, 1.2);
    const f = kind === 'bellmother' ? 98 : kind === 'breakwater' ? 65 : kind === 'kilnworm' ? 82 : 73;
    this.noise(0, 1.25, 0.12, 180, { to: 700, attack: 1.1, must: true });
    for (const [r, d] of [[2, -8], [3, 6], [4.02, 0], [6.1, 4]] as const) this.tone(f * r, 1.25, 2.1, 0.3 / r, { type: 'sawtooth', to: f * r * 0.8, attack: 0.09, detune: d, wobble: 0.012, rate: 6, must: true });
    this.tone(170, 1.25, 0.9, 0.5, { to: 40, must: true });
    this.noise(1.25, 1.6, 0.34, 1600, { to: 180, must: true });
    if (kind === 'bellmother') this.metal(f * 4, [1, 1.19, 2.74], 2.4, 0.16, 1.3, { must: true });
  }

  // ---------- Interface ----------

  ui(kind: 'tap' | 'open' | 'close' | 'buy' | 'deny' | 'place' | 'rotate'): void {
    if (!this.ctx || !this.gap('ui' + kind, 0.03)) return;
    if (kind === 'tap') { this.tone(vary(560, 0.03), 0, 0.05, 0.24, { type: 'triangle', to: 420 }); this.noise(0, 0.012, 0.09, 2600, { type: 'bandpass' }); }
    else if (kind === 'open') { this.noise(0, 0.12, 0.11, 900, { type: 'bandpass', to: 2400 }); this.tone(392, 0, 0.1, 0.12, { type: 'triangle', to: 587 }); }
    else if (kind === 'close') { this.noise(0, 0.1, 0.1, 2200, { type: 'bandpass', to: 800 }); this.tone(523, 0, 0.1, 0.12, { type: 'triangle', to: 349 }); }
    else if (kind === 'buy') { this.coin(0); this.coin(3, 0.08); this.thump(0.2, 0.7); }
    else if (kind === 'deny') for (const d of [0, 0.1]) this.tone(vary(196, 0.02), d, 0.085, 0.17, { type: 'square', to: 165 });
    else if (kind === 'place') { this.tone(vary(230), 0, 0.08, 0.28, { type: 'triangle', to: 140 }); this.noise(0, 0.045, 0.19, vary(900)); }
    else { this.noise(0, 0.035, 0.3, vary(1800), { type: 'bandpass', q: 3 }); this.tone(vary(430), 0, 0.05, 0.17, { type: 'triangle' }); }
  }

  /** Speech without words: a blip per syllable, up at a question, down at a full stop. Starting one stops the last. */
  voice(text: string, who: 'shop' | 'cat' | 'dog' | 'frog' | 'thing'): void {
    if (!this.ctx) return;
    this.hushVoice();
    const ctx = this.ctx;
    const [pitch, type, pace] = ({ shop: [175, 'square', 0.1], cat: [430, 'triangle', 0.085], dog: [215, 'sawtooth', 0.09], frog: [290, 'square', 0.08], thing: [96, 'sawtooth', 0.15] } as const)[who];
    const sounds = text.toLowerCase().match(/[bcdfghjklmnpqrstvwxyz]*[aeiouy]+|[.,!?…]/g) ?? [];
    let at = ctx.currentTime + 0.02;
    const vowels: Record<string, readonly [number, number]> = { a: [800, 1200], e: [500, 1900], i: [340, 2300], o: [480, 850], u: [350, 700], y: [360, 2100] };
    sounds.slice(0, 44).forEach((s, i, all) => {
      if (/[.,!?…]/.test(s)) { at += s === ',' ? 0.1 : 0.2; return; }
      const end = all[i + 1], lift = end === '?' ? 1.35 : end === '!' ? 1.18 : end === '.' ? 0.84 : 1;
      const f = pitch * lift * rand(0.9, 1.12) * (1 + 0.1 * Math.sin(i * 1.7)), long = pace * rand(0.85, 1.25);
      const [f1, f2] = vowels[s.slice(-1)] ?? [500, 1500];
      const osc = new OscillatorNode(ctx, { type, frequency: f });
      osc.frequency.setValueAtTime(f * 1.06, at);
      osc.frequency.linearRampToValueAtTime(f * (lift > 1 ? 1.12 : 0.93), at + long);
      const gain = this.envelope(at, long * 1.15, 0.28, 0.012), dry = new GainNode(ctx, { gain: 0.18 });
      const low = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f1, Q: 2.2 }), high = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f2, Q: 4 });
      for (const n of [low, high, dry]) osc.connect(n).connect(gain);
      gain.connect(this.talk);
      this.claim(osc, [low, high, dry, gain], this.talk);
      osc.start(at); osc.stop(at + long * 1.15 + 0.02);
      this.words.push({ osc, at });
      at += long;
    });
  }
  /** Cuts off whoever is talking. */
  hushVoice(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const w of this.words) try { w.osc.stop(Math.max(now, w.at > now ? now : now + 0.02)); } catch { /* already done */ }
    this.words = [];
  }
}
