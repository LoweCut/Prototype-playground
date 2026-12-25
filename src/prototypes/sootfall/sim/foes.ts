/**
 * Foe stats and AI. Think only steers and attacks: the game integrates vel, advances foe.time,
 * handles stun/knockback/death and hands out attack tokens (foe.mem.token).
 */
import type { Arena, Foe, FoeDef, FoeId, FoeState, Vec } from '../types';
// boss.ts imports helpers back from here: it must not call them at module load.
import { thinkSamovar } from './boss';

export const FOES: Record<FoeId, FoeDef> = {
  ashlouse: { id: 'ashlouse', name: 'Ashlouse', hp: 22, damage: 7, speed: 3.6, radius: 0.35, height: 0.45, xp: 3, heavy: 0, cost: 1 },
  thimbler: { id: 'thimbler', name: 'Thimbler', hp: 55, damage: 12, speed: 2, radius: 0.5, height: 0.8, xp: 9, heavy: 0.5, cost: 3 },
  dustmoth: { id: 'dustmoth', name: 'Dust Moth', hp: 20, damage: 7, speed: 3, radius: 0.4, height: 1.2, xp: 6, heavy: 0, flies: true, cost: 2 },
  matchmite: { id: 'matchmite', name: 'Matchmite', hp: 14, damage: 18, speed: 4.4, radius: 0.3, height: 0.65, xp: 5, heavy: 0, cost: 2 },
  crockback: { id: 'crockback', name: 'Crockback', hp: 115, damage: 22, speed: 1.5, radius: 0.75, height: 1.1, xp: 18, heavy: 0.8, cost: 5 },
  tallowgrub: { id: 'tallowgrub', name: 'Tallow Grub', hp: 35, damage: 6, speed: 2.2, radius: 0.45, height: 0.7, xp: 10, heavy: 0.2, cost: 3 },
  bobbin: { id: 'bobbin', name: 'Bobbin', hp: 45, damage: 8, speed: 2.6, radius: 0.55, height: 0.85, xp: 14, heavy: 0.3, cost: 4 },
  staghorn: { id: 'staghorn', name: 'Staghorn', hp: 125, damage: 22, speed: 2.1, radius: 0.85, height: 1.6, xp: 24, heavy: 0.85, cost: 6 },
  samovar: { id: 'samovar', name: 'Old Samovar', hp: 2200, damage: 22, speed: 1.7, radius: 1.8, height: 3, xp: 180, heavy: 1, cost: 30 },
};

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
function open(foe: Foe, arena: Arena, angle: number): number {
  const side = foe.uid % 2 ? 1 : -1;
  for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
    const a = angle + off * side;
    if (arena.clearLine(foe.at, along(foe.at, a, foe.radius + 0.9))) return a;
  }
  return angle + Math.PI;
}

/** Orbit the hero at a given radius, now and then changing direction. */
function circle(foe: Foe, arena: Arena, dt: number, radius: number, speed: number): void {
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
function loiter(foe: Foe, arena: Arena, dt: number): void {
  circle(foe, arena, dt, 2.6 + (foe.uid % 5) * 0.33, FOES[foe.id].speed * 0.8);
}

/** Close in; `flank` bends the approach so a swarm arrives from several sides. */
function approach(foe: Foe, arena: Arena, dt: number, speed: number, flank = 0, rate = 9): void {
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
function rest(foe: Foe, cooldown: number): void {
  halt(foe);
  if (foe.time >= foe.span) {
    foe.mem.cd = cooldown;
    set(foe, 'chase', foe.move);
  }
}

const may = (foe: Foe): boolean => foe.mem.token === 1 && (foe.mem.cd ?? 0) <= 0;
const inSight = (foe: Foe, arena: Arena): boolean => arena.clearLine(foe.at, arena.hero.at);

type Brain = (foe: Foe, arena: Arena, dt: number) => void;

const ashlouse: Brain = (foe, arena, dt) => {
  const def = FOES.ashlouse;
  const d = dist(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    if (may(foe) && d < 1.8 && inSight(foe, arena)) set(foe, 'windup', 'nip', 0.45);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt);
    else if (d < 1.1) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 9, dt); }
    else approach(foe, arena, dt, def.speed, ((foe.uid * 2.4) % 2 - 1) * 1.1);
  } else if (foe.state === 'windup') {
    aim(foe, arena, dt, 0.2);
    if (foe.time >= foe.span) set(foe, 'attack', 'nip', 0.22);
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, 5.5);
    if (!foe.mem.done && arena.strike(foe, { at: along(foe.at, foe.facing, 0.35), shape: 'circle', facing: foe.facing, size: 0.45, width: 0 }, def.damage, 3)) foe.mem.done = 1;
    if (foe.time >= foe.span) set(foe, 'recover', 'nip', 0.6);
  } else rest(foe, 0.3 + arena.random() * 0.5);
};

const thimbler: Brain = (foe, arena, dt) => {
  const def = FOES.thimbler;
  const d = dist(foe.at, arena.hero.at);
  const cone = { at: foe.at, shape: 'cone' as const, facing: foe.facing, size: 2.2, width: deg(100) };
  if (foe.state === 'chase') {
    if (may(foe) && d < 1.9 && inSight(foe, arena)) set(foe, 'windup', 'bash', 0.75);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt);
    // Slow to turn on purpose: that's the opening for getting round the shield.
    else if (d < 1.3) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 2.2, dt); }
    else approach(foe, arena, dt, def.speed, 0, 2.2);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.5, 3.5)) arena.warn(foe, { ...cone, at: { ...foe.at }, facing: foe.facing, time: foe.span - foe.time });
    if (foe.time >= foe.span) {
      set(foe, 'attack', 'bash', 0.25);
      arena.strike(foe, { ...cone, facing: foe.facing }, def.damage, 7);
      arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'bash' });
    }
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, 1.5);
    if (foe.time >= foe.span) set(foe, 'recover', 'bash', 1.1);
  } else rest(foe, 0.6);
};

const dustmoth: Brain = (foe, arena, dt) => {
  const def = FOES.dustmoth;
  const d = dist(foe.at, arena.hero.at);
  foe.mem.cd ??= 0.8 + arena.random() * 1.5;
  if (foe.state === 'chase') {
    if (may(foe) && d > 2.5 && d < 9.5 && inSight(foe, arena)) set(foe, 'windup', 'spit', 0.6);
    else if (d < 6) { go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), def.speed); turn(foe, angleTo(foe.at, arena.hero.at), 6, dt); }
    else circle(foe, arena, dt, 7, def.speed);
  } else if (foe.state === 'windup') {
    aim(foe, arena, dt, 0.2);
    if (foe.time >= foe.span) {
      set(foe, 'attack', 'spit', 0.2);
      for (const off of [-0.3, 0, 0.3]) arena.shoot(foe, { kind: 'dust', facing: foe.facing + off, speed: 4.5, damage: def.damage, radius: 0.22, range: 11 });
      arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'spit' });
    }
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.time >= foe.span) set(foe, 'recover', 'spit', 0.8);
  } else rest(foe, 1.4 + arena.random());
};

const BLAST = 1.9;
const matchmite: Brain = (foe, arena, dt) => {
  const def = FOES.matchmite;
  if (foe.state === 'chase') {
    if (dist(foe.at, arena.hero.at) < 2 && inSight(foe, arena)) {
      set(foe, 'windup', 'fuse', 0.8);
      halt(foe);
      arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: BLAST, width: 0, time: 0.8 });
    } else approach(foe, arena, dt, def.speed, Math.sin(foe.uid * 1.7) * 0.6);
  } else if (foe.state === 'windup') {
    halt(foe);
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'blast', 0.15);
    arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: BLAST, width: 0 }, def.damage, 9);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: BLAST, tone: 'fire' });
    for (const other of arena.foes) {
      if (other === foe || other.state === 'spawn' || other.state === 'dying') continue;
      if (dist(other.at, foe.at) > BLAST + other.radius) continue;
      other.hp -= def.damage;
      other.hurt = 0.15;
    }
    // The game sees hp 0 (and boom) and kills it like any other foe.
    foe.mem.boom = 1;
    foe.hp = 0;
  } else halt(foe);
};

const crockback: Brain = (foe, arena, dt) => {
  const def = FOES.crockback;
  const d = dist(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    if (may(foe) && d < 8.5 && inSight(foe, arena)) set(foe, 'windup', 'charge', 1.05);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt);
    else if (d < 2) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 3, dt); }
    else approach(foe, arena, dt, def.speed, 0, 3);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.8, 4)) arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size: 9, width: 1.6, time: foe.span - foe.time });
    if (foe.time >= foe.span) {
      set(foe, 'attack', 'charge', 0.75);
      foe.mem.want = 0;
      arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'charge' });
    }
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, 12);
    const wall = stalled(foe, dt) || !arena.clearLine(foe.at, along(foe.at, foe.facing, def.radius + 0.2));
    if (!foe.mem.done && arena.strike(foe, { at: along(foe.at, foe.facing, 0.3), shape: 'circle', facing: foe.facing, size: def.radius + 0.25, width: 0 }, def.damage, 10)) foe.mem.done = 1;
    if (wall) {
      halt(foe);
      foe.stunned = 1.5;
      set(foe, 'stagger', 'charge', 1.5);
      foe.mem.cd = 1;
      arena.emit({ type: 'blast', at: along(foe.at, foe.facing, def.radius), radius: 0.8, tone: 'dust' });
    } else if (foe.time >= foe.span) set(foe, 'recover', 'charge', 1.1);
  } else rest(foe, 1.8 + arena.random());
};

const tallowgrub: Brain = (foe, arena, dt) => {
  const def = FOES.tallowgrub;
  foe.mem.ward = (foe.mem.ward ?? 2) - dt;
  const friends = arena.foes.filter((f) => f !== foe && f.encounter === foe.encounter && f.state !== 'dying' && f.state !== 'spawn');
  if (foe.state === 'chase') {
    if (foe.mem.ward <= 0 && friends.some((f) => dist(f.at, foe.at) < 9)) {
      set(foe, 'windup', 'ward', 0.7);
      halt(foe);
      return;
    }
    const d = dist(foe.at, arena.hero.at);
    const away = angleTo(arena.hero.at, foe.at);
    const pack = friends.filter((f) => f.id !== 'tallowgrub');
    // Hide on the far side of the pack from the hero.
    const centre = { x: 0, z: 0 };
    for (const f of pack) { centre.x += f.at.x / pack.length; centre.z += f.at.z / pack.length; }
    const spot = pack.length ? along(centre, angleTo(arena.hero.at, centre), 2.2) : foe.at;
    if (d < 5) go(foe, open(foe, arena, away), def.speed);
    else if (dist(spot, foe.at) > 0.8) go(foe, open(foe, arena, angleTo(foe.at, spot)), def.speed * 0.8);
    else halt(foe);
    turn(foe, angleTo(foe.at, arena.hero.at), 5, dt);
  } else if (foe.state === 'windup') {
    halt(foe);
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'ward', 0.3);
    const near = friends
      .filter((f) => f.id !== 'tallowgrub' && f.id !== 'samovar' && dist(f.at, foe.at) < 9)
      .sort((a, b) => dist(a.at, foe.at) - dist(b.at, foe.at))
      .slice(0, 3);
    for (const f of near) f.shield = 25;
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'ward' });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.time >= foe.span) set(foe, 'recover', 'ward', 0.8);
  } else {
    halt(foe);
    if (foe.time >= foe.span) {
      foe.mem.ward = 5 - 0.3 - 0.8 - 0.7; // next ward lands 5 s after this one
      set(foe, 'chase', 'ward');
    }
  }
};

const BROOD = 4;
const bobbin: Brain = (foe, arena, dt) => {
  const def = FOES.bobbin;
  const d = dist(foe.at, arena.hero.at);
  foe.mem.cd ??= 0.6 + arena.random();
  foe.mem.call = (foe.mem.call ?? 3) - dt;
  const brood = arena.foes.reduce((n, f) => n + (f.mem.owner === foe.uid && f.state !== 'dying' ? 1 : 0), 0);
  if (foe.state === 'chase') {
    if (may(foe) && foe.mem.call <= 0 && brood <= BROOD - 2) set(foe, 'windup', 'call', 0.8);
    else if (may(foe) && d < 9 && inSight(foe, arena)) set(foe, 'windup', 'snare', 0.65);
    else if (d < 5) { go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), def.speed); turn(foe, angleTo(foe.at, arena.hero.at), 6, dt); }
    else circle(foe, arena, dt, 6, def.speed * 0.8);
  } else if (foe.state === 'windup') {
    aim(foe, arena, dt, 0.2);
    if (foe.time < foe.span) return;
    const move = foe.move;
    set(foe, 'attack', move, 0.25);
    if (move === 'snare') {
      arena.lob(foe, { kind: 'snare', to: { ...arena.hero.at }, time: 0.8, blast: 1.3, damage: def.damage });
    } else {
      foe.mem.call = 8;
      for (const side of [-1.9, 1.9]) summon(foe, arena, 'ashlouse', along(foe.at, foe.facing + side, 1.1));
    }
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.time >= foe.span) set(foe, 'recover', foe.move, 0.9);
  } else rest(foe, 2.2 + arena.random());
};

/** Summon and tag the newcomer so the caller can count its own brood. */
export function summon(foe: Foe, arena: Arena, id: FoeId, at: Vec): void {
  const before = arena.foes.length;
  arena.summon(foe, id, arena.clearLine(foe.at, at) ? at : { ...foe.at });
  for (const f of arena.foes.slice(before)) f.mem.owner = foe.uid;
}

const staghorn: Brain = (foe, arena, dt) => {
  const def = FOES.staghorn;
  const d = dist(foe.at, arena.hero.at);
  const cleave = { shape: 'cone' as const, size: 2.9, width: deg(150) };
  if (foe.state === 'chase') {
    const pound = (foe.mem.swings ?? 0) % 2 === 1;
    if (may(foe) && d < (pound ? 3.6 : 2.5) && inSight(foe, arena)) {
      foe.mem.swings = (foe.mem.swings ?? 0) + 1;
      foe.mem.twice = !pound && arena.random() < 0.35 ? 1 : 0;
      set(foe, 'windup', pound ? 'pound' : 'cleave', pound ? 0.9 : 0.75);
    } else if (foe.mem.token !== 1) loiter(foe, arena, dt);
    else if (d < 1.8) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 3, dt); }
    else approach(foe, arena, dt, def.speed, 0, 3.5);
  } else if (foe.state === 'windup') {
    const pound = foe.move === 'pound';
    if (aim(foe, arena, dt, pound ? 0.65 : 0.5, 5)) {
      const time = foe.span - foe.time;
      if (pound) arena.warn(foe, { at: along(foe.at, foe.facing, 2.1), shape: 'circle', facing: foe.facing, size: 2.1, width: 0, time });
      else arena.warn(foe, { ...cleave, at: { ...foe.at }, facing: foe.facing, time });
    }
    if (foe.time < foe.span) return;
    const move = foe.move;
    set(foe, 'attack', move, 0.25);
    if (move === 'pound') {
      const at = along(foe.at, foe.facing, 2.1);
      arena.strike(foe, { at, shape: 'circle', facing: foe.facing, size: 2.1, width: 0 }, def.damage * 1.15, 11);
      arena.emit({ type: 'blast', at, radius: 2.1, tone: 'dust' });
    } else arena.strike(foe, { ...cleave, at: foe.at, facing: foe.facing }, def.damage, 8);
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.time < foe.span) return;
    if (foe.move === 'cleave' && foe.mem.twice) {
      foe.mem.twice = 0;
      set(foe, 'windup', 'cleave', 0.6);
    } else set(foe, 'recover', foe.move, foe.move === 'pound' ? 1.4 : 1.1);
  } else rest(foe, 0.7);
};

const BRAINS: Record<FoeId, Brain> = {
  ashlouse, thimbler, dustmoth, matchmite, crockback, tallowgrub, bobbin, staghorn, samovar: thinkSamovar,
};

export function think(foe: Foe, arena: Arena, dt: number): void {
  if (foe.stunned > 0) { halt(foe); return; }
  if (foe.state === 'spawn' || foe.state === 'dying') return;
  if (foe.mem.cd !== undefined) foe.mem.cd -= dt;
  if (foe.state === 'idle') set(foe, 'chase', foe.move);
  if (foe.state === 'stagger') {
    halt(foe);
    if (foe.time >= foe.span) set(foe, 'chase', foe.move);
    return;
  }
  BRAINS[foe.id](foe, arena, dt);
}

/** Thimbler's shield stops anything from the front ±65° unless it's swinging or reeling. */
export function blocks(foe: Foe, dirOfHit: Vec): boolean {
  if (foe.id !== 'thimbler' || foe.stunned > 0) return false;
  if (foe.state !== 'idle' && foe.state !== 'chase' && foe.state !== 'windup') return false;
  const len = Math.hypot(dirOfHit.x, dirOfHit.z);
  if (!len) return false;
  const facing = dirOf(foe.facing);
  return -(dirOfHit.x * facing.x + dirOfHit.z * facing.z) / len >= Math.cos(deg(65));
}
