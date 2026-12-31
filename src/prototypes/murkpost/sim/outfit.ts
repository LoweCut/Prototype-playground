/** What Blot visibly wears, worked out from the pack. */
import { ITEMS } from '../data/items';
import { WEAPONS, type Item, type ItemId, type Kind, type Outfit, type Pack, type Rarity } from '../types';

export const RANK: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, fabled: 3 };

/** Highest rarity first, ties to the most top-left. */
const best = (a: Item, b: Item): number => RANK[ITEMS[b.id].rarity] - RANK[ITEMS[a.id].rarity] || a.y - b.y || a.x - b.x;

export function outfitOf(pack: Pack, lastWeapon?: ItemId): Outfit {
  const items = pack.items.slice().sort(best);
  const of = (k: Kind) => items.find((i) => ITEMS[i.id].kind === k)?.id;
  const weapons = items.filter((i) => WEAPONS.includes(ITEMS[i.id].kind));
  const held = weapons.find((i) => i.id === lastWeapon) ?? weapons[0];
  return {
    helm: of('helm'), armour: of('armour'), cloak: of('cloak'), gloves: of('gloves'), boots: of('boots'), shield: of('shield'), lamp: of('lamp'),
    weapon: held?.id,
    slung: weapons.filter((i) => i !== held).slice(0, 3).map((i) => i.id),
    trinkets: items.filter((i) => ITEMS[i.id].kind === 'trinket').slice(0, 5).map((i) => i.id),
    packSize: pack.cells.filter(Boolean).length,
  };
}
