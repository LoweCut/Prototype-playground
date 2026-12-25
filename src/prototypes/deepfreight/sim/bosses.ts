/**
 * The four bosses. `move` while in 'windup', 'attack' and 'recover':
 *
 * | Boss       | 0                                    | 1                                 | 2                                   |
 * | ---------- | ------------------------------------ | --------------------------------- | ----------------------------------- |
 * | bellmother | Orbs: crown flares (1.2 s), then     | Call: tolls (1.5 s), two or three | Inhale: bell swells and pulls for   |
 * |            | three rings of slow orbs with gaps   | bellmaws surface beside her       | 3.5 s ('inhale' zone), then gulps   |
 * | breakwater | Laser: eye glows down a 'line'       | Rocks: arm back (1 s), then 4-6   | Slam: both arms up (1.4 s) over a   |
 * |            | (1.4 s), then a 'laser' sweeps 2.8 s | land on 'warn' zones              | wide 'warn' round itself            |
 * | kilnworm   | Breach: under, water boils on a      | Spit: head reared (1 s), then     | Run: head low along a 'line'        |
 * |            | 'warn' (1.5 s), arcs out and back in | fire lobbed onto 'warn' zones     | (1.3 s), then charges down it       |
 * | consignee  | Coil: circles the arena on the       | Barrage: head up (1 s), crates    | Run: like the worm's, longer        |
 * |            | surface (1.2 s, then 6 s), tightening| land in a row across your course  |                                     |
 *
 * The consignee has a move 3 below half hull: it uses your best item against you (1.2 s windup, with a
 * 'proc' event naming the item at its head). aimX, aimZ is where a move goes. Between moves a boss is in
 * 'chase'. Serpents carry `body` joints, head first: 12 at 3 m (kilnworm), 10 at 5 m (consignee); body[0]
 * is x, y, z. y is the waterline of the model above the sea, 0 at rest and negative when sunk.
 */
import type { ItemId } from '../types';
import { ENEMY_NAME } from '../data/world';
import { ITEM_LIST } from '../data/items';
import { blocked, count, emit, range, type Sim } from './state';
import { addZone, BOAT_R, combat, distTo, dropZone, isOpen, lob, offLine, reach, spit, strikeBoat, turnTo, warn, type Area, type Mob } from './combat';
import { aim, aimHeading, enter, lane, spawn, swim, windup } from './enemies';

/** Call as the Lift starts charging. */
export function startBoss(sim: Sim): void {
  const ring = sim.pois.find((p) => p.kind === 'ring') ?? sim.boat, st = combat(sim), kind = sim.stage.boss;
  st.arena = { x: ring.x, z: ring.z };
  sim.bossDead = false;
  let x = ring.x, z = ring.z;
  for (let i = 0; i < 40; i++) {
    const a = sim.rng() * 6.283, far = 18 + i * 0.3;
    x = ring.x + Math.sin(a) * far; z = ring.z + Math.cos(a) * far;
    if (isOpen(sim.world, x, z, i < 25 ? 6 : 3)) break;
  }
  const m = (st.boss = spawn(sim, kind, x, z, { boss: true }));
  m.y = -9;
  m.dur = 2;
  m.cool = 1.5;
  m.move = -1;
  const joints = kind === 'kilnworm' ? 12 : kind === 'consignee' ? 10 : 0;
  if (joints) m.body = Array.from({ length: joints }, (_, i) => ({ x: x - Math.sin(m.heading) * i * GAP[kind]!, y: -9, z: z - Math.cos(m.heading) * i * GAP[kind]!, r: m.r }));
  emit(sim, { type: 'boss', kind, name: ENEMY_NAME[kind] });
}
const GAP: Partial<Record<Mob['kind'], number>> = { kilnworm: 3, consignee: 5 };

export function stepBoss(sim: Sim, m: Mob, dt: number): void {
  if (m.kind === 'bellmother') bellmother(sim, m, dt);
  else if (m.kind === 'breakwater') breakwater(sim, m, dt);
  else serpent(sim, m, dt);
  m.x += m.vx * dt * (m.slow > 0 ? 0.8 : 1); m.z += m.vz * dt * (m.slow > 0 ? 0.8 : 1);
  if (m.body) follow(m);
  else {
    m.y += (m.float - m.y) * Math.min(1, 3 * dt);
    // Too big to sail through.
    const { boat } = sim, far = distTo(m, boat.x, boat.z), min = m.r * 0.8 + BOAT_R;
    if (far < min) { boat.x = m.x + ((boat.x - m.x) / (far || 1)) * min; boat.z = m.z + ((boat.z - m.z) / (far || 1)) * min; }
  }
}

const angry = (m: Mob): boolean => m.hp < m.maxHp / 2;
const still = (m: Mob, dt: number) => { const k = Math.exp(-4 * dt); m.vx *= k; m.vz *= k; };
/** Finish a move and wait. Quicker below half hull. */
function done(sim: Sim, m: Mob, cool: number): void {
  dropZone(m);
  enter(m, 'chase');
  m.cool = cool * (angry(m) ? 0.7 : 1) * range(sim, 0.85, 1.15);
}
/** Any of `moves` but the last one used. */
function next(sim: Sim, m: Mob, moves: number[]): number {
  const fresh = moves.filter((v) => v !== m.move);
  return fresh[Math.floor(sim.rng() * fresh.length)] ?? 0;
}

// ---------- Bellmother ----------

const INHALE_R = 26;
function bellmother(sim: Sim, m: Mob, dt: number): void {
  const { boat } = sim, st = combat(sim), dist = distTo(m, boat.x, boat.z);
  m.heading = turnTo(m.heading, Math.atan2(boat.x - m.x, boat.z - m.z), dt);
  if (m.state === 'chase') {
    // Drifts round the Lift, never far from it.
    const a = Math.atan2(m.x - st.arena.x, m.z - st.arena.z) + m.side * 0.4;
    swim(sim, m, st.arena.x + Math.sin(a) * 15, st.arena.z + Math.cos(a) * 15, m.speed, dt, 1);
    if (m.cool > 0) return;
    const move = next(sim, m, sim.enemies.length < 7 ? [0, 1, 2] : [0, 2]);
    windup(sim, m, [1.2, 1.5, 3.5][move]!, move);
    m.n = 0;
    m.aimX = m.x; m.aimZ = m.z;
    if (move === 2) m.zone = addZone(sim, 'inhale', m.x, m.z, INHALE_R, 3.5, { owner: m.id });
    return;
  }
  still(m, dt);
  if (m.state === 'windup') {
    if (m.move === 2 && m.zone) {
      m.zone.x = m.x; m.zone.z = m.z;
      if (dist < INHALE_R && !blocked(sim.world, m.x, m.z, boat.x, boat.z)) {
        const pull = (3.2 * dt) / (dist || 1);
        boat.x += (m.x - boat.x) * pull; boat.z += (m.z - boat.z) * pull;
      }
    }
    if (m.t < m.dur) return;
    if (m.move === 1) {
      for (let i = 0; i < (angry(m) ? 3 : 2); i++) {
        const a = m.heading + (i - 0.5) * 1.3;
        spawn(sim, 'bellmaw', m.x + Math.sin(a) * 9, m.z + Math.cos(a) * 9);
      }
      done(sim, m, 2.6);
    } else if (m.move === 2) {
      emit(sim, { type: 'strike', kind: m.kind, x: m.x, z: m.z, r: INHALE_R, big: true });
      if (dist < INHALE_R && !blocked(sim.world, m.x, m.z, boat.x, boat.z)) strikeBoat(sim, m, 2, m.x - boat.x, m.z - boat.z);
      done(sim, m, 3);
    } else enter(m, 'attack', 2.1);
  } else if (m.state === 'attack') {
    if (m.t >= m.n * 0.9) {
      // Four arcs of orbs with open water between; each ring is turned half a gap from the last.
      const turn = m.heading + (m.n % 2 ? Math.PI / 4 : 0);
      for (let i = 0; i < 24; i++) if (i % 6 < 3) spit(sim, m, 'orb', turn + ((i - 1) / 24) * Math.PI * 2, 7.5, 0.5, 0.7);
      m.n++;
    }
    if (m.t >= m.dur) done(sim, m, 2.4);
  }
}

// ---------- The Breakwater ----------

const SWEEP = 1.75, SWEEP_TIME = 2.8, BEAM = 30;
function breakwater(sim: Sim, m: Mob, dt: number): void {
  const { boat, world } = sim, st = combat(sim), dist = distTo(m, boat.x, boat.z), toBoat = Math.atan2(boat.x - m.x, boat.z - m.z);
  if (m.state === 'chase') {
    m.heading = turnTo(m.heading, toBoat, dt);
    // Wades after you, but stays by the Lift.
    if (distTo(boat, st.arena.x, st.arena.z) < 30 && dist > 12) swim(sim, m, boat.x, boat.z, m.speed, dt, 1.5);
    else swim(sim, m, st.arena.x, st.arena.z, dist > 12 ? m.speed : 0, dt, 1.5);
    if (m.cool > 0) return;
    const move = dist < 13 && m.move !== 2 ? 2 : next(sim, m, [0, 1]);
    windup(sim, m, [1.4, 1, 1.4][move]!, move);
    m.n = 0;
    if (move === 0) { m.side = sim.rng() < 0.5 ? -1 : 1; m.a = toBoat - m.side * 0.7; }
    if (move === 2) m.zone = warn(sim, m, m.x, m.z, 12.5, 1.4, 1.3);
    return;
  }
  still(m, dt);
  const beam = (h: number, kind: 'line' | 'laser'): Area => {
    const ux = Math.sin(h), uz = Math.cos(h), len = reach(world, m.x, m.z, ux, uz, BEAM);
    const z = (m.zone ??= addZone(sim, kind, m.x, m.z, 1.2, kind === 'line' ? 1.4 : SWEEP_TIME, { owner: m.id }));
    z.x = m.x; z.z = m.z;
    m.aimX = z.x2 = m.x + ux * len; m.aimZ = z.z2 = m.z + uz * len;
    m.heading = h;
    return z;
  };
  if (m.state === 'windup') {
    if (m.move === 0) beam(m.a, 'line');
    else m.heading = turnTo(m.heading, toBoat, dt);
    if (m.t < m.dur) return;
    if (m.move === 2) { m.zone = null; done(sim, m, 2.4); return; }
    dropZone(m);
    enter(m, 'attack', m.move === 0 ? SWEEP_TIME : 1.4);
  } else if (m.state === 'attack') {
    if (m.move === 0) {
      const z = beam(m.a + m.side * SWEEP * (m.t / SWEEP_TIME), 'laser');
      if (!m.n && offLine(z, boat.x, boat.z) < z.r) { m.n = 1; strikeBoat(sim, m, 1.2, Math.cos(m.heading) * m.side, -Math.sin(m.heading) * m.side); }
    } else if (m.n < (angry(m) ? 6 : 4) && m.t >= m.n * 0.28) {
      // First where you're going, the rest near by.
      aim(sim, m, m.n ? range(sim, 0, 1.4) : 1);
      const off = m.n ? 4 : 0;
      lob(sim, m, 'rock', m.aimX + range(sim, -off, off), m.aimZ + range(sim, -off, off), 1.4, 3.4, 1);
      m.n++;
    }
    if (m.t >= m.dur) done(sim, m, 2.2);
  }
}

// ---------- The serpents ----------

const swimTo = (m: Mob, x: number, z: number, speed: number, turn: number, dt: number) => {
  m.heading = turnTo(m.heading, Math.atan2(x - m.x, z - m.z), turn * dt);
  m.vx = Math.sin(m.heading) * speed; m.vz = Math.cos(m.heading) * speed;
};
const dive = (m: Mob, y: number, dt: number, rate = 3) => { m.y += (y - m.y) * (1 - Math.exp(-rate * dt)); };

function serpent(sim: Sim, m: Mob, dt: number): void {
  const { boat } = sim, st = combat(sim), worm = m.kind === 'kilnworm';
  const bite = (scale: number, pad: number) => {
    if (m.y > -1 && distTo(m, boat.x, boat.z) < pad) strikeBoat(sim, m, scale, m.vx, m.vz);
  };
  if (m.state === 'chase') {
    // Loops round on the surface: the time to shoot it.
    const a = Math.atan2(m.x - boat.x, m.z - boat.z) + m.side * 0.8;
    dive(m, 0, dt);
    if (distTo(boat, st.arena.x, st.arena.z) > 45) swimTo(m, st.arena.x, st.arena.z, m.speed, 1.2, dt);
    else swimTo(m, boat.x + Math.sin(a) * 15, boat.z + Math.cos(a) * 15, m.speed, 1.5, dt);
    if (m.cool > 0) return;
    const move = !worm && angry(m) && m.move !== 3 ? 3 : next(sim, m, [0, 1, 2]);
    windup(sim, m, worm ? [1.5, 1, 1.3][move]! : [1.2, 1, 1.3, 1.2][move]!, move);
    m.n = 0;
    if (move === 3) m.b = borrowed(sim, m);
    return;
  }
  const over = m.t >= m.dur;
  if (m.move === 2) run(sim, m, over, bite, dt);
  else if (m.move === 0 && worm) breachMove(sim, m, over, dt);
  else if (m.move === 0) coil(sim, m, over, dt);
  else {
    // Spit, barrage, borrowed: head up and holding still-ish.
    // Never right on top of you.
    swimTo(m, boat.x, boat.z, distTo(m, boat.x, boat.z) < 14 ? -4 : 2, 2, dt);
    dive(m, 1.2, dt);
    // Barrages and arcs hold the mark they began with.
    if (m.state === 'windup' || worm || (m.move === 3 && m.b === 0)) aim(sim, m, 0.9);
    if (m.state === 'windup') { if (over) enter(m, 'attack', 1.6); return; }
    if (m.move === 3) borrow(sim, m);
    else if (worm) {
      if (m.n < (angry(m) ? 5 : 3) && m.t >= m.n * 0.3) {
        const off = m.n ? 5 : 0;
        lob(sim, m, 'tar', m.aimX + range(sim, -off, off), m.aimZ + range(sim, -off, off), 1.4, 3.2, 0.9, 'fire');
        m.n++;
      }
    } else if (m.n < (angry(m) ? 7 : 5) && m.t >= m.n * 0.2) {
      // A row across the course you were on when it began: turn, or stop short.
      if (!m.n) m.a = Math.atan2(boat.vx, boat.vz) + Math.PI / 2;
      const k = (m.n % 2 ? 1 : -1) * Math.ceil(m.n / 2) * 4.6;
      lob(sim, m, 'crate', m.aimX + Math.sin(m.a) * k, m.aimZ + Math.cos(m.a) * k, 1.4, 2.9, 1);
      m.n++;
    }
    if (over) done(sim, m, 2.6);
  }
}

const RUN_LEN = 38;
function run(sim: Sim, m: Mob, over: boolean, bite: (scale: number, pad: number) => void, dt: number): void {
  if (m.state === 'windup') {
    if (m.t < 0.6) aim(sim, m, 0.6);
    m.heading = turnTo(m.heading, aimHeading(m), 6 * dt);
    still(m, dt);
    dive(m, -0.4, dt);
    lane(sim, m, RUN_LEN, 2.6, false);
    if (!over) return;
    dropZone(m);
    m.heading = aimHeading(m);
    enter(m, 'attack', RUN_LEN / 22);
    return;
  }
  m.vx = Math.sin(m.heading) * 22; m.vz = Math.cos(m.heading) * 22;
  dive(m, 0, dt, 6);
  bite(1.2, 2.6);
  if (over) done(sim, m, 2.8);
}

const HOP = 1.5, HOP_LEN = 17;
function breachMove(sim: Sim, m: Mob, over: boolean, dt: number): void {
  const { boat } = sim;
  if (m.state === 'windup') {
    dive(m, -7, dt, 5);
    if (m.t < 0.35) aim(sim, m, 0.6);
    else m.zone ??= warn(sim, m, m.aimX, m.aimZ, 4.2, m.dur - m.t, 1.2);
    // Gets under the mark just in time.
    const left = Math.max(dt, m.dur - m.t);
    m.vx = (m.aimX - m.x) / left; m.vz = (m.aimZ - m.z) / left;
    if (!over) return;
    m.zone = null;
    m.x = m.aimX; m.z = m.aimZ;
    m.heading = Math.atan2(boat.x + boat.vx - m.x, boat.z + boat.vz - m.z);
    enter(m, 'attack', HOP);
    warn(sim, m, m.x + Math.sin(m.heading) * HOP_LEN, m.z + Math.cos(m.heading) * HOP_LEN, 4.2, HOP, 1.2);
    return;
  }
  const t = Math.min(1, m.t / HOP);
  m.vx = (Math.sin(m.heading) * HOP_LEN) / HOP; m.vz = (Math.cos(m.heading) * HOP_LEN) / HOP;
  m.y = -2 + Math.sin(t * Math.PI) * 9;
  if (!over) return;
  // Below half hull it comes straight round for another.
  if (angry(m) && m.n < 1) { m.n = 1; windup(sim, m, 1.5, 0); } else done(sim, m, 3);
}

/** Circles the Lift, closing in. There's always a way out between its nose and its tail. */
function coil(sim: Sim, m: Mob, over: boolean, dt: number): void {
  const { boat } = sim, { arena } = combat(sim);
  const winding = m.state === 'windup', r = winding ? 22 : 22 - 11 * Math.min(1, m.t / 5);
  const a = Math.atan2(m.x - arena.x, m.z - arena.z) + m.side * 0.45;
  dive(m, 0, dt);
  m.aimX = arena.x; m.aimZ = arena.z;
  swimTo(m, arena.x + Math.sin(a) * r, arena.z + Math.cos(a) * r, winding ? 9 : 14, 3, dt);
  if (over && winding) { enter(m, 'attack', 6); return; }
  if (!winding && m.body!.some((j) => j.y > -1 && distTo(j, boat.x, boat.z) < m.r + 0.7)) strikeBoat(sim, m, 0.7, arena.x - boat.x, arena.z - boat.z);
  if (over) done(sim, m, 2.4);
}

// Below half hull: what you carry most of, thrown back. Three answers, by what kind of thing it is.
const ARCS: readonly ItemId[] = ['eel', 'kelp', 'bell', 'organ', 'metronome', 'cork'];
const FLARES: readonly ItemId[] = ['flares', 'matches', 'tooth', 'glass', 'whalefall', 'moon', 'thermos'];
/** Picks and announces the item. 0 volley, 1 arcs, 2 flares. */
function borrowed(sim: Sim, m: Mob): number {
  const rank = { cursed: 3, rare: 3, uncommon: 2, common: 1 };
  let best: ItemId = 'trigger', top = 0;
  for (const i of ITEM_LIST) {
    const worth = count(sim, i.id) * rank[i.rarity];
    if (worth > top) { top = worth; best = i.id; }
  }
  emit(sim, { type: 'proc', item: best, x: m.x, y: m.y + 2, z: m.z });
  return ARCS.includes(best) ? 1 : FLARES.includes(best) ? 2 : 0;
}
function borrow(sim: Sim, m: Mob): void {
  if (m.b === 0) {
    // Your own deck gun: two slow aimed fans.
    if (m.n < 2 && m.t >= m.n * 0.9) { for (const k of [-1, 0, 1]) spit(sim, m, 'bolt', aimHeading(m) + k * 0.4, 14, 0.35, 0.8, 1.4); m.n++; }
  } else if (m.b === 1) {
    // Sparks walk from its head to you and past.
    if (m.n < 6 && m.t >= m.n * 0.18) {
      const k = (m.n + 1) / 5;
      warn(sim, m, m.x + (m.aimX - m.x) * k, m.z + (m.aimZ - m.z) * k, 3, 1.1, 0.8);
      m.n++;
    }
  } else if (m.n < 6 && m.t >= m.n * 0.2) {
    const a = (m.n / 6) * Math.PI * 2;
    lob(sim, m, 'note', sim.boat.x + Math.sin(a) * 5.5 + sim.boat.vx * 0.5, sim.boat.z + Math.cos(a) * 5.5 + sim.boat.vz * 0.5, 1.4, 2.6, 0.8, 'fire');
    m.n++;
  }
}

/** Each joint is dragged after the one ahead. */
function follow(m: Mob): void {
  const body = m.body!, gap = GAP[m.kind]!;
  body[0]!.x = m.x; body[0]!.y = m.y; body[0]!.z = m.z;
  for (let i = 1; i < body.length; i++) {
    const a = body[i - 1]!, b = body[i]!, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, k = gap / (Math.hypot(dx, dy, dz) || 1);
    b.x = a.x + dx * k; b.y = a.y + dy * k; b.z = a.z + dz * k;
  }
}
