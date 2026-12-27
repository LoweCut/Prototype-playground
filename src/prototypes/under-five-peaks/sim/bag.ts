/** What the monkey carries, wears and makes. Everything takes the live State first. */
import type { ArmourId, CurioId, ItemId, ModId, Part, PickId, PowerId, RelicId, SetId, ThingKind } from '../ids';
import type { Bag, GameEvent, Hero, ItemKind, Recipe, Stack, State, Stats, Thing } from '../types';
import { ITEMS, SET_STATS } from '../data/items';
import { MODS } from '../data/mods';
import { RECIPES } from '../data/recipes';
import { RELICS } from '../data/relics';
import { CRAFT } from '../data/tune';
import { deny, heal } from './mind';
import { fillChest, rollMod, spill, spillWill } from './loot';

export const SLOTS = 40, HOTBAR = 8, CHEST_SLOTS = 20;
export const PARTS: readonly Part[] = ['head', 'body', 'legs'];
export const isGear = (id: ItemId): boolean => { const k = ITEMS[id].kind; return k === 'weapon' || k === 'armour' || k === 'curio' || k === 'pick' || k === 'gourd'; };

export function newBag(): Bag {
  const slots: (Stack | null)[] = Array.from({ length: SLOTS }, () => null);
  slots[0] = { id: 'pick0', n: 1 }; slots[1] = { id: 'torch', n: 5 }; slots[2] = { id: 'persimmon', n: 3 }; slots[3] = { id: 'homeincense', n: 1 };
  return {
    slots, weapon: { id: 'laundrypole', n: 1 }, gourd: { id: 'gourd0', n: 1 },
    armour: { head: null, body: null, legs: null }, looks: { head: null, body: null, legs: null }, curios: [null, null],
    seen: new Set<ItemId>(['torch', 'persimmon', 'homeincense', 'laundrypole', 'pick0', 'gourd0']),
  };
}

// ---------------------------------------------------------------- picks
// Picks are belt items like any other. These are the only places that decide which one counts.
export const isPick = (v: Stack | null | undefined): v is Stack => !!v && ITEMS[v.id].kind === 'pick';
export const handPick = (s: State): Stack | null => { const v = s.hero.hand >= 0 ? s.bag.slots[s.hero.hand] : null; return isPick(v) ? v : null; };
const bite = (v: Stack): number => ITEMS[v.id].tier ?? 0;
/** Slot of the best pick carried, or -1. Of equals, the one in hand, then the nearest the front. */
export function bestPick(s: State): number {
  const { slots } = s.bag;
  let at = handPick(s) ? s.hero.hand : -1;
  slots.forEach((v, i) => { if (isPick(v) && (at < 0 || bite(v) > bite(slots[at]!))) at = i; });
  return at;
}
/** The pick in hand, else the best carried: what's drawn, and what bites when the weapon or a power breaks rock. */
export function lookPick(s: State): PickId { return (handPick(s) ?? s.bag.slots[bestPick(s)])?.id as PickId | undefined ?? 'pick0'; }
export function showPick(s: State): void { const pick = lookPick(s); if (s.hero.look.pick !== pick) s.hero.look = { ...s.hero.look, pick }; }
/** Brings what's in a slot onto the belt, leaving `keep` alone if it can, and says where it is now. */
export function toBelt(s: State, slot: number, keep = s.hero.hand): number {
  const { slots } = s.bag;
  if (slot < HOTBAR) return slot;
  let to = slots.slice(0, HOTBAR).indexOf(null);
  for (let i = HOTBAR - 1; i >= 0 && to < 0; i--) if (i !== keep && !isPick(slots[i])) to = i;
  if (to < 0) to = keep === HOTBAR - 1 ? HOTBAR - 2 : HOTBAR - 1;
  const was = slots[to] ?? null; slots[to] = slots[slot]!; slots[slot] = was;
  return to;
}
/** You can't dig your way back to a bench without one, so the last pick stays with you. */
export function lastPick(s: State, v: Stack): boolean {
  if (!isPick(v) || s.bag.slots.filter(isPick).length > 1) return false;
  deny(s, "That's your only pick."); return true;
}
const betters = (s: State, id: ItemId): number => { const i = bestPick(s); return ITEMS[id].kind === 'pick' && i >= 0 && ITEMS[id].tier! > bite(s.bag.slots[i]!) ? i : -1; };

// ---------------------------------------------------------------- slots
/** Fills matching stacks, then empty slots. Returns what didn't fit. Works on the bag and on chests. */
function put(slots: (Stack | null)[], stack: Stack): number {
  const max = ITEMS[stack.id].stack;
  let left = stack.n;
  if (max > 1) for (const s of slots) if (left && s && s.id === stack.id && s.n < max) { const k = Math.min(left, max - s.n); s.n += k; left -= k; }
  for (let i = 0; i < slots.length && left; i++) if (!slots[i]) { const k = Math.min(left, max); slots[i] = { id: stack.id, n: k, ...(stack.mod && { mod: stack.mod }) }; left -= k; }
  return left;
}
export function fitsBag(s: State, stack: Stack): boolean {
  const max = ITEMS[stack.id].stack;
  for (const v of s.bag.slots) if (!v || (max > 1 && v.id === stack.id && v.n < max)) return true;
  const part = ITEMS[stack.id].part;
  return (part !== undefined && !s.bag.armour[part]) || betters(s, stack.id) >= 0;
}
/** Puts a stack in the bag; returns the number left over. Armour goes straight on if that part is bare, and a better gourd into use, and a better pick into the old one's place. */
export function give(s: State, stack: Stack): number {
  if (stack.n <= 0) return 0;
  const info = ITEMS[stack.id], b = s.bag;
  b.seen.add(stack.id);
  const one: Stack = { id: stack.id, n: 1, ...(stack.mod && { mod: stack.mod }) };
  if (info.kind === 'armour' && !b.armour[info.part!]) {
    b.armour[info.part!] = one; worn(s, stack.id, info.part!);
    return give(s, { ...stack, n: stack.n - 1 });
  }
  const at = betters(s, stack.id);
  if (at >= 0) {
    // the old one goes to the back of the bag, the belt only if that's full, and the floor if both are
    const old = b.slots[at]!;
    let free = b.slots.indexOf(null, HOTBAR); if (free < 0) free = b.slots.indexOf(null);
    b.slots[at] = one;
    if (free >= 0) b.slots[free] = old; else spill(s, old, s.hero.x, s.hero.y + 1.4).age = -1.5;
    showPick(s);
    return give(s, { ...stack, n: stack.n - 1 });
  }
  if (info.kind === 'gourd' && info.sips! > ITEMS[b.gourd.id].sips!) {
    if (put(b.slots, b.gourd) === 0) { b.gourd = one; worn(s, stack.id, 'gourd'); return 0; }
  }
  const left = put(b.slots, stack);
  if (info.kind === 'pick') showPick(s);
  return left;
}
export function count(s: State, id: ItemId): number { let n = 0; for (const v of s.bag.slots) if (v?.id === id) n += v.n; return n; }
function drain(slots: (Stack | null)[], id: ItemId, n: number): number {
  for (let i = slots.length - 1; i >= 0 && n > 0; i--) {
    const v = slots[i]; if (v?.id !== id) continue;
    const k = Math.min(n, v.n); v.n -= k; n -= k; if (!v.n) slots[i] = null;
  }
  return n;
}
export function take(s: State, id: ItemId, n: number): boolean { if (count(s, id) < n) return false; drain(s.bag.slots, id, n); return true; }

export function move(s: State, from: number, to: number): boolean {
  const { slots } = s.bag, a = slots[from];
  if (!a || from === to || to < 0 || to >= slots.length) return false;
  const b = slots[to] ?? null, max = ITEMS[a.id].stack;
  if (b && b.id === a.id && max > 1 && b.n < max) { const k = Math.min(a.n, max - b.n); b.n += k; a.n -= k; if (!a.n) slots[from] = null; }
  else { slots[to] = a; slots[from] = b; }
  showPick(s);
  return true;
}
const ORDER: ItemKind[] = ['weapon', 'armour', 'curio', 'pick', 'gourd', 'summon', 'use', 'thing', 'material', 'block', 'wall'];
/** Tidies everything behind the hotbar. The hotbar only gets topped up: people know where they put things. */
export function sort(s: State): void {
  const { slots } = s.bag, back = slots.slice(HOTBAR).filter((v): v is Stack => v !== null);
  const all: (Stack | null)[] = slots.slice(0, HOTBAR);
  for (const v of back) {
    const max = ITEMS[v.id].stack; if (max > 1) for (const h of all) if (h?.id === v.id && h.n < max) { const k = Math.min(v.n, max - h.n); h.n += k; v.n -= k; }
  }
  const tidy: (Stack | null)[] = Array.from({ length: SLOTS - HOTBAR }, () => null);
  back.filter(v => v.n > 0).sort((a, b) => {
    const p = ITEMS[a.id], q = ITEMS[b.id];
    return ORDER.indexOf(p.kind) - ORDER.indexOf(q.kind) || q.rarity - p.rarity || (a.id < b.id ? -1 : a.id > b.id ? 1 : b.n - a.n);
  }).forEach(v => put(tidy, v));
  s.bag.slots = [...all, ...tidy];
  showPick(s);
}
export function toss(s: State, slot: number): boolean {
  const v = s.bag.slots[slot]; if (!v) return false;
  if (v.id === 'homeincense') { deny(s, 'You would only have to walk home.'); return false; }
  if (lastPick(s, v)) return false;
  s.bag.slots[slot] = null; showPick(s);
  const d = spill(s, v, s.hero.x, s.hero.y + 1.4);
  d.vx = s.hero.facing * 9; d.vy = 6; d.age = -1.5;   // negative: no pickup until it has landed
  return true;
}

// ---------------------------------------------------------------- wearing
function worn(s: State, id: ItemId, part: Extract<GameEvent, { type: 'equip' }>['part']): void { s.events.push({ type: 'equip', id, part }); refresh(s); }

export function equip(s: State, slot: number): boolean {
  const b = s.bag, v = b.slots[slot]; if (!v) return false;
  const info = ITEMS[v.id];
  switch (info.kind) {
    case 'pick': s.hero.hand = toBelt(s, slot); showPick(s); return true;   // picks aren't worn: this takes it in hand
    case 'weapon': case 'gourd': { const old = b[info.kind]; b[info.kind] = v; b.slots[slot] = old; worn(s, v.id, info.kind); return true; }
    case 'armour': { const old = b.armour[info.part!]; b.armour[info.part!] = v; b.slots[slot] = old; worn(s, v.id, info.part!); return true; }
    case 'curio': {
      if (b.curios.some(c => c?.id === v.id)) { deny(s, 'One of those is enough.'); return false; }
      let i = b.curios.indexOf(null); if (i < 0) i = b.curios.length - 1;
      b.slots[slot] = b.curios[i] ?? null; b.curios[i] = v; worn(s, v.id, 'curio'); return true;
    }
    default: deny(s, "That can't be worn."); return false;
  }
}
export function unequip(s: State, part: Part | 'curio0' | 'curio1' | 'curio2' | 'curio3'): boolean {
  const b = s.bag, i = part.startsWith('curio') ? Number(part.slice(5)) : -1;
  const v = i >= 0 ? b.curios[i] : b.armour[part as Part];
  if (!v) return false;
  if (put(b.slots, v)) { deny(s, 'Your bag is full.'); return false; }
  if (i >= 0) b.curios[i] = null; else b.armour[part as Part] = null;
  refresh(s); return true;
}
export function setLook(s: State, part: Part, id: ArmourId | null): boolean {
  if (id) {
    if (!s.npcs.some(n => n.id === 'tailor')) { deny(s, "The tailor sees to that. She isn't here yet."); return false; }
    if (ITEMS[id].part !== part || !s.bag.seen.has(id)) { deny(s, "You haven't had one of those."); return false; }
  }
  s.bag.looks[part] = id; refresh(s); return true;
}

const KEYS: (keyof Stats)[] = ['defence', 'maxHealth', 'damage', 'crit', 'speed', 'dig', 'focus', 'luck', 'regen'];
function add(to: Stats, from: Partial<Stats> | undefined): void { if (from) for (const k of KEYS) { const v = from[k]; if (v) to[k] += v; } }
function addStack(to: Stats, v: Stack | null | undefined): void { if (v) { add(to, ITEMS[v.id].stats); if (v.mod) add(to, MODS[v.mod].stats); } }

/** Works out the hero's numbers, sets and looks from what's worn. Cheap, and safe to call in the middle of a step. */
export function refresh(s: State): void {
  const h: Hero = s.hero, b = s.bag, slots = s.hero.relics.length >= 2 ? 4 : 2;
  while (b.curios.length < slots) b.curios.push(null);
  const st: Stats = { defence: 0, maxHealth: 0, damage: 0, crit: 0.04, speed: 0, dig: 0, focus: 0, luck: 0, regen: 0 };
  const sets: Partial<Record<SetId, number>> = {};
  addStack(st, b.weapon);
  for (const p of PARTS) { const v = b.armour[p]; addStack(st, v); if (v) { const id = ITEMS[v.id].set!; sets[id] = (sets[id] ?? 0) + 1; } }
  for (const c of b.curios) addStack(st, c);
  for (const r of h.relics) add(st, RELICS[r].stats);
  for (const id in sets) { const n = sets[id as SetId]!, bonus = SET_STATS[id as SetId]; if (bonus && n >= 2) { add(st, bonus.two); if (n >= 3) add(st, bonus.three); } }
  if (h.buffs.iron) st.defence += 8;
  if (h.buffs.swift) st.speed += 0.2;
  for (const id in sets) { const n = sets[id as SetId]!; if (n >= 2 && n > (h.sets[id as SetId] ?? 0)) s.events.push({ type: 'set', set: id as SetId, pieces: n }); }
  // Peaches raise maxHealth itself: the part that isn't from gear is what they've added up to.
  const base = h.maxHealth - h.stats.maxHealth;
  h.maxHealth = base + st.maxHealth; if (h.health > h.maxHealth) h.health = h.maxHealth;
  h.stats = st; h.sets = sets;
  const sips = ITEMS[b.gourd.id].sips ?? 3;
  if (sips !== h.maxSips) { h.sips = Math.max(0, Math.min(sips, h.sips + Math.max(0, sips - h.maxSips))); h.maxSips = sips; }
  const shown = (p: Part): SetId | null => { const id = b.looks[p] ?? b.armour[p]?.id; return id ? ITEMS[id].set ?? null : null; };
  const head = shown('head'), body = shown('body'), legs = shown('legs'), l = h.look;
  const weapon = b.weapon.id as Hero['look']['weapon'], pick = lookPick(s), gourd = b.gourd.id as Hero['look']['gourd'];
  // A new object only when something changed, so views may compare by reference.
  if (l.head !== head || l.body !== body || l.legs !== legs || l.weapon !== weapon || l.pick !== pick || l.gourd !== gourd) h.look = { head, body, legs, weapon, pick, gourd };
}
export const hasCurio = (s: State, id: CurioId): boolean => s.bag.curios.some(c => c?.id === id);

const BREW = 240;
/** Eats or drinks something from the bag. Incense and summons are the hero's business. */
export function eat(s: State, id: ItemId): boolean {
  const h = s.hero;
  if (count(s, id) < 1) return false;
  switch (id) {
    case 'peach': h.maxHealth += 20; heal(s, 20); break;
    case 'persimmon': if (h.health >= h.maxHealth) { deny(s, "You're not hungry."); return false; } heal(s, 25); break;
    case 'ironbrew': h.buffs.iron = BREW; break;
    case 'swiftbrew': h.buffs.swift = BREW; break;
    case 'nightbrew': h.buffs.night = BREW; break;
    default: return false;
  }
  take(s, id, 1); refresh(s); return true;
}

export function setPower(s: State, slot: 0 | 1 | 2, power: PowerId | null): boolean {
  const h = s.hero;
  if (power && !h.known.includes(power)) return false;
  if (power) { const at = h.powers.indexOf(power); if (at >= 0) h.powers[at] = h.powers[slot] ?? null; }
  h.powers[slot] = power; return true;
}
export function takeRelic(s: State, id: RelicId): boolean {
  if (!s.offer?.relics.includes(id) || s.hero.relics.includes(id)) return false;
  s.hero.relics.push(id); s.offer = null; s.events.push({ type: 'relic', relic: id }); refresh(s); return true;
}

// ---------------------------------------------------------------- making
/** Chests near enough to cook from. Only ones that have been opened: no peeking through the recipe list. */
function pantry(s: State): Thing[] {
  const out: Thing[] = [];
  for (const t of s.world.things.values()) if (t.kind === 'chest' && t.loot && reach(s, t) <= CRAFT.chestRange) out.push(t);
  return out;
}
const reach = (s: State, t: Thing): number => Math.hypot(t.x + t.w / 2 - s.hero.x, t.y + t.h / 2 - (s.hero.y + 1));
export function stations(s: State): Set<ThingKind> {
  const out = new Set<ThingKind>();
  for (const t of s.world.things.values()) if ((t.kind === 'workbench' || t.kind === 'kiln' || t.kind === 'anvil' || t.kind === 'loom' || t.kind === 'still') && reach(s, t) <= CRAFT.range) out.add(t.kind);
  return out;
}
function stock(s: State): Map<ItemId, number> {
  const m = new Map<ItemId, number>(), tally = (v: Stack | null | undefined) => { if (v) m.set(v.id, (m.get(v.id) ?? 0) + v.n); };
  s.bag.slots.forEach(tally); tally(s.bag.weapon);   // the pole in your hands counts towards what it turns into
  for (const c of pantry(s)) c.loot!.forEach(tally);
  return m;
}
const enough = (have: Map<ItemId, number>, r: Recipe): boolean => r.need.every(n => (have.get(n.id) ?? 0) >= n.n);
const open = (s: State, r: Recipe): boolean => !r.after || s.beaten.includes(r.after);

/** Recipes with an ingredient you've held. What can be made right now comes first. */
export function recipes(s: State): { recipe: Recipe; can: boolean; near: boolean }[] {
  const have = stock(s), by = stations(s), rank = (r: { can: boolean; near: boolean }) => (r.can && r.near ? 0 : r.near ? 1 : r.can ? 2 : 3);
  return RECIPES.filter(r => r.need.some(n => s.bag.seen.has(n.id)))
    .map(recipe => ({ recipe, can: enough(have, recipe), near: open(s, recipe) && (!recipe.station || by.has(recipe.station)) }))
    .sort((a, b) => rank(a) - rank(b));
}
export function craft(s: State, r: Recipe): boolean {
  if (!open(s, r)) { deny(s, 'Something down there has to go first.'); return false; }
  if (r.station && !stations(s).has(r.station)) { deny(s, `Stand near a ${ITEMS[r.station as ItemId].name.toLowerCase()}.`); return false; }
  if (!enough(stock(s), r)) { deny(s, "You're short of something."); return false; }
  let hand = false;
  const chests = pantry(s);
  for (const n of r.need) {
    let left = drain(s.bag.slots, n.id, n.n);
    for (const c of chests) if (left) left = drain(c.loot!, n.id, left);
    if (left) hand = true;   // only the weapon in hand is still unaccounted for
  }
  const stack: Stack = { id: r.out, n: r.n }, kind = ITEMS[r.out].kind;
  if (kind === 'weapon' || kind === 'armour') { const mod: ModId | undefined = rollMod(s, s.hero.stats.luck, kind); if (mod) stack.mod = mod; }
  s.tally.crafted++; s.events.push({ type: 'craft', stack: { ...stack } });
  if (hand) { s.bag.seen.add(stack.id); s.bag.weapon = stack; worn(s, stack.id, 'weapon'); return true; }
  const left = give(s, stack);
  if (left) spill(s, { ...stack, n: left }, s.hero.x, s.hero.y + 1.4);
  return true;
}

// ---------------------------------------------------------------- chests
const opened = new WeakMap<State, number>();
/** Lifts the lid. A chest from the world is filled now, so that it can hold something you don't have. */
export function openChest(s: State, t: Thing): void {
  closeChest(s);
  if (!t.loot) { fillChest(s, t); s.tally.chests++; spillWill(s, 12 + Math.round(s.random() * 14) + (t.y < 128 ? 25 : 0), t.x + t.w / 2, t.y + t.h); }
  while (t.loot!.length < CHEST_SLOTS) t.loot!.push(null);
  t.open = true; opened.set(s, t.id);
  s.events.push({ type: 'open', thing: 'chest', x: t.x + t.w / 2, y: t.y, open: true });
}
export function closeChest(s: State): void {
  const id = opened.get(s); if (id === undefined) return;
  opened.delete(s);
  const t = s.world.things.get(id);
  if (t?.open) { t.open = false; s.events.push({ type: 'open', thing: 'chest', x: t.x + t.w / 2, y: t.y, open: false }); }
}
/** The chest standing open in front of the hero. Walking off shuts it. */
export function chest(s: State): Thing | null {
  const id = opened.get(s); if (id === undefined) return null;
  const t = s.world.things.get(id);
  if (!t || reach(s, t) > 4.5) { closeChest(s); return null; }
  return t;
}
export function chestTake(s: State, i: number): boolean {
  const t = chest(s), v = t?.loot?.[i]; if (!t || !v) return false;
  const fresh = !s.bag.seen.has(v.id), left = fitsBag(s, v) ? give(s, v) : v.n;
  if (left === v.n) { deny(s, 'Your bag is full.'); return false; }
  s.events.push({ type: 'pickup', stack: { ...v, n: v.n - left }, fresh, x: t.x + t.w / 2, y: t.y + 1 });
  if (left) v.n = left; else t.loot![i] = null;
  return true;
}
export function chestPut(s: State, slot: number): boolean {
  const t = chest(s), v = s.bag.slots[slot]; if (!t || !v) return false;
  if (lastPick(s, v)) return false;
  const left = put(t.loot!, v);
  if (left === v.n) { deny(s, 'The chest is full.'); return false; }
  if (left) v.n = left; else s.bag.slots[slot] = null;
  showPick(s);
  return true;
}
export function chestTakeAll(s: State): boolean {
  const t = chest(s); if (!t) return false;
  let any = false;
  for (let i = 0; i < t.loot!.length; i++) if (t.loot![i]) { if (!chestTake(s, i)) break; any = true; }
  return any;
}
