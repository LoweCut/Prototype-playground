/** One string that holds a whole game. Layers are run-length coded, things are tuples, and anything short-lived is dropped. */
import type { BiomeId, ItemId, ThingKind } from '../ids';
import type { Bag, Drop, Hero, Npc, Stack, State, Thing } from '../types';
import { ITEMS } from '../data/items';
import { newNpc, memory, remember } from './town';
import { HOTBAR, isGear, refresh } from './bag';
import { spill } from './loot';
import { World } from './grid';

/** 2: the mountain's size is stored, and picks are belt items. 1 (400 wide, `bag.pick`) still loads. */
const VERSION = 2;
const V1_SIZE = { w: 400, h: 230 };
const BIOMES: BiomeId[] = ['grove', 'snow', 'dunes', 'roots', 'loess', 'silk', 'kiln'];

// ---------------------------------------------------------------- bytes
/** Value in the low 5 bits, run length in the top 3; 7 means a varint of the rest follows. Values must be under 32. */
export function pack5(a: Uint8Array): string {
  const out: number[] = [];
  for (let i = 0; i < a.length;) {
    const v = a[i]! & 31; let n = 1; while (i + n < a.length && (a[i + n]! & 31) === v) n++;
    i += n;
    if (n < 8) out.push(v | ((n - 1) << 5));
    else { out.push(v | 224); let r = n - 8; while (r > 127) { out.push((r & 127) | 128); r >>= 7; } out.push(r); }
  }
  let text = '';
  for (let i = 0; i < out.length; i += 4096) text += String.fromCharCode(...out.slice(i, i + 4096));
  return btoa(text);
}
export function unpack5(text: string, into: Uint8Array): void {
  const b = atob(text); let at = 0;
  for (let i = 0; i < b.length; i++) {
    const c = b.charCodeAt(i), v = c & 31; let n = (c >> 5) + 1;
    if (n === 8) { let shift = 0, r = 0, k; do { k = b.charCodeAt(++i); r |= (k & 127) << shift; shift += 7; } while (k & 128); n = 8 + r; }
    if (at + n > into.length) throw new Error('bad layer');
    into.fill(v, at, at + n); at += n;
  }
  if (at !== into.length) throw new Error('short layer');
}
/** The map keeps a byte a tile: how well lit it was. Eight steps are enough. */
const dim = (a: Uint8Array, high: number): Uint8Array => a.map(v => (high <= 31 ? v : v ? Math.max(1, v >> 3) : 0));

type ThingRow = [id: number, kind: ThingKind, x: number, y: number, w: number, h: number, hp: number, variant: number, open: 0 | 1, biome: number, loot?: (Stack | null)[] | 0, power?: Thing['power']];
interface Saved {
  v: number; w?: number; h?: number; seed: number; time: number; clock: number; day: number; night: boolean; redMoon: boolean; nextId: number;
  tiles: string; walls: string; liquid: string; liquidKind: string; seen: string; seenHigh: boolean; surface: number[];
  spawn: State['world']['spawn']; marks: State['world']['marks']; things: ThingRow[];
  hero: Omit<Hero, 'length' | 'action' | 'target' | 'buffs'> & { buffs: Hero['buffs'] }; bag: Omit<Bag, 'seen'> & { seen: ItemId[] };
  npcs: Pick<Npc, 'id' | 'x' | 'y' | 'home'>[]; drops: { x: number; y: number; stack: Stack }[];
  biome: BiomeId; beaten: State['beaten']; goalsDone: string[]; offer: State['offer'];
  tally: State['tally']; pity: number; kills: State['kills']; talk: ReturnType<typeof memory>;
}
const round = (v: number): number => Math.round(v * 100) / 100;

export function pack(s: State): string {
  const w = s.world, { action: _a, target: _t, length: _l, ...hero } = s.hero;
  let high = 0; for (const v of s.seen) if (v > high) high = v;
  const o: Saved = {
    v: VERSION, w: w.w, h: w.h, seed: s.seed, time: round(s.time), clock: s.clock, day: s.day, night: s.night, redMoon: s.redMoon, nextId: s.nextId,
    tiles: pack5(w.tiles), walls: pack5(w.walls), liquid: pack5(w.liquid), liquidKind: pack5(w.liquidKind), seen: pack5(dim(s.seen, high)), seenHigh: high > 31,
    surface: [...w.surface], spawn: w.spawn, marks: w.marks,
    things: [...w.things.values()].map(t => { const row: ThingRow = [t.id, t.kind, t.x, t.y, t.w, t.h, round(t.hp), t.variant, t.open && t.kind !== 'chest' ? 1 : 0, BIOMES.indexOf(t.biome)]; if (t.loot || t.power) row.push(t.loot ? trim(t.loot) : 0); if (t.power) row.push(t.power); return row; }),
    hero, bag: { ...s.bag, seen: [...s.bag.seen] },
    npcs: s.npcs.map(n => ({ id: n.id, x: round(n.x), y: round(n.y), home: n.home })),
    drops: s.drops.filter(d => d.stack && kept(d.stack)).map(d => ({ x: round(d.x), y: round(d.y), stack: d.stack! })),
    biome: s.biome, beaten: s.beaten, goalsDone: s.goalsDone, offer: s.offer, tally: s.tally, pity: s.pity, kills: s.kills, talk: memory(s),
  };
  return JSON.stringify(o);
}
/** Old saves wore the pick. It goes on the belt, and whatever it displaces goes to the bag, or at worst to the floor. */
function beltPick(s: State): void {
  const bag = s.bag as Bag & { pick?: Stack | null }, pick = bag.pick, slots = bag.slots;
  delete bag.pick;
  if (!pick) return;
  let at = slots.findIndex((v, i) => i < HOTBAR && !v);
  if (at < 0) {
    const free = slots.findIndex((v, i) => i >= HOTBAR && !v);
    // With nowhere to put it, drop something the next save will still keep: rubble lying about is forgotten.
    at = free >= 0 ? 0 : Math.max(0, slots.findIndex((v, i) => i < HOTBAR && !!v && kept(v)));
    if (free >= 0) slots[free] = slots[at]!; else spill(s, slots[at]!, s.hero.x, s.hero.y + 1.2);
  }
  slots[at] = pick;
}
/** Drops worth carrying over a save. */
const kept = (v: Stack): boolean => isGear(v.id) || ITEMS[v.id].rarity > 0;
function trim(loot: (Stack | null)[]): (Stack | null)[] { let n = loot.length; while (n && !loot[n - 1]) n--; return loot.slice(0, n); }

/** Mulberry32. The world's own dice after loading: seeded by where the game had got to. */
function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Null for anything that isn't a save this version understands. */
export function unpack(text: string): State | null {
  try {
    const o = JSON.parse(text) as Saved;
    if (o.v !== VERSION && o.v !== 1) return null;
    const w = new World(o.w ?? V1_SIZE.w, o.h ?? V1_SIZE.h);
    unpack5(o.tiles, w.tiles); unpack5(o.walls, w.walls); unpack5(o.liquid, w.liquid); unpack5(o.liquidKind, w.liquidKind);
    w.surface.set(o.surface); w.spawn = o.spawn; Object.assign(w.marks, o.marks);
    for (const [id, kind, x, y, tw, th, hp, variant, open, biome, loot, power] of o.things)
      w.addThing({ id, kind, x, y, w: tw, h: th, hp, variant, open: open === 1, biome: BIOMES[biome] ?? 'grove', hit: 9, ...(loot && { loot }), ...(power && { power }) });
    w.dirty.length = 0;
    const seen = new Uint8Array(w.tiles.length); unpack5(o.seen, seen);
    if (o.seenHigh) for (let i = 0; i < seen.length; i++) seen[i] = Math.min(255, seen[i]! * 8 + (seen[i] ? 7 : 0));
    const hero: Hero = { ...o.hero, action: null, target: null, length: Infinity, state: 'move', time: 0, vx: 0, vy: 0, invulnerable: 1, fallFrom: o.hero.y };
    let nextId = o.nextId;
    const drops: Drop[] = o.drops.map(d => ({ id: nextId++, stack: d.stack, will: 0, heal: 0, x: d.x, y: d.y, vx: 0, vy: 0, age: 1, magnet: false }));
    const s: State = {
      seed: o.seed, time: o.time, clock: o.clock, day: o.day, night: o.night, redMoon: o.redMoon, world: w, hero, bag: { ...o.bag, seen: new Set(o.bag.seen) },
      foes: [], npcs: o.npcs.map(n => ({ ...newNpc(n.id, n.x, n.y), home: n.home })), doubles: [], shots: [], zones: [], drops, biome: o.biome, boss: null, beaten: o.beaten,
      goal: null, goalsDone: o.goalsDone, prompt: null, offer: o.offer, mode: 'play', modeTime: 0, tally: o.tally, pity: o.pity, kills: o.kills, seen, events: [], nextId, random: dice(o.seed ^ Math.round(o.time * 997)),
    };
    beltPick(s);
    // Saved while dead: wake at the shrine as if it had been waited out.
    if (hero.health <= 0) { hero.health = hero.maxHealth; hero.x = w.spawn.x; hero.y = w.spawn.y; hero.fallFrom = hero.y; }
    remember(s, o.talk.said, o.talk.chat);
    refresh(s); s.events.length = 0;
    return s;
  } catch { return null; }
}
