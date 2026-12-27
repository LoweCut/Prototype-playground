/** Every item in the game, gathered from `items/`. */
import type { ItemId } from '../ids';
import type { ItemInfo } from '../types';
import { ARMOUR } from './items/armour';
import { BLOCKS, MATERIALS, THINGS, USES } from './items/stuff';
import { CURIOS, GOURDS, PICKS } from './items/tools';
import { WEAPONS } from './items/weapons';

export { SETS, SET_STATS } from './items/sets';
// Each family is a partial table; tests check that nothing is missing.
export const ITEMS = { ...WEAPONS, ...ARMOUR, ...PICKS, ...GOURDS, ...CURIOS, ...MATERIALS, ...BLOCKS, ...THINGS, ...USES } as Record<ItemId, ItemInfo>;
