/**
 * Hit-stop, slow motion, camera kick and shake, haptics, and the screen's mood. The longest stop wins, never
 * the sum. The perfect parry is the moment everything else is scaled around.
 */
import * as THREE from 'three';
import type { GameEvent, GameView } from '../types';

/** 0 turns it all off, to compare. */
const JUICE: number = 1;
/** Seconds of stop. */
const STOP = { needle: 0.012, guard: 0.035, light: 0.045, finisher: 0.085, heavy: 0.11, shell: 0.095, parry: 0.092, fury: 0.14, big: 0.26, hurt: 0.08 };
/** With reduced motion or shake off, no stop lasts longer than this. */
const PLAIN_STOP = 0.06;
/** Metres a kick shoves the camera at full strength, and the most shake moves it. */
const KICK = 0.16, SHAKE = 0.11;

export class Feel {
  /** The system's reduced motion, and the "Screen shake" toggle. */
  reduced = false;
  shakeOn = true;
  /** World metres to add to the camera: kick and shake together. */
  readonly offset = new THREE.Vector3();
  /** Radians of roll, and degrees taken off the field of view. */
  roll = 0;
  zoom = 0;
  /** 0-1: low health, parry colour push, hurt edge, death wash, radial smear. */
  low = 0;
  flash = 0;
  red = 0;
  death = 0;
  smear = 0;
  /** Where the last heavy blow landed, for the smear. */
  readonly impactAt = new THREE.Vector3();

  private stop = 0;
  private slowFor = 0;
  private slowScale = 1;
  private shake = 0;
  private kickAt = new THREE.Vector3();
  private t = 0;
  private view: GameView | null = null;
  private lastNeedle = 0;
  /** A landing still to come, in simulated seconds, and how hard. */
  private thudIn = 0;
  private thud = 0;

  private get moving(): boolean {
    return JUICE > 0 && this.shakeOn && !this.reduced;
  }

  /** Call with real seconds; returns the seconds to simulate. Keep reading input and running effects on real time. */
  step(realDt: number): number {
    const dt = Math.min(realDt, 0.05);
    this.t += dt;
    const view = this.view;
    const settle = Math.exp(-dt / 0.06);
    this.kickAt.multiplyScalar(settle);
    this.shake = Math.max(0, this.shake - dt / 0.3);
    this.flash = Math.max(0, this.flash - dt / 0.22);
    this.red = Math.max(0, this.red - dt / 0.55);
    this.smear = this.moving ? Math.max(0, this.smear - dt / 0.16) : 0;
    this.zoom *= Math.exp(-dt / 0.09);

    if (view) {
      const hero = view.hero;
      const hurt = 1 - Math.min(1, hero.health / Math.max(1, hero.maxHealth) / 0.4);
      const beat = this.reduced ? 1 : 0.9 + 0.1 * Math.sin(this.t * 3.4);
      const low = view.mode === 'play' && hero.health > 0 ? hurt * beat : 0;
      this.low += (low - this.low) * (1 - Math.exp(-dt / 0.25));
      // The wash creeps in while dead and lifts quickly on waking.
      this.death = view.mode === 'dead' ? Math.min(1, this.death + dt / (this.reduced ? 0.8 : 1.8)) : Math.max(0, this.death - dt / 0.5);
    }

    if (this.moving) {
      const amount = SHAKE * this.shake * this.shake;
      this.offset.set(Math.sin(this.t * 91), Math.sin(this.t * 127 + 1), Math.sin(this.t * 73 + 2)).multiplyScalar(amount).add(this.kickAt);
      this.roll = this.shake * this.shake * 0.018 * Math.sin(this.t * 67);
    } else {
      this.offset.set(0, 0, 0);
      this.kickAt.set(0, 0, 0);
      this.roll = this.zoom = this.shake = 0;
    }

    if (this.thudIn > 0 && this.stop <= 0) {
      this.thudIn -= this.slowFor > 0 ? dt * this.slowScale : dt;
      if (this.thudIn <= 0) {
        this.shakeTo(0.4 + this.thud * 0.45);
        this.kick(0, -1, 0, this.thud);
      }
    }

    if (this.stop > 0) {
      this.stop -= dt;
      // Past a tenth of a second a dead-still frame looks like a stutter, so it creeps.
      return this.stop > 0.1 ? dt * 0.04 : 0;
    }
    if (this.slowFor > 0) {
      this.slowFor -= dt;
      // Ease back to full speed over the last quarter second.
      const back = Math.max(0, 1 - this.slowFor / 0.25);
      return dt * (this.slowScale + (1 - this.slowScale) * back * back);
    }
    return dt;
  }

  handle(events: readonly GameEvent[], view: GameView): void {
    this.view = view;
    for (const e of events) {
      switch (e.type) {
        case 'parry': {
          this.freeze(e.fury ? STOP.fury : STOP.parry);
          this.flash = 1;
          const foe = e.foe === null ? null : view.foes.find((f) => f.id === e.foe);
          // A crisp kick back and a small punch in.
          const from = foe ? foe.pos : null;
          const dx = from ? view.hero.pos.x - from.x : -Math.sin(view.hero.yaw), dz = from ? view.hero.pos.z - from.z : -Math.cos(view.hero.yaw);
          this.kick(dx, 0.25, dz, e.fury ? 1 : 0.75);
          this.punch(e.fury ? 3.4 : 2.4);
          this.shakeTo(e.fury ? 0.55 : 0.35);
          if (e.fury) this.smearAt(e.at, 0.8);
          this.buzz(e.fury ? [30, 30, 45] : 28);
          break;
        }
        case 'guard':
          // Dull and short, so a parry never feels like this.
          this.freeze(STOP.guard);
          this.kick(view.hero.pos.x - e.at.x, -0.3, view.hero.pos.z - e.at.z, 0.3);
          this.buzz(12);
          break;
        case 'guardbreak':
          this.freeze(0.11);
          this.shakeTo(0.7);
          this.red = Math.max(this.red, 0.5);
          this.buzz([40, 30, 60]);
          break;
        case 'hit': {
          if (e.how === 'needle' || e.how === 'thread') {
            // Three needles land together: one tick between them.
            if (this.t - this.lastNeedle > 0.12) this.freeze(STOP.needle);
            this.lastNeedle = this.t;
            break;
          }
          if (e.how === 'fatal') break; // the 'fatal' blow below
          const big = e.how === 'heavy' || e.how === 'shell';
          const finisher = e.how === 'light' && e.power >= 0.55;
          this.freeze(e.how === 'shell' ? STOP.shell : big ? STOP.finisher + (STOP.heavy - STOP.finisher) * e.power : finisher ? STOP.finisher : STOP.light);
          this.kick(e.dirX, -0.15, e.dirZ, big ? 0.8 : finisher ? 0.55 : 0.2);
          if (big || finisher) {
            this.shakeTo(big ? 0.5 + 0.3 * e.power : 0.3);
            this.smearAt(e.at, big ? 0.5 + 0.4 * e.power : 0.35);
          }
          this.buzz(big ? 30 : finisher ? 22 : 9);
          break;
        }
        case 'hurt':
          this.freeze(STOP.hurt);
          this.kick(e.dirX, -0.2, e.dirZ, 0.6 + 0.6 * e.power);
          this.shakeTo(0.4 + 0.5 * e.power);
          this.red = Math.max(this.red, 0.6 + 0.4 * e.power);
          if (e.power > 0.7) this.smearAt(e.at, 0.6);
          this.buzz(e.power > 0.6 ? [60, 20, 40] : 45);
          break;
        case 'blast':
          this.freeze(0.07);
          this.kick(view.hero.pos.x - e.at.x, 0.2, view.hero.pos.z - e.at.z, e.power * this.near(e.at, view, 18));
          this.shakeTo((0.35 + 0.6 * e.power) * this.near(e.at, view, 22));
          this.smearAt(e.at, 0.7 * e.power);
          this.buzz(35);
          break;
        case 'shock':
          this.shakeTo(0.55 * this.near(e.at, view, 25));
          this.kick(0, -1, 0, 0.7 * this.near(e.at, view, 25));
          break;
        case 'reel': {
          // A boss breaking is the bigger moment: longer held, a deeper breath of slow time. Never the controls.
          const boss = view.foes.find((f) => f.id === e.foe)?.boss;
          this.freeze(STOP.big);
          this.slow(boss ? 0.75 : 0.35, boss ? 0.3 : 0.4);
          this.smearAt(e.at, boss ? 0.9 : 0.6);
          this.punch(boss ? 4 : 2);
          if (boss) this.shakeTo(0.6);
          this.buzz(boss ? [50, 40, 60] : 40);
          break;
        }
        case 'topple': {
          const boss = !!view.foes.find((f) => f.id === e.foe)?.boss;
          this.freeze(STOP.big);
          this.slow(boss ? 0.65 : 0.45, 0.4);
          this.shakeTo(0.55);
          this.kick(0, -1, 0, 0.5);
          this.smearAt(e.at, 0.7);
          // The knees hit a moment later, and that is where the weight is.
          this.thudIn = 0.57;
          this.thud = boss ? 1 : 0.6;
          this.buzz([30, 40, 70]);
          break;
        }
        case 'fatal':
          if (e.phase !== 'blow') break;
          this.freeze(STOP.big);
          this.slow(0.7, 0.3);
          this.shakeTo(0.85);
          this.smearAt(e.at, 1);
          this.flash = Math.max(this.flash, 0.6);
          this.punch(4);
          this.buzz([80, 30, 40]);
          break;
        case 'perfectdodge':
          this.slow(0.45, 0.45);
          this.buzz(10);
          break;
        case 'kill':
          if (e.boss) {
            this.freeze(0.3);
            this.slow(2.4, 0.22);
            this.shakeTo(1);
            this.smearAt(e.at, 1);
            this.buzz([90, 60, 90, 60, 140]);
          }
          break;
        case 'boss':
          if (e.stage === 'shift') {
            this.shakeTo(0.6);
            this.buzz([30, 50, 60]);
          }
          break;
        case 'death':
          this.slow(0.9, 0.35);
          this.buzz(120);
          break;
      }
    }
  }

  /** Forget everything, for a new life or a new run. */
  reset(): void {
    this.thudIn = this.stop = this.slowFor = this.shake = this.flash = this.red = this.low = this.death = this.smear = this.zoom = this.roll = 0;
    this.kickAt.set(0, 0, 0);
    this.offset.set(0, 0, 0);
  }

  private freeze(seconds: number): void {
    const s = this.moving ? seconds : Math.min(PLAIN_STOP, seconds);
    this.stop = Math.max(this.stop, s * JUICE);
  }
  private slow(seconds: number, scale: number): void {
    if (this.reduced || JUICE === 0) return;
    // The deeper and longer slow wins.
    if (this.slowFor > 0) scale = Math.min(scale, this.slowScale);
    this.slowScale = scale;
    this.slowFor = Math.max(this.slowFor, seconds);
  }
  private shakeTo(power: number): void {
    if (this.moving) this.shake = Math.max(this.shake, Math.min(1, power));
  }
  private kick(x: number, y: number, z: number, strength: number): void {
    const length = Math.hypot(x, y, z);
    if (!this.moving || length < 1e-4 || KICK * strength < this.kickAt.length()) return;
    this.kickAt.set(x, y, z).multiplyScalar((KICK * strength) / length);
  }
  private punch(degrees: number): void {
    if (this.moving) this.zoom = Math.max(this.zoom, degrees);
  }
  private smearAt(at: { x: number; y: number; z: number }, amount: number): void {
    if (!this.moving || amount < this.smear) return;
    this.smear = Math.min(1, amount);
    this.impactAt.set(at.x, at.y, at.z);
  }
  private near(at: { x: number; z: number }, view: GameView, range: number): number {
    return Math.max(0, 1 - Math.hypot(at.x - view.hero.pos.x, at.z - view.hero.pos.z) / range);
  }
  private buzz(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined') navigator.vibrate?.(pattern);
  }
}
