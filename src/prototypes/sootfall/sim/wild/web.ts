/** Under the Stairs: a spider on a light-pull, a silverfish with a needle, and the Meterman. */
import type { Arena, Foe, FoeDef, Vec } from '../../types';
import { makeBoss } from '../bosskit';
import {
  aim, along, angleTo, approach, away, deg, dist, go, halt, inSight, loiter, may, rest, set, stalled, toHero, turn,
  type Brain, type Species,
} from '../brain';

const dangler: FoeDef = { id: 'dangler', name: 'Dangler', hp: 50, damage: 22, speed: 2.5, radius: 0.5, height: 0.9, xp: 11, heavy: 0.3, cost: 4, material: 'wood', voice: 'thud', drop: 0.16 };
const needler: FoeDef = { id: 'needler', name: 'Needler', hp: 45, damage: 17, speed: 3.2, radius: 0.4, height: 0.55, xp: 9, heavy: 0.15, cost: 3, material: 'tin', voice: 'snip', drop: 0.13 };
const meterman: FoeDef = { id: 'meterman', name: 'The Meterman', hp: 2200, damage: 20, speed: 1.7, radius: 1.5, height: 3.4, xp: 180, heavy: 1, cost: 30, material: 'glass', voice: 'zap', boss: { wakes: 'The Meterman wakes', turns: 'The Meterman runs fast' } };

const said = (foe: Foe, arena: Arena, move: string): void => arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move });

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

type Move = 'stamp' | 'surge' | 'sweep' | 'sparks' | 'coins' | 'blackout' | 'tangle';

const boss = makeBoss<Move>({
  def: meterman,
  hold: 3.8,
  rotation: [
    ['stamp', 'sweep', 'surge', 'stamp', 'sweep'],
    ['sweep', 'sparks', 'stamp', 'coins', 'surge', 'sweep', 'stamp'],
    ['blackout', 'surge', 'tangle', 'sparks', 'coins', 'stamp', 'sweep'],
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
  },
});

const metermanThink: Brain = (foe, arena, dt) => {
  // A stun can cut a blackout short; never stay in the dark.
  if (foe.state === 'chase' && foe.mem.away) away(foe, false);
  boss(foe, arena, dt);
};

export const web = {
  dangler: { def: dangler, think: danglerThink },
  needler: { def: needler, think: needlerThink },
  meterman: { def: meterman, think: metermanThink },
} satisfies Record<string, Species>;
