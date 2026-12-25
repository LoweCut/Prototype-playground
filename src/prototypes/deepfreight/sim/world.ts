/** Builds a place from a seed: land, rocks, where the freight fell and where the fish are. */
import { FISH_LIST } from '../data/fish';
import { STAGES } from '../data/world';
import type { Circle, Island, Poi, PoiKind, Spot, World } from '../types';
import { mulberry, type Sim } from './state';

const RADIUS = 150;
/** Clear water between any two separate bodies. */
const CHANNEL = 9;
const SPOTS_UP = 11;

type Rng = () => number;
/** Islands besides the dock's own, by stage, most important first. */
const KINDS: readonly (readonly Island['kind'][])[] = [
  ['land', 'land', 'wreck', 'reef', 'land', 'land', 'reef', 'wreck'],
  ['spire', 'spire', 'wreck', 'spire', 'land', 'spire', 'spire', 'spire', 'reef', 'spire'],
  ['land', 'reef', 'wreck', 'spire', 'land', 'reef', 'land', 'spire'],
  ['wreck', 'spire', 'reef', 'wreck', 'land', 'spire', 'wreck', 'reef', 'spire'],
];
const HEIGHT: Record<Island['kind'], readonly [number, number]> = { land: [4, 9], spire: [15, 27], reef: [0.8, 1.6], wreck: [6, 11] };

function lobesFor(kind: Island['kind'], x: number, z: number, rng: Rng): Circle[] {
  const r = (a: number, b: number) => a + rng() * (b - a);
  const lobes: Circle[] = [];
  let a = r(0, Math.PI * 2);
  if (kind === 'land') {
    const main = r(9, 13), n = 2 + Math.floor(rng() * 3);
    lobes.push({ x, z, r: main });
    for (let i = 0; i < n; i++, a += r(1.2, 2.2)) {
      const lr = r(5, 8.5), d = main + lr * r(0.1, 0.5);
      lobes.push({ x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, r: lr });
    }
  } else if (kind === 'spire') {
    lobes.push({ x, z, r: r(4.5, 7) });
    if (rng() < 0.5) lobes.push({ x: x + Math.sin(a) * 6.5, z: z + Math.cos(a) * 6.5, r: r(2.8, 4) });
  } else {
    // Reefs curl; wrecks lie straight.
    const n = kind === 'reef' ? 3 + Math.floor(rng() * 3) : 3;
    let lx = x, lz = z;
    for (let i = 0; i < n; i++) {
      lobes.push({ x: lx, z: lz, r: kind === 'reef' ? r(2.8, 4.4) : i === 1 ? 4.2 : 3.4 });
      if (kind === 'reef') a += r(-0.7, 0.7);
      lx += Math.sin(a) * 4.8;
      lz += Math.cos(a) * 4.8;
    }
  }
  return lobes;
}

/** Gap from a circle to the nearest of `solids`; negative if they overlap. */
const gap = (c: Circle, solids: readonly Circle[]): number => solids.reduce((m, s) => Math.min(m, Math.hypot(s.x - c.x, s.z - c.z) - s.r - c.r), Infinity);
export const solidsOf = (w: World): Circle[] => [...w.rocks, ...w.islands.flatMap((i) => i.lobes)];

export interface Place { world: World; pois: Poi[] }

/** The last arena: open water, a few pillars to hide behind, and the Lift under the middle. */
function arena(seed: number, index: number, newId: () => number): Place {
  // At 30 degrees and every 60 after, give or take 3: never one between where you come in (south) and the middle.
  const rng = mulberry(seed), rocks: Circle[] = [], turn = Math.PI / 6 + (rng() - 0.5) * 0.1;
  for (let i = 0; i < 6; i++) { const a = turn + (i / 6) * Math.PI * 2; rocks.push({ x: Math.sin(a) * 33, z: Math.cos(a) * 33, r: 3.2 }); }
  return { world: { stage: 'return', index, seed, radius: 62, islands: [], rocks, vents: [] }, pois: [{ id: newId(), kind: 'ring', x: 0, z: 0, heading: 0, cost: 0, used: false }] };
}

export function buildPlace(seed: number, index: number, newId: () => number): Place {
  if (STAGES[index]!.id === 'return') return arena(seed, index, newId);
  for (let attempt = 0; ; attempt++) {
    const place = tryPlace((seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(attempt, 0x85ebca6b)) >>> 0, index, newId);
    if (place) return place;
  }
}

function tryPlace(seed: number, index: number, newId: () => number): Place | null {
  const rng = mulberry(seed), r = (a: number, b: number) => a + rng() * (b - a);
  const at = (a: number, d: number) => ({ x: Math.sin(a) * d, z: Math.cos(a) * d });
  const bearing = r(0, Math.PI * 2), dock = at(bearing, 98), ring = at(bearing + Math.PI + r(-0.25, 0.25), 102);
  const islands: Island[] = [], land: Circle[] = [];
  const addIsland = (kind: Island['kind'], lobes: Circle[]) => {
    islands.push({ id: newId(), kind, lobes, seed: Math.floor(rng() * 1e9), height: r(...HEIGHT[kind]) });
    land.push(...lobes);
  };

  // The dock's island lies behind it, toward the edge. The jetty runs about 8 m back to the shore.
  const home = lobesFor('land', 0, 0, rng), shift = at(bearing, 98 + 8 + home[0]!.r);
  for (const l of home) { l.x += shift.x; l.z += shift.z; }
  const jetty = gap({ ...dock, r: 0 }, home);
  if (jetty < 6.5 || home.some((l) => Math.hypot(l.x, l.z) + l.r > RADIUS + 8)) return null;
  addIsland('land', home);

  for (const kind of KINDS[index]!) {
    for (let t = 0; t < 60; t++) {
      const p = at(r(0, Math.PI * 2), Math.sqrt(rng()) * (RADIUS - 18)), lobes = lobesFor(kind, p.x, p.z, rng);
      if (lobes.some((l) => Math.hypot(l.x, l.z) + l.r > RADIUS - 4 || Math.hypot(l.x - ring.x, l.z - ring.z) < l.r + 28 || Math.hypot(l.x - dock.x, l.z - dock.z) < l.r + 22 || gap(l, land) < CHANNEL + 5)) continue;
      addIsland(kind, lobes);
      break;
    }
  }
  if (islands.length < 7) return null;

  // Cover around the Lift: her inhale and the big laser are dodged behind these.
  const rocks: Circle[] = [], solid = [...land];
  const addRock = (c: Circle) => { rocks.push(c); solid.push(c); };
  const turn = r(0, 6);
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2 + r(-0.12, 0.12), d = r(16.5, 19);
    addRock({ x: ring.x + Math.sin(a) * d, z: ring.z + Math.cos(a) * d, r: r(2.1, 2.8) });
  }
  const total = 24 + Math.floor(rng() * 14);
  for (let t = 0; t < 600 && rocks.length < total; t++) {
    // Half break off a shore, the rest stand alone, sometimes as a pair.
    const shore = rng() < 0.45 ? land[Math.floor(rng() * land.length)]! : null, size = r(0.9, 2.3), a = r(0, Math.PI * 2);
    const p = shore ? { x: shore.x + Math.sin(a) * (shore.r + size * 0.5), z: shore.z + Math.cos(a) * (shore.r + size * 0.5) } : at(a, Math.sqrt(rng()) * (RADIUS - 6));
    const c: Circle = { ...p, r: size }, own = shore ? islands.find((i) => i.lobes.includes(shore))!.lobes : [];
    if (Math.hypot(c.x - dock.x, c.z - dock.z) < 14 || Math.hypot(c.x - ring.x, c.z - ring.z) < 28) continue;
    // A rock on a shore keeps the channel to everything that isn't that shore.
    if (gap(c, solid.filter((s) => !own.includes(s))) < CHANNEL || (shore && gap(c, own) < -size * 1.2)) continue;
    addRock(c);
    const b = r(0, Math.PI * 2), mate: Circle = { x: c.x + Math.sin(b) * size * 1.5, z: c.z + Math.cos(b) * size * 1.5, r: size * r(0.5, 0.8) };
    if (!shore && rng() < 0.4 && gap(mate, solid.filter((s) => s !== c)) >= CHANNEL) addRock(mate);
  }

  const pois: Poi[] = [];
  const add = (kind: PoiKind, x: number, z: number, heading: number) => pois.push({ id: newId(), kind, x, z, heading, cost: 0, used: false });
  add('dock', dock.x, dock.z, bearing + Math.PI);
  add('ring', ring.x, ring.z, bearing + Math.PI);

  const vents: Circle[] = [];
  for (let t = 0; index === 2 && t < 300 && vents.length < 7; t++) {
    const v: Circle = { ...at(r(0, Math.PI * 2), Math.sqrt(rng()) * (RADIUS - 15)), r: r(3.5, 5) };
    if (gap(v, solid) > 2.5 && gap(v, vents) > 18 && pois.every((p) => Math.hypot(p.x - v.x, p.z - v.z) > 22)) vents.push(v);
  }
  const clear = (c: Circle) => Math.hypot(c.x, c.z) < RADIUS - 8 && gap(c, solid) > 4 && gap(c, vents) > 4 && pois.every((p) => Math.hypot(p.x - c.x, p.z - c.z) > (p.kind === 'ring' ? 32 : 20));
  /** Afloat off a shore, one of these kinds if possible, `min` to `max` metres from the dock. */
  const wash = (kind: PoiKind, on: readonly Island['kind'][], min: number, max: number) => {
    for (let t = 0; t < 400; t++) {
      const shores = t < 200 ? islands.filter((i) => on.includes(i.kind)) : islands, isle = shores[Math.floor(rng() * shores.length)];
      const lobe = isle?.lobes[Math.floor(rng() * isle.lobes.length)], a = r(0, Math.PI * 2);
      const p = lobe && t < 300 ? { x: lobe.x + Math.sin(a) * (lobe.r + 4.5), z: lobe.z + Math.cos(a) * (lobe.r + 4.5) } : at(a, Math.sqrt(rng()) * (RADIUS - 12));
      const d = Math.hypot(p.x - dock.x, p.z - dock.z);
      if (d < min || (t < 350 && d > max) || !clear({ ...p, r: 0 })) continue;
      return add(kind, p.x, p.z, a);
    }
  };
  const pods = 5 + (rng() < 0.5 ? 1 : 0), wrecks = 2 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < pods; i++) wash('pod', ['land', 'reef', 'spire', 'wreck'], 24, i < 2 ? 90 : 260);
  wash('bigpod', ['land', 'reef', 'spire', 'wreck'], 90, 260);
  for (let i = 0; i < wrecks; i++) wash('wreck', ['wreck', 'reef'], 30, 260);
  wash('shrine', ['spire', 'reef'], 60, 260);
  if (pois.length < 4 + pods + wrecks) return null;

  const world: World = { stage: STAGES[index]!.id, index, seed, radius: RADIUS, islands, rocks, vents };
  const open = flood(world, dock.x, dock.z);
  return pois.every((p) => open(p.x, p.z)) ? { world, pois } : null;
}

/** Which water a boat can reach from a point: a fill on a 2 m grid with a boat's width of margin. */
export function flood(world: World, fromX: number, fromZ: number): (x: number, z: number) => boolean {
  const step = 2, half = Math.ceil(world.radius / step), n = half * 2 + 1, seen = new Uint8Array(n * n);
  for (const s of solidsOf(world)) {
    const pad = s.r + 1.5, from = (v: number) => Math.max(0, Math.ceil((v - pad) / step) + half), to = (v: number) => Math.min(n - 1, Math.floor((v + pad) / step) + half);
    for (let i = from(s.x); i <= to(s.x); i++) for (let j = from(s.z); j <= to(s.z); j++) if (Math.hypot((i - half) * step - s.x, (j - half) * step - s.z) < pad) seen[j * n + i] = 2;
  }
  const key = (x: number, z: number) => (Math.round(z / step) + half) * n + Math.round(x / step) + half;
  const queue = [key(fromX, fromZ)];
  seen[queue[0]!] = 1;
  while (queue.length) {
    const k = queue.pop()!, i = k % n, j = (k - i) / n;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n || seen[b * n + a] || Math.hypot(a - half, b - half) * step > world.radius) continue;
      seen[b * n + a] = 1;
      queue.push(b * n + a);
    }
  }
  return (x, z) => seen[key(x, z)] === 1;
}

/**
 * Bring the spots into line with the hour: day fish sink at dusk, night fish at dawn, and new spots come up
 * until there are enough. `keep` is the one being fished. Sunk spots are forgotten at the change after.
 */
export function stockSpots(sim: Sim, keep: Spot | null): void {
  if (sim.stage.id === 'return') return;
  const night = sim.phase === 'dusk' || sim.phase === 'night', wrong = night ? 'day' : 'night';
  const defs = FISH_LIST.filter((f) => f.stage === sim.stage.id), pool = defs.filter((f) => f.when !== wrong);
  sim.spots = sim.spots.filter((s) => s === keep || (s.up && s.stock > 0));
  for (const s of sim.spots) if (s !== keep && !pool.some((f) => f.id === s.fish)) s.up = false;
  const dock = sim.pois.find((p) => p.kind === 'dock')!, solid = solidsOf(sim.world), out = sim.world.radius - 10;
  const isNear = (x: number, z: number) => Math.hypot(x - dock.x, z - dock.z) < 80;
  let near = sim.spots.filter((s) => s.up && isNear(s.x, s.z)).length, up = sim.spots.filter((s) => s.up).length;
  for (let t = 0; t < 2000 && up < SPOTS_UP; t++) {
    const close = near < 5 && t < 1200, a = sim.rng() * Math.PI * 2, d = close ? 24 + sim.rng() * 56 : Math.sqrt(sim.rng()) * out;
    const x = (close ? dock.x : 0) + Math.sin(a) * d, z = (close ? dock.z : 0) + Math.cos(a) * d;
    if (Math.hypot(x, z) > out || (!close && isNear(x, z)) || gap({ x, z, r: 0 }, solid) < 3.5 || gap({ x, z, r: 0 }, sim.world.vents) < 3) continue;
    if (sim.pois.some((p) => Math.hypot(p.x - x, p.z - z) < 14) || sim.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 16)) continue;
    // The dear ones live further out.
    const weights = pool.map((f) => (f.value / pool[0]!.value) ** (close ? -0.35 : 0.35));
    let roll = sim.rng() * weights.reduce((m, w) => m + w, 0);
    const fish = pool.find((_, i) => (roll -= weights[i]!) <= 0) ?? pool[0]!, aberrant = sim.rng() < (night ? 0.15 : 0.04);
    sim.spots.push({ id: sim.nextId++, x, z, fish: fish.id, aberrant, stock: aberrant ? 2 : 2 + Math.floor(sim.rng() * 3), up: true });
    up++;
    if (close) near++;
  }
}
