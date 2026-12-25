/**
 * The last boss. It sits in the middle of its arena (x = z = 0) and everything comes from there.
 * `move` while in 'windup' and 'attack' ('chase' is the rest between moves). Phases change at 2/3 and 1/3 hull:
 * 3 s of 'recover', move 9, in which it can't be hurt and everything it has out is cleared (see combat.ts).
 * Each change also mends 35% of the boat's hull.
 *
 * | move            | windup                 | attack                                                    | phase |
 * | --------------- | ---------------------- | --------------------------------------------------------- | ----- |
 * | 0 Stamp         | hand up, 'warn' r 9 on | lands 0.15 s into the attack; from phase 1 a 'wave' runs  | 0+    |
 * |                 | aimX, aimZ             | out from it. 1, 2, 3 in a row; in phase 2 post too.   |       |
 * | 1 Post          | letters fan (1 s)      | 3, 4, 5 curtains of 'letter' shots, the gap walking. Sent | 0+    |
 * |                 |                        | from the rim instead if the boat is behind a pillar       |       |
 * | 2 Postmark      | both hands up (1.4 s)  | 2 or 3 'wave's out from the body, gaps shifting           | 0+    |
 * | 3 Inspection    | 'line' from the eyes   | 'laser' sweeps at a pace the boat can outrun; two         | 0+    |
 * |                 | (1.4 s)                | opposite beams from phase 1. Pillars block it             |       |
 * | 4 Recall        | arms open (1.5 s)      | 'inhale' 5 s, then a gulp: hide behind a pillar, while    | 1+    |
 * |                 |                        | letters come in from outside                              |       |
 * | 5 Final notice  | arms crossed (1.5 s)   | 'warn' checkerboard over the arena, four beats swapping,  | 2     |
 * |                 |                        | one at a time and with nothing else out                   |       |
 *
 * Phase 2 also closes the arena ('edge' from 58 m to 42 m).
 */
import { blocked, emit, range, type Sim } from './state';
import { addZone, distTo, fire, offLine, reach, spit, strikeBoat, turnTo, warn, type Area, type Mob } from './combat';
import { enter, windup } from './enemies';

/** Rest between moves, by phase. */
const REST = [1.9, 1.5, 1.1] as const;
/** Share of your hull that comes back as it breaks into its next phase: the light that gets out mends. */
const MEND = 0.35;
/** Seconds of warning a stamp gives, by phase. */
const STAMP = [1.75, 1.65, 1.55] as const;
const STAMP_R = 9;
/** Speed of its waves, m/s, and how far the body's reach before they're spent. */
const WAVE = 12, WAVE_LIFE = 5, RIPPLE = 9;
const LETTER = 11;
/** Radians a second the beams turn: at 30 m that's 7-9 m/s, so the boat can stay ahead. */
const SWEEP = [0.24, 0.27, 0.3] as const, SWEEP_TIME = 4, BEAM = 60;
const RECALL = 5, PULL = 2.2;
/** Each beat lands before the next is marked: only ever one set on the water. */
const NOTICE = 1.7, BEAT = 1.75, BEATS = 4, CELL = 14, NOTICE_R = 9;
const EDGE_FROM = 58, EDGE_TO = 42;

const TAU = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const mine = (sim: Sim, m: Mob): Area[] => (sim.zones as Area[]).filter((z) => z.owner === m.id && !z.done);
/** Behind a pillar, as the sender sees it. */
const hidden = (sim: Sim, m: Mob): boolean => blocked(sim.world, m.x, m.z, sim.boat.x, sim.boat.z);
/** The same against the gulp, with a boat's width to spare: a pillar's shadow is narrow. */
function covered(sim: Sim, m: Mob): boolean {
  const dx = sim.boat.x - m.x, dz = sim.boat.z - m.z, len2 = dx * dx + dz * dz || 1;
  return sim.world.rocks.some((c) => {
    const t = Math.max(0, Math.min(1, ((c.x - m.x) * dx + (c.z - m.z) * dz) / len2));
    return Math.hypot(m.x + dx * t - c.x, m.z + dz * t - c.z) < c.r + 1.5;
  });
}
/**
 * How far to one side of the boat the first gap opens (radians, `half` being the gap's own half width). Close
 * in there's no time to move, so it opens almost on you; far out you have to go and find it.
 */
const beside = (dist: number, half: number): number => half + Math.max(-1.4, Math.min(4, (dist - 18) * 0.25)) / dist;
const bearing = (sim: Sim, m: Mob): number => Math.atan2(sim.boat.x - m.x, sim.boat.z - m.z);

export function stepSender(sim: Sim, m: Mob, dt: number): void {
  m.phase ??= 0;
  m.vx = m.vz = 0;
  // `trick` is how long it has been up: a long fight tears it (combat.ts).
  m.trick += dt;
  for (const z of mine(sim, m)) {
    // A stamp's ripple starts small (life under WAVE_LIFE) and runs slower than the body's.
    if (z.kind === 'wave') z.r = z.dur < WAVE_LIFE ? 2 + RIPPLE * z.t : 4 + WAVE * z.t;
    else if (z.kind === 'edge') z.r = Math.max(EDGE_TO, EDGE_FROM - 2.5 * z.t);
  }
  // Damage stops at each threshold (combat.ts), so a phase can't be skipped.
  if (m.phase < 2 && m.hp <= (m.maxHp * (2 - m.phase)) / 3) return breakOpen(sim, m);
  if (!(m.state === 'attack' && m.move === 3) && !(m.state === 'windup' && m.move === 3)) m.heading = turnTo(m.heading, bearing(sim, m), 0.9 * dt);

  if (m.state === 'recover') {
    if (m.t >= m.dur) rest(sim, m, 0.6);
    return;
  }
  if (m.state === 'chase') {
    if (m.cool <= 0) begin(sim, m, choose(sim, m));
    return;
  }
  if (m.state === 'windup') {
    if (m.move === 3) beams(sim, m, 'line', m.a);
    if (m.t >= m.dur) strikeOut(sim, m);
    return;
  }
  ATTACKS[m.move]?.(sim, m, dt);
}

function breakOpen(sim: Sim, m: Mob): void {
  const phase = m.phase! + 1;
  m.phase = phase;
  for (const z of mine(sim, m)) if (z.kind !== 'edge') z.done = true;
  m.zone = null;
  sim.shots = sim.shots.filter((s) => s.friendly);
  sim.boat.hull = Math.min(sim.boat.maxHull, sim.boat.hull + sim.boat.maxHull * MEND);
  m.move = 9;
  enter(m, 'recover', 3);
  emit(sim, { type: 'boss-phase', kind: m.kind, phase, x: m.x, z: m.z });
  if (phase === 2) addZone(sim, 'edge', m.x, m.z, EDGE_FROM, 1e9, { owner: m.id, damage: m.damage * 0.2, source: m.kind });
}

function rest(sim: Sim, m: Mob, scale = 1): void {
  for (const z of mine(sim, m)) if (z.kind === 'line' || z.kind === 'laser' || z.kind === 'inhale') z.done = true;
  // The number of the last move stays, so it isn't picked again; a phase change's 9 excludes nothing.
  enter(m, 'chase');
  m.cool = REST[m.phase!]! * scale * range(sim, 0.85, 1.15);
}

/** Any move of this phase but the last. Hide, or run for the far wall, and it sends what rock can't stop. */
function choose(sim: Sim, m: Mob): number {
  const phase = m.phase!, last = m.move;
  // Each phase opens with its new trick.
  if (last === 9) return phase === 2 ? 5 : 4;
  if (last < 0) return 0;
  const away = hidden(sim, m) || distTo(m, sim.boat.x, sim.boat.z) > 38;
  const all = away ? (phase === 2 ? [0, 1, 2, 5] : [0, 1, 2]) : [[0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]][phase]!;
  // The notice is only served on clear water: nothing else still out when the floor is marked.
  const busy = sim.shots.some((s) => !s.friendly) || mine(sim, m).some((z) => z.kind === 'wave');
  const list = all.filter((v) => v !== last && !(v === 5 && busy));
  return list[Math.floor(sim.rng() * list.length)]!;
}

/** Start a move (exported so tests can ask for one). */
export function begin(sim: Sim, m: Mob, move: number): void {
  m.n = 0;
  if (move === 0) return stamp(sim, m, m.phase! + 1);
  windup(sim, m, [0, 1, 1.4, 1.4, 1.5, 1.5][move]!, move);
  m.aimX = sim.boat.x; m.aimZ = sim.boat.z;
  if (move === 3) {
    m.side = sim.rng() < 0.5 ? -1 : 1;
    m.a = bearing(sim, m) - m.side * 0.55;
    beams(sim, m, 'line', m.a);
  }
}

/** One slam of a chain of `left`: the mark is where the boat is heading as the hand goes up. */
function stamp(sim: Sim, m: Mob, left: number): void {
  const { boat } = sim, warning = STAMP[m.phase!]!;
  windup(sim, m, warning - 0.15, 0);
  m.n = left - 1;
  m.b = 0;
  m.aimX = boat.x + boat.vx * 0.5; m.aimZ = boat.z + boat.vz * 0.5;
  warn(sim, m, m.aimX, m.aimZ, STAMP_R, warning, 1.2);
  // In the last phase the other hand doesn't wait: post goes out with the first slam of the three.
  if (m.phase === 2 && left === 3) for (let i = -3; i <= 3; i++) spit(sim, m, 'letter', bearing(sim, m) + i * 0.3, LETTER * 0.8, 0.5, 0.35);
}

/** The windup is over. */
function strikeOut(sim: Sim, m: Mob): void {
  const phase = m.phase!;
  if (m.move === 0) enter(m, 'attack', 0.5);
  else if (m.move === 1) {
    enter(m, 'attack', (3 + phase) * 1.1);
    m.side = sim.rng() < 0.5 ? -1 : 1;
  } else if (m.move === 2) {
    enter(m, 'attack', (phase ? 3 : 2) * 1.15);
    m.side = sim.rng() < 0.5 ? -1 : 1;
  } else if (m.move === 3) {
    for (const z of mine(sim, m)) if (z.kind === 'line') z.done = true;
    enter(m, 'attack', SWEEP_TIME);
    m.b = 0;
  } else if (m.move === 4) {
    enter(m, 'attack', RECALL);
    addZone(sim, 'inhale', m.x, m.z, sim.world.radius, RECALL, { owner: m.id });
  } else {
    enter(m, 'attack', (BEATS - 1) * BEAT + NOTICE);
    // A grid turned at random, the boat standing on a mark of the first beat.
    m.a = sim.rng() * TAU;
    const ux = Math.sin(m.a), uz = Math.cos(m.a);
    m.b = Math.abs(Math.round((sim.boat.x * ux + sim.boat.z * uz) / CELL) + Math.round((sim.boat.z * ux - sim.boat.x * uz) / CELL)) % 2;
  }
}

/** Lines in the windup, lasers after: one beam, or two back to back from phase 1. */
function beams(sim: Sim, m: Mob, kind: 'line' | 'laser', heading: number): Area[] {
  const out = mine(sim, m).filter((z) => z.kind === kind);
  for (let k = 0; k < (m.phase ? 2 : 1); k++) {
    const h = heading + k * Math.PI, ux = Math.sin(h), uz = Math.cos(h), len = reach(sim.world, m.x, m.z, ux, uz, BEAM);
    const z = (out[k] ??= addZone(sim, kind, m.x, m.z, 1.2, 9, { owner: m.id }));
    z.x2 = m.x + ux * len; z.z2 = m.z + uz * len;
    if (!k) { m.aimX = z.x2; m.aimZ = z.z2; m.heading = wrap(heading); }
  }
  return out;
}

/** Three letters side by side, from the arena's rim at the boat. */
function returned(sim: Sim, m: Mob): void {
  const { boat } = sim, far = Math.hypot(boat.x, boat.z) || 1;
  // Always from the arena's own wall, outside the storm: far enough that the three of them have gaps.
  const rim = sim.world.radius, side = range(sim, -0.45, 0.45);
  const out = Math.atan2(boat.x, boat.z) + side + (far < 5 ? sim.rng() * TAU : 0);
  const x = Math.sin(out) * rim, z = Math.cos(out) * rim, h = Math.atan2(boat.x - x, boat.z - z);
  for (const k of [-1, 0, 1]) {
    const a = h + k * 0.2;
    fire(sim, 'letter', false, x, 1, z, Math.sin(a) * LETTER, 0, Math.cos(a) * LETTER, 0.5, m.damage * 0.35, { life: rim / LETTER, source: m.kind });
  }
}

type Attack = (sim: Sim, m: Mob, dt: number) => void;
const ATTACKS: Attack[] = [
  function stamped(sim, m) {
    // The slam itself is the 'warn' landing; then its ripple.
    if (m.phase! > 0 && !m.b && m.t >= 0.4) {
      m.b = 1;
      // One of its gaps opens near wherever you got to.
      const to = Math.atan2(sim.boat.x - m.aimX, sim.boat.z - m.aimZ) + (sim.rng() < 0.5 ? -1 : 1) * range(sim, 0.3, 0.75);
      addZone(sim, 'wave', m.aimX, m.aimZ, 2, 2.6, { owner: m.id, damage: m.damage * 0.55, source: m.kind, x2: to, z2: 0.5, gaps: 3 });
    }
    if (m.t < m.dur) return;
    if (m.n > 0) stamp(sim, m, m.n);
    else rest(sim, m);
  },
  function post(sim, m) {
    const dist = distTo(m, sim.boat.x, sim.boat.z), half = Math.max(m.phase === 2 ? 0.17 : 0.2, 3.2 / dist);
    if (!m.n) m.a = bearing(sim, m) + (sim.rng() < 0.5 ? -1 : 1) * beside(dist, half);
    if (m.t >= m.n * 1.1 && m.n < 3 + m.phase!) {
      if (hidden(sim, m)) returned(sim, m);
      else {
        // An arc either side of the walking gap, as wide as the gap is far.
        const gap = m.a + m.side * Math.min(0.22, 5 / dist) * m.n;
        for (let i = -14; i <= 14; i++) {
          const h = gap + i * 0.092;
          if (Math.abs(i * 0.092) < half) continue;
          fire(sim, 'letter', false, m.x + Math.sin(h) * m.r, 1, m.z + Math.cos(h) * m.r, Math.sin(h) * LETTER, 0, Math.cos(h) * LETTER, 0.5, m.damage * 0.35, { life: (sim.world.radius - m.r) / LETTER, source: m.kind });
        }
        emit(sim, { type: 'shot', kind: 'letter', x: m.x, y: 1, z: m.z, heading: gap });
      }
      m.n++;
    }
    if (m.t >= m.dur) rest(sim, m);
  },
  function postmark(sim, m) {
    const dist = distTo(m, sim.boat.x, sim.boat.z);
    if (!m.n) m.a = bearing(sim, m) + (sim.rng() < 0.5 ? -1 : 1) * beside(dist, 0.27);
    if (m.t >= m.n * 1.15 && m.n < (m.phase ? 3 : 2)) {
      addZone(sim, 'wave', m.x, m.z, 4, WAVE_LIFE, { owner: m.id, damage: m.damage * 0.6, source: m.kind, x2: m.a + m.side * Math.min(0.24, 5 / dist) * m.n, z2: 0.27, gaps: 5 });
      emit(sim, { type: 'strike', kind: m.kind, x: m.x, z: m.z, r: m.r, big: true });
      m.n++;
    }
    if (m.t >= m.dur) rest(sim, m);
  },
  function inspection(sim, m) {
    const { boat } = sim, lasers = beams(sim, m, 'laser', m.a + m.side * SWEEP[m.phase!]! * m.t);
    lasers.forEach((z, k) => {
      if (m.b & (1 << k) || offLine(z, boat.x, boat.z) >= z.r) return;
      m.b |= 1 << k;
      strikeBoat(sim, m, 1, Math.cos(m.heading) * m.side, -Math.sin(m.heading) * m.side);
    });
    if (m.t >= m.dur) rest(sim, m);
  },
  function recall(sim, m, dt) {
    const { boat } = sim, dist = distTo(m, boat.x, boat.z) || 1, seen = !covered(sim, m);
    if (seen) {
      const pull = (PULL * dt) / dist;
      boat.x += (m.x - boat.x) * pull; boat.z += (m.z - boat.z) * pull;
    }
    if (m.t >= 0.8 + m.n * 1.5 && m.t < m.dur - 1.2) { returned(sim, m); m.n++; }
    if (m.t < m.dur) return;
    emit(sim, { type: 'strike', kind: m.kind, x: m.x, z: m.z, r: sim.world.radius, big: true });
    if (seen) strikeBoat(sim, m, 1.4, m.x - boat.x, m.z - boat.z);
    rest(sim, m, 1.3);
  },
  function notice(sim, m) {
    const beat = Math.floor(m.t / BEAT);
    if (m.n <= beat && m.n < BEATS) {
      const ux = Math.sin(m.a), uz = Math.cos(m.a), most = Math.ceil((EDGE_TO + 4) / CELL);
      for (let i = -most; i <= most; i++) for (let j = -most; j <= most; j++) {
        const x = (i * ux - j * uz) * CELL, z = (i * uz + j * ux) * CELL;
        if (Math.abs(i + j + m.b + m.n) % 2 || Math.hypot(x, z) > EDGE_TO + 4) continue;
        warn(sim, m, x, z, NOTICE_R, NOTICE, 0.9);
      }
      m.n++;
    }
    if (m.t >= m.dur) rest(sim, m);
  },
];
