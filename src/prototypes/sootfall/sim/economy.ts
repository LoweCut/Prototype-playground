/** What things are worth, and what cinders buy at the Pilot Light between dungeons. */
import type { Item, Mods, Rarity, UpgradeId } from '../types';
import { TEMPERS } from './items';

export interface MeltValue {
  cinders: number;
  /** Temper points spent on the item, all handed back. */ refund: number;
  /** Extra temper points for a fine weapon, thrower or outfit. */ bonus: number;
}

/** Power from which a unique find melts for one more temper point. */
export const STRONG = 6;
const MELT: Record<Rarity, number> = { common: 10, rare: 25, unique: 60 };
const BONUS: Record<Rarity, number> = { common: 0, rare: 1, unique: 2 };

export function meltValue(item: Item): MeltValue {
  let refund = 0;
  for (const slot of item.slots) {
    const cost = slot.chosen ? TEMPERS[slot.chosen]?.cost : undefined;
    if (cost) for (let tier = 0; tier < slot.tier; tier++) refund += cost[tier] ?? 0;
  }
  const strong = item.rarity === 'unique' && item.power >= STRONG ? 1 : 0;
  return {
    cinders: Math.round(MELT[item.rarity] * (1 + 0.12 * (item.power - 1))),
    refund,
    bonus: item.kind === 'keepsake' ? 0 : BONUS[item.rarity] + strong,
  };
}

// Every way of buying an item costs more than melting it pays, so cinders never loop into profit.
const PRICE: Record<Rarity, number> = { common: 60, rare: 120, unique: 260 };
export const stallPrice = (item: Item): number => Math.round(PRICE[item.rarity] * (1 + 0.12 * (item.power - 1)));
export const forgePrice = (threat: number, fine = false): number => Math.round((65 + threat * 15) * (fine ? 2.4 : 1));

export interface Upgrade {
  id: UpgradeId; name: string; /** What one level does. */ text: string;
  /** Cinders for each level in turn. */ costs: number[]; mods?: Mods;
}

export const UPGRADES: Upgrade[] = [
  { id: 'wax', name: 'Thicker wax', text: '+10% health', costs: [120, 240, 420, 700, 1100], mods: { maxHp: 0.1 } },
  { id: 'quiver', name: 'Deeper quiver', text: '+10 darts carried', costs: [90, 180, 320, 550, 900] },
  { id: 'fletching', name: 'Busy fletcher', text: 'Darts refill 30% faster', costs: [90, 180, 320, 550, 900] },
  { id: 'flask', name: 'Better flask', text: 'Flask is ready 10% sooner', costs: [120, 240, 420, 700, 1100], mods: { flask: 0.1 } },
  { id: 'wick', name: 'Brighter wick', text: '+15% glow from every bug', costs: [90, 180, 320, 550, 900], mods: { glow: 0.15 } },
  { id: 'spare', name: 'Spare wick', text: '+1 life in every dungeon', costs: [500] },
];

export type Upgrades = Record<UpgradeId, number>;
export const NO_UPGRADES: Upgrades = { wax: 0, quiver: 0, fletching: 0, flask: 0, wick: 0, spare: 0 };

export const quiverSize = (up: Upgrades): number => 30 + up.quiver * 10;
/** Seconds for the quiver to grow one dart back. */
export const dartTime = (up: Upgrades): number => 2 / (1 + up.fletching * 0.3);
