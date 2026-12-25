/**
 * Everything that hurts: the deck gun, shots, zones, abilities and the one way hull goes down. The other
 * combat files hold what fills it: enemies.ts and bosses.ts (behaviour), director.ts (who comes when),
 * items.ts (what the freight adds).
 */
import type { Boat, Circle, Enemy, ItemId, Shot, ShotKind, World, Zone } from '../types';
import { blocked, count, emit, type Derived, type HurtSource, type Sim } from './state';
import { breach } from './hold';
import { derive, onHit, onKill, stepItems } from './items';
import { killedEnemy, stepEnemies } from './enemies';
import { newDirector, stepDirector, type Director } from './director';

export { boostStarted } from './items';
export { startBoss } from './bosses';

// ---------- What combat knows beyond the contract ----------

export interface Mob extends Enemy {
  /** Already scaled for threat and elite. */
  damage: number;
  speed: number;
  /** Height it floats at. */
  float: number;
  /** Seconds until it may attack again, and until its elite trick. */
  cool: number; trick: number;
  /** -1 or 1: which way it circles. */
  side: number;
  /** For the brain: a counter and a few numbers that last one move. */
  n: number; a: number; b: number;
  burnDps: number; burnTick: number;
  /** Lane or warning that belongs to its present windup; cancelled with it. */
  zone: Area | null;
  scrip: number;
  /** Speeds from shoves, on top of its own swimming. */
  pushX: number; pushZ: number;
  /** Phantoms that the last band of dread makes real. */
  hardens: boolean;
}
export interface Bullet extends Shot {
  damage: number; life: number;
  coef: number; chain: ItemId[]; crit: boolean;
  source: HurtSource; chills: boolean;
  /** Enemy id a flare is after, 0 if none. */
  homing: number;
  /** Lobbed: falls and is only for show; a warn zone does the hurting. */
  lobbed: boolean;
}
export interface Area extends Zone {
  damage: number; source: HurtSource;
  owner: number; big: boolean; chills: boolean;
  /** What stays behind after the strike. */
  leaves: 'oil' | 'fire' | null;
  done: boolean;
  /** A wave that has already had its go at the boat; an edge's seconds until it bites again. */
  struck?: boolean; bite?: number;
}
export interface Hit { coef?: number; chain?: ItemId[]; crit?: boolean; dx: number; dz: number }

export interface Combat {
  gun: number;
  boss: Mob | null;
  /** Centre of the boss fight. */
  arena: { x: number; z: number };
  director: Director;
  ringOpen: boolean;
  /** Seconds left of a slowed boat, and of the ram. */
  chill: number; ram: number; rammed: Set<number>; ramX: number; ramZ: number;
  fireTick: number; hunger: number; mending: boolean;
  /** Seconds until each vent blows its warning. */
  vents: number[];
  /** Seconds the boat has boosted without a break; shakes mites off. */
  boosted: number;
}
const states = new WeakMap<Sim, Combat>();
export function combat(sim: Sim): Combat {
  let st = states.get(sim);
  if (!st) states.set(sim, (st = fresh(sim)));
  return st;
}
const fresh = (sim: Sim): Combat => ({
  gun: 0, boss: null, arena: { x: 0, z: 0 }, director: newDirector(), ringOpen: false,
  chill: 0, ram: 0, rammed: new Set(), ramX: 0, ramZ: 0, fireTick: 0, hunger: 0, mending: false,
  vents: sim.world.vents.map((_, i) => 3 + i * 2.3), boosted: 0,
});

/** Call at each new stage, once world, pois and boat are in place. */
export function resetCombat(sim: Sim): void {
  const hunger = states.get(sim)?.hunger ?? 0;
  states.set(sim, { ...fresh(sim), hunger });
  sim.enemies.length = sim.shots.length = sim.zones.length = sim.buoys.length = 0;
  sim.bossDead = false;
  const d = derive(sim), { boat } = sim;
  boat.boarders = 0;
  boat.sinceShot = 99;
  boat.ability = { id: sim.captainDef.ability, left: 0, cooldown: d.abilityCooldown, charges: d.abilityCharges };
}

// ---------- Geometry ----------

/** How close to the middle of the boat a shot's edge must come. */
export const BOAT_R = 0.9;
const solidCache = new WeakMap<World, Circle[]>();
export function solids(world: World): Circle[] {
  let list = solidCache.get(world);
  if (!list) solidCache.set(world, (list = [...world.rocks, ...world.islands.flatMap((i) => i.lobes)]));
  return list;
}
/** Open water with `pad` metres to spare. */
export const isOpen = (world: World, x: number, z: number, pad: number): boolean =>
  Math.hypot(x, z) < world.radius && !solids(world).some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + pad) ** 2);
/** How far a ray gets before rock, at most `len`. */
export function reach(world: World, x: number, z: number, ux: number, uz: number, len: number): number {
  let best = len;
  for (const c of solids(world)) {
    const along = (c.x - x) * ux + (c.z - z) * uz, off2 = (c.x - x) ** 2 + (c.z - z) ** 2 - along * along;
    if (along > 0 && off2 < c.r * c.r) best = Math.min(best, Math.max(0.5, along - Math.sqrt(c.r * c.r - off2)));
  }
  return best;
}
export const distTo = (m: { x: number; z: number }, x: number, z: number): number => Math.hypot(m.x - x, m.z - z);
/** Distance from a point to a lane or beam. */
export function offLine(z: Zone, x: number, y: number): number {
  const dx = z.x2 - z.x, dz = z.z2 - z.z, t = Math.max(0, Math.min(1, ((x - z.x) * dx + (y - z.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(z.x + dx * t - x, z.z + dz * t - y);
}
export const turnTo = (from: number, to: number, max: number): number => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-max, Math.min(max, d));
};
/** Tied up near the dock nothing will touch you, unless you've started the Lift. */
export function sheltered(sim: Sim): boolean {
  return sim.ring.phase !== 'charging' && sim.pois.some((p) => p.kind === 'dock' && distTo(p, sim.boat.x, sim.boat.z) < 13);
}

// ---------- Hurting the boat ----------

/**
 * The only way hull goes down. `dx, dz` is the way the blow travels. 'fire', 'dread' and anything passed as a
 * `tick` can't be blocked, break nothing and don't make you invulnerable. True if it landed.
 */
export function hurtBoat(sim: Sim, amount: number, source: HurtSource, dx: number, dz: number, tick = source === 'fire' || source === 'dread'): boolean {
  const { boat } = sim;
  // Once the sender is dead, nothing in its arena can touch you.
  if (sim.outcome || boat.invuln > 0 || !(amount > 0) || (sim.bossDead && sim.stage.id === 'return')) return false;
  if (!tick) {
    boat.invuln = 0.7;
    const cork = count(sim, 'cork');
    if (cork && sim.rng() < 1 - 1 / (1 + 0.1236 * cork)) {
      emit(sim, { type: 'blocked', x: boat.x, z: boat.z });
      return false;
    }
    if (source !== 'rock') { boat.vx += dx * 3; boat.vz += dz * 3; }
  }
  boat.hull -= amount;
  const letters = count(sim, 'letter'), fatal = boat.hull <= 0 && !sim.immortal && !letters;
  emit(sim, { type: 'boat-hit', amount, x: boat.x, z: boat.z, dx, dz, fatal });
  if (!tick && amount >= boat.maxHull * 0.12) breach(sim);
  if (boat.hull > 0) return true;
  if (sim.immortal) {
    boat.hull = 1;
  } else if (letters) {
    if (letters > 1) sim.items.set('letter', letters - 1);
    else sim.items.delete('letter');
    revive(sim);
  } else {
    boat.hull = 0;
    sim.outcome = 'sunk';
    sim.killer = source;
    sim.mode = 'over';
    emit(sim, { type: 'over', outcome: 'sunk' });
  }
  return true;
}

function revive(sim: Sim): void {
  const { boat } = sim, d = derive(sim);
  boat.hull = boat.maxHull * 0.3;
  boat.invuln = 3;
  emit(sim, { type: 'revive' });
  emit(sim, { type: 'proc', item: 'letter', x: boat.x, y: 1, z: boat.z, r: 18 });
  sim.shots = sim.shots.filter((s) => s.friendly);
  for (const m of [...sim.enemies] as Mob[]) {
    if (distTo(m, boat.x, boat.z) > 18) continue;
    shove(m, boat.x, boat.z, 16);
    stun(m, 1.5);
    hurtEnemy(sim, d, m, d.damage * 5, { dx: 0, dz: 0 });
  }
}

/** A blow from a creature, with what its elite adds. */
export function strikeBoat(sim: Sim, m: Mob, scale: number, dx: number, dz: number): void {
  if (m.phantom) return;
  const len = Math.hypot(dx, dz) || 1;
  if (hurtBoat(sim, m.damage * scale, m.kind, dx / len, dz / len) && m.elite === 'rimed') combat(sim).chill = 2.5;
}

// ---------- Hurting them ----------

/** The sender can't be hurt while it rises or breaks into its next phase. */
const shielded = (m: Mob): boolean => m.kind === 'sender' && (m.state === 'arrive' || (m.state === 'recover' && m.move === 9));
/** Can be hit at all. */
export const targetable = (m: Mob): boolean => !m.phantom && m.hp > 0 && m.state !== 'dying' && m.state !== 'attached' && !shielded(m);
/** Seconds of the last fight after which the sender starts to give way, so a weak build still gets there. */
const TEARS_AT = 130;

export function hurtEnemy(sim: Sim, d: Derived, m: Mob, amount: number, hit: Hit): void {
  if (m.phantom || m.hp <= 0 || m.state === 'dying') return;
  if (distTo(m, sim.boat.x, sim.boat.z) < 10 + m.r) amount *= 1 + 0.2 * count(sim, 'gaff');
  if (m.kind === 'sender') {
    // Down to the next phase's threshold and no further.
    const floor = (m.maxHp * (2 - (m.phase ?? 0))) / 3;
    amount = shielded(m) ? 0 : Math.min(amount * (1 + Math.max(0, m.trick - TEARS_AT) / 50), m.hp - floor);
    if (amount <= 0) return;
  }
  sim.stats.damage += Math.min(amount, m.hp);
  m.hp -= amount;
  m.sinceHurt = 0;
  emit(sim, { type: 'hurt', id: m.id, kind: m.kind, x: m.x, y: m.y + middle(m), z: m.z, amount, crit: !!hit.crit, dx: hit.dx, dz: hit.dz });
  if (m.hp > 0) {
    if (hit.coef) onHit(sim, d, m, amount, hit);
    return;
  }
  m.hp = 0;
  sim.stats.kills++;
  emit(sim, { type: 'killed', id: m.id, kind: m.kind, x: m.x, y: m.y + middle(m), z: m.z, r: m.r, boss: m.boss });
  const drops = !m.scrip ? 0 : m.boss ? 6 : 1;
  for (let i = 0; i < drops; i++) {
    const a = sim.rng() * 6.283, r = m.boss ? 2 + sim.rng() * 4 : 0;
    sim.pickups.push({ id: sim.nextId++, kind: 'scrip', x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r, value: m.scrip, left: 25 });
  }
  onKill(sim, m, m.scrip);
  // Last, so a killing blow still arcs on to the living.
  killedEnemy(sim, m);
  if (hit.coef) onHit(sim, d, m, amount, hit);
}

export function shove(m: Mob, x: number, z: number, force: number): void {
  if (m.boss) return;
  const len = distTo(m, x, z) || 1;
  m.pushX += ((m.x - x) / len) * force;
  m.pushZ += ((m.z - z) / len) * force;
}
/** Bosses shrug it off. */
export function stun(m: Mob, seconds: number): void {
  if (m.boss || m.state === 'dying') return;
  dropZone(m);
  m.state = 'stun'; m.t = 0; m.dur = seconds; m.vx = m.vz = 0;
}
export function dropZone(m: Mob): void {
  if (m.zone) m.zone.done = true;
  m.zone = null;
}

// ---------- Making shots and zones ----------

export function fire(sim: Sim, kind: ShotKind, friendly: boolean, x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, damage: number, more: Partial<Bullet> = {}): Bullet {
  const s: Bullet = {
    id: sim.nextId++, kind, friendly, x, y, z, vx, vy, vz, r, age: 0, damage, life: 2, coef: 0, chain: [], crit: false,
    source: 'fire', chills: false, homing: 0, lobbed: false, ...more,
  };
  sim.shots.push(s);
  emit(sim, { type: 'shot', kind, x, y, z, heading: Math.atan2(vx, vz) });
  return s;
}
/** A creature's straight shot. */
export function spit(sim: Sim, m: Mob, kind: ShotKind, heading: number, speed: number, r: number, scale: number, y = 1): void {
  if (m.phantom) return;
  const sx = Math.sin(heading), cx = Math.cos(heading);
  fire(sim, kind, false, m.x + sx * m.r, y, m.z + cx * m.r, sx * speed, 0, cx * speed, r, m.damage * scale, { life: 34 / speed, source: m.kind, chills: m.elite === 'rimed' });
}
const GRAVITY = 14;
/** Throws something that lands on a warning zone exactly as it runs out. */
export function lob(sim: Sim, m: Mob, kind: ShotKind, x: number, z: number, flight: number, r: number, scale: number, leaves: Area['leaves'] = null): void {
  if (m.phantom) return;
  const y = Math.max(1, m.y + m.r * 0.7);
  fire(sim, kind, false, m.x, y, m.z, (x - m.x) / flight, (GRAVITY * flight) / 2 - y / flight, (z - m.z) / flight, r * 0.3, 0, { life: flight, lobbed: true });
  warn(sim, m, x, z, r, flight, scale, { leaves });
}
export function addZone(sim: Sim, kind: Zone['kind'], x: number, z: number, r: number, dur: number, more: Partial<Area> = {}): Area {
  const a: Area = { id: sim.nextId++, kind, x, z, r, x2: x, z2: z, t: 0, dur, damage: 0, source: 'fire', owner: 0, big: false, chills: false, leaves: null, done: false, ...more };
  sim.zones.push(a);
  return a;
}
/** A strike that lands on everything inside when it runs out. */
export const warn = (sim: Sim, m: Mob, x: number, z: number, r: number, dur: number, scale: number, more: Partial<Area> = {}): Area =>
  addZone(sim, 'warn', x, z, r, dur, { damage: m.phantom ? 0 : m.damage * scale, source: m.kind, owner: m.id, big: scale > 1.2 || m.boss, chills: m.elite === 'rimed', ...more });

// ---------- Abilities ----------

export function useAbility(sim: Sim, d: Derived): boolean {
  const { boat } = sim, ab = boat.ability;
  if (sim.outcome) return false;
  if (ab.charges <= 0) {
    emit(sim, { type: 'denied', reason: `${sim.captainDef.abilityName} isn’t ready` });
    return false;
  }
  if (ab.left <= 0) ab.left = d.abilityCooldown;
  ab.charges--;
  let r = 3;
  if (ab.id === 'flare') {
    r = 16;
    sim.dread = Math.max(0, sim.dread - 25);
    for (const m of [...sim.enemies] as Mob[]) {
      const far = distTo(m, boat.x, boat.z);
      if (m.phantom && far < 40) dissolve(sim, m);
      else if (far < r + m.r && m.hp > 0) stun(m, 2.5);
    }
  } else if (ab.id === 'ram') {
    const st = combat(sim);
    st.ram = 0.9;
    st.rammed.clear();
    st.ramX = Math.sin(boat.heading); st.ramZ = Math.cos(boat.heading);
    boat.invuln = Math.max(boat.invuln, 1.1);
  } else {
    if (sim.buoys.length >= 12) sim.buoys.shift();
    sim.buoys.push({ id: sim.nextId++, x: boat.x - Math.sin(boat.heading) * 2.5, z: boat.z - Math.cos(boat.heading) * 2.5, left: 20, aim: boat.aim, sinceShot: 99 });
  }
  emit(sim, { type: 'ability', id: ab.id, x: boat.x, z: boat.z, r });
  return true;
}

export function dissolve(sim: Sim, m: Mob): void {
  dropZone(m);
  sim.enemies = sim.enemies.filter((e) => e !== m);
  emit(sim, { type: 'phantom', x: m.x, z: m.z });
}

function stepAbility(sim: Sim, d: Derived, dt: number): void {
  const { boat } = sim, ab = boat.ability, st = combat(sim);
  ab.cooldown = d.abilityCooldown;
  ab.charges = Math.min(ab.charges, d.abilityCharges);
  if (ab.charges < d.abilityCharges) {
    ab.left = Math.min(ab.left > 0 ? ab.left : ab.cooldown, ab.cooldown) - dt;
    if (ab.left <= 0) ab.left = ++ab.charges < d.abilityCharges ? ab.cooldown : 0;
  } else ab.left = 0;
  if (st.ram <= 0) return;
  st.ram -= dt;
  // Bearing can still bend a little toward the stick.
  const want = Math.hypot(sim.input.moveX, sim.input.moveZ) > 0.2 ? Math.atan2(sim.input.moveX, sim.input.moveZ) : Math.atan2(st.ramX, st.ramZ);
  const h = turnTo(Math.atan2(st.ramX, st.ramZ), want, 1.2 * dt);
  st.ramX = Math.sin(h); st.ramZ = Math.cos(h);
  const speed = st.ram > 0 ? 26 : d.speed;
  boat.vx = st.ramX * speed; boat.vz = st.ramZ * speed; boat.heading = h;
  for (const m of [...sim.enemies] as Mob[]) {
    if (st.rammed.has(m.id) || m.hp <= 0 || !touching(m, boat.x, boat.z, 2)) continue;
    st.rammed.add(m.id);
    if (m.phantom) { dissolve(sim, m); continue; }
    shove(m, boat.x - st.ramX * 3, boat.z - st.ramZ * 3, 14);
    if (m.state !== 'attached') hurtEnemy(sim, d, m, d.damage * (6 / sim.captainDef.damage), { coef: 1, dx: st.ramX, dz: st.ramZ });
  }
}

// ---------- The gun ----------

/** The part of an enemy that's near enough and out of the water, or null. */
export function touching(m: Mob, x: number, z: number, pad: number): { x: number; y: number; z: number } | null {
  if (!m.body) return m.y > -1.2 && distTo(m, x, z) < m.r + pad ? m : null;
  return m.body.find((j) => j.y > -1.2 && distTo(j, x, z) < j.r + pad) ?? null;
}

/** From the waterline to the middle of its body. */
const middle = (m: Mob): number => (m.body ? 0 : Math.min(m.r * 0.6, 3));

interface Target { m: Mob; x: number; y: number; z: number; dist: number }
function findTarget(sim: Sim, x: number, z: number, range: number): Target | null {
  let best: Target | null = null;
  for (const m of sim.enemies as Mob[]) {
    // A buoyling that hasn't moved yet still passes for a buoy.
    if (!targetable(m) || (m.kind === 'buoyling' && m.state === 'roam')) continue;
    for (const p of m.body ?? [m]) {
      if (p.y < -0.8) continue;
      const dist = distTo(p, x, z) - m.r - (m.boss ? 8 : 0); // a boss is worth a longer shot
      if (dist < (m.boss ? range + 2 : range) && (!best || dist < best.dist) && !blocked(sim.world, x, z, p.x, p.z)) best = { m, x: p.x, y: p.y + middle(m), z: p.z, dist };
    }
  }
  return best;
}
const SHOT_SPEED = 45;
function shootAt(x: number, z: number, target: Target): { ux: number; uz: number; vy: number } {
  let time = 0, tx = target.x, tz = target.z;
  for (let i = 0; i < 2; i++) {
    time = Math.hypot(tx - x, tz - z) / SHOT_SPEED;
    if (!target.m.body) { tx = target.x + target.m.vx * time; tz = target.z + target.m.vz * time; }
  }
  const len = Math.hypot(tx - x, tz - z) || 1;
  return { ux: (tx - x) / len, uz: (tz - z) / len, vy: (Math.max(0.3, target.y) - 1.2) / Math.max(time, 0.05) };
}

function stepGun(sim: Sim, d: Derived, dt: number): void {
  const { boat } = sim, st = combat(sim);
  boat.sinceShot += dt;
  st.gun = Math.max(-1 / d.fireRate, st.gun - dt);
  const target = findTarget(sim, boat.x, boat.z, 20);
  if (!target) { st.gun = Math.max(0, st.gun); boat.aim = turnTo(boat.aim, boat.heading, dt * 2); return; }
  const { ux, uz, vy } = shootAt(boat.x, boat.z, target);
  boat.aim = turnTo(boat.aim, Math.atan2(ux, uz), dt * 14);
  for (let i = 0; i < 4 && st.gun <= 0; i++) {
    st.gun += 1 / d.fireRate;
    boat.sinceShot = 0;
    boat.aim = Math.atan2(ux, uz);
    const crit = sim.rng() < d.crit;
    fire(sim, crit ? 'crit' : 'harpoon', true, boat.x + ux, 1.2, boat.z + uz, ux * SHOT_SPEED, vy, uz * SHOT_SPEED, 0.25, d.damage * (crit ? 2 : 1), { life: 0.9, coef: 1, crit });
  }
}

function stepBuoys(sim: Sim, d: Derived, dt: number): void {
  for (const b of sim.buoys) {
    b.left -= dt;
    b.sinceShot += dt;
    if (b.sinceShot < 1.6 / d.fireRate) continue;
    const target = findTarget(sim, b.x, b.z, 18);
    if (!target) continue;
    const { ux, uz, vy } = shootAt(b.x, b.z, target);
    b.sinceShot = 0;
    b.aim = Math.atan2(ux, uz);
    fire(sim, 'buoyshot', true, b.x + ux * 0.5, 1.2, b.z + uz * 0.5, ux * SHOT_SPEED, vy, uz * SHOT_SPEED, 0.25, d.damage * 0.6, { life: 0.7, coef: 0.5 });
  }
  sim.buoys = sim.buoys.filter((b) => b.left > 0);
}

// ---------- Stepping shots and zones ----------

function stepShots(sim: Sim, d: Derived, dt: number): void {
  const { boat, world } = sim, gone = new Set<Shot>();
  const all = sim.shots as Bullet[];
  for (let i = 0, n = all.length; i < n; i++) {
    const s = all[i]!;
    s.age += dt;
    if (s.age >= s.life) { gone.add(s); continue; }
    if (s.lobbed) s.vy -= GRAVITY * dt;
    if (s.homing) {
      const prey = (sim.enemies as Mob[]).find((m) => m.id === s.homing && targetable(m)) ?? findTarget(sim, s.x, s.z, 25)?.m;
      if (prey) {
        s.homing = prey.id;
        const h = turnTo(Math.atan2(s.vx, s.vz), Math.atan2(prey.x - s.x, prey.z - s.z), 7 * dt);
        s.vx = Math.sin(h) * 22; s.vz = Math.cos(h) * 22;
      }
    }
    const x0 = s.x, z0 = s.z;
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    if (s.lobbed) continue;
    // Closest approach over the step, so fast shots can't skip a small target.
    const near = (tx: number, tz: number) => {
      const dx = s.x - x0, dz = s.z - z0, t = Math.max(0, Math.min(1, ((tx - x0) * dx + (tz - z0) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x0 + dx * t - tx, z0 + dz * t - tz);
    };
    const speed = Math.hypot(s.vx, s.vz) || 1;
    if (s.friendly) {
      for (const m of sim.enemies as Mob[]) {
        if (!targetable(m)) continue;
        const struck = (m.body ?? [m]).some((p) => p.y > -1.4 && near(p.x, p.z) < m.r + s.r);
        if (!struck) continue;
        gone.add(s);
        hurtEnemy(sim, d, m, s.damage, { coef: s.coef, chain: s.chain, crit: s.crit, dx: s.vx / speed, dz: s.vz / speed });
        break;
      }
    } else if (near(boat.x, boat.z) < s.r + BOAT_R) {
      gone.add(s);
      if (hurtBoat(sim, s.damage, s.source, s.vx / speed, s.vz / speed) && s.chills) combat(sim).chill = 2.5;
    }
    if (!gone.has(s) && s.y < 2.2 && solids(world).some((c) => near(c.x, c.z) < c.r)) gone.add(s);
  }
  if (gone.size) sim.shots = sim.shots.filter((s) => !gone.has(s));
}

function land(sim: Sim, z: Area): void {
  const { boat } = sim, far = distTo(z, boat.x, boat.z);
  if (z.source !== 'fire' && z.source !== 'rock' && z.source !== 'dread') emit(sim, { type: 'strike', kind: z.source, x: z.x, z: z.z, r: z.r, big: z.big });
  if (far < z.r && z.damage > 0) {
    const pull = z.kind === 'implode' ? -1 : 1;
    if (hurtBoat(sim, z.damage, z.source, (pull * (boat.x - z.x)) / (far || 1), (pull * (boat.z - z.z)) / (far || 1)) && z.chills) combat(sim).chill = 2.5;
  }
  if (z.leaves === 'oil') addZone(sim, 'oil', z.x, z.z, z.r + 0.5, 12);
  if (z.leaves === 'fire') addZone(sim, 'fire', z.x, z.z, z.r * 0.8, 4);
}

function stepZones(sim: Sim, d: Derived, dt: number): void {
  const { boat, world } = sim, st = combat(sim);
  const all = sim.zones as Area[];
  st.fireTick -= dt;
  const tick = st.fireTick <= 0;
  if (tick) st.fireTick += 0.5;
  let oily = false, burnt = false;
  const flames = all.filter((z) => z.kind === 'fire' && z.t > 0.3);
  for (let i = 0, n = all.length; i < n; i++) {
    const z = all[i]!;
    if (z.done) continue;
    z.t += dt;
    const far = distTo(z, boat.x, boat.z);
    if (z.kind === 'wave') wash(sim, z);
    else if (z.kind === 'edge') storm(sim, z, dt);
    if (z.kind === 'implode' && far < z.r + 3) {
      boat.x += ((z.x - boat.x) / (far || 1)) * 2.5 * dt; boat.z += ((z.z - boat.z) / (far || 1)) * 2.5 * dt;
    } else if (z.kind === 'oil') {
      if (far < z.r) oily = true;
      const lit = flames.some((f) => distTo(f, z.x, z.z) < f.r + z.r) || (sim.enemies as Mob[]).some((m) => (m.burn > 0 || m.elite === 'kindled') && distTo(m, z.x, z.z) < z.r);
      if (lit) { z.kind = 'fire'; z.t = 0; z.dur = 5; continue; }
    } else if (z.kind === 'fire' && tick) {
      if (far < z.r) burnt = true;
      // An elite's own trail leaves its friends alone.
      if (!z.owner) for (const m of [...sim.enemies] as Mob[]) if (targetable(m) && m.elite !== 'kindled' && m.y < 1.5 && distTo(m, z.x, z.z) < z.r) hurtEnemy(sim, d, m, d.damage * 0.3, { dx: 0, dz: 0 });
    }
    // Lines, beams and inhales belong to a creature, which ends them itself.
    if (z.t < z.dur || z.kind === 'line' || z.kind === 'laser' || z.kind === 'inhale') continue;
    z.done = true;
    if (z.kind === 'warn' || z.kind === 'implode') land(sim, z);
    if (z.kind === 'vent') erupt(sim, z);
  }
  if (burnt) hurtBoat(sim, 4 * (1 + 0.3 * (sim.threat - 1)), 'fire', 0, 0);
  sim.zones = (sim.zones as Area[]).filter((z) => !z.done);

  world.vents.forEach((v, i) => {
    st.vents[i] = (st.vents[i] ?? 3) - dt;
    if (st.vents[i]! > 0) return;
    st.vents[i] = 8 + sim.rng() * 4;
    addZone(sim, 'vent', v.x, v.z, v.r, 1.5);
  });

  st.chill -= dt;
  const slow = Math.min(0.7, (oily ? 0.45 : 0) + (st.chill > 0 ? 0.35 : 0) + 0.06 * boat.boarders);
  if (st.ram <= 0) drag(boat, slow, dt);
}
/** Half the thickness of a wave. */
const WAVE_HALF = 1.1;
/** A ring of water hits once as it passes, unless the boat is in one of its gaps. Rock doesn't stop it. */
function wash(sim: Sim, z: Area): void {
  const { boat } = sim, far = distTo(z, boat.x, boat.z);
  if (z.struck || Math.abs(far - z.r) > WAVE_HALF) return;
  const step = (Math.PI * 2) / (z.gaps || 1), off = Math.atan2(boat.x - z.x, boat.z - z.z) - z.x2;
  if (z.gaps && Math.abs(off - Math.round(off / step) * step) < z.z2) return;
  z.struck = true;
  hurtBoat(sim, z.damage, z.source, (boat.x - z.x) / (far || 1), (boat.z - z.z) / (far || 1));
}
/** The arena closing: outside it the storm bites every 0.6 s and shoves you back in. */
function storm(sim: Sim, z: Area, dt: number): void {
  const { boat } = sim, far = distTo(z, boat.x, boat.z);
  z.bite = Math.max(0, (z.bite ?? 0) - dt);
  if (far <= z.r) return;
  const ux = (z.x - boat.x) / far, uz = (z.z - boat.z) / far;
  boat.vx += ux * 14 * dt; boat.vz += uz * 14 * dt;
  boat.x += ux * 3 * dt; boat.z += uz * 3 * dt;
  if (!z.bite && hurtBoat(sim, z.damage, z.source, ux, uz, true)) z.bite = 0.6;
}
/** Slows the boat by taking back part of the step, whatever its engine does. */
function drag(boat: Boat, share: number, dt: number): void {
  boat.x -= boat.vx * dt * share; boat.z -= boat.vz * dt * share;
}

/** A vent blows: a hot shove, no damage, but it lights oil. */
function erupt(sim: Sim, z: Area): void {
  const { boat } = sim, far = distTo(z, boat.x, boat.z);
  if (far < z.r + 1) { boat.vx += ((boat.x - z.x) / (far || 1)) * 11; boat.vz += ((boat.z - z.z) / (far || 1)) * 11; }
  for (const m of sim.enemies as Mob[]) if (distTo(m, z.x, z.z) < z.r + 1) shove(m, z.x, z.z, 9);
  for (const o of sim.zones) if (o.kind === 'oil' && distTo(o, z.x, z.z) < o.r + z.r) { o.kind = 'fire'; o.t = 0; o.dur = 5; }
}

export function stepCombat(sim: Sim, d: Derived, dt: number): void {
  const { boat } = sim, st = combat(sim);
  boat.invuln = Math.max(0, boat.invuln - dt);
  st.boosted = boat.boosting || st.ram > 0 ? st.boosted + dt : 0;
  stepAbility(sim, d, dt);
  stepItems(sim, d, dt);
  stepDirector(sim, dt);
  stepEnemies(sim, d, dt);
  stepGun(sim, d, dt);
  stepBuoys(sim, d, dt);
  stepShots(sim, d, dt);
  stepZones(sim, d, dt);
}
