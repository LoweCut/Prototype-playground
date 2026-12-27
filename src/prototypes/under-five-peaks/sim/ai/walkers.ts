/** Those who come on foot: rat, wolf, archer, ox, mantis, golem. */
import type { Foe, State } from '../../types';
import { FOES } from '../../data/foes';
import { moveBody } from '../physics';
import { addZone, fire } from '../shots';
import { aimAt, begin, blow, clamp, face, finish, GRAVITY, mayStrike, midY, mind, rnd, run, sense, toRecover, touch, turn, wits } from './common';
import { settle, walk, wander } from './gait';

const SPEED = (f: Foe): number => FOES[f.kind].speed;
const forward = (f: Foe): number => f.facing > 0 ? 0 : Math.PI;
/** A blow aimed at the hero, but only so far up or down. */
const swingAngle = (f: Foe): number => { const a = aimAt(f), lean = clamp(turn(forward(f), a), -0.7, 0.7); return forward(f) + lean; };

/** Stay between `near` and `far` from the target, without dithering at the edges. */
export function stalk(s: State, f: Foe, near: number, far: number, speed: number, dt: number): void {
  const m = mind(f), d = Math.abs(sense.dx), toward = sense.dx < 0 ? -1 : 1, mid = (near + far) / 2;
  if (d > far) m.dir = 1; else if (d < near) m.dir = -1; else if ((m.dir > 0 && d < mid) || (m.dir < 0 && d > mid)) m.dir = 0;
  // Out of reach overhead: walk under and wait, don't twitch.
  const stopped = walk(s, f, m.dir * toward, m.dir < 0 ? speed * 0.75 : speed, dt);
  if (stopped && m.dir < 0) m.dir = 0;
  if (m.pace > 0 && m.paceDir) f.facing = m.paceDir < 0 ? -1 : 1; else face(f);
}
/** Waiting for a turn: each keeps its own distance so they don't stack up. */
const ring = (f: Foe): number => 2.6 + (f.id % 4) * 0.8;
const rest = (s: State, f: Foe, dt: number, stroll = 0.35): void => { if (mind(f).pause > 0) { face(f); settle(s, f, dt); } else wander(s, f, dt, SPEED(f) * stroll); };
const level = (f: Foe, up = 2.4): boolean => Math.abs(sense.feet - f.y) < up;

export function stagger(f: Foe, seconds: number): void { f.action = null; f.state = 'stagger'; f.time = 0; f.length = seconds; }

export function rat(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 1.7;
  if (f.action) {
    const e = run(s, f, dt);
    if (e === 1) f.vx = f.facing * 8;
    if (f.action?.phase === 'active') blow(s, f, 1, f.action.reach, f.action.angle, 0.9);
    settle(s, f, dt, 30);
    if (e === 3) { m.cool = rnd(s, 0.8, 1.6); if (s.random() < 0.4 && f.grounded) { f.vy = 13; f.vx = -f.facing * 7; } }
    return;
  }
  if (!wits(s, f, dt)) return rest(s, f, dt);
  if (sense.dist < 2.3 * scale && f.grounded && mayStrike(f)) { face(f); return begin(s, f, 'cleave', 'slashA', 0.42, 0.13, 0.5, swingAngle(f), 1.9 * scale); }
  if (m.cool <= 0.2) stalk(s, f, 0.8, 1.7 * scale, SPEED(f), dt); else stalk(s, f, ring(f), ring(f) + 1.4, SPEED(f) * 0.8, dt);
}

export function wolf(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 2.1;
  if (f.action) {
    const pounce = f.action.move === 'pounce', e = run(s, f, dt), a = f.action;
    if (e === 1) {
      if (pounce) { f.vy = 16; f.vx = clamp(sense.dx / 0.5, -14, 14); face(f, f.vx); } else f.vx = f.facing * 9;
    }
    if (a?.phase === 'active') {
      if (pounce) { touch(s, f, 1.1); if (f.grounded && a.k > 0.15) toRecover(f); } else blow(s, f, 1, a.reach, a.angle, 0.9);
    }
    settle(s, f, dt, 30);
    if (e === 3) m.cool = rnd(s, 0.7, 1.4);
    return;
  }
  if (!wits(s, f, dt)) return rest(s, f, dt, 0.28);
  if (f.grounded && mayStrike(f)) {
    const d = Math.abs(sense.dx);
    if (sense.dist < 2.5 * scale) { face(f); return begin(s, f, 'sabre', 'slashA', 0.38, 0.12, 0.45, swingAngle(f), 2.2 * scale); }
    if (d > 3.6 && d < 6.6 && m.sees && Math.abs(sense.dy) < 3 && s.random() < dt * 5) { face(f); return begin(s, f, 'pounce', 'leap', 0.45, 0.9, 0.42, forward(f), 6); }
  }
  if (m.cool <= 0.15) stalk(s, f, 0.8, 1.9 * scale, SPEED(f), dt); else stalk(s, f, ring(f) + 1.2, ring(f) + 3, SPEED(f) * 0.7, dt);
}

export function archer(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  if (f.action) {
    const a = f.action, ox = f.x + f.facing * 0.4, oy = f.y + f.h * 0.62;
    // The line follows you, then holds still: that is the moment to move.
    if (a.phase === 'windup' && a.k < 0.65) { face(f); a.angle += clamp(turn(a.angle, Math.atan2(sense.y - oy, sense.x - ox)), -4 * dt, 4 * dt); }
    const e = run(s, f, dt);
    if (e === 1) {
      fire(s, { kind: 'arrow', side: 'foe', x: ox, y: oy, vx: Math.cos(a.angle) * 21, vy: Math.sin(a.angle) * 21, damage: f.damage, owner: f.id });
      f.vx = -f.facing * 3;
    }
    settle(s, f, dt);
    if (e === 3) m.cool = rnd(s, 1.3, 2.3);
    return;
  }
  if (!wits(s, f, dt)) return rest(s, f, dt);
  if (sense.dist < 3 && f.grounded && m.hop <= 0) { face(f); f.vy = 14; f.vx = -f.facing * 9; m.hop = 1.8; }
  if (m.sees && sense.dist > 2.5 && f.grounded && mayStrike(f)) { face(f); return begin(s, f, 'arrow', 'shoot', 0.8, 0.12, 0.5, aimAt(f), 16); }
  if (m.sees) stalk(s, f, 6, 11, SPEED(f), dt); else stalk(s, f, 1, 3, SPEED(f), dt);
}

/** Overhead slam for the big ones: the weapon hurts most, the ground passes on the rest. */
function slam(s: State, f: Foe, far: number): void {
  const x = f.x + f.facing * f.w * 0.85;
  s.events.push({ type: 'blast', x, y: f.y, r: 1.6, power: 0.45 });
  addZone(s, { kind: 'shock', side: 'foe', x, y: f.y, r: far, life: far / 11, damage: f.damage * 0.55 });
}
/** Head down and run until the time is up or a wall ends it. True while running. */
function bowl(s: State, f: Foe, speed: number, dt: number): void {
  f.vx = f.facing * speed; f.vy -= GRAVITY * dt;
  const c = moveBody(s.world, f, dt, { stepUp: true });
  touch(s, f, 1);
  if (f.facing > 0 ? c.right : c.left) {
    s.events.push({ type: 'blast', x: f.x + f.facing * f.w * 0.5, y: midY(f), r: 1.2, power: 0.35 });
    f.vx = -f.facing * 3; stagger(f, 1.3); mind(f).cool = 1;
  }
}

export function ox(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 3;
  if (f.action) {
    const charge = f.action.move === 'charge', e = run(s, f, dt), a = f.action;
    if (e === 1 && !charge) slam(s, f, 4.5);
    if (a?.phase === 'active') { if (charge) return bowl(s, f, 10.5, dt); blow(s, f, 1, a.reach, a.angle, 1); }
    settle(s, f, dt, 18);
    if (e === 3) m.cool = rnd(s, 1, 1.8);
    return;
  }
  if (!wits(s, f, dt)) return rest(s, f, dt, 0.4);
  const d = Math.abs(sense.dx);
  if (f.grounded && mayStrike(f)) {
    if (d < 2.9 * scale && level(f, 3.4)) { face(f); return begin(s, f, 'slam', 'slam', 0.8, 0.15, 0.95, forward(f), 3 * scale); }
    if (d > 5.5 && d < 11 && level(f, 1.6) && m.sees && s.random() < dt * 1.2) { face(f); return begin(s, f, 'charge', 'charge', 0.75, 1.05, 0.7, forward(f), 11); }
  }
  stalk(s, f, 0.6, 2.2 * scale, SPEED(f), dt);
}

export function golem(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 2.9, loose = f.armoured ? 1 : 1.5;
  if (f.action) {
    const slams = f.action.move === 'slam', e = run(s, f, dt), a = f.action;
    if (e === 1) { if (slams) slam(s, f, 6); else f.vx = f.facing * 6; }
    if (a?.phase === 'active') blow(s, f, slams ? 1 : 0.8, a.reach, a.angle, 1);
    settle(s, f, dt, 18);
    if (e === 3) m.cool = rnd(s, 0.8, 1.5) / loose;
    return;
  }
  // Until it notices you it is a statue, and stands like one.
  if (!wits(s, f, dt)) { settle(s, f, dt); return; }
  if (f.grounded && Math.abs(sense.dx) < 2.8 * scale && level(f, 3.4) && mayStrike(f)) {
    face(f);
    if (!f.armoured && s.random() < 0.55) return begin(s, f, 'backhand', 'slashA', 0.5, 0.14, 0.55, forward(f), 2.9 * scale);
    return begin(s, f, 'slam', 'slam', 0.75, 0.15, 0.9, forward(f), 3 * scale);
  }
  stalk(s, f, 0.6, 2.2 * scale, SPEED(f) * loose, dt);
}

export const guarding = (f: Foe): boolean => f.action?.move === 'guard';
/** Guards from the front. Go round, wait for the swing, or break the guard with a heavy. */
export function mantis(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 2.6;
  if (f.action && !guarding(f)) {
    const second = f.action.move === 'reap', e = run(s, f, dt), a = f.action;
    if (e === 1) f.vx = f.facing * (second ? 10 : 8);
    if (a?.phase === 'active') blow(s, f, second ? 1 : 0.8, a.reach, a.angle, 0.95);
    if (e === 2 && !second && sense.alive) { face(f); begin(s, f, 'reap', 'slashB', 0.36, 0.14, 0.85, swingAngle(f), 2.9 * scale); }
    settle(s, f, dt, 34);
    if (e === 3) { m.cool = rnd(s, 0.8, 1.5); m.wait = 0.35; }
    return;
  }
  if (!wits(s, f, dt)) { if (f.action) finish(f); return rest(s, f, dt, 0.3); }
  m.wait -= dt;
  if (!f.action && m.wait <= 0) { f.action = { move: 'guard', anim: 'guard', phase: 'active', k: 0, duration: 1, angle: forward(f), charge: 0, reach: 0 }; f.state = 'move'; }
  const facing = f.facing;
  if (f.grounded && sense.dist < 2.9 * scale && mayStrike(f) && Math.sign(sense.dx) === facing) return begin(s, f, 'snip', 'slashA', 0.45, 0.13, 0.4, swingAngle(f), 2.6 * scale);
  if (m.cool <= 0.2) stalk(s, f, 1, 2.2 * scale, SPEED(f), dt); else stalk(s, f, 3, 4.6, SPEED(f) * 0.6, dt);
  // It turns late, so its back can be reached.
  if (f.facing !== facing) { m.gx += dt; if (m.gx < 0.4) f.facing = facing; else m.gx = 0; } else m.gx = 0;
  if (f.action) { f.action.angle = forward(f); f.action.k = Math.min(1, f.action.k + dt * 6); }
}
