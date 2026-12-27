/** Getting about: on foot over steps, gaps and walls, and on the wing round corners. */
import type { Foe, State } from '../../types';
import { hitThing } from '../dig';
import { moveBody, type Contact } from '../physics';
import { approach, footing, GRAVITY, lead, midY, mind, rnd, sense, webbed } from './common';

const leapSpeed = (height: number): number => Math.sqrt(2 * GRAVITY * height);

/** Falls, slides and collides, without choosing to go anywhere. */
export function settle(s: State, f: Foe, dt: number, friction = 26): Contact {
  if (f.grounded) f.vx = approach(f.vx, 0, friction * dt);
  fall(f, dt);
  return moveBody(s.world, f, dt);
}
function fall(f: Foe, dt: number): void {
  if (f.inLiquid) { f.vy = approach(f.vy, sense.dy > 0.5 ? 5 : -2.5, 40 * dt); f.vx *= Math.exp(-2 * dt); }
  else f.vy = Math.max(-34, f.vy - GRAVITY * dt);
}
/** How many tiles up the ground rises just ahead: 0 flat or falling, 9 a wall. */
function rise(s: State, x: number, foot: number, tall: number): number {
  for (let r = 0; r < 9; r++) {
    let clear = true;
    for (let j = 0; j < tall && clear; j++) clear = !s.world.solid(x, foot + r + j);
    if (clear) return r;
  }
  return 9;
}

/**
 * Walk one step towards `dir`. When `bold` it climbs walls up to four tiles (eight once it has been stuck a while), jumps gaps, drops off ledges and batters
 * doors at night; otherwise it turns back from all of that. Returns true if it can't go on that way.
 */
export function walk(s: State, f: Foe, dir: number, speed: number, dt: number, bold = true): boolean {
  const m = mind(f), w = s.world;
  if (sense.shy && !f.elite) { dir = sense.shy; bold = false; }
  if (bold && m.pace > 0) { m.pace -= dt; dir = m.paceDir; speed *= 0.5; bold = false; }
  m.hop -= dt;
  speed *= webbed(f);
  let blocked = false, want = dir * speed, drop = false;
  if (f.grounded && dir !== 0) {
    const foot = Math.floor(f.y + 0.05), ahead = Math.floor(f.x + dir * (f.w / 2 + 0.3 + Math.abs(f.vx) * 0.03)), tall = Math.ceil(f.h);
    const r = rise(s, ahead, foot, tall);
    if (r >= 2) {
      const door = w.thing(ahead, foot);
      if (door?.kind === 'door' && !door.open) {
        blocked = true; want = 0;
        // Doors hold for a while. By day nobody bothers.
        if (bold && s.night) knock(s, f, door.id, dt);
      } else if (bold && r <= (m.tries > 0 ? 8 : 4) && rise(s, Math.floor(f.x), foot + 1, tall + r - 1) === 0) {
        if (m.hop <= 0) { f.vy = leapSpeed(r + 0.7); f.vx = dir * Math.max(3, speed * 0.6); m.hop = 0.5; m.tries = 0; }
      } else { blocked = true; want = 0; }
    } else if (r === 0 && !footing(s, ahead, foot - 1) && !footing(s, ahead, foot - 2)) {
      const far = bold ? landing(s, f, dir, foot, tall) : 0;
      if (far && m.hop <= 0 && sense.feet > f.y - 3) {
        const up = 13.5;
        f.vy = up; f.vx = dir * Math.min(11, (far + 0.4) / ((2 * up) / GRAVITY)); m.hop = 0.5;
      } else if (!far) {
        let deep = 3;
        while (deep < 13 && !footing(s, ahead, foot - deep)) deep++;
        if (!bold ? deep > 3 : deep > 12 && sense.feet > f.y - 4) { blocked = true; want = 0; }
      }
    }
  }
  if (f.grounded && bold && m.hop <= 0 && Math.abs(sense.dx) < 4) {
    // The hero is on a ledge above or a floor below.
    if (sense.feet > f.y + 2.2 && sense.feet < f.y + 6) { f.vy = leapSpeed(Math.min(5.4, sense.feet - f.y + 0.8)); m.hop = rnd(s, 1.1, 1.8); }
    else if (sense.feet < f.y - 1.5 && w.platform(Math.floor(f.x), Math.floor(f.y - 0.05))) { drop = true; m.hop = 0.5; }
  }
  if (f.grounded) f.vx = approach(f.vx, want, (Math.abs(want) < Math.abs(f.vx) ? 45 : 32) * dt);
  else if (dir !== 0 && f.vx * dir < speed) f.vx = approach(f.vx, want, 30 * dt);
  fall(f, dt);
  moveBody(w, f, dt, { drop, stepUp: true });
  if (bold && dir !== 0) {
    m.sample += dt;
    if (m.sample > 0.5) {
      m.stuck = Math.abs(f.x - m.px) < 0.35 ? m.stuck + m.sample : 0; m.sample = 0; m.px = f.x;
      // Getting nowhere: walk it off instead of rubbing against the wall.
      if (m.stuck > 1.4) { m.stuck = 0; m.tries++; m.pace = rnd(s, 1, 2.2); m.paceDir = s.random() < 0.6 ? -dir : 0; }
    }
  }
  return blocked;
}
function landing(s: State, f: Foe, dir: number, foot: number, tall: number): number {
  for (let d = 2; d <= 6; d++) {
    const x = Math.floor(f.x + dir * (f.w / 2 + d));
    for (let y = foot + 2; y >= foot - 3; y--) if (footing(s, x, y - 1) && rise(s, x, y, tall) === 0) return d;
  }
  return 0;
}
function knock(s: State, f: Foe, door: number, dt: number): void {
  const m = mind(f), thing = s.world.things.get(door);
  m.wait -= dt; m.stuck = 0;
  if (!thing || m.wait > 0) return;
  m.wait = rnd(s, 1, 1.5);
  s.events.push({ type: 'swing', who: f.id, move: 'knock', anim: 'slashA', x: f.x, y: midY(f), angle: f.facing > 0 ? 0 : Math.PI, reach: 1, charge: 0 });
  hitThing(s, thing, 6);
}

/** Nothing on its mind: stroll, stop, look the other way. Roamers' strolls are longer and lead towards the hero. */
export function wander(s: State, f: Foe, dt: number, speed: number): void {
  const m = mind(f);
  m.wait -= dt;
  if (m.wait <= 0) {
    const to = lead(s, f);
    if (m.dir !== 0 || s.random() < (to ? 0.1 : 0.35)) { m.dir = 0; m.wait = rnd(s, 1, 3) * (to ? 0.4 : 1); if (s.random() < 0.6) f.facing = f.facing > 0 ? -1 : 1; }
    else { m.dir = to || (s.random() < 0.7 ? f.facing : -f.facing); m.wait = rnd(s, 1, 2.8) * (to ? 1.8 : 1); f.facing = m.dir < 0 ? -1 : 1; }
  }
  const going = m.roam === 1 && m.dir * sense.dx > 0;
  if (walk(s, f, m.dir, going ? speed * 1.7 : speed, dt, going)) { m.dir = 0; m.wait = rnd(s, 0.6, 1.6); f.facing = f.facing > 0 ? -1 : 1; }
}

/** Fly towards a point with a bit of weight, feeling along whatever is in the way. */
export function fly(s: State, f: Foe, gx: number, gy: number, speed: number, accel: number, dt: number, ghost = false): Contact {
  const m = mind(f), cy = midY(f);
  let dx = gx - f.x, dy = gy - cy;
  if (sense.shy) { dx = sense.shy * 6; dy = 2; }
  const d = Math.hypot(dx, dy) || 1, v = Math.min(speed, d * 3) * webbed(f);
  let vx = (dx / d) * v, vy = (dy / d) * v;
  if (m.avoid > 0) { m.avoid -= dt; vx = m.ax * speed; vy = m.ay * speed; }
  f.vx = approach(f.vx, vx, accel * dt); f.vy = approach(f.vy, vy, accel * dt);
  const c = moveBody(s.world, f, dt, ghost ? { ghost: true } : undefined);
  if (!ghost && d > 1.5 && m.avoid <= 0) {
    if (c.left || c.right) {
      m.avoid = rnd(s, 0.35, 0.7); m.ax = 0;
      m.ay = Math.abs(dy) > 1 && s.random() < 0.7 ? Math.sign(dy) : s.random() < 0.6 ? 1 : -1;
    } else if (c.up || c.down) { m.avoid = rnd(s, 0.3, 0.6); m.ay = c.up ? -0.15 : 0.15; m.ax = Math.abs(dx) > 1 && s.random() < 0.75 ? Math.sign(dx) : s.random() < 0.5 ? 1 : -1; }
  }
  return c;
}
