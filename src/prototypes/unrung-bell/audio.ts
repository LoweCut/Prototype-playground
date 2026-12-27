/**
 * All sound is synthesised here; there are no files. The parry is a struck bronze bell that climbs a
 * five-note scale with the chain, and the music uses the same five notes. See audio/ for the parts.
 */
import { CHAIN } from './audio/scale';
import { Mixer, type Play } from './audio/mixer';
import { Score, type Mood } from './audio/music';
import type { FoeKind, GameEvent, GameView, ShotKind, Vec } from './types';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Seconds before a blow lands that the beat sounds: a quick ear answering it falls inside the parry window. */
const BEAT = 0.28;
const SHOT_SOUND: Record<ShotKind, string> = {
  needle: 'needle', shell: 'lanceFire', thread: 'threadFire', wheel: 'wheelThrow', arrow: 'arrowShot', hook: 'hookShot', slag: 'slagShot',
  lantern: 'lanternShot', feather: 'featherShot', bead: 'beadShot', ring: 'ringShot',
};
const IMPACT_SOUND: Partial<Record<ShotKind, string>> = { arrow: 'arrowHit', hook: 'hookHit', slag: 'slagHit', wheel: 'block' };
/** Foes that share the one notice cry, pitched to their size; the rest have their own voice. */
const NOTICE_RATE: Partial<Record<FoeKind, number>> = { howler: 1.2, lantern: 1.5, crane: 2, drummer: 0.65, general: 0.8, abbot: 1, belleater: 0.45 };
/** Made one a frame after starting, so the first parry and hit never wait on synthesis. */
const WARM: readonly (readonly [string, number])[] = [
  ...CHAIN.flatMap((_, i) => [[`parry${i}`, 0], [`parry${i}`, 1]] as const),
  ['guard', 0], ['guard', 1], ['guard', 2], ['hitLight', 0], ['hitLight', 1], ['hitLight', 2], ['hitLight', 3],
  ['swingLight', 0], ['swingLight', 1], ['swingLight', 2], ['swingMid', 0], ['swingHeavy', 0], ['hitHeavy', 0],
  ['deepbell', 0], ['fury', 0], ['hurt', 0], ['needle', 0], ['needle', 1], ['deadbell', 0], ['cue', 0],
];

export class Sound {
  private mix: Mixer | null = null;
  private score: Score | null = null;
  private charge: { low: OscillatorNode; high: OscillatorNode; gain: GainNode } | null = null;
  private on = true;
  private paused = false;
  private warm = 0;
  /** Music stays away until this time, or for good after death and the ending. */
  private quietUntil = 0;
  private dead = false;
  private won = false;
  /** Which way the listener faces, following the camera as best it can be told. */
  private yaw = 0;
  private charging = 0;
  /** Strikes (`f` + foe id) and shots (`s` + id) whose beat has sounded. */
  private beaten = new Set<string>();
  /** Her wheel while it's out, to sound the catch: the sim sends no event for it. */
  private wheel: { x: number; z: number } | null = null;

  /** The factory lets a test render through an OfflineAudioContext. */
  constructor(private readonly make: () => BaseAudioContext = () => new AudioContext()) {}

  /** Call from a press: browsers, iOS above all, only let sound start there. Safe to call again. */
  start(): void {
    if (!this.mix) {
      const ctx = this.make();
      this.mix = new Mixer(ctx);
      this.score = new Score(this.mix);
      this.mix.master.gain.value = this.on ? 1 : 0;
      const gain = new GainNode(ctx, { gain: 0 }), low = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 110 }), high = new OscillatorNode(ctx, { frequency: 440 });
      const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1800 });
      low.connect(tone); high.connect(tone);
      tone.connect(gain).connect(this.mix.bus.sfx);
      low.start(); high.start();
      this.charge = { low, high, gain };
      // iOS unlocks on a source started inside the gesture.
      const blip = new AudioBufferSourceNode(ctx, { buffer: ctx.createBuffer(1, 1, ctx.sampleRate) });
      blip.connect(ctx.destination);
      blip.start();
    }
    this.wake();
  }

  private wake(): void {
    const ctx = this.mix?.ctx;
    // 'interrupted' is what iOS leaves behind after a call or a switch of apps.
    if (ctx instanceof AudioContext && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {});
  }

  setOn(on: boolean): void {
    this.on = on;
    if (!this.mix) return;
    this.mix.master.gain.setTargetAtTime(on ? 1 : 0, this.mix.ctx.currentTime, 0.03);
    if (on) this.wake();
  }

  /** Menus: effects stop, the air and music carry on quietly. A hidden page stops altogether. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.mix) return;
    const ctx = this.mix.ctx, now = ctx.currentTime;
    this.mix.bus.sfx.gain.setTargetAtTime(paused ? 0 : 1, now, 0.04);
    this.mix.bus.music.gain.setTargetAtTime(paused ? 0.35 : 1, now, 0.2);
    this.mix.bus.amb.gain.setTargetAtTime(paused ? 0.5 : 1, now, 0.2);
    if (ctx instanceof AudioContext) {
      if (paused && typeof document !== 'undefined' && document.hidden) void ctx.suspend().catch(() => {});
      else this.wake();
    }
  }

  close(): void {
    if (!this.mix) return;
    this.score!.close();
    this.charge!.low.stop();
    this.charge!.high.stop();
    const ctx = this.mix.ctx;
    this.mix.master.disconnect();
    if (ctx instanceof AudioContext) void ctx.close().catch(() => {});
    this.mix = this.score = this.charge = null;
    this.warm = 0;
    this.dead = this.won = false;
    this.quietUntil = 0;
  }

  ui(kind: 'press' | 'open' | 'close' | 'kindle' | 'deny'): void {
    const mix = this.mix;
    if (!mix) return;
    this.wake();
    const play = (name: string, o: Play = {}) => mix.play(name, { bus: 'ui', ...o });
    if (kind === 'press') play('tick', { rate: rand(0.95, 1.05) });
    else if (kind === 'open') { play('tool', { gain: 0.8 }); play('s_10', { gain: 0.4, delay: 0.03 }); }
    else if (kind === 'close') play('tool', { gain: 0.7, rate: 0.75 });
    else if (kind === 'deny') play('empty');
    else { play('shrine', { gain: 0.9 }); play('focus', { rate: 0.75 }); }
  }

  /** Pan and level for something happening at `at`, heard from the hero facing the camera's way. */
  private place(at: Vec, view: GameView): { pan: number; gain: number } {
    const dx = at.x - view.hero.pos.x, dz = at.z - view.hero.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.01) return { pan: 0, gain: 1 };
    const right = (dx * -Math.cos(this.yaw) + dz * Math.sin(this.yaw)) / d;
    return { pan: right * Math.min(1, d / 5) * 0.75, gain: 1 / (1 + Math.max(0, d - 3) * 0.085) };
  }

  handle(events: readonly GameEvent[], view: GameView): void {
    if (!this.mix || this.paused) return;
    for (const e of events) this.event(e, view);
  }

  private event(e: GameEvent, view: GameView): void {
    const mix = this.mix!, now = mix.ctx.currentTime;
    /** Play at a place in the world, with a little pitch variety. */
    const at = (name: string, where: Vec | null, o: Play = {}, vary = 0.04) => {
      const p = where ? this.place(where, view) : { pan: 0, gain: 1 };
      mix.play(name, { ...o, pan: p.pan, gain: (o.gain ?? 1) * p.gain, rate: (o.rate ?? 1) * rand(1 - vary, 1 + vary) });
    };
    const foe = (id: number) => view.foes.find((f) => f.id === id);
    switch (e.type) {
      case 'swing': {
        const who = e.who === 'hero' ? null : foe(e.who);
        const name = e.power > 0.66 ? 'swingHeavy' : e.power > 0.33 ? 'swingMid' : 'swingLight';
        // Bigger foes swing lower.
        at(name, e.at, { rank: 1, rate: who ? (who.height > 2.4 ? 0.7 : 0.9) : 1.08 - e.power * 0.1, gain: who ? 0.85 : 1 }, 0.07);
        // What the weapon is made of, under the air it moves.
        if (who?.kind === 'gaoler' || who?.kind === 'warden') at('chain', e.at, { rank: 1, rate: who.kind === 'gaoler' ? 0.7 : 1, gain: 2.2 }, 0.08);
        else if (who?.kind === 'huntress') at('swingLight', e.at, { rank: 1, rate: 1.7, delay: 0.05, gain: 0.7 }, 0.08);
        break;
      }
      case 'tell':
        at(`tell_${e.kind}`, e.at, { rank: 6 }, 0.025);
        if (e.fury) { at('fury', e.at, { rank: 7, wet: 0.2 }, 0); mix.duck(0.45, 0.45); }
        break;
      case 'parry': {
        const step = Math.max(0, Math.min(CHAIN.length - 1, e.chain - 1));
        // In tune, so no pitch variety: the two takes differ in shimmer only.
        at(`parry${step}`, e.at, { rank: 8, wet: 0.25, gain: 1 }, 0);
        if (e.fury) { at('deepbell', e.at, { rank: 8, wet: 0.2 }, 0); mix.duck(0.2, 0.7, 0.6); } else mix.duck(0.4, 0.22);
        if (e.shot) at('lanternShot', e.at, { delay: 0.03, rate: 1.5, rank: 4 });
        break;
      }
      case 'guard': at('guard', e.at, { rank: 6 }, 0.06); break;
      case 'block': at('block', e.at, { rank: 6 }, 0.05); break;
      case 'peal': at('peal', e.at, { rank: 8, wet: 0.3 }, 0); mix.duck(0.35, 0.6); break;
      case 'secondwind': at('secondwind', null, { rank: 9, wet: 0.3 }, 0); mix.duck(0.2, 1.2, 0.6); break;
      case 'guardbreak': at('guardbreak', e.at, { rank: 7 }); mix.duck(0.4, 0.5); break;
      case 'hit': {
        if (e.how === 'fatal') break;
        const big = e.how === 'heavy' || e.how === 'shell' || e.how === 'returned' || e.power > 0.66;
        if (e.how === 'needle') at('hitSoft', e.at, { rank: 3 }, 0.08);
        else if (big) { at('hitHeavy', e.at, { rank: 6, rate: 1.05 - e.power * 0.12 }); mix.duck(0.55, 0.16); }
        else at('hitLight', e.at, { rank: 5, rate: 1.08 - e.power * 0.15 }, 0.07);
        if (e.weak) at('hitWeak', e.at, { rank: 4, delay: 0.012 });
        break;
      }
      case 'hurt':
        at(e.power > 0.6 ? 'hurtBig' : 'hurt', null, { rank: 8 });
        mix.duck(0.45, 0.35);
        break;
      case 'dodge': at('dodge', e.at, { rank: 3 }, 0.08); break;
      case 'perfectdodge':
        at('stretch', e.at, { rank: 6, wet: 0.3 });
        mix.musicTone.frequency.cancelScheduledValues(now);
        mix.musicTone.frequency.setTargetAtTime(420, now, 0.03);
        mix.musicTone.frequency.setTargetAtTime(14000, now + 0.55, 0.3);
        mix.duck(0.5, 0.5);
        break;
      case 'shoot': {
        at(SHOT_SOUND[e.shot], e.at, { rank: e.shot === 'shell' ? 7 : 2 }, e.shot === 'needle' ? 0.09 : 0.04);
        if (e.shot === 'shell') mix.duck(0.4, 0.35);
        break;
      }
      case 'empty': at('empty', null, { rank: 2 }); break;
      case 'impact': if (e.shot !== 'shell') at(IMPACT_SOUND[e.shot] ?? 'impact', e.at, { rank: 1, rate: e.shot === 'needle' ? 1.5 : 1, gain: e.shot === 'needle' ? 0.7 : 1 }, 0.1); break;
      case 'blast': at('blast', e.at, { rank: 7, wet: 0.2, gain: 0.75 + e.power * 0.25 }, 0.06); mix.duck(0.35, 0.5); break;
      case 'shock': at('shock', e.at, { rank: 6 }); break;
      case 'chargeready': at('ready', null, { rank: 5 }, 0); break;
      case 'focus': at('focus', null, { rank: 4, rate: [1, 1.19, 1.5][Math.max(0, Math.min(2, e.points - 1))]! }, 0); break;
      case 'reel': at('reel', e.at, { rank: 7, wet: 0.2 }); mix.duck(0.4, 0.4); break;
      case 'topple': at('topple', e.at, { rank: 7 }); break;
      case 'fatal':
        if (e.phase === 'start') {
          // Everything holds its breath.
          mix.duck(0.04, 1.1, 0.5);
          at('still', e.at, { rank: 7, gain: 0.6, rate: 0.5 }, 0);
        } else {
          at('fatalBlow', e.at, { rank: 9, wet: 0.25 });
          mix.duck(0.1, 0.9, 0.7);
        }
        break;
      case 'still':
        at('still', null, { rank: 8, wet: 0.6 }, 0);
        at('hush', null, { rank: 5, delay: 0.1 }, 0);
        mix.duck(0.03, 1.5, 0.7);
        break;
      case 'thread': at('threadPull', e.pulled === 'foe' ? e.to : e.from, { rank: 5 }); break;
      case 'spirit': at(e.spirit === 'general' || e.spirit === 'abbot' ? 'spirit' : `spirit_${e.spirit}`, e.at, { rank: 7, wet: 0.3 }); mix.duck(0.45, 0.6); break;
      case 'drink': at('drink', null, { rank: 4 }); break;
      case 'tool': at('tool', null, { rank: 3, rate: { needles: 1.2, lance: 0.8, thread: 1, wheel: 0.7 }[e.tool] }); break;
      case 'lock': if (e.foe !== null) at('tick', null, { rank: 1 }); break;
      case 'notice': {
        const rate = NOTICE_RATE[e.kind];
        at(rate === undefined ? `notice_${e.kind}` : 'notice', e.at, { rank: 3, rate: rate ?? 1 }, 0.06);
        break;
      }
      case 'kill':
        if (e.boss) break; // 'boss beaten' has the moment to itself.
        at('kill', e.at, { rank: 6, wet: 0.2 }, 0.08);
        break;
      case 'boss':
        if (e.stage === 'beaten') {
          mix.play('bossdown', { rank: 9, wet: 0.3 });
          mix.hush('music');
          this.quietUntil = now + 9;
          mix.duck(0.3, 1.2, 1.2);
        } else {
          mix.play('gong', { rank: 8, wet: 0.3, rate: e.stage === 'shift' ? 0.75 : 1 });
          if (e.stage === 'shift') mix.duck(0.25, 1.2, 0.5);
        }
        break;
      case 'gate': mix.play(e.shut ? 'gateShut' : 'gateOpen', { rank: 5 }); break;
      case 'shrine': mix.play(e.first ? 'shrine' : 'shrineRest', { rank: 7, wet: 0.4 }); break;
      case 'pickup': mix.play('pickup', { rank: 6, wet: 0.3 }); break;
      case 'spiritgained': mix.play('spiritgain', { rank: 8, wet: 0.4, delay: 0.3 }); break;
      case 'embers': mix.play(e.recovered ? 'embersBack' : 'embers', { rank: e.recovered ? 6 : 1, delay: e.recovered ? 0 : 0.25, rate: rand(0.95, 1.06) }); break;
      case 'step': at(`step_${view.area}`, null, { rank: 0, gain: e.run ? 1 : 0.7, rate: e.run ? 1.05 : 0.95 }, 0.09); break;
      case 'area': {
        // The longest sound to make: have it ready well before the last bell.
        if (e.area === 'lake') mix.prepare('greatbell');
        const home = { grove: 5, stairs: 7, temple: 8, lake: 6 }[e.area];
        [home, home + 2, home + 5].forEach((d, i) => mix.play(`s_${d}`, { bus: 'music', delay: 0.4 + i * 0.55, rank: 4, wet: 0.5 }));
        break;
      }
      case 'death':
        this.dead = true;
        mix.hush('music');
        mix.duck(0.15, 1.5, 0.8);
        mix.play('deadbell', { rank: 9, wet: 0.35, delay: 0.25 });
        break;
      case 'won':
        this.won = true;
        mix.hush('music');
        mix.duck(0.02, 4, 2);
        mix.play('greatbell', { rank: 10, wet: 0.4, delay: 0.6 });
        break;
    }
  }

  /**
   * The tell says what is coming; this says when. Read from the view, not scheduled ahead, so a strike
   * that is parried, held or interrupted never beats.
   */
  private beats(view: GameView): void {
    const hero = view.hero.pos, live = new Set<string>();
    const beat = (key: string, at: Vec, fury: boolean) => {
      live.add(key);
      if (this.beaten.has(key)) return;
      this.beaten.add(key);
      const p = this.place(at, view);
      this.mix!.play('cue', { rank: 7, pan: p.pan, gain: Math.max(0.6, p.gain), rate: fury ? 0.7 : 1 });
    };
    for (const f of view.foes) {
      const a = f.action;
      if (f.state !== 'strike' || !a || a.phase !== 'windup' || a.reach <= 0) continue;
      // Too far off to be meant for her.
      if ((1 - a.k) * a.duration <= BEAT && Math.hypot(f.pos.x - hero.x, f.pos.z - hero.z) < a.reach + 5) beat(`f${f.id}`, f.pos, a.fury);
    }
    for (const s of view.shots) {
      if (s.side !== 'foe') continue;
      const dx = hero.x - s.pos.x, dz = hero.z - s.pos.z, d = Math.hypot(dx, dz);
      if (dx * s.vel.x + dz * s.vel.z > 0 && d - 0.5 <= BEAT * Math.hypot(s.vel.x, s.vel.z)) beat(`s${s.id}`, s.pos, s.fury);
      else if (this.beaten.has(`s${s.id}`)) live.add(`s${s.id}`);
    }
    // A foe's next strike gets its own beat once this wind-up is over.
    for (const key of this.beaten) if (!live.has(key)) this.beaten.delete(key);
  }

  private caught(view: GameView): void {
    let out: Vec | undefined;
    for (const s of view.shots) if (s.kind === 'wheel' && s.side === 'hero') out = s.pos;
    if (out) { (this.wheel ??= { x: 0, z: 0 }).x = out.x; this.wheel.z = out.z; return; }
    // Gone close by means it came home; gone far off means it was lost.
    if (this.wheel && Math.hypot(this.wheel.x - view.hero.pos.x, this.wheel.z - view.hero.pos.z) < 3) this.mix!.play('wheelCatch', { rank: 4 });
    this.wheel = null;
  }

  /** `yaw` is where the camera looks; without it the ears follow the hero and her lock. */
  update(view: GameView, dt: number, yaw?: number): void {
    const mix = this.mix;
    if (!mix) return;
    const now = mix.ctx.currentTime, hero = view.hero;

    // Under lock-on the camera looks past the hero at the foe; otherwise it trails the hero.
    const lock = hero.lock === null ? undefined : view.foes.find((f) => f.id === hero.lock);
    const want = lock ? Math.atan2(lock.pos.x - hero.pos.x, lock.pos.z - hero.pos.z) : hero.yaw;
    this.yaw = yaw ?? this.yaw + Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * (1 - Math.exp(-dt * (lock ? 6 : 1.5)));
    if (!this.paused && view.mode === 'play') { this.beats(view); this.caught(view); }

    if (this.warm < WARM.length) mix.prepare(...(WARM[this.warm++]! as [string, number]));
    if (this.dead && view.mode !== 'dead') { this.dead = false; this.quietUntil = now + 3; }
    if (this.won && view.mode === 'play') this.won = false;

    // The lance's whine climbs as it fills.
    const charge = this.paused ? 0 : hero.shotCharge, c = this.charge!;
    if (charge > 0 || this.charging > 0) {
      c.gain.gain.setTargetAtTime(charge > 0 ? 0.018 + charge * 0.045 : 0, now, charge > 0 ? 0.04 : 0.02);
      c.low.frequency.setTargetAtTime(110 + charge * 260, now, 0.05);
      c.high.frequency.setTargetAtTime(440 + charge * charge * 1500, now, 0.05);
      this.charging = charge;
    }

    let fighters = 0;
    const boss = view.boss === null ? undefined : view.foes.find((f) => f.id === view.boss);
    for (const f of view.foes) {
      if (f.boss || !f.awake || f.state === 'dying' || f.state === 'dead') continue;
      if (Math.hypot(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z) < 18) fighters++;
    }
    const fighting = !!boss && boss.state !== 'dying' && boss.state !== 'dead';
    const mood: Mood = {
      area: view.area,
      fighters,
      boss: fighting ? boss.kind : null,
      phase: boss?.phase ?? 1,
      silent: this.dead || this.won || now < this.quietUntil,
    };
    this.score!.update(mood, dt);
  }
}
