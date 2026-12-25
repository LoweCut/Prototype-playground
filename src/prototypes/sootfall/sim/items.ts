/** Every item and temper as plain data, plus the few rules that make and read items. */
import type {
  ArmourDef, ArmourId, DefId, Item, ItemDef, ItemKind, KeepsakeDef, KeepsakeId, MeleeDef, MeleeId, Mods,
  RangedDef, RangedId, Rarity, Swing, TemperDef, TemperId, TemperSlot,
} from '../types';

// ---------- Swings ----------

type Shape = Swing['shape'];
/** shape, [windup, active, recover], reach, arc, damage mult, knock, lunge, weight, side */
function s(
  shape: Shape, [windup, active, recover]: [number, number, number], reach: number, arc: number,
  damage: number, knock: number, lunge: number, weight: number, side: 1 | -1 = 1, radius?: number,
): Swing {
  return { shape, windup, active, recover, reach, arc, damage, knock, lunge, weight, side, ...(radius ? { radius } : {}) };
}

/** Damage is derived from a target single-target DPS, so retiming a combo never breaks balance. */
function melee(
  id: MeleeId, name: string, blurb: string, grip: MeleeDef['grip'], dps: number,
  swings: Swing[], trait: string, mods: Mods = {},
): MeleeDef {
  const time = swings.reduce((t, w) => t + w.windup + w.active + w.recover, 0);
  const total = swings.reduce((t, w) => t + w.damage, 0);
  return { kind: 'melee', id, name, blurb, grip, damage: Math.round((dps * time / total) * 10) / 10, swings, trait, mods };
}

const MELEE: Record<MeleeId, MeleeDef> = {
  butterknife: melee('butterknife', 'Butter Knife', 'Not sharp. Very sincere.', 'one', 25, [
    s('arc', [0.05, 0.08, 0.17], 1.6, 2.1, 1, 3, 0.25, 0.25, 1),
    s('arc', [0.04, 0.08, 0.17], 1.6, 2.1, 1, 3, 0.25, 0.25, -1),
    s('arc', [0.07, 0.1, 0.3], 1.8, 2.6, 1.7, 7, 0.45, 0.75, 1),
  ], 'Three quick cuts. No surprises.'),
  scissor: melee('scissor', 'Half a Scissor', 'The other half is still looking.', 'two', 29, [
    s('arc', [0.06, 0.08, 0.18], 1.9, 1.9, 1, 3, 0.3, 0.35, 1),
    s('arc', [0.05, 0.08, 0.18], 1.9, 1.9, 1, 3, 0.3, 0.35, -1),
    s('slam', [0.13, 0.1, 0.34], 1.5, 1.6, 2.2, 8, 0.7, 0.95, 1, 1.3),
  ], 'Two cuts, then a heavy snip. Lands critical hits.', { crit: 0.1 }),
  clockhands: melee('clockhands', 'Clock Hands', 'Big hand, little hand, no time.', 'twin', 29, [
    s('arc', [0.03, 0.06, 0.09], 1.5, 1.7, 0.8, 1.5, 0.2, 0.12, 1),
    s('arc', [0.03, 0.06, 0.09], 1.5, 1.7, 0.8, 1.5, 0.2, 0.12, -1),
    s('thrust', [0.03, 0.06, 0.09], 1.9, 0.6, 0.9, 2, 0.3, 0.15, 1),
    s('arc', [0.03, 0.06, 0.09], 1.5, 1.7, 0.8, 1.5, 0.2, 0.12, -1),
    s('spin', [0.06, 0.16, 0.24], 1.9, Math.PI * 2, 1.7, 6, 0.3, 0.7, 1),
  ], 'Five fast strokes ending in a full turn. Attacks faster.', { attackSpeed: 0.08 }),
  doorkey: melee('doorkey', 'Cellar Key', 'Opens everything, eventually.', 'two', 30, [
    s('slam', [0.2, 0.1, 0.38], 1.6, 1.6, 1.3, 9, 0.35, 0.8, 1, 1.4),
    s('slam', [0.22, 0.12, 0.46], 1.8, 2, 2.1, 13, 0.5, 1, -1, 1.9),
  ], 'Two slow slams that flatten a whole knot of bugs.', { knock: 0.15 }),
  corkscrew: melee('corkscrew', 'Corkscrew Pike', 'Reds, whites and weevils.', 'two', 28, [
    s('thrust', [0.08, 0.08, 0.2], 2.7, 0.55, 1, 4, 0.3, 0.4),
    s('thrust', [0.07, 0.08, 0.2], 2.7, 0.55, 1, 4, 0.3, 0.4),
    s('thrust', [0.14, 0.2, 0.32], 3.1, 0.7, 2, 9, 0.9, 0.85),
  ], 'Long pokes. The third one drills straight in.'),
  ladle: melee('ladle', 'Soup Ladle', 'Seconds are not optional.', 'one', 27, [
    s('arc', [0.14, 0.1, 0.3], 1.9, 2.3, 1, 11, 0.25, 0.65, 1),
    s('slam', [0.18, 0.1, 0.4], 1.5, 1.8, 1.6, 15, 0.35, 0.9, -1, 1.4),
  ], 'Scoops bugs up and flings them a long way.', { knock: 0.35 }),
  fountainpen: melee('fountainpen', 'Fountain Pen', 'Strongly worded.', 'one', 30, [
    s('thrust', [0.03, 0.05, 0.1], 2.1, 0.5, 0.9, 1.5, 0.25, 0.15),
    s('thrust', [0.03, 0.05, 0.1], 2.1, 0.5, 0.9, 1.5, 0.25, 0.15),
    s('thrust', [0.03, 0.05, 0.1], 2.1, 0.5, 0.9, 1.5, 0.25, 0.15),
    s('thrust', [0.08, 0.08, 0.26], 2.6, 0.6, 1.9, 7, 1.1, 0.75),
  ], 'Four darting stabs, the last a long lunge. Crits often.', { crit: 0.18 }),
  comb: melee('comb', 'Wide Comb', 'For partings.', 'one', 27, [
    s('arc', [0.07, 0.11, 0.2], 2, 3.1, 1, 3, 0.2, 0.3, 1),
    s('arc', [0.06, 0.11, 0.2], 2, 3.1, 1, 3, 0.2, 0.3, -1),
    s('arc', [0.1, 0.14, 0.3], 2.3, 3.8, 1.6, 7, 0.4, 0.7, 1),
  ], 'Very wide rakes. Many teeth, many critical hits.', { crit: 0.14 }),
  candlestick: melee('candlestick', 'Candlestick', 'In the hall, with yourself.', 'one', 27, [
    s('arc', [0.09, 0.09, 0.24], 1.6, 2, 1, 5, 0.3, 0.5, 1),
    s('arc', [0.08, 0.09, 0.24], 1.6, 2, 1, 5, 0.3, 0.5, -1),
    s('slam', [0.16, 0.1, 0.36], 1.4, 1.6, 1.9, 9, 0.5, 0.85, 1, 1.3),
  ], 'Hot wax. Hits may set foes alight.', { burn: 0.25 }),
  plateshard: melee('plateshard', 'Plate Shard', 'It was the good one.', 'one', 30, [
    s('arc', [0.06, 0.09, 0.18], 1.7, 2.6, 1, 3, 0.35, 0.35, 1),
    s('arc', [0.05, 0.09, 0.18], 1.7, 2.6, 1, 3, 0.35, 0.35, -1),
    s('spin', [0.1, 0.2, 0.32], 2.1, Math.PI * 2, 1.8, 7, 0.4, 0.8, 1),
  ], 'Two crescents and a spin. Drinks a little of each wound.', { leech: 0.05 }),
  fishhook: melee('fishhook', 'Great Fishhook', 'The one that got away, didn\'t.', 'two', 28, [
    s('arc', [0.13, 0.12, 0.3], 2.9, 2.4, 1, -6, 0, 0.55, 1),
    s('arc', [0.12, 0.12, 0.3], 2.9, 2.4, 1, -6, 0, 0.55, -1),
    s('arc', [0.18, 0.14, 0.42], 3.2, 3.6, 1.8, -10, 0, 0.9, 1),
  ], 'Huge reach, and every catch is dragged closer.'),
  matchstick: melee('matchstick', 'Long Match', 'Do not strike indoors.', 'two', 26, [
    s('arc', [0.1, 0.1, 0.24], 2.4, 2.4, 1, 4, 0.2, 0.45, 1),
    s('thrust', [0.09, 0.09, 0.24], 2.7, 0.6, 1.1, 5, 0.5, 0.45),
    s('spin', [0.15, 0.22, 0.34], 2.4, Math.PI * 2, 1.7, 8, 0.2, 0.85, -1),
  ], 'A burning head. Most hits set foes alight.', { burn: 0.6 }),
  canopeners: melee('canopeners', 'Can Openers', 'Everything is a tin if you try.', 'twin', 31, [
    s('arc', [0.03, 0.05, 0.07], 1.3, 1.6, 0.8, 1, 0.2, 0.1, 1),
    s('arc', [0.03, 0.05, 0.07], 1.3, 1.6, 0.8, 1, 0.2, 0.1, -1),
    s('arc', [0.03, 0.05, 0.07], 1.3, 1.6, 0.8, 1, 0.2, 0.1, 1),
    s('arc', [0.03, 0.05, 0.07], 1.3, 1.6, 0.8, 1, 0.2, 0.1, -1),
    s('thrust', [0.03, 0.05, 0.07], 1.6, 0.7, 0.9, 2, 0.35, 0.15),
    s('slam', [0.08, 0.08, 0.24], 1.1, 1.6, 1.6, 6, 0.5, 0.7, 1, 1.1),
  ], 'Six frantic nicks at arm\'s length. Wounds heal you.', { leech: 0.07 }),
  chain: melee('chain', 'Bath Plug Chain', 'Pull to drain the room.', 'two', 26, [
    s('spin', [0.19, 0.2, 0.34], 2.6, 5.2, 1, 7, 0.1, 0.7, 1),
    s('spin', [0.16, 0.2, 0.34], 2.6, 5.2, 1, 7, 0.1, 0.7, -1),
    s('spin', [0.22, 0.3, 0.46], 3, Math.PI * 2, 1.7, 12, 0.2, 1, 1),
  ], 'Slow, sweeping circles that keep a crowd off you.', { guard: 0.08 }),
};

// ---------- Ranged ----------

type Shooter = Omit<RangedDef, 'kind' | 'mods'> & { mods?: Mods };
const ranged = ({ mods = {}, ...d }: Shooter): RangedDef => ({ kind: 'ranged', mods, ...d });

const RANGED: Record<RangedId, RangedDef> = {
  catapult: ranged({ id: 'catapult', name: 'Twig Catapult', blurb: 'A stick with opinions.',
    damage: 12, rate: 0.42, count: 1, spread: 0, speed: 17, range: 10, pierce: 0, radius: 0.18, shot: 'pebble',
    trait: 'One honest pebble at a time.' }),
  hairpin: ranged({ id: 'hairpin', name: 'Hairpin Bow', blurb: 'Holds up hair and bad ideas.',
    damage: 18, rate: 0.55, count: 1, spread: 0, speed: 24, range: 13, pierce: 2, radius: 0.16, shot: 'pin',
    trait: 'Pins run through two extra foes.' }),
  peppermill: ranged({ id: 'peppermill', name: 'Pepper Mill', blurb: 'Say when.',
    damage: 7, rate: 0.7, count: 5, spread: 0.75, speed: 16, range: 5, pierce: 0, radius: 0.16, shot: 'pepper',
    trait: 'A short, wide blast of five grains.', mods: { knock: 0.1 } }),
  peg: ranged({ id: 'peg', name: 'Peg Crossbow', blurb: 'Hung out to dry.',
    damage: 40, rate: 1, count: 1, spread: 0, speed: 22, range: 14, pierce: 1, radius: 0.24, shot: 'peg',
    trait: 'Slow to snap, very heavy when it does.', mods: { knock: 0.4 } }),
  spintop: ranged({ id: 'spintop', name: 'Spinning Top', blurb: 'It will stop when it\'s ready.',
    damage: 16, rate: 0.85, count: 1, spread: 0, speed: 8, range: 9, pierce: 99, radius: 0.4, shot: 'top',
    trait: 'Grinds slowly through everything in its way.' }),
  teaspoon: ranged({ id: 'teaspoon', name: 'Teaspoon Flinger', blurb: 'Table manners not included.',
    damage: 24, rate: 0.9, count: 1, spread: 0, speed: 12, range: 9, pierce: 0, radius: 0.25, shot: 'spoonful', blast: 2,
    trait: 'Lobs hot sludge over walls of bugs. It bursts.' }),
  blowpipe: ranged({ id: 'blowpipe', name: 'Straw Blowpipe', blurb: 'Paper. Briefly.',
    damage: 5, rate: 0.18, count: 1, spread: 0.12, speed: 20, range: 9, pierce: 0, radius: 0.14, shot: 'dart',
    trait: 'A rapid stream of cold darts that may chill.', mods: { chill: 0.25 } }),
};

// ---------- Armour ----------

const armour = (id: ArmourId, name: string, blurb: string, hp: number, trait: string, mods: Mods): ArmourDef =>
  ({ kind: 'armour', id, name, blurb, hp, trait, mods });

const ARMOUR: Record<ArmourId, ArmourDef> = {
  soot: armour('soot', 'Ragged Scarf', 'Somebody knitted it. Once.', 0, 'Light. Dodges come back a little sooner.', { dodge: 0.1 }),
  kettle: armour('kettle', 'Teapot Shell', 'Short and stout, as advertised.', 40, 'The spout bites back at melee attackers.', { thorns: 0.6, guard: 0.1, moveSpeed: -0.05 }),
  lampshade: armour('lampshade', 'Fringed Lampshade', 'Life of a very quiet party.', 15, 'Gathers more glow; keepsakes recover faster.', { glow: 0.5, haste: 0.2 }),
  thimble: armour('thimble', 'Thimble Helm', 'Dimpled for your protection.', 35, 'Shrugs off part of every blow.', { guard: 0.25 }),
  acorn: armour('acorn', 'Acorn Cap', 'Some assembly by squirrels.', 25, 'Hardier flask and a fighting spirit when hurt.', { flask: 0.3, grit: 0.25 }),
  birdcage: armour('birdcage', 'Birdcage', 'The bird has moved out.', 20, 'Hits may arc a spark to nearby foes.', { spark: 0.2, rangedDamage: 0.1 }),
  snailshell: armour('snailshell', 'Snail Shell', 'Previous tenant left slime.', 60, 'Very tough, rather slow.', { guard: 0.2, moveSpeed: -0.12, knock: 0.2 }),
  moth: armour('moth', 'Moth Wings', 'Borrowed. Do not ask.', 0, 'An extra dodge, and quick feet.', { dodgeCharges: 1, moveSpeed: 0.15, dodge: 0.15 }),
  colander: armour('colander', 'Colander', 'Holds everything but soup.', 25, 'Extra darts in every bundle, sharper shots.', { darts: 4, rangedDamage: 0.2 }),
  pinecone: armour('pinecone', 'Pinecone Coat', 'Scales from a polite tree.', 30, 'Dodging through foes scratches them badly.', { dodgeBlast: 24, thorns: 0.2 }),
  umbrella: armour('umbrella', 'Umbrella Cape', 'Bad luck, indoors and out.', 15, 'Rolls fast and chills what it brushes.', { dodge: 0.3, chill: 0.2 }),
  chimney: armour('chimney', 'Chimney Pot', 'Smoking permitted.', 30, 'Slain foes may burst into soot.', { burst: 0.25, burn: 0.1 }),
  matchbox: armour('matchbox', 'Matchbox Pack', 'Contents: approximately one you.', 10, 'Strikes harder and may set foes alight.', { meleeDamage: 0.2, burn: 0.2 }),
};

// ---------- Keepsakes ----------

const keepsake = (id: KeepsakeId, name: string, blurb: string, cooldown: number, glow: number, trait: string): KeepsakeDef =>
  ({ kind: 'keepsake', id, name, blurb, cooldown, glow, trait });

const KEEPSAKES: Record<KeepsakeId, KeepsakeDef> = {
  cork: keepsake('cork', 'Old Cork', 'Saved from a celebration.', 8, 0, 'Pop a ring that throws foes back.'),
  musicbox: keepsake('musicbox', 'Music Box', 'Knows one tune. Insists.', 22, 0, 'Foes stop to dance, stunned for 3 seconds.'),
  bottlecap: keepsake('bottlecap', 'Bottle Cap', 'You are not a winner. Yet.', 18, 0, 'A bubble for 3 seconds that reflects shots.'),
  snowglobe: keepsake('snowglobe', 'Snow Globe', 'Greetings from somewhere worse.', 6, 20, 'Lay a freezing patch of winter.'),
  firecracker: keepsake('firecracker', 'Firecracker', 'Light fuse. Reconsider.', 12, 0, 'Throw it. It goes off loudly.'),
  beetlejar: keepsake('beetlejar', 'Beetle Jar', 'Air holes, as promised.', 30, 0, 'A beetle fights beside you for 12 seconds.'),
  feather: keepsake('feather', 'Lost Feather', 'The pigeon wants it back.', 14, 0, 'Refills dodges and quickens you for 4 seconds.'),
  magnet: keepsake('magnet', 'Fridge Magnet', 'Wish you were here.', 16, 0, 'Drags nearby foes into one heap.'),
  teabag: keepsake('teabag', 'Used Teabag', 'One more cup in it.', 4, 35, 'Steep a pool that heals you.'),
  mirror: keepsake('mirror', 'Hand Mirror', 'Seven years, payable later.', 6, 45, 'A reflection repeats your swings for 6 seconds.'),
};

export const ITEMS: Record<DefId, ItemDef> = { ...MELEE, ...RANGED, ...ARMOUR, ...KEEPSAKES };

// ---------- Tempers ----------

type Kinds = TemperDef['kinds'];
const M: Kinds = ['melee'];
const A: Kinds = ['armour'];
const R: Kinds = ['ranged'];

/** `amounts` are the per-tier values of the first mod key; `extra` rides along at every tier. */
function temper(
  id: TemperId, name: string, kinds: Kinds, key: keyof Mods, amounts: [number, number, number],
  text: string, powerful = false, extra: [Mods, Mods, Mods] = [{}, {}, {}],
): TemperDef {
  const whole = key === 'darts' || key === 'dodgeCharges' || key === 'dodgeBlast';
  const tier = (i: 0 | 1 | 2): Mods => ({ ...extra[i], [key]: amounts[i] });
  const show = (n: number) => (whole ? `${n}` : `${Math.round(n * 100)}%`);
  return {
    id, name, kinds, text,
    tiers: [tier(0), tier(1), tier(2)],
    values: [show(amounts[0]), show(amounts[1]), show(amounts[2])],
    cost: powerful ? [2, 3, 4] : [1, 2, 3],
  };
}

export const TEMPERS: Record<string, TemperDef> = Object.fromEntries([
  temper('keen', 'Keen Edge', M, 'meleeDamage', [0.12, 0.2, 0.3], 'Melee blows hit {n} harder.'),
  temper('flurry', 'Restless', M, 'attackSpeed', [0.1, 0.17, 0.25], 'You attack {n} faster.', true),
  temper('sip', 'Sipping', M, 'leech', [0.03, 0.05, 0.08], 'Heal {n} of the melee damage you deal.', true),
  temper('heft', 'Heavy-Handed', ['melee', 'ranged'], 'knock', [0.2, 0.35, 0.55], 'Blows throw foes {n} further.'),
  temper('kindle', 'Kindled', ['melee', 'ranged'], 'burn', [0.15, 0.25, 0.4], 'Hits have a {n} chance to set foes alight.'),
  temper('frost', 'Frostbitten', ['melee', 'ranged'], 'chill', [0.15, 0.25, 0.4], 'Hits have a {n} chance to chill.'),
  temper('static', 'Crackling', ['melee', 'ranged'], 'spark', [0.1, 0.18, 0.28], 'Hits have a {n} chance to arc to nearby foes.', true),
  temper('lucky', 'Chipped Lucky', ['melee', 'ranged'], 'crit', [0.08, 0.14, 0.22], '{n} more chance of a critical hit.'),
  temper('pop', 'Popping', ['melee', 'ranged'], 'burst', [0.15, 0.25, 0.4], 'Slain foes have a {n} chance to burst.', true),
  temper('cornered', 'Cornered', ['melee', 'armour'], 'grit', [0.2, 0.35, 0.5], '{n} more damage while below half health.'),
  temper('aim', 'Squinting', R, 'rangedDamage', [0.15, 0.25, 0.4], 'Shots hit {n} harder.'),
  temper('quickdraw', 'Fidgety', R, 'attackSpeed', [0.1, 0.18, 0.28], 'You shoot and swing {n} faster.', true),
  temper('stock', 'Hoarder', ['ranged', 'armour'], 'darts', [2, 4, 6], '{n} extra darts in every bundle.'),
  temper('padded', 'Padded', A, 'maxHp', [0.1, 0.18, 0.28], '{n} more health.'),
  temper('dented', 'Dented In', A, 'guard', [0.07, 0.12, 0.18], 'Ignore {n} of incoming damage.', true),
  temper('brisk', 'Brisk', A, 'moveSpeed', [0.07, 0.12, 0.18], 'Walk {n} faster.'),
  temper('spiny', 'Spiny', A, 'thorns', [0.25, 0.45, 0.7], 'Return {n} of melee damage to attackers.'),
  temper('moth', 'Moth-Friendly', A, 'glow', [0.2, 0.35, 0.55], 'Gain {n} more glow per kill.'),
  temper('wound', 'Overwound', A, 'haste', [0.12, 0.2, 0.3], 'Keepsakes recover {n} faster.'),
  temper('slippery', 'Buttered', A, 'dodge', [0.15, 0.25, 0.4], 'Dodge recovers {n} faster.'),
  temper('spare', 'Second Wind', A, 'dodgeCharges', [1, 1, 1], '{n} extra dodge; higher tiers recover it faster.', true,
    [{}, { dodge: 0.12 }, { dodge: 0.25 }]),
  temper('scrape', 'Sooty Trail', A, 'dodgeBlast', [14, 24, 38], 'Dodging through foes deals {n} damage.'),
  temper('steep', 'Well Steeped', A, 'flask', [0.15, 0.25, 0.4], 'The flask refills {n} faster.'),
  temper('spite', 'Spiteful', ['melee', 'ranged', 'armour'], 'damage', [0.06, 0.1, 0.16], 'All damage up {n}.', true),
  temper('smoulder', 'Smouldering', A, 'burst', [0.12, 0.2, 0.3], 'Slain foes have a {n} chance to burst.', true),
  temper('charged', 'Woolly', A, 'spark', [0.08, 0.14, 0.22], 'Hits have a {n} chance to arc to nearby foes.', true),
].map((t) => [t.id, t]));

// ---------- Items in play ----------

const STARTERS: readonly DefId[] = ['soot', 'butterknife', 'catapult'];

/** 1 at power 1, roughly 9% more per level, compounding. */
export const powerScale = (power: number): number => Math.pow(1.09, Math.max(0, power - 1));

const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]!;

function temperSlots(kind: ItemKind, rarity: Rarity, random: () => number): TemperSlot[] {
  if (kind === 'keepsake') return [];
  const count = rarity === 'unique' ? 3 : rarity === 'rare' ? 2 : 1;
  const valid = Object.values(TEMPERS).filter((t) => t.kinds.includes(kind)).map((t) => t.id);
  return Array.from({ length: count }, () => {
    const pool = valid.slice();
    const options: TemperId[] = [];
    while (options.length < 3) options.push(pool.splice(Math.floor(random() * pool.length), 1)[0]!);
    return { options, chosen: null, tier: 0 };
  });
}

export function makeItem(def: DefId, power: number, rarity: Rarity, random: () => number, uid: number): Item {
  const { kind } = ITEMS[def];
  return { uid, kind, def, power, rarity, slots: temperSlots(kind, rarity, random), fresh: true };
}

export interface Roll {
  power: number; random: () => number; uid: number; kind?: ItemKind;
  /** 0 is normal; 1 roughly doubles the good stuff. */ luck?: number;
  /** Defs to skip while others remain, e.g. what's already carried. */ avoid?: Iterable<DefId>;
}

export function rollItem({ power, random, uid, kind, luck = 0, avoid }: Roll): Item {
  let wanted = kind;
  if (!wanted) {
    const r = random();
    wanted = r < 0.34 ? 'melee' : r < 0.62 ? 'armour' : r < 0.8 ? 'ranged' : 'keepsake';
  }
  const all = Object.values(ITEMS).filter((d) => d.kind === wanted && !STARTERS.includes(d.id)).map((d) => d.id);
  const skip = new Set(avoid);
  const fresh = all.filter((id) => !skip.has(id));
  const def = pick(fresh.length ? fresh : all, random);
  const r = random();
  const unique = 0.07 * (1 + luck);
  const rarity: Rarity = r < unique ? 'unique' : r < unique + 0.25 * (1 + luck) ? 'rare' : 'common';
  return makeItem(def, power, rarity, random, uid);
}

// ---------- Mods ----------

export const NO_MODS: Required<Mods> = Object.freeze({
  damage: 0, meleeDamage: 0, rangedDamage: 0, attackSpeed: 0, moveSpeed: 0, maxHp: 0, guard: 0, crit: 0,
  leech: 0, glow: 0, haste: 0, dodge: 0, dodgeCharges: 0, burn: 0, chill: 0, spark: 0, thorns: 0, knock: 0,
  dodgeBlast: 0, darts: 0, flask: 0, grit: 0, burst: 0,
});

/** Sum two sets of mods into a new one. */
export function addMods(a: Mods, b: Mods): Required<Mods> {
  const out: Required<Mods> = { ...NO_MODS, ...a };
  for (const key of Object.keys(b) as (keyof Mods)[]) out[key] += b[key] ?? 0;
  return out;
}

/** What the item itself grants. Armour's flat `hp` lives on its def and isn't included. */
export function itemMods(item: Item): Mods {
  const def = ITEMS[item.def];
  let mods: Mods = def.kind === 'keepsake' ? {} : { ...def.mods };
  for (const slot of item.slots) {
    if (slot.chosen && slot.tier > 0) mods = addMods(mods, TEMPERS[slot.chosen]!.tiers[slot.tier - 1]!);
  }
  return mods;
}

const LINES: Record<keyof Mods, string> = {
  damage: 'damage', meleeDamage: 'melee damage', rangedDamage: 'ranged damage', attackSpeed: 'attack speed',
  moveSpeed: 'move speed', maxHp: 'health', guard: 'damage ignored', crit: 'critical chance',
  leech: 'melee damage healed', glow: 'glow per kill', haste: 'keepsake recovery', dodge: 'dodge recovery',
  dodgeCharges: 'extra dodge', burn: 'chance to burn', chill: 'chance to chill', spark: 'chance to spark',
  thorns: 'damage returned to attackers', knock: 'knockback', dodgeBlast: 'damage when dodging through foes',
  darts: 'darts per bundle', flask: 'flask recovery', grit: 'damage below half health', burst: 'chance foes burst',
};
const COUNTS = new Set<keyof Mods>(['darts', 'dodgeCharges', 'dodgeBlast']);

/** Plain-English summary, one line per non-zero mod. */
export function modLines(mods: Mods): string[] {
  return (Object.keys(LINES) as (keyof Mods)[]).flatMap((key) => {
    const v = mods[key] ?? 0;
    if (!v) return [];
    const n = COUNTS.has(key) ? `${Math.round(v)}` : `${Math.round(Math.abs(v) * 100)}%`;
    return [`${v < 0 ? '-' : '+'}${n} ${LINES[key]}`];
  });
}
