/**
 * How strength grows with depth. An item's stored `power` is a steady climb of 2 per depth; what it's
 * worth multiplies by GROWTH every depth, so each new place's gear clearly beats the last one's.
 */

/** Each depth's gear is this many times as strong as the one before. */
export const GROWTH = 1.6;

/** What gear of this power is worth: 1 at power 1, times GROWTH for every 2 more. */
export const powerScale = (power: number): number => Math.pow(GROWTH, Math.max(0, power - 1) / 2);

/** Health before any outfit. */
export const BASE_HP = 100;

/** Power as players see it, so the numbers climb as fast as the gear does: 10 at power 1. */
export const shownPower = (power: number): number => Math.round(10 * powerScale(power));

/** Power of a find. `progress` is 0-1 through the dungeon; `luck` is -1 to 1. The next depth's worst always beats this one's best. */
export const findPower = (depth: number, progress: number, luck: number): number =>
  Math.max(1, Math.round((depth * 2 - 1 + progress * 1.5 + luck * 0.2) * 100) / 100);

/**
 * Power of what the hub sells and forges at the deepest open depth: about the end of the depth before,
 * so it patches a weak slot without standing in for the new place's finds.
 */
export const shopPower = (depth: number, luck: number): number =>
  Math.max(1.3, Math.round((depth * 2 - 1.5 + luck * 0.2) * 100) / 100);

/** Extra ground foes gain on the gear: 1 at depth 1, rising every depth but ever more slowly, never past 1 + `most`. */
const edge = (depth: number, most: number): number => 1 + (most * (depth - 1)) / (depth + 5);

/** Foes keep pace with the gear, and gain a little more ground each depth. */
export const foeHealth = (depth: number): number => Math.pow(GROWTH, depth - 1) * edge(depth, 0.35);
export const foeDamage = (depth: number): number => Math.pow(GROWTH, depth - 1) * edge(depth, 1.2);
