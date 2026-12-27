/** Five powers from the altars, the boulder's rolling, and the doubles: hair clones that fight and dig, decoys that stand and take it. */
import { POWERS } from '../data/powers';
import { MOVE } from '../data/tune';
import type { PowerId } from '../ids';
import type { Double, Foe, Input, State } from '../types';
import { blastTiles, digTile, digTime, smartDig, tierOf } from './dig';
import { hittable, hurtFoe } from './foes';
import { approach, clamp, deny, fits, mind, owns, SHOULDER, wears } from './mind';
import { moveBody } from './physics';
import { addZone } from './shots';
import { power, weaponOf } from './strikes';

const live = (f: Foe): boolean => hittable(f) && f.health > 0;
export const ROLL_TIME = 6, ROLL_SIZE = 1.7;

export function castPower(s: State, slot: 0 | 1 | 2, input?: Input): boolean {
  const h = s.hero, id = h.powers[slot], m = mind(h);
  if (h.state === 'dead') return false;
  if (h.state === 'boulder') { endBoulder(s); return true; }
  if (!id) { deny(s, h.known.length ? 'No power in that slot' : 'You have no powers yet. Look for ruined altars'); return false; }
  if (h.cooldowns[id] > 0) { deny(s, `${POWERS[id].name} is back in ${Math.ceil(h.cooldowns[id])} s`); return false; }
  const ax = input ? input.aimX - h.x : h.facing * 6, ay = input ? input.aimY - h.y - SHOULDER : 0, d = Math.hypot(ax, ay) || 1;
  h.state = 'cast'; h.time = 0; h.length = 0.32;
  h.action = { move: id, anim: 'cast', phase: 'active', k: 0, duration: 0.32, angle: Math.atan2(ay, ax), charge: 0, reach: 0 };
  h.cooldowns[id] = POWERS[id].cooldown * (owns(s, 'kilntear') ? 0.75 : 1) * (h.focus >= 3 && wears(s, 'emberheir', 3) ? 0.5 : 1);
  if (Math.abs(ax) > 0.3) h.facing = ax > 0 ? 1 : -1;
  let ex = h.x, ey = h.y;
  if (id === 'bind') {
    const r = Math.min(d, 11); ex = h.x + (ax / d) * r; ey = h.y + SHOULDER + (ay / d) * r;
    if (input && !input.precise) { const f = nearest(s, h.x + (ax / d) * 5, h.y, 9); if (f) { ex = f.x; ey = f.y + f.h / 2; } }
    for (const f of s.foes) if (live(f) && Math.hypot(f.x - ex, f.y + f.h / 2 - ey) < 5.5 + f.w / 2) { f.bound = Math.max(f.bound, 4.5); f.vx = f.vy = 0; }
  } else if (id === 'cloudstep') {
    const far = input?.precise ? Math.min(8, d) : 8;
    let bx = h.x, by = h.y;
    // as far as there is room, through anything thinner than the jump; aimed a touch low on foot, the floor mustn't stop it
    for (let r = 0.5; r <= far; r += 0.5) { const x = h.x + (ax / d) * r, y = h.y + Math.max(h.grounded ? 0 : -r, (ay / d) * r) + 0.05; if (s.world.inside(Math.floor(x), Math.floor(y)) && fits(s, x, y, h.w, h.h)) { bx = x; by = y; } }
    s.doubles.push(double(s, 'decoy', h.x, h.y, 4.5));
    h.x = bx; h.y = by; h.vy = Math.max(0, h.vy); h.vx = (ax / d) * 6; h.fallFrom = by; m.wallLock = 0;
    h.buffs.decoyed = 4; h.invulnerable = Math.max(h.invulnerable, 0.45);
    ex = bx; ey = by;
  } else if (id === 'firering') addZone(s, { kind: 'firering', side: 'hero', x: h.x, y: h.y, r: 5.5, life: 12, damage: Math.max(4, power(s) * 0.35) });
  else if (id === 'hairs') for (let i = 0; i < 3; i++) { const x = h.x + (i - 1) * 1.1; s.doubles.push(double(s, 'hair', fits(s, x, h.y, 0.8, 2) ? x : h.x, h.y, 16)); }
  else {
    h.state = 'boulder'; h.length = ROLL_TIME; h.w = h.h = ROLL_SIZE; h.vx = h.facing * 14; m.rollHit.clear();
    if (!fits(s, h.x, h.y, h.w, h.h)) blastTiles(s, h.x, h.y + h.h / 2, 1.5, 9, tierOf(s));
  }
  s.events.push({ type: 'power', power: id, x: ex, y: ey });
  return true;
}
const nearest = (s: State, x: number, y: number, r: number): Foe | null => {
  let best: Foe | null = null;
  for (const f of s.foes) if (live(f)) { const d = Math.hypot(f.x - x, f.y - y); if (d < r) { r = d; best = f; } }
  return best;
};

// ---------------------------------------------------------------- the boulder
export function stepBoulder(s: State, dt: number, input: Input): void {
  const h = s.hero, m = mind(h), tier = tierOf(s), was = h.vx;
  h.action ??= { move: 'boulder', anim: 'charge', phase: 'active', k: 0, duration: h.length, angle: 0, charge: 0, reach: 0 };
  h.action.k = Math.min(1, h.time / h.length);
  h.vx = approach(h.vx, input.moveX * 19, (Math.abs(input.moveX) > 0.2 ? 38 : 7) * dt);
  if (input.jumpPressed && h.grounded) { h.vy = 21; s.events.push({ type: 'jump', x: h.x, y: h.y, air: false }); }
  h.vy = Math.max(-MOVE.maxFall, h.vy - MOVE.gravity * dt);
  const push = input.moveY < -0.5 && h.grounded, fell = h.vy;
  const c = moveBody(s.world, h, dt, { stepUp: true });
  if (Math.abs(h.vx) > 1) h.facing = h.vx > 0 ? 1 : -1;
  // whatever stopped it gives way if it can, and takes some speed as payment
  const side = c.left ? -1 : c.right ? 1 : 0, bump = Math.abs(was);
  if (side && bump > 4) {
    let gone = 0, stuck = 0;
    const x = Math.floor(h.x + side * (h.w / 2 + 0.3));
    for (let y = Math.floor(h.y + 0.05); y <= Math.floor(h.y + h.h - 0.05); y++) if (s.world.solid(x, y)) { if (digTime(s.world.tile(x, y), tier) < Infinity && digTile(s, x, y, 'blast', bump * 0.035, tier)) gone++; if (s.world.solid(x, y)) stuck++; }
    h.vx = stuck ? (gone || bump < 9 ? was * 0.55 : -was * 0.45) : was * 0.93;
    if (bump > 9) s.events.push({ type: 'blast', x: h.x + side * h.w / 2, y: h.y + h.h / 2, r: 1, power: Math.min(1, bump / 26) });
  }
  if ((c.landed > 15) || push) {
    const y = Math.floor(h.y + 0.05) - 1;
    for (let x = Math.floor(h.x - h.w / 2 + 0.05); x <= Math.floor(h.x + h.w / 2 - 0.05); x++) if (digTime(s.world.tile(x, y), tier) < Infinity) digTile(s, x, y, 'blast', push ? dt * 1.6 : -fell * 0.02, tier);
    if (c.landed > 15) s.events.push({ type: 'land', x: h.x, y: h.y, speed: c.landed, tile: c.tile });
  }
  h.fallFrom = h.y;
  const speed = Math.hypot(h.vx, h.vy);
  for (let i = s.foes.length - 1; i >= 0; i--) {
    const f = s.foes[i];
    if (!f || !live(f) || speed < 5 || Math.abs(f.x - h.x) > (f.w + h.w) / 2 || f.y > h.y + h.h || f.y + f.h < h.y || s.time < (m.rollHit.get(f.id) ?? 0)) continue;
    m.rollHit.set(f.id, s.time + 0.4);
    hurtFoe(s, f, { damage: power(s) * (0.6 + speed * 0.09), dx: Math.sign(h.vx) || 1, dy: 0.6, knock: 10 + speed * 0.4, how: 'power', crit: false, heavy: speed > 12 });
    if (f.w > 1.3 && live(f)) h.vx *= 0.5;
  }
  if (h.state === 'boulder' && h.time >= h.length) endBoulder(s);
}
export function endBoulder(s: State): void {
  const h = s.hero;
  h.w = MOVE.heroW; h.h = MOVE.heroH; h.action = null;
  if (!fits(s, h.x, h.y, h.w, h.h)) {
    // stand up where there's room; if there is none, make it
    let ok = false;
    for (const [dx, dy] of [[0, -0.5], [0.4, 0], [-0.4, 0], [0, 0.3], [0.8, 0], [-0.8, 0], [0, -1]] as const) if (fits(s, h.x + dx, h.y + dy, h.w, h.h)) { h.x += dx; h.y += dy; ok = true; break; }
    if (!ok) {
      blastTiles(s, h.x, h.y + 1.4, 1.5, 9, tierOf(s));
      if (!fits(s, h.x, h.y, h.w, h.h)) { h.state = 'boulder'; h.time = 0; h.length = 0.5; h.w = h.h = ROLL_SIZE; return; }
    }
  }
  h.state = 'move'; h.time = 0; h.length = Infinity; h.invulnerable = Math.max(h.invulnerable, 0.3);
}

// ---------------------------------------------------------------- doubles
function double(s: State, kind: Double['kind'], x: number, y: number, life: number): Double {
  const h = s.hero;
  return { id: s.nextId++, kind, life, action: null, look: { ...h.look }, x, y, vx: (s.random() - 0.5) * 8, vy: kind === 'hair' ? 9 : 0, w: 0.8, h: 2.2, facing: h.facing, grounded: false, inLiquid: 0, inWeb: false };
}
const waits = new WeakMap<Double, { strike: number; dig: number; stuck: number }>();
export function stepDoubles(s: State, dt: number): void {
  const h = s.hero, digging = mind(h).digPose > 0;
  for (let i = s.doubles.length - 1; i >= 0; i--) {
    const d = s.doubles[i]!;
    if ((d.life -= dt) <= 0) { s.doubles.splice(i, 1); s.events.push({ type: 'blast', x: d.x, y: d.y + 1, r: 0.8, power: 0.1 }); continue; }
    if (d.action) { const a = d.action; a.k += dt / a.duration; if (a.k >= 1) { if (a.phase === 'active') { a.phase = 'recover'; a.k = 0; a.duration = 0.18; } else d.action = null; } }
    let goal = 0, jump = false;
    if (d.kind === 'hair') {
      let w = waits.get(d); if (!w) waits.set(d, (w = { strike: 0.3 + i * 0.12, dig: i * 0.07, stuck: 0 }));
      w.strike -= dt; w.dig -= dt;
      const f = nearest(s, h.x, h.y, 13);
      if (Math.hypot(d.x - h.x, d.y - h.y) > 16) { d.x = h.x; d.y = h.y; d.vx = d.vy = 0; }
      if (f) {
        const dx = f.x - d.x, dy = f.y + f.h / 2 - d.y - 1.2, near = Math.abs(dx) < 2.3 + f.w / 2 && Math.abs(dy) < 2.4 + f.h / 2;
        goal = Math.abs(dx) > 1.6 + f.w / 2 ? Math.sign(dx) * 11 : 0; jump = dy > 1.8 && Math.abs(dx) < 5;
        if (near && w.strike <= 0) {
          w.strike = 0.45 + s.random() * 0.2; d.facing = dx >= 0 ? 1 : -1;
          const angle = Math.atan2(dy, dx), anim = s.random() < 0.5 ? 'slashA' as const : 'slashB' as const;
          d.action = { move: anim, anim, phase: 'active', k: 0, duration: 0.16, angle, charge: 0, reach: 2.6 };
          s.events.push({ type: 'swing', who: 'double', move: anim, anim, x: d.x, y: d.y + 1.4, angle, reach: 2.6, charge: 0 });
          hurtFoe(s, f, { damage: power(s) * 0.4 * (0.85 + s.random() * 0.3), dx: Math.sign(dx) || 1, dy: 0.25, knock: weaponOf(s).knock * 0.5, how: 'power', crit: false, heavy: false });
        }
      } else {
        if (digging && w.dig <= 0) {
          w.dig = 0.3;
          const at = smartDig(s, Math.cos(h.aim), Math.sin(h.aim), i + 1);
          if (at) {
            d.facing = at.x + 0.5 > d.x ? 1 : -1;
            d.action = { move: 'dig', anim: 'dig', phase: 'active', k: 0, duration: 0.14, angle: Math.atan2(at.y + 0.5 - d.y - SHOULDER, at.x + 0.5 - d.x), charge: 0, reach: 2 };
            digTile(s, at.x, at.y, 'double', 0.2, tierOf(s));
          }
        }
        const dx = h.x - h.facing * (1.5 + i * 0.9) - d.x;
        goal = Math.abs(dx) > 0.8 ? clamp(dx * 4, -11, 11) : 0; jump = h.y - d.y > 1.5 && Math.abs(dx) < 4;
      }
      if (jump && d.grounded) d.vy = 26;
      if (goal && Math.abs(d.vx) < 0.5 && d.grounded) { if ((w.stuck += dt) > 0.12) { d.vy = 24; w.stuck = 0; } } else w.stuck = 0;
    }
    d.vx = approach(d.vx, goal, 60 * dt);
    if (Math.abs(goal) > 0.5 && !d.action) d.facing = goal > 0 ? 1 : -1;
    d.vy = Math.max(-28, d.vy - MOVE.gravity * dt);
    moveBody(s.world, d, dt, { stepUp: true });
  }
}
export function teach(s: State, id: PowerId): void {
  const h = s.hero;
  if (h.known.includes(id)) return;
  h.known.push(id);
  const empty = h.powers.indexOf(null);
  if (empty >= 0) h.powers[empty] = id;
  h.cooldowns[id] = 0;
  s.events.push({ type: 'learn', power: id });
}
