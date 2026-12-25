/** The run around the sailing: clock, threat, dread, what floats past, money and what each place offers. */
import { FISH } from '../data/fish';
import { ITEM_LIST } from '../data/items';
import { GEAR_NAME, STAGES } from '../data/world';
import type { DayPhase, GameView, GearKind, GearOffer, ItemId, PhantomRock, Pickup, Poi, Rarity } from '../types';
import { throttle } from './boat';
import { hurtBoat, isOpen, resetCombat, startBoss } from './combat';
import type { Line } from './fishing';
import { autoStow, cargoOf, cheapest, growHold, removePiece, sizeOf, worth, type Catch } from './hold';
import { derive } from './items';
import { count, emit, pick, range, type Derived, type Sim } from './state';
import { buildPlace, stockSpots } from './world';

/** The sim plus what only this side of it needs. */
export interface Run extends Sim {
  prompt: GameView['prompt'];
  offers: GearOffer[];
  line: Line | null;
  /** Minutes that count toward the threat. */
  minutes: number;
  /** The free pick on first docking here has been taken. */
  greeted: boolean;
  bossPaid: boolean;
  /** Seconds at full dread, and until the next phantom rock. */
  dreadTick: number;
  phantomIn: number;
  /** The last arena: seconds in it, and since the sender died. */
  arenaTime: number;
  deadFor: number;
}

// ---------- Clock ----------

const DAY = 90, DUSK = 15, CYCLE = 150, DAWN = 6;

const price = (run: Run, base: number): number => Math.ceil(base * run.threat ** 1.1);
const threatAt = (run: Run) => (1 + 0.08 * run.minutes) * 1.15 ** run.world.index;

/** In the last arena it is always the same late hour, until the sender is dead: then the night runs out in seconds. */
function arenaHour(run: Run, seconds: number): void {
  if (!run.bossDead) Object.assign(run, { hour: 22, dark: 0.8, phase: 'night' });
  else if (run.phase === 'night' || run.hour >= 22 || run.hour < 8) {
    run.hour = Math.min(run.hour >= 22 ? 99 : 8, run.hour + seconds * 1.25) % 24;
    run.dark = Math.max(0, run.dark - seconds * 0.12);
    if (run.phase === 'night' && run.hour > 4 && run.hour < 12) { run.phase = 'dawn'; emit(run, { type: 'phase', phase: 'dawn' }); }
  }
}

/** Let `seconds` of clock pass: hour, light, threat, and fish going off. */
export function passClock(run: Run, d: Derived, seconds: number): void {
  run.clock += seconds;
  if (run.stage.id === 'return') return arenaHour(run, seconds);
  run.minutes += (seconds * d.threat) / 60;
  for (const p of run.hold.pieces) if (p.kind === 'fish') p.fresh = Math.max(0, p.fresh! - seconds / (CYCLE * 3));
  const t = run.clock % CYCLE;
  run.day = Math.floor(run.clock / CYCLE) + 1;
  run.hour = t < DAY ? 6 + (t / DAY) * 12 : t < DAY + DUSK ? 18 + ((t - DAY) / DUSK) * 2 : (20 + ((t - DAY - DUSK) / (CYCLE - DAY - DUSK)) * 10) % 24;
  run.dark = t < DAY ? 0 : t < DAY + DUSK ? (t - DAY) / DUSK : Math.min(1, (CYCLE - t) / DAWN);
  const phase: DayPhase = t < DAY ? 'day' : t < DAY + DUSK ? 'dusk' : t < CYCLE - DAWN ? 'night' : 'dawn';
  if (phase !== run.phase) {
    run.phase = phase;
    emit(run, { type: 'phase', phase });
    // The night's fish stay through dawn, until the sun is up.
    if (phase === 'day' || phase === 'dusk') stockSpots(run, run.line?.spot ?? null);
  }
  const before = Math.floor(run.threat);
  run.threat = threatAt(run);
  if (Math.floor(run.threat) > before) emit(run, { type: 'threat', level: Math.floor(run.threat) });
}
export const secondsToMorning = (run: Run): number => CYCLE - (run.clock % CYCLE);

/** Drifting with nothing going on costs almost no time, so you can look around. */
export function clockRate(run: Run): number {
  const { boat } = run;
  run.clockRunning = run.stage.id === 'return' || run.mode === 'fishing' || run.ring.phase === 'charging' || throttle(run) > 0.05 || Math.hypot(boat.vx, boat.vz) > 2
    || run.enemies.some((e) => !e.phantom && ['chase', 'windup', 'attack', 'attached'].includes(e.state) && Math.hypot(e.x - boat.x, e.z - boat.z) < 35);
  return run.clockRunning ? 1 : 0.12;
}

// ---------- Dread ----------

/** Share of the dark that gets in, by lamp: none, jam jar, fog lamp, bridge light. */
const LAMP_DREAD = [1, 0.6, 0.48, 0.38] as const;
const band = (dread: number) => Math.min(3, Math.floor(dread / 25)) as 0 | 1 | 2 | 3;

export function changeDread(run: Run, by: number): void {
  const before = band(run.dread);
  run.dread = Math.max(0, Math.min(100, run.dread + by));
  const now = band(run.dread);
  if (now !== before) emit(run, { type: 'dread', band: now, up: now > before });
}
export function stepDread(run: Run, d: Derived, dt: number): void {
  const { boat, world } = run, dock = run.pois.find((p) => p.kind === 'dock'), tier = d.lamp < 14 ? 0 : d.lamp < 20 ? 1 : d.lamp < 27 ? 2 : 3;
  // Nothing to dread in the last arena: you can see what it is.
  if (world.stage === 'return') changeDread(run, -run.dread);
  else if (Math.hypot(boat.x, boat.z) > world.radius) changeDread(run, 9 * d.dread * dt);
  else if (dock && run.ring.phase !== 'charging' && Math.hypot(dock.x - boat.x, dock.z - boat.z) < 13) changeDread(run, -12 * dt);
  else if (run.dark > 0.3) changeDread(run, 1.6 * run.dark * LAMP_DREAD[tier] * (1 + 0.1 * world.index) * d.dread * run.clockDt);
  else changeDread(run, -3 * dt);
  run.dreadTick = run.dread >= 100 ? run.dreadTick + dt : 0;
  if (run.dreadTick >= 1) {
    run.dreadTick = 0;
    hurtBoat(run, boat.maxHull * 0.03, 'dread', 0, 0);
  }
}

/** Rocks on the way out, dissolving. */
const fading = new WeakSet<PhantomRock>();
export function stepPhantomRocks(run: Run, dt: number): void {
  const { boat, phantomRocks: rocks } = run, night = run.dark > 0.5 && run.dread >= 25, speed = Math.hypot(boat.vx, boat.vz);
  run.phantomIn -= dt;
  if (night && speed > 4 && run.phantomIn <= 0 && rocks.length < 3 + band(run.dread)) {
    run.phantomIn = range(run, 1.5, 3.5) / band(run.dread);
    const ux = boat.vx / speed, uz = boat.vz / speed, ahead = range(run, 24, 36), side = range(run, -9, 9), r = range(run, 1.2, 2.3);
    const x = boat.x + ux * ahead + uz * side, z = boat.z + uz * ahead - ux * side, far = (p: { x: number; z: number }, d: number) => Math.hypot(p.x - x, p.z - z) > d;
    if (isOpen(run.world, x, z, r + 4) && run.pois.every((p) => far(p, 14)) && run.spots.every((s) => !s.up || far(s, 8)) && rocks.every((p) => far(p, 9))) rocks.push({ id: run.nextId++, x, z, r, real: false, fade: 0 });
  }
  for (const p of rocks) {
    const dist = Math.hypot(p.x - boat.x, p.z - boat.z);
    p.real = run.dread >= 75 && !fading.has(p) && (p.real || dist > p.r + 2.5);
    if (!fading.has(p) && (!night || dist > 70 || (!p.real && boat.lampOn && dist < boat.lamp / 2 + p.r))) {
      fading.add(p);
      if (dist < 40) emit(run, { type: 'phantom', x: p.x, z: p.z });
    }
    p.fade = Math.max(0, Math.min(1, p.fade + (fading.has(p) ? -dt / 0.5 : dt / 0.8)));
  }
  if (rocks.some((p) => fading.has(p) && p.fade <= 0)) run.phantomRocks = rocks.filter((p) => !fading.has(p) || p.fade > 0);
}

// ---------- Afloat ----------

export function stepPickups(run: Run, dt: number): void {
  const { boat, hold } = run;
  run.pickups = run.pickups.filter((p) => {
    if ((p.left -= dt) <= 0) return false;
    // Cargo that just went over the side takes a moment to come within reach.
    if (p.kind === 'cargo' && (p.left > 8.8 || hold.pending || run.mode !== 'sail')) return true;
    const dx = boat.x - p.x, dz = boat.z - p.z, dist = Math.hypot(dx, dz);
    if (dist > 6) return true;
    const go = Math.min(1, ((8 + 14 * (1 - dist / 6)) * dt) / (dist || 1));
    p.x += dx * go;
    p.z += dz * go;
    if (dist > 1.6) return true;
    takePickup(run, p);
    return false;
  });
}
function takePickup(run: Run, p: Pickup): void {
  emit(run, { type: 'pickup', kind: p.kind, value: p.value });
  if (p.kind === 'scrip') earn(run, p.value);
  else if (p.kind === 'item') giveItem(run, p.item!);
  else {
    run.hold.pending = cargoOf(p) ?? null;
    if (run.hold.pending && !autoStow(run)) run.mode = 'stow';
  }
}

// ---------- Money and freight ----------

export function earn(run: Run, scrip: number): void {
  run.scrip += scrip;
  run.stats.scrip += scrip;
}
/** The fish themselves get dearer place by place, faster than pods do; this keeps the two in step. */
const STAGE_PRICE = [0.75, 0.55, 0.45, 0.38, 0.38] as const;
export const salePrice = (run: Run, d: Derived, p: Catch): number => (p.kind === 'fish' ? Math.max(1, Math.round(worth(p) * d.sell * STAGE_PRICE[run.world.index]!)) : 0);

export function giveItem(run: Run, item: ItemId): void {
  run.items.set(item, count(run, item) + 1);
  emit(run, { type: 'item', item, count: count(run, item), x: run.boat.x, z: run.boat.z });
}
const ofRarity = (run: Run, rarity: Rarity): ItemId => pick(run, ITEM_LIST.filter((i) => i.rarity === rarity)).id;
/** Odds in percent for uncommon and rare; the rest is common. */
function roll(run: Run, uncommon: number, rare: number): ItemId {
  const r = run.rng() * 100;
  return ofRarity(run, r < rare ? 'rare' : r < rare + uncommon ? 'uncommon' : 'common');
}
export function offerChoice(run: Run): void {
  const list = new Set<ItemId>();
  while (list.size < 2) list.add(ofRarity(run, 'common'));
  const choice = [...list];
  choice.splice(Math.floor(run.rng() * 3), 0, ofRarity(run, 'uncommon'));
  run.choice = choice;
  run.mode = 'choice';
}

const POD = 32, BIGPOD = POD * 2.4, GEAR_COST = [0, 0, 40, 95] as const;
const GEAR_TEXT: Record<GearKind, readonly [string, string]> = {
  engine: ['12% faster', '12% faster again'], rod: ['Reels 25% faster', 'Reels 25% faster again'],
  lamp: ['Lights 20 m, less dread', 'Lights 27 m, least dread'], gun: ['Hits harder, fires faster', 'Harder and faster again'],
};
/** Hull and hold follow the items; prices follow the threat. */
export function refresh(run: Run, d: Derived): void {
  const { boat, hold } = run, holes = hold.cells.filter((c) => c === 'broken').length;
  if (d.maxHull !== boat.maxHull) {
    boat.hull = Math.min(d.maxHull, boat.hull + Math.max(0, d.maxHull - boat.maxHull));
    boat.maxHull = d.maxHull;
  }
  growHold(hold, d.cells);
  boat.lamp = d.lamp;
  boat.lampOn = run.dark > 0.3;
  for (const p of run.pois) p.cost = p.kind === 'pod' ? price(run, POD) : p.kind === 'bigpod' ? price(run, BIGPOD) : 0;
  run.repairCost = price(run, (1 - boat.hull / boat.maxHull) * 24 + holes * 7);
  if (run.mode === 'dock') {
    run.offers = hold.pieces.filter((p) => p.kind === 'gear' && p.tier! < 3).map((p) => {
      const tier = p.tier! + 1;
      return { gear: p.gear!, tier, cost: price(run, GEAR_COST[tier]!), text: `${GEAR_NAME[p.gear!][tier - 1]}: ${GEAR_TEXT[p.gear!][tier - 2]}` };
    });
  }
  run.prompt = run.mode === 'sail' ? findPrompt(run) : null;
}

// ---------- Places ----------

const REACH: Record<Poi['kind'], number> = { dock: 7, pod: 6, bigpod: 6.5, wreck: 6, shrine: 6, ring: 8 };

function findPrompt(run: Run): GameView['prompt'] {
  const { boat, ring } = run;
  let best: GameView['prompt'] = null, nearest = Infinity;
  const offer = (at: { id: number; x: number; z: number }, reach: number, kind: 'spot' | Poi['kind'], text: () => string, cost = 0, can = true) => {
    const dist = Math.hypot(at.x - boat.x, at.z - boat.z);
    if (dist >= reach || dist >= nearest) return;
    nearest = dist;
    best = { text: text(), cost, affordable: can && run.scrip >= cost, kind, id: at.id };
  };
  for (const s of run.spots) if (s.up && s.stock > 0) offer(s, 6, 'spot', () => `Fish: ${s.aberrant ? 'something strange' : FISH[s.fish].name}`);
  for (const p of run.pois) {
    const at = (text: () => string, can = true) => offer(p, REACH[p.kind], p.kind, text, p.cost, can);
    if (p.used) continue;
    if (p.kind === 'dock') at(() => 'Dock', ring.phase !== 'charging');
    else if (p.kind === 'pod') at(() => 'Open pod');
    else if (p.kind === 'bigpod') at(() => 'Open large pod');
    else if (p.kind === 'wreck') at(() => 'Search the wreck');
    else if (p.kind === 'shrine') at(() => `Give ${Math.round(boat.hull / 4)} hull for a cursed parcel`);
    else if (ring.phase === 'cold') at(() => `Feed the Lift a fish (${ring.fed} of ${ring.need})`, !!cheapest(run));
    else if (ring.phase === 'open') at(() => (run.world.stage === 'return' ? 'Take the Lift home' : run.world.stage === 'quiet' ? 'Take the Lift down' : 'Take the Lift'));
  }
  return best;
}

/** Things done on the spot. Docking, fishing and leaving are the game's. */
export function openPoi(run: Run, poi: Poi): void {
  const { boat, ring } = run, used = () => emit(run, { type: 'poi', kind: poi.kind, id: poi.id, x: poi.x, z: poi.z });
  if (poi.kind === 'ring') {
    const fish = cheapest(run)!;
    removePiece(run.hold, fish);
    ring.fed = Math.min(ring.need, ring.fed + sizeOf(fish) * (fish.aberrant ? 2 : 1));
    used();
    if (ring.fed < ring.need) return;
    ring.phase = 'charging';
    emit(run, { type: 'ring', phase: 'charging' });
    startBoss(run);
    return;
  }
  poi.used = true;
  used();
  if (poi.kind === 'shrine') {
    boat.hull = Math.max(1, boat.hull * 0.75);
    giveItem(run, ofRarity(run, 'cursed'));
  } else {
    run.scrip -= poi.cost;
    giveItem(run, poi.kind === 'pod' ? roll(run, 22, 3) : roll(run, 50, 15));
  }
}
export function lootWreck(run: Run, poi: Poi): void {
  poi.used = true;
  emit(run, { type: 'poi', kind: 'wreck', id: poi.id, x: poi.x, z: poi.z });
  if (run.rng() < 0.5) return giveItem(run, roll(run, 27, 3));
  const value = price(run, range(run, 16, 26));
  emit(run, { type: 'pickup', kind: 'scrip', value });
  earn(run, value);
}

/** The last arena: a breath, then the sender. When it's dead, dawn, and the Lift comes up. */
function stepArena(run: Run, dt: number): void {
  const before = run.arenaTime;
  run.arenaTime += dt;
  if (before < 3.5 && run.arenaTime >= 3.5) {
    startBoss(run);
    // Something that size takes its time.
    run.enemies.at(-1)!.dur = 3;
  }
  // As it rises it shoulders the boat out of the way, rather than all at once when it's up.
  const up = run.enemies.find((e) => e.kind === 'sender' && e.state === 'arrive'), { boat } = run;
  if (up) {
    const far = Math.hypot(boat.x - up.x, boat.z - up.z), ux = far ? (boat.x - up.x) / far : 0, uz = far ? (boat.z - up.z) / far : -1;
    if (far < up.r + 1) { boat.x += ux * 14 * dt; boat.z += uz * 14 * dt; }
  }
  if (!run.bossDead) { run.deadFor = 0; return; }
  run.deadFor += dt;
  if (run.deadFor < 7) return;
  run.ring.phase = 'open';
  emit(run, { type: 'ring', phase: 'open' });
}

export function stepRing(run: Run, dt: number): void {
  const { ring, boat } = run, poi = run.pois.find((p) => p.kind === 'ring')!;
  if (ring.phase === 'sunk') return stepArena(run, dt);
  if (ring.phase !== 'charging') return;
  if (Math.hypot(poi.x - boat.x, poi.z - boat.z) < ring.radius) ring.charge = Math.min(1, ring.charge + dt / 45);
  if (run.bossDead && !run.bossPaid) {
    run.bossPaid = true;
    run.pickups.push({ id: run.nextId++, kind: 'item', x: poi.x, z: poi.z, value: 0, left: 600, item: ofRarity(run, run.rng() < 0.2 + 0.2 * run.world.index ? 'rare' : 'uncommon') });
  }
  if (ring.charge < 1 || !run.bossDead) return;
  ring.phase = 'open';
  emit(run, { type: 'ring', phase: 'open' });
}

/** Build stage `index` and put the boat at its dock. */
export function enterStage(run: Run, index: number): void {
  const { world, pois } = buildPlace(run.seed, index, () => run.nextId++), dock = pois.find((p) => p.kind === 'dock') ?? { x: 0, z: -46, heading: 0 };
  Object.assign(run, { world, pois, stage: STAGES[index]!, spots: [], pickups: [], phantomRocks: [], line: null, minigame: null, greeted: false, bossPaid: false, phantomIn: 3, mode: 'sail' });
  run.ring = { phase: 'cold', fed: 0, need: 8 + index, charge: 0, radius: 26 };
  Object.assign(run.boat, { x: dock.x + Math.sin(dock.heading) * 4, z: dock.z + Math.cos(dock.heading) * 4, vx: 0, vz: 0, heading: dock.heading, turn: 0, speed: 0, heat: 0, overheated: false, boosting: false, docked: false, boarders: 0 });
  if (world.stage === 'return') Object.assign(run, { ring: { phase: 'sunk', fed: 0, need: 0, charge: 0, radius: 26 }, arenaTime: 0, deadFor: 0 });
  run.threat = threatAt(run);
  stockSpots(run, null);
  resetCombat(run);
  emit(run, { type: 'stage', stage: world.stage, index });
  refresh(run, derive(run));
  if (world.stage !== 'return') return;
  // The way down mends everything: what's below is fought whole.
  run.boat.hull = run.boat.maxHull;
  run.hold.cells = run.hold.cells.map((c) => (c === 'broken' ? 'open' : c));
  run.dread = 0;
  refresh(run, derive(run));
}
