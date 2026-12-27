/** The weapon in hand: light combo, three heavies, and what each of the sixteen does that the others don't. */
import { ITEMS } from '../data/items';
import { MOVE } from '../data/tune';
import { T } from '../ids';
import type { Action, Anim, Foe, HitHow, Input, ShotKind, State, StrikeEffect, WeaponInfo } from '../types';
import { handPick } from './bag';
import { blastTiles, digTile, hitThing, tierOf } from './dig';
import { hittable, hurtFoe } from './foes';
import { clamp, curio, deny, gainFocus, heal, mind, owns, SHOULDER, turn, wears } from './mind';
import { addZone, fire } from './shots';

const COMBO: { anim: Anim; mult: number; half: number; focus: number }[] = [
  { anim: 'slashA', mult: 1, half: 1.15, focus: 0.22 }, { anim: 'slashB', mult: 1, half: 1.15, focus: 0.22 },
  { anim: 'slashC', mult: 1.15, half: 1.25, focus: 0.26 }, { anim: 'spin', mult: 1.5, half: Math.PI, focus: 0.42 },
];
const HEAVY_COST = 20, CHARGE_TIME = 0.6;
const SOFT = new Set<number>([T.dirt, T.grass, T.snow, T.clay, T.sand, T.loess, T.web]);

export const weaponOf = (s: State): WeaponInfo => ITEMS[s.bag.weapon.id].weapon!;
const effect = (s: State): StrikeEffect => weaponOf(s).effect;
/** The Pin is as long as your focus. */
export function reachNow(s: State, points = s.hero.focus): number {
  const w = weaponOf(s);
  return w.effect === 'grow' ? w.reach * (1 + 0.22 * points + (points >= 3 ? 0.7 : 0)) : w.reach;
}
export const power = (s: State): number => weaponOf(s).damage * (1 + s.hero.stats.damage + s.hero.flags * 0.06);
const live = (f: Foe): boolean => hittable(f) && f.health > 0;

// ---------------------------------------------------------------- one blow on one foe
export interface Blow { mult: number; how: HitHow; dx: number; dy: number; knock: number; light?: boolean; heavy?: boolean }
/** Every bonus the hero has goes through here. False if it was turned away. */
export function strikeFoe(s: State, f: Foe, b: Blow): boolean {
  const h = s.hero, m = mind(h), w = weaponOf(s), kind = w.effect;
  let damage = power(s) * b.mult * (0.85 + s.random() * 0.3);
  if (b.heavy && wears(s, 'loesslion', 3)) damage *= 1.3;
  if (owns(s, 'sandseal') && (f.slow > 0 || f.bound > 0 || f.state === 'stagger')) damage *= 1.3;
  if (kind === 'quarry' && f.w >= 1.4) damage *= 1.25;
  const behind = Math.sign(h.x - f.x) === -f.facing && !f.boss, decoyed = (h.buffs.decoyed ?? 0) > 0;
  const crit = decoyed || m.sure > 0 || s.random() < h.stats.crit;
  if (kind === 'backstab' && behind) damage *= 1.7;
  if (crit) damage *= 2;
  const pull = kind === 'pull' ? -0.9 : 1, before = f.health;
  if (!hurtFoe(s, f, { damage, dx: b.dx * pull, dy: b.dy, knock: b.knock, how: b.how, crit, heavy: b.heavy ?? false })) return false;
  if (decoyed) delete h.buffs.decoyed;
  if (m.sure > 0 && !wears(s, 'mantis', 3)) m.sure = 0;
  if (crit && owns(s, 'loomeye')) gainFocus(s, 0.15);
  if (b.light && owns(s, 'loomthread')) heal(s, Math.min(before, damage) * 0.03);
  if (kind === 'burn' || (b.light && (owns(s, 'kilncore') || wears(s, 'emberheir', 2)))) f.burn = Math.max(f.burn, 3);
  if (wears(s, 'hundredrung', 3)) m.poison.set(f.id, { left: 4, tick: m.poison.get(f.id)?.tick ?? 0.5 });
  if (kind === 'slowfifth' && ++m.fifth >= 5) { m.fifth = 0; f.slow = Math.max(f.slow, 3); s.events.push({ type: 'zone', kind: 'sandcloud', x: f.x, y: f.y, r: 1.5 }); }
  if (kind === 'lure') for (const d of s.drops) if (Math.hypot(d.x - h.x, d.y - h.y) < 14) d.magnet = true;
  if (kind === 'thunder' && ++m.third >= 3) { m.third = 0; thunder(s, f, damage * 0.6); }
  if (kind === 'tether') tether(s, f, damage);
  return true;
}
function thunder(s: State, from: Foe, damage: number): void {
  let left = 3;
  s.events.push({ type: 'blast', x: from.x, y: from.y + from.h / 2, r: 1.2, power: 0.4 });
  for (const f of s.foes) {
    if (f === from || !live(f) || left <= 0) continue;
    const dx = f.x - from.x, dy = f.y + f.h / 2 - from.y - from.h / 2, d = Math.hypot(dx, dy);
    if (d > 7 || d < 0.01) continue;
    left--;
    fire(s, { kind: 'spark', side: 'hero', x: from.x + (dx / d) * Math.min(d * 0.5, from.w), y: from.y + from.h / 2 + (dy / d) * Math.min(d * 0.5, from.h / 2), vx: (dx / d) * 34, vy: (dy / d) * 34, damage, life: d / 34 + 0.05, r: 0.5 });
  }
}
function tether(s: State, f: Foe, damage: number): void {
  const m = mind(s.hero), pair = m.tether;
  if (pair && m.tetherLeft > 0 && pair.includes(f.id)) {
    const other = s.foes.find((o) => o.id === (pair[0] === f.id ? pair[1] : pair[0]));
    if (other && live(other)) { m.tetherLeft = 6; hurtFoe(s, other, { damage: damage * 0.6, dx: Math.sign(f.x - other.x), dy: 0.2, knock: 3, how: 'power', crit: false, heavy: false }); return; }
  }
  // the thread goes from this one to the last one hit, or else to whoever is nearest
  let mate: Foe | null = null, near = 9;
  for (const o of s.foes) { if (o === f || !live(o)) continue; const d = Math.hypot(o.x - f.x, o.y - f.y) - (o.id === m.lastHit ? 5 : 0); if (d < near) { near = d; mate = o; } }
  m.lastHit = f.id;
  if (!mate) return;
  m.tether = [f.id, mate.id]; m.tetherLeft = 6;
  const old = s.zones.find((z) => z.id === m.tetherZone);
  if (old) old.life = 0;
  m.tetherZone = addZone(s, { kind: 'thread', side: 'hero', x: f.x, y: f.y + f.h / 2, x2: mate.x, y2: mate.y + mate.h / 2, r: 0.2, life: 30, damage: 0 }).id;
}

// ---------------------------------------------------------------- shapes
/** Nearest point of a foe to the shoulder. */
function gap(s: State, f: Foe): { d: number; a: number; x: number; y: number } {
  const h = s.hero, sx = h.x, sy = h.y + SHOULDER, x = clamp(sx, f.x - f.w / 2, f.x + f.w / 2), y = clamp(sy, f.y, f.y + f.h);
  const mx = f.x, my = f.y + f.h / 2;
  return { d: Math.hypot(x - sx, y - sy), a: Math.atan2(my - sy, mx - sx), x: x === sx && y === sy ? mx : x, y: x === sx && y === sy ? my : y };
}
const open = (s: State, x: number, y: number): boolean => effect(s) === 'bend' || s.world.sees(s.hero.x, s.hero.y + SHOULDER, x, y);
/** Strikes everyone new in the arc. */
function sweep(s: State, angle: number, half: number, reach: number, blow: Omit<Blow, 'dx' | 'dy'>): number {
  const m = mind(s.hero);
  let n = 0;
  for (let i = s.foes.length - 1; i >= 0; i--) {
    const f = s.foes[i];
    if (!f || m.struck.has(f.id) || !live(f)) continue;
    const g = gap(s, f);
    // anyone touching counts wherever they are: a miss at arm's length feels like a bug
    if (g.d > reach || (g.d > 0.8 && Math.abs(turn(g.a - angle)) > half && Math.abs(turn(Math.atan2(g.y - s.hero.y - SHOULDER, g.x - s.hero.x) - angle)) > half) || !(open(s, g.x, g.y) || open(s, f.x, f.y + f.h / 2))) continue;
    m.struck.add(f.id);
    const side = Math.sign(f.x - s.hero.x) || s.hero.facing;
    if (strikeFoe(s, f, { ...blow, dx: side, dy: 0.35 })) n++;
  }
  return n;
}
/** Webs, pots, cocoons and small shots in the way of a swing. Crescents take the ground as well. */
function scythe(s: State, angle: number, half: number, reach: number, heavy: boolean): void {
  const h = s.hero, m = mind(h), g = s.world, sx = h.x, sy = h.y + SHOULDER, digs = effect(s) === 'digs', low = Math.sin(angle) < -0.6, feet = Math.floor(h.y + 0.1);
  const r = Math.ceil(Math.min(reach, 6));
  for (let y = Math.floor(sy) - r; y <= Math.floor(sy) + r; y++) for (let x = Math.floor(sx) - r; x <= Math.floor(sx) + r; x++) {
    const t = g.tile(x, y), thing = g.thing(x, y);
    if (t !== T.web && !thing && !(digs && SOFT.has(t))) continue;
    const dx = x + 0.5 - sx, dy = y + 0.5 - sy, d = Math.hypot(dx, dy);
    if (d > reach + 0.4 || (d > 1 && Math.abs(turn(Math.atan2(dy, dx) - angle)) > half)) continue;
    if (t === T.web) digTile(s, x, y, 'blast', 1, 0);
    else if (thing) {
      if ((thing.kind === 'pot' || thing.kind === 'cocoon' || thing.kind === 'geode') && !m.struck.has(-thing.id)) { m.struck.add(-thing.id); hitThing(s, thing, heavy ? 5 : 2); }
    } else if (d < Math.min(reach, 3.4) && (y >= feet || low || heavy)) digTile(s, x, y, 'blast', heavy ? 0.5 : 0.16, tierOf(s));
  }
}
const BAT: Partial<Record<ShotKind, boolean>> = { arrow: true, emberling: true, webspit: true, coal: true, dust: true, needle: true };
function bat(s: State, angle: number, half: number, reach: number, back: boolean): void {
  const h = s.hero;
  for (const p of s.shots) {
    if (p.side !== 'foe' || !BAT[p.kind]) continue;
    const dx = p.x - h.x, dy = p.y - h.y - SHOULDER, d = Math.hypot(dx, dy);
    if (d > reach + 0.4 || (d > 1 && Math.abs(turn(Math.atan2(dy, dx) - angle)) > half)) continue;
    s.events.push({ type: 'impact', shot: p.kind, x: p.x, y: p.y });
    if (back) { p.side = 'hero'; p.vx *= -1.2; p.vy = Math.abs(p.vy) * 0.4; p.angle = Math.atan2(p.vy, p.vx); p.age = 0; p.damage = Math.max(p.damage, power(s) * 0.7); }
    else p.life = 0;
    gainFocus(s, 0.1);
  }
}

// ---------------------------------------------------------------- aiming
/** Where a blow should go. Without a mouse it leans towards whoever is close. */
export function aimAngle(s: State, input: Input): number {
  const h = s.hero, dx = input.aimX - h.x, dy = input.aimY - h.y - SHOULDER;
  const given = Math.hypot(dx, dy) > 0.35 ? Math.atan2(dy, dx) : h.facing > 0 ? 0 : Math.PI;
  if (input.precise) return given;
  let best = given, score = 1.6;
  for (const f of s.foes) {
    if (!live(f)) continue;
    const g = gap(s, f);
    if (g.d > reachNow(s) + 1.2) continue;
    const off = Math.abs(turn(g.a - given)), v = off * 0.7 + g.d * 0.15;
    if (off < 1.7 && v < score) { score = v; best = g.a; }
  }
  return best;
}
const face = (s: State, a: number): void => { if (Math.abs(Math.cos(a)) > 0.12) s.hero.facing = Math.cos(a) > 0 ? 1 : -1; };
const action = (move: string, anim: Anim, phase: Action['phase'], duration: number, angle: number, reach: number, charge = 0): Action => ({ move, anim, phase, k: 0, duration, angle, charge, reach });
const setState = (s: State, state: 'strike' | 'heavy' | 'move', length: number): void => { const h = s.hero; h.state = state; h.time = 0; h.length = length; if (state === 'move') h.action = null; };
function phase(a: Action, p: Action['phase'], duration: number): void { a.phase = p; a.duration = duration; a.k = 0; }
/** Moves the clock of this phase on. True when it's over. */
function ticks(a: Action, dt: number): boolean { a.k += dt / Math.max(a.duration, 1e-4); if (a.k < 1) return false; a.k = 1; return true; }

// ---------------------------------------------------------------- light combo
export function startLight(s: State, input: Input): void {
  const h = s.hero, m = mind(h), w = weaponOf(s);
  const step = m.comboLeft > 0 ? m.combo : 0, c = COMBO[step]!, angle = aimAngle(s, input), reach = reachNow(s) * (step === 3 ? 1.1 : 1);
  const period = (step === 3 ? 1.4 : 1) / (w.rate * Math.max(0.4, 1 + h.stats.speed) * (curio(s, 'tigersinew') ? 1.2 : 1));
  face(s, angle);
  setState(s, 'strike', period);
  // the wind-up is two frames: the pose answers at once and the blow lands before you'd notice waiting
  h.action = action(c.anim, c.anim, 'windup', Math.min(0.035, period * 0.12), angle, reach);
  m.struck.clear(); m.strikeBuffer = 0; m.blown = false; m.combo = (step + 1) % 4; m.comboLeft = period + 0.5;
  if (h.grounded && Math.abs(input.moveX) < 0.2) h.vx += h.facing * (step === 3 ? 3 : 5);
  s.events.push({ type: 'swing', who: 'hero', move: c.anim, anim: c.anim, x: h.x, y: h.y + SHOULDER, angle, reach, charge: 0, weapon: h.look.weapon });
}
function stepLight(s: State, dt: number, input: Input): void {
  const h = s.hero, m = mind(h), a = h.action!, c = COMBO.find((o) => o.anim === a.anim) ?? COMBO[0]!, w = weaponOf(s), total = h.length;
  if (a.phase === 'windup') { if (ticks(a, dt)) phase(a, 'active', total * 0.42); else return; }
  if (a.phase === 'active') {
    if (!m.blown) {
      m.blown = true;
      scythe(s, a.angle, c.half, a.reach, false);
      if (c.anim === 'spin') finisher(s, a.angle);
    }
    bat(s, a.angle, c.half, a.reach, c.anim === 'spin');
    const n = sweep(s, a.angle, c.half, a.reach, { mult: c.mult, how: 'light', knock: w.knock * (c.anim === 'spin' ? 1.6 : 1), light: true });
    if (n) {
      gainFocus(s, c.focus + 0.06 * (n - 1));
      if (!h.grounded && h.vy < 3) h.vy = 3;                          // hits hold you up in the air
      else if (h.grounded && Math.abs(input.moveX) < 0.2) h.vx *= 0.3;   // the lunge stops where it lands
    }
    if (ticks(a, dt)) phase(a, 'recover', Math.max(0.03, total * 0.58 - 0.035));
    return;
  }
  if (!ticks(a, dt)) return;
  m.comboLeft = 0.5;
  // a combo doesn't go on with a pick in hand, nor off a strike held over from digging
  if (!handPick(s) && ((input.strikeHeld && !m.strikeLock) || m.strikeBuffer > 0)) startLight(s, input); else setState(s, 'move', Infinity);
}
function finisher(s: State, angle: number): void {
  const h = s.hero, sx = h.x + Math.cos(angle), sy = h.y + SHOULDER + Math.sin(angle) * 0.8, kind = effect(s);
  if (kind === 'windcutter') wind(s, angle, 0.9);
  if (kind === 'quarry') { const at = strikesAt(s, angle, reachNow(s)); if (at.hard) blastTiles(s, at.x, at.y, 1.1, 0.4, tierOf(s)); }
  if (h.flags >= 4 && wears(s, 'paperflags', 3)) for (let i = 0; i < 4; i++) {
    const a = angle + (i - 1.5) * 0.16;
    fire(s, { kind: 'petal', side: 'hero', x: sx, y: sy, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, damage: power(s) * 0.55, life: 0.7, r: 0.4, pierce: 1 });
  }
}
function wind(s: State, a: number, mult: number): void {
  const h = s.hero;
  fire(s, { kind: 'windcutter', side: 'hero', x: h.x + Math.cos(a), y: h.y + SHOULDER + Math.sin(a), vx: Math.cos(a) * 24, vy: Math.sin(a) * 24, damage: power(s) * mult, life: 0.8, r: 0.9, pierce: 5 });
}
/** Where a blow along this line meets rock, or its far end. */
function strikesAt(s: State, a: number, reach: number): { x: number; y: number; hard: boolean; d: number } {
  const h = s.hero;
  for (let d = 0.4; d < reach; d += 0.25) {
    const x = Math.floor(h.x + Math.cos(a) * d), y = Math.floor(h.y + SHOULDER + Math.sin(a) * d);
    if (s.world.solid(x, y)) return { x: x + 0.5, y: y + 0.5, hard: true, d };
  }
  return { x: h.x + Math.cos(a) * reach, y: h.y + SHOULDER + Math.sin(a) * reach, hard: false, d: reach };
}

// ---------------------------------------------------------------- heavies
const stance = (input: Input): 'smash' | 'thrust' | 'pillar' => (input.moveY < -0.45 ? 'pillar' : Math.abs(input.moveX) > 0.35 && input.moveY < 0.6 ? 'thrust' : 'smash');
export function startHeavy(s: State, input: Input): boolean {
  const h = s.hero, m = mind(h);
  m.heavyBuffer = 0;
  if (h.stamina < HEAVY_COST * 0.6) { deny(s, 'Out of breath'); return false; }
  const kind = stance(input), angle = aimAngle(s, input);
  face(s, angle);
  setState(s, 'heavy', Infinity);
  h.action = action(kind, kind, 'windup', CHARGE_TIME, angle, reachNow(s));
  m.struck.clear(); m.blown = false; m.charged = false; m.points = -1;
  return true;
}
function release(s: State, input: Input): void {
  const h = s.hero, m = mind(h), a = h.action!, kind = a.anim as 'smash' | 'thrust' | 'pillar';
  m.points = Math.floor(h.focus); a.charge = a.k;
  const full = reachNow(s);
  h.focus -= m.points; h.stamina = Math.max(0, h.stamina - HEAVY_COST); m.staminaWait = 0.5; m.struck.clear();
  if (kind === 'smash') {
    a.angle = heavyAngle(s, input, -0.7); a.reach = full * 1.15; phase(a, 'active', 0.17);
    if (h.grounded) h.vx += h.facing * 4;
  } else if (kind === 'thrust') {
    // a thrust follows the feet unless the pointer agrees
    const way = Math.abs(input.moveX) > 0.35 ? (input.moveX > 0 ? 0 : Math.PI) : h.facing > 0 ? 0 : Math.PI, aim = aimAngle(s, input);
    a.angle = Math.abs(turn(aim - way)) < 1.15 ? aim : way; a.reach = full * 1.6 + m.points; phase(a, 'active', 0.2);
    face(s, a.angle);
    h.vx = Math.cos(a.angle) * (h.grounded ? 15 : 11);
  } else {
    const high = (effect(s) === 'vault' ? 8 : 5) + m.points * 0.4, ground = h.grounded || m.coyote > 0;
    h.vy = ground ? Math.sqrt(2 * MOVE.gravity * high) : Math.max(h.vy, 14);
    h.grounded = false; m.rising = false; m.coyote = 0; a.angle = Math.PI / 2; a.reach = full; phase(a, 'active', h.vy / MOVE.gravity);
    if (ground) { erupt(s); sweep(s, -Math.PI / 2, Math.PI, 2.3, { mult: 0.6, how: 'heavy', knock: weaponOf(s).knock, heavy: true }); m.struck.clear(); }
  }
  if (wears(s, 'loesslion', 2)) roar(s, 6, 0.9);
  s.events.push({ type: 'swing', who: 'hero', move: kind, anim: kind, x: h.x, y: h.y + SHOULDER, angle: a.angle, reach: a.reach, charge: Math.max(a.charge, m.points / 3), weapon: h.look.weapon });
}
function heavyAngle(s: State, input: Input, tilt: number): number {
  const h = s.hero;
  if (input.precise) { const a = aimAngle(s, input); face(s, a); return a; }
  const near = s.foes.some((f) => live(f) && gap(s, f).d < reachNow(s) + 1), up = input.aimY - h.y - SHOULDER > 1.5;
  if (near || up) { const a = aimAngle(s, input); face(s, a); return a; }
  return h.facing > 0 ? tilt : Math.PI - tilt;
}
/** Small foes nearby lose their footing. */
export function roar(s: State, r: number, seconds: number): void {
  const h = s.hero;
  s.events.push({ type: 'blast', x: h.x, y: h.y + 1.2, r, power: 0.35 });
  for (const f of s.foes) if (live(f) && !f.boss && Math.hypot(f.x - h.x, f.y - h.y) < r) stun(f, seconds);
}
export function stun(f: Foe, seconds: number): void {
  if (f.boss || !live(f) || f.bound > 0) return;
  f.state = 'stagger'; f.time = 0; f.length = seconds; f.action = null;
}
/** What every heavy leaves where it lands. */
function impact(s: State, x: number, y: number, r: number, mult: number): void {
  const m = mind(s.hero), kind = effect(s), p = m.points;
  s.events.push({ type: 'blast', x, y, r, power: Math.min(1, 0.35 + p * 0.2) });
  if (kind === 'bloom') addZone(s, { kind: 'bloom', side: 'hero', x, y: groundAt(s, x, y), r: 2.6 + p * 0.3, life: 5, damage: power(s) * 0.3 });
  if (p >= 3 && owns(s, 'belltongue')) {
    addZone(s, { kind: 'shock', side: 'hero', x, y: groundAt(s, x, y), r: 7, life: 0.5, damage: power(s) });
    for (const f of s.foes) if (live(f) && Math.hypot(f.x - x, f.y - y) < 7) f.burn = Math.max(f.burn, 4);
  }
  if (owns(s, 'sandgavel') && s.hero.action?.anim === 'smash') m.slams.push({ wait: 0.32, x, y, r: r + 0.6, damage: mult * 0.5 });
}
const groundAt = (s: State, x: number, y: number): number => { let ty = Math.floor(y); const tx = Math.floor(x); for (let i = 0; i < 4 && s.world.solid(tx, ty); i++) ty++; for (let i = 0; i < 6 && !s.world.solid(tx, ty - 1); i++) ty--; return ty; };
/** Bones come up through the floor, one after another, and take the rock in front with them. */
function erupt(s: State): void {
  if (effect(s) !== 'erupt') return;
  const h = s.hero, m = mind(h), n = 5 + Math.max(0, m.points) * 2, tier = tierOf(s);
  let y = Math.floor(h.y + 0.1);
  for (let i = 0; i < n; i++) {
    const x = h.x + h.facing * (1.6 + i * 1.15), tx = Math.floor(x);
    blastTiles(s, tx + 0.5, y + 1.5, 1.3, 0.55, tier);
    if (s.world.solid(tx, y) && !s.world.solid(tx, y + 1)) y++;
    for (let d = 0; d < 3 && !s.world.solid(tx, y - 1); d++) y--;
    addZone(s, { kind: 'pillar', side: 'hero', x, y, r: 0.75, life: 0.55 + i * 0.05, warning: i * 0.05, damage: power(s) * 0.9 });
  }
}
function area(s: State, x: number, y: number, r: number, blow: Omit<Blow, 'dx' | 'dy'>): number {
  const m = mind(s.hero);
  let n = 0;
  for (let i = s.foes.length - 1; i >= 0; i--) {
    const f = s.foes[i];
    if (!f || m.struck.has(f.id) || !live(f)) continue;
    if (Math.hypot(clamp(x, f.x - f.w / 2, f.x + f.w / 2) - x, clamp(y, f.y, f.y + f.h) - y) > r) continue;
    m.struck.add(f.id);
    if (strikeFoe(s, f, { ...blow, dx: Math.sign(f.x - x) || s.hero.facing, dy: 0.7 })) n++;
  }
  return n;
}
function stepHeavy(s: State, dt: number, input: Input): void {
  const h = s.hero, m = mind(h), a = h.action!, w = weaponOf(s), tier = tierOf(s), boost = 1 + a.charge * 0.35;
  if (a.phase === 'windup' && a.anim !== 'slam') {
    a.k = Math.min(1, a.k + dt / CHARGE_TIME); a.charge = a.k;
    if (a.k >= 1 && !m.charged) { m.charged = true; s.events.push({ type: 'chargeready', points: Math.floor(h.focus) }); }
    const kind = stance(input);
    if (input.heavyHeld) { a.move = a.anim = kind; if (input.precise) { a.angle = aimAngle(s, input); face(s, a.angle); } else if (Math.abs(input.moveX) > 0.3) h.facing = input.moveX > 0 ? 1 : -1; }
    // a tap still takes a tenth of a second, so the raise is seen
    if (!input.heavyHeld && h.time > 0.09) release(s, input);
    return;
  }
  const p = m.points;
  if (a.anim === 'smash') {
    if (a.phase === 'active') {
      const mult = (1.7 + p * 0.9) * boost;
      bat(s, a.angle, 1.3, a.reach, true);
      let n = sweep(s, a.angle, 1.3, a.reach, { mult, how: 'heavy', knock: w.knock * 1.8, heavy: true });
      if (!m.blown && a.k > 0.35) {
        m.blown = true;
        const at = strikesAt(s, a.angle, a.reach), quarry = effect(s) === 'quarry', r = (quarry ? 1.5 : 0.8) + p * 0.45;
        scythe(s, a.angle, 1.3, a.reach, true);
        blastTiles(s, at.x, at.y, r, quarry ? 1.2 : 0.3 + p * 0.35 + a.charge * 0.15, tier);
        n += area(s, at.x, at.y, 1.5 + p * 0.45, { mult, how: 'heavy', knock: w.knock * 1.8, heavy: true });
        impact(s, at.x, at.y, 1.5 + p * 0.45, mult); erupt(s);
      }
      if (n && effect(s) === 'thunder') m.third = 3;
      if (ticks(a, dt)) phase(a, 'recover', 0.3);
      return;
    }
  } else if (a.anim === 'thrust') {
    if (a.phase === 'active') {
      const mult = (1.5 + p * 0.8) * boost, bend = effect(s) === 'bend';
      if (!m.blown) {
        m.blown = true;
        if (wears(s, 'tombox', 3)) for (let d = 1; d <= 4 + p; d++) blastTiles(s, h.x + Math.cos(a.angle) * d, h.y + 1.5 + Math.sin(a.angle) * d, 1.55, 0.5 + p * 0.2, tier);
        const at = strikesAt(s, a.angle, a.reach);
        if (!bend) a.reach = Math.min(a.reach, at.d + 0.6);
        if (at.hard && !wears(s, 'tombox', 3)) blastTiles(s, at.x, at.y, 0.75, 0.25 + p * 0.3, tier);
        if (effect(s) === 'windcutter') wind(s, a.angle, 1.2 + p * 0.4);
        impact(s, h.x + Math.cos(a.angle) * a.reach, h.y + SHOULDER + Math.sin(a.angle) * a.reach, 1, mult); erupt(s);
      }
      bat(s, a.angle, 0.3, a.reach, true);
      line(s, a.angle, a.reach, bend, { mult, how: 'heavy', knock: w.knock * 1.7, heavy: true });
      if (ticks(a, dt)) phase(a, 'recover', 0.26);
      return;
    }
  } else if (a.anim === 'pillar') {
    // going up. The drop starts at the top, or sooner if asked
    ticks(a, dt);
    if (h.vy <= 2 || (h.time > 0.2 && (input.strikePressed || input.heavyPressed)) || h.inLiquid) {
      h.action = action('slam', 'slam', 'windup', 0.07, -Math.PI / 2, a.reach, a.charge);
      m.struck.clear(); m.strikeBuffer = 0; m.heavyBuffer = 0; h.vy = Math.max(h.vy, 0); h.fallFrom = h.y;
    }
    return;
  } else if (a.phase === 'windup') {
    h.vy = 0;
    if (ticks(a, dt)) { phase(a, 'active', 1.2); s.events.push({ type: 'swing', who: 'hero', move: 'slam', anim: 'slam', x: h.x, y: h.y, angle: -Math.PI / 2, reach: a.reach, charge: a.charge, weapon: h.look.weapon }); }
    return;
  } else if (a.phase === 'active') {
    const drop = Math.max(0, h.fallFrom - h.y), mult = (1.9 + p * 0.9 + Math.min(1, drop * 0.06)) * boost;
    ticks(a, dt);
    area(s, h.x, h.y + 0.4, 1.3, { mult, how: 'heavy', knock: w.knock * 1.6, heavy: true });
    if (h.grounded || h.inLiquid) {
      const r = 2.5 + p * 0.5;
      area(s, h.x, h.y + 0.5, r, { mult, how: 'heavy', knock: w.knock * 1.6, heavy: true });
      if (p > 0 || effect(s) === 'quarry') blastTiles(s, h.x, h.y - 0.5, 0.9 + p * 0.35, 0.3 + p * 0.3, tier);
      impact(s, h.x, h.y, r, mult);
      h.invulnerable = Math.max(h.invulnerable, 0.2); h.fallFrom = h.y; h.vx *= 0.4;
      phase(a, 'recover', 0.28);
    } else if (h.time > 6) setState(s, 'move', Infinity);
    return;
  }
  if (a.phase === 'recover' && (ticks(a, dt) || (a.k > 0.45 && m.strikeBuffer > 0))) { m.combo = 0; m.comboLeft = 0; setState(s, 'move', Infinity); }
}
function line(s: State, angle: number, reach: number, bend: boolean, blow: Omit<Blow, 'dx' | 'dy'>): void {
  const h = s.hero, m = mind(h), ux = Math.cos(angle), uy = Math.sin(angle), sx = h.x, sy = h.y + SHOULDER;
  for (let i = s.foes.length - 1; i >= 0; i--) {
    const f = s.foes[i];
    if (!f || m.struck.has(f.id) || !live(f)) continue;
    const mx = f.x - sx, my = f.y + f.h / 2 - sy, along = clamp(mx * ux + my * uy, 0, reach), px = sx + ux * along, py = sy + uy * along;
    // a low foe still counts for a level thrust: the staff is 0.6 thick for this
    if (Math.abs(px - f.x) > f.w / 2 + 0.6 || py < f.y - 0.9 || py > f.y + f.h + 0.9 || (!bend && !s.world.sees(sx, sy, f.x, f.y + f.h / 2) && !s.world.sees(sx, sy, px, py))) continue;
    m.struck.add(f.id);
    strikeFoe(s, f, { ...blow, dx: ux || h.facing, dy: uy + 0.25 });
  }
}
export function stepAction(s: State, dt: number, input: Input): void {
  if (!s.hero.action) { setState(s, 'move', Infinity); return; }
  if (s.hero.state === 'strike') stepLight(s, dt, input); else stepHeavy(s, dt, input);
}
/** Things that go on after the swing: echoes, poison, the thread between two foes. */
export function stepAftermath(s: State, dt: number): void {
  const m = mind(s.hero);
  for (let i = m.slams.length - 1; i >= 0; i--) {
    const e = m.slams[i]!;
    if ((e.wait -= dt) > 0) continue;
    m.slams.splice(i, 1);
    m.struck.clear();
    area(s, e.x, e.y, e.r, { mult: e.damage, how: 'heavy', knock: 6, heavy: true });
    s.events.push({ type: 'blast', x: e.x, y: e.y, r: e.r, power: 0.5 });
  }
  for (const [id, p] of m.poison) {
    const f = s.foes.find((o) => o.id === id);
    if (!f || !live(f) || (p.left -= dt) <= 0) { m.poison.delete(id); continue; }
    if ((p.tick -= dt) <= 0) { p.tick = 0.5; hurtFoe(s, f, { damage: power(s) * 0.15 + f.defence / 2, dx: 0, dy: 0, knock: 0, how: 'burn', crit: false, heavy: false }); }
  }
  if (m.tether) {
    const a = s.foes.find((f) => f.id === m.tether![0]), b = s.foes.find((f) => f.id === m.tether![1]), z = s.zones.find((o) => o.id === m.tetherZone);
    if (!a || !b || !live(a) || !live(b) || (m.tetherLeft -= dt) <= 0) { if (z) z.life = 0; m.tether = null; }
    else if (z) { z.x = a.x; z.y = a.y + a.h / 2; z.x2 = b.x; z.y2 = b.y + b.h / 2; }
  }
}
