/** Under the Stairs: a spider on a light-pull, a silverfish with a needle, and the Meterman. */
import type { Arena, Foe, FoeDef, Vec } from '../../types';
import { makeBoss } from '../bosskit';
import {
  aim, along, angleTo, approach, away, deg, dist, go, halt, inSight, loiter, may, rest, set, stalled, toHero, turn,
  type Brain, type Species,
} from '../brain';
import { vary, type Habits, type Twist } from '../twist';

const dangler: FoeDef = { id: 'dangler', name: 'Dangler', hp: 50, damage: 22, speed: 2.5, radius: 0.5, height: 0.9, xp: 11, heavy: 0.3, cost: 4, material: 'wood', voice: 'thud', drop: 0.16 };
const needler: FoeDef = { id: 'needler', name: 'Needler', hp: 45, damage: 17, speed: 3.2, radius: 0.4, height: 0.55, xp: 9, heavy: 0.15, cost: 3, material: 'tin', voice: 'snip', drop: 0.13 };
const meterman: FoeDef = { id: 'meterman', name: 'The Meterman', hp: 2200, damage: 20, speed: 1.7, radius: 1.5, height: 3.4, xp: 180, heavy: 1, cost: 30, material: 'glass', voice: 'zap', boss: { wakes: 'The Meterman wakes', turns: 'The Meterman runs fast' } };

const said = (foe: Foe, arena: Arena, move: string): void => arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });

// ---------- Shared by the twists ----------

const disc = (at: Vec, size: number) => ({ at: { ...at }, shape: 'circle' as const, facing: 0, size, width: 0 });

/** How far something strung from `from` gets before a wall. */
function reach(arena: Arena, from: Vec, angle: number, max: number): number {
  let len = 0;
  while (len < max && arena.clearLine(from, along(from, angle, len + 0.5))) len += 0.5;
  return len;
}

/** A thread strung through `mid`, running `half` each way or as far as the walls. */
function thread(arena: Arena, mid: Vec, angle: number, half: number, width: number) {
  const back = reach(arena, mid, angle + Math.PI, half);
  return { at: along(mid, angle + Math.PI, back), shape: 'line' as const, facing: angle, size: back + reach(arena, mid, angle, half), width };
}

function sparks(arena: Arena, line: { at: Vec; facing: number; size: number }): void {
  for (let d = 0.6; d < line.size; d += 1.6) arena.emit({ type: 'blast', at: along(line.at, line.facing, d), radius: 0.4, tone: 'spark' });
}

const keep = (foe: Foe, key: string, at: Vec): void => { foe.mem[`${key}x`] = at.x; foe.mem[`${key}z`] = at.z; };
const kept = (foe: Foe, key: string): Vec => ({ x: foe.mem[`${key}x`] ?? foe.at.x, z: foe.mem[`${key}z`] ?? foe.at.z });

/** Head for a spot so as to arrive in `left` seconds. */
function glide(foe: Foe, to: Vec, left: number, dt: number): void {
  const d = dist(foe.at, to);
  if (d < 0.05) halt(foe);
  else go(foe, angleTo(foe.at, to), Math.min(20, d / Math.max(dt, left)));
}

// ---------- What the common bugs learned in the dark ----------

const HOP = { air: 0.3, radius: 0.85 };
/** Swings over on a thread and lands where you were. */
const abseil: Twist = {
  name: 'abseil', near: 1.3, far: 4.5, odds: 0.3, windup: 0.4, active: HOP.air + 0.05, recover: 0.6,
  start(foe, arena) {
    foe.facing = angleTo(foe.at, arena.hero.at);
    keep(foe, 'ab', arena.hero.at);
    arena.warn(foe, { ...disc(arena.hero.at, HOP.radius), time: foe.span + HOP.air });
  },
  hit: () => {},
  during(foe, arena, dt) {
    const to = kept(foe, 'ab');
    if (foe.time < HOP.air) {
      glide(foe, to, HOP.air - foe.time, dt);
      foe.mem.y = Math.sin((foe.time / HOP.air) * Math.PI) * 2.4;
      return;
    }
    halt(foe);
    foe.mem.y = 0;
    arena.strike(foe, disc(to, HOP.radius), 7, 3);
    arena.emit({ type: 'blast', at: to, radius: HOP.radius, tone: 'dust' });
    return true;
  },
};

const FILAMENT = 3.5;
/** Strings a live thread across you: step towards the moth or away, not along. */
const filament: Twist = {
  name: 'filament', near: 2.5, far: 8, odds: 0.45, windup: 0.95, active: 0.25, recover: 0.9, commit: 0.7,
  lock(foe, arena, left) {
    const line = thread(arena, arena.hero.at, foe.facing + Math.PI / 2, FILAMENT, 0.7);
    keep(foe, 'fi', line.at);
    foe.mem.fiLen = line.size;
    foe.mem.fiA = line.facing;
    arena.warn(foe, { ...line, time: left });
  },
  hit(foe, arena) {
    const line = { at: kept(foe, 'fi'), shape: 'line' as const, facing: foe.mem.fiA ?? 0, size: foe.mem.fiLen ?? 0, width: 0.7 };
    arena.strike(foe, line, 8, 3);
    sparks(arena, line);
  },
};

const FUSE = { from: 0.9, step: 0.95, radius: 0.6, gap: 0.12, pop: 1.5, wait: 0.35 };
const fuseAt = (foe: Foe, i: number): Vec => along(kept(foe, 'fu'), foe.facing, FUSE.from + i * FUSE.step);
/** Stays put and sends a spark down a fuse at you, then goes off itself. */
const fusewire: Twist = {
  name: 'fusewire', near: 2.5, far: 6, odds: 0.4, windup: 0.7, active: 6 * FUSE.gap + FUSE.wait + 0.1, recover: 0.7,
  start(foe, arena) {
    foe.facing = angleTo(foe.at, arena.hero.at);
    keep(foe, 'fu', foe.at);
    const len = reach(arena, foe.at, foe.facing, Math.min(6, dist(foe.at, arena.hero.at) + 1));
    let n = 0;
    for (; n < 6 && FUSE.from + n * FUSE.step <= len; n++) arena.warn(foe, { ...disc(fuseAt(foe, n), FUSE.radius), time: foe.span + n * FUSE.gap });
    foe.mem.fuN = n;
    foe.mem.fuHit = 0;
    arena.warn(foe, { ...disc(foe.at, FUSE.pop), time: foe.span + n * FUSE.gap + FUSE.wait });
  },
  hit: () => {},
  during(foe, arena) {
    const count = foe.mem.fuN ?? 0;
    for (let i = foe.mem.n ?? 0; i < count && foe.time >= i * FUSE.gap; i++) {
      const at = fuseAt(foe, i);
      if (!foe.mem.fuHit && arena.strike(foe, disc(at, FUSE.radius), 12, 4)) foe.mem.fuHit = 1;
      arena.emit({ type: 'blast', at, radius: FUSE.radius, tone: 'spark' });
      foe.mem.n = i + 1;
    }
    if (foe.time < count * FUSE.gap + FUSE.wait) return;
    const at = kept(foe, 'fu');
    arena.strike(foe, disc(at, FUSE.pop), 16, 7);
    arena.emit({ type: 'blast', at, radius: FUSE.pop, tone: 'fire' });
    foe.mem.boom = 1;
    foe.hp = 0;
    return true;
  },
};

const CRADLE = { side: 1.6, width: 0.6, knot: 1.2, after: 0.65 };

/** One side of a three-threaded snare round `mid`. */
const cradleSide = (mid: Vec, base: number, i: number) => {
  const a = base + (i / 3) * Math.PI * 2;
  const half = CRADLE.side * Math.sqrt(3);
  const corner = along(along(mid, a, CRADLE.side), a - Math.PI / 2, half);
  return { at: corner, shape: 'line' as const, facing: a + Math.PI / 2, size: half * 2, width: CRADLE.width };
};

/** Threads all round: hold still inside, then get out before the knot pulls tight. */
const cradle: Twist = {
  name: 'cradle', near: 2, far: 8, odds: 0.45, windup: 1.1, active: CRADLE.after + 0.1, recover: 1.2,
  start(foe, arena) {
    foe.facing = angleTo(foe.at, arena.hero.at);
    keep(foe, 'cr', arena.hero.at);
    foe.mem.crA = arena.random() * Math.PI * 2;
    for (let i = 0; i < 3; i++) arena.warn(foe, { ...cradleSide(arena.hero.at, foe.mem.crA, i), time: foe.span });
    arena.warn(foe, { ...disc(arena.hero.at, CRADLE.knot), time: foe.span + CRADLE.after });
  },
  hit(foe, arena) {
    let hit = false;
    for (let i = 0; i < 3; i++) {
      const line = cradleSide(kept(foe, 'cr'), foe.mem.crA ?? 0, i);
      if (!hit) hit = arena.strike(foe, line, 9, 2);
      sparks(arena, line);
    }
  },
  during(foe, arena) {
    if (foe.mem.done || foe.time < CRADLE.after) return;
    foe.mem.done = 1;
    const at = kept(foe, 'cr');
    arena.strike(foe, disc(at, CRADLE.knot), 9, 2);
    arena.zone('snare', at, CRADLE.knot, 2.5);
    arena.emit({ type: 'blast', at, radius: CRADLE.knot, tone: 'dust' });
  },
};

const PLUMMET = { hunt: 0.5, land: 1.2, radius: 2, height: 4.5 };
/** Hauls itself up out of reach and comes down on top of you. */
const plummet: Twist = {
  name: 'plummet', far: 8, odds: 0.25, windup: 0.7, active: PLUMMET.land + 0.1, recover: 1.4,
  hit(foe) { away(foe, true); },
  during(foe, arena, dt) {
    const t = foe.time;
    if (t < PLUMMET.hunt) {
      if (dist(foe.at, arena.hero.at) > 0.3) go(foe, toHero(foe, arena), 9);
      turn(foe, angleTo(foe.at, arena.hero.at), 9, dt);
      foe.mem.y = PLUMMET.height * Math.min(1, t / 0.3);
      return;
    }
    if (!foe.mem.done) {
      foe.mem.done = 1;
      arena.warn(foe, { ...disc(foe.at, PLUMMET.radius), time: PLUMMET.land - t });
    }
    const fall = Math.max(0, (t - PLUMMET.land + 0.25) / 0.25);
    foe.mem.y = PLUMMET.height * Math.max(0, 1 - fall * fall);
    if (t < PLUMMET.land) return;
    away(foe, false);
    foe.mem.y = 0;
    arena.strike(foe, disc(foe.at, PLUMMET.radius), 24, 11);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: PLUMMET.radius, tone: 'dust' });
    return true;
  },
};

const LIVE = { max: 7, width: 1, flank: 1.5, after: 0.75 };

/** The knife throws a current down a wire; a beat later the wires either side go. */
const wireAt = (foe: Foe, side: number) => ({
  at: along(kept(foe, 'lw'), foe.facing + Math.PI / 2, side * LIVE.flank), shape: 'line' as const, facing: foe.facing,
  size: foe.mem[side < 0 ? 'lwL' : side > 0 ? 'lwR' : 'lwM'] ?? 0, width: LIVE.width,
});

const livewire: Twist = {
  name: 'livewire', near: 0.9, far: 6.5, odds: 0.25, windup: 0.9, active: LIVE.after + 0.15, recover: 1.3, commit: 0.65,
  lock(foe, arena, left) {
    keep(foe, 'lw', foe.at);
    for (const [key, side, time] of [['lwM', 0, left], ['lwL', -1, left + LIVE.after], ['lwR', 1, left + LIVE.after]] as const) {
      const from = along(foe.at, foe.facing + Math.PI / 2, side * LIVE.flank);
      foe.mem[key] = arena.clearLine(foe.at, from) ? reach(arena, from, foe.facing, LIVE.max) : 0;
      if (foe.mem[key]) arena.warn(foe, { ...wireAt(foe, side), time });
    }
  },
  hit(foe, arena) {
    const line = wireAt(foe, 0);
    arena.strike(foe, line, 20, 6);
    sparks(arena, line);
  },
  during(foe, arena) {
    if (foe.mem.done || foe.time < LIVE.after) return;
    foe.mem.done = 1;
    let hit = false;
    for (const side of [-1, 1]) {
      const line = wireAt(foe, side);
      if (!line.size) continue;
      if (!hit) hit = arena.strike(foe, line, 20, 6);
      sparks(arena, line);
    }
  },
};

// ---------- Dangler ----------

const DROP = 1.65;

const danglerThink: Brain = (foe, arena, dt) => {
  if (foe.state === 'chase') {
    away(foe, false);
    const d = dist(foe.at, arena.hero.at);
    if (may(foe) && d < 8 && inSight(foe, arena)) { halt(foe); set(foe, 'windup', 'climb', 0.45); }
    else if (foe.mem.token !== 1) loiter(foe, arena, dt, dangler.speed);
    else if (d < 1.4) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 5, dt); }
    else approach(foe, arena, dt, dangler.speed);
  } else if (foe.state === 'windup' && foe.move === 'climb') {
    halt(foe);
    turn(foe, angleTo(foe.at, arena.hero.at), 8, dt);
    if (foe.time < foe.span) return;
    away(foe, true);
    set(foe, 'attack', 'hunt', 1.2);
  } else if (foe.state === 'attack' && foe.move === 'hunt') {
    // Only the shadow moves, and slower than the hero walks.
    if (dist(foe.at, arena.hero.at) > 0.25) go(foe, toHero(foe, arena), 4.2); else halt(foe);
    turn(foe, angleTo(foe.at, arena.hero.at), 6, dt);
    if (foe.time < foe.span) return;
    halt(foe);
    set(foe, 'windup', 'drop', 0.5);
    arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: DROP, width: 0, time: 0.5 });
  } else if (foe.state === 'windup') {
    halt(foe);
    if (foe.time < foe.span) return;
    away(foe, false);
    set(foe, 'attack', 'drop', 0.2);
    arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: DROP, width: 0 }, dangler.damage, 7);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: DROP, tone: 'dust' });
    said(foe, arena, 'drop');
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.time >= foe.span) set(foe, 'recover', 'drop', 1.2);
  } else rest(foe, 0.3 + arena.random() * 0.4);
};

const SWING = { max: 8, half: 0.6, speed: 12 };
/** Lets out line and sweeps through you like a weight on a string. */
const pendulum: Twist = {
  name: 'pendulum', near: 2, far: 7, odds: 0.3, windup: 0.85, active: SWING.max / SWING.speed + 0.1, recover: 1.2, commit: 0.55,
  lock(foe, arena, left) {
    keep(foe, 'pe', foe.at);
    foe.mem.len = reach(arena, foe.at, foe.facing, Math.min(SWING.max, dist(foe.at, arena.hero.at) + 2.5));
    arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size: foe.mem.len + SWING.half, width: SWING.half * 2, time: left });
  },
  hit: (foe) => { foe.mem.want = 0; },
  during(foe, arena, dt) {
    const len = foe.mem.len ?? 0;
    const gone = dist(kept(foe, 'pe'), foe.at);
    const stuck = stalled(foe, dt);
    // High at both ends of the swing, skimming the boards in the middle.
    foe.mem.y = 1.3 * (2 * Math.min(1, gone / (len || 1)) - 1) ** 2;
    if (!foe.mem.done && arena.strike(foe, disc(foe.at, SWING.half), 22, 8)) foe.mem.done = 1;
    if (len - gone <= 0.02 || (stuck && foe.time > 0.1)) { halt(foe); foe.mem.y = 0; return true; }
    go(foe, foe.facing, Math.min(SWING.speed, (len - gone) / dt));
  },
};

const YOYO = { drops: 3, each: 0.72, radius: 1.2 };
/** Three short drops, each onto where you are by then: keep walking. */
const yoyo: Twist = {
  name: 'yoyo', far: 8, odds: 0.25, windup: 0.5, active: YOYO.drops * YOYO.each + 0.05, recover: 1.3,
  hit(foe) { away(foe, true); foe.mem.yoK = 0; },
  during(foe, arena, dt) {
    const i = foe.mem.n ?? 0;
    if (!foe.mem.done) {
      foe.mem.done = 1;
      keep(foe, 'yo', arena.hero.at);
      foe.facing = angleTo(foe.at, arena.hero.at);
      arena.warn(foe, { ...disc(arena.hero.at, YOYO.radius), time: (i + 1) * YOYO.each - foe.time });
    }
    const to = kept(foe, 'yo');
    const left = (i + 1) * YOYO.each - foe.time;
    foe.mem.yoK = 1 - Math.max(0, left) / YOYO.each;
    if (left > 0) { glide(foe, to, left, dt); return; }
    halt(foe);
    arena.strike(foe, disc(to, YOYO.radius), 12, 5);
    arena.emit({ type: 'blast', at: to, radius: YOYO.radius, tone: 'dust' });
    foe.mem.n = i + 1;
    foe.mem.done = 0;
    if (i + 1 < YOYO.drops) return;
    away(foe, false);
    return true;
  },
};

// ---------- Needler ----------

const DASH_SPEED = 13;
const DASH_HALF = 0.5;

/** Warn the dash as far as the wall and remember it, so the blow stays on the drawn line. */
function warnDash(foe: Foe, arena: Arena): void {
  let len = 0;
  while (len < 6.5 && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.5))) len += 0.5;
  foe.mem.ox = foe.at.x;
  foe.mem.oz = foe.at.z;
  foe.mem.len = len;
  arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size: len + DASH_HALF, width: DASH_HALF * 2, time: foe.span - foe.time });
}

const needlerThink: Brain = (foe, arena, dt) => {
  if (foe.state === 'chase') {
    const d = dist(foe.at, arena.hero.at);
    if (may(foe) && d < 4.8 && inSight(foe, arena)) { halt(foe); set(foe, 'windup', 'dash', 0.65); }
    else if (foe.mem.token !== 1) loiter(foe, arena, dt, needler.speed);
    else if (d < 1.6) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 8, dt); }
    else approach(foe, arena, dt, needler.speed, ((foe.uid * 2.4) % 2 - 1) * 0.9);
  } else if (foe.state === 'windup') {
    if (aim(foe, arena, dt, 0.42, foe.move === 'back' ? 18 : 9)) warnDash(foe, arena);
    if (foe.time < foe.span) return;
    const move = foe.move;
    set(foe, 'attack', move, (foe.mem.len ?? 0) / DASH_SPEED);
    foe.mem.want = 0;
    said(foe, arena, move);
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, DASH_SPEED);
    const from: Vec = { x: foe.mem.ox ?? foe.at.x, z: foe.mem.oz ?? foe.at.z };
    const gone = (foe.at.x - from.x) * Math.sin(foe.facing) + (foe.at.z - from.z) * Math.cos(foe.facing);
    const head = along(from, foe.facing, Math.max(0, Math.min(foe.mem.len ?? 0, gone + 0.2)));
    if (!foe.mem.done && arena.strike(foe, { at: head, shape: 'circle', facing: foe.facing, size: DASH_HALF, width: 0 }, needler.damage, 5)) foe.mem.done = 1;
    if (!stalled(foe, dt) && foe.time < foe.span) return;
    halt(foe);
    if (foe.move === 'dash') set(foe, 'windup', 'back', 0.65);
    else {
      arena.zone('snare', { ...foe.at }, 1.1, 3);
      set(foe, 'recover', 'back', 1.1);
    }
  } else rest(foe, 0.3 + arena.random() * 0.4);
};

const CROSS = { half: 3, width: 0.8 };
const stitchAt = (foe: Foe, arena: Arena, i: number) => thread(arena, kept(foe, 'cs'), foe.facing + (i ? -1 : 1) * deg(45), CROSS.half, CROSS.width);
/** Two threads crossed under you: the ways out are straight towards it, away, or square across. */
const crossstitch: Twist = {
  name: 'crossstitch', near: 2, far: 7, odds: 0.3, windup: 0.95, active: 0.25, recover: 1,
  start(foe, arena) {
    foe.facing = angleTo(foe.at, arena.hero.at);
    keep(foe, 'cs', arena.hero.at);
    for (let i = 0; i < 2; i++) arena.warn(foe, { ...stitchAt(foe, arena, i), time: foe.span });
  },
  hit(foe, arena) {
    let hit = false;
    for (let i = 0; i < 2; i++) {
      const line = stitchAt(foe, arena, i);
      if (!hit) hit = arena.strike(foe, line, 16, 4);
      sparks(arena, line);
    }
  },
};

const HEM = { show: 0.3, up: 1.15, radius: 1.2 };
/** Slips under the boards and comes up behind you. */
const hem: Twist = {
  name: 'hem', far: 6, odds: 0.25, windup: 0.55, active: HEM.up + 0.05, recover: 1.1,
  hit(foe, arena) {
    away(foe, true);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: 0.5, tone: 'dust' });
  },
  during(foe, arena, dt) {
    if (foe.time < HEM.show) return;
    if (!foe.mem.done) {
      foe.mem.done = 1;
      const behind = along(arena.hero.at, arena.hero.facing + Math.PI, 1.3);
      const to = arena.clearLine(arena.hero.at, behind) ? behind : { ...arena.hero.at };
      keep(foe, 'he', to);
      arena.warn(foe, { ...disc(to, HEM.radius), time: HEM.up - foe.time });
    }
    const to = kept(foe, 'he');
    if (foe.time < HEM.up) { glide(foe, to, HEM.up - foe.time, dt); return; }
    halt(foe);
    away(foe, false);
    foe.facing = angleTo(foe.at, arena.hero.at);
    arena.strike(foe, disc(to, HEM.radius), 17, 7);
    arena.emit({ type: 'blast', at: to, radius: HEM.radius, tone: 'dust' });
    return true;
  },
};

// ---------- The Meterman ----------

const DMG = meterman.damage;
const STAMP = 1.7;
const SURGE = { shape: 'cone' as const, size: 5, width: deg(105) };
const SHOCK = 2.8;
const ARM = { length: 8.5, width: 0.9 };
const TURN = 0.42;
const STEP = 0.8;
const WARN = 0.65;
const STEPS = 6;
const HUNT = 1.2;
const LAND = 2.1;
const LANDING = 3;
const LOB = 1.1;

const circle = (at: Vec, size: number) => ({ at: { ...at }, shape: 'circle' as const, facing: 0, size, width: 0 });

function aimStamp(foe: Foe, arena: Arena, left: number): void {
  foe.mem.tx = arena.hero.at.x;
  foe.mem.tz = arena.hero.at.z;
  arena.warn(foe, { ...circle(arena.hero.at, STAMP), time: left });
}

function stamp(foe: Foe, arena: Arena): void {
  const at = { x: foe.mem.tx ?? foe.at.x, z: foe.mem.tz ?? foe.at.z };
  arena.strike(foe, circle(at, STAMP), DMG, 9);
  arena.emit({ type: 'blast', at, radius: STAMP, tone: 'dust' });
}

const armAngle = (foe: Foe, i: number): number => (foe.mem.a ?? 0) + (i / (foe.mem.arms ?? 2)) * Math.PI * 2;

function armShape(foe: Foe, i: number) {
  return { at: { ...foe.at }, shape: 'line' as const, facing: armAngle(foe, i), size: ARM.length, width: ARM.width };
}

function warnArms(foe: Foe, arena: Arena, time: number): void {
  for (let i = 0; i < (foe.mem.arms ?? 2); i++) arena.warn(foe, { ...armShape(foe, i), time });
}

function strikeArms(foe: Foe, arena: Arena): void {
  let hit = false;
  for (let i = 0; i < (foe.mem.arms ?? 2); i++) {
    if (!hit) hit = arena.strike(foe, armShape(foe, i), DMG * 0.8, 5);
    for (const d of [2.4, 4.6, 6.8]) {
      const at = along(foe.at, armAngle(foe, i), d);
      if (arena.clearLine(foe.at, at)) arena.emit({ type: 'blast', at, radius: 0.5, tone: 'spark' });
    }
  }
  said(foe, arena, 'sweep');
}

function startArms(foe: Foe, arena: Arena, arms: number): void {
  foe.mem.arms = arms;
  foe.mem.dir = arena.random() < 0.5 ? 1 : -1;
  // The hero starts just ahead of an arm, so the first thing to learn is which way it turns.
  foe.mem.a = angleTo(foe.at, arena.hero.at) - foe.mem.dir * 0.65;
  foe.mem.k = 0;
  foe.mem.sk = 0;
  foe.mem.sp = 0;
  warnArms(foe, arena, foe.span);
}

/** One warned step at a time: turn, draw, strike. mem.n = 1 while a warning is out. */
function stepArms(foe: Foe, arena: Arena): void {
  const k = foe.mem.k ?? 0;
  if (k >= STEPS - 1) return;
  const at = k * STEP + 0.12;
  if (!foe.mem.n && foe.time >= at) {
    foe.mem.n = 1;
    foe.mem.a = (foe.mem.a ?? 0) + (foe.mem.dir ?? 1) * TURN;
    foe.mem.due = foe.time + WARN;
    warnArms(foe, arena, WARN);
  } else if (foe.mem.n && foe.time >= (foe.mem.due ?? 0)) {
    foe.mem.n = 0;
    foe.mem.k = k + 1;
    strikeArms(foe, arena);
  }
}

function ring(foe: Foe, arena: Arena): void {
  const slots = 24;
  const gap = Math.floor(arena.random() * slots);
  for (let i = 0; i < slots; i++) {
    if ((i - gap + slots) % (slots / 3) < 3) continue;
    arena.shoot(foe, { kind: 'spark', facing: (i / slots) * Math.PI * 2, speed: 5, damage: DMG * 0.6, radius: 0.25, range: 14 });
  }
}

/** The meter reads your steps back: sparks land along the way you came. Don't double back. */
const TALLY = { count: 5, every: 0.42, delay: 0.9, radius: 1.2 };

/** Everything near him goes live, then the ring round that: out, then straight back in. */
const BREAKER = { inner: 3.8, ring: 5.4, radius: 1.5, count: 16, after: 1.05 };
const ringAt = (foe: Foe, i: number): Vec => along(kept(foe, 'br'), (i / BREAKER.count) * Math.PI * 2, BREAKER.ring);

type Move = 'stamp' | 'surge' | 'sweep' | 'sparks' | 'coins' | 'blackout' | 'tangle' | 'tally' | 'breaker';

const boss = makeBoss<Move>({
  def: meterman,
  hold: 3.8,
  rotation: [
    ['stamp', 'sweep', 'surge', 'stamp', 'sweep'],
    ['sweep', 'tally', 'sparks', 'stamp', 'coins', 'surge', 'sweep', 'stamp'],
    ['blackout', 'breaker', 'surge', 'tangle', 'tally', 'sparks', 'coins', 'breaker', 'stamp', 'sweep'],
  ],
  moves: {
    stamp: {
      windup: 0.95, active: 0.25, recover: 1.5, reach: 9, commit: 0.65,
      lock: aimStamp,
      hit(foe, arena) { stamp(foe, arena); said(foe, arena, 'stamp'); },
      combo: { count: (phase) => (phase >= 3 ? 3 : 2), gap: 0.75 },
    },
    surge: {
      windup: 0.95, active: 0.35, recover: 1.7, reach: 5, commit: 0.65,
      lock(foe, arena, left) { arena.warn(foe, { ...SURGE, at: { ...foe.at }, facing: foe.facing, time: left }); },
      hit(foe, arena) {
        arena.strike(foe, { ...SURGE, at: foe.at, facing: foe.facing }, DMG * 1.1, 13);
        for (const off of [-0.55, 0, 0.55]) arena.emit({ type: 'blast', at: along(foe.at, foe.facing + off, 3.2), radius: 1, tone: 'spark' });
      },
    },
    sweep: {
      windup: 1.1, active: 4.2, recover: 1.8,
      start(foe, arena) { startArms(foe, arena, Math.min(4, foe.phase + 1)); },
      hit: strikeArms,
      during: stepArms,
    },
    sparks: {
      windup: 0.9, active: 0.4, recover: 1.4,
      start(foe, arena) { arena.warn(foe, { ...circle(foe.at, SHOCK), time: foe.span }); },
      hit(foe, arena) {
        arena.strike(foe, circle(foe.at, SHOCK), DMG * 0.6, 10);
        arena.emit({ type: 'blast', at: { ...foe.at }, radius: SHOCK, tone: 'spark' });
        ring(foe, arena);
      },
      combo: { count: (phase) => (phase >= 3 ? 3 : 2), gap: 0.7 },
    },
    coins: {
      windup: 0.85, active: LOB + 0.1, recover: 1.3,
      hit(foe, arena) {
        const hero = arena.hero.at;
        const count = foe.phase >= 3 ? 4 : 3;
        const spin = arena.random() * Math.PI * 2;
        const spots: Vec[] = [{ ...hero }];
        for (let i = 0; i < count; i++) {
          const to = along(hero, spin + (i / count) * Math.PI * 2, 2.8 + arena.random() * 0.8);
          if (arena.clearLine(hero, to)) spots.push(to);
        }
        foe.mem.spots = spots.length;
        spots.forEach((to, i) => {
          foe.mem[`x${i}`] = to.x;
          foe.mem[`z${i}`] = to.z;
          arena.lob(foe, { kind: 'spark', to, time: LOB, blast: 1.3, damage: DMG * 0.6 });
        });
      },
      during(foe, arena) {
        if (foe.mem.done || foe.time < LOB + 0.03) return;
        foe.mem.done = 1;
        for (let i = 0; i < (foe.mem.spots ?? 0); i++) arena.zone('spark', { x: foe.mem[`x${i}`] ?? 0, z: foe.mem[`z${i}`] ?? 0 }, 1.3, 4.5);
      },
    },
    blackout: {
      windup: 0.85, active: LAND + 0.2, recover: 2,
      hit(foe) { away(foe, true); },
      during(foe, arena) {
        if (foe.time < HUNT) {
          if (dist(foe.at, arena.hero.at) > 0.5) go(foe, toHero(foe, arena), 9);
          return;
        }
        if (!foe.mem.done) {
          foe.mem.done = 1;
          arena.warn(foe, { ...circle(foe.at, LANDING), time: LAND - foe.time });
        }
        if (foe.time < LAND) return;
        away(foe, false);
        arena.strike(foe, circle(foe.at, LANDING), DMG * 1.15, 12);
        arena.emit({ type: 'blast', at: { ...foe.at }, radius: LANDING, tone: 'spark' });
        said(foe, arena, 'blackout');
        return true;
      },
    },
    tangle: {
      windup: 1.1, active: 4.3, recover: 2,
      start(foe, arena) { startArms(foe, arena, 2); },
      hit: strikeArms,
      during(foe, arena) {
        stepArms(foe, arena);
        const sk = foe.mem.sk ?? 0;
        if (!foe.mem.sp && sk < 2 && foe.time >= 0.7 + sk * 1.7) {
          foe.mem.sp = 1;
          foe.mem.sl = foe.time + 0.8;
          turn(foe, angleTo(foe.at, arena.hero.at), 99, 1);
          aimStamp(foe, arena, 0.8);
        } else if (foe.mem.sp && foe.time >= (foe.mem.sl ?? 0)) {
          foe.mem.sp = 0;
          foe.mem.sk = sk + 1;
          stamp(foe, arena);
        }
      },
    },
    tally: {
      windup: 0.9, active: (TALLY.count - 1) * TALLY.every + TALLY.delay + 0.1, recover: 1.6,
      hit(foe) { foe.mem.tlN = 0; },
      during(foe, arena) {
        const n = foe.mem.tlN ?? 0;
        if (n < TALLY.count && foe.time >= n * TALLY.every) {
          keep(foe, `tl${n}`, arena.hero.at);
          foe.mem[`tl${n}t`] = foe.time + TALLY.delay;
          arena.warn(foe, { ...circle(arena.hero.at, TALLY.radius), time: TALLY.delay });
          foe.mem.tlN = n + 1;
        }
        for (let i = foe.mem.n ?? 0; i < (foe.mem.tlN ?? 0) && foe.time >= (foe.mem[`tl${i}t`] ?? 0); i++) {
          const at = kept(foe, `tl${i}`);
          arena.strike(foe, circle(at, TALLY.radius), DMG * 0.7, 5);
          arena.emit({ type: 'blast', at, radius: TALLY.radius, tone: 'spark' });
          foe.mem.n = i + 1;
        }
      },
    },
    breaker: {
      windup: 1.25, active: BREAKER.after + 0.15, recover: 2,
      start(foe, arena) {
        keep(foe, 'br', foe.at);
        arena.warn(foe, { ...circle(foe.at, BREAKER.inner), time: foe.span });
        let mask = 0;
        for (let i = 0; i < BREAKER.count; i++) {
          if (!arena.clearLine(foe.at, ringAt(foe, i))) continue;
          mask |= 1 << i;
          arena.warn(foe, { ...circle(ringAt(foe, i), BREAKER.radius), time: foe.span + BREAKER.after });
        }
        foe.mem.brRing = mask;
      },
      hit(foe, arena) {
        const at = kept(foe, 'br');
        arena.strike(foe, circle(at, BREAKER.inner), DMG * 0.9, 10);
        for (let i = 0; i < 6; i++) arena.emit({ type: 'blast', at: along(at, (i / 6) * Math.PI * 2, 2.4), radius: 1.3, tone: 'spark' });
      },
      during(foe, arena) {
        if (foe.mem.done || foe.time < BREAKER.after) return;
        foe.mem.done = 1;
        let hit = false;
        for (let i = 0; i < BREAKER.count; i++) {
          if (!((foe.mem.brRing ?? 0) & (1 << i))) continue;
          if (!hit) hit = arena.strike(foe, circle(ringAt(foe, i), BREAKER.radius), DMG * 0.9, 6);
          arena.emit({ type: 'blast', at: ringAt(foe, i), radius: 1, tone: 'spark' });
        }
      },
    },
  },
});

const metermanThink: Brain = (foe, arena, dt) => {
  // A stun can cut a blackout short; never stay in the dark.
  if (foe.state === 'chase' && foe.mem.away) away(foe, false);
  boss(foe, arena, dt);
};

export const web = {
  dangler: { def: dangler, think: vary(danglerThink, [pendulum, yoyo]) },
  needler: { def: needler, think: vary(needlerThink, [crossstitch, hem]) },
  meterman: { def: meterman, think: metermanThink },
} satisfies Record<string, Species>;

/** What the common bugs have picked up here. */
export const webHabits: Habits = {
  ashlouse: [abseil],
  dustmoth: [filament],
  matchmite: [fusewire],
  bobbin: [cradle],
  staghorn: [plummet, livewire],
};
