/**
 * The nine common creatures. Each telegraphs, then strikes exactly where it showed: a strike's zone is as
 * wide as its reach, measured to the middle of the boat. Ordinary creatures use move 0 only.
 */
import type { EliteId, EnemyKind } from '../types';
import { blocked, emit, range, type Derived, type Sim } from './state';
import { breach } from './hold';
import { stepBoss } from './bosses';
import { addZone, combat, dissolve, distTo, dropZone, hurtEnemy, lob, reach, sheltered, shove, solids, spit, strikeBoat, stun, turnTo, warn, type Area, type Mob } from './combat';

interface Kind { hull: number; damage: number; speed: number; r: number; float: number; /** Director credits. */ cost: number; /** At c = 1. */ scrip: number }
export const KIND: Record<EnemyKind, Kind> = {
  lampwisp: { hull: 26, damage: 10, speed: 5.5, r: 1.1, float: 2.2, cost: 8, scrip: 2 },
  buoyling: { hull: 34, damage: 14, speed: 3.5, r: 1.1, float: 0, cost: 8, scrip: 2.5 },
  bellmaw: { hull: 44, damage: 20, speed: 3.4, r: 1.4, float: 0, cost: 12, scrip: 3 },
  slatejaw: { hull: 60, damage: 18, speed: 2.6, r: 2, float: 0, cost: 20, scrip: 5 },
  stitcher: { hull: 24, damage: 13, speed: 9, r: 1.2, float: 0, cost: 10, scrip: 2.5 },
  hullmite: { hull: 18, damage: 8, speed: 8.3, r: 0.6, float: 0, cost: 9, scrip: 2 },
  tarpot: { hull: 58, damage: 9, speed: 2.4, r: 1.6, float: 0, cost: 18, scrip: 4 },
  trawler: { hull: 190, damage: 24, speed: 8.6, r: 2.4, float: 0, cost: 45, scrip: 14 },
  hush: { hull: 46, damage: 20, speed: 6.5, r: 2, float: 0.6, cost: 22, scrip: 5 },
  bellmother: { hull: 520, damage: 18, speed: 2.4, r: 6.5, float: 0, cost: 0, scrip: 8 },
  breakwater: { hull: 800, damage: 15, speed: 1.8, r: 5, float: 0, cost: 0, scrip: 10 },
  kilnworm: { hull: 1300, damage: 18, speed: 8, r: 1.8, float: 0, cost: 0, scrip: 12 },
  consignee: { hull: 1700, damage: 17, speed: 9, r: 2, float: 0, cost: 0, scrip: 16 },
  sender: { hull: 3500, damage: 20, speed: 0, r: 7, float: 0, cost: 0, scrip: 0 },
};

export function spawn(sim: Sim, kind: EnemyKind, x: number, z: number, opts: { elite?: EliteId | null; phantom?: boolean; boss?: boolean } = {}): Mob {
  const k = KIND[kind], elite = opts.elite ?? null, c = sim.threat;
  const hp = k.hull * (1 + 0.7 * (c - 1)) * (elite ? 3 : 1);
  const m: Mob = {
    id: sim.nextId++, kind, elite, boss: !!opts.boss, x, z, y: kind === 'lampwisp' ? k.float : -3 - k.r, heading: Math.atan2(sim.boat.x - x, sim.boat.z - z), vx: 0, vz: 0,
    r: k.r, hp, maxHp: hp, state: 'arrive', t: 0, dur: 1.1, move: 0, aimX: x, aimZ: z, sinceHurt: 99, burn: 0, slow: 0, phantom: !!opts.phantom,
    damage: k.damage * (1 + 0.3 * (c - 1)) * (elite ? 1.6 : 1), speed: k.speed, float: k.float, cool: range(sim, 0.8, 2), trick: 2, side: sim.rng() < 0.5 ? -1 : 1,
    n: 0, a: 0, b: 0, burnDps: 0, burnTick: 0, zone: null, scrip: Math.round(k.scrip * c ** 0.9 * (elite ? 3 : 1)), pushX: 0, pushZ: 0, hardens: sim.rng() < 1 / 3,
  };
  sim.enemies.push(m);
  return m;
}

// ---------- Shared by all brains ----------

export function enter(m: Mob, state: Mob['state'], dur = 1): void {
  m.state = state; m.t = 0; m.dur = dur;
}
export function windup(sim: Sim, m: Mob, dur: number, move = 0): void {
  enter(m, 'windup', dur);
  m.move = move;
  emit(sim, { type: 'telegraph', id: m.id, kind: m.kind, move, x: m.x, z: m.z, dur });
}
/** Aim where the boat will be after `lead` seconds. */
export function aim(sim: Sim, m: Mob, lead: number): void {
  m.aimX = sim.boat.x + sim.boat.vx * lead;
  m.aimZ = sim.boat.z + sim.boat.vz * lead;
}
export const aimHeading = (m: Mob): number => Math.atan2(m.aimX - m.x, m.aimZ - m.z);
/** Shows (or moves) the creature's lane, cut short by rock if `clip`. */
export function lane(sim: Sim, m: Mob, len: number, r: number, clip: boolean): Area {
  const h = aimHeading(m), ux = Math.sin(h), uz = Math.cos(h);
  const z = (m.zone ??= addZone(sim, 'line', m.x, m.z, r, m.dur, { owner: m.id }));
  const l = clip ? reach(sim.world, m.x, m.z, ux, uz, len) : len;
  z.x = m.x; z.z = m.z; z.x2 = m.x + ux * l; z.z2 = m.z + uz * l;
  return z;
}
const steer = (m: Mob, x: number, z: number, accel: number, dt: number) => {
  const k = 1 - Math.exp(-accel * dt);
  m.vx += (x - m.vx) * k; m.vz += (z - m.vz) * k;
};
/** Swim toward a point, round whatever's in the way. */
export function swim(sim: Sim, m: Mob, x: number, z: number, speed: number, dt: number, accel = 2.5): void {
  let dx = x - m.x, dz = z - m.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  for (const c of solids(sim.world)) {
    const ox = m.x - c.x, oz = m.z - c.z, d = Math.hypot(ox, oz) || 1, gap = d - c.r - m.r;
    if (gap > 4 || dx * ox + dz * oz > 0) continue;
    // Slide along the shore, on the side that's already nearer the way we're going.
    const turn = dx * oz - dz * ox > 0 ? 1 : -1, w = (1 - Math.max(0, gap) / 4) * 1.6;
    dx += ((ox / d) * 0.7 + (oz / d) * turn) * w;
    dz += ((oz / d) * 0.7 - (ox / d) * turn) * w;
  }
  const l = Math.hypot(dx, dz) || 1, pace = speed * Math.min(1, len / 2);
  steer(m, (dx / l) * pace, (dz / l) * pace, accel, dt);
  if (Math.hypot(m.vx, m.vz) > 0.5) m.heading = turnTo(m.heading, Math.atan2(m.vx, m.vz), 5 * dt);
}
/** Keep about `dist` from the boat while drifting round it. */
function circle(sim: Sim, m: Mob, dist: number, speed: number, dt: number): void {
  const { boat } = sim, a = Math.atan2(m.x - boat.x, m.z - boat.z) + m.side * 0.5;
  swim(sim, m, boat.x + Math.sin(a) * dist, boat.z + Math.cos(a) * dist, speed, dt);
}
const face = (m: Mob, h: number, dt: number) => { m.heading = turnTo(m.heading, h, 8 * dt); };
/** Straight charge down the lane shown; hits once. */
function charge(sim: Sim, m: Mob, speed: number, r: number): void {
  m.vx = Math.sin(m.heading) * speed; m.vz = Math.cos(m.heading) * speed;
  if (!m.n && distTo(m, sim.boat.x, sim.boat.z) < r) { m.n = 1; strikeBoat(sim, m, 1, m.vx, m.vz); }
}

// ---------- Brains: chase, windup, attack, recover ----------

/** `ready`: it may begin an attack now (off cooldown, a free turn, the boat isn't sheltered). */
type Brain = (sim: Sim, m: Mob, dist: number, ready: boolean, dt: number) => void;

const BRAINS: Partial<Record<EnemyKind, Brain>> = {
  lampwisp(sim, m, dist, ready, dt) {
    if (m.state === 'chase') {
      circle(sim, m, 12, m.speed, dt);
      if (ready && dist < 17 && !blocked(sim.world, m.x, m.z, sim.boat.x, sim.boat.z)) windup(sim, m, 1.15);
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 4, dt);
      // Tracks for the first half, then holds.
      if (m.t < 0.6) aim(sim, m, (dist / 18) * 0.7);
      face(m, aimHeading(m), dt);
      lane(sim, m, 26, 1.25, true);
      if (m.t >= m.dur) { spit(sim, m, 'bolt', aimHeading(m), 18, 0.35, 1, 1.4); rest(m, 0.9, range(sim, 2.2, 3.6)); }
    } else steer(m, 0, 0, 2, dt);
  },
  buoyling(sim, m, dist, ready, dt) {
    if (m.state === 'roam') {
      // Pretends to be a buoy. The bob is a beat off the swell.
      m.vx = m.vz = 0;
      m.y = Math.sin(m.t * 3.4) * 0.3;
      if (dist < 8.5 && ready) lunge();
      else if (m.sinceHurt < 1) enter(m, 'chase');
    } else if (m.state === 'chase') {
      swim(sim, m, sim.boat.x, sim.boat.z, m.speed, dt);
      if (ready && dist < 8.5) lunge();
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 8, dt);
      face(m, aimHeading(m), dt);
      lane(sim, m, 11, 1.7, true);
      if (m.t >= m.dur) { dropZone(m); m.heading = aimHeading(m); enter(m, 'attack', 0.65); m.n = 0; }
    } else if (m.state === 'attack') {
      charge(sim, m, 17, 1.7);
      if (m.t >= m.dur) rest(m, 1.4, range(sim, 1.5, 2.5));
    } else steer(m, 0, 0, 3, dt);
    function lunge() { windup(sim, m, 0.85); aim(sim, m, 0.5); }
  },
  bellmaw(sim, m, dist, ready, dt) {
    if (m.state === 'chase') {
      swim(sim, m, sim.boat.x, sim.boat.z, m.speed, dt, 1.2);
      if (ready && dist < 5) { windup(sim, m, 1.5); m.zone = warn(sim, m, m.x, m.z, 6, 1.5, 1, { big: true }); }
    } else {
      steer(m, 0, 0, 5, dt);
      if (m.t >= m.dur) { m.zone = null; m.hp = 0; enter(m, 'dying', 0.8); }
    }
  },
  slatejaw(sim, m, dist, ready, dt) {
    const seen = !blocked(sim.world, m.x, m.z, sim.boat.x, sim.boat.z);
    if (m.state === 'chase') {
      circle(sim, m, 24, m.speed, dt);
      if (ready && dist < 32 && seen) windup(sim, m, 1.5);
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 5, dt);
      if (m.t < 0.95) {
        aim(sim, m, (dist / 36) * 0.7);
        if (!seen) { rest(m, 0.8, 1.2); return; }
      }
      face(m, aimHeading(m), dt);
      lane(sim, m, 42, 1.4, true);
      if (m.t >= m.dur) { spit(sim, m, 'slab', aimHeading(m), 36, 0.5, 1, 1.4); rest(m, 1.4, range(sim, 3, 4.5)); }
    } else steer(m, 0, 0, 2, dt);
  },
  stitcher(sim, m, dist, ready, dt) {
    if (m.state === 'chase') {
      circle(sim, m, 14, m.speed, dt);
      if (ready && dist < 18) windup(sim, m, 1);
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 5, dt);
      if (m.t < 0.4) aim(sim, m, 0.45);
      face(m, aimHeading(m), dt * 2);
      lane(sim, m, 26, 1.5, true);
      if (m.t >= m.dur) {
        const z = m.zone!, len = Math.hypot(z.x2 - z.x, z.z2 - z.z);
        dropZone(m); m.heading = aimHeading(m); m.n = 0;
        enter(m, 'attack', Math.max(0.1, (len - m.r) / 30));
      }
    } else if (m.state === 'attack') {
      charge(sim, m, 30, 1.5);
      if (m.t >= m.dur) rest(m, 1.5, range(sim, 1.6, 2.8));
    } else steer(m, 0, 0, 4, dt);
  },
  hullmite(sim, m, dist, ready, dt) {
    if (m.state !== 'chase') { steer(m, 0, 0, 2, dt); return; }
    // Weaves in from side to side.
    const { boat } = sim, a = Math.atan2(boat.x - m.x, boat.z - m.z) + Math.sin(sim.time * 2.6 + m.id) * Math.min(0.8, dist / 12);
    swim(sim, m, m.x + Math.sin(a) * 6, m.z + Math.cos(a) * 6, m.speed, dt, 4);
    if (ready && dist < 1.7 && boat.invuln < 1) { enter(m, 'attached', 4); m.a = sim.rng() * 6.283; emit(sim, { type: 'board' }); }
  },
  tarpot(sim, m, dist, ready, dt) {
    if (m.state === 'chase') {
      circle(sim, m, 16, m.speed, dt);
      if (ready && dist < 22) windup(sim, m, 0.9);
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 5, dt);
      aim(sim, m, 0.7);
      face(m, aimHeading(m), dt);
      if (m.t >= m.dur) { lob(sim, m, 'tar', m.aimX, m.aimZ, 1.25, 3.6, 1, 'oil'); rest(m, 1, range(sim, 3, 4.5)); }
    } else steer(m, 0, 0, 2, dt);
  },
  trawler(sim, m, dist, ready, dt) {
    const { boat } = sim;
    const want = Math.atan2(boat.x - m.x, boat.z - m.z);
    // Under way it only ever turns slowly.
    const helm = (speed: number, turn: number) => {
      m.heading = turnTo(m.heading, sheltered(sim) ? want + Math.PI : want, turn * dt);
      steer(m, Math.sin(m.heading) * speed, Math.cos(m.heading) * speed, 1.5, dt);
    };
    if (m.state === 'chase') {
      helm(m.speed, 0.6);
      if (dist < 3 && !m.phantom) strikeBoat(sim, m, 0.5, m.vx, m.vz);
      if (ready && dist < 28 && dist > 7 && Math.abs(Math.sin(want - m.heading)) < 0.35 && Math.cos(want - m.heading) > 0) { windup(sim, m, 1.4); aim(sim, m, 0.7); }
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 1.5, dt);
      face(m, aimHeading(m), dt * 0.4);
      lane(sim, m, 36, 3, true);
      if (m.t >= m.dur) { dropZone(m); m.heading = aimHeading(m); m.n = 0; enter(m, 'attack', 36 / 19); }
    } else if (m.state === 'attack') {
      charge(sim, m, 19, 3);
      if (m.t >= m.dur) rest(m, 2.6, range(sim, 3, 5));
    } else helm(3, 0.4);
  },
  hush(sim, m, dist, ready, dt) {
    if (m.state === 'chase') {
      circle(sim, m, 11, m.speed, dt);
      if (ready && dist < 15) windup(sim, m, 1.1);
    } else if (m.state === 'windup') {
      steer(m, 0, 0, 4, dt);
      if (m.t < 0.5) aim(sim, m, 0.5);
      face(m, aimHeading(m), dt);
      lane(sim, m, 20, 2.2, false);
      if (m.t >= m.dur) { dropZone(m); m.heading = aimHeading(m); m.n = 0; enter(m, 'attack', 20 / 17); }
    } else if (m.state === 'attack') {
      charge(sim, m, 17, 2.2);
      if (m.t >= m.dur) rest(m, 1.2, range(sim, 2, 3.5));
    } else steer(m, 0, 0, 2, dt);
  },
};

/** End a move: catch its breath, then wait before the next. */
function rest(m: Mob, recover: number, cool: number): void {
  dropZone(m);
  enter(m, 'recover', recover);
  m.cool = recover + cool;
}

/** Called once as it dies. */
export function killedEnemy(sim: Sim, m: Mob): void {
  dropZone(m);
  enter(m, 'dying', m.kind === 'sender' ? 5 : m.boss ? 2.5 : 0.8);
  m.vx = m.vz = 0;
  // It stops, and looks at you.
  if (m.kind === 'sender') m.heading = Math.atan2(sim.boat.x - m.x, sim.boat.z - m.z);
  if (m.kind === 'hush') {
    m.dur = 1.5;
    addZone(sim, 'implode', m.x, m.z, 7.5, 1.5, { damage: m.damage, source: 'hush', owner: m.id, big: true });
  }
  if (!m.boss) return;
  sim.bossDead = true;
  sim.shots = sim.shots.filter((s) => s.friendly);
  for (const z of sim.zones as Area[]) if (z.owner === m.id) z.done = true;
}

// ---------- Every step ----------

export function stepEnemies(sim: Sim, d: Derived, dt: number): void {
  const { boat, world } = sim, st = combat(sim), all = [...sim.enemies] as Mob[];
  // Only so many wind up at once, so there's always a way out.
  let turns = 2 + Math.floor(sim.threat / 2) - all.filter((m) => m.state === 'windup' && !m.boss).length;
  const safe = sheltered(sim);
  let boarders = 0, shaken = false;

  for (const m of all) {
    m.t += dt; m.sinceHurt += dt; m.cool -= dt;
    m.slow = Math.max(0, m.slow - dt);
    if (m.state === 'dying') continue;
    if (m.burn > 0) {
      m.burn -= dt; m.burnTick -= dt;
      if (m.burnTick <= 0) { m.burnTick = 0.5; hurtEnemy(sim, d, m, m.burnDps / 2, { dx: 0, dz: 0 }); }
      if (m.hp <= 0) continue;
      if (m.burn <= 0) m.burnDps = 0;
    }
    const dist = distTo(m, boat.x, boat.z);
    if (m.phantom) {
      if (sim.dread >= 75 && m.hardens) m.phantom = false;
      else if (sim.dread < 25 || dist < m.r + 1.4 || (boat.lampOn && dist < boat.lamp / 2)) { dissolve(sim, m); continue; }
    }
    if (m.state === 'attached') {
      m.x = boat.x + Math.sin(m.a + boat.heading) * 1.2; m.z = boat.z + Math.cos(m.a + boat.heading) * 1.2; m.y = 0.6; m.heading = m.a + boat.heading + Math.PI;
      boarders++;
      if (st.boosted > 0.6) { m.y = 0; shaken = true; stun(m, 1.6); shove(m, boat.x, boat.z, 9); m.cool = 3; continue; }
      if (m.t >= m.dur) { enter(m, 'attached', 7); breach(sim); }
      continue;
    }
    if (m.state === 'arrive') {
      m.y = m.float - (m.kind === 'lampwisp' ? 0 : 3 + m.r) * (1 - Math.min(1, m.t / m.dur)) ** 2;
      if (m.t >= m.dur) enter(m, m.kind === 'buoyling' && !m.phantom ? 'roam' : 'chase');
      continue;
    }
    if (m.boss) { stepBoss(sim, m, dt); continue; }
    if (m.state === 'stun') {
      steer(m, 0, 0, 4, dt);
      if (m.t >= m.dur) enter(m, 'chase');
    } else {
      if (m.state === 'recover' && m.t >= m.dur) enter(m, 'chase');
      const ready = m.cool <= 0 && turns > 0 && !safe && !m.phantom, was = m.state;
      if (safe && m.state === 'chase' && m.kind !== 'trawler') swim(sim, m, m.x * 2 - boat.x, m.z * 2 - boat.z, m.speed, dt);
      else BRAINS[m.kind]!(sim, m, dist, ready, dt);
      if (was !== 'windup' && m.state === 'windup') turns--;
    }
    if (m.elite && !m.phantom) trick(sim, m, dist, dt);
    move(m, all, dt);
    // Lost it: gone, and half its cost back.
    if (dist > 75) { dropZone(m); sim.enemies = sim.enemies.filter((e) => e !== m); st.director.credits += KIND[m.kind].cost / 2; }
  }
  boat.boarders = boarders;
  if (shaken) emit(sim, { type: 'shake-off' });
  if (sim.enemies.some((m) => m.state === 'dying' && m.t >= m.dur)) sim.enemies = sim.enemies.filter((m) => m.state !== 'dying' || m.t < m.dur);
  for (const c of solids(world)) for (const m of sim.enemies as Mob[]) {
    if (m.body || m.state === 'attached') continue;
    const r = c.r + Math.min(m.r, 2), far = distTo(m, c.x, c.z);
    if (far < r) { m.x = c.x + ((m.x - c.x) / (far || 1)) * r; m.z = c.z + ((m.z - c.z) / (far || 1)) * r; }
  }
}

function trick(sim: Sim, m: Mob, dist: number, dt: number): void {
  m.trick -= dt;
  if (m.trick > 0 || dist > 30) return;
  if (m.elite === 'kindled') {
    m.trick = 0.7;
    if (Math.hypot(m.vx, m.vz) > 1) addZone(sim, 'fire', m.x, m.z, 1.5, 3, { owner: m.id });
  } else if (m.elite === 'charged' && dist < 18 && !sheltered(sim)) {
    m.trick = 4.5;
    warn(sim, m, sim.boat.x, sim.boat.z, 2.8, 1.2, 0.6);
  }
}

function move(m: Mob, all: Mob[], dt: number): void {
  const pace = m.slow > 0 ? 0.5 : 1, fade = Math.exp(-3 * dt);
  if (m.state !== 'attack' && m.state !== 'windup') for (const o of all) {
    if (o === m || o.state === 'dying' || o.state === 'attached' || o.boss) continue;
    const gap = m.r + o.r + 1.5, far = distTo(m, o.x, o.z);
    if (far < gap) { m.x += ((m.x - o.x + 0.01) / (far || 1)) * (gap - far) * 2 * dt; m.z += ((m.z - o.z) / (far || 1)) * (gap - far) * 2 * dt; }
  }
  m.x += (m.vx * pace + m.pushX) * dt; m.z += (m.vz * pace + m.pushZ) * dt;
  m.pushX *= fade; m.pushZ *= fade;
  if (m.state !== 'roam') m.y += (m.float - m.y) * (1 - Math.exp(-3 * dt));
}
