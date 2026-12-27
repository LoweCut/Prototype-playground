/** Making foes, stepping them, hurting them. How each kind behaves is in `ai/`. */
import type { FoeKind, SmallFoe } from '../ids';
import type { Foe, HitHow, State } from '../types';
import { ELITE, FOES } from '../data/foes';
import { beatBoss, stepBoss } from './bosses';
import { dropFor } from './loot';
import { moveBody } from './physics';
import { clamp, freshMind, look, mind, rouse, tokenCost, tokens } from './ai/common';
import { settle } from './ai/gait';
import { archer, golem, guarding, mantis, ox, rat, stagger, wolf } from './ai/walkers';
import { frog, spiderling } from './ai/hoppers';
import { bat, crow, lantern, moth, tumble } from './ai/flyers';
import { spider, spiderFall, worm } from './ai/crawlers';
import { imp } from './ai/casters';

const BRAINS: Record<SmallFoe, (s: State, f: Foe, dt: number) => void> = { frog, rat, crow, wolf, lantern, bat, archer, worm, ox, spider, moth, mantis, imp, golem, spiderling };
const FLYERS = new Set<FoeKind>(['crow', 'bat', 'lantern', 'moth']);
export const CORPSE = 2.6;
const BIND_BOSS = 0.6;

/** Puts one in the world, feet at (x, y). */
export function spawnFoe(s: State, kind: FoeKind, x: number, y: number, opts?: { elite?: boolean }): Foe {
  const info = FOES[kind], elite = !!opts?.elite, boss = kind === 'cinderpaw' || kind === 'magistrate' || kind === 'loom' || kind === 'oldkiln';
  const size = elite ? ELITE.size : 1, health = info.health * (elite ? ELITE.health : 1);
  const f: Foe = {
    id: s.nextId++, kind, boss, elite, x, y, vx: 0, vy: 0, w: info.w * size, h: info.h * size, facing: s.hero.x < x ? -1 : 1, grounded: false, inLiquid: 0, inWeb: false,
    state: boss ? 'intro' : kind === 'worm' ? 'burrow' : 'idle', time: 0, length: 1, action: null,
    health, maxHealth: health, damage: info.damage * (elite ? ELITE.damage : 1), defence: info.defence, knock: info.knock * (elite ? ELITE.knock : 1),
    flash: 9, bound: 0, slow: 0, burn: 0, phase: 1, armoured: kind === 'golem', angle: 0, trail: [], mind: freshMind(), target: { x: s.hero.x, y: s.hero.y },
  };
  s.foes.push(f);
  return f;
}
/** Strikes and shots should pass over the ones this is false for. */
export const hittable = (f: Foe): boolean => f.state !== 'dying' && f.state !== 'burrow' && f.state !== 'intro';
const attacking = (f: Foe): boolean => !!f.action && f.action.phase !== 'recover' && f.action.move !== 'guard' && f.action.move !== 'blink';

export function stepFoes(s: State, dt: number): void {
  const foes = s.foes;
  tokens.gap = Math.max(0, tokens.gap - dt); tokens.used = 0; tokens.cap = s.boss !== null ? 1 : 2;
  for (const f of foes) if (!f.boss && attacking(f)) tokens.used += tokenCost(f);
  for (let i = 0; i < foes.length; i++) stepOne(s, foes[i]!, dt);
  part(foes, dt);
  for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]!; if ((f.state === 'dying' && f.time >= f.length) || f.y < -20) foes.splice(i, 1); }
}

function stepOne(s: State, f: Foe, dt: number): void {
  f.time += dt; f.flash += dt; f.slow = Math.max(0, f.slow - dt);
  const m = mind(f);
  if (f.state === 'dying') {
    f.burn = 0; f.bound = 0;
    if (f.boss) return stepBoss(s, f, dt);
    if (m.loose === 0 && f.kind === 'spider') m.loose = 1;
    if (f.kind === 'lantern') { f.vx *= Math.exp(-3 * dt); f.vy = Math.max(-4, f.vy - 6 * dt); moveBody(s.world, f, dt); return; }
    settle(s, f, dt, 14);
    return;
  }
  if (f.burn > 0) {
    f.burn -= dt; m.burnTick -= dt;
    if (FOES[f.kind].fireproof && !f.boss) f.burn = 0;
    else if (m.burnTick <= 0) { m.burnTick = 0.5; hurtFoe(s, f, { damage: 3 + f.defence / 2, dx: 0, dy: 1, knock: 0, how: 'burn', crit: false, heavy: false }); if (f.health <= 0) return; }
  }
  if (f.bound > 0) {
    if (f.boss) f.bound = Math.min(f.bound, BIND_BOSS);
    f.bound -= dt;
    if (!f.boss) { f.action = null; f.vx = 0; f.vy = 0; if (f.state !== 'bound') { f.state = 'bound'; f.time = 0; f.length = f.bound; } }
    if (f.bound > 0) return;
    if (!f.boss) { f.state = 'move'; f.time = 0; rouse(f); m.cool = Math.max(m.cool, 0.5); }
  }
  if (f.boss) return stepBoss(s, f, dt);
  if (f.inLiquid === 2 && !FOES[f.kind].fireproof) f.burn = Math.max(f.burn, 1);
  look(s, f);
  // Slowed is slowed altogether: legs, wind-ups and falling.
  const t = f.slow > 0 ? dt * 0.5 : dt;
  if (f.state === 'hurt' || f.state === 'stagger' || f.state === 'bound') {
    if (f.time < f.length && f.state !== 'bound') { reel(s, f, t); return; }
    f.state = 'move'; f.time = 0; rouse(f); m.cool = Math.max(m.cool, 0.25);
  }
  m.poise = Math.max(0, m.poise - f.maxHealth * 0.05 * dt);
  BRAINS[f.kind as SmallFoe](s, f, t);
}

/** Knocked about. Anyone thrown into a wall takes a bit more for it. */
function reel(s: State, f: Foe, dt: number): void {
  const m = mind(f), vx = f.vx, vy = f.vy;
  f.action = null;
  if (f.kind === 'spider') spiderFall(s, f, dt);
  else if (f.kind === 'worm') { f.vx *= Math.exp(-6 * dt); f.vy *= Math.exp(-6 * dt); moveBody(s.world, f, dt, { ghost: true }); } else if (FLYERS.has(f.kind)) tumble(s, f, dt);
  else settle(s, f, dt, 24);
  if (m.launch > 0) {
    m.launch -= dt;
    if ((Math.abs(vx) > 8 && Math.abs(f.vx) < 1 && !f.grounded) || (Math.abs(vx) > 8 && f.vx === 0) || (vy > 9 && f.vy <= 0)) {
      m.launch = 0;
      s.events.push({ type: 'blast', x: f.x + Math.sign(vx) * f.w / 2, y: f.y + f.h / 2, r: 0.9, power: 0.2 });
      hurtFoe(s, f, { damage: m.lastHit * 0.35 + f.defence / 2, dx: -Math.sign(vx), dy: 0.4, knock: 3, how: 'thorn', crit: false, heavy: false });
    }
  }
}

/** Neighbours on foot shuffle apart, so three rats read as three rats. */
function part(foes: Foe[], dt: number): void {
  for (let i = 0; i < foes.length; i++) {
    const a = foes[i]!;
    if (a.boss || a.state === 'dying' || a.state === 'burrow' || a.bound > 0) continue;
    for (let j = i + 1; j < foes.length; j++) {
      const b = foes[j]!;
      if (b.boss || b.state === 'dying' || b.state === 'burrow' || b.bound > 0 || Math.abs(a.y - b.y) > 1.6) continue;
      const room = (a.w + b.w) * 0.42, d = b.x - a.x;
      if (Math.abs(d) >= room) continue;
      const push = (1 - Math.abs(d) / room) * 60 * dt * (d === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(d)), all = a.w * a.h + b.w * b.h;
      if (!attacking(a)) a.vx -= push * (b.w * b.h) / all;
      if (!attacking(b)) b.vx += push * (a.w * a.h) / all;
    }
  }
}

/**
 * One blow lands on a foe. `damage` arrives with the hero's bonuses in it; defence comes off here. (dx, dy) is the way the
 * blow travels, `knock` tiles a second. False if it was turned away or there was nothing to hit.
 */
export function hurtFoe(s: State, f: Foe, hit: { damage: number; dx: number; dy: number; knock: number; how: HitHow; crit: boolean; heavy: boolean }): boolean {
  if (!hittable(f) || f.health <= 0 || (f.boss && f.state === 'shift')) return false;
  const m = mind(f), info = FOES[f.kind], len = Math.hypot(hit.dx, hit.dy) || 1, dx = hit.dx / len, dy = hit.dy / len;
  const quiet = hit.how === 'burn';
  const px = clamp(f.x - dx * f.w * 0.5, f.x - f.w / 2, f.x + f.w / 2), py = f.y + f.h * clamp(0.55 - dy * 0.4, 0.1, 0.95);
  let damage = Math.max(1, hit.damage - f.defence / 2);
  if (f.armoured) {
    if (quiet) return false;
    if (!hit.heavy) { s.events.push({ type: 'clank', foe: f.id, x: px, y: py }); if (!f.boss) rouse(f); return false; }
    f.armoured = false; m.cracked = 1; damage *= f.boss ? 0.5 : 1;
    s.events.push({ type: 'crack', foe: f.id, x: px, y: py });
    if (!f.boss) stagger(f, 1.4);
  } else if (guarding(f) && !quiet && hit.how !== 'zone' && hit.how !== 'power' && dx * f.facing < -0.2) {
    if (!hit.heavy) {
      s.events.push({ type: 'clank', foe: f.id, x: px, y: py });
      // Knocking on the door brings the answer sooner.
      f.vx += dx * 3; m.cool = Math.min(m.cool, 0.12);
      return false;
    }
    s.events.push({ type: 'crack', foe: f.id, x: px, y: py });
    stagger(f, 1.1);
  }
  f.health = Math.max(0, f.health - damage);
  m.poise += damage; m.lastHit = damage;
  if (!quiet) f.flash = 0;
  const power = quiet ? 0.05 : clamp((hit.heavy ? 0.6 : 0.25) + (damage / f.maxHealth) * 0.4 + (hit.crit ? 0.15 : 0), 0, 1);
  s.events.push({ type: 'hit', foe: f.id, kind: f.kind, x: px, y: py, dx, dy, damage: Math.round(damage), power, crit: hit.crit, how: hit.how });
  if (f.health <= 0) { die(s, f, dx, dy, hit.knock); return true; }
  if (f.boss || quiet) return true;

  rouse(f);
  const knock = hit.knock * f.knock;
  if (hit.knock > 0) {
    f.vx = clamp(f.vx * 0.3 + dx * knock, -26, 26);
    const lift = dy * knock + (dy > -0.3 && f.knock > 0.3 ? Math.min(6, knock * 0.4) : 0);
    f.vy = clamp((f.grounded ? 0 : f.vy * 0.3) + lift, -26, 24);
    if (knock > 9) m.launch = 0.6;
  }
  if (f.state === 'stagger' || f.bound > 0) return true;
  const weight = info.weight + (f.elite ? 1 : 0), winding = attacking(f);
  if (weight >= 2) { if (m.poise > f.maxHealth * (f.elite ? 0.3 : 0.4)) { m.poise = 0; stagger(f, 1.15); } } else if (weight === 0 || hit.heavy || (!winding && hit.knock > 0)) {
    if (hit.knock > 0) { f.action = null; f.state = 'hurt'; f.time = 0; f.length = hit.heavy ? 0.45 : 0.24; }
  }
  return true;
}

function die(s: State, f: Foe, dx: number, dy: number, knock: number): void {
  f.action = null; f.state = 'dying'; f.time = 0; f.length = f.boss ? 4 : CORPSE;
  if (!f.boss) { const k = Math.max(5, knock) * Math.max(0.4, f.knock); f.vx = dx * k; f.vy = Math.max(5 * Math.max(0.4, f.knock), dy * k); }
  s.tally.kills++; s.kills[f.kind] = (s.kills[f.kind] ?? 0) + 1;
  s.events.push({ type: 'kill', foe: f.id, kind: f.kind, elite: f.elite, boss: f.boss, x: f.x, y: f.y + f.h / 2, dx, dy });
  if (f.boss) beatBoss(s, f); else dropFor(s, f);
}
