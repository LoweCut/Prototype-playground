/** What an item's tempers look like: each belongs to a family, and each family has a colour. */
import type { Item, TemperId } from '../types';

export type EnchantId = 'fire' | 'frost' | 'spark' | 'blood' | 'might' | 'swift' | 'ward' | 'charm';
export interface Enchant { id: EnchantId; /** For screen readers and tags. */ name: string; colour: number }

export const ENCHANTS: Record<EnchantId, Enchant> = {
  fire: { id: 'fire', name: 'Fire', colour: 0xff7a2a },
  frost: { id: 'frost', name: 'Frost', colour: 0x7fe0ff },
  spark: { id: 'spark', name: 'Spark', colour: 0xffe64d },
  blood: { id: 'blood', name: 'Blood', colour: 0xff3f55 },
  might: { id: 'might', name: 'Might', colour: 0xfff0d0 },
  swift: { id: 'swift', name: 'Swift', colour: 0x7dea6a },
  ward: { id: 'ward', name: 'Ward', colour: 0x4f7dff },
  charm: { id: 'charm', name: 'Charm', colour: 0xc079ff },
};

const FAMILY: Record<TemperId, EnchantId> = {
  kindle: 'fire', pop: 'fire', smoulder: 'fire',
  frost: 'frost',
  static: 'spark', charged: 'spark',
  sip: 'blood', cornered: 'blood', spite: 'blood',
  keen: 'might', heft: 'might', aim: 'might',
  flurry: 'swift', quickdraw: 'swift', brisk: 'swift', slippery: 'swift', spare: 'swift',
  padded: 'ward', dented: 'ward', spiny: 'ward',
  lucky: 'charm', stock: 'charm', moth: 'charm', wound: 'charm', scrape: 'charm', steep: 'charm',
};

/** The family a temper belongs to. */
export const enchantOf = (temper: TemperId): Enchant => ENCHANTS[FAMILY[temper] ?? 'charm'];

/** An item's enchantments, strongest first, one per family. `tier` adds up tempers of the same family. */
export function enchantsOn(item: Item | null | undefined): (Enchant & { tier: number })[] {
  const tiers = new Map<EnchantId, number>();
  for (const slot of item?.slots ?? []) {
    if (!slot.chosen || slot.tier === 0) continue;
    const { id } = enchantOf(slot.chosen);
    tiers.set(id, (tiers.get(id) ?? 0) + slot.tier);
  }
  return [...tiers].map(([id, tier]) => ({ ...ENCHANTS[id], tier })).sort((a, b) => b.tier - a.tier);
}
