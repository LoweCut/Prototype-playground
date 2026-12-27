/** Every number of the hero and combat. Foes set their own. */
import type { StrikeAnim } from '../types';

export const STEP = 1 / 60;
export const BUFFER = 0.15;

export const HERO = {
  radius: 0.34, height: 1.35, shoulder: 1.15, side: 0.3,
  health: 100, stamina: 100, qi: 6, focus: 3, gourd: 3,
  walk: 3.6, sprint: 6, slow: 1.9,
  accel: 42, friction: 30, turn: 16,
  staminaRate: 38, staminaDelay: 0.35, staminaGuardRate: 12, sprintCost: 11,
  /** Seconds regain stays winnable. */
  regainLife: 6,
  /** Grace after being hit, so two blows can't land on top of each other. */
  mercy: 0.2,
};

export const PARRY = { window: 0.18, furyWindow: 0.22, mashed: 0.06, mashTime: 0.4, longbell: 0.04, force: 0.2, furyForce: 0.4, focus: 0.5, recover: 0.26, stillRefund: 2 };
export const GUARD = { through: 0.35, staminaBase: 8, staminaPerDamage: 0.7, broken: 1.0 };
export const DODGE = { time: 0.42, iFrom: 0.02, iTo: 0.3, perfect: 0.16, cost: 18, speed: 13, end: 2.5, cancel: 0.29, chain: 0.34, qi: 1, qiRange: 4 };
export const HURT = { time: 0.42, escape: 0.26, downTime: 1.15, downEscape: 0.75 };

export interface Move {
  move: string; anim: StrikeAnim;
  windup: number; active: number; recover: number;
  damage: number; poise: number; reach: number;
  /** Half angle in radians. */
  arc: number;
  step: number; cost: number; focus: number; power: number;
}

export const LIGHTS: Move[] = [
  { move: 'light1', anim: 'slashR', windup: 0.1, active: 0.08, recover: 0.26, damage: 13, poise: 0.06, reach: 2.1, arc: 1.2, step: 0.35, cost: 9, focus: 0.12, power: 0.3 },
  { move: 'light2', anim: 'slashL', windup: 0.09, active: 0.08, recover: 0.26, damage: 13, poise: 0.06, reach: 2.1, arc: 1.2, step: 0.35, cost: 9, focus: 0.12, power: 0.3 },
  { move: 'light3', anim: 'thrust', windup: 0.11, active: 0.08, recover: 0.28, damage: 16, poise: 0.07, reach: 2.6, arc: 0.6, step: 0.5, cost: 10, focus: 0.14, power: 0.45 },
  { move: 'light4', anim: 'spin', windup: 0.12, active: 0.12, recover: 0.4, damage: 26, poise: 0.14, reach: 2.4, arc: Math.PI, step: 0.45, cost: 13, focus: 0.25, power: 0.7 },
];
/** Seconds after a light ends in which the string still continues. */
export const COMBO_GRACE = 0.35;
export const RISE: Move = { move: 'rise', anim: 'rise', windup: 0.12, active: 0.1, recover: 0.3, damage: 41, poise: 0.22, reach: 2.5, arc: 1.3, step: 0.6, cost: 14, focus: 0, power: 0.75 };
export const THREAD_STRIKE: Move = { move: 'thread-strike', anim: 'thrust', windup: 0.06, active: 0.1, recover: 0.26, damage: 29, poise: 0.14, reach: 2.6, arc: 1.2, step: 0.2, cost: 0, focus: 0.2, power: 0.65 };

export const HEAVY = {
  charge: 0.75, minHold: 0.1,
  tapWindup: 0.12, chargedWindup: 0.14, active: 0.11, recover: 0.42,
  damage: 26, charged: 46, perPoint: 26,
  poise: 0.15, chargedPoise: 0.3, pointPoise: 0.12,
  reach: 2.6, arc: 1.1, step: 0.6, cost: 22, holdSpeed: 1.2,
};

export const TOOLS = {
  tapWindup: 0.03, recover: 0.2,
  needles: { cost: 1, speed: 34, damage: 11, weak: 1.8, poise: 0.05, spread: 0.045, life: 0.8, cooldown: 0.26 },
  /** A worn hair: enough to answer a lantern, never enough to win from range. */
  empty: { damage: 1, poise: 0.006, stamina: 26, cooldown: 0.6 },
  lance: { cost: 2, speed: 27, charge: 0.7, tapDamage: 50, damage: 95, tapPoise: 0.25, poise: 0.65, tapBlast: 1.8, blast: 2.8, weak: 1.4, life: 1.4, cooldown: 0.5 },
  thread: { cost: 1, speed: 48, damage: 8, poise: 0.1, range: 14, flight: 0.24, cooldown: 0.4 },
  /** Out `range` metres and back; hits each foe once each way. */
  wheel: {
    cost: 2, speed: 20, damage: 24, poise: 0.1, range: 11, cooldown: 0.8,
    radius: 0.45, power: 0.45, clear: 0.35, catch: 0.25, life: 4,
  },
  /** Radians within which a free shot leans onto a foe. */
  assist: 0.06,
};

export const STILL = { radius: 8, near: 3, cone: 1.3, time: 3, bossTime: 1.6, cooldown: 32, cast: 0.4, effect: 0.12 };
export const SPIRIT = {
  cooldown: 40, cast: 0.55,
  general: { hits: [0.2, 0.42, 0.66], damage: 28, poise: 0.18, length: 6.5, width: 1.5 },
  abbot: { beads: 12, damage: 18, poise: 0.12, speed: 14 },
  /** Chains burst up round her: drags light foes in, cracks the rest. */
  gaoler: { at: 0.35, radius: 7, damage: 40, poise: 0.35, power: 0.8, stand: 1.4 },
  /** The hammer falls ahead of her and leaves fire. */
  smith: { at: 0.45, ahead: 3.5, radius: 3.2, damage: 90, poise: 0.3, power: 1, fire: { radius: 2.4, life: 3, tick: 0.9, damage: 8 } },
  /** Arrows that find their own way. */
  huntress: { at: 0.2, every: 0.07, arrows: 7, damage: 20, poise: 0.06, speed: 18, homing: 14, fan: 1.9, lift: 0.55, reach: 22, asleep: 12, life: 3, power: 0.4 },
};
export const GOURD = { time: 1, heal: 0.45, at: 0.72, rebuild: 14 };
export const FATAL = { time: 1.6, blow: 0.9, reach: 2.2, boss: 0.2, other: 220 };
export const LOCK = { pick: 22, cone: 1.05, near: 8, drop: 26, hidden: 1.8 };

/** Prices rise with every spark kindled. Set so that one full clear, every boss down, buys 15 to 17 of the 25. */
export const PRICE = { base: 100, each: 35 };

/** What the later sparks change. The shrine states these in words (`SPARK_NUMBERS`): keep the two in step. */
export const SPARK = {
  secondwind: { health: 1, mercy: 1.5 },
  ichor: { heal: 8 },
  peal: { every: 5, radius: 4.5, rise: 3.6, damage: 45, poise: 0.2, power: 0.6 },
  stillness: { sooner: 10, longer: 1 },
  kindling: { damage: 24, time: 3, ticks: 3 },
  spokes: { hits: [0.2, 0.45], linger: 0.6, damage: 12, reach: 0.9 },
  cadence: { step: 0.06, max: 0.3, hold: 2 },
  quietus: { damage: 1.25, heal: 25, qi: 3 },
  phalanx: { stamina: 0.5, through: 0.2 },
  shackles: { poise: 0.35 },
  whitehot: { rate: 1.35 },
  huntersmark: { damage: 1.2, time: 5 },
  foresight: { perfect: 0.22 },
};
