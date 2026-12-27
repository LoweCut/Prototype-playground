/** Spider (any surface) and worm (no surface at all). */
import type { Foe, State } from '../../types';
import { FOES } from '../../data/foes';
import { moveBody } from '../physics';
import { fire } from '../shots';
import { aimAt, begin, blow, clamp, face, footing, GRAVITY, lead, mayStrike, midY, mind, open, rnd, run, sense, touch, toRecover, turn, wits, type Mind } from './common';
import { settle } from './gait';

// ---------------------------------------------------------------- spider
/** Take hold of the nearest surface, if one is in reach. */
function cling(s: State, f: Foe, m: Mind): boolean {
  const x = f.x, y = midY(f), r = f.h / 2 + 0.35, side = f.w / 2 + 0.25;
  if (!open(s, x, y)) return false;
  if (!open(s, x, y - r)) { m.nx = 0; m.ny = 1; } else if (!open(s, x, y + r)) { m.nx = 0; m.ny = -1; }
  else if (f.grounded && !open(s, x - f.w * 0.45, y - r)) { m.nx = 0; m.ny = 1; m.loose = 0; m.cx = x - f.w * 0.45; m.cy = y; return true; }       // perched on an edge
  else if (f.grounded && !open(s, x + f.w * 0.45, y - r)) { m.nx = 0; m.ny = 1; m.loose = 0; m.cx = x + f.w * 0.45; m.cy = y; return true; }
  else if (!open(s, x - side, y)) { m.nx = 1; m.ny = 0; } else if (!open(s, x + side, y)) { m.nx = -1; m.ny = 0; } else return false;
  m.loose = 0; m.cx = x; m.cy = y;
  return true;
}
function letGo(m: Mind): void { m.loose = 1; m.nx = 0; m.ny = 1; }
/** One step along the surface. `m.dir` 1 = to its right seen from outside the rock. Handles inner and outer corners. */
function crawl(s: State, f: Foe, m: Mind, speed: number, dt: number): void {
  const half = f.h / 2;
  if (!m.cx) { m.cx = f.x; m.cy = midY(f); }
  let x = m.cx, y = m.cy;
  const lag = Math.hypot(x - f.x, y - midY(f)), tx = m.ny * m.dir, ty = -m.nx * m.dir, d = lag > 0.5 ? 0 : speed * dt;
  if (m.dir) {
    if (!open(s, x + tx * (half + 0.1 + d), y + ty * (half + 0.1 + d))) { m.nx = -tx; m.ny = -ty; }            // a wall ahead: onto it
    else {
      x += tx * d; y += ty * d;
      if (open(s, x - m.nx * (half + 0.5) - tx * half * 0.4, y - m.ny * (half + 0.5) - ty * half * 0.4)) {             // the edge: round it
        const cx = x - m.nx * (half + 0.5), cy = y - m.ny * (half + 0.5);
        if (open(s, cx - tx * (half + 0.6), cy - ty * (half + 0.6))) { letGo(m); return; }
        x = cx; y = cy; m.nx = tx; m.ny = ty;
      }
    }
  }
  // Sit exactly on the rock.
  if (m.nx === 0) { const e = Math.floor(y - m.ny * (half + 0.3)) + (m.ny > 0 ? 1 : 0); if (Math.abs(e + m.ny * half - y) < 0.8) y = e + m.ny * half; }
  else { const e = Math.floor(x - m.nx * (half + 0.3)) + (m.nx > 0 ? 1 : 0); if (Math.abs(e + m.nx * half - x) < 0.8) x = e + m.nx * half; }
  const bx = m.ny * m.dir * half * 0.45, by = -m.nx * m.dir * half * 0.45;       // the trailing feet
  if (!open(s, x, y) || open(s, x - m.nx * (half + 0.4) - bx, y - m.ny * (half + 0.4) - by)) { letGo(m); return; }
  m.cx = x; m.cy = y;
  f.vx = (x - f.x) / dt; f.vy = (y - midY(f)) / dt;
  // Corners would otherwise be a jump of a tile.
  const most = speed * 1.4 + 2, v = Math.hypot(f.vx, f.vy);
  if (v > most) { f.vx *= most / v; f.vy *= most / v; }
  f.x += f.vx * dt; f.y += f.vy * dt;
  f.grounded = m.ny > 0;
}
export function spiderFall(s: State, f: Foe, dt: number): void {
  const m = mind(f);
  if (!m.loose) letGo(m);
  settle(s, f, dt, 30);
  f.angle += turn(f.angle, 0) * Math.min(1, dt * 14);
}

/** Its left and right turn with it, so on a ceiling facing 1 looks to the left. */
const eye = (f: Foe, m: Mind): void => face(f, m.ny * sense.dx - m.nx * sense.dy);

export function spider(s: State, f: Foe, dt: number): void {
  const m = mind(f), scale = f.h / 1.1;
  const lean = (): void => { f.angle += turn(f.angle, Math.atan2(m.ny, m.nx) - Math.PI / 2) * Math.min(1, dt * 12); };
  if (f.action) {
    const move = f.action.move, falls = move === 'drop' || move === 'spring', e = run(s, f, dt), a = f.action;
    if (e === 1) {
      if (move === 'web') { const g = a!.angle; fire(s, { kind: 'webspit', side: 'foe', x: f.x + Math.cos(g) * 0.8, y: midY(f) + Math.sin(g) * 0.8, vx: Math.cos(g) * 13, vy: Math.sin(g) * 13 + 1.5, damage: f.damage * 0.6, owner: f.id }); }
      if (move === 'drop') { letGo(m); f.vy = -6; f.vx = clamp(sense.dx * 2, -4, 4); }
      if (move === 'spring') { letGo(m); f.vy = 13; f.vx = clamp(sense.dx / 0.42, -11, 11); }
    }
    if (a?.phase === 'active') {
      if (falls) { touch(s, f, move === 'drop' ? 1.2 : 1); if (f.grounded && a.k > 0.06) toRecover(f); } else if (move === 'nip') blow(s, f, 0.9, a.reach, a.angle, 1.1);
    }
    if (m.loose) spiderFall(s, f, dt); else { f.vx = 0; f.vy = 0; lean(); }
    if (e === 3) { m.cool = rnd(s, 1, 1.9); m.wait = 0; }
    return;
  }
  if (m.loose || (!m.nx && !m.ny)) {
    // Falling: on the way back up a thread when gx is set, else down.
    if (m.gx > 0) {
      m.gx -= dt; f.vx *= Math.exp(-4 * dt); f.vy = 9;
      if (moveBody(s.world, f, dt).up) { m.gx = 0; m.nx = 0; m.ny = -1; m.loose = 0; m.cx = f.x; m.cy = midY(f); }
    } else { spiderFall(s, f, dt); if (f.grounded || (m.launch <= 0 && f.vy < 2)) cling(s, f, m); }
    return;
  }
  const up = wits(s, f, dt);
  m.wait -= dt;
  if (!up) {
    if (m.pause > 0) { f.vx = 0; f.vy = 0; lean(); return; }
    if (m.wait <= 0) { const to = lead(s, f); m.dir = to ? (m.nx ? m.dir || 1 : to * m.ny) : s.random() < 0.45 ? 0 : s.random() < 0.5 ? 1 : -1; m.wait = rnd(s, 0.8, 2.6); }
    crawl(s, f, m, m.roam ? 3.2 : 1.8, dt); lean();
    if (m.dir) f.facing = m.dir < 0 ? -1 : 1;
    return;
  }
  const d = sense.dist, roofed = m.ny < 0;
  if (mayStrike(f) && m.sees) {
    if (!(m.ny > 0) && sense.dy < -2 && Math.abs(sense.dx) < 1.8) { eye(f, m); return begin(s, f, 'drop', 'leap', 0.45, 1.4, 0.6, -Math.PI / 2, 4); }
    if (d < 2.4 * scale) { eye(f, m); return begin(s, f, 'nip', 'bite', 0.4, 0.12, 0.45, aimAt(f), 2 * scale); }
    if (d > 4 && d < 10 && s.random() < dt * 1.6) { eye(f, m); return begin(s, f, 'web', 'shoot', 0.55, 0.12, 0.45, aimAt(f), 9); }
    if (m.ny > 0 && d > 2.6 && d < 5 && sense.dy > -2 && s.random() < dt * 1.6) { eye(f, m); return begin(s, f, 'spring', 'leap', 0.45, 1, 0.45, sense.dx > 0 ? 0 : Math.PI, 4); }
  }
  // Prefers the ceiling: goes up a thread when there's one within reach.
  m.hop -= dt;
  if (m.ny > 0 && m.hop <= 0 && d < 12) {
    m.hop = rnd(s, 3.5, 7);
    let roof = 2; while (roof < 9 && open(s, f.x, midY(f) + roof)) roof++;
    if (roof > 3 && roof < 9) { m.loose = 1; m.gx = 1.6; return; }
  }
  if (m.wait <= 0) {
    // Which way along the rock brings it nearer. Waiting its turn it keeps off a little.
    m.wait = rnd(s, 0.35, 0.6);
    const along = m.ny * sense.dx - m.nx * sense.dy, near = roofed ? 0.5 : m.cool > 0.2 ? 3.5 : 1;
if (m.nx) {
      // On a wall it keeps going the way it was, or it would dither in every hollow. Too far past, and it comes back.
      if (!m.dir) m.dir = Math.sign(along) || 1; else if (Math.abs(sense.dy) > 7 && along * m.dir < 0) m.dir = -m.dir;
    } else m.dir = Math.abs(along) >= near ? Math.sign(along) : m.cool > 0.2 && !roofed ? -Math.sign(along) || 1 : 0;
    if (sense.shy) m.dir = Math.sign(m.ny * sense.shy) || m.dir;
  }
  crawl(s, f, m, FOES.spider.speed, dt); lean();
  if (m.dir) f.facing = m.dir < 0 ? -1 : 1;
}

// ---------------------------------------------------------------- worm
/** Keeps past points about 0.45 tiles apart, head first. */
function drag(f: Foe): void {
  const t = f.trail, y = midY(f), first = t[0];
  if (!first || Math.hypot(first.x - f.x, first.y - y) > 0.45) {
    const p = t.length > 15 ? t.pop()! : { x: 0, y: 0 };
    p.x = f.x; p.y = y; t.unshift(p);
  }
}
function groundUnder(s: State, x: number, y: number): number {
  let ty = Math.floor(y);
  for (let i = 0; i < 14 && !footing(s, Math.floor(x), ty - 1); i++) ty--;
  return ty;
}
/** Swims in rock, falls in air. Comes up where you stand, then lies there a moment, sorry it did. */
export function worm(s: State, f: Foe, dt: number): void {
  const m = mind(f), w = s.world, cy = midY(f), inRock = !open(s, f.x, cy);
  if (f.action) {
    const a = f.action, e = run(s, f, dt);
    if (a.phase === 'windup') {
      // Circles tight under the spot; the ground above shakes.
      f.vx = clamp((m.gx - f.x) * 6, -7, 7); f.vy = clamp((m.gy - 2.2 - cy) * 6, -7, 7);
      f.angle += turn(f.angle, Math.PI / 2) * Math.min(1, dt * 9);
      f.x += f.vx * dt; f.y += f.vy * dt;
    }
    if (e === 1) { f.vy = Math.sqrt(2 * GRAVITY * 0.7 * clamp(sense.y - cy + 2, 4.5, 8)); f.vx = clamp(sense.dx / 0.7, -4.5, 4.5); s.events.push({ type: 'blast', x: m.gx, y: m.gy, r: 1.3, power: 0.35 }); }
    if (a.phase === 'active' && e !== 1) {
      touch(s, f, 1);
      f.vy -= GRAVITY * 0.7 * dt;
      moveBody(w, f, dt, { ghost: true });
      f.angle = Math.atan2(f.vy, f.vx);
      if (f.vy < 0 && !open(s, f.x, f.y + f.h * 0.3)) { toRecover(f); f.vx = 0; f.vy = 0; }
    }
    if (e === 3) { m.cool = rnd(s, 1.6, 2.8); f.state = 'burrow'; }
    drag(f);
    return;
  }
  f.state = inRock ? 'burrow' : 'move';
  const up = wits(s, f, dt, true);
  if (!inRock) {
    f.vy = Math.max(-26, f.vy - GRAVITY * 0.7 * dt); f.vx *= Math.exp(-0.6 * dt);
    if (Math.abs(f.vx) < 2) f.vx += (f.facing * 3 - f.vx) * dt * 2;
  } else {
    let gx: number, gy: number;
    if (up) {
      const floor = groundUnder(s, sense.x, sense.feet + 0.5);
      gx = sense.x + (m.cool > 0 ? Math.cos(s.time * 1.6 + f.id) * 5 : 0); gy = floor - (m.cool > 0 ? 4 : 2.6);
      if (m.cool <= 0 && Math.abs(gx - f.x) < 1.6 && Math.abs(gy - cy) < 2.4 && sense.feet - floor < 4 && mayStrike(f)) {
        m.gx = clamp(sense.x, f.x - 1.5, f.x + 1.5); m.gy = floor;
        begin(s, f, 'erupt', 'leap', 0.65, 1.5, 1.1, Math.PI / 2, 6);
        // The tell belongs at the surface, where it can be seen.
        const tell = s.events[s.events.length - 1]!; if (tell.type === 'tell') { tell.x = m.gx; tell.y = floor; }
        return;
      }
    } else {
      m.wait -= dt;
      if (m.wait <= 0) { m.wait = rnd(s, 1.5, 3.5); m.dir = lead(s, f) ? Math.atan2(sense.dy - 3, sense.dx) + rnd(s, -0.5, 0.5) : rnd(s, -Math.PI, Math.PI); }
      gx = f.x + Math.cos(m.dir) * 5; gy = cy + Math.sin(m.dir) * 3;
      // Stay in the rock: turn back from open air.
      if (open(s, f.x + Math.cos(m.dir) * 1.8, cy + Math.sin(m.dir) * 1.8)) m.dir += 2.4 * dt * 4;
    }
    if (sense.shy) gx = f.x + sense.shy * 6;
    // It steers by turning its head, so it always swims in curves.
    const speed = up ? FOES.worm.speed : m.roam ? 4 : 2.4, want = Math.atan2(gy - cy, gx - f.x);
    const heading = Math.hypot(f.vx, f.vy) > 0.3 ? Math.atan2(f.vy, f.vx) : want, next = heading + clamp(turn(heading, want), -6 * dt, 6 * dt);
    f.vx = Math.cos(next) * speed; f.vy = Math.sin(next) * speed;
  }
  moveBody(w, f, dt, { ghost: true });
  f.angle = Math.atan2(f.vy, f.vx); f.facing = f.vx < 0 ? -1 : 1;
  drag(f);
}
