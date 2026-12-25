/** The Windowbox: a burrowing mole cricket, an aphid in a seed pod, and Lady Rosewater. */
import type { Arena, Foe, FoeDef, Telegraph, Vec } from '../../types';
import { makeBoss } from '../bosskit';
import {
  aim, along, angleTo, approach, away, circle, deg, dist, go, halt, inSight, loiter, may, open, rest, set, toHero, turn,
  type Brain, type Species,
} from '../brain';
import { vary, type Habits, type Twist } from '../twist';

// ---------- Trowelback ----------

const trowelback: FoeDef = { id: 'trowelback', name: 'Trowelback', hp: 105, damage: 18, speed: 2, radius: 0.7, height: 1, xp: 18, heavy: 0.7, cost: 5, material: 'tin', voice: 'thud', drop: 0.18 };

const ERUPT = 1.7;
const SWIPE = { shape: 'cone' as const, size: 2.2, width: deg(110) };

const dig: Brain = (foe, arena, dt) => {
  const def = trowelback;
  const d = dist(foe.at, arena.hero.at);
  foe.mem.dig = (foe.mem.dig ?? arena.random() * 1.5) - dt;
  if (foe.state === 'chase') {
    away(foe, false);
    if (may(foe) && d < 1.9 && inSight(foe, arena)) set(foe, 'windup', 'swipe', 0.7);
    else if (may(foe) && foe.mem.dig <= 0 && d < 10 && inSight(foe, arena)) set(foe, 'windup', 'dig', 0.55);
    else if (foe.mem.token !== 1) loiter(foe, arena, dt, def.speed);
    else if (d < 1.4) { halt(foe); turn(foe, angleTo(foe.at, arena.hero.at), 3, dt); }
    else approach(foe, arena, dt, def.speed, 0, 4);
  } else if (foe.state === 'windup' && foe.move === 'swipe') {
    if (aim(foe, arena, dt, 0.45, 4)) arena.warn(foe, { ...SWIPE, at: { ...foe.at }, facing: foe.facing, time: foe.span - foe.time });
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'swipe', 0.25);
    arena.strike(foe, { ...SWIPE, at: foe.at, facing: foe.facing }, def.damage * 0.8, 7);
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'swipe' });
  } else if (foe.state === 'windup' && foe.move === 'dig') {
    halt(foe);
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'burrow', 1.6);
    away(foe, true);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: 0.9, tone: 'dust' });
  } else if (foe.state === 'attack' && foe.move === 'burrow') {
    const a = toHero(foe, arena);
    turn(foe, a, 8, dt);
    go(foe, a, 5);
    if (foe.time < foe.span && d > 0.8) return;
    halt(foe);
    set(foe, 'windup', 'erupt', 0.65);
    arena.warn(foe, { at: { ...foe.at }, shape: 'circle', facing: 0, size: ERUPT, width: 0, time: 0.65 });
  } else if (foe.state === 'windup') {
    halt(foe);
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'erupt', 0.3);
    away(foe, false);
    foe.mem.dig = 4.5 + arena.random() * 2;
    arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: ERUPT, width: 0 }, def.damage, 9);
    arena.emit({ type: 'blast', at: { ...foe.at }, radius: ERUPT, tone: 'dust' });
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'erupt' });
  } else if (foe.state === 'attack') {
    halt(foe);
    // Stuck half in its own hole after erupting: the longest opening.
    if (foe.time >= foe.span) set(foe, 'recover', foe.move, foe.move === 'erupt' ? 1.2 : 0.8);
  } else rest(foe, 0.8 + arena.random());
};

// ---------- Pipspitter ----------

const pipspitter: FoeDef = { id: 'pipspitter', name: 'Pipspitter', hp: 42, damage: 10, speed: 2.3, radius: 0.5, height: 0.9, xp: 9, heavy: 0.2, cost: 3, material: 'soft', voice: 'puff', role: 'ranged', drop: 0.15 };

const spit: Brain = (foe, arena, dt) => {
  const def = pipspitter;
  const d = dist(foe.at, arena.hero.at);
  foe.mem.cd ??= 0.8 + arena.random() * 1.5;
  if (foe.state === 'chase') {
    if (may(foe) && d > 2.5 && d < 9.5 && inSight(foe, arena)) set(foe, 'windup', 'lob', 0.7);
    else if (d < 5) { go(foe, open(foe, arena, angleTo(arena.hero.at, foe.at)), def.speed); turn(foe, angleTo(foe.at, arena.hero.at), 6, dt); }
    else circle(foe, arena, dt, 7, def.speed);
  } else if (foe.state === 'windup') {
    aim(foe, arena, dt, 0.2);
    if (foe.time < foe.span) return;
    set(foe, 'attack', 'lob', 0.25);
    // The seed takes root where it comes down.
    arena.lob(foe, { kind: 'seed', to: { ...arena.hero.at }, time: 0.9, blast: 1.1, damage: def.damage, leaves: { kind: 'thorn', radius: 1.1, seconds: 3.5 } });
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: 'lob' });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (foe.time >= foe.span) set(foe, 'recover', 'lob', 0.9);
  } else rest(foe, 2 + arena.random());
};

// ---------- Things that take root ----------

const disc = (at: Vec, size: number) => ({ at, shape: 'circle' as const, facing: 0, size, width: 0 });
const lane = (at: Vec, facing: number, size: number, width: number) => ({ at, shape: 'line' as const, facing, size, width });
const fan = (at: Vec, facing: number, size: number, angle: number) => ({ at, shape: 'cone' as const, facing, size, width: deg(angle) });
const mark = (foe: Foe, at: Vec): void => { foe.mem.tx = at.x; foe.mem.tz = at.z; };
const marked = (foe: Foe): Vec => ({ x: foe.mem.tx!, z: foe.mem.tz! });

/** A burr that leaps onto your spot and stays prickly there. */
const burrhop: Twist = {
  name: 'burrhop', near: 1.2, far: 3.5, odds: 0.4, windup: 0.75, active: 0.5, recover: 1, commit: 0.5,
  lock: (foe, arena, left) => {
    mark(foe, arena.clearLine(foe.at, arena.hero.at) ? arena.hero.at : foe.at);
    arena.warn(foe, { ...disc(marked(foe), 0.7), time: left });
  },
  hit: (foe) => { foe.mem.hop = Math.min(10, dist(foe.at, marked(foe)) / 0.32); },
  during: (foe, arena) => {
    if (foe.time < 0.32) {
      foe.mem.y = Math.sin((foe.time / 0.32) * Math.PI) * 1.1;
      if (dist(foe.at, marked(foe)) > 0.2) go(foe, angleTo(foe.at, marked(foe)), foe.mem.hop!);
      return false;
    }
    arena.strike(foe, disc(marked(foe), 0.7), 7, 3);
    arena.zone('thorn', marked(foe), 0.6, 2);
    arena.emit({ type: 'blast', at: marked(foe), radius: 0.7, tone: 'leaf' });
    return true;
  },
};

/** A fat bead of dew shaken off the leaves: it slows you for the dust that follows. */
const dewbead: Twist = {
  name: 'dewbead', near: 2.5, far: 9.5, odds: 0.45, windup: 0.7, active: 0.25, recover: 0.8,
  hit: (foe, arena) => arena.lob(foe, { kind: 'bubble', to: { ...arena.hero.at }, time: 0.9, blast: 1.1, damage: 8, leaves: { kind: 'puddle', radius: 1.1, seconds: 3 } }),
};

/** Bursts, and one seed goes straight up to come down and root in the crater. */
const seedpop: Twist = {
  name: 'seedpop', far: 2, odds: 0.5, windup: 0.8, active: 0.15, recover: 0.7,
  start: (foe, arena) => {
    mark(foe, foe.at);
    arena.warn(foe, { ...disc(foe.at, 1.6), time: foe.span });
  },
  hit: (foe, arena) => {
    arena.strike(foe, disc(marked(foe), 1.6), 14, 8);
    arena.emit({ type: 'blast', at: marked(foe), radius: 1.6, tone: 'leaf' });
    arena.lob(foe, { kind: 'seed', to: marked(foe), time: 1.1, blast: 0.9, damage: 6, leaves: { kind: 'thorn', radius: 0.9, seconds: 2.5 } });
    foe.mem.boom = 1;
    foe.hp = 0;
  },
};

const HEDGE = 0.8;
const hedgeAt = (foe: Foe, i: number): Vec => along(marked(foe), foe.facing + Math.PI / 2, (i - 1) * 1.5);
/** Grows a short hedge between you and itself: go round the end of it. */
const hedge: Twist = {
  name: 'hedge', near: 2, far: 7, odds: 0.45, windup: 0.9, active: 0.3, recover: 0.9, commit: 0.55,
  lock: (foe, arena, left) => {
    mark(foe, along(foe.at, foe.facing, Math.min(3, dist(foe.at, arena.hero.at) * 0.6)));
    for (let i = 0; i < 3; i++) arena.warn(foe, { ...disc(hedgeAt(foe, i), HEDGE), time: left });
  },
  hit: (foe, arena) => {
    for (let i = 0; i < 3; i++) {
      const at = hedgeAt(foe, i);
      if (!foe.mem.done && arena.strike(foe, disc(at, HEDGE), 6, 4)) foe.mem.done = 1;
      arena.zone('thorn', at, HEDGE, 3);
      arena.emit({ type: 'blast', at, radius: HEDGE, tone: 'leaf' });
    }
  },
};

const penAt = (foe: Foe, i: number): Vec => along(marked(foe), foe.facing + (i - 1) * 0.95, 2);
/** Knife in the soil, and shoots come up behind you: don't back away, go sideways or in. */
const rootpen: Twist = {
  name: 'rootpen', near: 1, far: 3.6, odds: 0.3, windup: 0.85, active: 0.3, recover: 0.7, rest: 0.2, commit: 0.55,
  lock: (foe, arena, left) => {
    mark(foe, arena.hero.at);
    for (let i = 0; i < 3; i++) arena.warn(foe, { ...disc(penAt(foe, i), 0.9), time: left });
  },
  hit: (foe, arena) => {
    for (let i = 0; i < 3; i++) {
      const at = penAt(foe, i);
      if (!foe.mem.done && arena.strike(foe, disc(at, 0.9), 18, 3)) foe.mem.done = 1;
      arena.zone('thorn', at, 0.9, 3);
      arena.emit({ type: 'blast', at, radius: 0.9, tone: 'leaf' });
    }
  },
};

const LATE = 0.9;
/** A pound, then a bigger crop from the same hole: wait for the second beat before stepping in. */
const latecrop: Twist = {
  name: 'latecrop', far: 3.4, odds: 0.25, windup: 0.95, active: LATE + 0.1, recover: 1.4, commit: 0.6,
  lock: (foe, arena, left) => {
    mark(foe, along(foe.at, foe.facing, 1.9));
    arena.warn(foe, { ...disc(marked(foe), 1.4), time: left });
    arena.warn(foe, { ...disc(marked(foe), 2.2), time: left + LATE });
  },
  hit: (foe, arena) => {
    arena.strike(foe, disc(marked(foe), 1.4), 21, 6);
    arena.emit({ type: 'blast', at: marked(foe), radius: 1.4, tone: 'dust' });
  },
  during: (foe, arena) => {
    if (foe.mem.done || foe.time < LATE) return;
    foe.mem.done = 1;
    arena.strike(foe, disc(marked(foe), 2.2), 19, 9);
    arena.emit({ type: 'blast', at: marked(foe), radius: 2.2, tone: 'leaf' });
    arena.zone('thorn', marked(foe), 1.5, 1.8);
  },
};

// ---------- Their own ----------

const PLOUGH = 10, SPROUT = 0.6;
const furrowAt = (foe: Foe, i: number): Vec => along(marked(foe), foe.facing, ((i + 1) / 3) * foe.mem.len!);
/** Ploughs straight through; the turned soil comes up in thorns a moment later, so don't cross it. */
const furrow: Twist = {
  name: 'furrow', near: 1.8, far: 5.5, odds: 0.35, windup: 0.95, active: 1.4, recover: 1.3, commit: 0.6,
  lock: (foe, arena, left) => {
    let len = 0;
    while (len < 5.5 && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.25))) len += 0.25;
    foe.mem.len = len;
    mark(foe, foe.at);
    arena.warn(foe, { ...lane(foe.at, foe.facing, len + 0.6, 1.1), time: left });
    for (let i = 0; i < 3; i++) arena.warn(foe, { ...disc(furrowAt(foe, i), 0.75), time: left + len / PLOUGH + SPROUT });
  },
  hit: () => {},
  during: (foe, arena) => {
    const run = foe.mem.len! / PLOUGH;
    if (foe.time < run) {
      go(foe, foe.facing, PLOUGH);
      if (!foe.mem.done && arena.strike(foe, lane(foe.at, foe.facing, 0.6, 1.1), 18, 8)) foe.mem.done = 1;
      return false;
    }
    halt(foe);
    if (foe.time < run + SPROUT) return false;
    let pricked = false;
    for (let i = 0; i < 3; i++) {
      const at = furrowAt(foe, i);
      if (!pricked) pricked = arena.strike(foe, disc(at, 0.75), 9, 3);
      arena.zone('thorn', at, 0.75, 3);
      arena.emit({ type: 'blast', at, radius: 0.75, tone: 'leaf' });
    }
    return true;
  },
};

/** Three seeds sown behind you: come forward before they close the way back. */
const hedgerow: Twist = {
  name: 'hedgerow', near: 2.5, far: 9, odds: 0.3, windup: 0.9, active: 0.35, recover: 1.1, commit: 0.1,
  hit: (foe, arena) => {
    const back = along(arena.hero.at, foe.facing, 1.7);
    for (let i = 0; i < 3; i++) {
      arena.lob(foe, { kind: 'seed', to: along(back, foe.facing + Math.PI / 2, (i - 1) * 1.6), time: 0.8 + i * 0.2, blast: 0.9, damage: 7, leaves: { kind: 'thorn', radius: 0.9, seconds: 3 } });
    }
  },
};

/** Up close: a squirt of dew that leaves the floor slick, and a hop away from it. */
const dewsquirt: Twist = {
  name: 'dewsquirt', far: 2.8, odds: 0.3, windup: 0.7, active: 0.35, recover: 1, commit: 0.45,
  lock: (foe, arena, left) => {
    mark(foe, foe.at);
    arena.warn(foe, { ...fan(foe.at, foe.facing, 3, 80), time: left });
  },
  hit: (foe, arena) => {
    arena.strike(foe, fan(marked(foe), foe.facing, 3, 80), 10, 6);
    const at = along(marked(foe), foe.facing, 1.9);
    arena.emit({ type: 'blast', at, radius: 1.1, tone: 'water' });
    arena.zone('puddle', at, 1.1, 2.5);
  },
  during: (foe, arena) => {
    if (arena.clearLine(foe.at, along(foe.at, foe.facing + Math.PI, foe.radius + 0.6))) go(foe, foe.facing + Math.PI, 6);
  },
};

// ---------- Lady Rosewater ----------

const rosewater: FoeDef = {
  id: 'rosewater', name: 'Lady Rosewater', hp: 2200, damage: 22, speed: 1.6, radius: 1.7, height: 3, xp: 180, heavy: 1, cost: 30,
  material: 'tin', voice: 'squelch', boss: { wakes: 'Lady Rosewater wakes', turns: 'Lady Rosewater comes into bloom' },
};

const DMG = rosewater.damage;
const SPOUT = { shape: 'cone' as const, size: 5, width: deg(140) };
const BURST = 4.3;
const BRIAR = { count: 5, radius: 1.2, start: 2.4, step: 1.9, delay: 0.18 };
const VINE = { size: 10, width: 1.2, spread: 0.68 };
const SLIDE = 5.5;
const DRIP = 1.1; // sprinkle flight time

/** Lines of the trellis; the second volley of a pair falls into the first one's gaps. */
const vines = (foe: Foe): { at: Vec; shape: Telegraph['shape']; facing: number; size: number; width: number }[] => {
  const off = foe.phase >= 3 && foe.mem.combo === 1 ? VINE.spread / 2 : 0;
  return [-1, 0, 1].map((i) => ({ at: foe.at, shape: 'line', facing: foe.facing + i * VINE.spread + off, size: VINE.size, width: VINE.width }));
};

const POSY = { slots: 8, ring: 3, radius: 1, heart: 1.8, beat: 1 };
const posyAt = (foe: Foe, i: number): Vec => along({ x: foe.mem.px!, z: foe.mem.pz! }, (i / POSY.slots) * Math.PI * 2, POSY.ring);
/** Half the ground to one side of her; `second` is the other half. */
const prune = (foe: Foe, second: boolean) => ({ at: foe.at, shape: 'cone' as const, facing: foe.facing + (foe.mem.side ?? 1) * (second ? -1 : 1) * (Math.PI / 2), size: 8, width: Math.PI });
const PRUNE = 1.1;

const briarAt = (foe: Foe, i: number): Vec => along({ x: foe.mem.ox!, z: foe.mem.oz! }, foe.facing, BRIAR.start + i * BRIAR.step);

function ring(foe: Foe, arena: Arena): void {
  const slots = 24;
  const gap = Math.floor(arena.random() * slots);
  for (let i = 0; i < slots; i++) {
    if ((i - gap + slots) % (slots / 3) < 3) continue; // three ways out
    arena.shoot(foe, { kind: 'seed', facing: (i / slots) * Math.PI * 2, speed: 4.5, damage: DMG * 0.5, radius: 0.25, range: 13 });
  }
}

const lady = makeBoss({
  def: rosewater,
  rotation: [
    ['spout', 'sprinkle', 'posy', 'briar', 'spout'],
    ['slide', 'spout', 'posy', 'briar', 'withdraw', 'sprinkle'],
    ['trellis', 'spout', 'prune', 'slide', 'sprinkle', 'withdraw', 'posy', 'briar', 'prune'],
  ],
  moves: {
    // Punishes staying close: get behind her or out of reach.
    spout: {
      windup: 1.05, active: 0.4, recover: 1.5, reach: 4.8, commit: 0.65,
      lock: (foe, arena, left) => arena.warn(foe, { ...SPOUT, at: foe.at, facing: foe.facing, time: left }),
      hit: (foe, arena) => {
        arena.strike(foe, { ...SPOUT, at: foe.at, facing: foe.facing }, DMG, 10);
        for (const a of [-0.8, 0, 0.8]) arena.emit({ type: 'blast', at: along(foe.at, foe.facing + a, 3.4), radius: 1.1, tone: 'water' });
      },
    },
    // Punishes standing still at range.
    sprinkle: {
      windup: 0.9, active: DRIP + 0.1, recover: 1.3,
      hit: (foe, arena) => {
        const hero = arena.hero.at;
        const count = foe.phase >= 3 ? 5 : 4;
        const spin = arena.random() * Math.PI * 2;
        for (let i = 0; i < count; i++) {
          const to = i ? along(hero, spin + (i / (count - 1)) * Math.PI * 2, 2.8 + arena.random() * 0.6) : { ...hero };
          arena.lob(foe, { kind: 'bubble', to, time: DRIP, blast: 1.3, damage: DMG * 0.6, leaves: { kind: 'puddle', radius: 1.2, seconds: 3 } });
        }
      },
    },
    // Thorns march out towards the hero: step off the line.
    briar: {
      windup: 1.1, active: BRIAR.delay * BRIAR.count + 0.1, recover: 1.4, commit: 0.7,
      lock: (foe, arena, left) => {
        foe.mem.ox = foe.at.x;
        foe.mem.oz = foe.at.z;
        for (let i = 0; i < BRIAR.count; i++) arena.warn(foe, { at: briarAt(foe, i), shape: 'circle', facing: 0, size: BRIAR.radius, width: 0, time: left + i * BRIAR.delay });
      },
      hit: () => {},
      during: (foe, arena) => {
        const due = Math.min(BRIAR.count, Math.floor(foe.time / BRIAR.delay) + 1);
        for (let i = foe.mem.n ?? 0; i < due; i++) {
          const at = briarAt(foe, i);
          arena.strike(foe, { at, shape: 'circle', facing: 0, size: BRIAR.radius, width: 0 }, DMG * 0.8, 6);
          arena.emit({ type: 'blast', at, radius: BRIAR.radius, tone: 'leaf' });
          arena.zone('thorn', at, BRIAR.radius, 2.2);
        }
        foe.mem.n = due;
      },
    },
    // A heavy glide down a warned lane: sidestep, then keep off the wet.
    slide: {
      windup: 1.3, active: 2, recover: 1.7, commit: 0.85,
      lock: (foe, arena, left) => {
        let len = 0;
        while (len < 9 && arena.clearLine(foe.at, along(foe.at, foe.facing, len + foe.radius + 0.5))) len += 0.5;
        foe.mem.len = len;
        arena.warn(foe, { at: foe.at, shape: 'line', facing: foe.facing, size: len + foe.radius, width: foe.radius * 2, time: left });
      },
      hit: (foe) => { foe.mem.went = 0; foe.mem.wet = 0; },
      during: (foe, arena, dt) => {
        const len = foe.mem.len ?? 0;
        if ((foe.mem.went ?? 0) >= len) return true;
        go(foe, foe.facing, SLIDE);
        foe.mem.went = (foe.mem.went ?? 0) + SLIDE * dt;
        if (!foe.mem.done && arena.strike(foe, { at: foe.at, shape: 'circle', facing: foe.facing, size: foe.radius, width: 0 }, DMG, 12)) foe.mem.done = 1;
        if (foe.mem.went! >= (foe.mem.wet ?? 0)) {
          foe.mem.wet = (foe.mem.wet ?? 0) + 2.4;
          arena.zone('puddle', along(foe.at, foe.facing, -0.8), 1.3, 3.5);
        }
        return false;
      },
    },
    // She draws into the can, then it bursts: get out.
    withdraw: {
      windup: 1.25, active: 0.5, recover: 1.8, reach: 8,
      start: (foe, arena) => arena.warn(foe, { at: foe.at, shape: 'circle', facing: 0, size: BURST, width: 0, time: foe.span }),
      hit: (foe, arena) => {
        arena.strike(foe, { at: foe.at, shape: 'circle', facing: 0, size: BURST, width: 0 }, DMG * 1.1, 13);
        arena.emit({ type: 'blast', at: { ...foe.at }, radius: BURST, tone: 'water' });
        ring(foe, arena);
      },
    },
    // Three vines at once: stand in a gap. In full bloom a second set fills those gaps.
    trellis: {
      windup: 1.15, active: 0.35, recover: 1.6, commit: 0.7,
      combo: { count: (phase) => (phase >= 3 ? 2 : 1), gap: 0.95 },
      lock: (foe, arena, left) => { for (const v of vines(foe)) arena.warn(foe, { ...v, time: left }); },
      hit: (foe, arena) => {
        for (const v of vines(foe)) {
          arena.strike(foe, v, DMG, 8);
          for (let d = 2.5; d <= VINE.size; d += 2.5) arena.emit({ type: 'blast', at: along(foe.at, v.facing, d), radius: 0.6, tone: 'leaf' });
        }
      },
    },
    // A ring of shoots closes round you with one way out, then the middle blooms.
    posy: {
      windup: 1.2, active: POSY.beat + 0.1, recover: 1.5,
      start: (foe, arena) => {
        const hero = arena.hero.at;
        foe.mem.px = hero.x;
        foe.mem.pz = hero.z;
        // The way out faces open floor if there is any.
        let gap = Math.floor(arena.random() * POSY.slots);
        for (let i = 0; i < POSY.slots && !arena.clearLine(hero, along(hero, (gap / POSY.slots) * Math.PI * 2, 4.5)); i++) gap = (gap + 1) % POSY.slots;
        foe.mem.gap = gap;
        for (let i = 0; i < POSY.slots; i++) if (i !== gap) arena.warn(foe, { at: posyAt(foe, i), shape: 'circle', facing: 0, size: POSY.radius, width: 0, time: foe.span });
        arena.warn(foe, { at: hero, shape: 'circle', facing: 0, size: POSY.heart, width: 0, time: foe.span + POSY.beat });
      },
      hit: (foe, arena) => {
        let pricked = false;
        for (let i = 0; i < POSY.slots; i++) {
          if (i === foe.mem.gap) continue;
          const at = posyAt(foe, i);
          if (!pricked) pricked = arena.strike(foe, { at, shape: 'circle', facing: 0, size: POSY.radius, width: 0 }, DMG * 0.7, 3);
          arena.zone('thorn', at, POSY.radius, 1.6);
          arena.emit({ type: 'blast', at, radius: POSY.radius, tone: 'leaf' });
        }
      },
      during: (foe, arena) => {
        if (foe.mem.done || foe.time < POSY.beat) return;
        foe.mem.done = 1;
        const at = { x: foe.mem.px!, z: foe.mem.pz! };
        arena.strike(foe, { at, shape: 'circle', facing: 0, size: POSY.heart, width: 0 }, DMG, 9);
        arena.emit({ type: 'blast', at, radius: POSY.heart, tone: 'leaf' });
      },
    },
    // Shears one side, then the other: stand on the late side and cross once it has snipped.
    prune: {
      windup: 1.3, active: PRUNE + 0.1, recover: 1.8, reach: 8, commit: 0.85,
      lock: (foe, arena, left) => {
        foe.mem.side = arena.random() < 0.5 ? 1 : -1;
        arena.warn(foe, { ...prune(foe, false), time: left });
        arena.warn(foe, { ...prune(foe, true), time: left + PRUNE });
      },
      hit: (foe, arena) => {
        arena.strike(foe, prune(foe, false), DMG * 0.9, 9);
        for (const d of [2.5, 4.5, 6.5]) arena.emit({ type: 'blast', at: along(foe.at, prune(foe, false).facing, d), radius: 1.2, tone: 'leaf' });
      },
      during: (foe, arena) => {
        if (foe.mem.done || foe.time < PRUNE) return;
        foe.mem.done = 1;
        arena.strike(foe, prune(foe, true), DMG * 0.9, 9);
        for (const d of [2.5, 4.5, 6.5]) arena.emit({ type: 'blast', at: along(foe.at, prune(foe, true).facing, d), radius: 1.2, tone: 'leaf' });
      },
    },
  },
});

export const garden = {
  trowelback: { def: trowelback, think: vary(dig, [furrow]) },
  pipspitter: { def: pipspitter, think: vary(spit, [hedgerow, dewsquirt]) },
  rosewater: { def: rosewater, think: lady },
} satisfies Record<string, Species>;

/** What the common bugs have picked up here. */
export const gardenHabits: Habits = {
  ashlouse: [burrhop],
  dustmoth: [dewbead],
  matchmite: [seedpop],
  tallowgrub: [hedge],
  staghorn: [rootpen, latecrop],
};
