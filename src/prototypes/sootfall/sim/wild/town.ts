/** Tinderside's own bugs: a lance-carrying earwig and a rolling lump of clinker. */
import type { FoeDef } from '../../types';
import {
  aim, along, angleTo, approach, circle, dist, go, halt, inSight, loiter, may, open, rest, set, stalled, turn,
  type Brain, type Species,
} from '../brain';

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

export const town = {
  snuffer: { def: snuffer, think: duel },
  clinker: { def: clinker, think: roll },
} satisfies Record<string, Species>;
