/** Those with nothing under them: crow, bat, lantern, moth. */
import type { Foe, State } from '../../types';
import { FOES } from '../../data/foes';
import { fire } from '../shots';
import { aimAt, approach, begin, clamp, face, GRAVITY, lead, mayStrike, midY, mind, open, rnd, run, sense, touch, toRecover, turn, wits } from './common';
import { fly, settle } from './gait';
import { moveBody } from '../physics';

const upright = (f: Foe, dt: number, to = 0): void => { f.angle += turn(f.angle, to) * Math.min(1, dt * 10); };
/** Drift about where it is, bobbing. */
function hover(s: State, f: Foe, dt: number, speed: number, ghost = false): void {
  const m = mind(f);
  m.wait -= dt;
  if (m.wait <= 0 || (!m.gx && !m.gy)) {
    m.wait = rnd(s, 1.2, 3); const to = lead(s, f); m.gx = f.x + (to ? to * rnd(s, 4, 9) : rnd(s, -5, 5)); m.gy = midY(f) + rnd(s, -1.5, 1.5) + (to ? clamp(sense.dy, -3, 3) : 0);
    // Not off into the sky, and not down on the floor.
    let under = 0; while (under < 9 && open(s, m.gx, m.gy - under)) under++;
    if (under >= 9) m.gy -= 2; else if (under < 3) m.gy += 2;
    face(f, m.gx - f.x);
  }
  if (m.roam) speed *= 1.6;
  fly(s, f, m.gx, m.gy + Math.sin(s.time * 2.4 + f.id) * 0.5, speed, 10, dt, ghost);
}

/** Hangs up there where you can see it, tips over, and comes straight down the line it showed. */
export function crow(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  upright(f, dt);
  if (f.action) {
    const a = f.action;
    if (a.phase === 'windup') {
      if (a.k < 0.7) { face(f); a.angle = aimAt(f); }
      f.vx = approach(f.vx, -Math.cos(a.angle) * 1.6, 30 * dt); f.vy = approach(f.vy, 1.6, 30 * dt);
    }
    const e = run(s, f, dt);
    if (e === 1) { f.vx = Math.cos(a.angle) * 17; f.vy = Math.sin(a.angle) * 17; }
    if (a.phase === 'active') {
      touch(s, f, 1);
      const c = moveBody(s.world, f, dt);
      if (c.down || c.left || c.right) { toRecover(f, 0.75); f.vx *= 0.3; f.vy = 0; }                       // beak in the ground
      else if (f.y < sense.feet - 1.5 && a.angle < 0) toRecover(f, 0.3);
    } else if (a.phase === 'recover') { f.vx *= Math.exp(-5 * dt); f.vy = f.grounded ? -1 : approach(f.vy, 3, 40 * dt); moveBody(s.world, f, dt); } else moveBody(s.world, f, dt);
    if (e === 3) { m.cool = rnd(s, 1, 1.9); m.dir = s.random() < 0.5 ? -1 : 1; f.vy = 5; }
    return;
  }
  if (!wits(s, f, dt)) { if (m.pause > 0) { f.vx *= 0.9; f.vy *= 0.9; moveBody(s.world, f, dt); } else hover(s, f, dt, 2.5); return; }
  if (!m.dir) m.dir = sense.dx > 0 ? -1 : 1;
  m.wait -= dt;
  if (m.wait <= 0) { m.wait = rnd(s, 1.5, 3); if (s.random() < 0.4) m.dir = -m.dir; }
  const gx = sense.x + m.dir * 4.5, gy = sense.y + 5 + Math.sin(s.time * 3 + f.id) * 0.4;
  fly(s, f, gx, gy, FOES.crow.speed, 26, dt); face(f);
  if (m.sees && sense.dist < 9.5 && sense.dist > 2.5 && sense.dy < -1 && mayStrike(f)) begin(s, f, 'dive', 'dive', 0.55, 0.75, 0.35, aimAt(f), 9);
  // Under a low roof there's no height to dive from: come straight in instead.
  else if (m.sees && m.cool < -2 && sense.dist < 7 && mayStrike(f)) begin(s, f, 'dive', 'dive', 0.6, 0.5, 0.35, aimAt(f), 7);
}

/** Sleeps upside down. Awake it never flies straight, except for the bite. */
export function bat(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  if (f.action) {
    const a = f.action;
    upright(f, dt);
    if (a.phase === 'windup') { if (a.k < 0.6) { face(f); a.angle = aimAt(f); } f.vx = approach(f.vx, 0, 50 * dt); f.vy = approach(f.vy, 1, 50 * dt); }
    const e = run(s, f, dt);
    if (e === 1) { f.vx = Math.cos(a.angle) * 13; f.vy = Math.sin(a.angle) * 13; }
    if (a.phase === 'active') touch(s, f, 1);
    if (a.phase === 'recover') { f.vx *= Math.exp(-4 * dt); f.vy = approach(f.vy, 4, 30 * dt); }
    const c = moveBody(s.world, f, dt);
    if (a.phase === 'active' && (c.left || c.right || c.down || c.up)) toRecover(f, 0.5);
    if (e === 3) m.cool = rnd(s, 0.9, 1.8);
    return;
  }
  const up = wits(s, f, dt);
  if (!up) {
    if (m.pause > 0) { f.vx *= 0.9; f.vy = approach(f.vy, -3, 20 * dt); upright(f, dt); moveBody(s.world, f, dt); return; }
    // One that has come looking doesn't sleep long.
    if (m.roam && f.time > 7) { upright(f, dt); hover(s, f, dt, 3.5); return; }
    // Find a roof and hang from it.
    if (!open(s, f.x, f.y + f.h + 0.15)) { f.vx = 0; f.vy = 0; upright(f, dt, Math.PI); return; }
    upright(f, dt);
    let roof = 1; while (roof < 12 && open(s, f.x, f.y + f.h + roof)) roof++;
    if (roof < 12) fly(s, f, f.x, f.y + f.h + roof + 1, 4, 20, dt); else hover(s, f, dt, 3);
    return;
  }
  upright(f, dt);
  m.wait -= dt;
  if (m.wait <= 0) { m.wait = rnd(s, 0.22, 0.5); m.gx = rnd(s, -4.5, 4.5); m.gy = rnd(s, -0.5, 4); }
  fly(s, f, sense.x + m.gx, sense.y + m.gy, FOES.bat.speed, 38, dt); face(f, f.vx);
  if (m.sees && sense.dist < 5.5 && sense.dist > 1.2 && mayStrike(f)) begin(s, f, 'bite', 'dive', 0.38, 0.42, 0.4, aimAt(f), 5);
}

/** Comes through the walls, slowly. Stops to breathe on its wick, and sends the sparks after you. */
export function lantern(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  f.angle = clamp(-f.vx * 0.05, -0.3, 0.3);
  // Dawn sends the surface ones off, up and out.
  if (!s.night && f.y > (s.world.surface[Math.max(0, Math.min(s.world.w - 1, Math.floor(f.x)))] ?? 0) - 6) { f.action = null; f.state = 'move'; f.vy = approach(f.vy, 6, 8 * dt); f.vx *= 0.98; moveBody(s.world, f, dt, { ghost: true }); m.away += dt * 5; return; }
  if (f.action) {
    const e = run(s, f, dt), a = f.action;
    if (a && a.phase === 'windup') { face(f); a.angle = aimAt(f); }
    if (e === 1 && a) {
      const n = f.elite ? 3 : 1;
      for (let i = 0; i < n; i++) { const g = a.angle + (i - (n - 1) / 2) * 0.35; fire(s, { kind: 'emberling', side: 'foe', x: f.x + Math.cos(g) * 0.7, y: midY(f) + Math.sin(g) * 0.7, vx: Math.cos(g) * 6.5, vy: Math.sin(g) * 6.5, damage: f.damage, owner: f.id }); }
      f.vx = -Math.cos(a.angle) * 2.5; f.vy = -Math.sin(a.angle) * 2.5;
    }
    f.vx *= Math.exp(-3 * dt); f.vy *= Math.exp(-3 * dt);
    moveBody(s.world, f, dt, { ghost: true });
    if (e === 3) m.cool = rnd(s, 1.6, 2.8);
    return;
  }
  if (!wits(s, f, dt, true)) return hover(s, f, dt, 1.2, true);
  if (!m.dir) m.dir = sense.dx > 0 ? -1 : 1;
  const gx = sense.x + m.dir * 5, gy = sense.y + 2.4 + Math.sin(s.time * 1.7 + f.id) * 0.8;
  fly(s, f, gx, gy, FOES.lantern.speed, 6, dt, true); face(f);
  // It will not cast from inside a wall, nor at someone behind one.
  if (sense.dist < 9 && mayStrike(f) && open(s, f.x, midY(f)) && s.world.sees(f.x, midY(f), sense.x, sense.y)) begin(s, f, 'ember', 'cast', 0.7, 0.15, 0.55, aimAt(f), 9);
}

/** Drifts over and shakes itself out. The dust slows more than it hurts. */
export function moth(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  f.angle = clamp(-f.vx * 0.06, -0.35, 0.35);
  if (f.action) {
    const e = run(s, f, dt), a = f.action;
    if (e === 1) for (let i = 0; i < (f.elite ? 7 : 4); i++) fire(s, { kind: 'dust', side: 'foe', x: f.x + rnd(s, -0.9, 0.9), y: f.y, vx: rnd(s, -2.4, 2.4) + f.vx * 0.4, vy: rnd(s, -1.5, 0.5), damage: f.damage * 0.75, owner: f.id });
    f.vx *= Math.exp(-4 * dt); f.vy = approach(f.vy, a?.phase === 'windup' ? 1.4 : 0, 20 * dt);
    moveBody(s.world, f, dt);
    if (e === 3) { m.cool = rnd(s, 1.4, 2.4); m.dir = s.random() < 0.5 ? -1 : 1; }
    return;
  }
  if (!wits(s, f, dt)) { if (m.pause > 0) { f.vx *= 0.9; f.vy *= 0.9; moveBody(s.world, f, dt); } else hover(s, f, dt, 1.8); return; }
  // Between sheddings it swings off to one side and comes back over.
  const aside = m.cool > 0 ? (m.dir || 1) * 5 : 0;
  fly(s, f, sense.x + aside, sense.y + 3.4 + Math.sin(s.time * 5 + f.id) * 0.7, FOES.moth.speed, 16, dt); face(f);
  if (m.sees && Math.abs(sense.dx) < 2 && sense.dy < -1.2 && sense.dist < 7 && mayStrike(f)) return begin(s, f, 'shed', 'cast', 0.6, 0.12, 0.5, -Math.PI / 2, 5);
  // No headroom: bumble into them.
  if (m.sees && m.cool < -2.5 && sense.dist < 4 && mayStrike(f)) begin(s, f, 'shed', 'cast', 0.6, 0.12, 0.5, -Math.PI / 2, 5);
}
/** A flyer knocked silly drops. */
export const tumble = (s: State, f: Foe, dt: number): void => { if (f.kind === 'lantern') { f.vx *= Math.exp(-3 * dt); f.vy *= Math.exp(-3 * dt); moveBody(s.world, f, dt, { ghost: true }); } else { f.vy += GRAVITY * 0.65 * dt; settle(s, f, dt, 40); } };
