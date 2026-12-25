/**
 * Hit-stop, slow motion, camera kick and shake. Four tiers: touch and hit get nothing here (sound, sparks and
 * flashes do that work), break gets a kick and a short stop, event gets everything. Strongest wins, never the sum.
 */
import type { GameEvent, GameView } from '../types';

/** 0 turns it all off, to compare. */
const JUICE = 1;
/** Metres. The camera sits about 17 m back, where the short side of a phone sees about 9 m. */
const KICK = 0.3, SHAKE = 0.24, CAP = 0.3;

/** A strike of the sender's stamp itself, not one of the other things it brings down. */
export const stamped = (e: Extract<GameEvent, { type: 'strike' }>, view: GameView): boolean =>
  e.kind === 'sender' && view.enemies.some((m) => m.kind === 'sender' && m.move === 0 && Math.hypot(m.aimX - e.x, m.aimZ - e.z) < 0.5);

export class Feel {
  /** The "Screen shake" toggle, and the system's reduced motion. Either one switches everything here off. */
  shakeOn = true;
  reduced = false;
  /** The camera's yaw, so a shove in the world goes the right way on screen. */
  yaw = 0;
  /** Metres to the right and up, and radians. */
  readonly offset = { x: 0, y: 0, roll: 0 };
  private shake = 0;
  private stop = 0;
  /** A slow, deep heave for something enormous giving way. */
  private shudder = 0;
  private slow = 0;
  /** Seconds before another small kill may stop time, which keeps stops under a tenth of play. */
  private rest = 0;
  private kickX = 0;
  private kickY = 0;
  private t = 0;

  private get on(): boolean {
    return JUICE > 0 && this.shakeOn && !this.reduced;
  }

  handle(events: readonly GameEvent[], view: GameView): void {
    const { boat } = view;
    /** 1 beside the boat, 0 from 45 m. */
    const near = (x: number, z: number) => Math.max(0, 1 - Math.hypot(x - boat.x, z - boat.z) / 45);
    const away = (x: number, z: number, strength: number) => {
      const dx = boat.x - x, dz = boat.z - z, d = Math.hypot(dx, dz) || 1;
      this.kick(dx / d, dz / d, strength);
    };
    for (const e of events) {
      switch (e.type) {
        case 'shot':
          // The boat's own gun: a nudge back, no more. Buoys and enemies are somewhere else.
          if ((e.kind === 'harpoon' || e.kind === 'crit') && Math.hypot(e.x - boat.x, e.z - boat.z) < 4) this.kick(-Math.sin(e.heading), -Math.cos(e.heading), e.kind === 'crit' ? 0.22 : 0.1);
          break;
        case 'hurt':
          if (e.crit && e.amount > 0) this.freeze(0.02, true);
          break;
        case 'killed':
          if (e.kind === 'sender') {
            // Stillness, not a bang: time drags, and no shake.
            this.freeze(0.35);
            this.slow = 0.9;
          } else if (e.boss) {
            this.freeze(0.3);
            this.slow = 0.9;
            this.impact(1);
            away(e.x, e.z, 1);
          } else {
            this.freeze(0.03 + Math.min(0.02, e.r * 0.01), true);
            this.impact(0.35 * near(e.x, e.z));
            away(e.x, e.z, 0.3 * near(e.x, e.z));
          }
          break;
        case 'strike':
          // The sender's stamp is felt anywhere in the arena: a heavy, short stop.
          if (stamped(e, view)) {
            this.freeze(0.08);
            this.impact(0.55 + 0.45 * near(e.x, e.z));
            away(e.x, e.z, 0.4 + 0.6 * near(e.x, e.z));
            break;
          }
          this.impact((e.big ? 0.75 : 0.35) * near(e.x, e.z));
          break;
        case 'boat-hit': {
          const p = Math.min(1, 0.45 + (e.amount / Math.max(boat.maxHull, 1)) * 2.5);
          this.freeze(e.fatal ? 0.3 : 0.05 + 0.05 * p);
          if (e.fatal) this.slow = 0.9;
          this.impact(p);
          this.kick(e.dx, e.dz, p);
          break;
        }
        case 'bump':
          this.impact(Math.min(0.6, e.force * 0.08));
          away(e.x, e.z, Math.min(0.7, e.force * 0.1));
          break;
        case 'breach':
          this.freeze(0.11);
          this.impact(0.85);
          break;
        case 'ability':
          if (e.id === 'ram') this.kick(-Math.sin(boat.heading), -Math.cos(boat.heading), 0.7);
          else this.impact(e.id === 'flare' ? 0.5 : 0.2);
          break;
        case 'boost':
          if (e.on) this.kick(-Math.sin(boat.heading), -Math.cos(boat.heading), 0.35);
          break;
        case 'boss-phase':
          this.freeze(0.1);
          this.shudder = 1;
          break;
        case 'boss':
          this.impact(1);
          break;
        case 'ring':
          if (e.phase !== 'cold') this.impact(e.phase === 'open' ? 0.8 : 0.5);
          break;
        case 'revive':
          this.freeze(0.2);
          this.impact(0.8);
          break;
      }
    }
  }

  /** Shove the camera along a unit direction in the world. Strength 0-1. */
  kick(dx: number, dz: number, strength: number): void {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const x = (dz * s - dx * c) * KICK * strength, y = (dx * s + dz * c) * KICK * 0.6 * strength;
    if (Math.hypot(x, y) < Math.hypot(this.kickX, this.kickY)) return;
    this.kickX = x;
    this.kickY = y;
  }

  /** The time to simulate this frame. Keep reading input, and keep the effects running on real time. */
  step(dt: number): number {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.rest -= dt;
    this.shake = Math.max(0, this.shake - dt / 0.3);
    const settle = Math.exp(-dt / 0.06);
    this.kickX *= settle;
    this.kickY *= settle;
    if (!this.on) {
      this.stop = this.slow = this.shudder = this.shake = this.kickX = this.kickY = 0;
      this.offset.x = this.offset.y = this.offset.roll = 0;
      return dt;
    }
    const amount = SHAKE * this.shake * this.shake * JUICE;
    const clamp = (v: number) => Math.max(-CAP, Math.min(CAP, v));
    this.shudder = Math.max(0, this.shudder - dt / 1.5);
    const heave = 0.16 * this.shudder * this.shudder * JUICE;
    this.offset.x = clamp(this.kickX * JUICE + amount * Math.sin(this.t * 143) + heave * 0.6 * Math.sin(this.t * 37));
    this.offset.y = clamp(this.kickY * JUICE + amount * Math.cos(this.t * 178) + heave * Math.sin(this.t * 53));
    this.offset.roll = amount * 0.05 * Math.sin(this.t * 117) + heave * 0.06 * Math.sin(this.t * 29);
    if (this.stop > 0) {
      this.stop -= dt;
      // Past a tenth of a second a dead-still frame looks like a stutter, so it creeps.
      return this.stop > 0.1 ? dt * 0.04 : 0;
    }
    if (this.slow > 0) {
      this.slow -= dt;
      return dt * Math.min(1, 0.3 + 0.7 * (1 - this.slow / 0.9) ** 2);
    }
    return dt;
  }

  private impact(power: number): void {
    this.shake = Math.max(this.shake, Math.min(1, power));
  }
  private freeze(seconds: number, common = false): void {
    if (common) {
      if (this.rest > 0) return;
      this.rest = 0.5;
    }
    this.stop = Math.max(this.stop, seconds * JUICE);
  }
}
