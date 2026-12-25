/** The Gutterworks: a pond skater on paperclips, a shrimp with a paper umbrella, and Madam Hairclog. */
import { TILE, type Arena, type Foe, type FoeDef, type Vec } from '../../types';
import { makeBoss } from '../bosskit';
import {
  aim, along, angleTo, away, circle, deg, dist, halt, inSight, loiter, may, open, go, rest, set, stalled, turn,
  type Brain, type Species,
} from '../brain';
import { vary, type Habits, type Twist } from '../twist';

const skimmerDef: FoeDef = { id: 'skimmer', name: 'Skimmer', hp: 48, damage: 20, speed: 3.2, radius: 0.5, height: 0.9, xp: 10, heavy: 0.2, cost: 3, material: 'tin', voice: 'snip', drop: 0.15 };
const brollyDef: FoeDef = { id: 'brolly', name: 'Brolly', hp: 46, damage: 14, speed: 2.4, radius: 0.5, height: 1.2, xp: 10, heavy: 0.2, cost: 3, material: 'shell', voice: 'squelch', role: 'ranged', drop: 0.15 };
const clogDef: FoeDef = { id: 'hairclog', name: 'Madam Hairclog', hp: 2200, damage: 22, speed: 1.6, radius: 1.7, height: 3.4, xp: 180, heavy: 1, cost: 30, material: 'wet', voice: 'squelch', boss: { wakes: 'Madam Hairclog wakes', turns: 'Madam Hairclog tangles up' } };

// ---------- Skimmer ----------

const PASS_SPEED = 13;
const PASS_WIDTH = 1.4;
/** Seconds between the line being drawn and the skater setting off. */
const PASS_LOCK = 0.37;

/** Ease towards whatever velocity was just asked for: it never stops dead. */
function glide(foe: Foe, vx: number, vz: number, dt: number): void {
  const k = 1 - Math.exp(-dt * 2.6);
  foe.vel.x = vx + (foe.vel.x - vx) * k;
  foe.vel.z = vz + (foe.vel.z - vz) * k;
}

/** How far a straight run gets before a wall, up to `want`. */
function runway(foe: Foe, arena: Arena, a: number, want: number): number {
  let len = 0;
  while (len < want && arena.clearLine(foe.at, along(foe.at, a, len + 0.5))) len += 0.25;
  return len;
}

const skimmer: Brain = (foe, arena, dt) => {
  const def = skimmerDef;
  const d = dist(foe.at, arena.hero.at);
  if (foe.state === 'chase') {
    if (may(foe) && d > 0.9 && d < 7 && inSight(foe, arena)) {
      set(foe, 'windup', 'pass', 0.65);
      // Which side of the hero the pass goes by.
      foe.mem.side = arena.random() < 0.5 ? 1 : -1;
      return;
    }
    const { x, z } = foe.vel;
    if (foe.mem.token !== 1) loiter(foe, arena, dt, def.speed);
    else circle(foe, arena, dt, 4, def.speed);
    glide(foe, foe.vel.x, foe.vel.z, dt);
    foe.vel.x ||= x * 0.5;
    foe.vel.z ||= z * 0.5;
  } else if (foe.state === 'windup') {
    halt(foe);
    if (foe.time < foe.span - PASS_LOCK) {
      // Line up to graze past where the hero is heading, close enough for the skis to catch.
      const h = arena.hero;
      const lead = { x: h.at.x + h.vel.x * 0.35, z: h.at.z + h.vel.z * 0.35 };
      const to = angleTo(foe.at, lead) + (foe.mem.side ?? 1) * Math.atan2(0.6, Math.max(1, d));
      turn(foe, to, 10, dt);
    } else if (!foe.mem.lock) {
      foe.mem.lock = 1;
      foe.mem.len = Math.max(1.5, runway(foe, arena, foe.facing, d + 3));
      arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing, size: foe.mem.len, width: PASS_WIDTH, time: foe.span - foe.time });
    }
    if (foe.time >= foe.span) {
      set(foe, 'attack', 'pass', ((foe.mem.len ?? 4) - 0.9) / PASS_SPEED);
      arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'pass' });
    }
  } else if (foe.state === 'attack') {
    go(foe, foe.facing, PASS_SPEED);
    if (!foe.mem.done && arena.strike(foe, { at: along(foe.at, foe.facing, 0.25), shape: 'circle', facing: foe.facing, size: PASS_WIDTH / 2, width: 0 }, def.damage, 4)) foe.mem.done = 1;
    if (foe.time >= foe.span || !arena.clearLine(foe.at, along(foe.at, foe.facing, def.radius + 0.2))) set(foe, 'recover', 'pass', 1.1);
  } else {
    // Coasting to a stop: the opening.
    go(foe, foe.facing, 5 * Math.exp(-foe.time * 4));
    if (foe.time >= foe.span) {
      foe.mem.cd = 0.2 + arena.random() * 0.4;
      set(foe, 'chase', 'pass');
    }
  }
};

// ---------- Brolly ----------

const STREAM = { range: 9, width: deg(30), gap: 0.15, weave: [-0.16, 0.08, 0.18, -0.08, 0] };
const SNAP = { shape: 'cone' as const, size: 2.5, width: deg(95) };

const brolly: Brain = (foe, arena, dt) => {
  const def = brollyDef;
  const d = dist(foe.at, arena.hero.at);
  foe.mem.cd ??= 0.8 + arena.random() * 1.2;
  if (foe.state === 'chase') {
    // The shove is a reflex: it barely waits for the usual breather.
    if (foe.mem.token === 1 && foe.mem.cd < 1 && d < 2.5 && inSight(foe, arena)) set(foe, 'windup', 'snap', 0.55);
    else if (may(foe) && d > 3 && d < 8.5 && inSight(foe, arena)) set(foe, 'windup', 'stream', 0.7);
    else if (d < 4.5) { go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), def.speed * 0.75); turn(foe, angleTo(foe.at, arena.hero.at), 6, dt); }
    else circle(foe, arena, dt, 6, def.speed);
  } else if (foe.state === 'windup') {
    const snap = foe.move === 'snap';
    if (aim(foe, arena, dt, 0.42, 6)) {
      const w = snap ? SNAP : { shape: 'cone' as const, size: STREAM.range, width: STREAM.width };
      arena.warn(foe, { ...w, at: { ...foe.at }, facing: foe.facing, time: foe.span - foe.time });
    }
    if (foe.time < foe.span) return;
    if (snap) {
      set(foe, 'attack', 'snap', 0.25);
      arena.strike(foe, { ...SNAP, at: foe.at, facing: foe.facing }, def.damage * 1.1, 10);
    } else {
      set(foe, 'attack', 'stream', STREAM.gap * 5);
      foe.mem.count = 4 + (arena.random() < 0.5 ? 1 : 0);
    }
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: foe.move });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.move === 'stream') {
      const due = Math.min(foe.mem.count ?? 4, Math.floor(foe.time / STREAM.gap) + 1);
      for (let i = foe.mem.n ?? 0; i < due; i++) {
        arena.shoot(foe, { kind: 'bubble', facing: foe.facing + (STREAM.weave[i] ?? 0), speed: 4.6, damage: def.damage, radius: 0.24, range: STREAM.range });
      }
      foe.mem.n = due;
    }
    if (foe.time >= foe.span) set(foe, 'recover', foe.move, foe.move === 'snap' ? 1 : 0.9);
  } else rest(foe, 0.8 + arena.random());
};

// ---------- What this place teaches: nothing stops short on a wet floor, and water runs in lines ----------

const floor = (arena: Arena, p: Vec): boolean =>
  arena.level.cells[Math.floor(p.z / TILE) * arena.level.cols + Math.floor(p.x / TILE)] === 1;

/** How far a body `half` wide can slide from `from` over floor, up to `max`. */
function track(arena: Arena, from: Vec, angle: number, max: number, half: number): number {
  let len = 0;
  while (len < max) {
    const p = along(from, angle, len + 0.25);
    if (!arena.clearLine(from, p) || ![-half, 0, half].every((side) => floor(arena, along(p, angle + Math.PI / 2, side)))) break;
    len += 0.25;
  }
  return len;
}

const spot = (foe: Foe, i: number): Vec => ({ x: foe.mem[`gx${i}`] ?? foe.at.x, z: foe.mem[`gz${i}`] ?? foe.at.z });
function keep(foe: Foe, i: number, p: Vec): void {
  foe.mem[`gx${i}`] = p.x;
  foe.mem[`gz${i}`] = p.z;
}
const lane = (at: Vec, facing: number, size: number, width: number) => ({ at, shape: 'line' as const, facing, size, width });
const disc = (at: Vec, size: number) => ({ at, shape: 'circle' as const, facing: 0, size, width: 0 });

function splash(arena: Arena, from: Vec, angle: number, len: number, size = 0.6): void {
  for (let d = 1.2; d < len; d += 2.2) arena.emit({ type: 'blast', at: along(from, angle, d), radius: size, tone: 'water' });
}

/** A long skid down a marked lane. `wet` leaves puddles behind; `crash` is the opening won by baiting it into a wall. */
function slide(o: { name: string; near: number; far: number; odds: number; windup: number; commit: number; length: number; speed: number; half: number; damage: number; knock: number; recover: number; wet?: boolean; crash?: boolean }): Twist {
  return {
    name: o.name, near: o.near, far: o.far, odds: o.odds, windup: o.windup, commit: o.commit, active: o.length / o.speed + 0.3, recover: o.recover,
    lock: (foe, arena, left) => {
      foe.mem.len = track(arena, foe.at, foe.facing, o.length, foe.radius * 0.7);
      arena.warn(foe, { ...lane({ ...foe.at }, foe.facing, foe.mem.len + o.half, o.half * 2), time: left });
    },
    hit: (foe) => {
      foe.mem.want = 0;
      foe.mem.shed = 2.5;
      keep(foe, 0, foe.at);
    },
    during: (foe, arena, dt) => {
      const gone = dist(foe.at, spot(foe, 0));
      const len = foe.mem.len ?? 0;
      const stuck = stalled(foe, dt);
      if (!foe.mem.done && arena.strike(foe, disc(foe.at, o.half), o.damage, o.knock)) foe.mem.done = 1;
      if (o.wet && gone >= (foe.mem.shed ?? 0)) {
        foe.mem.shed = gone + 3.5;
        arena.zone('puddle', { ...foe.at }, 0.9, 3.5);
      }
      if (gone >= len - 0.05 || stuck) {
        halt(foe);
        // A lane cut short means a wall was in the way: it goes in head first.
        if (o.crash && len < o.length - 0.5) {
          foe.stunned = 1.5;
          arena.emit({ type: 'blast', at: along(foe.at, foe.facing, foe.radius), radius: 0.9, tone: 'dust' });
        }
        return true;
      }
      go(foe, foe.facing, Math.min(o.speed, (len - gone) / dt));
    },
  };
}

/** Skids past you before it goes off, so backing away down its line is the mistake. */
const slipfuse: Twist = {
  name: 'slipfuse', near: 2.2, far: 5.5, odds: 0.45, windup: 0.65, commit: 0.45, active: 0.6, recover: 0.7,
  lock: (foe, arena, left) => {
    const len = track(arena, foe.at, foe.facing, dist(foe.at, arena.hero.at) + 2.2, foe.radius * 0.6);
    keep(foe, 0, along(foe.at, foe.facing, len));
    arena.warn(foe, { ...disc(spot(foe, 0), 1.7), time: left + 0.45 });
  },
  hit: () => {},
  during: (foe, arena, dt) => {
    const to = spot(foe, 0);
    go(foe, angleTo(foe.at, to), dist(foe.at, to) / Math.max(dt, 0.45 - foe.time));
    if (foe.time < 0.45 - dt) return;
    arena.strike(foe, disc(to, 1.7), 18, 9);
    arena.emit({ type: 'blast', at: to, radius: 1.7, tone: 'fire' });
    foe.mem.boom = 1;
    foe.hp = 0;
    return true;
  },
};

/** A slow wave of bubbles with a hole in it: find the hole. */
const breaker: Twist = {
  name: 'breaker', far: 9, odds: 0.45, windup: 1, commit: 0.55, active: 0.35, recover: 1.3,
  hit: (foe, arena) => {
    const gap = 2 + Math.floor(arena.random() * 4);
    for (let i = 0; i < 9; i++) {
      if (i === gap || i === gap + 1) continue;
      arena.shoot(foe, { kind: 'bubble', facing: foe.facing + (i - 4) * 0.24, speed: 3.6, damage: 14, radius: 0.3, range: 9.5 });
    }
    arena.emit({ type: 'blast', at: along(foe.at, foe.facing, 1), radius: 1.1, tone: 'water' });
  },
};

const SWEEP = { turn: 0.75, length: 6.5, width: 1.5, beat: 0.35 };
/** A jet swung across in three strokes: step into the lane that has already gone. */
const sweep: Twist = {
  name: 'sweep', near: 1.5, far: 6, odds: 0.28, windup: 1.05, commit: 0.65, active: SWEEP.beat * 2 + 0.15, recover: 1.3,
  lock: (foe, arena, left) => {
    foe.mem.swing = arena.random() < 0.5 ? 1 : -1;
    keep(foe, 0, foe.at);
    for (let i = 0; i < 3; i++) arena.warn(foe, { ...lane(spot(foe, 0), foe.facing + (i - 1) * SWEEP.turn * foe.mem.swing, SWEEP.length, SWEEP.width), time: left + i * SWEEP.beat });
  },
  hit: () => {},
  during: (foe, arena) => {
    const i = foe.mem.n ?? 0;
    if (i > 2 || foe.time < i * SWEEP.beat) return;
    foe.mem.n = i + 1;
    const facing = foe.facing + (i - 1) * SWEEP.turn * (foe.mem.swing ?? 1);
    arena.strike(foe, lane(spot(foe, 0), facing, SWEEP.length, SWEEP.width), 18, 8);
    splash(arena, spot(foe, 0), facing, SWEEP.length, 0.75);
  },
};

const PASS2 = { speed: 12, half: 0.7 };
/** Two legs, both drawn at once: stepping off the first mustn't put you in the second. */
const zigzag: Twist = {
  name: 'zigzag', near: 1.5, far: 7, odds: 0.35, windup: 0.95, commit: 0.55, active: 1.2, recover: 1.4,
  lock: (foe, arena, left) => {
    const side = arena.random() < 0.5 ? 1 : -1;
    const d = dist(foe.at, arena.hero.at);
    foe.facing += side * 0.45;
    const first = track(arena, foe.at, foe.facing, d + 0.5, 0.3);
    const turnAt = along(foe.at, foe.facing, first);
    const b = angleTo(turnAt, arena.hero.at);
    keep(foe, 0, foe.at);
    keep(foe, 1, turnAt);
    keep(foe, 2, along(turnAt, b, track(arena, turnAt, b, 3, 0.3)));
    for (let i = 0; i < 2; i++) {
      const from = spot(foe, i), to = spot(foe, i + 1);
      arena.warn(foe, { ...lane(from, angleTo(from, to), dist(from, to) + PASS2.half, PASS2.half * 2), time: left + (i ? first / PASS2.speed : 0) });
    }
  },
  hit: () => {},
  during: (foe, arena, dt) => {
    const leg = foe.mem.n ?? 0;
    const to = spot(foe, leg + 1);
    const left = dist(foe.at, to);
    if (!foe.mem.done && arena.strike(foe, disc(foe.at, PASS2.half), 18, 5)) foe.mem.done = 1;
    // The clock is a backstop for a leg that something is standing in.
    const late = foe.time > (dist(spot(foe, 0), spot(foe, 1)) + (leg ? dist(spot(foe, 1), spot(foe, 2)) : 0)) / PASS2.speed + 0.2;
    if (left < 0.1 || late) {
      foe.mem.n = leg + 1;
      return leg >= 1;
    }
    foe.facing = angleTo(foe.at, to);
    go(foe, foe.facing, Math.min(PASS2.speed, left / dt));
  },
};

const JET = { length: 9, width: 0.8, beats: 3, gap: 0.3 };
/** One hard straight squirt that pulses: step off the line and stay off. */
const jet: Twist = {
  name: 'jet', near: 2.5, far: 9, odds: 0.27, windup: 0.95, commit: 0.55, active: JET.gap * 2 + 0.15, recover: 1.1,
  lock: (foe, arena, left) => {
    keep(foe, 0, foe.at);
    for (let i = 0; i < JET.beats; i++) arena.warn(foe, { ...lane(spot(foe, 0), foe.facing, JET.length, JET.width), time: left + i * JET.gap });
  },
  hit: () => {},
  during: (foe, arena) => {
    const i = foe.mem.n ?? 0;
    if (i >= JET.beats || foe.time < i * JET.gap) return;
    foe.mem.n = i + 1;
    arena.strike(foe, lane(spot(foe, 0), foe.facing, JET.length, JET.width), 9, 4);
    splash(arena, spot(foe, 0), foe.facing, JET.length, 0.45);
  },
};

/** Three gobs in a ring round you, leaving the floor slow: leave early. */
const shower: Twist = {
  name: 'shower', near: 2.5, far: 8.5, odds: 0.25, windup: 0.8, commit: 0.3, active: 0.3, recover: 1.1,
  hit: (foe, arena) => {
    const hero = arena.hero.at;
    const from = arena.random() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      let to = along(hero, from + (i / 3) * Math.PI * 2, 1.5);
      if (!arena.clearLine(hero, to)) to = { ...hero };
      arena.lob(foe, { kind: 'bubble', to, time: 0.85 + i * 0.2, blast: 1.1, damage: 9, leaves: { kind: 'puddle', radius: 1.1, seconds: 3.5 } });
    }
  },
};

// ---------- Madam Hairclog ----------

/** Whip fans, as offsets from her facing. The two alternate, each covering the other's gaps. */
export const WHIP = { length: 9, width: 1.1, fans: [[deg(-40), 0, deg(40)], [deg(-20), deg(20)]] };
/** Which fan is up: the combo counts down, a lone whip alternates from use to use. */
export const whipFan = (foe: Foe): number[] => WHIP.fans[(foe.move === 'lash' ? (foe.mem.combo ?? 1) + 1 : (foe.mem.whips ?? 0)) % 2]!;

const DRAG = { shape: 'cone' as const, size: 4.4, width: deg(120) };
const SPIN = 4.3;
const BURST = 2.6;
const SURFACE = 3;
const PUDDLE = 1.5;
const FLIGHT = 1;

function warnWhips(foe: Foe, arena: Arena, left: number): void {
  for (const off of whipFan(foe)) arena.warn(foe, { at: { ...foe.at }, shape: 'line', facing: foe.facing + off, size: WHIP.length, width: WHIP.width, time: left });
}
function crack(foe: Foe, arena: Arena): void {
  for (const off of whipFan(foe)) arena.strike(foe, { at: foe.at, shape: 'line', facing: foe.facing + off, size: WHIP.length, width: WHIP.width }, clogDef.damage, 7);
}
const ringWarn = (size: number) => (foe: Foe, arena: Arena): void =>
  arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size, width: 0, time: foe.span });

/** A spot near the hero with room for her to stand. */
function beside(foe: Foe, arena: Arena): Vec {
  const hero = arena.hero.at;
  const start = arena.random() * Math.PI * 2;
  for (const d of [2.4, 3.2, 4.2]) {
    for (let i = 0; i < 8; i++) {
      const p = along(hero, start + i * 0.8, d);
      if (arena.clearLine(hero, p) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => arena.clearLine(p, along(p, k * Math.PI / 4, foe.radius)))) return p;
    }
  }
  // Nowhere roomy: come up where she went down.
  return { ...foe.at };
}

const FLOOD = { lanes: 2, width: 2, length: 12 };
/** Where a lane of the flood starts: `i` counts sideways from her. */
const floodFrom = (foe: Foe, i: number): Vec => along(spot(foe, 0), foe.facing + Math.PI / 2, i * FLOOD.width);

function eachFlood(foe: Foe, arena: Arena, f: (from: Vec) => void): void {
  for (let i = -FLOOD.lanes; i <= FLOOD.lanes; i++) {
    const from = floodFrom(foe, i);
    if (i !== foe.mem.gap && arena.clearLine(spot(foe, 0), from)) f(from);
  }
}

const CROSS = { length: 13, width: 1.2, beat: 0.8 };
/** Two jets through the marked spot, at `turnBy` and square to it. */
function cross(foe: Foe, turnBy: number, f: (from: Vec, facing: number) => void): void {
  for (const off of [0, Math.PI / 2]) {
    const facing = (foe.mem.cross ?? 0) + turnBy + off;
    f(along(spot(foe, 1), facing, -CROSS.length / 2), facing);
  }
}

const moves = makeBoss({
  def: clogDef,
  rotation: [
    ['whip', 'drop', 'drag', 'whip', 'drop'],
    ['sink', 'whip', 'flood', 'spiral', 'drag', 'drop', 'spin'],
    ['lash', 'crossjets', 'sink', 'spin', 'flood', 'drop', 'lash', 'crossjets', 'spiral', 'drag'],
  ],
  moves: {
    whip: {
      windup: 1.15, active: 0.35, recover: 1.5, commit: 0.8,
      start: (foe) => { foe.mem.whips = (foe.mem.whips ?? 0) + 1; },
      lock: warnWhips,
      hit: crack,
    },
    lash: {
      windup: 1.1, active: 0.3, recover: 1.9, commit: 0.75,
      // Later sets lock at once, so she never turns between them.
      combo: { count: () => 3, gap: 0.75 },
      lock: warnWhips,
      hit: crack,
    },
    // A wave the width of the hall with one dry lane: get into it.
    flood: {
      windup: 1.45, active: 0.45, recover: 1.7, commit: 1,
      lock: (foe, arena, left) => {
        keep(foe, 0, foe.at);
        // Always a lane next door to the hero, never the one they're standing in.
        const hero = arena.hero.at;
        const side = (hero.x - foe.at.x) * Math.cos(foe.facing) - (hero.z - foe.at.z) * Math.sin(foe.facing);
        const own = Math.max(-FLOOD.lanes, Math.min(FLOOD.lanes, Math.round(side / FLOOD.width)));
        let step = arena.random() < 0.5 ? 1 : -1;
        if (Math.abs(own + step) > FLOOD.lanes || !arena.clearLine(foe.at, floodFrom(foe, own + step))) step = -step;
        foe.mem.gap = own + step;
        eachFlood(foe, arena, (from) => arena.warn(foe, { ...lane(from, foe.facing, FLOOD.length, FLOOD.width), time: left }));
      },
      hit: (foe, arena) => eachFlood(foe, arena, (from) => {
        arena.strike(foe, lane(from, foe.facing, FLOOD.length, FLOOD.width), clogDef.damage, 11);
        splash(arena, from, foe.facing, FLOOD.length, 0.9);
      }),
    },
    // Jets in a plus through your spot, then a saltire through the same one: move, then move back.
    crossjets: {
      windup: 1.15, active: CROSS.beat + 0.2, recover: 1.6,
      start: (foe, arena) => {
        keep(foe, 1, arena.hero.at);
        foe.mem.cross = angleTo(foe.at, arena.hero.at);
        for (const [turnBy, later] of [[0, 0], [Math.PI / 4, CROSS.beat]] as const) {
          cross(foe, turnBy, (from, facing) => arena.warn(foe, { ...lane(from, facing, CROSS.length, CROSS.width), time: foe.span + later }));
        }
      },
      hit: (foe, arena) => cross(foe, 0, (from, facing) => {
        arena.strike(foe, lane(from, facing, CROSS.length, CROSS.width), clogDef.damage * 0.8, 6);
        splash(arena, from, facing, CROSS.length);
      }),
      during: (foe, arena) => {
        if (foe.mem.done || foe.time < CROSS.beat) return;
        foe.mem.done = 1;
        cross(foe, Math.PI / 4, (from, facing) => {
          arena.strike(foe, lane(from, facing, CROSS.length, CROSS.width), clogDef.damage * 0.8, 6);
          splash(arena, from, facing, CROSS.length);
        });
      },
    },
    drag: {
      windup: 0.95, active: 0.35, recover: 1.6, commit: 0.65, reach: 4.6,
      lock: (foe, arena, left) => arena.warn(foe, { ...DRAG, at: { ...foe.at }, facing: foe.facing, time: left }),
      hit: (foe, arena) => { arena.strike(foe, { ...DRAG, at: foe.at, facing: foe.facing }, clogDef.damage * 1.1, 3); },
    },
    drop: {
      windup: 0.9, active: FLIGHT + 0.1, recover: 1.3,
      hit: (foe, arena) => {
        const hero = arena.hero.at;
        const count = foe.phase >= 2 ? 3 : 2;
        const spin = arena.random() * Math.PI * 2;
        for (let i = 0; i <= count; i++) {
          let to = i ? along(hero, spin + (i / count) * Math.PI * 2, 3 + arena.random()) : { ...hero };
          if (!arena.clearLine(hero, to)) to = { ...hero };
          arena.lob(foe, { kind: 'bubble', to, time: FLIGHT, blast: PUDDLE, damage: clogDef.damage * 0.7, leaves: { kind: 'puddle', radius: PUDDLE, seconds: 5 } });
        }
      },
    },
    sink: {
      windup: 0.9, active: 1.6, recover: 1.7,
      hit: (foe, arena) => {
        away(foe, true);
        arena.emit({ type: 'blast', at: { ...foe.at }, radius: foe.radius, tone: 'water' });
      },
      during: (foe, arena) => {
        if (!foe.mem.n && foe.time >= 0.5) {
          foe.mem.n = 1;
          const p = beside(foe, arena);
          foe.at.x = p.x;
          foe.at.z = p.z;
          foe.facing = angleTo(p, arena.hero.at);
          arena.warn(foe, { at: p, shape: 'circle', facing: 0, size: SURFACE, width: 0, time: foe.span - foe.time });
        }
        if (foe.mem.done || foe.time < foe.span) return;
        foe.mem.done = 1;
        away(foe, false);
        arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: SURFACE, width: 0 }, clogDef.damage, 10);
        arena.emit({ type: 'blast', at: { ...foe.at }, radius: SURFACE, tone: 'water' });
      },
    },
    spin: {
      windup: 1.15, active: 0.9, recover: 1.8, reach: 5.5,
      start: ringWarn(SPIN),
      hit: (foe, arena) => { arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: SPIN, width: 0 }, clogDef.damage * 1.15, 13); },
    },
    spiral: {
      windup: 1, active: 2.4, recover: 1.5,
      start: ringWarn(BURST),
      hit: (foe, arena) => {
        foe.mem.base = arena.random() * Math.PI * 2;
        foe.mem.turn = arena.random() < 0.5 ? 1 : -1;
        arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: BURST, width: 0 }, clogDef.damage * 0.6, 8);
      },
      during: (foe, arena) => {
        const arms = foe.phase >= 3 ? 4 : 3;
        const due = Math.min(14, Math.floor(foe.time / 0.17) + 1);
        for (let i = foe.mem.n ?? 0; i < due; i++) {
          for (let k = 0; k < arms; k++) {
            const facing = (foe.mem.base ?? 0) + (foe.mem.turn ?? 1) * i * 0.23 + (k / arms) * Math.PI * 2;
            arena.shoot(foe, { kind: 'bubble', facing, speed: 4.2, damage: clogDef.damage * 0.55, radius: 0.28, range: 12 });
          }
        }
        foe.mem.n = due;
      },
    },
  },
  hold: 3.4,
});

const hairclog: Brain = (foe, arena, dt) => {
  // A stun can cut a dive short: never leave her untouchable.
  if (foe.state !== 'attack') away(foe, false);
  moves(foe, arena, dt);
};

export const gutter = {
  skimmer: { def: skimmerDef, think: vary(skimmer, [zigzag]) },
  brolly: { def: brollyDef, think: vary(brolly, [jet, shower]) },
  hairclog: { def: clogDef, think: hairclog },
} satisfies Record<string, Species>;

/** What the common bugs have picked up here. */
export const gutterHabits: Habits = {
  ashlouse: [slide({ name: 'surf', near: 1.8, far: 6.5, odds: 0.35, windup: 0.75, commit: 0.45, length: 6, speed: 11, half: 0.45, damage: 7, knock: 3, recover: 0.7 })],
  thimbler: [slide({ name: 'shunt', near: 2.2, far: 6, odds: 0.4, windup: 0.9, commit: 0.5, length: 6.5, speed: 10, half: 0.65, damage: 12, knock: 12, recover: 1.3 })],
  matchmite: [slipfuse],
  crockback: [breaker],
  staghorn: [sweep, slide({ name: 'skid', near: 2.2, far: 9, odds: 0.24, windup: 1.1, commit: 0.7, length: 10, speed: 11, half: 0.95, damage: 22, knock: 11, recover: 1.3, wet: true, crash: true })],
};
