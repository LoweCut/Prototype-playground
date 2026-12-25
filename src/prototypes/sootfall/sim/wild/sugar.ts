/** The Sugarworks: tong-bearing soldier ants, crystal-backed mites and Queen Treacle in her bowl. */
import type { Arena, Foe, FoeDef, Vec } from '../../types';
import {
  aim, along, angleTo, approach, brood, circle, deg, dist, go, halt, inSight, loiter, may, open, rest, set, stalled, summon, turn,
  type Brain, type Species,
} from '../brain';
import { foeHealth } from '../progression';
import { vary, type Habits, type Twist } from '../twist';
import { makeBoss } from '../bosskit';

const tongsman: FoeDef = { id: 'tongsman', name: 'Tongsman', hp: 52, damage: 14, speed: 2.6, radius: 0.5, height: 1.15, xp: 10, heavy: 0.5, cost: 3, material: 'tin', voice: 'snip', drop: 0.14 };
const prismite: FoeDef = { id: 'prismite', name: 'Prism Mite', hp: 42, damage: 14, speed: 2.3, radius: 0.5, height: 1.1, xp: 10, heavy: 0.5, cost: 3, material: 'glass', voice: 'chime', drop: 0.15, role: 'ranged' };
const treacle: FoeDef = {
  id: 'treacle', name: 'Queen Treacle', hp: 2200, damage: 24, speed: 1.6, radius: 1.7, height: 3.4, xp: 180, heavy: 1, cost: 30,
  material: 'brass', voice: 'chime', boss: { wakes: 'Queen Treacle wakes', turns: 'Queen Treacle bubbles up' },
};

/** Remember where a warning was drawn from, so a shove can't move the blow off it. */
function mark(foe: Foe): void {
  foe.mem.ox = foe.at.x;
  foe.mem.oz = foe.at.z;
}
const origin = (foe: Foe): Vec => ({ x: foe.mem.ox ?? foe.at.x, z: foe.mem.oz ?? foe.at.z });

// ---------- Shared by the twists ----------

const disc = (at: Vec, size: number) => ({ at: { ...at }, shape: 'circle' as const, facing: 0, size, width: 0 });

/** How far a lane runs before a wall. */
function lane(foe: Foe, arena: Arena, max: number): number {
  let len = 0;
  while (len < max && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.5))) len += 0.5;
  return len;
}

/** Warn a dash from here and remember it. */
function warnLane(foe: Foe, arena: Arena, max: number, half: number, left: number): void {
  mark(foe);
  foe.mem.len = lane(foe, arena, max);
  arena.warn(foe, { at: origin(foe), shape: 'line', facing: foe.facing, size: foe.mem.len + half, width: half * 2, time: left });
}

/** Run the warned lane, hitting once. True when it has arrived or met a wall. */
function runLane(foe: Foe, arena: Arena, dt: number, speed: number, half: number, damage: number): boolean {
  const left = (foe.mem.len ?? 0) - dist(origin(foe), foe.at);
  const stuck = stalled(foe, dt);
  if (!foe.mem.done && arena.strike(foe, disc(foe.at, half), damage, 5)) foe.mem.done = 1;
  if (left <= 0.02 || (stuck && foe.time > 0.1)) { halt(foe); return true; }
  go(foe, foe.facing, Math.min(speed, left / dt));
  return false;
}

// ---------- What the common bugs do with sugar ----------

/** Rolls through, leaving a sticky dab where it stops. */
const gumroll: Twist = {
  name: 'gumroll', near: 1.2, far: 3.2, odds: 0.15, windup: 0.5, active: 0.5, recover: 0.6, commit: 0.4,
  lock: (foe, arena, left) => warnLane(foe, arena, Math.min(4, dist(foe.at, arena.hero.at) + 1), 0.45, left),
  hit: (foe) => { foe.mem.want = 0; },
  during(foe, arena, dt) {
    if (!runLane(foe, arena, dt, 9, 0.45, 7) && foe.time < foe.span) return;
    arena.zone('treacle', { ...foe.at }, 0.7, 2.2);
    return true;
  },
};

const TOFFEE = 1.7;
/** A softer bang that leaves toffee, so the way you backed off matters. */
const toffee: Twist = {
  name: 'toffee', far: 2.1, odds: 0.5, windup: 0.85, active: 0.15, recover: 0.7,
  start: (foe, arena) => arena.warn(foe, { ...disc(foe.at, TOFFEE), time: foe.span }),
  hit(foe, arena) {
    arena.strike(foe, disc(foe.at, TOFFEE), 16, 8);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: TOFFEE, tone: 'sugar' });
    arena.zone('treacle', { ...foe.at }, 0.9, 2.5);
    for (const other of arena.foes) {
      if (other === foe || other.state === 'spawn' || other.state === 'dying' || dist(other.at, foe.at) > TOFFEE + other.radius) continue;
      other.hp -= Math.round(18 * foeHealth(arena.level.threat));
      other.hurt = 0.15;
    }
    foe.mem.boom = 1;
    foe.hp = 0;
  },
};

const GEODE = 1.9;
/** The pot cracks open: a slam, then six shards. Back off and stand between two. */
const geode: Twist = {
  name: 'geode', far: 4.2, odds: 0.45, windup: 1, active: 0.3, recover: 1.3,
  start(foe, arena) {
    // The hero starts in a gap between shards.
    foe.facing = angleTo(foe.at, arena.hero.at);
    mark(foe);
    arena.warn(foe, { ...disc(foe.at, GEODE), time: foe.span });
  },
  hit(foe, arena) {
    arena.strike(foe, disc(origin(foe), GEODE), 22, 9);
    arena.emit({ type: 'blast', at: origin(foe), radius: GEODE, tone: 'sugar' });
    for (let i = 0; i < 6; i++) arena.shoot(foe, { kind: 'sugar', facing: foe.facing + deg(30 + i * 60), speed: 5, damage: 10, radius: 0.22, range: 7 });
  },
};

const SEAM = { from: 1.8, step: 0.95, count: 6, radius: 0.55, gap: 0.09, split: 0.55 };
const seamAt = (foe: Foe, side: number, i: number): Vec => along(origin(foe), foe.facing + side * SEAM.split, SEAM.from + i * SEAM.step);
/** Two crystal seams fork past the hero: the way through is up the middle. */
const seam: Twist = {
  name: 'seam', near: 0.9, far: 7.5, odds: 0.3, windup: 0.95, active: SEAM.count * SEAM.gap + 0.05, recover: 1.3, commit: 0.65,
  lock(foe, arena, left) {
    mark(foe);
    for (const [key, side] of [['smA', 1], ['smB', -1]] as const) {
      let n = 0;
      for (; n < SEAM.count; n++) {
        const at = seamAt(foe, side, n);
        if (!arena.clearLine(foe.at, at)) break;
        arena.warn(foe, { ...disc(at, SEAM.radius), time: left + n * SEAM.gap });
      }
      foe.mem[key] = n;
    }
    foe.mem.smHit = 0;
  },
  hit: () => {},
  during(foe, arena) {
    for (let i = foe.mem.n ?? 0; i < SEAM.count && foe.time >= i * SEAM.gap; i++) {
      for (const [key, side] of [['smA', 1], ['smB', -1]] as const) {
        if (i >= (foe.mem[key] ?? 0)) continue;
        const at = seamAt(foe, side, i);
        if (!foe.mem.smHit && arena.strike(foe, disc(at, SEAM.radius), 22, 7)) foe.mem.smHit = 1;
        arena.emit({ type: 'blast', at, radius: SEAM.radius, tone: 'sugar' });
      }
      foe.mem.n = i + 1;
    }
  },
};

const SET = { throw: 0.8, after: 0.75, radius: 1.2 };
/** A glob of treacle holds the spot, then it sets hard and shatters. Get out of it. */
const setting: Twist = {
  name: 'setting', near: 0.9, far: 6.5, odds: 0.2, windup: SET.throw, active: SET.after + 0.1, recover: 1.2,
  start(foe, arena) {
    const to = { ...arena.hero.at };
    foe.facing = angleTo(foe.at, to);
    foe.mem.stX = to.x;
    foe.mem.stZ = to.z;
    arena.lob(foe, { kind: 'sugar', to, time: SET.throw, blast: SET.radius, damage: 8, leaves: { kind: 'treacle', radius: SET.radius, seconds: 2.5 } });
    arena.warn(foe, { ...disc(to, SET.radius), time: SET.throw + SET.after });
  },
  hit: () => {},
  during(foe, arena) {
    if (foe.mem.done || foe.time < SET.after) return;
    foe.mem.done = 1;
    const at = { x: foe.mem.stX ?? foe.at.x, z: foe.mem.stZ ?? foe.at.z };
    arena.strike(foe, disc(at, SET.radius), 22, 8);
    arena.emit({ type: 'blast', at, radius: SET.radius, tone: 'sugar' });
  },
};

// ---------- Tongsman ----------

const SNAP = { shape: 'cone' as const, size: 2.7, width: deg(55) };

const tongs: Brain = (foe, arena, dt) => {
  const d = dist(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    if (may(foe) && d < 2.4 && inSight(foe, arena)) set(foe, 'windup', 'snap', 0.7);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt, tongsman.speed);
    else if (d < 1.6) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 3, dt); }
    else approach(foe, arena, dt, tongsman.speed, 0, 4);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.45, 4)) {
      mark(foe);
      arena.warn(foe, { ...SNAP, at: origin(foe), facing: foe.facing, time: foe.span - foe.time });
    }
    if (foe.time < foe.span) return;
    const move = foe.move;
    set(foe, 'attack', move, 0.2);
    foe.mem.missed = arena.strike(foe, { ...SNAP, at: origin(foe), facing: foe.facing }, tongsman.damage, 6) ? 0 : 1;
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, 3);
    if (foe.time < foe.span) return;
    halt(foe);
    if (foe.move === 'snap' && foe.mem.missed && arena.random() < 0.8) set(foe, 'windup', 'snap2', 0.6);
    else set(foe, 'recover', foe.move, 0.9);
  } else rest(foe, 0.3 + arena.random() * 0.4);
};

/** Flings treacle at your feet and follows it in down a straight lane. */
const dip: Twist = {
  name: 'dip', near: 2.5, far: 6, odds: 0.3, windup: 0.95, active: 0.65, recover: 1.1, commit: 0.7,
  lock(foe, arena, left) {
    warnLane(foe, arena, Math.min(6.5, dist(foe.at, arena.hero.at) + 1), 0.55, left);
    arena.lob(foe, { kind: 'sugar', to: { ...arena.hero.at }, time: left, blast: 1, damage: 4, leaves: { kind: 'treacle', radius: 1, seconds: 2.5 } });
  },
  hit: (foe) => { foe.mem.want = 0; },
  during: (foe, arena, dt) => runLane(foe, arena, dt, 11, 0.55, 14),
};

const SPLINTER = { shape: 'cone' as const, size: 2.2, width: deg(60) };
/** Crushes a lump in the tongs: the snap, then three shards going on. Step well aside. */
const splinter: Twist = {
  name: 'splinter', far: 3.2, odds: 0.25, windup: 0.8, active: 0.25, recover: 1, commit: 0.5,
  lock(foe, arena, left) {
    mark(foe);
    arena.warn(foe, { ...SPLINTER, at: origin(foe), facing: foe.facing, time: left });
  },
  hit(foe, arena) {
    arena.strike(foe, { ...SPLINTER, at: origin(foe), facing: foe.facing }, 13, 6);
    arena.emit({ type: 'blast', at: along(origin(foe), foe.facing, 1.7), radius: 0.7, tone: 'sugar' });
    for (const off of [-0.45, 0, 0.45]) arena.shoot(foe, { kind: 'sugar', facing: foe.facing + off, speed: 6, damage: 7, radius: 0.22, range: 8 });
  },
};

// ---------- Prism Mite ----------

export const SPIKE = { from: 0.9, step: 0.95, count: 6, radius: 0.6, gap: 0.09 };

const prism: Brain = (foe, arena, dt) => {
  const d = dist(foe.at, arena.hero.at);
  foe.mem.cd ??= 0.6 + arena.random() * 1.5;
  if (foe.state === 'chase') {
    if (may(foe) && d < 7.5 && inSight(foe, arena)) {
      foe.mem.turnNo = (foe.mem.turnNo ?? foe.uid) + 1;
      if (foe.mem.turnNo % 3 === 0) set(foe, 'windup', 'volley', 0.6);
      else set(foe, 'windup', 'stamp', 0.75);
    } else if (d < 3.5) { go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), prismite.speed); turn(foe, angleTo(foe.at, arena.hero.at), 6, dt); }
    else circle(foe, arena, dt, 5.5, prismite.speed);
  } else if (foe.state === 'windup') {
    const stamp = foe.move === 'stamp';
    if (aim(foe, arena, dt, stamp ? 0.55 : 0.25, 5) && stamp) {
      mark(foe);
      let n = 0;
      for (; n < SPIKE.count; n++) {
        const at = along(foe.at, foe.facing, SPIKE.from + n * SPIKE.step);
        if (!arena.clearLine(foe.at, at)) break;
        arena.warn(foe, { at, shape: 'circle', facing: 0, size: SPIKE.radius, width: 0, time: foe.span - foe.time + n * SPIKE.gap });
      }
      foe.mem.spikes = n;
    }
    if (foe.time < foe.span) return;
    const move = foe.move;
    set(foe, 'attack', move, move === 'stamp' ? Math.max(0.2, (foe.mem.spikes ?? 0) * SPIKE.gap) : 0.25);
    if (move === 'volley') {
      for (const off of [-0.28, 0, 0.28]) arena.shoot(foe, { kind: 'sugar', facing: foe.facing + off, speed: 5.5, damage: prismite.damage * 0.7, radius: 0.22, range: 10 });
    }
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.move === 'stamp') {
      // Catch up on every step due, so a long frame skips none.
      for (let i = foe.mem.n ?? 0; i < (foe.mem.spikes ?? 0) && foe.time >= i * SPIKE.gap; i++) {
        const at = along(origin(foe), foe.facing, SPIKE.from + i * SPIKE.step);
        arena.strike(foe, { at, shape: 'circle', facing: 0, size: SPIKE.radius, width: 0 }, prismite.damage, 4);
        arena.emit({ type: 'blast', at, radius: SPIKE.radius, tone: 'sugar' });
        foe.mem.n = i + 1;
      }
    }
    if (foe.time >= foe.span && (foe.move !== 'stamp' || (foe.mem.n ?? 0) >= (foe.mem.spikes ?? 0))) set(foe, 'recover', foe.move, 0.8);
  } else rest(foe, 0.5 + arena.random() * 0.7);
};

const BLOOM = { out: 1.7, radius: 0.8, after: 0.65 };
const petal = (foe: Foe, i: number): Vec => along({ x: foe.mem.blX ?? foe.at.x, z: foe.mem.blZ ?? foe.at.z }, foe.facing + deg(45) + (i * Math.PI) / 2, BLOOM.out);
/** A crystal under you, then four round it: step out, then back onto the spent one. */
const bloom: Twist = {
  name: 'bloom', near: 2, far: 7.5, odds: 0.3, windup: 0.85, active: BLOOM.after + 0.1, recover: 1,
  start(foe, arena) {
    foe.facing = angleTo(foe.at, arena.hero.at);
    foe.mem.blX = arena.hero.at.x;
    foe.mem.blZ = arena.hero.at.z;
    arena.warn(foe, { ...disc(arena.hero.at, BLOOM.radius), time: foe.span });
    for (let i = 0; i < 4; i++) arena.warn(foe, { ...disc(petal(foe, i), BLOOM.radius), time: foe.span + BLOOM.after });
  },
  hit(foe, arena) {
    const at = { x: foe.mem.blX ?? foe.at.x, z: foe.mem.blZ ?? foe.at.z };
    arena.strike(foe, disc(at, BLOOM.radius), 13, 4);
    arena.emit({ type: 'blast', at, radius: BLOOM.radius, tone: 'sugar' });
  },
  during(foe, arena) {
    if (foe.mem.done || foe.time < BLOOM.after) return;
    foe.mem.done = 1;
    let hit = false;
    for (let i = 0; i < 4; i++) {
      const at = petal(foe, i);
      if (!hit) hit = arena.strike(foe, disc(at, BLOOM.radius), 13, 4);
      arena.emit({ type: 'blast', at, radius: BLOOM.radius, tone: 'sugar' });
    }
  },
};

const SHIVER = 1.5;
function shards(foe: Foe, arena: Arena, turned: number): void {
  for (let i = 0; i < 8; i++) arena.shoot(foe, { kind: 'sugar', facing: foe.facing + turned + (i / 8) * Math.PI * 2, speed: 4.5, damage: 7, radius: 0.2, range: 6 });
}
/** Shakes off its back in two rings, the second filling the first one's gaps. */
const shiver: Twist = {
  name: 'shiver', far: 4, odds: 0.3, windup: 0.85, active: 0.6, recover: 1.2,
  start(foe, arena) {
    foe.facing = angleTo(foe.at, arena.hero.at);
    mark(foe);
    arena.warn(foe, { ...disc(foe.at, SHIVER), time: foe.span });
  },
  hit(foe, arena) {
    arena.strike(foe, disc(origin(foe), SHIVER), 12, 7);
    arena.emit({ type: 'blast', at: origin(foe), radius: SHIVER, tone: 'sugar' });
    shards(foe, arena, deg(22.5));
  },
  during(foe, arena) {
    if (foe.mem.done || foe.time < 0.5) return;
    foe.mem.done = 1;
    shards(foe, arena, 0);
  },
};

// ---------- Queen Treacle ----------

const LADLE = { out: 3, radius: 2.5 };
const RAY = { from: 2.3, step: 1.3, count: 8, radius: 0.72, gap: 0.09 };
const ROLL = 9;
const POUR = 1.2;

const ladleAt = (foe: Foe): Vec => along(origin(foe), foe.facing, LADLE.out);
/** Spokes of the current crystal pattern, as angles. */
const rayAngle = (foe: Foe, i: number): number => (foe.mem.base ?? 0) + (i - (foe.mem.offset ?? 0)) * (foe.mem.spread ?? 0);

/** Warn every step of every spoke at once, each timed to when it erupts. */
function warnRays(foe: Foe, arena: Arena, spokes: number, base: number, spread: number, offset: number, left: number): void {
  mark(foe);
  foe.mem.base = base;
  foe.mem.spread = spread;
  foe.mem.offset = offset;
  foe.mem.spokes = spokes;
  for (let s = 0; s < spokes; s++) {
    let n = 0;
    for (; n < RAY.count; n++) {
      const at = along(foe.at, rayAngle(foe, s), RAY.from + n * RAY.step);
      if (!arena.clearLine(foe.at, at)) break;
      arena.warn(foe, { at, shape: 'circle', facing: 0, size: RAY.radius, width: 0, time: left + n * RAY.gap });
    }
    foe.mem[`ray${s}`] = n;
  }
}

function eruptRays(foe: Foe, arena: Arena): void {
  for (let i = foe.mem.n ?? 0; i < RAY.count && foe.time >= i * RAY.gap; i++) {
    for (let s = 0; s < (foe.mem.spokes ?? 0); s++) {
      if (i >= (foe.mem[`ray${s}`] ?? 0)) continue;
      const at = along(origin(foe), rayAngle(foe, s), RAY.from + i * RAY.step);
      arena.strike(foe, { at, shape: 'circle', facing: 0, size: RAY.radius, width: 0 }, treacle.damage * 0.85, 6);
      arena.emit({ type: 'blast', at, radius: RAY.radius, tone: 'sugar' });
    }
    foe.mem.n = i + 1;
  }
}

/** Sugar cubes thrown in a ring round the hero with one way out, then one on the middle. */
function cubes(foe: Foe, arena: Arena): void {
  const hero = { ...arena.hero.at };
  const slots = 10;
  const first = Math.floor(arena.random() * slots);
  let gap = first;
  // The way out must be open floor.
  for (let k = 0; k < slots; k++) {
    gap = (first + k) % slots;
    if (arena.clearLine(hero, along(hero, ((gap + 0.5) / slots) * Math.PI * 2, 3.8))) break;
  }
  for (let i = 0; i < slots; i++) {
    if (i === gap || i === (gap + 1) % slots) continue;
    arena.lob(foe, { kind: 'sugar', to: along(hero, (i / slots) * Math.PI * 2, 2.7), time: 1.1, blast: 0.9, damage: treacle.damage * 0.8 });
  }
  arena.lob(foe, { kind: 'sugar', to: hero, time: 1.8, blast: 1.7, damage: treacle.damage });
}

/** A sugar floor that cracks like a chequerboard: step onto what has just broken. */
const BRITTLE = { step: 2.3, radius: 1.05, after: 0.85 };

const tile = (foe: Foe, i: number): Vec => ({
  x: (foe.mem.tx ?? foe.at.x) + ((i % 5) - 2) * BRITTLE.step,
  z: (foe.mem.tz ?? foe.at.z) + (Math.floor(i / 5) - 2) * BRITTLE.step,
});

function crack(foe: Foe, arena: Arena, odd: number): void {
  let hit = false;
  for (let i = odd; i < 25; i += 2) {
    if (!((foe.mem.tiles ?? 0) & (1 << i))) continue;
    const at = tile(foe, i);
    if (!hit) hit = arena.strike(foe, { at, shape: 'circle', facing: 0, size: BRITTLE.radius, width: 0 }, treacle.damage * 0.85, 6);
    arena.emit({ type: 'blast', at, radius: BRITTLE.radius, tone: 'sugar' });
  }
}

/** Three fans of slow glass, each set in the last one's gaps: stand well back to find room. */
const GLASS = { waves: 3, gap: 0.6, count: 9, arc: deg(150) };

function fan(foe: Foe, arena: Arena, wave: number): void {
  const step = GLASS.arc / (GLASS.count - 1);
  const count = GLASS.count - (wave % 2);
  for (let i = 0; i < count; i++) {
    arena.shoot(foe, { kind: 'sugar', facing: foe.facing + (i - (count - 1) / 2) * step, speed: 5.2, damage: treacle.damage * 0.5, radius: 0.25, range: 13 });
  }
}

type Move = 'ladle' | 'spikes' | 'pour' | 'court' | 'spin' | 'cubes' | 'star' | 'brittle' | 'glass';

const queen = makeBoss<Move>({
  def: treacle,
  hold: 3.4,
  rotation: [
    ['ladle', 'spikes', 'ladle', 'pour'],
    ['spikes', 'court', 'brittle', 'ladle', 'spin', 'pour', 'ladle', 'cubes'],
    ['star', 'brittle', 'ladle', 'glass', 'spin', 'cubes', 'court', 'ladle', 'spikes', 'pour', 'glass', 'star', 'ladle'],
  ],
  moves: {
    ladle: {
      windup: 0.95, active: 0.3, recover: 1.3, reach: 5.2, commit: 0.7,
      combo: { count: (phase) => (phase >= 3 ? 3 : 2), gap: 0.8 },
      lock(foe, arena, left) {
        mark(foe);
        arena.warn(foe, { at: ladleAt(foe), shape: 'circle', facing: 0, size: LADLE.radius, width: 0, time: left });
      },
      hit(foe, arena) {
        const at = ladleAt(foe);
        arena.strike(foe, { at, shape: 'circle', facing: 0, size: LADLE.radius, width: 0 }, treacle.damage * 1.1, 11);
        arena.emit({ type: 'blast', at, radius: LADLE.radius, tone: 'sugar' });
      },
    },
    spikes: {
      windup: 1.1, active: RAY.count * RAY.gap + 0.05, recover: 1.3, commit: 0.75,
      combo: { count: (phase) => (phase >= 2 ? 2 : 1), gap: 1 },
      lock(foe, arena, left) {
        const n = foe.phase + 2;
        warnRays(foe, arena, n, foe.facing, deg(n > 4 ? 34 : 40), (n - 1) / 2, left);
      },
      hit: () => {},
      during: eruptRays,
    },
    star: {
      windup: 1.2, active: RAY.count * RAY.gap + 0.05, recover: 1.9,
      // Two six-pointed stars half a step apart: stand in a gap, then cross into the last spoke.
      combo: { count: () => 2, gap: 1 },
      start(foe, arena) {
        const second = foe.mem.combo === 1;
        const base = second ? (foe.mem.base ?? 0) + deg(30) : angleTo(foe.at, arena.hero.at);
        foe.facing = base;
        warnRays(foe, arena, 6, base, deg(60), 0, foe.span);
      },
      hit: () => {},
      during: eruptRays,
    },
    pour: {
      windup: 1, active: POUR + 0.05, recover: 1.2, commit: 0.3,
      hit(foe, arena) {
        const hero = arena.hero.at;
        const count = foe.phase >= 2 ? 4 : 3;
        const spin = arena.random() * Math.PI * 2;
        for (let i = 0; i < count; i++) {
          let to = i ? along(hero, spin + (i / (count - 1)) * Math.PI * 2, 2.8 + arena.random() * 0.8) : { ...hero };
          if (i && !arena.clearLine(hero, to)) to = along(hero, angleTo(to, hero), 1.5);
          arena.lob(foe, { kind: 'sugar', to, time: POUR, blast: 1.4, damage: treacle.damage * 0.8, leaves: { kind: 'treacle', radius: 1.4, seconds: 5.5 } });
        }
      },
    },
    court: {
      windup: 0.9, active: 0.4, recover: 1.2,
      hit(foe, arena) {
        let alive = brood(foe, arena);
        const want = foe.phase >= 3 ? 3 : 2;
        for (let i = 0; i < want && alive < 4; i++, alive++) {
          summon(foe, arena, 'ashlouse', along(foe.at, foe.facing + (i - (want - 1) / 2) * 1.6, foe.radius + 0.8));
        }
      },
    },
    spin: {
      windup: 1.15, active: 1.7, recover: 1.6, commit: 0.85,
      lock(foe, arena, left) {
        mark(foe);
        let len = 0;
        while (len < 12 && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.5))) len += 0.5;
        foe.mem.len = len;
        const reach = foe.radius + 0.2;
        arena.warn(foe, { at: origin(foe), shape: 'line', facing: foe.facing, size: len + reach, width: reach * 2, time: left });
      },
      hit(foe) { foe.mem.want = 0; },
      during(foe, arena, dt) {
        const gone = dist(origin(foe), foe.at);
        const stuck = stalled(foe, dt);
        const left = (foe.mem.len ?? 0) - gone;
        if (!foe.mem.done && arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: foe.radius + 0.2, width: 0 }, treacle.damage, 13)) foe.mem.done = 1;
        if (left <= 0.02 || (stuck && foe.time > 0.1)) {
          halt(foe);
          arena.emit({ type: 'blast', at: along(foe.at, foe.facing, foe.radius), radius: 1.2, tone: 'sugar' });
          return true;
        }
        go(foe, foe.facing, Math.min(ROLL, left / dt));
      },
    },
    cubes: {
      windup: 0.9, active: 0.4, recover: 1.7,
      hit: cubes,
    },
    brittle: {
      windup: 1.2, active: BRITTLE.after + 0.15, recover: 1.5,
      start(foe, arena) {
        foe.mem.tx = arena.hero.at.x;
        foe.mem.tz = arena.hero.at.z;
        let mask = 0;
        // Even tiles first (one of them underfoot), odd ones a beat later.
        for (let i = 0; i < 25; i++) {
          const at = tile(foe, i);
          if (!arena.clearLine(arena.hero.at, at)) continue;
          mask |= 1 << i;
          arena.warn(foe, { at, shape: 'circle', facing: 0, size: BRITTLE.radius, width: 0, time: foe.span + (i % 2) * BRITTLE.after });
        }
        foe.mem.tiles = mask;
      },
      hit: (foe, arena) => crack(foe, arena, 0),
      during(foe, arena) {
        if (foe.mem.done || foe.time < BRITTLE.after) return;
        foe.mem.done = 1;
        crack(foe, arena, 1);
      },
    },
    glass: {
      windup: 1.1, active: (GLASS.waves - 1) * GLASS.gap + 0.2, recover: 1.7, commit: 0.4,
      hit(foe, arena) { fan(foe, arena, 0); },
      during(foe, arena) {
        const next = (foe.mem.n ?? 0) + 1;
        if (next >= GLASS.waves || foe.time < next * GLASS.gap) return;
        foe.mem.n = next;
        fan(foe, arena, next);
      },
    },
  },
});

export const sugar = {
  tongsman: { def: tongsman, think: vary(tongs, [dip, splinter]) },
  prismite: { def: prismite, think: vary(prism, [bloom, shiver]) },
  treacle: { def: treacle, think: queen },
} satisfies Record<string, Species>;

/** What the common bugs have picked up here. */
export const sugarHabits: Habits = {
  ashlouse: [gumroll],
  matchmite: [toffee],
  crockback: [geode],
  staghorn: [seam, setting],
};
