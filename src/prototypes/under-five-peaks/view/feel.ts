/**
 * Weight. Reads the frame's events and answers with three things: how much time the simulation may have (hit-stop, slow
 * motion), a shove of the camera along the blow, and, for the top tiers only, a short shake.
 *
 *   touch  digging, steps         nothing
 *   hit    light blows            30-40 ms, a hair of a shove
 *   break  heavies, kills, hurt   70-110 ms, shove, a flick of shake
 *   event  boss kill, big blasts  up to 280 ms, slow motion, full shake
 */
import type { GameEvent, State } from '../types';

const MAX_SHAKE = 0.34, MAX_KICK = 0.34, CAP = 0.5;   // tiles. 3% of the short side is 0.57
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export class Feel {
  /** Reduced motion: no shake, shove or slow motion. Short stops stay. */ reduced = false;
  shakeOn = true;
  /** 0-1, a soft pull-in for the biggest moments; the camera reads it. */ punch = 0;
  private stop = 0; private slow = 0; private slowRate = 1; private trauma = 0; private kx = 0; private ky = 0; private t = 0;
  /** Seconds of stop in the last few seconds, so rapid blows can't turn the game to treacle. */ private spent = 0;

  reset(): void { this.stop = this.slow = this.trauma = this.kx = this.ky = this.spent = this.punch = 0; }
  private hold(ms: number, must = false): void { const room = must ? 1 : clamp(1.3 - this.spent / 0.32, 0, 1); this.stop = Math.max(this.stop, (ms / 1000) * room); }
  private rattle(power: number): void { this.trauma = Math.max(this.trauma, Math.min(1, power)); }
  private shove(dx: number, dy: number, power: number): void { const d = Math.hypot(dx, dy) || 1, k = MAX_KICK * power; if (Math.hypot(this.kx, this.ky) < k) { this.kx = (dx / d) * k; this.ky = (dy / d) * k; } }
  private slowly(rate: number, seconds: number): void { if (this.reduced) return; if (this.slow <= 0 || rate <= this.slowRate) { this.slowRate = rate; this.slow = Math.max(this.slow, seconds); } }

  handle(events: readonly GameEvent[], s: State): void {
    for (const e of events) switch (e.type) {
      case 'hit': {
        if (e.how === 'burn' || e.how === 'zone' || e.how === 'thorn') break;
        const p = clamp(e.power, 0, 1);
        if (e.how === 'heavy') { this.hold(70 + 40 * p); this.shove(e.dx, e.dy, 0.45 + 0.4 * p); this.rattle(0.4 + 0.2 * p); }
        else if (e.how === 'shot') { this.hold(16 + 12 * p); this.shove(e.dx, e.dy, 0.06); }
        else { this.hold(26 + 16 * p + (e.crit ? 16 : 0)); this.shove(e.dx, e.dy, 0.12 + 0.12 * p + (e.crit ? 0.12 : 0)); if (e.crit) this.rattle(0.28); }
        break;
      }
      case 'kill':
        if (e.boss) { this.hold(280, true); this.slowly(0.22, 1.5); this.rattle(1); this.shove(e.dx, e.dy, 1); this.punch = 1; }
        else if (e.elite) { this.hold(120); this.shove(e.dx, e.dy, 0.75); this.rattle(0.6); }
        else { this.hold(58); this.shove(e.dx, e.dy, 0.36); this.rattle(0.32); }
        break;
      case 'clank': this.hold(45); this.shove(-s.hero.facing, 0.3, 0.25); break;
      case 'crack': this.hold(105); this.rattle(0.55); this.shove(s.hero.facing, 0, 0.55); break;
      case 'hurt': this.hold(60 + 45 * clamp(e.power, 0, 1), true); this.shove(e.dx, 0.25, 0.4 + 0.45 * e.power); this.rattle(0.4 + 0.35 * e.power); break;
      case 'death': this.hold(200, true); this.slowly(0.35, 0.9); this.rattle(0.8); break;
      case 'dodge': if (e.perfect) { this.hold(40); this.slowly(0.35, 0.42); this.punch = Math.max(this.punch, 0.5); } break;
      case 'blast': { const far = Math.hypot(e.x - s.hero.x, e.y - s.hero.y), near = clamp(1.25 - far / 16, 0, 1); this.hold(35 * near * e.power); this.rattle((0.3 + 0.6 * e.power) * near); this.shove(s.hero.x - e.x, s.hero.y - e.y, 0.5 * e.power * near); break; }
      case 'land': if (e.speed > 20) { const p = clamp((e.speed - 20) / 14, 0, 1); this.shove(0, -1, 0.2 + 0.4 * p); this.rattle(0.35 * p); } break;
      case 'thingbreak': if (e.h >= 4) this.rattle(0.3); break;
      case 'boss':
        if (e.stage === 'enter') { this.rattle(0.8); this.shove(0, -1, 0.7); } else if (e.stage === 'shift') { this.hold(110, true); this.rattle(0.8); } else if (e.stage === 'coming') this.rattle(0.45);
        break;
      default: break;
    }
  }

  /** Real seconds in, simulation seconds out. Input should still be read every frame. */
  step(realDt: number): number {
    const dt = Math.min(realDt, 0.05); this.t += dt;
    this.trauma = Math.max(0, this.trauma - dt / 0.3); this.punch = Math.max(0, this.punch - dt / 0.7);
    const settle = Math.exp(-dt / 0.06); this.kx *= settle; this.ky *= settle; this.spent *= Math.exp(-dt / 3);
    if (this.stop > 0) {
      const held = Math.min(dt, this.stop); this.stop -= held; this.spent += held;
      if (this.stop > 0.002) return 0; this.stop = 0; return dt - held;   // time left over in the frame still counts, at any refresh rate
    }
    if (this.slow > 0) { this.slow -= dt; if (this.reduced) { this.slow = 0; return dt; } const back = clamp(1 - this.slow / 0.25, 0, 1); return dt * (this.slowRate + (1 - this.slowRate) * back); }
    return dt;
  }
  get stopped(): boolean { return this.stop > 0; }

  /** Offset in tiles, for the picture only: never convert the pointer with it. */
  shake(out: { x: number; y: number }): void {
    if (this.reduced || !this.shakeOn) { out.x = out.y = 0; return; }
    const a = MAX_SHAKE * this.trauma * this.trauma; let x = this.kx + a * Math.sin(this.t * 143), y = this.ky + a * Math.cos(this.t * 178); const d = Math.hypot(x, y); if (d > CAP) { x *= CAP / d; y *= CAP / d; }
    out.x = x; out.y = y;
  }
}
