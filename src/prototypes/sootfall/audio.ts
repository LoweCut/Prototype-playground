/**
 * All sound is synthesised. Effects carry their body at 150-400 Hz so phone speakers keep the weight.
 * The music is generated as it plays: a music box, a kalimba and a bowed saw wandering over our own
 * five-note set above wind, with brushes and a low pulse when a fight starts.
 */
import { FOES } from './sim/foes';
import type { BiomeId, GameEvent, GameView, Material, Rarity, ShotKind, Voice } from './types';

const MAX_VOICES = 24;
const LEVEL = 0.55;
/** D, E, F, A, B flat: semitones above D. A sparse minor set with two half-step aches. */
const STEPS = [0, 2, 3, 7, 8];
const note = (degree: number, octave = 0): number => {
  const o = Math.floor(degree / STEPS.length);
  return key * 146.83 * 2 ** (octave + o + STEPS[degree - o * STEPS.length]! / 12);
};
/** Drone roots in semitones from D, one per long bar. */
/** Each place shifts the whole tune by some semitones and has its own air: centre pitch and loudness of the hiss. */
const AIR: Record<BiomeId, { shift: number; hiss: number; loud: number }> = {
  town: { shift: 0, hiss: 360, loud: 1 }, garden: { shift: 3, hiss: 620, loud: 0.7 }, mould: { shift: -2, hiss: 240, loud: 1 },
  gutter: { shift: -4, hiss: 2600, loud: 1.5 }, sugar: { shift: 5, hiss: 900, loud: 0.45 }, web: { shift: -5, hiss: 170, loud: 1.3 },
};
let key = 1;
const ROOTS = [0, 0, -4, -2, 0, 3, -4, -5];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const vary = (f: number, by = 0.05) => f * rand(1 - by, 1 + by);


interface ToneOptions { type?: OscillatorType; to?: number; attack?: number; bus?: AudioNode; wobble?: number; priority?: boolean }
interface NoiseOptions { type?: BiquadFilterType; to?: number; q?: number; attack?: number; bus?: AudioNode; priority?: boolean }

export class Sound {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private fight!: GainNode;
  private warm!: GainNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private noiseBuffer!: AudioBuffer;
  private drones: OscillatorNode[] = [];
  private on = true;
  private voices = 0;
  private last = new Map<string, number>();
  private clock = 0;
  private nextBeat = 0;
  private beat = 0;
  private rest = 4;
  private phrase = 0;
  private degree = 7;
  private instrument = 0;
  private intensity = 0;
  private heart = 0;
  private streak = 0;
  private streakAt = -9;

  /** A factory lets tests render through an OfflineAudioContext. */
  constructor(private make: () => BaseAudioContext = () => new AudioContext()) {}

  /** Browsers only allow sound after a press, so call this from one. */
  start(): void {
    if (this.ctx) return void (this.ctx as AudioContext).resume?.();
    const ctx = (this.ctx = this.make());
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 4, ratio: 16, attack: 0.002, release: 0.18 });
    const trim = new GainNode(ctx, { gain: 0.85 });
    this.master = new GainNode(ctx, { gain: this.on ? LEVEL : 0 });
    this.master.connect(limiter).connect(trim).connect(ctx.destination);
    this.sfx = new GainNode(ctx, { gain: 1 });
    this.music = new GainNode(ctx, { gain: 0.8 });
    this.fight = new GainNode(ctx, { gain: 0 });
    this.warm = new GainNode(ctx, { gain: 0 });
    this.sfx.connect(this.master);
    this.music.connect(this.master);
    this.fight.connect(this.music);
    this.warm.connect(this.music);

    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // wind
    const wind = new AudioBufferSourceNode(ctx, { buffer: this.noiseBuffer, loop: true });
    this.windFilter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 380, Q: 0.7 });
    this.windGain = new GainNode(ctx, { gain: 0.07 });
    wind.connect(this.windFilter).connect(this.windGain).connect(this.music);
    wind.start();
    // warmth near lamps: a soft open chord that only fades in there
    for (const [f, g] of [[note(0), 0.05], [note(3), 0.035], [note(6), 0.025], [note(8), 0.018]] as const) {
      const o = new OscillatorNode(ctx, { type: 'triangle', frequency: f, detune: rand(-6, 6) });
      o.connect(new GainNode(ctx, { gain: g })).connect(this.warm);
      o.start();
      this.drones.push(o);
    }
    this.clock = ctx.currentTime;
    this.nextBeat = ctx.currentTime + 0.3;
  }

  setOn(on: boolean): void {
    this.on = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? LEVEL : 0, this.ctx.currentTime, 0.03);
  }

  suspend(): void {
    void (this.ctx as AudioContext | null)?.suspend();
  }

  close(): void {
    for (const o of this.drones) o.stop();
    this.drones = [];
    void (this.ctx as AudioContext | null)?.close?.();
    this.ctx = null;
    this.voices = 0;
    this.last.clear();
  }

  // ---------- voices ----------

  private gap(key: string, seconds: number): boolean {
    const now = this.ctx!.currentTime;
    if (now - (this.last.get(key) ?? -9) < seconds) return false;
    this.last.set(key, now);
    return true;
  }

  private claim(source: AudioScheduledSourceNode, tail: AudioNode[]): void {
    this.voices++;
    source.onended = () => {
      this.voices--;
      source.disconnect();
      for (const n of tail) n.disconnect();
    };
  }

  private envelope(at: number, length: number, volume: number, attack: number): GainNode {
    const gain = new GainNode(this.ctx!, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + Math.max(length, attack + 0.01));
    return gain;
  }

  private tone(frequency: number, delay: number, length: number, volume: number, o: ToneOptions = {}): void {
    const ctx = this.ctx!;
    if (this.voices >= (o.priority ? MAX_VOICES + 6 : MAX_VOICES)) return;
    const at = ctx.currentTime + delay;
    const osc = new OscillatorNode(ctx, { type: o.type ?? 'sine', frequency });
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + length);
    const gain = this.envelope(at, length, volume, o.attack ?? 0.004);
    const tail: AudioNode[] = [gain];
    if (o.wobble) {
      // vibrato for the bowed saw
      const lfo = new OscillatorNode(ctx, { frequency: 5.2 });
      const depth = new GainNode(ctx, { gain: frequency * o.wobble });
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(at);
      lfo.stop(at + length);
      tail.push(lfo, depth);
    }
    osc.connect(gain).connect(o.bus ?? this.sfx);
    this.claim(osc, tail);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  private noise(delay: number, length: number, volume: number, frequency: number, o: NoiseOptions = {}): void {
    const ctx = this.ctx!;
    if (this.voices >= (o.priority ? MAX_VOICES + 6 : MAX_VOICES)) return;
    const at = ctx.currentTime + delay;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.noiseBuffer, loop: true });
    const filter = new BiquadFilterNode(ctx, { type: o.type ?? 'lowpass', frequency, Q: o.q ?? 0.8 });
    if (o.to) {
      filter.frequency.setValueAtTime(frequency, at);
      filter.frequency.exponentialRampToValueAtTime(o.to, at + length);
    }
    const gain = this.envelope(at, length, volume, o.attack ?? 0.002);
    source.connect(filter).connect(gain).connect(o.bus ?? this.sfx);
    this.claim(source, [filter, gain]);
    source.start(at, Math.random() * 1.5);
    source.stop(at + length + 0.02);
  }

  /** Inharmonic partials are what make metal and crockery sound like themselves. */
  private partials(base: number, ratios: number[], length: number, volume: number, delay = 0, bus?: AudioNode): void {
    ratios.forEach((r, i) => this.tone(base * r, delay, length / (1 + i * 0.5), volume / (1 + i * 0.6), { bus }));
  }

  // ---------- recipes ----------

  private thump(weight: number, delay = 0): void {
    this.tone(vary(210 - weight * 50), delay, 0.08 + weight * 0.14, 0.2 + weight * 0.28, { type: 'triangle', to: 95 - weight * 30 });
    this.noise(delay, 0.05 + weight * 0.08, 0.18 + weight * 0.25, vary(520));
  }

  private material(m: Material, weight: number): void {
    const v = 0.07 + weight * 0.08;
    if (m === 'glass') this.partials(vary(1300), [1, 1.72, 2.9], 0.22, v * 0.8);
    else if (m === 'wet') this.noise(0, 0.12, v * 1.8, vary(650), { to: 200 });
    else if (m === 'tin') this.partials(vary(620), [1, 2.32, 3.9], 0.16, v);
    else if (m === 'crock') {
      this.partials(vary(390), [1, 1.53, 2.71], 0.11, v * 1.2);
      this.noise(0, 0.03, v * 2, vary(2600), { type: 'bandpass', q: 1.5 });
    } else if (m === 'shell') {
      this.noise(0, 0.035, v * 2.6, vary(1500), { type: 'bandpass', q: 1.2 });
      this.noise(0.025, 0.05, v * 1.6, vary(850), { type: 'bandpass', q: 2 });
    } else if (m === 'wax') {
      this.noise(0, 0.13, v * 2.8, vary(900), { to: 160 });
      this.tone(vary(260), 0, 0.1, v, { to: 130 });
    } else if (m === 'wood') {
      this.tone(vary(330), 0, 0.07, v * 1.8, { type: 'triangle', to: 250 });
      this.noise(0, 0.03, v * 1.6, vary(1100), { type: 'bandpass', q: 3 });
    } else if (m === 'brass') {
      this.partials(vary(176, 0.03), [1, 2.0, 2.76, 4.07], 0.7, v * 1.5);
    } else this.noise(0, 0.09, v * 2, vary(600), { to: 250 });
  }

  private whoosh(weight: number, shape: string): void {
    const length = 0.1 + weight * 0.2;
    const from = vary(1900 - weight * 1300);
    this.noise(0, length, 0.13 + weight * 0.1, from, { type: 'bandpass', q: 1.4, to: from * (shape === 'thrust' ? 2 : 0.4), attack: length * 0.3 });
    if (weight > 0.6) this.noise(0, length * 1.3, 0.2, 260, { to: 120, attack: 0.05 });
  }

  private pluck(frequency: number, delay: number, volume: number, bus?: AudioNode, length = 0.5, priority = false): void {
    // kalimba: a round tone with a short high tine
    this.tone(frequency, delay, length, volume, { bus, priority });
    this.tone(frequency * 5.4, delay, 0.05, volume * 0.25, { bus, priority });
  }

  private box(frequency: number, delay: number, volume: number, bus?: AudioNode, priority = false): void {
    this.tone(frequency * 2, delay, 1.3, volume, { bus, priority });
    this.tone(frequency * 6.02, delay, 0.35, volume * 0.3, { bus, priority });
  }

  private drop(rarity: Rarity): void {
    const p = { priority: true };
    if (rarity === 'common') {
      this.pluck(note(2, 1), 0, 0.14, undefined, 0.4, true);
      this.pluck(note(5, 1), 0.09, 0.12, undefined, 0.45, true);
    } else if (rarity === 'rare') {
      [3, 6, 8].forEach((d, i) => this.box(note(d), i * 0.09, 0.14, undefined, true));
      this.noise(0, 0.5, 0.05, 5000, { type: 'highpass', ...p });
    } else {
      this.tone(note(0), 0, 1.4, 0.18, { type: 'triangle', attack: 0.05, ...p });
      [0, 3, 5, 7, 10].forEach((d, i) => this.box(note(d, 1), i * 0.11, 0.13, undefined, true));
      this.noise(0.1, 1.1, 0.06, 3500, { type: 'highpass', attack: 0.3, ...p });
    }
  }

  /** A creature's attack: `big` is louder, lower and longer. */
  private voice(v: Voice | undefined, big: number): void {
    const low = 1 / big, long = big, loud = Math.min(1.5, big);
    if (v === 'boil') {
      this.partials(vary(147, 0.02), [1, 1.5, 2.76], 0.5, 0.12);
      this.noise(0, 0.5, 0.14, 2500, { type: 'highpass', attack: 0.12 });
    } else if (v === 'puff') this.noise(0, 0.14 * long, 0.09 * loud, vary(800 * low), { type: 'bandpass', attack: 0.05 });
    else if (v === 'hiss') this.noise(0, 0.3 * long, 0.12 * loud, vary(1800), { type: 'highpass', attack: 0.1 });
    else if (v === 'squelch') {
      this.noise(0, 0.2 * long, 0.2 * loud, vary(700 * low), { to: 180, attack: 0.02 });
      this.tone(vary(150 * low), 0.03, 0.12 * long, 0.14 * loud, { to: 70 });
    } else if (v === 'chime') this.partials(vary(700 * low), [1, 1.5, 2.6], 0.3 * long, 0.08 * loud);
    else if (v === 'zap') {
      this.tone(vary(520 * low), 0, 0.14 * long, 0.08 * loud, { type: 'square', to: 90 });
      this.noise(0, 0.12 * long, 0.14 * loud, 4200, { type: 'highpass' });
    } else if (v === 'snip') this.partials(vary(1900 * low), [1, 1.34], 0.07 * long, 0.09 * loud);
    else if (v === 'thud') {
      this.tone(vary(120 * low), 0, 0.2 * long, 0.24 * loud, { to: 45 });
      this.noise(0, 0.12 * long, 0.18 * loud, 500, { to: 120 });
    } else if (v === 'rustle') this.noise(0, 0.22 * long, 0.13 * loud, vary(2400 * low), { type: 'bandpass', to: 900, attack: 0.04 });
    else this.tone(vary((v === 'growl' ? 150 : 300) * low), 0, 0.12 * long, 0.1 * loud, { type: 'sawtooth', to: 110 * low });
  }

  private shoot(kind: ShotKind): void {
    if (kind === 'pebble') {
      this.tone(vary(230), 0, 0.09, 0.2, { type: 'triangle', to: 420 });
      this.noise(0, 0.07, 0.18, 1400, { to: 400 });
    } else if (kind === 'pin' || kind === 'dart') {
      this.noise(0, 0.07, 0.16, vary(2600), { type: 'bandpass', to: 5200 });
      this.tone(vary(320), 0, 0.05, 0.12, { to: 180 });
    } else if (kind === 'pepper') {
      this.noise(0, 0.16, 0.4, vary(1200), { to: 200 });
    } else if (kind === 'dust') {
      this.noise(0, 0.2, 0.14, vary(900), { type: 'bandpass', attack: 0.06 });
    } else if (kind === 'steam') {
      this.noise(0, 0.3, 0.12, vary(3000), { type: 'highpass', attack: 0.05 });
    } else if (kind === 'bubble') {
      this.tone(vary(420), 0, 0.09, 0.12, { to: 900 });
    } else if (kind === 'sugar') {
      this.partials(vary(1500), [1, 1.6, 2.7], 0.12, 0.06);
    } else if (kind === 'needle') {
      this.noise(0, 0.08, 0.14, vary(3200), { type: 'bandpass', to: 6000 });
    } else if (kind === 'spark') {
      this.tone(vary(900), 0, 0.08, 0.07, { type: 'square', to: 240 });
      this.noise(0, 0.06, 0.12, 5000, { type: 'highpass' });
    } else if (kind === 'spore') {
      this.noise(0, 0.22, 0.12, vary(600), { type: 'bandpass', attack: 0.07 });
    } else {
      this.tone(vary(190), 0, 0.12, 0.22, { type: 'triangle', to: 330 });
      this.noise(0, 0.08, 0.14, 700);
    }
  }

  events(events: GameEvent[], _view: GameView): void {
    if (!this.ctx || !this.on) return;
    for (const e of events) this.event(e);
  }

  private event(e: GameEvent): void {
    const now = this.ctx!.currentTime;
    switch (e.type) {
      case 'swing':
        if (this.gap('swing', 0.07)) this.whoosh(e.weight, e.shape);
        if (e.shape === 'slam') {
          const at = Math.max(0, e.time);
          this.thump(1, at);
          this.noise(at, 0.4, 0.3, 900, { to: 100 });
        }
        break;
      case 'hit': {
        if (e.by === 'burn') {
          if (this.gap('burn', 0.18)) this.noise(0, 0.06, 0.08, vary(2200), { type: 'bandpass' });
          break;
        }
        if (!this.gap('hit', 0.045)) break;
        this.thump(e.weight);
        this.material(FOES[e.target].material, e.weight);
        if (e.crit) this.partials(vary(1180), [1, 1.5], 0.22, 0.09);
        break;
      }
      case 'block':
        if (!this.gap('block', 0.08)) break;
        this.partials(vary(720), [1, 2.41, 3.3], 0.2, 0.13);
        this.tone(vary(280), 0, 0.08, 0.25, { type: 'triangle', to: 190 });
        break;
      case 'kill': {
        if (now - this.streakAt > 2) this.streak = 0;
        this.streakAt = now;
        this.streak = e.streak > 0 ? e.streak : this.streak + 1;
        if (!this.gap('kill', 0.06)) break;
        this.thump(FOES[e.foe].boss ? 1 : 0.6);
        this.noise(0.02, 0.22, 0.22, vary(1700), { to: 250 });
        // the pitch climbs the scale while kills keep coming
        this.pluck(note(Math.min(12, this.streak), 1), 0.03, 0.1);
        break;
      }
      case 'shoot':
        if (this.gap(`shoot-${e.kind}`, 0.07)) this.shoot(e.kind);
        break;
      case 'empty':
        if (this.gap('empty', 0.2)) this.noise(0, 0.03, 0.2, 900, { type: 'bandpass', q: 4 });
        break;
      case 'impact':
        if (this.gap('impact', 0.07)) this.noise(0, 0.07, 0.18, vary(e.kind === 'spoonful' ? 500 : 900), { to: 200 });
        break;
      case 'blast': {
        if (!this.gap('blast', 0.09)) break;
        const hiss = e.tone === 'steam' || e.tone === 'frost';
        this.tone(vary(160), 0, 0.3, 0.4, { to: 45 });
        this.noise(0, 0.45, 0.45, hiss ? vary(4000) : vary(1300), { to: hiss ? 900 : 110 });
        if (e.tone === 'glow' || e.tone === 'frost') this.box(note(e.tone === 'glow' ? 5 : 9), 0.02, 0.09);
        break;
      }
      case 'arc':
        if (this.gap('arc', 0.1)) {
          this.tone(vary(880), 0, 0.09, 0.07, { type: 'sawtooth', to: 240 });
          this.noise(0, 0.08, 0.12, 4200, { type: 'highpass' });
        }
        break;
      case 'dodge':
        this.noise(0, 0.18, 0.2, vary(600), { type: 'bandpass', to: 220, attack: 0.03 });
        break;
      case 'hurt':
        if (!this.gap('hurt', 0.12)) break;
        this.tone(vary(196), 0, 0.22, 0.4, { type: 'sawtooth', to: 98, priority: true });
        this.noise(0, 0.14, 0.4 + e.weight * 0.2, vary(700), { priority: true });
        break;
      case 'heal':
        if (e.by === 'leech') {
          if (this.gap('leech', 0.3)) this.tone(vary(note(5, 1)), 0, 0.12, 0.04);
        } else if (this.gap('heal', 0.2)) {
          [0, 2, 3].forEach((d, i) => this.tone(note(d, 1), i * 0.07, 0.4, 0.09, { type: 'triangle', attack: 0.03 }));
          this.noise(0, 0.35, 0.07, 500, { type: 'bandpass', to: 1500, attack: 0.1 });
        }
        break;
      case 'keepsake':
        this.pluck(vary(note(3, 1), 0.02), 0, 0.13);
        this.tone(vary(220), 0, 0.2, 0.16, { type: 'triangle', to: 440 });
        this.noise(0, 0.15, 0.12, vary(1400), { type: 'bandpass' });
        break;
      case 'denied':
        if (this.gap('denied', 0.25)) {
          this.tone(165, 0, 0.05, 0.13, { type: 'square' });
          this.tone(156, 0.07, 0.07, 0.11, { type: 'square' });
        }
        break;
      case 'spawn':
        if (this.gap('spawn', 0.12)) this.noise(0, 0.25, 0.16, vary(350), { to: 900, type: 'bandpass', attack: 0.1 });
        break;
      case 'foe-attack':
        if (!this.gap(`foe-${e.foe}`, 0.14)) break;
        this.voice(FOES[e.foe].voice, FOES[e.foe].boss ? 1.6 : 1);
        break;
      case 'pot':
        this.material('crock', 1);
        this.noise(0, 0.25, 0.25, vary(2200), { type: 'bandpass', to: 600 });
        this.partials(vary(880), [1, 1.37], 0.14, 0.05, 0.06);
        break;
      case 'chest':
        this.tone(vary(150), 0, 0.3, 0.3, { type: 'sawtooth', to: 260, priority: true });
        this.material('wood', 1);
        this.drop(e.tier === 'grand' ? 'rare' : 'common');
        break;
      case 'drop':
        if (this.gap(`drop-${e.rarity}`, 0.15)) this.drop(e.rarity);
        break;
      case 'pickup':
        if (e.kind === 'cinder') {
          if (this.gap('cinder', 0.05)) {
            if (now - (this.last.get('cinder-run') ?? -9) > 0.8) this.phrase = 0;
            this.last.set('cinder-run', now);
            this.tone(vary(note(5 + (this.phrase++ % 8), 2), 0.01), 0, 0.12, 0.06);
          }
        } else if (e.kind === 'darts') this.material('wood', 0.4);
        else if (e.kind === 'crumb') this.noise(0, 0.08, 0.2, vary(1100), { type: 'bandpass', q: 2 });
        else {
          this.noise(0, 0.1, 0.2, vary(1800), { type: 'bandpass' });
          this.pluck(note(e.item?.rarity === 'unique' ? 8 : e.item?.rarity === 'rare' ? 6 : 3, 1), 0.04, 0.12);
        }
        break;
      case 'gates':
        this.partials(vary(e.shut ? 196 : 247), [1, 2.4, 3.9], 0.5, 0.14);
        this.thump(1, e.shut ? 0.08 : 0);
        this.noise(0, 0.35, 0.22, 500, { to: e.shut ? 150 : 900 });
        break;
      case 'wave':
        if (e.wave > 1) {
          this.tone(note(0, -1) * 2, 0, 0.6, 0.18, { type: 'triangle', attack: 0.08 });
          this.noise(0, 0.5, 0.15, 300, { type: 'bandpass', attack: 0.2 });
        }
        break;
      case 'clear':
        [0, 3, 5, 8].forEach((d, i) => this.box(note(d), 0.15 + i * 0.16, 0.12, undefined, true));
        break;
      case 'lamp':
        // a match, a whump, then a warm chord that hangs
        this.noise(0, 0.2, 0.25, 4000, { type: 'highpass', priority: true });
        this.noise(0.12, 0.6, 0.3, 250, { to: 700, attack: 0.15, priority: true });
        [0, 3, 6, 8, 10].forEach((d, i) => this.tone(note(d), 0.2 + i * 0.09, 2.2 - i * 0.2, 0.09, { type: 'triangle', attack: 0.15, priority: true }));
        break;
      case 'level-up':
        [0, 2, 3, 5, 7, 10].forEach((d, i) => this.pluck(note(d, 1), i * 0.08, 0.14, undefined, 0.7, true));
        this.tone(note(0), 0, 1, 0.2, { type: 'triangle', attack: 0.1, priority: true });
        break;
      case 'boss':
        if (e.what === 'dead') {
          this.partials(98, [1, 2.0, 2.76, 4.07], 2.5, 0.3);
          [10, 8, 7, 5, 3, 0].forEach((d, i) => this.box(note(d), 0.8 + i * 0.22, 0.12, undefined, true));
        } else {
          this.partials(e.what === 'arrive' ? 110 : 147, [1, 1.19, 2.76, 4.07], 1.6, 0.26);
          this.noise(0, 1, 0.2, 200, { to: 2000, attack: 0.4, priority: true });
        }
        break;
      case 'death':
        [7, 4, 2, 0].forEach((d, i) => this.tone(note(d), i * 0.22, 0.8, 0.16, { type: 'triangle', attack: 0.04, wobble: 0.008, priority: true }));
        this.noise(0, 1.4, 0.25, 900, { to: 80, attack: 0.05, priority: true });
        break;
      case 'respawn':
        this.noise(0, 0.7, 0.16, 200, { type: 'bandpass', to: 1400, attack: 0.3 });
        this.box(note(5), 0.3, 0.12);
        break;
      case 'way-out':
        // a grate lifting: a scrape, then two warm notes
        this.noise(0, 0.5, 0.18, 300, { to: 1600, attack: 0.2, priority: true });
        [5, 8].forEach((d, i) => this.box(note(d), 0.3 + i * 0.16, 0.13, undefined, true));
        break;
      case 'end':
        (e.won ? [0, 3, 5, 7, 8, 10] : [5, 4, 2, 0]).forEach((d, i) => this.box(note(d), i * 0.3, 0.14, undefined, true));
        break;
      case 'room':
        if (e.room.kind === 'secret') [4, 8, 9].forEach((d, i) => this.box(note(d), i * 0.13, 0.09));
        break;
    }
  }

  // ---------- ambience and music ----------

  update(view: GameView | null, dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.clock += dt;
    const now = ctx.currentTime;
    const boss = !!view?.boss && view.boss.state !== 'dying';
    const fighting = !!view && !view.over && (!!view.encounter || boss);
    let near = 0;
    if (view) {
      for (const lamp of view.level.lamps) {
        if (!view.litLamps.has(lamp.id)) continue;
        near = Math.max(near, 1 - Math.hypot(lamp.at.x - view.hero.at.x, lamp.at.z - view.hero.at.z) / 9);
      }
    }
    const air = AIR[view?.level.biome ?? 'town'];
    key = 2 ** (air.shift / 12);
    for (const o of this.drones) o.detune.setTargetAtTime(air.shift * 100, now, 0.4);
    this.intensity += ((fighting ? 1 : 0) - this.intensity) * (1 - Math.exp(-dt / 0.8));
    this.fight.gain.setTargetAtTime(fighting ? 1 : 0, now, 0.5);
    this.warm.gain.setTargetAtTime(Math.max(0, near) * (fighting ? 0.3 : 1), now, 0.6);
    this.windGain.gain.setTargetAtTime((0.07 + 0.035 * Math.sin(this.clock * 0.23) + 0.02 * Math.sin(this.clock * 0.71)) * (fighting ? 0.6 : 1) * (1 - Math.max(0, near) * 0.6) * air.loud, now, 0.4);
    this.windFilter.frequency.setTargetAtTime(air.hiss * (1 + 0.45 * Math.sin(this.clock * 0.17)), now, 0.5);

    if (view && !view.over && view.hero.hp > 0 && view.hero.hp < view.hero.maxHp * 0.3) {
      this.heart -= dt;
      if (this.heart <= 0 && this.on) {
        this.heart = 1;
        this.tone(160, 0, 0.14, 0.14, { to: 70 });
        this.tone(150, 0.19, 0.12, 0.09, { to: 65 });
      }
    } else this.heart = 0;

    // eighth notes, scheduled a little ahead so frame hitches don't stumble
    const eighth = 60 / (boss ? 132 : fighting ? 108 : 76) / 2;
    if (this.nextBeat < now - 0.2) this.nextBeat = now + 0.05;
    while (this.nextBeat < now + 0.25) {
      if (this.on) this.tick(this.nextBeat - now, eighth, boss, near);
      this.nextBeat += eighth;
      this.beat++;
    }
  }

  private tick(at: number, eighth: number, boss: boolean, near: number): void {
    const bus = this.music;
    const step = this.beat % 8;
    const bar = Math.floor(this.beat / 8);
    const root = note(0) * 2 ** (ROOTS[Math.floor(bar / 2) % ROOTS.length]! / 12);

    // bowed saw drone, one long stroke every two bars
    if (this.beat % 16 === 0) {
      this.tone(root / (boss ? 2 : 1), at, eighth * 15, boss ? 0.075 : 0.032, { type: 'sawtooth', attack: eighth * 6, wobble: 0.006, bus });
      this.tone(root * 1.5, at, eighth * 14, 0.028, { type: 'sine', attack: eighth * 8, wobble: 0.004, bus });
    }

    // melody: short wandering phrases with real silences between them
    if (this.rest > 0) this.rest--;
    else if (step % 2 === 0 || Math.random() < 0.18) {
      const stride = [-2, -1, -1, 1, 1, 2, 3][Math.floor(Math.random() * 7)]!;
      this.degree += stride;
      if (this.degree > 11 || this.degree < 2) this.degree -= stride * 2;
      const f = note(this.degree);
      if (this.instrument === 0) this.box(f, at, 0.055, bus);
      else if (this.instrument === 1) this.pluck(f, at, 0.085, bus, 0.8);
      else this.tone(f * 2, at, eighth * 5, 0.05, { attack: eighth * 1.5, wobble: 0.012, bus });
      if (Math.random() < (this.instrument === 2 ? 0.5 : 0.24)) {
        this.instrument = near > 0.4 ? 1 : Math.floor(Math.random() * 3);
        this.rest = Math.floor(rand(5, boss ? 9 : 16));
      }
    }

    if (this.intensity < 0.05 && !boss) return;
    const fight = this.fight;
    // brushes: a swept swish on the backbeat, ticks between
    if (step === 2 || step === 6) this.noise(at, 0.17, 0.11, vary(2600), { type: 'bandpass', to: 1500, attack: 0.035, bus: fight });
    else if (step % 2 || boss) this.noise(at, 0.045, step % 2 ? 0.045 : 0.03, vary(4800), { type: 'bandpass', bus: fight });
    // low pulse, with an octave up that small speakers can hear
    if (step === 0 || step === 3 || (boss && step === 6)) {
      this.tone(root / 2, at, 0.28, 0.2, { bus: fight, to: root / 2.3 });
      this.tone(root, at, 0.18, 0.09, { type: 'triangle', bus: fight });
    }
    if (boss) {
      if (step === 4) this.partials(vary(294, 0.01), [1, 2.76], 0.3, 0.05, at, fight);
      if (step === 7 && bar % 2) this.noise(at, 0.2, 0.09, 220, { bus: fight });
      // a restless kalimba ostinato
      if (step % 2 === 0) this.pluck(note([0, 4, 3, 1][step / 2]!) * (root / note(0)) * 2, at, 0.04, fight, 0.25);
    }
  }
}
