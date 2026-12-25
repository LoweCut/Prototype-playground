/** The Gutterworks: a pond skater on paperclips, a shrimp with a paper umbrella, and Madam Hairclog. */
import type { Arena, Foe, FoeDef, Vec } from '../../types';
import { makeBoss } from '../bosskit';
import {
  aim, along, angleTo, away, circle, deg, dist, halt, inSight, loiter, may, open, go, rest, set, turn,
  type Brain, type Species,
} from '../brain';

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

const moves = makeBoss({
  def: clogDef,
  rotation: [
    ['whip', 'drop', 'drag', 'whip', 'drop'],
    ['sink', 'whip', 'spiral', 'drag', 'drop', 'spin'],
    ['lash', 'sink', 'spin', 'drop', 'lash', 'spiral', 'drag'],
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
  skimmer: { def: skimmerDef, think: skimmer },
  brolly: { def: brollyDef, think: brolly },
  hairclog: { def: clogDef, think: hairclog },
} satisfies Record<string, Species>;
