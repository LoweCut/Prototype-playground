/** What every creature shares: its private notes, noticing the hero, wind-ups, blows, and who may attack at once. */
import { T } from '../../ids';
import type { Anim, Foe, State } from '../../types';
import { FOES } from '../../data/foes';
import { hurtHero } from '../hero';

/** Foe.mind, spelt out. Everything starts at 0. Seconds unless noted; flags are 0 or 1. */
export interface Mind {
  /** Seen the hero. */ awake: number; /** Startled: standing still after noticing. */ pause: number;
  look: number; sees: number; lost: number;
  /** Until it may attack again. */ cool: number;
  /** Lengths of the action phases to come. */ actA: number; actR: number; /** Already struck home in this action. */ hit: number;
  /** General timer and direction for wandering and hovering. */ wait: number; dir: number;
  gx: number; gy: number;
  /** Walkers: jump cooldown, no-progress time, where it was, and a spell of pacing. */
  hop: number; stuck: number; sample: number; px: number; pace: number; paceDir: number;
  /** Flyers: feeling along a wall. */ avoid: number; ax: number; ay: number;
  /** Damage taken lately, for staggering heavy ones. */ poise: number;
  /** Thrown by a blow: hits walls hard while > 0. */ launch: number; lastHit: number;
  burnTick: number;
  /** Crawlers: the surface normal and which way along it. */ nx: number; ny: number; loose: number; /** Where it truly holds on; the body eases after it round corners. */ cx: number; cy: number;
  combo: number; tries: number;
  summoned: number; cracked: number; /** 1: out looking for the hero, so its strolls lead his way. */ roam: number;
  /** Unseen and off screen for this long. */ away: number;
}
const BLANK: Mind = {
  awake: 0, pause: 0, look: 0, sees: 0, lost: 0, cool: 0, actA: 0, actR: 0, hit: 0, wait: 0, dir: 0, gx: 0, gy: 0, hop: 0, stuck: 0, sample: 0, px: 0,
  pace: 0, paceDir: 0, avoid: 0, ax: 0, ay: 0, poise: 0, launch: 0, lastHit: 0, burnTick: 0, nx: 0, ny: 1, loose: 0, cx: 0, cy: 0, combo: 0, tries: 0, summoned: 0, cracked: 0, roam: 0, away: 0,
};
export const freshMind = (): Record<string, number> => ({ ...BLANK }) as unknown as Record<string, number>;
export const mind = (f: Foe): Mind => f.mind as unknown as Mind;

export const GRAVITY = 62;
export const clamp = (v: number, lo: number, hi: number): number => v < lo ? lo : v > hi ? hi : v;
export const approach = (v: number, goal: number, step: number): number => v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step);
export const midY = (f: { y: number; h: number }): number => f.y + f.h / 2;
export const rnd = (s: State, a: number, b: number): number => a + (b - a) * s.random();
/** Difference between two angles, -PI..PI. */
export const turn = (a: number, b: number): number => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
/** A point in the open that a small body could be in. */
export const open = (s: State, x: number, y: number): boolean => !s.world.solid(Math.floor(x), Math.floor(y));

/** Whom a foe is after, worked out afresh for each foe in turn. One object, reused. */
export const sense = {
  /** Middle of the target. */ x: 0, y: 0, /** Its feet. */ feet: 0,
  /** From the foe's middle to the target's. */ dx: 0, dy: 0, dist: 0,
  /** Which way to flee a ring of fire, 0 if there's none. */ shy: 0,
  alive: false, decoy: false,
};
/** At most two small foes attack at once, so a crowd reads as a queue, and never two on the same beat. `used` is counted afresh each step by `stepFoes`. */
export const tokens = { used: 0, cap: 2, /** Seconds until anyone may start again. */ gap: 0 };
export const tokenCost = (f: Foe): number => f.boss ? 0 : f.kind === 'spiderling' ? 0.5 : 1;

export function look(s: State, f: Foe): void {
  const hero = s.hero, cy = midY(f);
  sense.alive = s.mode !== 'dead' && hero.state !== 'dead';
  sense.decoy = false; sense.shy = 0;
  sense.x = hero.x; sense.y = midY(hero); sense.feet = hero.y;
  let best = 14;
  for (const d of s.doubles) if (d.kind === 'decoy') {
    const far = Math.hypot(d.x - f.x, d.y - f.y);
    if (far < best) { best = far; sense.decoy = true; sense.x = d.x; sense.y = midY(d); sense.feet = d.y; }
  }
  sense.dx = sense.x - f.x; sense.dy = sense.y - cy; sense.dist = Math.hypot(sense.dx, sense.dy);
  for (const z of s.zones) if (z.kind === 'firering' && z.side === 'hero' && Math.abs(z.x - f.x) < z.r + 1.4 && Math.abs(z.y - f.y) < z.r + 1.4) sense.shy = f.x < z.x ? -1 : 1;
  f.target.x = sense.x; f.target.y = sense.y;
}

/** Eyes and ears. True once the foe is up and after someone. `ghost`: needs no line of sight. */
export function wits(s: State, f: Foe, dt: number, ghost = false): boolean {
  const m = mind(f), info = FOES[f.kind];
  m.cool -= dt; m.look -= dt;
  if (m.look <= 0) {
    m.look = 0.2 + s.random() * 0.06;
    const sight = info.sight * (f.elite || s.redMoon ? 1.4 : 1);
    m.sees = sense.alive && sense.dist < sight * 2 && (ghost || sense.dist < 1.5 || s.world.sees(f.x, midY(f), sense.x, sense.y + 0.5)) ? 1 : 0;
    if (!m.awake) {
      // Behind its back it takes longer to catch on.
      const back = Math.sign(sense.dx) !== f.facing && sense.dist > 4;
      if (m.sees && sense.dist < sight * (back ? 0.6 : 1)) {
        m.awake = 1; m.lost = 0; m.pause = rnd(s, 0.35, 0.6); m.cool = Math.max(m.cool, m.pause + 0.2);
        f.facing = sense.dx < 0 ? -1 : 1; f.state = 'move'; f.time = 0;
        s.events.push({ type: 'notice', foe: f.id, kind: f.kind, x: f.x, y: f.y + f.h });
      }
    } else if (m.sees) m.lost = 0;
    else { m.lost += 0.23; if (m.lost > 8 || !sense.alive || sense.dist > sight * 2.4) calm(f); }
  }
  if (m.pause > 0) { m.pause -= dt; return false; }
  return m.awake === 1;
}
export function calm(f: Foe): void { const m = mind(f); m.awake = 0; m.lost = 0; m.wait = 0; m.dir = 0; if (f.state !== 'burrow') f.state = 'idle'; f.time = 0; }
/** Woken by a blow or a shout. */
export function rouse(f: Foe): void { const m = mind(f); m.awake = 1; m.lost = 0; m.pause = 0; }

/** May this one start an attack now? Rested, near enough to be on screen, and not too many at it already. */
export function mayStrike(f: Foe): boolean {
  return mind(f).cool <= 0 && tokens.gap <= 0 && !sense.shy && sense.alive && Math.abs(sense.dx) < 17 && Math.abs(sense.dy) < 10 && tokens.used + tokenCost(f) <= tokens.cap;
}
/** Start a wind-up. The `tell` goes out now; the blow lands `windup` seconds later. */
export function begin(s: State, f: Foe, move: string, anim: Anim, windup: number, active: number, recover: number, angle: number, reach: number): void {
  const m = mind(f);
  m.actA = active; m.actR = recover; m.hit = 0;
  f.action = { move, anim, phase: 'windup', k: 0, duration: windup, angle, charge: 0, reach };
  f.state = 'strike'; f.time = 0; f.length = windup + active + recover;
  if (!f.boss && move !== 'blink') {
    tokens.used += tokenCost(f);
    // Missiles are over quickly but still in the air, so they hold the others up longer.
    tokens.gap = anim === 'shoot' || anim === 'throw' || anim === 'cast' ? 0.85 : f.kind === 'spiderling' ? 0.2 : 0.4;
  }
  s.events.push({ type: 'tell', foe: f.id, kind: f.kind, anim, x: f.x, y: f.y + f.h });
}
/** Carry the action on. 1: the blow starts now. 2: it's over and recovering. 3: all done. 0: nothing new. */
export function run(s: State, f: Foe, dt: number): 0 | 1 | 2 | 3 {
  const a = f.action, m = mind(f);
  if (!a) return 3;
  a.k += dt / a.duration;
  if (a.k < 1) return 0;
  a.k = 0;
  if (a.phase === 'windup') {
    a.phase = 'active'; a.duration = Math.max(0.01, m.actA);
    s.events.push({ type: 'swing', who: f.id, move: a.move, anim: a.anim, x: f.x, y: midY(f), angle: a.angle, reach: a.reach, charge: 0 });
    return 1;
  }
  if (a.phase === 'active') { a.phase = 'recover'; a.duration = Math.max(0.01, m.actR); return 2; }
  finish(f);
  return 3;
}
export function toRecover(f: Foe, seconds = mind(f).actR): void { const a = f.action; if (a) { a.phase = 'recover'; a.k = 0; a.duration = Math.max(0.01, seconds); } }
export function finish(f: Foe): void { f.action = null; f.state = 'move'; f.time = 0; }

export const face = (f: Foe, dx = sense.dx): void => { if (Math.abs(dx) > 0.25) f.facing = dx < 0 ? -1 : 1; };
export const aimAt = (f: Foe): number => Math.atan2(sense.y - midY(f), sense.x - f.x);

/** One hit per action on the hero, whoever it was meant for. */
export function strikeHero(s: State, f: Foe, mul: number, fire = false): boolean {
  const m = mind(f);
  if (m.hit) return false;
  if (hurtHero(s, f.damage * mul, f.x, fire ? { fire } : undefined)) { m.hit = 1; return true; }
  // Slipped it: this blow is spent, and the attacker is left leaning.
  if (s.hero.state === 'dodge') { m.hit = 1; if (!f.boss) f.slow = Math.max(f.slow, 1.2); }
  return false;
}
/** Bodies overlap. A little kinder than the drawing. */
export function touch(s: State, f: Foe, mul: number, fire = false): boolean {
  const h = s.hero;
  if (Math.abs(h.x - f.x) > (h.w + f.w) * 0.46 || h.y > f.y + f.h * 0.92 || f.y > h.y + h.h * 0.92) return false;
  return strikeHero(s, f, mul, fire);
}
/** Which way a roamer strolls: towards the hero, mostly. 0 when it has nowhere in mind. */
export const lead = (s: State, f: Foe): number => mind(f).roam && sense.alive && Math.abs(sense.dx) > 5 && s.random() < 0.85 ? Math.sign(sense.dx) : 0;
/** A swing from the shoulder: `arc` is half its width in radians. */
export function blow(s: State, f: Foe, mul: number, reach: number, angle: number, arc: number): boolean {
  const h = s.hero, ox = f.x, oy = f.y + f.h * 0.5;
  const px = clamp(ox, h.x - h.w / 2, h.x + h.w / 2), py = clamp(oy, h.y, h.y + h.h), d = Math.hypot(px - ox, py - oy);
  if (d > reach || (d > 0.5 && Math.abs(turn(angle, Math.atan2(py - oy, px - ox))) > arc)) return false;
  if (d > 1.3 && !s.world.sees(ox, oy, px, py)) return false;
  return strikeHero(s, f, mul);
}
/** Webs hold everyone (`moveBody` sees to that) but those who live in them push through. */
export const webbed = (f: Foe): number => f.inWeb && (f.kind === 'spiderling' || f.kind === 'moth') ? 2.4 : 1;
/** Can be stood on. */
export const footing = (s: State, x: number, y: number): boolean => s.world.solid(x, y) || s.world.tile(x, y) === T.platform;
