/** Shared moves for foe brains: steering, aiming, resting. Leaf file, so any brain can import it. */
import type { Arena, Foe, FoeDef, FoeId, FoeState, Vec } from '../types';

/** One kind of creature: its numbers and how it thinks. */
export interface Species { def: FoeDef; think: Brain }

export const deg = (d: number): number => (d * Math.PI) / 180;
export const dirOf = (a: number): Vec => ({ x: Math.sin(a), z: Math.cos(a) });
export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.z - b.z);
export const angleTo = (a: Vec, b: Vec): number => Math.atan2(b.x - a.x, b.z - a.z);
export const along = (p: Vec, a: number, d: number): Vec => ({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d });

export function set(foe: Foe, state: FoeState, move: string, span = 0): void {
  foe.state = state;
  foe.move = move;
  foe.span = span;
  foe.time = 0;
  // Per-state scratch: one-shot latches and counters.
  foe.mem.done = 0;
  foe.mem.n = 0;
  foe.mem.lock = 0;
}

export function halt(foe: Foe): void {
  foe.vel.x = 0;
  foe.vel.z = 0;
}

export function go(foe: Foe, angle: number, speed: number): void {
  foe.vel.x = Math.sin(angle) * speed;
  foe.vel.z = Math.cos(angle) * speed;
}

export function turn(foe: Foe, target: number, rate: number, dt: number): void {
  const d = Math.atan2(Math.sin(target - foe.facing), Math.cos(target - foe.facing));
  foe.facing += Math.max(-rate * dt, Math.min(rate * dt, d));
}

/** Direct when in sight, otherwise follow the flow field. */
export function toHero(foe: Foe, arena: Arena): number {
  if (arena.clearLine(foe.at, arena.hero.at)) return angleTo(foe.at, arena.hero.at);
  const p = arena.pathTo(foe.at);
  return p.x || p.z ? Math.atan2(p.x, p.z) : angleTo(foe.at, arena.hero.at);
}

/** Nearest heading to `angle` that isn't straight into a wall, so fleeing foes slide round. */
export function open(foe: Foe, arena: Arena, angle: number): number {
  const side = foe.uid % 2 ? 1 : -1;
  for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
    const a = angle + off * side;
    if (arena.clearLine(foe.at, along(foe.at, a, foe.radius + 0.9))) return a;
  }
  return angle + Math.PI;
}

/** Orbit the hero at a given radius, now and then changing direction. */
export function circle(foe: Foe, arena: Arena, dt: number, radius: number, speed: number): void {
  const d = dist(foe.at, arena.hero.at);
  const to = angleTo(foe.at, arena.hero.at);
  foe.mem.orbit ||= foe.uid % 2 ? 1 : -1;
  if (arena.random() < 1 - Math.exp(-0.35 * dt)) foe.mem.orbit *= -1;
  if (d > radius + 2 || !arena.clearLine(foe.at, arena.hero.at)) {
    go(foe, toHero(foe, arena), speed);
  } else {
    const radial = Math.max(-1, Math.min(1, (d - radius) * 1.5));
    let a = to + Math.atan2(foe.mem.orbit * (1 - Math.abs(radial) * 0.7), radial);
    if (!arena.clearLine(foe.at, along(foe.at, a, foe.radius + 0.6))) {
      foe.mem.orbit *= -1;
      a = open(foe, arena, a);
    }
    go(foe, a, speed * (0.45 + 0.3 * Math.abs(radial)));
  }
  turn(foe, to, 6, dt);
}

/** Waiting for an attack token: a loose ring, spread by uid. */
export function loiter(foe: Foe, arena: Arena, dt: number, speed: number): void {
  circle(foe, arena, dt, 2.6 + (foe.uid % 5) * 0.33, speed * 0.8);
}

/** Close in; `flank` bends the approach so a swarm arrives from several sides. */
export function approach(foe: Foe, arena: Arena, dt: number, speed: number, flank = 0, rate = 9): void {
  let a = toHero(foe, arena);
  const d = dist(foe.at, arena.hero.at);
  const bend = a + flank * Math.max(0, Math.min(1, (d - 1.5) / 3));
  if (flank && arena.clearLine(foe.at, along(foe.at, bend, 1.2))) a = bend;
  turn(foe, a, rate, dt);
  go(foe, a, speed);
}

/** True when the last step covered far less ground than asked: we hit something. */
export function stalled(foe: Foe, dt: number): boolean {
  const { px, pz, want } = foe.mem;
  const hit = !!want && Math.hypot(foe.at.x - (px ?? 0), foe.at.z - (pz ?? 0)) < want * 0.3;
  foe.mem.px = foe.at.x;
  foe.mem.pz = foe.at.z;
  foe.mem.want = Math.hypot(foe.vel.x, foe.vel.z) * dt;
  return hit;
}

/**
 * Shared wind-up: track the hero, then lock facing for the last `commit` seconds. Returns true on
 * the frame of the lock, which is when a ground warning can be drawn truthfully.
 */
export function aim(foe: Foe, arena: Arena, dt: number, commit: number, rate = 9): boolean {
  halt(foe);
  if (foe.time < foe.span - commit) {
    turn(foe, angleTo(foe.at, arena.hero.at), rate, dt);
    return false;
  }
  if (foe.mem.lock) return false;
  foe.mem.lock = 1;
  return true;
}

/** Recover, then back to chasing with a pause before the next attack. */
export function rest(foe: Foe, cooldown: number): void {
  halt(foe);
  if (foe.time >= foe.span) {
    foe.mem.cd = cooldown;
    set(foe, 'chase', foe.move);
  }
}

export const may = (foe: Foe): boolean => foe.mem.token === 1 && (foe.mem.cd ?? 0) <= 0;
export const inSight = (foe: Foe, arena: Arena): boolean => arena.clearLine(foe.at, arena.hero.at);

export type Brain = (foe: Foe, arena: Arena, dt: number) => void;

/** Out of reach and untouchable: under the ground or up in the dark. Always come back within a few seconds. */
export function away(foe: Foe, yes: boolean): void {
  foe.mem.away = yes ? 1 : 0;
}

export const brood = (foe: Foe, arena: Arena): number =>
  arena.foes.reduce((n, f) => n + (f.mem.owner === foe.uid && f.state !== 'dying' ? 1 : 0), 0);

/** Summon and tag the newcomer so the caller can count its own brood. */
export function summon(foe: Foe, arena: Arena, id: FoeId, at: Vec): void {
  const before = arena.foes.length;
  arena.summon(foe, id, arena.clearLine(foe.at, at) ? at : { ...foe.at });
  for (const f of arena.foes.slice(before)) f.mem.owner = foe.uid;
}
