/** Prefixes on weapons and armour. Plain numbers, added in `sim/bag.ts` refresh(). */
import type { ModId } from '../ids';
import type { Stats } from '../types';
import { statText } from './items/armour';

export interface ModInfo { name: string; text: string; stats: Partial<Stats>; on: 'weapon' | 'armour' | 'both'; /** how often it's rolled */ weight: number }
const mod = (name: string, on: ModInfo['on'], weight: number, stats: Partial<Stats>): ModInfo => ({ name, on, weight, stats, text: `${statText(stats)}.` });
export const MODS: Record<ModId, ModInfo> = {
  keen: mod('Keen', 'both', 3, { crit: 0.08 }),
  heavy: mod('Heavy', 'weapon', 3, { damage: 0.12, speed: -0.05 }),
  swift: mod('Swift', 'both', 3, { speed: 0.08 }),
  lucky: mod('Lucky', 'both', 2, { luck: 0.2 }),
  sturdy: mod('Sturdy', 'armour', 4, { defence: 2, maxHealth: 5 }),
  hungry: mod('Hungry', 'weapon', 2, { damage: 0.06, regen: 0.3 }),
  patient: mod('Patient', 'both', 2, { focus: 0.2 }),
  gilded: mod('Gilded', 'both', 1, { damage: 0.05, crit: 0.04, speed: 0.04, defence: 2, luck: 0.1 }),
};
