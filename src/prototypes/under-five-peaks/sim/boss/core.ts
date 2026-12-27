/**
 * What the four bosses share: finding ground, moving a very large body through a world the player has dug up,
 * running one move at a time (windup → active → recover), and hitting the hero.
 * Bosses don't use physics.ts: they plough through weak tiles, step over pits and leap when lost, so nothing can trap them.
 */
import { T, type TileId } from '../../ids';
import type { Anim, Foe, State, Vec, ZoneKind } from '../../types';
import { MOVE } from '../../data/tune';
import type { World } from '../grid';
import { hurtHero } from '../hero';
import { addZone, fire } from '../shots';

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const smooth = (k: number): number => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
/** Free numbers on a foe: unset ones read 0. */
export const get = (f: Foe, key: string): number => f.mind[key] ?? 0;

// ---------------------------------------------------------------- ground
const BUILT = new Set<number>([T.planks, T.bamboo, T.brick, T.rooftile]);
const weak = (t: number): boolean => t !== T.air && t !== T.bedrock && t !== T.temple;
/** The player's own tiles a boss has knocked out, put back when the fight ends: losing a house isn't the lesson. */
const owed = new WeakMap<State, Map<number, number>>();

/** Height to stand at in column `x`, as near `near` as can be found: solid below, three tiles clear above. */
export function floorAt(w: World, x: number, near: number, span = 40): number {
  const tx = clamp(Math.floor(x), 0, w.w - 1), n = Math.round(near);
  for (let d = 0; d <= span; d++) for (let side = 0; side < (d ? 2 : 1); side++) { const y = side ? n + d : n - d; if (y > 0 && w.solid(tx, y - 1) && !w.solid(tx, y) && !w.solid(tx, y + 1) && !w.solid(tx, y + 2)) return y; }
  return near;
}
/** Bottom of the ceiling over a point, or `max` tiles up if there is none. */
export function ceilingAt(w: World, x: number, y: number, max = 26): number {
  const tx = Math.floor(x), ty = Math.floor(y);
  for (let i = 1; i < max; i++) if (w.solid(tx, ty + i)) return ty + i;
  return ty + max;
}
function smash(s: State, x: number, y: number, t: number): void {
  if (BUILT.has(t)) { let m = owed.get(s); if (!m) owed.set(s, (m = new Map())); m.set(y * s.world.w + x, t); }
  s.world.setTile(x, y, T.air);
  s.events.push({ type: 'break', x: x + 0.5, y: y + 0.5, tile: t as TileId });
}
/** Knock out what overlaps the body. `step`: natural ground up to this high is climbed instead. Returns true if something won't give. */
export function clearBody(s: State, f: Foe, step = 2.2, budget = 10): boolean {
  const w = s.world, half = f.w * 0.42, x0 = Math.floor(f.x - half), x1 = Math.floor(f.x + half), y0 = Math.floor(f.y + 0.05), y1 = Math.floor(f.y + f.h * 0.88);
  let stuck = false;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = w.tile(x, y);
    if (t === T.air || t === T.web || t === T.platform || (y + 1 - f.y <= step && !BUILT.has(t))) continue;
    if (!weak(t)) { stuck = true; continue; }
    if (budget-- > 0) smash(s, x, y, t);
  }
  return stuck;
}
export function mend(s: State): void {
  const m = owed.get(s); if (!m) return; owed.delete(s);
  const w = s.world, h = s.hero;
  for (const [i, t] of m) {
    const x = i % w.w, y = Math.floor(i / w.w);
    if (w.tile(x, y) !== T.air || w.thing(x, y) || (h.x + 0.6 > x && h.x - 0.6 < x + 1 && h.y + 2.5 > y && h.y < y + 1)) continue;
    w.setTile(x, y, t); s.events.push({ type: 'place', x: x + 0.5, y: y + 0.5, tile: t as TileId, thing: null, wall: 0 });
  }
}
/** Highest standable top under the feet, looking down from a step above them. */
function support(w: World, x: number, half: number, y: number): number {
  let best = -1;
  for (let tx = Math.floor(x - half); tx <= Math.floor(x + half); tx++) for (let ty = Math.floor(y + 2.2); ty >= Math.max(0, y - 34); ty--) if (w.solid(tx, ty)) { if (ty + 1 <= y + 2.6) best = Math.max(best, ty + 1); break; }
  return best;
}
/** Walk or fall by f.vx, f.vy. Returns landing speed on the step it touches down, else 0. `mind.blocked` counts seconds against rock. */
export function trudge(s: State, f: Foe, dt: number): number {
  const w = s.world, was = f.x;
  f.x = clamp(f.x + f.vx * dt, 4, w.w - 4);
  if (clearBody(s, f)) { f.x = was; f.vx = 0; f.mind.blocked = get(f, 'blocked') + dt; } else f.mind.blocked = 0;
  const ground = support(w, f.x, f.w * 0.26, f.y);
  f.vy = Math.max(f.vy - MOVE.gravity * dt, -MOVE.maxFall); let y = f.y + f.vy * dt, landed = 0;
  if (y <= ground) { landed = f.grounded ? 0 : -f.vy; y = f.y < ground ? Math.min(ground, f.y + 18 * dt) : ground; f.vy = 0; f.grounded = true; } else f.grounded = false;
  f.y = y; return landed;
}
/** Ease vx towards a speed. */
export function drive(f: Foe, vx: number, dt: number, accel = 40): void { f.vx = f.vx < vx ? Math.min(vx, f.vx + accel * dt) : Math.max(vx, f.vx - accel * dt); }
/** Slow to a stop where it stands. */
export function halt(s: State, f: Foe, dt: number): void { drive(f, 0, dt, 60); trudge(s, f, dt); }

/** Plan an arc to (x, y); `glide` follows it. The arc ignores walls and the landing clears itself. */
export function aimLeap(s: State, f: Foe, x: number, y: number, height: number): void {
  const m = f.mind; m.lx0 = f.x; m.ly0 = f.y; m.lx1 = clamp(x, 5, s.world.w - 5); m.ly1 = y;
  m.lh = clamp(Math.min(ceilingAt(s.world, f.x, f.y + f.h * 0.6), ceilingAt(s.world, m.lx1, y + f.h * 0.6)) - Math.max(f.y, y) - f.h, 1, height);
}
export function glide(f: Foe, k: number): void {
  const x = lerp(get(f, 'lx0'), get(f, 'lx1'), k), y = lerp(get(f, 'ly0'), get(f, 'ly1'), k) + 4 * get(f, 'lh') * k * (1 - k);
  f.vx = (x - f.x) * 60; f.vy = (y - f.y) * 60; f.x = x; f.y = y; f.grounded = k >= 1; if (k >= 1) f.vx = f.vy = 0;
}

// ---------------------------------------------------------------- the hero
/** Who the boss is after: the decoy while one stands, or the hero. */
export function prey(s: State): Vec { if ((s.hero.buffs.decoyed ?? 0) > 0) for (const d of s.doubles) if (d.kind === 'decoy') return d; return s.hero; }
export const away = (s: State, f: Foe): number => Math.abs(prey(s).x - f.x);
export function face(s: State, f: Foe): void { const d = prey(s).x - f.x; if (Math.abs(d) > 0.6) f.facing = d > 0 ? 1 : -1; }
/** Hurt the hero if he's inside a world box. Once per move, until `mind.hit` is cleared. */
export function hitWorld(s: State, f: Foe, x0: number, x1: number, y0: number, y1: number, mult: number, fromX = f.x, fire = false): boolean {
  const h = s.hero; if (get(f, 'hit') || h.x + h.w / 2 < x0 || h.x - h.w / 2 > x1 || h.y + h.h < y0 || h.y > y1) return false;
  if (!hurtHero(s, Math.round(f.damage * mult), fromX, fire ? { fire: true } : undefined)) return false;
  f.mind.hit = 1; return true;
}
/** The same, with x measured forwards from the body's middle and y up from its feet. */
export function hitBox(s: State, f: Foe, x0: number, x1: number, y0: number, y1: number, mult: number, fire = false): boolean {
  return f.facing > 0 ? hitWorld(s, f, f.x + x0, f.x + x1, f.y + y0, f.y + y1, mult, f.x, fire) : hitWorld(s, f, f.x - x1, f.x - x0, f.y + y0, f.y + y1, mult, f.x, fire);
}
/** Is the hero landing a blow on this box right now? True once per swing. `key` remembers it. */
export function struck(s: State, f: Foe, key: string, x: number, y: number, w: number, h: number): boolean {
  const a = s.hero.action, on = a !== null && a.phase === 'active' && a.anim !== 'dig' && a.anim !== 'place' && a.anim !== 'cast' && a.anim !== 'throw';
  if (!on) { f.mind[key] = 0; return false; }
  if (get(f, key)) return false;
  const hx = s.hero.x, hy = s.hero.y + 1.3, dx = clamp(hx, x - w / 2, x + w / 2) - hx, dy = clamp(hy, y, y + h) - hy;
  if (Math.hypot(dx, dy) > a.reach + 0.4 || (Math.abs(dx) > 1 && a.anim !== 'spin' && dx * s.hero.facing < 0)) return false;
  f.mind[key] = 1; return true;
}

// ---------------------------------------------------------------- attacks
export const zone = (s: State, kind: ZoneKind, x: number, y: number, r: number, life: number, warning: number, damage: number, x2 = x, y2 = y) => addZone(s, { kind, side: 'foe', x, y, x2, y2, r, life, warning, damage: Math.round(damage) });
/** A wave running along the ground both ways from x, `r` tiles far: jump it. */
export function shockwave(s: State, f: Foe, x: number, r: number, mult: number, speed = 17): void { zone(s, 'shock', x, floorAt(s.world, x, f.y, 5), r, r / speed, 0, f.damage * mult); }
export const blast = (s: State, x: number, y: number, r: number, power: number): void => { s.events.push({ type: 'blast', x, y, r, power }); };
export function shoot(s: State, f: Foe, kind: 'bellwave' | 'gavel' | 'sandblade' | 'needle' | 'drip' | 'shard', x: number, y: number, angle: number, speed: number, r: number, mult: number, life = 3, gravity = 0): void {
  fire(s, { kind, side: 'foe', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r, damage: Math.round(f.damage * mult), life, gravity, angle, owner: f.id });
}
/** Lob to a point: velocity for a given flight time. */
export function lob(s: State, f: Foe, kind: 'gavel' | 'drip', x: number, y: number, tx: number, ty: number, time: number, r: number, mult: number): void {
  const g = 34, vx = (tx - x) / time, vy = (ty - y) / time + 0.5 * g * time;
  shoot(s, f, kind, x, y, Math.atan2(vy, vx), Math.hypot(vx, vy), r, mult, time + 1.5, g);
}

// ---------------------------------------------------------------- moves
type Step = (s: State, f: Foe, dt: number, k: number) => void;
export interface Move {
  anim: Anim; windup: number; active: number; recover: number; reach?: number;
  /** Once as each phase begins (`start`, `go`, `end`), then every step of it with k 0-1 (`wind`, `act`, `rest`). Steps move the body too. */
  start?(s: State, f: Foe): void; wind: Step;
  go?(s: State, f: Foe): void; act: Step;
  end?(s: State, f: Foe): void; rest: Step;
  /** Straight on to this move instead of thinking. */ next?(s: State, f: Foe): string | null;
  /** Can't be cut short by a new phase. */ whole?: boolean;
}
export type Moves = Record<string, Move>;

export function enter(f: Foe, state: Foe['state'], length: number): void { f.state = state; f.time = 0; f.length = length; f.action = null; f.mind.t = 0; }
export function begin(s: State, f: Foe, moves: Moves, name: string): void {
  const v = moves[name]; if (!v) return;
  const tempo = f.mind.tempo || 1; face(s, f); enter(f, 'strike', (v.windup + v.recover) * tempo + v.active);
  f.action = { move: name, anim: v.anim, phase: 'windup', k: 0, duration: v.windup * tempo, angle: f.facing > 0 ? 0 : Math.PI, charge: 0, reach: v.reach ?? 4 };
  f.mind.hit = 0; f.mind.count = 0; f.mind.last = Object.keys(moves).indexOf(name);
  s.events.push({ type: 'tell', foe: f.id, kind: f.kind, anim: v.anim, x: f.x, y: f.y + f.h * 0.7 });
  v.start?.(s, f);
}
/** Carry the move on. */
export function runMove(s: State, f: Foe, dt: number, moves: Moves): void {
  const a = f.action, v = a && moves[a.move]; if (!a || !v) { enter(f, 'move', 1); return; }
  const tempo = f.mind.tempo || 1; a.k += dt / Math.max(0.01, a.duration);
  const k = Math.min(1, a.k);
  if (a.phase === 'windup') {
    v.wind(s, f, dt, k); if (f.action !== a || a.k < 1) return;
    a.phase = 'active'; a.k = 0; a.duration = v.active; f.mind.hit = 0; a.angle = f.facing > 0 ? 0 : Math.PI;
    s.events.push({ type: 'swing', who: f.id, move: a.move, anim: v.anim, x: f.x, y: f.y + f.h * 0.45, angle: a.angle, reach: a.reach, charge: 0 });
    v.go?.(s, f);
  } else if (a.phase === 'active') {
    v.act(s, f, dt, k); if (f.action !== a || a.k < 1) return;
    a.phase = 'recover'; a.k = 0; a.duration = v.recover * tempo; v.end?.(s, f);
  } else {
    v.rest(s, f, dt, k); if (f.action !== a || a.k < 1) return;
    const next = v.next?.(s, f); if (next) begin(s, f, moves, next); else enter(f, 'move', 1);
  }
}
/** Weighted choice that never repeats the last move. */
export function choose(s: State, f: Foe, moves: Moves, table: readonly (readonly [string, number])[]): string {
  const last = Object.keys(moves)[get(f, 'last')]; let sum = 0;
  for (const [n, w] of table) if (n !== last) sum += Math.max(0, w);
  let r = s.random() * sum;
  for (const [n, w] of table) if (n !== last && w > 0 && (r -= w) <= 0) return n;
  return table[0]![0];
}
/** Each boss file exports one of these. */
export interface BossBrain {
  moves: Moves;
  /** Health fractions at which phases 2 and 3 begin. */ phases: readonly number[];
  /** Seconds for the entrance, each change of phase, and the death. */ intro: number; shift: number; death: number;
  arrive(s: State, f: Foe): void; entering: Step;
  /** Once, when the change starts; then every step of it. */ change(s: State, f: Foe): void; changing?: Step;
  /** Between moves: walk about, then begin the next. */ think(s: State, f: Foe, dt: number): void;
  /** Every step, whatever it's doing. */ always?(s: State, f: Foe, dt: number): void;
  dying?: Step;
}
