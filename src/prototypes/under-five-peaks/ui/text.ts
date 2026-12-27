/** Names, numbers and comparisons of items, in words. */
import type { ItemId, NpcId, Part, SetId } from '../ids';
import type { Bag, ItemInfo, Stack, State, Stats } from '../types';
import { ITEMS, SETS } from '../data/items';
import { MODS } from '../data/mods';
import { CRAFT } from '../data/tune';

export const RARITY = ['Plain', 'Fine', 'Rare', 'Storied', 'Of the peak'] as const;
export const PARTS: Part[] = ['head', 'body', 'legs'];
export const PART_NAME: Record<Part, string> = { head: 'Head', body: 'Body', legs: 'Legs' };
export const PEOPLE: Record<NpcId, string> = { keeper: 'The keeper', pedlar: 'The pedlar', smith: 'The smith', brewer: 'The brewer', tailor: 'The tailor' };
export const KIND: Record<ItemInfo['kind'], string> = {
  block: 'Block', wall: 'Back wall', thing: 'To place', material: 'Material', weapon: 'Weapon', pick: 'Pick', armour: 'Armour', curio: 'Curio', gourd: 'Gourd', use: 'To use', summon: 'Summons',
};
export const GEAR: ReadonlySet<string> = new Set(['weapon', 'pick', 'armour', 'curio', 'gourd']);
export const isGear = (id: ItemId): boolean => GEAR.has(ITEMS[id].kind);

export const itemName = (s: { id: ItemId; mod?: Stack['mod'] }): string => {
  const name = ITEMS[s.id].name;
  return s.mod ? `${MODS[s.mod].name} ${name}` : name;
};
export function kindName(id: ItemId): string {
  const info = ITEMS[id];
  return info.kind === 'armour' && info.part ? `${PART_NAME[info.part]} armour` : KIND[info.kind];
}

export interface Line { label: string; value: number; text: string; /** a smaller number is better */ less?: boolean }
const pct = (n: number): string => `${n > 0 ? '+' : ''}${Math.round(n * 100)}%`;
const plus = (n: number): string => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}`;
const STAT: [keyof Stats, string, (n: number) => string][] = [
  ['defence', 'Defence', plus], ['maxHealth', 'Health', plus], ['damage', 'Damage', pct], ['crit', 'Critical', pct], ['speed', 'Speed', pct],
  ['dig', 'Digging', pct], ['focus', 'Focus', pct], ['luck', 'Luck', pct], ['regen', 'Healing a second', plus],
];
const modStats = (s: Stack): Partial<Stats> => (s.mod ? MODS[s.mod].stats : {});

/** Every number worth showing. A weapon's own damage and rate already have its modifier in. */
export function lines(s: Stack): Line[] {
  const info = ITEMS[s.id], mod = modStats(s), out: Line[] = [];
  const w = info.weapon;
  if (w) {
    const damage = Math.round(w.damage * (1 + (mod.damage ?? 0))), rate = w.rate * (1 + (mod.speed ?? 0));
    out.push({ label: 'Damage', value: damage, text: String(damage) }, { label: 'Strikes a second', value: rate, text: rate.toFixed(1) }, { label: 'Reach', value: w.reach, text: w.reach.toFixed(1) });
  }
  if (info.kind === 'pick') out.push({ label: 'Bite', value: info.tier ?? 0, text: String((info.tier ?? 0) + 1) });
  if (info.kind === 'gourd') out.push({ label: 'Sips', value: info.sips ?? 0, text: String(info.sips ?? 0) }, { label: 'Heals', value: info.heal ?? 0, text: String(info.heal ?? 0) });
  for (const [k, label, format] of STAT) {
    const value = (info.stats?.[k] ?? 0) + (w && (k === 'damage' || k === 'speed') ? 0 : mod[k] ?? 0);
    if (value) out.push({ label: w && k === 'damage' ? 'All damage' : label, value, text: format(value) });
  }
  return out;
}

/** How this differs from what's worn, line by line; lines that match are left out. */
export function compare(next: Stack, worn: Stack | null): { label: string; text: string; better: boolean }[] {
  const a = lines(next), b = worn ? lines(worn) : [], out: { label: string; text: string; better: boolean }[] = [];
  for (const label of new Set([...a, ...b].map((l) => l.label))) {
    const x = a.find((l) => l.label === label), y = b.find((l) => l.label === label);
    const d = (x?.value ?? 0) - (y?.value ?? 0);
    if (Math.abs(d) < 0.005) continue;
    const share = (x ?? y)!.text.includes('%');
    out.push({ label, better: d > 0, text: share ? pct(d) : `${d > 0 ? '+' : ''}${Math.round(d * 10) / 10}` });
  }
  return out;
}

/** One rough number for "is this an upgrade". Only used to offer, never to decide. */
export function score(s: Stack | null): number {
  if (!s) return -1;
  const info = ITEMS[s.id], m = modStats(s), all = (k: keyof Stats) => (info.stats?.[k] ?? 0) + (m[k] ?? 0);
  const extra = all('defence') + all('maxHealth') * 0.1 + (all('damage') + all('crit') + all('speed')) * 12 + (all('dig') + all('focus') + all('luck')) * 6 + all('regen') * 3;
  if (info.weapon) return info.weapon.damage * info.weapon.rate * (1 + (m.damage ?? 0)) * (1 + (m.speed ?? 0)) * (1 + all('crit'));
  if (info.kind === 'pick') return (info.tier ?? 0) * 10 + extra;
  if (info.kind === 'gourd') return (info.sips ?? 0) * (info.heal ?? 0) + extra;
  return extra;
}

/** The best pick carried, leaving out any of kind `not`: picks live in the bag, not on the hero. */
export function bestPick(bag: Bag, not?: ItemId): Stack | null {
  let best: Stack | null = null;
  for (const s of bag.slots) if (s && s.id !== not && ITEMS[s.id].kind === 'pick' && score(s) > score(best)) best = s;
  return best;
}

/** What this would replace. Curios go beside each other, so an empty place counts as nothing worn. */
export function rival(bag: Bag, id: ItemId): Stack | null {
  const info = ITEMS[id];
  if (info.kind === 'armour' && info.part) return bag.armour[info.part];
  if (info.kind === 'weapon') return bag.weapon;
  if (info.kind === 'pick') return bestPick(bag);
  if (info.kind === 'gourd') return bag.gourd;
  if (info.kind === 'curio') return bag.curios.some((c) => c === null) ? null : bag.curios[0] ?? null;
  return null;
}
export const isBetter = (bag: Bag, s: Stack): boolean => {
  const info = ITEMS[s.id];
  if (info.kind === 'curio') return bag.curios.some((c) => c === null) && !bag.curios.some((c) => c?.id === s.id);
  return isGear(s.id) && score(s) > score(rival(bag, s.id)) + 0.01;
};

export const setPieces = (state: State, id: SetId): number => state.hero.sets[id] ?? 0;
export const setName = (id: SetId): string => SETS[id].name;

/** How many the hero can craft with: the bag, and chests close by. */
export function holdings(state: State): Map<ItemId, number> {
  const have = new Map<ItemId, number>(), add = (s: Stack | null) => { if (s) have.set(s.id, (have.get(s.id) ?? 0) + s.n); };
  state.bag.slots.forEach(add);
  for (const t of state.world.things.values()) {
    if (t.kind === 'chest' && t.loot && Math.hypot(t.x + t.w / 2 - state.hero.x, t.y - state.hero.y) <= CRAFT.chestRange) t.loot.forEach(add);
  }
  return have;
}
