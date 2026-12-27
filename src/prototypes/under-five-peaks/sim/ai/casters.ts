/** Kiln imp: lobs coals from a distance and is somewhere else when you arrive. */
import type { Foe, State } from '../../types';
import { FOES } from '../../data/foes';
import { fire } from '../shots';
import { aimAt, begin, clamp, face, footing, mayStrike, midY, mind, rnd, run, sense, wits } from './common';
import { settle, wander } from './gait';
import { stalk } from './walkers';

const COAL_FALL = 26;
/** Somewhere to stand 5-10 tiles from the hero, for a blink. Leaves it in m.gx, m.gy. */
function refuge(s: State, f: Foe): boolean {
  const m = mind(f), w = s.world;
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(sense.x + (s.random() < 0.5 ? -1 : 1) * rnd(s, 5, 10)), top = Math.floor(sense.feet + rnd(s, 0, 5));
    for (let y = top; y > top - 10; y--) {
      if (w.solid(x, y) || w.solid(x, y + 1) || !footing(s, x, y - 1)) continue;
      if (Math.abs(x + 0.5 - f.x) > 3 && w.liquid[y * w.w + x] === 0 && w.sees(x + 0.5, y + 1, sense.x, sense.y)) { m.gx = x + 0.5; m.gy = y; return true; }
      break;
    }
  }
  return false;
}
export function imp(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  if (f.action) {
    const blink = f.action.move === 'blink', e = run(s, f, dt), a = f.action;
    if (e === 1 && blink) {
      s.events.push({ type: 'blast', x: f.x, y: midY(f), r: 0.8, power: 0.12 });
      f.x = m.gx; f.y = m.gy; f.vx = 0; f.vy = 0; face(f, sense.x - f.x);
      s.events.push({ type: 'blast', x: f.x, y: midY(f), r: 0.8, power: 0.12 });
    } else if (e === 1) {
      const ox = f.x + f.facing * 0.4, oy = f.y + f.h, n = f.elite ? 3 : 1;
      for (let i = 0; i < n; i++) {
        // Time in the air grows with distance, so a far throw is a slow one.
        const dx = sense.x + (i - (n - 1) / 2) * 3 - ox, dy = sense.feet + 0.4 - oy, t = clamp(0.55 + Math.abs(dx) * 0.05, 0.6, 1.1);
        fire(s, { kind: 'coal', side: 'foe', x: ox, y: oy, vx: clamp(dx / t, -16, 16), vy: dy / t + COAL_FALL * t / 2, gravity: COAL_FALL, damage: f.damage, owner: f.id });
      }
    }
    if (a?.phase === 'windup' && !blink) { face(f); a.angle = aimAt(f); }
    settle(s, f, dt);
    if (e === 3) { if (blink) { m.hop = rnd(s, 2.6, 4); m.cool = Math.max(m.cool, 0.4); } else m.cool = rnd(s, 1.2, 2.1); }
    return;
  }
  if (!wits(s, f, dt)) { if (m.pause > 0) settle(s, f, dt); else wander(s, f, dt, 1.8); return; }
  m.combo -= dt;
  // Blinking away isn't an attack, so it needs no turn.
  if (m.combo <= 0 && f.grounded && sense.alive && (sense.dist < 3.4 || m.lost > 1.5)) {
    if (refuge(s, f)) { m.combo = rnd(s, 2.8, 4.2); return begin(s, f, 'blink', 'cast', 0.4, 0.06, 0.4, Math.PI / 2, 1); }
    m.combo = 0.8;
  }
  if (m.sees && sense.dist < 13 && sense.dist > 2 && f.grounded && mayStrike(f)) { face(f); return begin(s, f, 'coal', 'throw', 0.6, 0.1, 0.45, aimAt(f), 10); }
  stalk(s, f, 5, 9, FOES.imp.speed, dt);
}
