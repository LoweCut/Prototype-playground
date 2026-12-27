/** Frames what's coming, not the hero: ahead of a run, towards the pointer, and wide enough for a boss. */
import type { State, Vec } from '../types';
import type { World } from '../sim/grid';
import { VIEW_HALF_H } from '../data/tune';
import { ease } from './kit';
import type { Feel } from './feel';

const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : v < a ? a : v > b ? b : v);
const EYE = 1.9;          // look this far above the feet
const HOP_UP = 3.2, HOP_DOWN = 0.9;   // a jump inside this band doesn't move the frame

export class ChaseCamera {
  x = 0; y = 0; shakeX = 0; shakeY = 0;
  /** Multiplies how much is seen: 1 normal, up to about 1.25 for bosses. */ zoom = 1;
  /** Half the view in tiles at zoom 1. index sets the width on resize. */ halfW = 17; halfH = VIEW_HALF_H;
  private ahead = 0; private drop = 0; private lean: Vec = { x: 0, y: 0 }; private floor = 0; private bossX = 0; private bossY = 0; private readonly out: Vec = { x: 0, y: 0 };
  private home: Vec = { x: 200, y: 188 }; private world: World | null = null;

  snap(s: State): void {
    this.world = s.world; this.home = s.world.spawn; this.floor = s.hero.y; this.ahead = this.drop = this.lean.x = this.lean.y = this.bossX = this.bossY = 0; this.zoom = 1;
    this.x = s.hero.x; this.y = s.hero.y + EYE; this.shakeX = this.shakeY = 0; this.fence();
  }

  update(s: State, realDt: number, feel: Feel, aim: Vec): void {
    const dt = Math.min(realDt, 0.05), h = s.hero; this.world = s.world; this.home = s.world.spawn;
    if (Math.hypot(h.x - this.x, h.y - this.y) > 40) this.snap(s);   // carried home, or back from the dead

    // Travel: only once it's a real run, so tapping about doesn't swing the view. Slow to swap sides.
    const speed = Math.abs(h.vx) > 2.5 ? clamp(h.vx * 0.3, -3.4, 3.4) : 0; this.ahead = ease(this.ahead, speed, dt, speed ? 0.45 : 0.9);
    // The pointer, as an offset from the middle of the screen: following the world point would chase itself.
    const ax = clamp((aim.x - this.x) / (this.halfW * this.zoom), -1, 1), ay = clamp((aim.y - this.y) / (this.halfH * this.zoom), -1, 1);
    this.lean.x = ease(this.lean.x, ax * Math.abs(ax) * 3, dt, 0.3); this.lean.y = ease(this.lean.y, ay * Math.abs(ay) * 2.4, dt, 0.3);

    // Height: hold still for hops, settle on each new floor, drop with a long fall.
    if (h.grounded || h.state === 'climb' || h.inLiquid) this.floor = h.y; else this.floor = clamp(this.floor, h.y - HOP_UP, h.y + HOP_DOWN);
    // Eased both ways: letting go of it all at once on landing threw the picture upwards.
    this.drop = ease(this.drop, h.vy < -14 ? (h.vy + 14) * 0.16 : 0, dt, h.vy < -14 ? 0.08 : 0.22); const fall = this.drop;

    const boss = s.boss === null ? undefined : s.foes.find((f) => f.id === s.boss); let zoom = 1, bx = 0, by = 0;
    if (boss && boss.state !== 'dying') {
      const dx = boss.x - h.x, dy = boss.y + boss.h * 0.5 - h.y - 1.2, room = this.halfW * 0.55;
      if (Math.abs(dx) < 45) { bx = clamp(dx * 0.42, -room, room); by = clamp(dy * 0.34, -3, 4); zoom = clamp(1.08 + Math.max(Math.abs(dx) / this.halfW - 0.8, Math.abs(dy) / this.halfH - 0.6, 0) * 0.22, 1.08, 1.25); }
    }
    this.bossX = ease(this.bossX, bx, dt, 0.5); this.bossY = ease(this.bossY, by, dt, 0.5);
    if (!feel.reduced) zoom *= 1 - 0.05 * feel.punch; this.zoom = ease(this.zoom, zoom, dt, feel.punch > 0 && !feel.reduced ? 0.12 : 0.7);

    const quiet = boss ? 0.4 : 1;   // the boss outranks both nudges
    this.x = ease(this.x, h.x + this.ahead * quiet + this.lean.x * quiet + this.bossX, dt, 0.13);
    this.y = ease(this.y, this.floor + EYE + fall + this.lean.y * quiet + this.bossY, dt, fall < -0.1 ? 0.12 : 0.2);
    this.fence(); feel.shake(this.out); this.shakeX = this.out.x; this.shakeY = this.out.y;
  }

  /** Slow drift along the home valley behind the title. */
  title(time: number): void { this.x = this.home.x + Math.sin(time * 0.045) * 14; this.y = this.home.y + 4.2 + Math.sin(time * 0.071) * 0.7; this.zoom = 1; this.shakeX = this.shakeY = 0; this.fence(); }

  private fence(): void { const w = this.world; if (!w) return; const hw = this.halfW * this.zoom, hh = this.halfH * this.zoom; this.x = clamp(this.x, hw + 1, w.w - hw - 1); this.y = clamp(this.y, hh + 1, w.h + 6); }
}
