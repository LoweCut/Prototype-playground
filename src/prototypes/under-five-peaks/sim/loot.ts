/** What falls out of things: tables to drops, drops to the bag. */
import { T, W, type ItemId, type ModId, type TileId } from '../ids';
import type { Drop, Foe, Stack, State, Thing } from '../types';
import type { BossId, SmallFoe } from '../ids';
import { FOES } from '../data/foes';
import { ITEMS } from '../data/items';
import { BOSS_LOOT, CHEST_EXTRA, CHEST_FINDS, FOE_LOOT, GEAR, TIER_OF } from '../data/loot';
import { MODS } from '../data/mods';
import { DROPS } from '../data/tune';
import { fitsBag, give, hasCurio, isGear } from './bag';
import { heal } from './mind';

type Tier = 1 | 2 | 3 | 4;
const between = (s: State, a: number, b: number): number => a + Math.floor(s.random() * (b - a + 1));
function pickFrom<A>(s: State, list: readonly A[], weight: (a: A) => number): A | undefined {
  let total = 0; for (const a of list) total += weight(a);
  let r = s.random() * total; for (const a of list) if ((r -= weight(a)) < 0) return a;
  return list[list.length - 1];
}

// ---------------------------------------------------------------- making drops
function newDrop(s: State, x: number, y: number): Drop {
  const d: Drop = { id: s.nextId++, stack: null, will: 0, heal: 0, x, y, vx: (s.random() - 0.5) * 7, vy: 5 + s.random() * 5, age: 0, magnet: false };
  s.drops.push(d); return d;
}
export function spill(s: State, stack: Stack, x: number, y: number): Drop {
  // Rubble joins the heap it lands on, so a long dig doesn't leave hundreds of drops.
  if (!stack.mod && ITEMS[stack.id].stack > 1) for (const d of s.drops) if (d.stack?.id === stack.id && d.age >= 0 && !d.magnet && Math.abs(d.x - x) < 1.5 && Math.abs(d.y - y) < 1.5) { d.stack.n += stack.n; d.age = 0; return d; }
  const d = newDrop(s, x, y); d.stack = { ...stack }; return d;
}
export function spillWill(s: State, amount: number, x: number, y: number): void {
  amount = Math.round(amount);
  let pieces = Math.min(amount, amount < 10 ? 2 : amount < 60 ? 4 : 9);
  while (amount > 0 && pieces > 0) { const n = Math.ceil(amount / pieces); newDrop(s, x, y).will = n; amount -= n; pieces--; }
}
const spillHeal = (s: State, amount: number, x: number, y: number): void => { newDrop(s, x, y).heal = amount; };

/** Three pieces in five come with a prefix; luck takes it to three in four. */
export function rollMod(s: State, luck: number, on: 'weapon' | 'armour' = 'weapon'): ModId | undefined {
  if (s.random() > Math.min(0.75, 0.6 + luck * 0.15)) return undefined;
  const ids = (Object.keys(MODS) as ModId[]).filter(id => MODS[id].on === 'both' || MODS[id].on === on);
  return pickFrom(s, ids, id => (id === 'gilded' ? MODS[id].weight * (1 + luck * 2) : MODS[id].weight));
}
export function gearStack(s: State, id: ItemId): Stack {
  const kind = ITEMS[id].kind, mod = kind === 'weapon' || kind === 'armour' ? rollMod(s, s.hero.stats.luck, kind) : undefined;
  return mod ? { id, n: 1, mod } : { id, n: 1 };
}
/** Held at some time, or lying about where you could still pick it up. */
function known(s: State): Set<ItemId> {
  const out = new Set(s.bag.seen);
  for (const d of s.drops) if (d.stack) out.add(d.stack.id);
  for (const t of s.world.things.values()) if (t.loot) for (const v of t.loot) if (v) out.add(v.id);
  return out;
}
/** Something from a tier's gear, new to you if there's anything new left. */
export function rollGear(s: State, tier: Tier, likes: readonly ItemId[] = []): ItemId {
  const have = known(s), g = GEAR[tier];
  const all: ItemId[] = [...new Set<ItemId>([...likes, ...g.found, ...g.made, ...g.curios])], fresh = all.filter(id => !have.has(id));
  // With nothing new left, a second copy with another prefix. Second curios are no use to anyone.
  const pool = fresh.length ? fresh : all.filter(id => ITEMS[id].kind !== 'curio');
  return pickFrom(s, pool, id => (likes.includes(id) ? 4 : 1) * (g.found.includes(id) ? 3 : 1))!;
}

// ---------------------------------------------------------------- foes
export function dropFor(s: State, foe: Foe): void {
  const kind = foe.kind as SmallFoe, table = FOE_LOOT[kind]; if (!table) return;
  const x = foe.x, y = foe.y + foe.h * 0.5, h = s.hero, luck = h.stats.luck;
  if (foe.mind.summoned) { if (s.random() < 0.3) spillWill(s, 1, x, y); return; }
  spillWill(s, FOES[kind].will * (foe.elite ? 5 : 1) * (0.8 + s.random() * 0.4) * (1 + luck * 0.3), x, y);
  for (const [id, chance, min, max] of table.common) if (foe.elite || s.random() < chance * (1 + luck * 0.3)) spill(s, { id, n: between(s, min, max) * (foe.elite ? 2 : 1) }, x, y);
  if (s.random() < (h.health < h.maxHealth * 0.5 ? 0.3 : 0.08)) spillHeal(s, 8 + table.tier * 6, x, y);
  // The first frog always leaves its hat behind: the game's promise that what you beat is what you wear.
  if (kind === 'frog' && !known(s).has('rainkeeper.head')) { spill(s, { id: 'rainkeeper.head', n: 1 }, x, y); s.pity = 0; return; }
  if (kind === 'spiderling' && !foe.elite) return;
  s.pity++;
  if (!foe.elite && s.pity < DROPS.pity && s.random() >= DROPS.gear * (1 + luck)) return;
  s.pity = 0;
  const tier = Math.min(4, table.tier + (s.redMoon && table.tier === 1 && s.beaten.length ? 1 : 0)) as Tier;
  spill(s, gearStack(s, rollGear(s, tier, tier === table.tier ? table.likes : [])), x, y);
}
export function dropBoss(s: State, foe: Foe): void {
  const boss = foe.kind as BossId, b = BOSS_LOOT[boss], x = foe.x, y = foe.y + foe.h * 0.5; if (!b) return;
  spillWill(s, FOES[boss].will, x, y);
  for (const [id, n] of b.stuff) spill(s, { id, n }, x, y);
  for (let i = 0; i < 3; i++) spillHeal(s, 20, x, y);
  spill(s, gearStack(s, known(s).has(b.weapon) ? rollGear(s, b.tier) : b.weapon), x, y);
  for (let i = 0; i < b.pieces; i++) {
    const have = known(s), fresh = b.gear.filter(id => !have.has(id));
    spill(s, gearStack(s, pickFrom(s, fresh, () => 1) ?? rollGear(s, b.tier)), x, y);
  }
  for (const d of s.drops) if (d.x === x && d.y === y) { d.vx *= 1.8; d.vy += 5; }
  s.pity = 0;
}

// ---------------------------------------------------------------- the ground, and what stands on it
const TILE_DROP: Partial<Record<TileId, ItemId>> = {
  [T.dirt]: 'dirt', [T.grass]: 'dirt', [T.snow]: 'snow', [T.stone]: 'stone', [T.clay]: 'clay', [T.sand]: 'sand', [T.loess]: 'loess', [T.sandstone]: 'sand', [T.silkstone]: 'silkstone', [T.basalt]: 'basalt', [T.temple]: 'temple',
  [T.bronze]: 'bronzeore', [T.sunore]: 'sunoreraw', [T.jade]: 'jaderaw', [T.ember]: 'emberraw',
  [T.planks]: 'planks', [T.bamboo]: 'bamboo', [T.brick]: 'brick', [T.rooftile]: 'rooftile', [T.platform]: 'platform', [T.ice]: 'ice', [T.bone]: 'bones', [T.glowcap]: 'glowcap',
};
export function tileDrop(s: State, tile: number, x: number, y: number): void {
  if (tile === T.web) { if (s.random() < 0.15) spill(s, { id: 'silk', n: 1 }, x + 0.5, y + 0.5); return; }
  if (tile === T.bone && s.random() < 0.6) return;
  const id = TILE_DROP[tile as TileId]; if (id) spill(s, { id, n: 1 }, x + 0.5, y + 0.4);
}
const WALL_DROP: Record<number, ItemId> = { [W.planks]: 'wall.planks', [W.bamboo]: 'wall.bamboo', [W.brick]: 'wall.brick' };
export function wallDrop(s: State, wall: number, x: number, y: number): void { const id = WALL_DROP[wall]; if (id) spill(s, { id, n: 1 }, x + 0.5, y + 0.5); }

/** Call before taking the thing out of the world. */
export function thingDrop(s: State, t: Thing): void {
  const x = t.x + t.w / 2, y = t.y + Math.min(t.h / 2, 2), out = (id: ItemId, n: number) => { if (n > 0) spill(s, { id, n }, x, y); };
  const tier = TIER_OF[t.biome] ?? 1;
  switch (t.kind) {
    // A tree comes down along its length, so the wood lands in a line and not a heap.
    case 'tree': case 'bamboo':
      for (let i = 0; i < t.h; i += 2) spill(s, { id: t.kind === 'tree' ? 'wood' : 'bamboo', n: Math.min(2, t.h - i) }, x, t.y + i + 0.5);
      if (t.kind === 'bamboo') out('fibre', between(s, 2, 4)); else if (s.random() < 0.25) spill(s, { id: 'persimmon', n: 1 }, x, t.y + t.h - 1);
      return;
    case 'deadtree': out('wood', Math.max(3, Math.ceil(t.h * 0.7))); return;
    case 'pot': {
      const r = s.random();
      spillWill(s, between(s, 2, 5) * tier, x, y);
      if (s.hero.health < s.hero.maxHealth * 0.6 && r < 0.5) spillHeal(s, 12 + tier * 6, x, y);
      else if (r < 0.3) out('torch', between(s, 2, 4)); else if (r < 0.42) out('persimmon', 1); else if (r < 0.55) out('oil', between(s, 1, 3));
      else if (r < 0.6) out((['ironbrew', 'swiftbrew', 'nightbrew'] as const)[between(s, 0, 2)]!, 1);
      return;
    }
    case 'chest':
      if (!t.loot) fillChest(s, t); else out('chest', 1);
      for (const v of t.loot!) if (v) spill(s, v, x, y);
      t.loot = []; return;
    case 'peach': out('peach', 1); return;
    case 'cocoon': out('silk', between(s, 2, 4)); spillWill(s, between(s, 4, 9), x, y); return;
    case 'geode': out(s.random() < 0.6 ? 'emberraw' : 'jaderaw', between(s, 2, 4)); spillWill(s, between(s, 6, 14), x, y); return;
    case 'shrine': case 'altar': return;
    default: out(t.kind, 1);
  }
}
/** One thing worth the walk, and a few to use up. The chest nearest home holds the second jump. */
export function fillChest(s: State, t: Thing): void {
  const tier = TIER_OF[t.biome] ?? 1, have = known(s), home = s.world.spawn;
  let find: ItemId | undefined;
  if (!have.has('cloudpuff')) {
    let near = t, best = Infinity;
    for (const c of s.world.things.values()) if (c.kind === 'chest' && !c.loot) { const d = Math.hypot(c.x - home.x, c.y - home.y); if (d < best) { best = d; near = c; } }
    if (near === t || s.tally.chests >= 1) find = 'cloudpuff';   // whoever walked past the first one gets it from the second
  }
  find ??= pickFrom(s, CHEST_FINDS[tier].filter(id => !have.has(id)), () => 1) ?? rollGear(s, tier);
  const loot: (Stack | null)[] = [gearStack(s, find)];
  let n = 0;
  for (const [id, chance, min, max] of CHEST_EXTRA[tier]) if (n < 4 && s.random() < chance) { loot.push({ id, n: between(s, min, max) }); n++; }
  if (!n) loot.push({ id: 'torch', n: 8 });
  t.loot = loot;
}

// ---------------------------------------------------------------- lying about, then flying to you
const REST = 0.25;                                   // height of a drop's middle above the floor
const nagged = new WeakMap<State, number>();
export function stepDrops(s: State, dt: number): void {
  const h = s.hero, w = s.world, hx = h.x, hy = h.y + 1.2;
  const pull = DROPS.magnet * (hasCurio(s, 'lodestone') ? 3.2 : 1) * (s.bag.weapon.id === 'almsrattle' ? 1.6 : 1), dead = s.mode === 'dead';
  let keep = 0;
  for (let i = 0; i < s.drops.length; i++) {
    const d = s.drops[i]!;
    d.age += dt;
    const dx = hx - d.x, dy = hy - d.y, dist = Math.hypot(dx, dy);
    if (!d.magnet && d.age > 0.35 && !dead) {
      const wanted = d.heal ? h.health < h.maxHealth : true;
      if (wanted && dist < (d.stack ? pull : pull * 1.8)) {
        if (!d.stack || fitsBag(s, d.stack)) d.magnet = true;
        else if (dist < 1.5 && s.time - (nagged.get(s) ?? -9) > 4) { nagged.set(s, s.time); s.events.push({ type: 'full' }); }
      }
    }
    if (d.magnet) {
      // Homing, not physics: faster the longer it has been coming, and through walls, so nothing gets stuck.
      const v = Math.min(34, Math.hypot(d.vx, d.vy) * 0.98 + 70 * dt + 0.2);
      if (dead || dist > pull * 3 + 6) d.magnet = false;
      else if (dist < Math.max(0.7, v * dt)) { if (collect(s, d)) continue; d.magnet = false; d.age = -1; }
      else { d.vx = (dx / dist) * v; d.vy = (dy / dist) * v; d.x += d.vx * dt; d.y += d.vy * dt; }
    } else fall(s, d, dt);
    // Gear waits for you. Rubble doesn't.
    if (d.age > (d.stack ? 240 : 90) && !(d.stack && (isGear(d.stack.id) || ITEMS[d.stack.id].kind === 'summon' || d.stack.id === 'peach'))) continue;
    if (d.y < -4) continue;
    s.drops[keep++] = d;
  }
  s.drops.length = keep;

  function fall(_: State, d: Drop, t: number): void {
    const wet = w.inside(Math.floor(d.x), Math.floor(d.y)) && w.liquid[Math.floor(d.y) * w.w + Math.floor(d.x)]! > 3;
    if (w.solid(Math.floor(d.x), Math.floor(d.y))) { d.y += 6 * t; d.vx = d.vy = 0; return; }   // buried by a placed block: float out
    d.vy = Math.max(wet ? -2 : -26, d.vy - 40 * t);
    const nx = d.x + d.vx * t;
    if (w.solid(Math.floor(nx + Math.sign(d.vx) * 0.2), Math.floor(d.y))) d.vx *= -0.3; else d.x = nx;
    const ny = d.y + d.vy * t, fx = Math.floor(d.x), below = Math.floor(ny - REST);
    if (d.vy < 0 && (w.solid(fx, below) || (w.platform(fx, below) && d.y - REST >= below + 0.95))) {
      d.y = below + 1 + REST; d.vy = d.vy < -7 ? -d.vy * 0.35 : 0; d.vx *= 0.6;
    } else if (d.vy > 0 && w.solid(fx, Math.floor(ny + 0.2))) d.vy = 0;
    else d.y = ny;
  }
}
/** True if all of it went in. */
function collect(s: State, d: Drop): boolean {
  if (d.will) { s.hero.will += d.will; s.events.push({ type: 'will', amount: d.will }); return true; }
  if (d.heal) { heal(s, d.heal); return true; }
  if (!d.stack) return true;
  const n = d.stack.n, fresh = !s.bag.seen.has(d.stack.id), left = give(s, d.stack);
  if (left < n) s.events.push({ type: 'pickup', stack: { ...d.stack, n: n - left }, fresh, x: d.x, y: d.y });
  d.stack.n = left; return left === 0;
}
