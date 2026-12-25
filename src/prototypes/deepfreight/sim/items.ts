/** What the freight does. The numbers match the text in data/items.ts. */
import { blocked, count, emit, type Derived, type Sim } from './state';
import { eatFish, emptyCells, gearTier } from './hold';
import { addZone, combat, distTo, fire, hurtEnemy, shove, targetable, useAbility, type Hit, type Mob } from './combat';

const BASE_COOLDOWN = { flare: 14, ram: 9, buoys: 12 } as const;

export function derive(sim: Sim): Derived {
  const n = (id: Parameters<typeof count>[1]) => count(sim, id);
  const { captainDef: cap, boat } = sim;
  const engine = gearTier(sim, 'engine'), rod = gearTier(sim, 'rod'), lamp = gearTier(sim, 'lamp'), gun = gearTier(sim, 'gun');
  const hungry = n('hungry');
  const still = Math.hypot(boat.vx, boat.vz) < 1.5;
  const bonus = 1 + (still ? 0.3 * n('anchor') : 0) + (hungry ? 0.03 * hungry * emptyCells(sim) : 0) + 0.1 * Math.max(0, n('moon') - 1);
  return {
    damage: 10 * cap.damage * (1 + 0.35 * Math.max(0, gun - 1)) * bonus * 2 ** n('glass'),
    fireRate: 2.2 * (gun ? 1 + 0.15 * (gun - 1) : 0.6) * (1 + 0.12 * n('trigger')),
    crit: Math.min(1, 0.08 * n('optics')),
    speed: cap.speed * (engine ? 1 + 0.12 * (engine - 1) : 0.75) * (1 + 0.07 * n('propwax')),
    maxHull: Math.max(1, (cap.hull + 15 * n('rivets')) * 0.5 ** n('glass')),
    block: 1 - 1 / (1 + 0.1236 * n('cork')),
    reel: (rod ? 1 + 0.25 * (rod - 1) : 0.6) * (1 + 0.12 * n('chum')),
    sell: 1 + 0.1 * n('receipt'),
    dread: 0.9 ** n('thermos') * 1.25 ** n('moon'),
    threat: 0.88 ** n('clock'),
    lamp: [7, 14, 20, 27][lamp] ?? 27,
    abilityCooldown: Math.max(0.5, BASE_COOLDOWN[cap.ability] * 0.5 ** n('metronome')),
    abilityCharges: 1 + n('glove'),
    cells: 3 * n('flatpack'),
  };
}

/**
 * Called for every hit with a coefficient. An item is skipped if it's already in the hit's chain, so chains
 * are at most as long as the list of items.
 */
export function onHit(sim: Sim, d: Derived, m: Mob, amount: number, hit: Hit): void {
  const coef = hit.coef ?? 0, chain = hit.chain ?? [];
  const roll = (chance: number) => sim.rng() < chance * coef;
  const n = (id: Parameters<typeof count>[1]) => (chain.includes(id) ? 0 : count(sim, id));

  if (n('kelp')) m.slow = Math.max(m.slow, 1.5 + (n('kelp') - 1));
  if (n('matches') && roll(0.1 * n('matches'))) {
    if (m.burn <= 0) emit(sim, { type: 'proc', item: 'matches', x: m.x, y: m.y, z: m.z });
    m.burn = 3;
    m.burnDps = Math.max(m.burnDps, d.damage * 0.5);
  }
  if (n('eel') && roll(0.2)) {
    const near = sim.enemies.filter((e): e is Mob => e !== m && targetable(e as Mob) && distTo(e as Mob, m.x, m.z) < 15);
    near.sort((a, b) => distTo(a, m.x, m.z) - distTo(b, m.x, m.z));
    const next: Hit = { coef: 0.3, chain: [...chain, 'eel'], dx: 0, dz: 0 };
    for (const e of near.slice(0, 2 + n('eel'))) {
      emit(sim, { type: 'proc', item: 'eel', x: m.x, y: m.y, z: m.z, x2: e.x, z2: e.z });
      hurtEnemy(sim, d, e, amount * 0.6, next);
    }
  }
  if (n('flares') && roll(0.1)) {
    const { boat } = sim, a = boat.aim + (sim.rng() - 0.5) * 2;
    emit(sim, { type: 'proc', item: 'flares', x: boat.x, y: 1.5, z: boat.z });
    fire(sim, 'flare', true, boat.x, 1.5, boat.z, Math.sin(a) * 22, 0, Math.cos(a) * 22, 0.4, amount * (2 + n('flares')), { life: 3, coef: 0.7, chain: [...chain, 'flares'], homing: m.id });
  }
  if (hit.crit && n('tooth')) beam(sim, d, m, { coef: 0.4, chain: [...chain, 'tooth'], dx: 0, dz: 0 }, d.damage * 2 * n('tooth'));
}

function beam(sim: Sim, d: Derived, m: Mob, hit: Hit, damage: number): void {
  const { boat } = sim, len = 40;
  const dist = Math.hypot(m.x - boat.x, m.z - boat.z) || 1, ux = (m.x - boat.x) / dist, uz = (m.z - boat.z) / dist;
  emit(sim, { type: 'proc', item: 'tooth', x: boat.x, y: 1.2, z: boat.z, x2: boat.x + ux * len, z2: boat.z + uz * len });
  for (const e of [...sim.enemies] as Mob[]) {
    if (!targetable(e)) continue;
    const along = (e.x - boat.x) * ux + (e.z - boat.z) * uz, off = Math.abs((e.x - boat.x) * uz - (e.z - boat.z) * ux);
    if (along > 0 && along < len && off < e.r + 0.8) hurtEnemy(sim, d, e, damage, { ...hit, dx: ux, dz: uz });
  }
}

export function onKill(sim: Sim, m: Mob, scrip: number): void {
  const gull = count(sim, 'gull'), seeds = count(sim, 'whalefall');
  if (gull && scrip) {
    // Past 100% the rest of the chance rolls again.
    const chance = 0.25 + 0.15 * (gull - 1), extra = Math.floor(chance) + (sim.rng() < chance % 1 ? 1 : 0);
    if (extra) {
      sim.pickups.push({ id: sim.nextId++, kind: 'scrip', x: m.x + 1, z: m.z, value: scrip * extra, left: 25 });
      emit(sim, { type: 'proc', item: 'gull', x: m.x, y: m.y, z: m.z });
    }
  }
  if (seeds) {
    const blooms = sim.zones.filter((z) => z.kind === 'bloom');
    if (blooms.length >= 6) sim.zones.splice(sim.zones.indexOf(blooms[0]!), 1);
    addZone(sim, 'bloom', m.x, m.z, 5, 9);
    emit(sim, { type: 'proc', item: 'whalefall', x: m.x, y: 0, z: m.z, r: 5 });
  }
}

/** Things that work by themselves. */
export function stepItems(sim: Sim, d: Derived, dt: number): void {
  const { boat } = sim, st = combat(sim);
  const heal = (v: number) => { boat.hull = Math.min(boat.maxHull, boat.hull + v); };
  const organ = count(sim, 'organ'), mending = organ > 0 && boat.hull < boat.maxHull / 2;
  if (mending) heal(2 * organ * dt);
  if (mending && !st.mending) emit(sim, { type: 'proc', item: 'organ', x: boat.x, y: 1, z: boat.z });
  st.mending = mending;

  const seeds = count(sim, 'whalefall');
  if (seeds && sim.zones.some((z) => z.kind === 'bloom' && Math.hypot(z.x - boat.x, z.z - boat.z) < z.r)) heal(2.5 * seeds * dt);

  if (count(sim, 'hungry')) {
    st.hunger += sim.clockDt;
    if (st.hunger >= 45) {
      st.hunger = 0;
      if (eatFish(sim)) emit(sim, { type: 'proc', item: 'hungry', x: boat.x, y: 1, z: boat.z });
    }
  }
  if (count(sim, 'metronome') && boat.ability.charges > 0 && useAbility(sim, d)) emit(sim, { type: 'proc', item: 'metronome', x: boat.x, y: 1, z: boat.z });
}

/** Undertow Bell. */
export function boostStarted(sim: Sim, d: Derived): void {
  const n = count(sim, 'bell'), { boat } = sim;
  if (!n) return;
  const r = Math.min(24, 8 + 2 * (n - 1));
  emit(sim, { type: 'proc', item: 'bell', x: boat.x, y: 0, z: boat.z, r });
  for (const m of [...sim.enemies] as Mob[]) {
    if (!targetable(m) || distTo(m, boat.x, boat.z) > r || blocked(sim.world, boat.x, boat.z, m.x, m.z)) continue;
    shove(m, boat.x, boat.z, 12);
    hurtEnemy(sim, d, m, d.damage * (1 + n), { coef: 0.5, chain: ['bell'], dx: 0, dz: 0 });
  }
}
