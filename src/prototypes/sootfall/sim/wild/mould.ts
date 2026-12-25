/** The Bread Bin: a gnat under a toadstool, a leaping dough ball and the grub that lives in a loaf. */
import { TILE, type Arena, type Foe, type FoeDef, type Vec } from '../../types';
import {
  aim, along, angleTo, approach, brood, circle, deg, dist, go, halt, inSight, loiter, may, open, rest, set, summon, turn, stalled,
  type Brain, type Species,
} from '../brain';
import { makeBoss } from '../bosskit';

const puffcap: FoeDef = { id: 'puffcap', name: 'Puffcap', hp: 40, damage: 11, speed: 2.6, radius: 0.45, height: 1.15, xp: 9, heavy: 0.1, cost: 3, material: 'soft', voice: 'puff', role: 'ranged', drop: 0.14 };
const yeastling: FoeDef = { id: 'yeastling', name: 'Yeastling', hp: 85, damage: 19, speed: 2.5, radius: 0.6, height: 1.2, xp: 14, heavy: 0.55, cost: 4, material: 'soft', voice: 'squelch', drop: 0.17 };
const loaf: FoeDef = {
  id: 'loaf', name: 'Grandfather Loaf', hp: 1850, damage: 22, speed: 1.7, radius: 1.7, height: 3.1, xp: 180, heavy: 1, cost: 30,
  material: 'soft', voice: 'thud', boss: { wakes: 'Grandfather Loaf wakes', turns: 'Grandfather Loaf crumbles' },
};

/** How far a straight strip can run from the foe before a wall, up to `max`. */
function room(foe: Foe, arena: Arena, angle: number, max: number): number {
  let len = 0;
  while (len < max && arena.clearLine(foe.at, along(foe.at, angle, len + 0.25))) len += 0.25;
  return len;
}

const floor = (arena: Arena, p: Vec): boolean =>
  arena.level.cells[Math.floor(p.z / TILE) * arena.level.cols + Math.floor(p.x / TILE)] === 1;

/** How far a body `half` wide can travel over floor, up to `max`. `clearLine` alone looks across pits. */
function track(foe: Foe, arena: Arena, angle: number, max: number, half: number): number {
  const open = room(foe, arena, angle, max);
  let len = 0;
  while (len < open) {
    const p = along(foe.at, angle, len + 0.25);
    if (![-half, 0, half].every((side) => floor(arena, along(p, angle + Math.PI / 2, side)))) break;
    len += 0.25;
  }
  return len;
}

/** Where a leap towards the hero comes down: open floor, at most `max` away. Stored in mem. */
function markLanding(foe: Foe, arena: Arena, max: number): Vec {
  const a = angleTo(foe.at, arena.hero.at);
  const want = Math.min(max, dist(foe.at, arena.hero.at));
  const len = track(foe, arena, a, want, foe.radius * 0.6);
  const to = len >= want - 0.3 && want < max ? { ...arena.hero.at } : along(foe.at, a, len);
  foe.mem.tx = to.x;
  foe.mem.tz = to.z;
  return to;
}

const landing = (foe: Foe): Vec => ({ x: foe.mem.tx ?? foe.at.x, z: foe.mem.tz ?? foe.at.z });

/** Steer so as to arrive at the marked spot when the state ends. */
function fly(foe: Foe, dt: number): void {
  const to = landing(foe);
  const left = Math.max(dt, foe.span - foe.time);
  go(foe, angleTo(foe.at, to), dist(foe.at, to) / left);
}

// ---------- Puffcap ----------

const FAN = 0.32;
const PUFF = 1.4;

const thinkPuffcap: Brain = (foe, arena, dt) => {
  const d = dist(foe.at, arena.hero.at);
  foe.mem.cd ??= 0.8 + arena.random() * 1.4;
  if (foe.state === 'chase') {
    if (may(foe) && d < 2.8 && inSight(foe, arena)) {
      set(foe, 'windup', 'puff', 0.7);
      halt(foe);
      arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: PUFF, width: 0, time: foe.span });
    } else if (may(foe) && d < 8.5 && inSight(foe, arena)) set(foe, 'windup', 'fan', 0.7);
    else if (d < 4.5) { go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), puffcap.speed); turn(foe, angleTo(foe.at, arena.hero.at), 6, dt); }
    else circle(foe, arena, dt, 6, puffcap.speed);
  } else if (foe.state === 'windup') {
    if (foe.move === 'fan') {
      if (aim(foe, arena, dt, 0.4, 6)) {
        for (const off of [-FAN, 0, FAN]) {
          const a = foe.facing + off;
          arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: a, size: room(foe, arena, a, 8), width: 0.36, time: foe.span - foe.time });
        }
      }
      if (foe.time < foe.span) return;
      set(foe, 'attack', 'fan', 0.25);
      for (const off of [-FAN, 0, FAN]) arena.shoot(foe, { kind: 'spore', facing: foe.facing + off, speed: 5, damage: puffcap.damage, radius: 0.24, range: 9 });
    } else {
      halt(foe);
      turn(foe, angleTo(foe.at, arena.hero.at), 4, dt);
      if (foe.time < foe.span) return;
      set(foe, 'attack', 'puff', 0.35);
      arena.strike(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: PUFF, width: 0 }, puffcap.damage, 5);
      arena.zone('spore', { ...foe.at }, PUFF, 3);
      arena.emit({ type: 'blast', at: { ...foe.at }, radius: PUFF, tone: 'spore' });
    }
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: foe.move });
  } else if (foe.state === 'attack') {
    if (foe.move === 'puff') go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), 6.5);
    else halt(foe);
    if (foe.time >= foe.span) set(foe, 'recover', foe.move, foe.move === 'puff' ? 1 : 0.85);
  } else rest(foe, 0.8 + arena.random() * 0.8);
};

// ---------- Yeastling ----------

const SLAM = 1.6;
const AIR = 0.5;

const thinkYeastling: Brain = (foe, arena, dt) => {
  const d = dist(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    if (may(foe) && d < 5.5 && inSight(foe, arena)) set(foe, 'windup', 'leap', 0.8);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt, yeastling.speed);
    else if (d < 1.5) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 5, dt); }
    else approach(foe, arena, dt, yeastling.speed, 0, 5);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.4, 7)) {
      const to = markLanding(foe, arena, 6);
      if (dist(foe.at, to) > 0.1) foe.facing = angleTo(foe.at, to);
      arena.warn(foe, { at: to, shape: 'circle', facing: 0, size: SLAM, width: 0, time: foe.span - foe.time + AIR });
    }
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'leap', AIR);
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'leap' });
  } else if (foe.state === 'attack') {
    fly(foe, dt);
    if (foe.time < foe.span) return;
    halt(foe);
    const at = landing(foe);
    arena.strike(foe, { at, shape: 'circle', facing: 0, size: SLAM, width: 0 }, yeastling.damage, 8);
    arena.emit({ type: 'blast', at, radius: SLAM, tone: 'dust' });
    set(foe, 'recover', 'leap', 1.15);
  } else rest(foe, 0.4 + arena.random() * 0.5);
};

// ---------- Grandfather Loaf ----------

const BUTT = { shape: 'cone' as const, size: 4.3, width: deg(100) };
const LEAP = 3.2;
const LEAP_AIR = 0.65;
const ROLL_SPEED = 10;
const RING = 2.9;
const BROOD = 3;

function ring(foe: Foe, arena: Arena): void {
  const slots = 24;
  const start = Math.floor(arena.random() * slots);
  for (let i = 0; i < slots; i++) {
    // Three gaps, evenly round.
    if ((i - start + slots) % (slots / 3) < 2) continue;
    arena.shoot(foe, { kind: 'spore', facing: (i / slots) * Math.PI * 2, speed: 4.6, damage: loaf.damage * 0.55, radius: 0.26, range: 13 });
  }
}

const thinkLoaf = makeBoss({
  def: loaf,
  rotation: [
    ['butt', 'leap', 'butt', 'flop'],
    ['roll', 'butt', 'call', 'flop', 'butt', 'leap', 'ring'],
    ['leap', 'butt', 'ring', 'roll', 'butt', 'flop', 'call', 'ring'],
  ],
  moves: {
    butt: {
      windup: 0.95, active: 0.3, recover: 1.4, reach: BUTT.size - 0.3, commit: 0.65,
      lock: (foe, arena, left) => arena.warn(foe, { ...BUTT, at: { ...foe.at }, facing: foe.facing, time: left }),
      hit: (foe, arena) => {
        arena.strike(foe, { ...BUTT, at: foe.at, facing: foe.facing }, loaf.damage, 11);
        arena.emit({ type: 'blast', at: along(foe.at, foe.facing, 2.6), radius: 1.2, tone: 'dust' });
      },
    },
    // Crusts thrown off the back: keeps a distant hero moving.
    flop: {
      windup: 1, active: 1.3, recover: 1.5, commit: 0.4,
      hit: (foe, arena) => {
        const hero = arena.hero.at;
        const count = foe.phase >= 2 ? 3 : 2;
        const spin = arena.random() * Math.PI * 2;
        for (let i = 0; i < count; i++) {
          const spot = i ? along(hero, spin + (i / (count - 1)) * Math.PI * 2 + i, 2.8 + arena.random()) : { ...hero };
          const to = arena.clearLine(hero, spot) && floor(arena, spot) ? spot : { ...hero };
          arena.lob(foe, { kind: 'spore', to, time: 1.1, blast: 1.6, damage: loaf.damage * 0.75, leaves: { kind: 'spore', radius: 1.4, seconds: 3.5 } });
        }
      },
    },
    leap: {
      windup: 1.1, active: LEAP_AIR, recover: 1.8, commit: 0.65,
      lock: (foe, arena, left) => {
        const to = markLanding(foe, arena, 11);
        arena.warn(foe, { at: to, shape: 'circle', facing: 0, size: LEAP, width: 0, time: left + LEAP_AIR });
      },
      hit: () => {},
      during: (foe, arena, dt) => {
        fly(foe, dt);
        // One frame early, so the last step doesn't end the state before the slam.
        if (foe.time < foe.span - dt) return;
        halt(foe);
        const at = landing(foe);
        arena.strike(foe, { at, shape: 'circle', facing: 0, size: LEAP, width: 0 }, loaf.damage * 1.1, 13);
        arena.emit({ type: 'blast', at, radius: LEAP, tone: 'dust' });
        return true;
      },
      combo: { count: (phase) => (phase >= 3 ? 3 : 1), gap: 0.8 },
    },
    roll: {
      windup: 1.2, active: 1.7, recover: 1.8, commit: 0.8,
      lock: (foe, arena, left) => {
        const len = track(foe, arena, foe.facing, 16, foe.radius * 0.7);
        foe.mem.len = len;
        foe.mem.fx = foe.at.x;
        foe.mem.fz = foe.at.z;
        arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size: len + foe.radius, width: foe.radius * 2, time: left });
      },
      hit: (foe) => { foe.mem.want = 0; foe.mem.shed = 2.5; },
      during: (foe, arena, dt) => {
        const gone = dist(foe.at, { x: foe.mem.fx ?? foe.at.x, z: foe.mem.fz ?? foe.at.z });
        const len = foe.mem.len ?? 0;
        const stuck = stalled(foe, dt);
        if (!foe.mem.done && arena.strike(foe, { at: foe.at, shape: 'circle', facing: foe.facing, size: foe.radius, width: 0 }, loaf.damage, 14)) foe.mem.done = 1;
        if (gone >= len - 0.05 || stuck) {
          halt(foe);
          arena.emit({ type: 'blast', at: along(foe.at, foe.facing, foe.radius), radius: 1.3, tone: 'dust' });
          return true;
        }
        go(foe, foe.facing, Math.min(ROLL_SPEED, (len - gone) / dt));
        if (gone >= (foe.mem.shed ?? 0)) {
          foe.mem.shed = gone + 3.5;
          arena.emit({ type: 'blast', at: { ...foe.at }, radius: 1, tone: 'dust' });
          // Mouldy crumbs, from the second phase on.
          if (foe.phase >= 2) arena.zone('spore', { ...foe.at }, 1.1, 3.5);
        }
      },
    },
    ring: {
      windup: 1.1, active: 1, recover: 1.5,
      start: (foe, arena) => arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: RING, width: 0, time: foe.span }),
      hit: (foe, arena) => {
        arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: RING, width: 0 }, loaf.damage * 0.6, 10);
        arena.emit({ type: 'blast', at: { ...foe.at }, radius: RING, tone: 'spore' });
        ring(foe, arena);
      },
      // A second puff with the gaps moved.
      during: (foe, arena) => {
        if (foe.phase < 3 || foe.mem.done || foe.time < 0.75) return;
        foe.mem.done = 1;
        ring(foe, arena);
      },
    },
    call: {
      windup: 0.9, active: 0.4, recover: 1.3,
      hit: (foe, arena) => {
        const ids = foe.phase >= 3 ? (['yeastling', 'ashlouse', 'ashlouse'] as const) : (['ashlouse', 'ashlouse', 'ashlouse'] as const);
        let alive = brood(foe, arena);
        for (let i = 0; i < ids.length && alive < BROOD; i++, alive++) {
          summon(foe, arena, ids[i]!, along(foe.at, foe.facing + (i - 1) * 1.4, foe.radius + 0.9));
        }
      },
    },
  },
});

export const mould = {
  puffcap: { def: puffcap, think: thinkPuffcap },
  yeastling: { def: yeastling, think: thinkYeastling },
  loaf: { def: loaf, think: thinkLoaf },
} satisfies Record<string, Species>;
