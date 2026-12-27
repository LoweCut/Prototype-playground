/** The numbers that set the pace. Researched from Terraria, squeezed to a 30-40 minute run: see NOTES.md. */
import { T, type BiomeId } from '../ids';

export const WORLD = {
  w: 800, h: 230,
  /** Average surface height, and the y where each layer begins (going down). */
  surface: 185, loess: 128, silk: 84, kiln: 40,
  /** Snow is left of `snowEnd`, dunes right of `dunesStart`, the grove between. Home is near `home`. */
  snowEnd: 250, dunesStart: 555, home: 400,
  chests: 44, peaches: 14,
};
export const DAY = { length: 480, dayPart: 0.625, redMoonNight: 3 };   // 5 min of day, 3 of night

export const MOVE = {
  run: 10, accel: 55, friction: 70, airAccel: 38,
  gravity: 62, maxFall: 34, jump: 28,        // held: about 6.3 tiles
  jumpCut: 0.45, coyote: 0.1, buffer: 0.12,
  stepUp: 1,                                 // walks up one-tile ledges, with the view easing the height
  heroW: 0.9, heroH: 2.4,
  dodgeSpeed: 19, dodgeTime: 0.3, dodgeSafe: 0.24, dodgeStamina: 28,
  safeFall: 16, fallDamage: 7,               // per tile beyond safeFall
  reach: 6, iframes: 0.7, sipWait: 14, climb: 6,
};

/** Seconds to break one tile with a pick of tier 0-4. Infinity: too tough, and the pick clangs. */
const hard = (...s: number[]) => s;
const X = Infinity;
export const DIG: Record<number, number[]> = {
  [T.dirt]: hard(0.22, 0.17, 0.12, 0.09, 0.06), [T.grass]: hard(0.22, 0.17, 0.12, 0.09, 0.06), [T.snow]: hard(0.16, 0.12, 0.1, 0.08, 0.06),
  [T.clay]: hard(0.26, 0.2, 0.14, 0.1, 0.07), [T.sand]: hard(0.16, 0.12, 0.1, 0.08, 0.06), [T.web]: hard(0.1, 0.1, 0.08, 0.06, 0.05),
  [T.stone]: hard(0.42, 0.3, 0.2, 0.14, 0.09), [T.ice]: hard(0.36, 0.26, 0.18, 0.12, 0.08), [T.bone]: hard(0.4, 0.3, 0.2, 0.14, 0.09),
  [T.loess]: hard(0.5, 0.28, 0.18, 0.13, 0.08), [T.sandstone]: hard(X, 0.42, 0.26, 0.17, 0.1),
  [T.silkstone]: hard(X, 0.9, 0.32, 0.2, 0.12), [T.glowcap]: hard(0.4, 0.3, 0.2, 0.14, 0.1), [T.basalt]: hard(X, X, 0.85, 0.28, 0.15), [T.temple]: hard(X, 0.8, 0.4, 0.25, 0.15),
  [T.bronze]: hard(0.55, 0.4, 0.25, 0.18, 0.12), [T.sunore]: hard(X, 0.6, 0.4, 0.25, 0.16), [T.jade]: hard(X, X, 0.6, 0.38, 0.22), [T.ember]: hard(X, X, X, 0.6, 0.34),
  [T.planks]: hard(0.2, 0.16, 0.12, 0.1, 0.08), [T.bamboo]: hard(0.2, 0.16, 0.12, 0.1, 0.08), [T.brick]: hard(0.3, 0.24, 0.16, 0.12, 0.1), [T.rooftile]: hard(0.2, 0.16, 0.12, 0.1, 0.08), [T.platform]: hard(0.12, 0.1, 0.08, 0.08, 0.06),
  [T.bedrock]: hard(X, X, X, X, X),
};
/** One pick blow lands this often; the time above is spread over whole blows. */
export const DIG_BEAT = [0.2, 0.18, 0.16, 0.14, 0.12];

/**
 * A pick blow on a foe: about half the starting pole, a little more per tier, and each foe at most once every `again`
 * seconds (blows land twice as often as that, which would out-hit the weapon). Reach is from the shoulder.
 */
export const PICK = { damage: 4.5, perTier: 0.8, knock: 3, reach: 2, aimed: 3.2, arc: 1.15, again: 0.4 };

export const CRAFT = { range: 7, chestRange: 9 };
export const DROPS = { gear: 0.06, pity: 14, magnet: 3.2 };

/** Seconds between spawns, and how many small foes at once. */
export const SPAWN: Record<'day' | 'night' | 'red' | 'roots' | 'loess' | 'silk' | 'kiln', { every: number; cap: number }> = {
  day: { every: 9, cap: 3 }, night: { every: 4, cap: 6 }, red: { every: 1.6, cap: 10 },
  roots: { every: 5.5, cap: 4 }, loess: { every: 4.5, cap: 5 }, silk: { every: 4, cap: 6 }, kiln: { every: 4, cap: 7 },
};
export const HOME_CALM = 0.3;                  // spawn rate multiplier near two or more housed neighbours
export const BIOME_NAME: Record<BiomeId, string> = {
  grove: 'Bamboo Foot', snow: 'White Shoulder', dunes: 'Yellow Hem', roots: 'The Roots', loess: 'The Loess Court', silk: 'The Silk Hollow', kiln: 'The Kiln Heart',
};
/** Camera: tiles from the middle to the top of the screen. */
export const VIEW_HALF_H = 9.5;
