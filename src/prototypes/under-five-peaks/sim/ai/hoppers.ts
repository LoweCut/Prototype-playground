/** Squat, then leap: frog and spiderling. */
import type { Foe, State } from '../../types';
import { FOES } from '../../data/foes';
import { begin, clamp, face, lead, mayStrike, mind, rnd, run, sense, touch, toRecover, wits } from './common';
import { settle, walk, wander } from './gait';

/** The leap itself, shared: lands where the hero was when it left the ground. */
function leap(s: State, f: Foe, dt: number, up: number, most: number): boolean {
  const e = run(s, f, dt), a = f.action;
  if (e === 1) { f.vy = up; f.vx = clamp(sense.dx / ((2 * up) / 62), -most, most); face(f, f.vx); }
  if (a?.phase === 'active') { touch(s, f, 1); if (f.grounded && a.k > 0.08) toRecover(f); }
  settle(s, f, dt, 40);
  return e === 3;
}

export function frog(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 1.1;
  if (f.action) { if (leap(s, f, dt, 17 * Math.sqrt(scale), 10)) { m.cool = rnd(s, 0.7, 1.4); m.hop = rnd(s, 0.3, 0.6); } return; }
  const up = wits(s, f, dt);
  if (up && f.grounded && sense.dist < 6 && Math.abs(sense.dy) < 4 && mayStrike(f)) { face(f); return begin(s, f, 'leap', 'leap', 0.45, 1.3, 0.38, f.facing > 0 ? 0 : Math.PI, 5); }
  m.hop -= dt;
  if (f.grounded && m.hop <= 0 && m.pause <= 0) {
    const calm = !up;
    if (calm) { const to = lead(s, f); if (to) f.facing = to < 0 ? -1 : 1; else if (s.random() < 0.35) f.facing = f.facing > 0 ? -1 : 1; m.dir = f.facing; m.hop = to ? rnd(s, 0.8, 1.9) : rnd(s, 1.6, 4); }
    else { m.dir = sense.shy || (sense.dx < 0 ? -1 : 1); m.hop = rnd(s, 0.35, 0.7); f.facing = m.dir < 0 ? -1 : 1; }
    // No ground gained since the last hop: jump higher each time, then try the other way.
    m.tries = Math.abs(f.x - m.px) < 0.6 ? m.tries + 1 : 0; m.px = f.x;
    if (m.tries > 5) { m.tries = 0; f.facing = f.facing > 0 ? -1 : 1; m.dir = f.facing; }
    f.vy = (calm ? 9 : 13) + Math.min(4, m.tries) * 4.5; f.vx = m.dir * (!calm ? FOES.frog.speed : m.roam ? 4 : 2.5);
  } else if (!f.grounded && m.dir && f.vx * m.dir < 2.5 && f.vy > -4 && f.vy < 16) f.vx = m.dir * 2.5;   // over the lip of a ledge
  settle(s, f, dt, 40);
}

export function spiderling(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  if (f.action) { if (leap(s, f, dt, 13, 9)) m.cool = rnd(s, 0.9, 2); return; }
  if (!wits(s, f, dt)) { if (m.pause > 0) settle(s, f, dt); else wander(s, f, dt, 3); return; }
  if (f.grounded && sense.dist < 3.8 && mayStrike(f)) { face(f); return begin(s, f, 'nip', 'leap', 0.36, 0.8, 0.3, f.facing > 0 ? 0 : Math.PI, 3); }
  // Mills about under your feet in little rushes while waiting for a turn.
  m.wait -= dt;
  if (m.wait <= 0) { m.wait = rnd(s, 0.3, 0.8); m.gx = rnd(s, -1, 1) * (m.cool > 0 ? 4 : 1.2); }
  const to = sense.dx + m.gx, dir = Math.abs(to) < 0.6 ? 0 : Math.sign(to);
  walk(s, f, dir, FOES.spiderling.speed, dt); face(f, dir || sense.dx);
}
