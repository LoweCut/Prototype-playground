/**
 * The contract between the parts of Under Five Peaks. The simulation (`sim/`, `data/`) knows nothing of
 * three.js or the DOM. The view, sound and UI read `State` and each frame's `GameEvent`s and never write to them.
 *
 * Units: 1 = one tile, seconds, radians. x right, y UP. Tile (tx, ty) covers [tx, tx+1] × [ty, ty+1].
 * Bodies: `x` is the centre, `y` the FEET. The play plane is z = 0; solid tiles span z -1..1; back walls sit at z = -1.
 */
import type {
  ArmourId, BiomeId, BossId, CurioId, FoeKind, GourdId, ItemId, ModId, NpcId, Part, PickId, PowerId, RelicId, SetId, ThingKind, TileId, UseId, WeaponId,
} from './ids';
import type { World } from './sim/grid';

export interface Vec { x: number; y: number }

// ---------------------------------------------------------------- input
/** One step of intent. `*Pressed` is true for exactly one step, `*Held` while down. */
export interface Input {
  moveX: number; moveY: number;           // -1..1; moveY < 0 is down (drop through platforms, aim down)
  jumpPressed: boolean; jumpHeld: boolean;
  dodgePressed: boolean;
  /** Use what's in hand: the weapon (hold to keep swinging), or the belt item picked: a pick digs, others place, eat or summon. */
  strikePressed: boolean; strikeHeld: boolean;
  /** Hold to charge, release to strike. Direction picks the stance: neutral/up = smash, forward = thrust, down = pillar. */
  heavyPressed: boolean; heavyHeld: boolean;
  /** Shortcut (K, RT, the touch Dig button): takes the best pick carried in hand and digs with it. The mouse never sets it. */
  digHeld: boolean;
  /** With digHeld or strike-placing: work on the back wall instead. */
  wall: boolean;
  /** World point aimed at. */
  aimX: number; aimY: number;
  /** false (touch, pad, "smart cursor"): the point is only a direction; the sim picks the sensible tile that way. */
  precise: boolean;
  /** 0-7: take that hotbar slot in hand (again: back to the weapon). -1: weapon in hand. null: no change. */
  hotbar: number | null;
  sipPressed: boolean;
  /** 0-2, which equipped power to cast. */
  power: 0 | 1 | 2 | null;
  interactPressed: boolean;
}

// ---------------------------------------------------------------- actions, shared by every creature
/** How a strike looks. The humanoid rig plays all of them; creatures map them to their own poses. */
export type Anim =
  | 'slashA' | 'slashB' | 'slashC' | 'spin'      // light combo: over, back, under, finisher
  | 'smash' | 'thrust' | 'pillar'                // heavies
  | 'dig' | 'place' | 'shoot' | 'throw' | 'cast' | 'slam' | 'leap' | 'charge' | 'bite' | 'dive' | 'roar' | 'guard';
/** windup → active → recover. Views pose from `anim`, `phase` and `k` alone. */
export interface Action {
  move: string;                                   // unique name, for sounds and special cases
  anim: Anim;
  phase: 'windup' | 'active' | 'recover';
  k: number;                                      // 0-1 through this phase
  duration: number;                               // seconds this phase lasts
  /** Direction of the blow: 0 = right, PI/2 = up. */
  angle: number;
  charge: number;                                 // 0-1
  reach: number;                                  // tiles
}

export interface Body { x: number; y: number; vx: number; vy: number; w: number; h: number; facing: 1 | -1; grounded: boolean; inLiquid: 0 | 1 | 2; inWeb: boolean }

// ---------------------------------------------------------------- items
export interface Stack { id: ItemId; n: number; mod?: ModId }
export type Rarity = 0 | 1 | 2 | 3 | 4;           // plain, fine, rare, storied, of the peak
export type ItemKind = 'block' | 'wall' | 'thing' | 'material' | 'weapon' | 'pick' | 'armour' | 'curio' | 'gourd' | 'use' | 'summon';
export interface Stats {
  defence: number; maxHealth: number;
  damage: number; crit: number; speed: number; dig: number; focus: number; luck: number;   // fractions added to 1 (crit: chance)
  regen: number;                                  // health per second
}
export interface ItemInfo {
  id: ItemId; name: string; kind: ItemKind; rarity: Rarity;
  /** One plain line: what it does. */ text: string;
  /** Two dry sentences and a sting. Weapons, armour, curios, summons. */ lore?: string;
  stack: number; value: number;
  /** kind 'block'/'wall'/'thing' */ tile?: TileId; wall?: number; thing?: ThingKind;
  stats?: Partial<Stats>;
  set?: SetId; part?: Part;
  weapon?: WeaponInfo;
  /** pick: tier 0-4 */ tier?: number;
  /** gourd */ sips?: number; heal?: number;
}
export type StrikeEffect =
  | 'none' | 'lure' | 'pull' | 'quarry' | 'slowfifth' | 'digs' | 'windcutter' | 'tether' | 'backstab' | 'bloom' | 'bend' | 'burn' | 'erupt' | 'thunder' | 'grow' | 'vault';
export interface WeaponInfo {
  damage: number; reach: number;                  // tiles from the shoulder
  /** Light strikes per second. */ rate: number;
  knock: number; effect: StrikeEffect;
}
export interface SetInfo { id: SetId; name: string; tier: 1 | 2 | 3 | 4; /** With 2 and with 3 pieces worn. */ two: string; three: string }

export interface Recipe { out: ItemId; n: number; need: { id: ItemId; n: number }[]; station: ThingKind | null; /** Boss that must be beaten first. */ after?: BossId }

/** What a humanoid wears. The view builds models from this alone. */
export interface Look { head: SetId | null; body: SetId | null; legs: SetId | null; weapon: WeaponId; pick: PickId; gourd: GourdId }

// ---------------------------------------------------------------- hero
export type HeroState = 'move' | 'dodge' | 'strike' | 'heavy' | 'dig' | 'place' | 'sip' | 'cast' | 'hurt' | 'climb' | 'boulder' | 'dead';
export interface Hero extends Body {
  state: HeroState; time: number; length: number; // seconds in this state, and how long it lasts (Infinity if held)
  action: Action | null;
  health: number; maxHealth: number;
  stamina: number; maxStamina: number;            // dodges and heavies; back within ~1.5 s
  /** 0-3, fractional while building. Heavies spend whole points. */
  focus: number;
  will: number;                                   // the currency; half is dropped on death
  sips: number; maxSips: number;
  /** Seconds left before sipping again. */ sipWait: number;
  invulnerable: number;                           // seconds left
  jumps: number;                                  // air jumps left
  fallFrom: number;                               // highest y since last grounded
  aim: number;                                    // angle to the pointer
  /** Tile or thing being worked on, for the cursor. ok: in reach and allowed. */
  target: { x: number; y: number; w: number; h: number; mode: 'dig' | 'place' | 'wall'; ok: boolean; /** pick too weak */ tough: boolean } | null;
  /** Hotbar slot in hand, or -1 for the weapon. */ hand: number;
  look: Look;                                     // what's visible: looks slots over worn gear
  stats: Stats;
  /** Pieces worn per set. */ sets: Partial<Record<SetId, number>>;
  powers: (PowerId | null)[];                     // 3 equipped
  known: PowerId[];
  cooldowns: Record<PowerId, number>;             // seconds left
  relics: RelicId[];
  /** Timed effects, seconds left. */
  buffs: Partial<Record<'iron' | 'swift' | 'night' | 'burn' | 'poison' | 'slow' | 'fresh' | 'flags' | 'decoyed', number>>;
  flags: number;                                  // General of Paper Flags stacks
}
export interface Bag {
  slots: (Stack | null)[];                        // 40; the first 8 are the hotbar
  weapon: Stack; gourd: Stack;                    // picks are ordinary belt items, held in `slots`
  armour: Record<Part, Stack | null>;
  /** Shown instead of the armour. */ looks: Record<Part, ArmourId | null>;
  /** 4 once two relics are owned, 2 before. */ curios: (Stack | null)[];
  /** Everything ever held, for the "new" mark, recipes and looks. */ seen: Set<ItemId>;
}

// ---------------------------------------------------------------- creatures
export type FoeState = 'idle' | 'move' | 'strike' | 'hurt' | 'stagger' | 'bound' | 'burrow' | 'dying' | 'intro' | 'shift';
export interface Foe extends Body {
  id: number; kind: FoeKind; boss: boolean;
  /** Bigger, harder, wears a drop: always leaves gear. */ elite: boolean;
  state: FoeState; time: number; length: number;
  action: Action | null;
  health: number; maxHealth: number; damage: number; defence: number;
  /** 0-1: how much knockback gets through. */ knock: number;
  flash: number;                                  // seconds since last hit counts up; view uses < 0.1
  bound: number;                                  // seconds left frozen by `bind`
  slow: number; burn: number;                     // seconds left
  phase: number;                                  // bosses: 1..3
  /** Golem glaze, Old Kiln's gold skin: no damage until a heavy cracks it. */ armoured: boolean;
  /** Tilt for flyers, crawlers on walls, burrowers. 0 = upright. */ angle: number;
  /** Worms and long things: past points, head first. */ trail: Vec[];
  /** Free for the AI, saved nowhere. */ mind: Record<string, number>;
  target: Vec;
}
export interface Npc extends Body {
  id: NpcId; name: string;
  home: Vec | null;
  talking: boolean;
  /** 'arrive': walking in for the first time. */ mood: 'idle' | 'walk' | 'sit' | 'arrive' | 'scared';
}
/** A hair clone or decoy, posed like the hero. */
export interface Double extends Body { id: number; kind: 'hair' | 'decoy'; life: number; action: Action | null; look: Look }

// ---------------------------------------------------------------- things in flight and on the ground
export type ShotKind =
  | 'windcutter' | 'petal' | 'spark'              // hero
  | 'arrow' | 'emberling' | 'webspit' | 'dust' | 'coal'   // small foes
  | 'bellwave' | 'gavel' | 'sandblade' | 'needle' | 'drip' | 'shard' | 'peachpit';   // bosses
export interface Shot { id: number; kind: ShotKind; side: 'hero' | 'foe'; x: number; y: number; vx: number; vy: number; r: number; damage: number; life: number; age: number; gravity: number; pierce: number; angle: number; owner: number }
export type ZoneKind = 'fire' | 'firering' | 'shock' | 'twister' | 'web' | 'bloom' | 'thread' | 'pillar' | 'sandcloud';
/** An area effect. `warning` means drawn but not yet hurting. (x, y) is its base centre; thread runs to (x2, y2). */
export interface Zone { id: number; kind: ZoneKind; side: 'hero' | 'foe'; x: number; y: number; x2: number; y2: number; r: number; age: number; life: number; warning: number; damage: number }
export interface Drop extends Vec { id: number; stack: Stack | null; /** or */ will: number; heal: number; vx: number; vy: number; age: number; magnet: boolean }

export interface Thing {
  id: number; kind: ThingKind; x: number; y: number; w: number; h: number;   // bottom-left tile
  hp: number;
  /** tree height, pot shape, banner cloth... */ variant: number;
  open: boolean;                                  // door, chest
  /** chest */ loot?: (Stack | null)[];
  /** altar */ power?: PowerId;
  biome: BiomeId;
  /** Seconds since last struck, for a shake. */ hit: number;
}

// ---------------------------------------------------------------- events
export type HitHow = 'light' | 'heavy' | 'shot' | 'power' | 'thorn' | 'zone' | 'burn';
export type GameEvent =
  | { type: 'step'; x: number; y: number; tile: TileId } | { type: 'jump'; x: number; y: number; air: boolean } | { type: 'land'; x: number; y: number; speed: number; tile: TileId }
  | { type: 'dodge'; x: number; y: number; dir: number; perfect: boolean }
  | { type: 'swing'; who: 'hero' | 'double' | number; move: string; anim: Anim; x: number; y: number; angle: number; reach: number; charge: number; weapon?: WeaponId }
  | { type: 'chargeready'; points: number } | { type: 'focus'; points: number }
  | { type: 'chip'; x: number; y: number; tile: TileId; left: number; tough: boolean }      // a pick blow; left = 0-1 of it remaining
  | { type: 'break'; x: number; y: number; tile: TileId }                                   // a tile gone
  | { type: 'wallbreak'; x: number; y: number; wall: number }
  | { type: 'place'; x: number; y: number; tile: TileId | null; thing: ThingKind | null; wall: number }
  | { type: 'thinghit'; id: number; thing: ThingKind; x: number; y: number }
  | { type: 'thingbreak'; id: number; thing: ThingKind; x: number; y: number; w: number; h: number; biome: BiomeId }
  | { type: 'open'; thing: ThingKind; x: number; y: number; open: boolean }
  | { type: 'hit'; foe: number; kind: FoeKind; x: number; y: number; dx: number; dy: number; damage: number; power: number; crit: boolean; how: HitHow }  // power 0-1
  | { type: 'clank'; foe: number; x: number; y: number }                                    // blow turned away by glaze or guard
  | { type: 'crack'; foe: number; x: number; y: number }                                    // glaze broken
  | { type: 'kill'; foe: number; kind: FoeKind; elite: boolean; boss: boolean; x: number; y: number; dx: number; dy: number }
  | { type: 'tell'; foe: number; kind: FoeKind; anim: Anim; x: number; y: number }
  | { type: 'notice'; foe: number; kind: FoeKind; x: number; y: number }
  | { type: 'hurt'; x: number; y: number; dx: number; damage: number; power: number } | { type: 'heal'; x: number; y: number; amount: number }
  | { type: 'shoot'; shot: ShotKind; x: number; y: number; angle: number } | { type: 'impact'; shot: ShotKind; x: number; y: number }
  | { type: 'blast'; x: number; y: number; r: number; power: number } | { type: 'zone'; kind: ZoneKind; x: number; y: number; r: number }
  | { type: 'power'; power: PowerId; x: number; y: number } | { type: 'sip'; x: number; y: number }
  | { type: 'pickup'; stack: Stack; fresh: boolean; x: number; y: number }                  // fresh: never held before
  | { type: 'will'; amount: number } | { type: 'full' }                                     // bag full
  | { type: 'craft'; stack: Stack } | { type: 'equip'; id: ItemId; part: Part | 'weapon' | 'gourd' | 'curio' } | { type: 'set'; set: SetId; pieces: number }
  | { type: 'denied'; why: string }                                                         // short sentence for the player
  | { type: 'learn'; power: PowerId } | { type: 'relicoffer'; boss: BossId } | { type: 'relic'; relic: RelicId }
  | { type: 'boss'; boss: BossId; foe: number; stage: 'coming' | 'enter' | 'shift' | 'beaten' | 'left'; x: number; y: number }
  | { type: 'biome'; biome: BiomeId; name: string } | { type: 'dusk'; red: boolean } | { type: 'dawn' }
  | { type: 'arrive'; npc: NpcId; name: string } | { type: 'housed'; npc: NpcId; name: string }
  | { type: 'say'; npc: NpcId; text: string }
  | { type: 'goal'; id: string; title: string; done: boolean }                              // done: finished, else newly set
  | { type: 'death'; x: number; y: number; lost: number } | { type: 'respawn'; x: number; y: number }
  | { type: 'won' };

// ---------------------------------------------------------------- the whole game
export interface Goal { id: string; title: string; hint: string; have: number; need: number; /** where to go, if somewhere */ at: Vec | null }
export type Prompt = { kind: 'chest' | 'talk' | 'altar' | 'station' | 'door' | 'shrine'; label: string; x: number; y: number; thing?: number; npc?: NpcId };

export interface State {
  seed: number; time: number;                     // seconds played
  /** 0-1 round the clock: 0 dawn, DAY_PART dusk. */ clock: number; day: number; night: boolean; redMoon: boolean;
  world: World;
  hero: Hero; bag: Bag;
  foes: Foe[]; npcs: Npc[]; doubles: Double[]; shots: Shot[]; zones: Zone[]; drops: Drop[];
  biome: BiomeId;
  boss: number | null;                            // foe id
  beaten: BossId[];
  goal: Goal | null; goalsDone: string[];
  prompt: Prompt | null;
  /** Relic choice waiting for an answer: one of three. */ offer: { boss: BossId; relics: RelicId[] } | null;
  mode: 'play' | 'dead' | 'won'; modeTime: number;
  tally: { kills: number; deaths: number; dug: number; placed: number; crafted: number; chests: number };
  /** kills since the last gear drop, and how many of each. */ pity: number; kills: Partial<Record<FoeKind, number>>;
  /** Tiles the hero has seen lit, one byte each, for the map. */ seen: Uint8Array;
  events: GameEvent[];
  nextId: number;
  random: () => number;
}

export interface ShopLine { id: ItemId; price: number; n: number }

/** What the UI calls. All return false (and push a `denied` event) when they can't. */
export interface Game {
  readonly state: State;
  step(dt: number, input: Input): void;           // any dt up to 0.1; splits into steps of 1/60 s
  drain(): GameEvent[];
  // bag. Slot numbers are Bag.slots indexes.
  move(from: number, to: number): boolean;        // swap or merge
  equip(slot: number): boolean;                   // wear or wield it; what it replaces goes back in the slot
  unequip(part: Part | 'curio0' | 'curio1' | 'curio2' | 'curio3'): boolean;
  setLook(part: Part, id: ArmourId | null): boolean;
  toss(slot: number): boolean; sort(): void;
  recipes(): { recipe: Recipe; can: boolean; near: boolean }[];   // known ones: some ingredient seen. Nearby chests count
  craft(recipe: Recipe): boolean;
  setPower(slot: 0 | 1 | 2, power: PowerId | null): boolean;
  takeRelic(id: RelicId): boolean;
  // chest open in front of the hero
  chest(): Thing | null; chestTake(i: number): boolean; chestPut(slot: number): boolean; chestTakeAll(): boolean; closeChest(): void;
  // people
  talk(npc: NpcId): { text: string; shop: ShopLine[] | null; reforge: boolean; looks: boolean };
  buy(npc: NpcId, i: number): boolean; sell(slot: number): boolean; reforge(part: Part | 'weapon'): boolean; reforgeCost(part: Part | 'weapon'): number;
  /** Whether the room round the hero would do, line by line. */ house(): { ok: boolean; lines: { label: string; ok: boolean }[]; };
  revive(): void;
  save(): string;
}

// ---------------------------------------------------------------- view
import type { Group } from 'three';
export interface Frame { state: State; events: readonly GameEvent[]; /** 0 during a hit-stop */ dt: number; /** always runs */ realDt: number; time: number; calm: boolean; camera: { x: number; y: number; halfW: number; halfH: number } }
export interface ViewPart { readonly group: Group; update(frame: Frame): void; dispose(): void }
export type { UseId, CurioId };
