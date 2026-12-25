/** Tinderside's own bugs: a lance-carrying earwig and a rolling lump of clinker. */
import type { Arena, Foe, FoeDef, Vec } from '../../types';
import {
  aim, along, angleTo, approach, circle, deg, dist, go, halt, inSight, loiter, may, open, rest, set, stalled, turn,
  type Brain, type Species,
} from '../brain';
import { vary, type Habits, type Twist } from '../twist';

const snuffer: FoeDef = { id: 'snuffer', name: 'Snuffer', hp: 48, damage: 11, speed: 2.8, radius: 0.5, height: 1, xp: 10, heavy: 0.5, cost: 3, material: 'brass', voice: 'snip', drop: 0.14 };
const clinker: FoeDef = { id: 'clinker', name: 'Clinker', hp: 100, damage: 14, speed: 1.6, radius: 0.65, height: 1, xp: 18, heavy: 0.75, cost: 5, material: 'crock', voice: 'thud', drop: 0.2 };

const LUNGE = { speed: 13, time: 0.3, lance: 1.3, width: 0.9 };

const duel: Brain = (foe, arena, dt) => {
  const d = dist(foe.at, arena.hero.at);
  const to = angleTo(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    foe.mem.back = (foe.mem.back ?? 0) - dt;
    foe.move = 'lunge';
    if (may(foe) && d < 4.8 && inSight(foe, arena)) set(foe, 'windup', 'lunge', 0.75);
    else if (foe.mem.back > 0 && d < 5) {
      // Scuttles off backwards, lance still pointed at you.
      foe.move = 'skitter';
      go(foe, open(foe, arena, to + Math.PI), 3.4);
      turn(foe, to, 8, dt);
    } else if (foe.mem.token !== 1) loiter(foe, arena, dt, snuffer.speed);
    else if (d > 4.2 || !inSight(foe, arena)) approach(foe, arena, dt, snuffer.speed);
    else circle(foe, arena, dt, 3.4, snuffer.speed);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.4)) {
      const size = LUNGE.speed * LUNGE.time + LUNGE.lance;
      arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size, width: LUNGE.width, time: foe.span - foe.time });
    }
    if (foe.time >= foe.span) {
      set(foe, 'attack', 'lunge', LUNGE.time);
      foe.mem.want = 0;
      arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'lunge' });
    }
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, LUNGE.speed);
    const wall = stalled(foe, dt);
    if (!foe.mem.done && arena.strike(foe, { at: foe.at, shape: 'line', facing: foe.facing, size: LUNGE.lance, width: LUNGE.width }, snuffer.damage, 6)) foe.mem.done = 1;
    if (wall || foe.time >= foe.span) set(foe, 'recover', 'lunge', 0.75);
  } else {
    rest(foe, 0.6 + arena.random() * 0.6);
    if (foe.state !== 'recover') foe.mem.back = 0.8;
  }
};

const ROLL = { speed: 8, time: 0.85, reach: 0.8, width: 1.5 };
/** Seconds into the roll at which each ember patch drops; none near the end, so it can be punished. */
const EMBERS = [0.15, 0.35, 0.55];

const roll: Brain = (foe, arena, dt) => {
  const d = dist(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    if (may(foe) && d < 6.5 && inSight(foe, arena)) set(foe, 'windup', 'roll', 1);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt, clinker.speed);
    else if (d < 1.6) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 3, dt); }
    else approach(foe, arena, dt, clinker.speed, 0, 3);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.65, 5)) {
      const size = ROLL.speed * ROLL.time + ROLL.reach;
      arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size, width: ROLL.width, time: foe.span - foe.time });
    }
    if (foe.time >= foe.span) {
      set(foe, 'attack', 'roll', ROLL.time);
      foe.mem.want = 0;
      arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'roll' });
    }
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, ROLL.speed);
    // Being held up by the hero's own body isn't a wall: the roll just ends.
    const stuck = stalled(foe, dt);
    const bumped = stuck && d < clinker.radius + arena.hero.radius + 0.4;
    const wall = (stuck && !bumped) || !arena.clearLine(foe.at, along(foe.at, foe.facing, clinker.radius + 0.2));
    if (!foe.mem.done && arena.strike(foe, { at: foe.at, shape: 'line', facing: foe.facing, size: ROLL.reach, width: ROLL.width }, clinker.damage, 9)) foe.mem.done = 1;
    const next = EMBERS[foe.mem.n ?? 0];
    if (next !== undefined && foe.time >= next) {
      foe.mem.n = (foe.mem.n ?? 0) + 1;
      arena.zone('fire', foe.at, 0.7, 2);
    }
    if (wall) {
      halt(foe);
      foe.stunned = 1.4;
      set(foe, 'stagger', 'roll', 1.4);
      foe.mem.cd = 1.5;
      arena.emit({ type: 'blast', at: along(foe.at, foe.facing, clinker.radius), radius: 0.8, tone: 'dust' });
    } else if (bumped || foe.time >= foe.span) set(foe, 'recover', 'roll', 1.2);
  } else rest(foe, 1.6 + arena.random());
};

// ---------- What living by the lamps has taught them ----------

const disc = (at: Vec, size: number) => ({ at, shape: 'circle' as const, facing: 0, size, width: 0 });
const lane = (at: Vec, facing: number, size: number, width: number) => ({ at, shape: 'line' as const, facing, size, width });
const fan = (at: Vec, facing: number, size: number, angle: number) => ({ at, shape: 'cone' as const, facing, size, width: deg(angle) });

/** How far a straight run or blow goes before a wall. */
function room(foe: Foe, arena: Arena, max: number): number {
  let len = 0;
  while (len < max && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.25))) len += 0.25;
  return len;
}

/** Remember where a warning was drawn from, so the blow lands exactly there. */
const mark = (foe: Foe, at: Vec): void => { foe.mem.tx = at.x; foe.mem.tz = at.z; };
const marked = (foe: Foe): Vec => ({ x: foe.mem.tx!, z: foe.mem.tz! });
const begun = (foe: Foe): void => { foe.mem.went = 0; foe.mem.want = 0; };

/** Run the warned lane. True once it's covered. */
function dash(foe: Foe, dt: number, speed: number): boolean {
  go(foe, foe.facing, speed);
  foe.mem.went = (foe.mem.went ?? 0) + speed * dt;
  const wall = stalled(foe, dt);
  return wall || foe.mem.went >= (foe.mem.len ?? 0);
}

/** A louse that has been sleeping in the grate: rolls through you and leaves an ember where it stops. */
const emberroll: Twist = {
  name: 'emberroll', near: 1.4, far: 3.4, odds: 0.3, windup: 0.7, active: 0.6, recover: 0.9, commit: 0.45,
  lock: (foe, arena, left) => {
    foe.mem.len = room(foe, arena, 3.2);
    arena.warn(foe, { ...lane(foe.at, foe.facing, foe.mem.len + 0.45, 0.8), time: left });
  },
  hit: begun,
  during: (foe, arena, dt) => {
    const done = dash(foe, dt, 8);
    if (!foe.mem.done && arena.strike(foe, lane(foe.at, foe.facing, 0.45, 0.8), 6, 3)) foe.mem.done = 1;
    if (done) arena.zone('fire', foe.at, 0.5, 1.2);
    return done;
  },
};

/** Hops up and brings the thimble down all round: the one time getting behind it is wrong. */
const lidstamp: Twist = {
  name: 'lidstamp', far: 2.4, odds: 0.2, windup: 0.95, active: 0.3, recover: 1.4,
  start: (foe, arena) => {
    foe.mem.y = 0.55;
    mark(foe, foe.at);
    arena.warn(foe, { ...disc(foe.at, 2.1), time: foe.span });
  },
  hit: (foe, arena) => {
    foe.mem.y = 0;
    arena.strike(foe, disc(marked(foe), 2.1), 10, 8);
    arena.emit({ type: 'blast', at: marked(foe), radius: 2.1, tone: 'dust' });
  },
};

/** Scoops a live coal out of the ash and tosses it; it smoulders where it lands. */
const ashscoop: Twist = {
  name: 'ashscoop', near: 3, far: 6.5, odds: 0.22, windup: 0.85, active: 0.3, recover: 1.2, commit: 0.1,
  hit: (foe, arena) => arena.lob(foe, { kind: 'ember', to: { ...arena.hero.at }, time: 0.9, blast: 1.1, damage: 11, leaves: { kind: 'fire', radius: 0.8, seconds: 2 } }),
};

/** Drawn to the flame: swoops low straight through where you stand. */
const lampdive: Twist = {
  name: 'lampdive', near: 2, far: 7.5, odds: 0.45, windup: 0.85, active: 0.9, recover: 1.1, commit: 0.55,
  lock: (foe, arena, left) => {
    foe.mem.len = room(foe, arena, Math.min(8, dist(foe.at, arena.hero.at) + 2));
    arena.warn(foe, { ...lane(foe.at, foe.facing, foe.mem.len + 0.4, 0.9), time: left });
  },
  hit: begun,
  during: (foe, arena, dt) => {
    const done = dash(foe, dt, 10);
    foe.mem.y = -0.75 * Math.sin(Math.PI * Math.min(1, foe.mem.went! / Math.max(1, foe.mem.len!)));
    if (!foe.mem.done && arena.strike(foe, lane(foe.at, foe.facing, 0.4, 0.9), 8, 3)) foe.mem.done = 1;
    return done;
  },
};

const SKID = 11;
/** Strikes itself along the floor like a match on a box, and goes off at the far end. */
const skidstrike: Twist = {
  name: 'skidstrike', near: 2.2, far: 4.5, odds: 0.45, windup: 0.75, active: 0.6, recover: 0.7, commit: 0.5,
  lock: (foe, arena, left) => {
    const len = room(foe, arena, Math.min(4.5, dist(foe.at, arena.hero.at) + 0.4));
    foe.mem.len = len;
    mark(foe, along(foe.at, foe.facing, len));
    arena.warn(foe, { ...lane(foe.at, foe.facing, len + 0.35, 0.7), time: left });
    arena.warn(foe, { ...disc(marked(foe), 1.6), time: left + len / SKID });
  },
  hit: begun,
  during: (foe, arena) => {
    if (foe.time < foe.mem.len! / SKID) {
      go(foe, foe.facing, SKID);
      if (!foe.mem.done && arena.strike(foe, lane(foe.at, foe.facing, 0.35, 0.7), 5, 2)) foe.mem.done = 1;
      return false;
    }
    arena.strike(foe, disc(marked(foe), 1.6), 15, 9);
    arena.emit({ type: 'blast', at: marked(foe), radius: 1.6, tone: 'fire' });
    foe.mem.boom = 1;
    foe.hp = 0;
    return true;
  },
};

/** A gob of its own burning tallow. */
const waxdrip: Twist = {
  name: 'waxdrip', far: 8, odds: 0.4, windup: 0.8, active: 0.3, recover: 0.9,
  hit: (foe, arena) => arena.lob(foe, { kind: 'ember', to: { ...arena.hero.at }, time: 1, blast: 0.9, damage: 6, leaves: { kind: 'fire', radius: 0.9, seconds: 2.2 } }),
};

const FUSE = { from: 1.6, step: 1.6, radius: 0.85, delay: 0.22 };
const fuseAt = (foe: Foe, i: number): Vec => along(marked(foe), foe.facing, FUSE.from + i * FUSE.step);
/** Pays out a thread and lights the end: three pops running towards you. */
const fusethread: Twist = {
  name: 'fusethread', near: 2, far: 6, odds: 0.45, windup: 0.9, active: 0.7, recover: 1.1, commit: 0.55,
  lock: (foe, arena, left) => {
    mark(foe, foe.at);
    let count = 0;
    while (count < 3 && arena.clearLine(foe.at, fuseAt(foe, count))) count++;
    foe.mem.pops = count;
    for (let i = 0; i < count; i++) arena.warn(foe, { ...disc(fuseAt(foe, i), FUSE.radius), time: left + i * FUSE.delay });
  },
  hit: () => {},
  during: (foe, arena) => {
    const due = Math.min(foe.mem.pops ?? 0, Math.floor(foe.time / FUSE.delay) + 1);
    for (let i = foe.mem.n ?? 0; i < due; i++) {
      const at = fuseAt(foe, i);
      arena.strike(foe, disc(at, FUSE.radius), 7, 4);
      arena.emit({ type: 'blast', at, radius: FUSE.radius, tone: 'fire' });
      arena.zone('fire', at, 0.7, 1.5);
    }
    foe.mem.n = due;
  },
};

/** Drags the bread knife through the hearth: step aside, and the line stays alight. */
const emberfurrow: Twist = {
  name: 'emberfurrow', near: 1, far: 4.5, odds: 0.35, windup: 1, active: 0.35, recover: 1.4, commit: 0.6,
  lock: (foe, arena, left) => {
    mark(foe, foe.at);
    foe.mem.len = room(foe, arena, 5);
    arena.warn(foe, { ...lane(foe.at, foe.facing, foe.mem.len, 1.1), time: left });
  },
  hit: (foe, arena) => {
    const from = marked(foe);
    arena.strike(foe, lane(from, foe.facing, foe.mem.len!, 1.1), 22, 8);
    for (let d = 1.4; d <= foe.mem.len!; d += 1.3) {
      const at = along(from, foe.facing, d);
      arena.zone('fire', at, 0.6, 2.5);
      arena.emit({ type: 'blast', at, radius: 0.7, tone: 'fire' });
    }
  },
};

// ---------- Their own ----------

/** Claps the bell down over where you are, trapping its own smoke there. */
const snuffdown: Twist = {
  name: 'snuffdown', far: 3, odds: 0.2, windup: 0.85, active: 0.3, recover: 1.3, commit: 0.5,
  lock: (foe, arena, left) => {
    mark(foe, along(foe.at, foe.facing, Math.max(1.1, Math.min(2.6, dist(foe.at, arena.hero.at)))));
    arena.warn(foe, { ...disc(marked(foe), 1.1), time: left });
  },
  hit: (foe, arena) => {
    const at = marked(foe);
    arena.strike(foe, disc(at, 1.1), 12.6, 5);
    arena.emit({ type: 'blast', at, radius: 1.1, tone: 'dust' });
    arena.zone('steam', at, 1, 2);
  },
};

/** A wide swipe of the long handle: back right off. */
const wicksweep: Twist = {
  name: 'wicksweep', far: 2.4, odds: 0.2, windup: 0.8, active: 0.3, recover: 1.1, commit: 0.5,
  lock: (foe, arena, left) => {
    mark(foe, foe.at);
    arena.warn(foe, { ...fan(foe.at, foe.facing, 2.5, 160), time: left });
  },
  hit: (foe, arena) => arena.strike(foe, fan(marked(foe), foe.facing, 2.5, 160), 12, 8),
};

/** Shudders and flings three coals in a spread: stand between them. */
const coalshake: Twist = {
  name: 'coalshake', near: 2, far: 7, odds: 0.25, windup: 1, active: 0.4, recover: 1.3, commit: 0.4,
  hit: (foe, arena) => {
    const d = Math.max(2.5, Math.min(5.5, dist(foe.at, arena.hero.at)));
    for (const a of [-0.6, 0, 0.6]) arena.lob(foe, { kind: 'ember', to: along(foe.at, foe.facing + a, d), time: 0.9, blast: 0.9, damage: 11, leaves: { kind: 'fire', radius: 0.7, seconds: 2.5 } });
  },
};

/** Too hot to stand beside: its plates lift and let the heat out all at once. */
const heatpop: Twist = {
  name: 'heatpop', far: 2.4, odds: 0.3, windup: 1.05, active: 0.3, recover: 1.4,
  start: (foe, arena) => {
    mark(foe, foe.at);
    arena.warn(foe, { ...disc(foe.at, 2.3), time: foe.span });
  },
  hit: (foe, arena) => {
    arena.strike(foe, disc(marked(foe), 2.3), 15, 10);
    arena.emit({ type: 'blast', at: marked(foe), radius: 2.3, tone: 'fire' });
  },
};

export const town = {
  snuffer: { def: snuffer, think: vary(duel, [snuffdown, wicksweep]) },
  clinker: { def: clinker, think: vary(roll, [coalshake, heatpop]) },
} satisfies Record<string, Species>;

/** What the common bugs have picked up here. */
export const townHabits: Habits = {
  ashlouse: [emberroll],
  thimbler: [lidstamp, ashscoop],
  dustmoth: [lampdive],
  matchmite: [skidstrike],
  tallowgrub: [waxdrip],
  bobbin: [fusethread],
  staghorn: [emberfurrow],
};
