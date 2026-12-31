/** What turns up, how rare, and a gentle lean towards what you're already packing. */
import { ITEM_IDS, ITEMS } from '../data/items';
import { WEAPONS, type ItemDef, type ItemId, type Kind, type Pack, type Rarity } from '../types';
import { weighted, type Rng } from './rng';

/** Weights by floor: common, uncommon, rare, fabled. */
const ODDS = [[74, 23, 3, 0], [64, 29, 7, 0], [52, 34, 12, 2], [44, 37, 16, 3], [34, 40, 21, 5], [28, 40, 24, 8]];
const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'fabled'];
export const PRICE: Record<Rarity, number> = { common: 14, uncommon: 24, rare: 40, fabled: 65 };
const KIND_WEIGHT: Record<Kind, number> = { blade: 1, heavy: 0.9, reach: 1, bow: 0.6, ammo: 0.3, shield: 1.3, helm: 0.9, armour: 0.9, cloak: 0.8, gloves: 0.8, boots: 0.7, trinket: 1.2, lamp: 0.7, food: 0.8, curse: 0 };

function lean(d: ItemDef, pack: Pack): number {
  const held = pack.items.map((i) => ITEMS[i.id] as ItemDef);
  const kinds = new Set(held.map((h) => h.kind));
  let w = 1;
  if (d.auras?.some((a) => a.kind?.some((k) => kinds.has(k)))) w += 0.5;
  if (held.some((h) => h.auras?.some((a) => a.kind?.includes(d.kind)))) w += 0.5;
  if (d.kind === 'ammo') w = kinds.has('bow') ? 5 : 0.5;
  if (d.kind === 'bow' && kinds.has('ammo')) w += 2;
  if (held.some((h) => h.id === d.id)) w *= 0.6;
  return w;
}

export interface Roll { kinds?: readonly Kind[]; rarity?: Rarity; luck?: number; not?: readonly ItemId[] }

/** One item id. `luck` shifts the rarity odds that many floors up. */
export function rollItem(rng: Rng, floor: number, pack: Pack, o: Roll = {}): ItemId {
  const odds = ODDS[Math.min(ODDS.length - 1, floor + (o.luck ?? 0))]!;
  let rarity = o.rarity ?? weighted(rng, RARITIES, (r) => odds[RARITIES.indexOf(r)]!);
  const usable = (r: Rarity | null) => ITEM_IDS.filter((id) => {
    const d: ItemDef = ITEMS[id];
    return d.kind !== 'curse' && (!r || d.rarity === r) && (!o.kinds || o.kinds.includes(d.kind)) && !o.not?.includes(id);
  });
  let pool = usable(rarity);
  while (!pool.length && rarity !== 'common') { rarity = RARITIES[RARITIES.indexOf(rarity) - 1]!; pool = usable(rarity); }
  if (!pool.length) pool = usable(null);
  return weighted(rng, pool, (id) => KIND_WEIGHT[ITEMS[id].kind] * lean(ITEMS[id], pack));
}

/** A spread of different items; always a weapon among them if you have no way to hurt anything. */
export function rollOffer(rng: Rng, floor: number, pack: Pack, n: number, luck: number, armed: boolean): ItemId[] {
  const out: ItemId[] = [];
  if (!armed) out.push(rollItem(rng, floor, pack, { kinds: WEAPONS.filter((k) => k !== 'bow'), luck }));
  while (out.length < n) out.push(rollItem(rng, floor, pack, { luck, not: out }));
  return out;
}
