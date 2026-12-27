/** The neighbours: who turns up, where they live, what they do all day, and what they'll sell you. */
import type { ItemId, NpcId, Part } from '../ids';
import type { Npc, ShopLine, Stack, State, Vec } from '../types';
import { GEAR } from '../data/loot';
import { GOAL_HELP } from '../data/goals';
import { ITEMS } from '../data/items';
import { VOICES } from '../data/dialogue';
import { MOVE } from '../data/tune';
import { fitsBag, give, refresh, lastPick, showPick } from './bag';
import { toggleDoor } from './dig';
import { findRooms } from './housing';
import { rollMod } from './loot';
import { deny } from './mind';
import { moveBody } from './physics';

/** Who comes, in the order they'd come. The keeper lives at the shrine and needs no room. */
const COMES: { id: NpcId; when: (s: State) => boolean }[] = [
  { id: 'pedlar', when: s => s.day >= 2 },
  { id: 'smith', when: s => s.bag.seen.has('bronzebar') },
  { id: 'brewer', when: s => s.beaten.includes('cinderpaw') },
  { id: 'tailor', when: s => s.beaten.includes('magistrate') },
];
interface Mind { goal: number; wait: number; stuck: number; away: number }
interface Town { check: number; version: number; rooms: Vec[]; minds: Map<NpcId, Mind>; bark: number; barks: Record<string, number>; said: Set<string>; chat: Partial<Record<NpcId, number>> }
const towns = new WeakMap<State, Town>();
const town = (s: State): Town => { let t = towns.get(s); if (!t) towns.set(s, (t = { check: 0, version: -1, rooms: [], minds: new Map(), bark: 12, barks: {}, said: new Set(), chat: {} })); return t; };
const mindOf = (t: Town, n: Npc): Mind => { let m = t.minds.get(n.id); if (!m) t.minds.set(n.id, (m = { goal: n.x, wait: 1, stuck: 0, away: 0 })); return m; };
const near = (a: Vec, b: Vec, d: number): boolean => Math.abs(a.x - b.x) <= d && Math.abs(a.y - b.y) <= d;

export function newNpc(id: NpcId, x: number, y: number): Npc {
  return { id, name: VOICES[id].name, x, y, vx: 0, vy: 0, w: 0.9, h: id === 'keeper' ? 1.7 : 2.1, facing: x < 200 ? 1 : -1, grounded: true, inLiquid: 0, inWeb: false, home: null, talking: false, mood: 'idle' };
}

/** Old Slate keeps to the far side of the shrine, so the hero never starts on top of him. */
const yard = (s: State): Vec => ({ x: s.world.spawn.x - 10, y: s.world.spawn.y });

export function stepTown(s: State, dt: number): void {
  const t = town(s), spawn = s.world.spawn;
  if (!s.npcs.some(n => n.id === 'keeper')) s.npcs.push(newNpc('keeper', yard(s).x, spawn.y));
  if ((t.check -= dt) <= 0) { t.check = 3; settle(s, t); arrivals(s, t); }
  for (const n of s.npcs) live(s, t, n, dt);
  // Now and then someone near says something aloud.
  if ((t.bark -= dt) <= 0) {
    t.bark = 22 + s.random() * 20;
    const n = s.npcs.find(v => !v.talking && near(v, s.hero, 9));
    if (n && s.mode === 'play' && s.boss === null) { const list = VOICES[n.id].barks, i = t.barks[n.id] ?? 0; t.barks[n.id] = i + 1; s.events.push({ type: 'say', npc: n.id, text: list[i % list.length]! }); }
  }
}

// ---------------------------------------------------------------- rooms and arrivals
/** Matches people to rooms. A room moves a little when you put a shelf up, so near enough is the same room. */
function settle(s: State, t: Town): void {
  if (t.version !== s.world.version) { t.version = s.world.version; t.rooms = findRooms(s).map(r => r.floor); }
  const free = [...t.rooms];
  for (const n of s.npcs) if (n.home) { const i = free.findIndex(r => near(r, n.home!, 3)); if (i >= 0) n.home = free.splice(i, 1)[0]!; else n.home = null; }
  for (const n of s.npcs) if (!n.home && n.id !== 'keeper' && free.length) { n.home = free.shift()!; s.events.push({ type: 'housed', npc: n.id, name: n.name }); }
}
export function freeRooms(s: State): number { return Math.max(0, town(s).rooms.length - s.npcs.filter(n => n.home).length); }
function arrivals(s: State, t: Town): void {
  if (s.night || s.boss !== null || s.mode !== 'play') return;
  const next = COMES.find(c => !s.npcs.some(n => n.id === c.id) && c.when(s));
  if (!next || freeRooms(s) < 1) return;
  const spawn = s.world.spawn, side = s.random() < 0.5 ? -1 : 1;
  // Walks in from just out of sight, or as near to that as there's standing room.
  let at: Vec = { x: spawn.x + side * 2, y: spawn.y };
  for (let d = 22; d > 4; d -= 2) { const p = ground(s, spawn.x + side * d, spawn.y); if (p && Math.abs(p.y - spawn.y) < 7) { at = p; break; } }
  const n = newNpc(next.id, at.x, at.y);
  n.mood = 'arrive'; n.facing = side < 0 ? 1 : -1; s.npcs.push(n);
  s.events.push({ type: 'arrive', npc: n.id, name: n.name });
  settle(s, t); mindOf(t, n).goal = n.home?.x ?? spawn.x;
}
/** Standing room near a height. */
function ground(s: State, x: number, y: number): Vec | null {
  const w = s.world, tx = Math.floor(x);
  for (let k = 0; k < 24; k++) for (const ty of [Math.floor(y) + k, Math.floor(y) - k]) if (w.solid(tx, ty - 1) && !w.solid(tx, ty) && !w.solid(tx, ty + 1) && !w.solid(tx, ty + 2)) return { x: tx + 0.5, y: ty };
  return null;
}

// ---------------------------------------------------------------- a day in the life
function live(s: State, t: Town, n: Npc, dt: number): void {
  const m = mindOf(t, n), w = s.world, h = s.hero, base = n.home ?? (n.id === 'keeper' ? yard(s) : w.spawn);
  if (n.talking && !near(n, h, 5)) n.talking = false;
  let threat = null as Vec | null;
  for (const f of s.foes) if (f.state !== 'dying' && near(n, f, 8) && (f.boss || Math.abs(f.y - n.y) < 5)) { threat = f; break; }
  let want = 0, speed = 2.4;
  if (n.talking) { n.mood = 'idle'; if (Math.abs(h.x - n.x) > 0.3) n.facing = h.x > n.x ? 1 : -1; }
  else if (threat) {
    if (n.mood !== 'scared') { n.mood = 'scared'; if (near(n, h, 14)) s.events.push({ type: 'say', npc: n.id, text: VOICES[n.id].scared }); }
    // Indoors is safe: go there, and only run from what's at arm's length.
    const home = Math.abs(base.x - n.x) > 1, close = Math.abs(threat.x - n.x) < 3;
    want = close ? Math.sign(n.x - threat.x) || 1 : home ? Math.sign(base.x - n.x) : 0; speed = 5.5;
  } else {
    if (n.mood === 'scared') { n.mood = 'idle'; m.goal = n.x; m.wait = 1; }
    if (s.night) m.goal = base.x;
    if (Math.abs(m.goal - n.x) > 0.6) { want = Math.sign(m.goal - n.x); speed = n.mood === 'arrive' ? 4.5 : 2.4; if (n.mood !== 'arrive') n.mood = 'walk'; }
    else if ((m.wait -= dt) <= 0 && !s.night) {
      m.wait = 3 + s.random() * 6;
      const range = n.id === 'keeper' ? 2 : 9; m.goal = base.x + (s.random() * 2 - 1) * range;
      if (s.random() < 0.35) { m.goal = n.x; n.mood = 'sit'; m.wait += 5; }
    } else if (n.mood !== 'sit') n.mood = 'idle';
  }
  if (want) n.facing = want as 1 | -1;
  n.vx += (want * speed - n.vx) * Math.min(1, dt * 10);
  n.vy = Math.max(-MOVE.maxFall, n.vy - MOVE.gravity * dt);
  // Won't step off a drop it couldn't climb back from.
  if (want && n.grounded) {
    const ax = Math.floor(n.x + want * 0.9), fy = Math.floor(n.y + 0.1); let depth = 0;
    while (depth < 5 && !w.solid(ax, fy - 1 - depth) && !w.platform(ax, fy - 1 - depth)) depth++;
    if (depth >= 5) { n.vx = 0; m.goal = n.x; }
    for (const d of [w.thing(ax, fy), w.thing(ax, fy + 1)]) if (d?.kind === 'door' && !d.open) { toggleDoor(s, d); break; }
  }
  const c = moveBody(w, n, dt, { stepUp: true });
  if (want && (c.left || c.right) && n.grounded) { m.stuck += dt; if (m.stuck > 0.25) n.vy = 21; if (m.stuck > 1.2) { m.goal = n.x; m.stuck = 0; if (n.mood === 'arrive') n.mood = 'walk'; } }
  // Lost, buried or fallen down a hole you dug: back home as soon as nobody's looking.
  const lost = Math.abs(n.x - base.x) > 32 || Math.abs(n.y - base.y) > 9 || n.inLiquid > 0 || (s.night && Math.abs(n.x - base.x) > 3.5);
  m.away = lost && n.mood !== 'arrive' ? m.away + dt : 0;
  if (m.away > 6 && (!near(n, h, 21) || m.away > 25)) { n.x = base.x; n.y = base.y; n.vx = n.vy = 0; m.goal = base.x; m.away = 0; }
  if (n.mood === 'arrive' && Math.abs(m.goal - n.x) <= 0.6) n.mood = 'idle';
}

// ---------------------------------------------------------------- talk
const buyPrice = (id: ItemId, n = 1): number => Math.max(1, Math.ceil(ITEMS[id].value * 2.5 * n));
export const sellPrice = (v: Stack): number => Math.floor(ITEMS[v.id].value * (v.mod ? 1.2 : 1) * 0.5 * v.n);

/** The curio, or costume, of the day: something from the lists you have never had. Same all day long. */
function special(s: State, list: readonly ItemId[], salt: number): ItemId | null {
  const pool = list.filter(id => !s.bag.seen.has(id));
  return pool.length ? pool[(s.day * 7 + salt + (s.seed % 97)) % pool.length]! : null;
}
export function shop(s: State, npc: NpcId): ShopLine[] | null {
  const out: ShopLine[] = [], tier = Math.min(4, s.beaten.length + 1) as 1 | 2 | 3 | 4;
  const add = (id: ItemId, n = 1) => { out.push({ id, n, price: buyPrice(id, n) }); };
  const treat = (id: ItemId | null, times: number) => { if (id) out.push({ id, n: 1, price: Math.ceil(ITEMS[id].value * times) }); };
  switch (npc) {
    case 'pedlar':
      add('torch', 10); add('persimmon', 3); add('fibre', 10); add('oil', 5); add('feather', 3); add('chest'); add('door'); add('table'); add('chair');
      treat(special(s, [...GEAR[1].curios, ...(tier >= 2 ? GEAR[2].curios : [])], 0), 2.4);
      if (tier >= 2) treat(special(s, ['frogtongue', 'magpie.head', 'magpie.body', 'magpie.legs', 'rainkeeper.body', 'rainkeeper.legs'], 3), 3);
      return out;
    case 'smith':
      add('bronzebar', 5); if (tier >= 2) add('sunbar', 5); if (tier >= 3) add('jadebar', 5); if (tier >= 4) add('emberbar', 5);
      treat(special(s, GEAR[tier].made.filter(id => ITEMS[id].kind === 'weapon'), 1), 3);
      return out;
    case 'brewer': add('ironbrew'); add('swiftbrew'); add('nightbrew'); add('persimmon', 5); add('still'); if (tier >= 3 && !s.bag.seen.has('gourd2')) add('gourd2'); return out;
    case 'tailor':
      add('banner'); add('lantern', 2); add('silk', 5); add('statue');
      treat(special(s, GEAR[tier].found.filter(id => ITEMS[id].kind === 'armour'), 2), 3);
      treat(special(s, GEAR[Math.max(1, tier - 1) as 1 | 2 | 3].found.filter(id => ITEMS[id].kind === 'armour'), 5), 2.5);
      return out;
    default: return null;
  }
}
export function talk(s: State, npc: NpcId): { text: string; shop: ShopLine[] | null; reforge: boolean; looks: boolean } {
  const n = s.npcs.find(v => v.id === npc);
  if (n) { n.talking = true; n.vx = 0; }
  return { text: line(s, npc), shop: n ? shop(s, npc) : null, reforge: npc === 'smith' && !!n, looks: npc === 'tailor' && !!n };
}
function line(s: State, npc: NpcId): string {
  const t = town(s), v = VOICES[npc], say = (key: string, text: string): string | null => { if (t.said.has(key)) return null; t.said.add(key); return text; };
  const hello = say(`${npc}.hello`, v.hello); if (hello) return hello;
  // The keeper answers the question you came with first, once for each goal.
  if (npc === 'keeper' && s.goal) { const help = GOAL_HELP[s.goal.id], told = help && say(`help.${s.goal.id}`, help); if (told) return told; }
  for (let i = 0; i < v.news.length; i++) { const g = v.news[i]!; if (g.when(s)) for (let j = 0; j < g.lines.length; j++) { const told = say(`${npc}.news.${i}.${j}.${i < 3 ? s.day : 0}`, g.lines[j]!); if (told) return told; } }
  for (const id of [s.hero.look.head, s.hero.look.body, s.hero.look.legs]) { const text = id && v.gear[id], told = text && say(`${npc}.gear.${id}`, text); if (told) return told; }
  const i = t.chat[npc] ?? 0; t.chat[npc] = i + 1;
  // Every third thing the keeper says is the advice again.
  if (npc === 'keeper' && i % 3 === 2 && s.goal && GOAL_HELP[s.goal.id]) return GOAL_HELP[s.goal.id]!;
  return v.chat[i % v.chat.length]!;
}
/** For the save: people shouldn't introduce themselves twice. */
export const memory = (s: State): { said: string[]; chat: Partial<Record<NpcId, number>> } => ({ said: [...town(s).said], chat: town(s).chat });
export function remember(s: State, said: string[], chat: Partial<Record<NpcId, number>>): void { const t = town(s); t.said = new Set(said); t.chat = chat; }

// ---------------------------------------------------------------- money
export function buy(s: State, npc: NpcId, i: number): boolean {
  const l = s.npcs.some(n => n.id === npc) ? shop(s, npc)?.[i] : undefined; if (!l) return false;
  if (s.hero.will < l.price) { deny(s, `You're ${l.price - s.hero.will} will short.`); return false; }
  const stack: Stack = { id: l.id, n: l.n }, kind = ITEMS[l.id].kind;
  if (!fitsBag(s, stack)) { deny(s, 'Your bag is full.'); return false; }
  if (kind === 'weapon' || kind === 'armour') { const mod = rollMod(s, s.hero.stats.luck, kind); if (mod) stack.mod = mod; }
  const fresh = !s.bag.seen.has(l.id);
  s.hero.will -= l.price; const left = give(s, stack);
  if (left) { s.hero.will += Math.floor((l.price * left) / l.n); if (left === l.n) return false; }
  s.events.push({ type: 'pickup', stack: { ...stack, n: l.n - left }, fresh, x: s.hero.x, y: s.hero.y + 1.4 });
  return true;
}
export function sell(s: State, slot: number): boolean {
  const v = s.bag.slots[slot]; if (!v) return false;
  if (!s.npcs.some(n => n.id !== 'keeper' && near(n, s.hero, 6))) { deny(s, "There's nobody here to buy it."); return false; }
  if (v.id === 'homeincense') { deny(s, 'You would only have to walk home.'); return false; }
  const price = sellPrice(v); if (price < 1) { deny(s, 'Nobody wants that.'); return false; }
  if (lastPick(s, v)) return false;
  s.bag.slots[slot] = null; showPick(s); s.hero.will += price; s.events.push({ type: 'will', amount: price });
  return true;
}
const held = (s: State, part: Part | 'weapon'): Stack | null => (part === 'weapon' ? s.bag.weapon : s.bag.armour[part]);
export function reforgeCost(s: State, part: Part | 'weapon'): number { const v = held(s, part); return v ? 10 + Math.ceil(ITEMS[v.id].value * 0.5) : 0; }
export function reforge(s: State, part: Part | 'weapon'): boolean {
  const v = held(s, part), cost = reforgeCost(s, part);
  if (!v) { deny(s, "There's nothing there to forge."); return false; }
  if (!s.npcs.some(n => n.id === 'smith')) { deny(s, "You'd need a smith for that."); return false; }
  if (s.hero.will < cost) { deny(s, `You're ${cost - s.hero.will} will short.`); return false; }
  s.hero.will -= cost;
  const old = v.mod; let mod = old;
  for (let i = 0; i < 60 && (!mod || mod === old); i++) mod = rollMod(s, s.hero.stats.luck, part === 'weapon' ? 'weapon' : 'armour') ?? mod;
  if (mod) v.mod = mod;
  s.events.push({ type: 'craft', stack: { ...v } }); refresh(s);
  return true;
}
