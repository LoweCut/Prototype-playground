/**
 * The contract between the parts of The Unrung Bell. The simulation (`sim/`) knows nothing about
 * three.js or the DOM. The view, sound and UI read `GameView` and the frame's `GameEvent`s, and never write to it.
 *
 * Units: metres, seconds, radians. Y is up. Yaw 0 faces +Z; forward is (sin yaw, cos yaw).
 * Right of forward is (-cos yaw, sin yaw). Models are built facing +Z with their feet at y = 0.
 */

export interface Vec { x: number; y: number; z: number }

// ---------------------------------------------------------------- input

/** One frame of intent. `*Pressed` is true for exactly one step; `*Held` for as long as it's down. */
export interface Input {
  /** World space (already turned by the camera), length 0-1. */
  moveX: number; moveZ: number;
  sprintHeld: boolean;
  dodgePressed: boolean;
  lightPressed: boolean;
  heavyPressed: boolean; heavyHeld: boolean;
  guardPressed: boolean; guardHeld: boolean;
  /** Tap fires at the locked foe (or straight ahead); held past `AIM_AFTER` aims freely and fires on release. */
  shootPressed: boolean; shootHeld: boolean;
  /** Pick a tool directly, or null. */
  tool: ToolId | null;
  nextTool: boolean;
  lockPressed: boolean;
  /** -1 / 1: move the lock to the next foe that way on screen. */
  lockShift: number;
  gourdPressed: boolean;
  stillPressed: boolean;
  spiritPressed: boolean;
  /** Talk, rest, open, recover embers. */
  interactPressed: boolean;
  /** Where the camera looks: free aim uses both. Pitch up is positive. */
  aimYaw: number; aimPitch: number;
}
export const AIM_AFTER = 0.16;

// ---------------------------------------------------------------- strikes

/** How a strike looks. Every humanoid rig can play all of them. */
export type StrikeAnim =
  | 'slashR' | 'slashL' | 'rise' | 'overhead' | 'thrust' | 'sweep' | 'spin' | 'slam' | 'leap' | 'charge'
  | 'kick' | 'shoot' | 'throw' | 'cast' | 'roar' | 'grab';

/** windup → active → recover. The view poses from `phase` and `k` alone, so timing changes need no animation work. */
export interface ActionView {
  /** Unique name of the move, for sound and special cases. */
  move: string;
  anim: StrikeAnim;
  phase: 'windup' | 'active' | 'recover';
  /** 0-1 through this phase. */
  k: number;
  /** Seconds this phase lasts. */
  duration: number;
  /** A red strike: a plain guard doesn't stop it and a dodge doesn't slip it. Parry it, or be elsewhere. */
  fury: boolean;
  /** 0-1: heavy's charge, or the fire lance's. */
  charge: number;
  /** How far the strike reaches, for trails and ground marks. */
  reach: number;
}

// ---------------------------------------------------------------- hero

export type ToolId = 'needles' | 'lance' | 'thread' | 'wheel';
export type HeroState =
  | 'move' | 'dodge' | 'light' | 'heavy' | 'guard' | 'parry' | 'aim' | 'shoot' | 'drink' | 'still' | 'spirit'
  | 'fatal' | 'hurt' | 'down' | 'broken' | 'rest' | 'dead';

export interface HeroView {
  pos: Vec; yaw: number;
  /** Metres per second over the ground, in world space. */
  vx: number; vz: number;
  state: HeroState;
  /** Seconds in this state, and how long it lasts (Infinity if it's held). */
  time: number; length: number;
  action: ActionView | null;
  sprinting: boolean;
  health: number; maxHealth: number;
  /** Health lost through a guard, that landing hits wins back. Drawn faded after `health`. */
  regain: number;
  stamina: number; maxStamina: number;
  /** Shots. Parries and staff hits refill it. */
  qi: number; maxQi: number;
  /** 0-3, fractional while building. Heavies spend whole points. */
  focus: number;
  gourd: number; maxGourd: number;
  tool: ToolId;
  /** Tools found so far. */
  tools: ToolId[];
  aiming: boolean;
  /** 0-1 while charging the lance. */
  shotCharge: number;
  /** Seconds until ready, and the full wait. */
  stillCooldown: number; stillMax: number;
  spirit: SpiritId | null; spiritCooldown: number; spiritMax: number;
  /** Every spirit won so far; one follows at a time, chosen at a shrine. */
  spirits: SpiritId[];
  embers: number;
  /** Parries in a row without being hit: raises the bell's pitch. */
  chain: number;
  invulnerable: boolean;
  /** Id of the foe locked on to. */
  lock: number | null;
  sparks: SparkId[];
}

// ---------------------------------------------------------------- foes

export type FoeKind =
  | 'howler' | 'lantern' | 'crane' | 'drummer' | 'warden' | 'hound' | 'archer' | 'oarsman'
  | 'general' | 'abbot' | 'belleater' | 'gaoler' | 'smith' | 'huntress';
export type FoeState = 'idle' | 'notice' | 'move' | 'strike' | 'hurt' | 'reeling' | 'toppled' | 'held' | 'dying' | 'dead' | 'intro' | 'shift';

export interface FoeView {
  id: number; kind: FoeKind; boss: boolean;
  /** Shown on the boss bar. */
  name: string;
  pos: Vec; yaw: number; vx: number; vz: number;
  /** Body radius and full height, for hits, labels and the lock mark. */
  radius: number; height: number;
  state: FoeState; time: number; length: number;
  action: ActionView | null;
  health: number; maxHealth: number;
  /** 0-1: full means it reels (white border); a charged heavy or lance shell then topples it. */
  poise: number;
  /** Reeling: open to being toppled. */
  open: boolean;
  /** Toppled: open to a fatal blow. */
  fatal: boolean;
  /** Bosses: 1 or 2. */
  phase: number;
  awake: boolean;
  /** Holding a shield up: staff and needles from the front glance off (a 'block' event). Absent for foes without one. */
  shielded?: boolean;
}

// ---------------------------------------------------------------- shots and hazards

export type ShotKind =
  | 'needle' | 'shell' | 'thread' | 'wheel'  // hero; the wheel flies out and comes back
  | 'arrow' | 'hook' | 'slag'                // foes: marble arrow, the gaoler's spiked weight, a lump of molten iron
  | 'lantern' | 'feather' | 'bead' | 'ring'; // foes: ember, bronze feather, prayer bead, a bell's shock wave thrown as a disc
export interface ShotView {
  id: number; kind: ShotKind; pos: Vec; vel: Vec; radius: number;
  /** 'hero' also after being sent back by a parry. */
  side: 'hero' | 'foe';
  fury: boolean;
  /** Sent back. */
  returned: boolean;
  charge: number;
}
export type HazardKind = 'fire' | 'shockwave' | 'ash';
/** On the ground. A shockwave is a growing ring (`radius` is its front): dodge or parry as it passes. */
export interface HazardView { id: number; kind: HazardKind; pos: Vec; radius: number; /** 0-1 of its life */ k: number; /** still a warning, not yet hurting */ warning: boolean; /** The hero's own: hurts only foes. */ mine?: boolean }

// ---------------------------------------------------------------- progress

export type SpiritId = 'general' | 'abbot' | 'gaoler' | 'smith' | 'huntress';
export type SparkId =
  | 'vigour' | 'breath' | 'gourd' | 'quiver'        // health, stamina, sips, max qi
  | 'resonance' | 'longbell' | 'returning'          // parry: more qi, wider window, sent-back shots hit harder
  | 'splitting' | 'saltpetre' | 'barbs'             // needles, lance, thread
  | 'mountain' | 'afterimage'                       // focus heavies, perfect dodges
  | 'secondwind' | 'ichor'                          // survive one killing blow a rest; kills heal
  | 'peal' | 'stillness'                            // every fifth parry in a row bursts; Hold Still sooner and longer
  | 'kindling' | 'spokes'                           // weak-point needles burn; the wheel strikes more
  | 'cadence' | 'quietus'                           // staff hits in a row grow; fatal blows heal and refill
  // Relics: each waits for its boss to fall.
  | 'phalanx' | 'foresight' | 'shackles' | 'whitehot' | 'huntersmark';
export interface SparkInfo { id: SparkId; name: string; text: string; cost: number; owned: boolean; group: 'Body' | 'Bell' | 'Arm' | 'Staff' | 'Relic'; /** Whose fall it waits for, while it can't be had yet. */ locked?: string }

export interface Save {
  version: 1;
  /** Index into `level.shrines`, or -1 for the start. */
  shrine: number;
  litShrines: number[];
  sparks: SparkId[];
  embers: number;
  tools: ToolId[];
  spirit: SpiritId | null;
  /** Absent in older saves: then just `spirit`. */
  spirits?: SpiritId[];
  /** Ids of encounters whose boss is beaten, and pickups taken. */
  cleared: string[];
  deaths: number;
  time: number;
}

// ---------------------------------------------------------------- level

export type AreaId = 'grove' | 'stairs' | 'temple' | 'lake';
export interface SpawnSpec { kind: FoeKind; x: number; z: number; yaw: number; /** Stands until the hero is this close. */ notice?: number }
export interface Encounter {
  id: string; area: AreaId; foes: SpawnSpec[];
  /** Bosses: closed off with fog gates once entered, until won. */
  arena?: { x: number; z: number; radius: number };
  /** Bosses stay beaten; the rest come back after a rest. */
  boss?: boolean;
}
export interface ShrineSpec { id: number; name: string; x: number; z: number; yaw: number; area: AreaId }
export interface PickupSpec { id: string; kind: 'tool' | 'embers' | 'note'; tool?: ToolId; amount?: number; title?: string; text?: string; x: number; z: number }
export interface GateSpec { id: string; x: number; z: number; yaw: number; width: number; /** Encounter that must be won to open; or the arena it seals. */ encounter: string; kind: 'seal' | 'fog' }
export interface Level {
  start: { x: number; z: number; yaw: number };
  shrines: ShrineSpec[];
  encounters: Encounter[];
  pickups: PickupSpec[];
  gates: GateSpec[];
  /** Ground height. Smooth enough to walk: stairs are ramps here and steps in the view. */
  height(x: number, z: number): number;
  /** Push a body out of walls, trunks, water and the void. `shut` holds the ids of closed gates. Write into `out`. */
  resolve(x: number, z: number, radius: number, shut: ReadonlySet<string>, out: { x: number; z: number }): void;
  /** Whether something solid and tall stands between two points: sight, shots and the camera. */
  blocked(ax: number, az: number, bx: number, bz: number): boolean;
  /** Fraction (0-1) of the way from a to b that's clear. */
  clear(ax: number, az: number, bx: number, bz: number, radius: number): number;
  area(x: number, z: number): AreaId;
}

// ---------------------------------------------------------------- the game

export type Guarded = 'none' | 'guard' | 'parry';
export type GameEvent =
  | { type: 'swing'; who: 'hero' | number; move: string; anim: StrikeAnim; at: Vec; fury: boolean; power: number }
  /** A foe has started a strike worth warning about. */
  | { type: 'tell'; foe: number; kind: FoeKind; fury: boolean; at: Vec }
  /** Hero hurt a foe. power 0-1. `how` says with what. */
  | { type: 'hit'; foe: number; kind: FoeKind; at: Vec; dirX: number; dirZ: number; damage: number; power: number; weak: boolean; how: 'light' | 'heavy' | 'needle' | 'shell' | 'thread' | 'returned' | 'fatal' | 'spirit' }
  | { type: 'parry'; foe: number | null; at: Vec; chain: number; fury: boolean; shot: boolean }
  | { type: 'guard'; foe: number | null; at: Vec; damage: number }
  | { type: 'guardbreak'; at: Vec }
  /** A foe's shield turned the hero's blow. */
  | { type: 'block'; foe: number; at: Vec; dirX: number; dirZ: number }
  /** The fifth parry in a row (spark 'peal') bursts round her. */
  | { type: 'peal'; at: Vec; radius: number }
  /** Saved from a killing blow (spark 'secondwind'). */
  | { type: 'secondwind'; at: Vec }
  | { type: 'hurt'; at: Vec; dirX: number; dirZ: number; damage: number; power: number }
  | { type: 'dodge'; at: Vec; dirX: number; dirZ: number }
  | { type: 'perfectdodge'; at: Vec; yaw: number }
  | { type: 'shoot'; who: 'hero' | number; shot: ShotKind; at: Vec; dir: Vec; charge: number }
  | { type: 'empty' }                                             // no qi, stamina, gourd or cooldown: say so gently
  | { type: 'impact'; shot: ShotKind; at: Vec }                   // a shot hit scenery or the ground
  | { type: 'blast'; at: Vec; radius: number; power: number }     // shell or boss explosion
  | { type: 'shock'; at: Vec; radius: number }                    // a shockwave starts
  | { type: 'chargeready' }                                       // heavy or lance fully charged
  | { type: 'focus'; points: number }                             // a whole point gained
  | { type: 'reel'; foe: number; at: Vec }
  | { type: 'topple'; foe: number; at: Vec }
  | { type: 'fatal'; foe: number; at: Vec; phase: 'start' | 'blow' }
  | { type: 'still'; at: Vec; foes: number[] }
  | { type: 'thread'; foe: number; from: Vec; to: Vec; pulled: 'foe' | 'hero' }
  | { type: 'spirit'; spirit: SpiritId; at: Vec; yaw: number }
  | { type: 'drink'; at: Vec; amount: number }
  | { type: 'tool'; tool: ToolId }
  | { type: 'lock'; foe: number | null }
  | { type: 'notice'; foe: number; kind: FoeKind; at: Vec }
  | { type: 'kill'; foe: number; kind: FoeKind; at: Vec; dirX: number; dirZ: number; embers: number; boss: boolean }
  | { type: 'boss'; foe: number; name: string; title: string; stage: 'enter' | 'shift' | 'beaten' }
  | { type: 'gate'; id: string; shut: boolean }
  | { type: 'shrine'; shrine: number; first: boolean }            // lit or rested at
  | { type: 'pickup'; id: string; kind: PickupSpec['kind']; tool?: ToolId; title: string; text: string }
  | { type: 'spiritgained'; spirit: SpiritId }
  | { type: 'embers'; amount: number; recovered: boolean }
  | { type: 'step'; at: Vec; run: boolean }
  | { type: 'area'; area: AreaId; name: string }
  | { type: 'death'; at: Vec; lost: number }
  | { type: 'won' };

/** What the interact button would do now. */
export interface Prompt { kind: 'rest' | 'pickup' | 'recover' | 'fatal' | 'bell'; label: string; at: Vec }

export interface GameView {
  readonly level: Level;
  readonly hero: HeroView;
  readonly foes: readonly FoeView[];
  readonly shots: readonly ShotView[];
  readonly hazards: readonly HazardView[];
  readonly area: AreaId;
  readonly prompt: Prompt | null;
  /** Foe id of the boss being fought. */
  readonly boss: number | null;
  /** Ids of closed gates. */
  readonly shut: ReadonlySet<string>;
  readonly taken: ReadonlySet<string>;
  readonly litShrines: ReadonlySet<number>;
  /** Embers left where the hero last died. */
  readonly remains: { pos: Vec; amount: number } | null;
  /** 'rest': sitting at a shrine with the menu open. The world waits. */
  readonly mode: 'play' | 'rest' | 'dead' | 'won';
  readonly shrine: number;
  readonly time: number; readonly deaths: number; readonly parries: number;
}

export interface Game {
  readonly view: GameView;
  /** Any dt up to 0.1; it splits it into steps of 1/60 s or less. Pressed inputs apply to the first. */
  step(dt: number, input: Input): void;
  /** Events since the last call. */
  drain(): GameEvent[];
  sparks(): SparkInfo[];
  /** At a shrine, in 'rest' mode. False if it can't be afforded. */
  kindle(id: SparkId): boolean;
  /** At a shrine: which won spirit follows. */
  follow(id: SpiritId): boolean;
  leaveShrine(): void;
  /** After death: wake at the last shrine. */
  revive(): void;
  save(): Save;
}

/** Something in the scene that follows the game. */
export interface ViewPart {
  update(view: GameView, dt: number, time: number): void;
  handle?(events: readonly GameEvent[], view: GameView): void;
  dispose(): void;
}
