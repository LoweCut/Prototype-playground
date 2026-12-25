/** The Bread Bin: a gnat under a toadstool, a leaping dough ball and the grub that lives in a loaf. */
import { TILE, type Arena, type Foe, type FoeDef, type Vec } from '../../types';
import {
  aim, along, angleTo, approach, brood, circle, deg, dist, go, halt, inSight, loiter, may, open, rest, set, summon, turn, stalled,
  type Brain, type Species,
} from '../brain';
import { vary, type Habits, type Twist } from '../twist';
import { makeBoss } from '../bosskit';

const puffcap: FoeDef = { id: 'puffcap', name: 'Puffcap', hp: 40, damage: 11, speed: 2.6, radius: 0.45, height: 1.15, xp: 9, heavy: 0.1, cost: 3, material: 'soft', voice: 'puff', role: 'ranged', drop: 0.14 };
const yeastling: FoeDef = { id: 'yeastling', name: 'Yeastling', hp: 85, damage: 15, speed: 2.5, radius: 0.6, height: 1.2, xp: 14, heavy: 0.55, cost: 4, material: 'soft', voice: 'squelch', drop: 0.17 };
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

// ---------- What this place teaches: things spring up, come down twice, swell and pop ----------

const spot = (foe: Foe, i: number): Vec => ({ x: foe.mem[`bx${i}`] ?? foe.at.x, z: foe.mem[`bz${i}`] ?? foe.at.z });
function keep(foe: Foe, i: number, p: Vec): void {
  foe.mem[`bx${i}`] = p.x;
  foe.mem[`bz${i}`] = p.z;
}
const circleAt = (at: Vec, size: number) => ({ at, shape: 'circle' as const, facing: 0, size, width: 0 });

/** Two bounces along one line: the second comes down where a straight retreat would take you. */
function bounce(o: { name: string; near: number; far: number; odds: number; reach: number; on: number; air: number; size: number; damage: number; up: number; recover: number }): Twist {
  return {
    name: o.name, near: o.near, far: o.far, odds: o.odds, windup: 0.8, commit: 0.45, active: o.air * 2 + 0.1, recover: o.recover,
    lock: (foe, arena, left) => {
      const d = Math.min(o.reach, dist(foe.at, arena.hero.at));
      const len = track(foe, arena, foe.facing, d + o.on, foe.radius * 0.6);
      keep(foe, 0, along(foe.at, foe.facing, Math.min(d, len)));
      keep(foe, 1, along(foe.at, foe.facing, len));
      for (const i of [0, 1]) arena.warn(foe, { ...circleAt(spot(foe, i), o.size), time: left + o.air * (i + 1) });
    },
    hit: () => {},
    during: (foe, arena, dt) => {
      const i = foe.mem.n ?? 0;
      const to = spot(foe, i);
      const left = o.air * (i + 1) - foe.time;
      go(foe, angleTo(foe.at, to), dist(foe.at, to) / Math.max(dt, left));
      foe.mem.y = Math.sin(Math.PI * Math.min(1, Math.max(0, 1 - left / o.air))) * o.up * (i ? 0.6 : 1);
      if (left > dt) return;
      arena.strike(foe, circleAt(to, o.size), o.damage, 5);
      arena.emit({ type: 'blast', at: to, radius: o.size, tone: 'dust' });
      foe.mem.n = i + 1;
      return i >= 1;
    },
  };
}

/** Jumps onto your spot before going off: move away from the mark, not from the mite. */
const springfuse: Twist = {
  name: 'springfuse', near: 2.2, far: 4.8, odds: 0.45, windup: 0.6, commit: 0.45, active: 0.6, recover: 0.7,
  lock: (foe, arena, left) => {
    keep(foe, 0, markLanding(foe, arena, 5));
    arena.warn(foe, { ...circleAt(spot(foe, 0), 1.6), time: left + 0.45 });
  },
  hit: () => {},
  during: (foe, arena, dt) => {
    const to = spot(foe, 0);
    go(foe, angleTo(foe.at, to), dist(foe.at, to) / Math.max(dt, 0.45 - foe.time));
    foe.mem.y = Math.sin(Math.PI * Math.min(1, foe.time / 0.45)) * 1.5;
    if (foe.time < 0.45 - dt) return;
    arena.strike(foe, circleAt(to, 1.6), 18, 9);
    arena.emit({ type: 'blast', at: to, radius: 1.6, tone: 'fire' });
    foe.mem.boom = 1;
    foe.hp = 0;
    return true;
  },
};

/** Spores that hang in the air: walk between them. */
const drift: Twist = {
  name: 'drift', near: 2.5, far: 8.5, odds: 0.45, windup: 0.7, commit: 0.3, active: 0.25, recover: 0.9,
  hit: (foe, arena) => {
    for (const off of [-0.55, 0, 0.55]) arena.shoot(foe, { kind: 'spore', facing: foe.facing + off, speed: 2.1, damage: 7, radius: 0.3, range: 8.5 });
  },
};

/** Feeds the dough round it, inside a cloud that keeps you off its back. */
const leaven: Twist = {
  name: 'leaven', far: 12, odds: 0.45, windup: 0.9, active: 0.3, recover: 1, rest: 3,
  start: (foe, arena) => arena.warn(foe, { ...circleAt({ ...foe.at }, 1.3), time: foe.span }),
  hit: (foe, arena) => {
    arena.strike(foe, circleAt(foe.at, 1.3), 6, 4);
    arena.zone('spore', { ...foe.at }, 1.3, 3);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: 1.3, tone: 'spore' });
    for (const f of arena.foes) {
      // Bosses have a phase; they don't get fed.
      if (f === foe || f.id === 'tallowgrub' || f.phase || f.state === 'dying' || f.state === 'spawn' || dist(f.at, foe.at) > 6 || f.hp >= f.maxHp) continue;
      f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.2);
      arena.emit({ type: 'blast', at: { ...f.at }, radius: 0.7, tone: 'glow' });
    }
  },
};

const RIPPLE = [1.7, 3.7, 5.7];
/** The soft floor heaves outwards from its slam: step off the line, running down it only meets the next lump. */
const ripple: Twist = {
  name: 'ripple', near: 1.5, far: 6, odds: 0.28, windup: 1, commit: 0.65, active: 0.6, recover: 1,
  lock: (foe, arena, left) => {
    RIPPLE.forEach((d, i) => {
      keep(foe, i, along(foe.at, foe.facing, d));
      if (arena.clearLine(foe.at, spot(foe, i))) arena.warn(foe, { ...circleAt(spot(foe, i), 1.1), time: left + i * 0.25 });
    });
  },
  hit: () => {},
  during: (foe, arena) => {
    const i = foe.mem.n ?? 0;
    if (i >= RIPPLE.length || foe.time < i * 0.25) return;
    foe.mem.n = i + 1;
    const at = spot(foe, i);
    if (!arena.clearLine(foe.at, at)) return;
    arena.strike(foe, circleAt(at, 1.1), 18, 7);
    arena.emit({ type: 'blast', at, radius: 1.1, tone: 'dust' });
  },
};

/** Puffs up and pops, then pops again wider: don't come back after the first. */
const swell: Twist = {
  name: 'swell', far: 3, odds: 0.24, windup: 1, active: 0.8, recover: 1.15,
  start: (foe, arena) => {
    keep(foe, 0, foe.at);
    arena.warn(foe, { ...circleAt(spot(foe, 0), 2.2), time: foe.span });
    arena.warn(foe, { ...circleAt(spot(foe, 0), 3.4), time: foe.span + 0.7 });
  },
  hit: (foe, arena) => {
    arena.strike(foe, circleAt(spot(foe, 0), 2.2), 15, 6);
    arena.emit({ type: 'blast', at: spot(foe, 0), radius: 2.2, tone: 'spore' });
  },
  during: (foe, arena) => {
    if (foe.mem.done || foe.time < 0.7) return;
    foe.mem.done = 1;
    arena.strike(foe, circleAt(spot(foe, 0), 3.4), 18, 9);
    arena.emit({ type: 'blast', at: spot(foe, 0), radius: 3.4, tone: 'spore' });
  },
};

/** Two pods, the second where you're heading and a beat behind. */
const pods: Twist = {
  name: 'pods', near: 3, far: 8.5, odds: 0.3, windup: 0.8, commit: 0.3, active: 0.3, recover: 1,
  hit: (foe, arena) => {
    const h = arena.hero;
    const speed = Math.hypot(h.vel.x, h.vel.z);
    let ahead = speed > 1 ? { x: h.at.x + h.vel.x * 0.6, z: h.at.z + h.vel.z * 0.6 } : along(h.at, angleTo(foe.at, h.at) + (arena.random() < 0.5 ? 1.57 : -1.57), 2.2);
    if (!arena.clearLine(h.at, ahead)) ahead = { ...h.at };
    [{ ...h.at }, ahead].forEach((to, i) => arena.lob(foe, { kind: 'spore', to, time: 0.8 + i * 0.45, blast: 1.1, damage: 9, leaves: { kind: 'spore', radius: 0.9, seconds: 2.5 } }));
  },
};

/** A slow ring shaken off the cap. */
const halo: Twist = {
  name: 'halo', far: 5.5, odds: 0.25, windup: 0.8, active: 0.3, recover: 1.1,
  hit: (foe, arena) => {
    const from = arena.random() * Math.PI * 2;
    for (let i = 0; i < 6; i++) arena.shoot(foe, { kind: 'spore', facing: from + (i / 6) * Math.PI * 2, speed: 2.4, damage: 8, radius: 0.26, range: 5.5 });
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: 0.9, tone: 'spore' });
  },
};

/** Proves where it stands and bursts, throwing crumbs out on the diagonals. */
const rise: Twist = {
  name: 'rise', far: 3, odds: 0.22, windup: 0.95, active: 0.3, recover: 1.1,
  start: (foe, arena) => arena.warn(foe, { ...circleAt({ ...foe.at }, 2.1), time: foe.span }),
  hit: (foe, arena) => {
    arena.strike(foe, circleAt(foe.at, 2.1), 19, 9);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: 2.1, tone: 'dust' });
    for (let i = 0; i < 4; i++) arena.shoot(foe, { kind: 'spore', facing: foe.facing + Math.PI / 4 + (i * Math.PI) / 2, speed: 3.6, damage: 10, radius: 0.26, range: 6 });
  },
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

const CRUMBS = 11;
const CRUMB_RING = 5;
const CRUMB_SIZE = 1.5;
const CRUMB_CORE = 3.4;
const RISINGS = 5;
const RISE_GAP = 0.5;
const RISE_WARN = 0.9;
const RISE_SIZE = 1.6;
const crumbAt = (foe: Foe, i: number): Vec => along(spot(foe, 0), (foe.mem.spin ?? 0) + (i / CRUMBS) * Math.PI * 2, CRUMB_RING);

const thinkLoaf = makeBoss({
  def: loaf,
  rotation: [
    ['butt', 'leap', 'butt', 'flop'],
    ['roll', 'butt', 'prove', 'call', 'flop', 'butt', 'leap', 'ring'],
    ['leap', 'butt', 'sourdough', 'ring', 'prove', 'roll', 'butt', 'flop', 'sourdough', 'call', 'ring'],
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
    // A ring of crumb erupts at arm's length: the safe place is right up against him.
    prove: {
      windup: 1.35, active: 1, recover: 1.6,
      start: (foe, arena) => {
        keep(foe, 0, foe.at);
        foe.mem.spin = arena.random() * Math.PI * 2;
        for (let i = 0; i < CRUMBS; i++) {
          const at = crumbAt(foe, i);
          if (arena.clearLine(spot(foe, 0), at)) arena.warn(foe, { ...circleAt(at, CRUMB_SIZE), time: foe.span });
        }
        // Then his own middle rises: back out again.
        if (foe.phase >= 3) arena.warn(foe, { ...circleAt(spot(foe, 0), CRUMB_CORE), time: foe.span + 0.85 });
      },
      hit: (foe, arena) => {
        for (let i = 0; i < CRUMBS; i++) {
          const at = crumbAt(foe, i);
          if (!arena.clearLine(spot(foe, 0), at)) continue;
          arena.strike(foe, circleAt(at, CRUMB_SIZE), loaf.damage * 0.9, 9);
          arena.emit({ type: 'blast', at, radius: CRUMB_SIZE, tone: 'dust' });
        }
      },
      during: (foe, arena) => {
        if (foe.phase < 3 || foe.mem.done || foe.time < 0.85) return;
        foe.mem.done = 1;
        arena.strike(foe, circleAt(spot(foe, 0), CRUMB_CORE), loaf.damage, 11);
        arena.emit({ type: 'blast', at: spot(foe, 0), radius: CRUMB_CORE, tone: 'spore' });
      },
    },
    // Yeast bubbles rise under your feet one after another: keep walking.
    sourdough: {
      windup: 0.9, active: (RISINGS - 1) * RISE_GAP + RISE_WARN + 0.1, recover: 1.7,
      hit: () => {},
      during: (foe, arena, dt) => {
        const placed = foe.mem.n ?? 0;
        if (placed < RISINGS && foe.time >= placed * RISE_GAP) {
          keep(foe, placed + 1, arena.hero.at);
          foe.mem[`bt${placed}`] = foe.time + RISE_WARN;
          arena.warn(foe, { ...circleAt(spot(foe, placed + 1), RISE_SIZE), time: RISE_WARN });
          foe.mem.n = placed + 1;
        }
        const i = foe.mem.done ?? 0;
        if (i < (foe.mem.n ?? 0) && foe.time >= (foe.mem[`bt${i}`] ?? 0) - dt / 2) {
          foe.mem.done = i + 1;
          const at = spot(foe, i + 1);
          arena.strike(foe, circleAt(at, RISE_SIZE), loaf.damage * 0.7, 6);
          arena.emit({ type: 'blast', at, radius: RISE_SIZE, tone: 'spore' });
        }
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
  puffcap: { def: puffcap, think: vary(thinkPuffcap, [pods, halo]) },
  yeastling: {
    def: yeastling,
    think: vary(thinkYeastling, [bounce({ name: 'rebound', near: 2.5, far: 6.5, odds: 0.25, reach: 4.5, on: 1.7, air: 0.45, size: 1.4, damage: 14, up: 1.5, recover: 1.2 }), rise]),
  },
  loaf: { def: loaf, think: thinkLoaf },
} satisfies Record<string, Species>;

/** What the common bugs have picked up here. */
export const mouldHabits: Habits = {
  ashlouse: [bounce({ name: 'bounce', near: 1.4, far: 4.5, odds: 0.4, reach: 3, on: 1.7, air: 0.35, size: 0.75, damage: 6, up: 0.9, recover: 0.8 })],
  dustmoth: [drift],
  matchmite: [springfuse],
  tallowgrub: [leaven],
  staghorn: [ripple, swell],
};
