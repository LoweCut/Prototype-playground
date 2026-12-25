/**
 * Old Samovar. A fixed rotation per phase so it can be learned; every move ends in a recover of
 * at least a second, which is the player's turn.
 */
import type { Arena, Foe, FoeDef, Vec } from '../types';
import { aim, along, angleTo, dist, go, halt, set, stalled, summon, toHero, turn, type Species } from './brain';

const DEF: FoeDef = {
  id: 'samovar', name: 'Old Samovar', hp: 2200, damage: 22, speed: 1.7, radius: 1.8, height: 3, xp: 180, heavy: 1, cost: 30,
  material: 'brass', voice: 'boil', boss: { wakes: 'Old Samovar wakes', turns: 'Old Samovar boils over' },
};

type Move = 'pinch' | 'slam' | 'steam' | 'pour' | 'brood' | 'spin' | 'whistle' | 'crown' | 'backdraft';

const ROTATION: Move[][] = [
  ['pinch', 'steam', 'crown', 'pinch', 'slam'],
  ['pour', 'pinch', 'brood', 'crown', 'slam', 'steam', 'pinch'],
  ['spin', 'pinch', 'backdraft', 'whistle', 'pour', 'slam', 'brood', 'crown', 'spin', 'steam', 'backdraft'],
];
const WINDUP: Record<Move, number> = { pinch: 0.85, slam: 1.05, steam: 0.85, pour: 0.9, brood: 0.8, spin: 1.1, whistle: 1, crown: 1, backdraft: 1.4 };
const ACTIVE: Record<Move, number> = { pinch: 0.25, slam: 0.3, steam: 1.8, pour: 0.4, brood: 0.4, spin: 3, whistle: 0.8, crown: 0.8, backdraft: 0.4 };
const RECOVER: Record<Move, number> = { pinch: 1.5, slam: 1.9, steam: 1.6, pour: 1.4, brood: 1.2, spin: 2.3, whistle: 1.6, crown: 1.5, backdraft: 1.8 };

const PINCH = { shape: 'cone' as const, size: 4.4, width: (110 * Math.PI) / 180 };
const SLAM = 4.2;
const SWEEP = (150 * Math.PI) / 180;
const SHOTS = 19;
const SPIN_SPEED = 9.5;
/** Coals land in a ring this far out; hugging the urn is safe. */
const CROWN = { count: 10, ring: 5.4, radius: 1.6 };
/** Fire out of every side but its face. */
const DRAFT = { size: 7.5, width: (260 * Math.PI) / 180 };
const draft = (foe: Foe) => ({ at: foe.at, shape: 'cone' as const, facing: (foe.mem.face ?? 0) + Math.PI, ...DRAFT });

const tempo = (foe: Foe): number => (foe.phase >= 3 ? 0.82 : 1);

function begin(foe: Foe, arena: Arena, move: Move): void {
  set(foe, 'windup', move, WINDUP[move] * tempo(foe));
  foe.mem.hits = foe.phase >= 3 ? 3 : 2;
  foe.mem.bounces = 3;
  foe.mem.sweep = arena.random() < 0.5 ? 1 : -1;
  halt(foe);
  // Circles centred on itself don't depend on aim, so warn for the whole wind-up.
  if (move === 'slam') arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: SLAM, width: 0, time: foe.span });
  if (move === 'whistle') arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: 2.8, width: 0, time: foe.span });
  if (move === 'backdraft') {
    // It turns its face away from you, so the safe side has to be run to.
    foe.mem.face = angleTo(foe.at, arena.hero.at) + (foe.mem.sweep ?? 1) * 1.9;
    arena.warn(foe, { ...draft(foe), time: foe.span });
  }
}

/** Warning strip for a roll leg: as far as the wall. */
function warnRoll(foe: Foe, arena: Arena): void {
  let len = 0;
  while (len < 20 && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.5))) len += 0.5;
  arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size: len + foe.radius, width: foe.radius * 2, time: foe.span - foe.time });
}

function ring(foe: Foe, arena: Arena): void {
  const slots = 26;
  const gap = Math.floor(arena.random() * slots);
  for (let i = 0; i < slots; i++) {
    // Two gaps on opposite sides, each a few slots wide.
    if ((i - gap + slots) % (slots / 2) < 3) continue;
    arena.shoot(foe, { kind: 'ember', facing: (i / slots) * Math.PI * 2, speed: 5, damage: DEF.damage * 0.6, radius: 0.25, range: 15 });
  }
}

/** The instant the wind-up ends. */
function release(foe: Foe, arena: Arena, move: Move): void {
  const dmg = DEF.damage;
  set(foe, 'attack', move, ACTIVE[move]);
  if (move === 'pinch') {
    arena.strike(foe, { ...PINCH, at: foe.at, facing: foe.facing }, dmg * 0.9, 9);
  } else if (move === 'slam') {
    arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: SLAM, width: 0 }, dmg * 1.2, 13);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: SLAM, tone: 'dust' });
  } else if (move === 'steam') {
    foe.mem.base = foe.facing;
  } else if (move === 'pour') {
    const hero = arena.hero.at;
    const spots: Vec[] = [{ ...hero }];
    const count = foe.phase >= 3 ? 4 : 3;
    const spin = arena.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) spots.push(along(hero, spin + (i / count) * Math.PI * 2, 2.6 + arena.random()));
    for (const to of spots) arena.lob(foe, { kind: 'steam', to, time: 1, blast: 1.4, damage: dmg * 0.7 });
  } else if (move === 'brood') {
    let alive = arena.foes.reduce((n, f) => n + (f.mem.owner === foe.uid && f.state !== 'dying' ? 1 : 0), 0);
    const ids = foe.phase >= 3 ? (['ashlouse', 'matchmite', 'ashlouse', 'matchmite'] as const) : (['ashlouse', 'ashlouse', 'ashlouse'] as const);
    for (let i = 0; i < ids.length && alive < 6; i++, alive++) {
      summon(foe, arena, ids[i] ?? 'ashlouse', along(foe.at, foe.facing + Math.PI * (0.5 + i / 3), foe.radius + 0.8));
    }
  } else if (move === 'spin') {
    foe.mem.want = 0;
  } else if (move === 'crown') {
    for (let i = 0; i < CROWN.count; i++) {
      const to = along(foe.at, foe.facing + (i / CROWN.count) * Math.PI * 2, CROWN.ring);
      arena.lob(foe, { kind: 'ember', to, time: 0.8, blast: CROWN.radius, damage: dmg * 0.8, leaves: i % 3 ? undefined : { kind: 'fire', radius: 1, seconds: 2.5 } });
    }
  } else if (move === 'backdraft') {
    arena.strike(foe, draft(foe), dmg, 12);
    for (const a of [-1.9, 0, 1.9]) {
      const at = along(foe.at, draft(foe).facing + a, 4.6);
      arena.emit({ type: 'blast', at, radius: 2, tone: 'fire' });
      arena.zone('fire', at, 1.1, 2);
    }
  } else {
    arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: 2.8, width: 0 }, dmg * 0.5, 10);
    ring(foe, arena);
  }
  arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });
}

function windup(foe: Foe, arena: Arena, dt: number): void {
  const move = foe.move as Move;
  if (move === 'pinch') {
    // Follow-up pinches are shorter but keep the same 0.45 s warning.
    if (aim(foe, arena, dt, 0.45, 3.5)) arena.warn(foe, { ...PINCH, at: { ...foe.at }, facing: foe.facing, time: foe.span - foe.time });
  } else if (move === 'steam') {
    if (aim(foe, arena, dt, 0.5, 3)) arena.warn(foe, { at: { ...foe.at }, shape: 'cone', facing: foe.facing, size: 8, width: SWEEP, time: foe.span - foe.time });
  } else if (move === 'spin') {
    // After a bounce the heading is already set, so don't re-aim.
    if (foe.mem.bounces === 3) {
      if (aim(foe, arena, dt, 0.8, 4)) warnRoll(foe, arena);
    } else halt(foe);
  } else if (move === 'backdraft') {
    halt(foe);
    turn(foe, foe.mem.face ?? foe.facing, 8, dt);
  } else halt(foe);
  if (foe.time >= foe.span) release(foe, arena, move);
}

function roll(foe: Foe, arena: Arena, dt: number): void {
  go(foe, foe.facing, SPIN_SPEED);
  const reach = foe.radius + 0.35;
  const dx = Math.sin(foe.facing);
  const dz = Math.cos(foe.facing);
  const wallX = !arena.clearLine(foe.at, { x: foe.at.x + Math.sign(dx) * reach, z: foe.at.z }) && Math.abs(dx) > 0.15;
  const wallZ = !arena.clearLine(foe.at, { x: foe.at.x, z: foe.at.z + Math.sign(dz) * reach }) && Math.abs(dz) > 0.15;
  const stuck = stalled(foe, dt);
  if (!foe.mem.done && arena.strike(foe, { at: foe.at, shape: 'circle', facing: foe.facing, size: foe.radius + 0.2, width: 0 }, DEF.damage, 14)) foe.mem.done = 1;
  if (!wallX && !wallZ && !stuck && foe.time < foe.span) return;
  halt(foe);
  arena.emit({ type: 'blast', at: along(foe.at, foe.facing, foe.radius), radius: 1.2, tone: 'dust' });
  const left = foe.mem.bounces ?? 0;
  if (left <= 0) {
    set(foe, 'recover', 'spin', RECOVER.spin);
    return;
  }
  // Reflect off the wall, then lean towards the hero so it stays a threat.
  let bounced = Math.atan2(wallX ? -dx : dx, wallZ ? -dz : dz);
  if (!wallX && !wallZ) bounced = foe.facing + Math.PI;
  const lean = angleTo(foe.at, arena.hero.at) - bounced;
  foe.facing = bounced + Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(lean), Math.cos(lean))));
  set(foe, 'windup', 'spin', 0.5);
  foe.mem.bounces = left - 1;
  warnRoll(foe, arena);
}

function attack(foe: Foe, arena: Arena, dt: number): void {
  const move = foe.move as Move;
  if (move === 'spin') { roll(foe, arena, dt); return; }
  halt(foe);
  if (move === 'steam') {
    const base = foe.mem.base ?? foe.facing;
    const sweep = foe.mem.sweep ?? 1;
    // Catch up on every shot due, so the fan is the same at any frame rate.
    const due = Math.min(SHOTS, Math.floor((foe.time / foe.span) * SHOTS) + 1);
    for (let i = foe.mem.n ?? 0; i < due; i++) {
      foe.facing = base + sweep * SWEEP * (i / (SHOTS - 1) - 0.5);
      arena.shoot(foe, { kind: 'steam', facing: foe.facing, speed: 7, damage: DEF.damage * 0.55, radius: 0.35, range: 11 });
    }
    foe.mem.n = due;
  } else if (move === 'whistle' && foe.phase >= 3 && !foe.mem.done && foe.time >= 0.6) {
    foe.mem.done = 1;
    ring(foe, arena);
  }
  if (foe.time < foe.span) return;
  if (move === 'pinch' && (foe.mem.hits ?? 0) > 1) {
    const hits = (foe.mem.hits ?? 0) - 1;
    set(foe, 'windup', 'pinch', 0.7);
    foe.mem.hits = hits;
  } else set(foe, 'recover', move, RECOVER[move] * (foe.phase >= 3 ? 0.85 : 1));
}

function thinkSamovar(foe: Foe, arena: Arena, dt: number): void {
  foe.phase ||= 1;
  foe.mem.cd ??= 1.2;
  const want = foe.hp <= foe.maxHp * 0.33 ? 3 : foe.hp <= foe.maxHp * 0.66 ? 2 : 1;
  // Change between moves only, never yanking a telegraphed attack away.
  if (want > foe.phase && (foe.state === 'chase' || foe.state === 'recover')) {
    foe.phase = want;
    foe.mem.step = 0;
    halt(foe);
    set(foe, 'recover', 'boil', 1.6);
    arena.emit({ type: 'boss', what: 'phase', phase: want });
  }
  if (foe.state === 'windup') windup(foe, arena, dt);
  else if (foe.state === 'attack') attack(foe, arena, dt);
  else if (foe.state === 'recover') {
    halt(foe);
    if (foe.time >= foe.span) {
      foe.mem.cd = foe.phase >= 3 ? 0.2 : 0.5;
      set(foe, 'chase', foe.move);
    }
  } else {
    const rotation = ROTATION[foe.phase - 1] ?? [];
    const move = rotation[(foe.mem.step ?? 0) % rotation.length] ?? 'slam';
    const d = dist(foe.at, arena.hero.at);
    const reach = move === 'pinch' ? PINCH.size - 0.6 : move === 'slam' ? SLAM - 0.4 : move === 'crown' ? 8 : move === 'backdraft' ? 6 : Infinity;
    if ((foe.mem.cd ?? 0) <= 0 && d < reach) {
      foe.mem.step = (foe.mem.step ?? 0) + 1;
      begin(foe, arena, move);
      return;
    }
    // Kited too long: skip to the next move rather than plodding after the hero.
    if ((foe.mem.cd ?? 0) <= -2.5) {
      foe.mem.step = (foe.mem.step ?? 0) + 1;
      foe.mem.cd = 0;
    }
    turn(foe, angleTo(foe.at, arena.hero.at), 3, dt);
    if (d > 3.2) go(foe, toHero(foe, arena), DEF.speed);
    else halt(foe);
  }
}

export const samovar: Species = { def: DEF, think: thinkSamovar };
