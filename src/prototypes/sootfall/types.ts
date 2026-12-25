/**
 * Sootfall's shared contract. Simulation files (sim/) know nothing about three.js or the DOM;
 * models/, ui/, fx and audio only read simulation state and events.
 *
 * Units: 1 unit is roughly a metre, the hero is ~1.3 tall. Ground is the XZ plane at y = 0.
 * Angles: `facing` 0 looks along +z; direction = (sin facing, cos facing). Models face +z.
 * The camera looks from (+x, +y, +z) towards the target at 45° yaw, so up-screen is (-x, -z).
 */

export interface Vec { x: number; z: number }

// ---------- Items ----------

export type ArmourId =
  | 'soot' // starting: just a ragged scarf
  | 'kettle' | 'lampshade' | 'thimble' | 'acorn' | 'birdcage' | 'snailshell'
  | 'moth' | 'colander' | 'pinecone' | 'umbrella' | 'chimney' | 'matchbox';
export type MeleeId =
  | 'butterknife' // starting
  | 'scissor' | 'clockhands' | 'doorkey' | 'corkscrew' | 'ladle' | 'fountainpen'
  | 'comb' | 'candlestick' | 'plateshard' | 'fishhook' | 'matchstick' | 'canopeners' | 'chain';
export type RangedId =
  | 'catapult' // starting
  | 'hairpin' | 'peppermill' | 'peg' | 'spintop' | 'teaspoon' | 'blowpipe';
export type KeepsakeId =
  | 'cork' | 'musicbox' | 'bottlecap' | 'snowglobe' | 'firecracker'
  | 'beetlejar' | 'feather' | 'magnet' | 'teabag' | 'mirror';
export type ItemKind = 'melee' | 'armour' | 'ranged' | 'keepsake';
export type DefId = ArmourId | MeleeId | RangedId | KeepsakeId;
export type Rarity = 'common' | 'rare' | 'unique';

/** One step of a melee combo. Times in seconds. */
export interface Swing {
  shape: 'arc' | 'thrust' | 'slam' | 'spin';
  /** Time before the blow lands. Keep it tiny on fast weapons: weight belongs in `recover`. */
  windup: number;
  active: number;
  recover: number;
  reach: number;
  /** Full width of the arc in radians. For slam: `reach` is distance to the centre, `radius` its size. */
  arc: number;
  radius?: number;
  damage: number; // multiplier on the weapon's damage
  knock: number; // knockback speed, units/s
  lunge: number; // distance the hero slides forward
  /** 0–1, drives hit-stop, shake and sound. */
  weight: number;
  /** Which way the blade sweeps: 1 = hero's left to right, -1 = back. */
  side?: 1 | -1;
}

interface DefBase { name: string; blurb: string }
export interface MeleeDef extends DefBase {
  kind: 'melee'; id: MeleeId; damage: number; swings: Swing[];
  grip: 'one' | 'two' | 'twin';
  /** Built-in trait, in words, plus its numbers in `mods`. */
  trait: string; mods: Mods;
}
export interface RangedDef extends DefBase {
  kind: 'ranged'; id: RangedId; damage: number;
  /** Seconds between shots. */ rate: number;
  count: number; spread: number; speed: number; range: number; pierce: number; radius: number;
  shot: ShotKind; /** Lobbed shots fly over things and burst with this radius. */ blast?: number;
  trait: string; mods: Mods;
}
export interface ArmourDef extends DefBase {
  kind: 'armour'; id: ArmourId; hp: number; trait: string; mods: Mods;
}
export interface KeepsakeDef extends DefBase {
  kind: 'keepsake'; id: KeepsakeId; cooldown: number; /** Glow spent per use, 0 for none. */ glow: number;
  trait: string;
}
export type ItemDef = MeleeDef | RangedDef | ArmourDef | KeepsakeDef;

/** Additive modifiers. All default to 0. Fractions: 0.2 = +20%. */
export interface Mods {
  damage?: number; meleeDamage?: number; rangedDamage?: number;
  attackSpeed?: number; moveSpeed?: number; maxHp?: number;
  /** Fraction of damage ignored. */ guard?: number;
  crit?: number; /** Fraction of melee damage healed. */ leech?: number;
  /** Extra glow per hit, fraction. */ glow?: number;
  /** Keepsake cooldown reduction. */ haste?: number;
  /** Dodge cooldown reduction. */ dodge?: number;
  /** Extra dodge charges. */ dodgeCharges?: number;
  /** Chance per hit to ignite (damage over time). */ burn?: number;
  /** Chance per hit to chill (slow). */ chill?: number;
  /** Chance per hit to arc to nearby foes. */ spark?: number;
  /** Fraction of damage returned to melee attackers. */ thorns?: number;
  knock?: number; /** Damage dealt to foes the hero dodges through. */ dodgeBlast?: number;
  /** Extra darts per bundle. */ darts?: number; /** Flask cooldown reduction. */ flask?: number;
  /** Damage bonus while under half health. */ grit?: number;
  /** Chance that killed foes burst, hurting others. */ burst?: number;
}

/** Tempers are Sootfall's upgrades: passive, chosen per item, three tiers each. */
export type TemperId = string;
export interface TemperDef {
  id: TemperId; name: string; kinds: Exclude<ItemKind, 'keepsake'>[];
  /** Mods at tier 1, 2, 3. */ tiers: [Mods, Mods, Mods];
  /** One plain sentence with {n} replaced by the tier's main number, e.g. "12%". */
  text: string; values: [string, string, string];
  /** Points to go up to tier 1, 2, 3. */ cost: [number, number, number];
}
export interface TemperSlot { options: TemperId[]; chosen: TemperId | null; tier: 0 | 1 | 2 | 3 }

export interface Item {
  uid: number; kind: ItemKind; def: DefId; power: number; rarity: Rarity;
  /** 0–3 slots. Keepsakes have none. */ slots: TemperSlot[];
  /** Not seen in the bag yet. */ fresh: boolean;
}
export interface Loadout {
  melee: Item; armour: Item; ranged: Item;
  keepsakes: [Item | null, Item | null, Item | null];
}

// ---------- Level ----------

export const TILE = 2;
/** 0 = void/ash drop, 1 = floor, 2 = solid block (wall, building, furniture). */
export type Cell = 0 | 1 | 2;
export interface Rect { x0: number; z0: number; x1: number; z1: number } // world units, min/max
export type RoomKind = 'start' | 'path' | 'arena' | 'secret' | 'rest' | 'boss';
export interface Room {
  id: number; kind: RoomKind; name: string; rect: Rect; centre: Vec;
  theme: 'street' | 'kitchen' | 'attic' | 'cellar' | 'square';
}
export interface SpawnGroup { foe: FoeId; count: number; elite?: boolean }
export interface Encounter {
  id: number; room: number;
  /** Starts when the hero enters this. */ trigger: Rect;
  /** Ambush waves: the next starts when 2 or fewer foes of this encounter are left. */
  waves: SpawnGroup[][];
  /** Where foes appear. */ spawns: Vec[];
  /** Gate ids shut while it runs. Empty = an open skirmish. */ gates: number[];
}
export interface Gate { id: number; at: Vec; /** Axis the bar spans. */ axis: 'x' | 'z'; width: number }
export interface Chest { id: number; at: Vec; facing: number; tier: 'small' | 'grand' }
export interface Lamp { id: number; at: Vec; room: number } // checkpoint, relit by walking up to it
export interface Pot { id: number; at: Vec; look: 0 | 1 | 2 }
export type PropKind = string; // owned by the level + world files
export interface Prop { kind: PropKind; at: Vec; facing: number; scale: number; seed: number }
export type StationId = 'forge' | 'melt' | 'wick' | 'stall' | 'plug';
/** Somewhere to spend cinders, or leave from, in the hub. */
export interface Station { id: StationId; at: Vec; /** Half-size of the solid part, if any. */ half: Vec | null; name: string; does: string }
export type UpgradeId = 'wax' | 'quiver' | 'fletching' | 'flask' | 'wick' | 'spare';
/** The place a dungeon is set in; it changes with depth. */
export type BiomeId = 'town' | 'garden' | 'mould' | 'gutter' | 'sugar' | 'web';
export interface Level {
  biome: BiomeId; name: string;
  /** Only the hub has these. */ stations?: Station[];
  seed: number; threat: number;
  cols: number; rows: number; cells: Uint8Array; // Cell values, row-major: z * cols + x
  start: Vec; exit: Vec;
  rooms: Room[]; encounters: Encounter[]; gates: Gate[]; chests: Chest[]; lamps: Lamp[]; pots: Pot[];
  props: Prop[]; // decoration only: anything solid is also a solid cell
  /** Polyline from the start to the boss, for the "way forward" marker and minimap. */ path: Vec[];
}

// ---------- Actors ----------

export type HeroState = 'idle' | 'move' | 'attack' | 'shoot' | 'dodge' | 'cast' | 'dead' | 'victory';
export interface Hero {
  at: Vec; vel: Vec; facing: number; radius: number;
  state: HeroState; /** Seconds in this state (or this swing). */ time: number;
  /** Which swing of the combo is playing. */ swing: number;
  /** Seconds left of each phase scaled by attack speed; models read swingPhase + phaseT. */
  phase: 'windup' | 'active' | 'recover' | null; /** 0–1 through the phase. */ phaseT: number;
  hp: number; maxHp: number; glow: number; maxGlow: number;
  darts: number; maxDarts: number; /** 0–1 towards the next dart growing back. */ dartRefill: number;
  flaskCooldown: number; flaskTime: number; // seconds left, full time
  dodgeCharges: number; maxDodgeCharges: number; dodgeCooldown: number;
  keepsakes: { cooldown: number; time: number }[]; // same order as loadout.keepsakes
  hurt: number; // seconds of hit flash left
  invulnerable: number;
  lives: number; level: number; xp: number; xpNext: number; points: number; // unspent temper points
  cinders: number; // currency
  buffs: { id: KeepsakeId; left: number; time: number }[];
}

export type FoeId =
  | 'ashlouse' // chaff: small pill-bug, swarms, quick nips
  | 'thimbler' // weevil behind a thimble shield: blocks frontal hits
  | 'dustmoth' // flier: keeps away, spits fans of dust
  | 'matchmite' // runs in with a lit match head and bursts
  | 'crockback' // hermit crab in a flowerpot: slow, then a long charge
  | 'tallowgrub' // support: candle-wax grub that shields and speeds up others
  | 'bobbin' // spider on a cotton reel: lobs snares, calls ashlice
  | 'staghorn' // heavy: stag beetle with a bread-knife, big slams
  | 'samovar' // boss, town: Old Samovar, a giant crab living in a brass urn
  | 'snuffer' | 'clinker' // town
  | 'trowelback' | 'pipspitter' | 'rosewater' // garden; boss: Lady Rosewater
  | 'puffcap' | 'yeastling' | 'loaf' // mould; boss: Grandfather Loaf
  | 'skimmer' | 'brolly' | 'hairclog' // gutter; boss: Madam Hairclog
  | 'tongsman' | 'prismite' | 'treacle' // sugar; boss: Queen Treacle
  | 'dangler' | 'needler' | 'meterman'; // web; boss: The Meterman
export type Material = 'tin' | 'crock' | 'shell' | 'wax' | 'wood' | 'brass' | 'soft' | 'glass' | 'wet';
export type Voice = 'growl' | 'hiss' | 'puff' | 'boil' | 'squelch' | 'chime' | 'zap' | 'snip' | 'thud' | 'rustle';
export type FoeState = 'spawn' | 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dying';
export interface FoeDef {
  id: FoeId; name: string; hp: number; damage: number; speed: number; radius: number; height: number;
  xp: number; /** Knockback resistance 0–1. */ heavy: number; flies?: boolean;
  /** Relative cost when the level fills a wave. */ cost: number;
  /** What it sounds like when hit, and when it attacks. */ material: Material; voice?: Voice;
  /** chaff: comes in crowds, few hits. ranged: takes a ranged turn. bomb: chaff that needs no turn. Unset: melee. */
  role?: 'chaff' | 'ranged' | 'bomb';
  /** Chance of dropping gear. */ drop?: number;
  /** Bosses only: what the HUD says when it arrives and when it changes phase. */ boss?: { wakes: string; turns: string };
}
export type EliteMod = 'swift' | 'thorned' | 'ashen' | 'bulky' | 'sparking';
export interface Foe {
  uid: number; id: FoeId; at: Vec; vel: Vec; facing: number; radius: number;
  state: FoeState; time: number; /** Name of the current move, e.g. 'nip', 'charge', 'steam'. */ move: string;
  /** Length of the current state when it has one, so models can use time / span. */ span: number;
  hp: number; maxHp: number; hurt: number; elite: EliteMod | null; encounter: number;
  shield: number; // > 0 while warded by a tallowgrub
  burning: number; chilled: number; stunned: number; // seconds left
  phase: number; // boss phase, 0 for others
  /** Private scratch for the AI. `mem.away` = 1 while it can't be touched. */ mem: Record<string, number>;
}
export type ShotKind = 'pebble' | 'pin' | 'pepper' | 'peg' | 'top' | 'spoonful' | 'dart' | 'dust' | 'snare' | 'steam' | 'ember'
  | 'seed' | 'spore' | 'bubble' | 'sugar' | 'needle' | 'spark';
export interface Shot {
  uid: number; kind: ShotKind; from: 'hero' | 'foe'; at: Vec; y: number; vel: Vec; radius: number;
  damage: number; left: number; pierce: number; hit: Set<number>;
  /** Lobbed: lands at `to` after `time` seconds and bursts. */
  lob?: { from: Vec; to: Vec; t: number; time: number; blast: number; leaves?: { kind: Zone['kind']; radius: number; seconds: number } };
}
/** Ground warning. Something lands when t reaches time. */
export interface Telegraph {
  uid: number; at: Vec; shape: 'circle' | 'cone' | 'line'; facing: number;
  /** circle: radius. cone: length. line: length. */ size: number;
  /** cone: full angle. line: width. */ width: number;
  t: number; time: number; owner: number;
}
/** Lingering ground effect. */
export interface Zone { uid: number; at: Vec; radius: number; left: number; time: number; 
  /** fire, steam, thorn, spore, spark hurt. snare, treacle, puddle slow. */
  kind: 'fire' | 'steam' | 'snare' | 'frost' | 'tea' | 'thorn' | 'spore' | 'spark' | 'treacle' | 'puddle' }
export interface Pickup {
  uid: number; at: Vec; vel: Vec; y: number; age: number;
  kind: 'cinder' | 'darts' | 'crumb' /* heals */ | 'item'; amount: number; item?: Item;
  /** Seconds before it can be pulled in, if longer than usual. */ wait?: number;
}
/** Fighting on the hero's side for a while. */
export interface Ally { uid: number; at: Vec; facing: number; left: number; time: number; kind: 'beetle'; swing: number }

// ---------- Events: what fx, audio and ui react to ----------

export type GameEvent =
  | { type: 'swing'; shape: Swing['shape']; at: Vec; facing: number; reach: number; arc: number; radius: number; side: 1 | -1; weight: number; weapon: MeleeId; time: number }
  | { type: 'hit'; at: Vec; y: number; dir: Vec; damage: number; crit: boolean; weight: number; target: FoeId; by: 'melee' | 'ranged' | 'burn' | 'magic' }
  | { type: 'block'; at: Vec; dir: Vec }
  | { type: 'kill'; at: Vec; dir: Vec; foe: FoeId; elite: boolean; streak: number }
  | { type: 'shoot'; at: Vec; facing: number; kind: ShotKind }
  | { type: 'empty' } // tried to shoot without darts
  | { type: 'impact'; at: Vec; y: number; kind: ShotKind }
  | { type: 'blast'; at: Vec; radius: number; tone: 'fire' | 'steam' | 'dust' | 'glow' | 'frost' | 'leaf' | 'spore' | 'water' | 'sugar' | 'spark' }
  | { type: 'arc'; from: Vec; to: Vec }
  | { type: 'dodge'; at: Vec; dir: Vec }
  | { type: 'hurt'; at: Vec; dir: Vec; damage: number; weight: number }
  | { type: 'heal'; at: Vec; amount: number; by: 'flask' | 'crumb' | 'leech' | 'magic' }
  | { type: 'keepsake'; id: KeepsakeId; at: Vec; facing: number }
  | { type: 'denied'; why: string } // not enough glow, on cooldown
  | { type: 'spawn'; at: Vec; foe: FoeId; elite: boolean }
  | { type: 'foe-attack'; at: Vec; foe: FoeId; move: string }
  | { type: 'pot'; at: Vec; id: number }
  | { type: 'chest'; at: Vec; id: number; tier: Chest['tier'] }
  | { type: 'drop'; at: Vec; rarity: Rarity }
  | { type: 'pickup'; at: Vec; kind: Pickup['kind']; amount: number; item?: Item }
  | { type: 'gates'; shut: boolean; ids: number[] }
  | { type: 'wave'; encounter: number; wave: number; of: number }
  | { type: 'clear'; encounter: number; at: Vec }
  | { type: 'lamp'; at: Vec; id: number }
  | { type: 'room'; room: Room }
  | { type: 'level-up'; level: number }
  | { type: 'boss'; what: 'arrive' | 'phase' | 'dead'; phase: number }
  | { type: 'death'; lives: number }
  | { type: 'respawn'; at: Vec }
  | { type: 'way-out'; at: Vec }
  | { type: 'end'; won: boolean };

/** One frame's controls, already turned into world space. */
export interface Controls {
  /** Length 0–1. */ move: Vec;
  /** World point under the mouse, or null on touch/keyboard (then the sim auto-aims). */ aim: Vec | null;
  attack: boolean; // held
  shoot: boolean; // held
  /** The rest are true for one frame. */ dodge: boolean; flask: boolean; keepsake: -1 | 0 | 1 | 2;
}

/** What the rest of the prototype reads. Implemented by Game in sim/game.ts. */
export interface GameView {
  level: Level; hero: Hero; loadout: Loadout; bag: Item[]; time: number;
  foes: Foe[]; shots: Shot[]; pickups: Pickup[]; telegraphs: Telegraph[]; zones: Zone[]; allies: Ally[];
  openChests: Set<number>; litLamps: Set<number>; brokenPots: Set<number>; shutGates: Set<number>;
  encounter: { id: number; wave: number; of: number } | null;
  /** Levels bought at the hub, and what its stall has left (null = sold). */
  upgrades: Record<UpgradeId, number>; stock: (Item | null)[];
  boss: Foe | null; kills: number; threat: number; over: 'won' | 'lost' | null;
  /** The boss is dead: what's left is gathering and leaving. `over` waits for the way out. */ won: boolean;
  /** Where to leave from, once it has opened. */ wayOut: Vec | null;
  /** Combined stats of everything worn. */ mods: Required<Mods>;
  /** Average item power. */ power: number;
}

/** What a foe's AI may do. Implemented by the game, used by sim/foes.ts. */
export interface Arena {
  readonly hero: Hero; readonly foes: Foe[]; readonly level: Level;
  random(): number;
  /** Walking direction towards the hero around walls (flow field), unit length. */ pathTo(from: Vec): Vec;
  clearLine(a: Vec, b: Vec): boolean;
  /** Hurt the hero if they're in the shape. Returns whether it hit. */
  strike(foe: Foe, shape: { at: Vec; shape: 'circle' | 'cone' | 'line'; facing: number; size: number; width: number }, damage: number, knock: number): boolean;
  warn(foe: Foe, w: { at: Vec; shape: Telegraph['shape']; facing: number; size: number; width: number; time: number }): void;
  unwarn(foe: Foe): void;
  shoot(foe: Foe, s: { kind: ShotKind; facing: number; speed: number; damage: number; radius: number; range: number }): void;
  /** Thrown in an arc; the landing warns itself. `leaves` grows where it lands even if the thrower is gone. */
  lob(foe: Foe, s: { kind: ShotKind; to: Vec; time: number; blast: number; damage: number; leaves?: { kind: Zone['kind']; radius: number; seconds: number } }): void;
  zone(kind: Zone['kind'], at: Vec, radius: number, seconds: number): void;
  summon(foe: Foe, id: FoeId, at: Vec): void;
  emit(event: GameEvent): void;
}
