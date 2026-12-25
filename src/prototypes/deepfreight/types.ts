/**
 * The contract between the simulation (`sim/`), the scene (`view/`), the sound and the interface (`ui/`).
 * The sim never imports three or touches the DOM. Everyone else reads `GameView`, listens to
 * `GameEvent`s and calls `GameCommands`; nobody but the sim writes to game state.
 *
 * Space: metres on the XZ plane, sea level y = 0. Heading h faces (sin h, cos h), so a model that
 * faces +Z takes `rotation.y = h`. Time: seconds.
 */

// ---------- Names ----------

export type StageId = 'shallows' | 'stacks' | 'kiln' | 'quiet' | 'return';
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type CaptainId = 'cat' | 'dog' | 'frog';
export type AbilityId = 'flare' | 'ram' | 'buoys';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'cursed';
export type ItemId =
  // common
  | 'rivets' | 'matches' | 'propwax' | 'chum' | 'cork' | 'gaff' | 'thermos' | 'trigger' | 'receipt' | 'optics'
  // uncommon
  | 'eel' | 'gull' | 'anchor' | 'organ' | 'bell' | 'kelp' | 'flares' | 'flatpack'
  // rare
  | 'tooth' | 'letter' | 'glove' | 'whalefall' | 'clock'
  // cursed
  | 'glass' | 'metronome' | 'hungry' | 'moon';
export type FishId =
  | 'mudskip' | 'parcelperch' | 'stampray' | 'lampsprat' | 'boxcrab'
  | 'spirepike' | 'fogherring' | 'chalkcod' | 'moonjelly' | 'nestler'
  | 'cinderbass' | 'slagfluke' | 'ventshrimp' | 'emberling' | 'crucible'
  | 'starsardine' | 'hushray' | 'inkcod' | 'voidlantern' | 'oldname';
export type EnemyKind =
  | 'lampwisp' // hovering paper lantern with fins: aims (glow narrows), fires one bolt. Sidestep.
  | 'buoyling' // fake buoy with teeth: bobs against the swell, lunges when you pass close. Spot it.
  | 'bellmaw' // glass dome jelly with a dark clapper: drifts in, swells and tolls three times, bursts.
  | 'slatejaw' // reef slab on crab legs, one eye: long aiming line, then a heavy shot. Break the line with rocks.
  | 'stitcher' // needle fish: telegraphed straight charge that pierces. Turn out of the lane.
  | 'hullmite' // many-handed louse: swims in and boards, chewing a hold cell. Boost to shake it off.
  | 'tarpot' // barnacled barrel turtle: lid rattles, lobs slowing oil that burns if lit.
  | 'trawler' // pale ghost ship with a lamp like yours: night only, chases, turns badly. Outrun or dock.
  | 'hush' // hooded ray: two-stage. Dies, then implodes a moment later. Kill it, then leave.
  // bosses
  | 'bellmother' // shallows: colossal candle-crowned jelly. Orbs, bell swarm, inhale you must hide from.
  | 'breakwater' // stacks: a reef giant that stands up. Sweeping laser, thrown rocks.
  | 'kilnworm' // kiln: serpent breaching through vents.
  | 'consignee' // quiet: serpent of linked freight containers, addressed on every box. Uses your items.
  | 'sender'; // return: who posted it all. Rises from the middle of the last arena and stays there. Three phases.
export type EliteId = 'kindled' | 'rimed' | 'charged';
export type MinigameKind = 'ring' | 'pendulum' | 'catcher' | 'dredge';
export type GearKind = 'engine' | 'rod' | 'lamp' | 'gun';

// ---------- Static data ----------

/** Rows of a shape: '#' is a filled cell. ['##', '#.'] is an L. */
export type Shape = readonly string[];

export interface FishDef {
  id: FishId;
  name: string;
  /** Shown on the catch card, first person, a small joke. */
  quip: string;
  /** The strange version. */
  aberrant: { name: string; quip: string };
  stage: StageId;
  when: 'day' | 'night' | 'any';
  game: MinigameKind;
  shape: Shape;
  /** Scrip at c = 1. */
  value: number;
  /** Seconds of reeling with no hits at all, 6-14. */
  reel: number;
  /** Look: main, belly, accent. */
  colors: readonly [string, string, string];
  /** Body plan for the drawn sprite. */
  body: 'fish' | 'long' | 'flat' | 'crab' | 'jelly' | 'shrimp' | 'round';
}
export interface ItemDef {
  id: ItemId;
  name: string;
  rarity: Rarity;
  /** What it does, with the number for one stack. */
  text: string;
  /** What each further stack adds. */
  more: string;
  /** Freight label, two short lines: who it was for and why it never came. */
  to: string;
  note: string;
}
export interface StageDef {
  id: StageId;
  name: string;
  subtitle: string;
  boss: EnemyKind;
}
export interface CaptainDef {
  id: CaptainId;
  name: string;
  boat: string;
  text: string;
  ability: AbilityId;
  abilityName: string;
  abilityText: string;
  hull: number;
  speed: number;
  damage: number;
}

// ---------- World ----------

export interface Circle { x: number; z: number; r: number }
/** A landmass. `lobes` are the solid circles that collide; the view builds one lumpy hill per lobe. */
export interface Island { id: number; kind: 'land' | 'spire' | 'reef' | 'wreck'; lobes: Circle[]; seed: number; height: number }
export interface World {
  stage: StageId;
  index: number; // 0-4; 4 is the last arena ('return'): no dock, no land, no fish, just pillars, the sender and the Lift
  seed: number;
  /** Sailable radius. Beyond it, dread climbs fast and the sea pushes back. */
  radius: number;
  islands: Island[];
  /** Small collidable rocks. */
  rocks: Circle[];
  /** Kiln only: vents that periodically push boats and light oil. */
  vents: Circle[];
}
export interface Spot {
  id: number; x: number; z: number;
  fish: FishId; stock: number; aberrant: boolean;
  /** False while hidden: day fish sink at dusk, night fish surface. */
  up: boolean;
}
export type PoiKind =
  | 'dock' // sell, repair, buy gear; calms dread; one per stage, where you start
  | 'pod' // small freight pod: pay scrip, get an item
  | 'bigpod' // large: dearer, better odds
  | 'wreck' // free: play the dredge minigame, get an item or scrip
  | 'shrine' // pearl altar: gives a cursed item for hull
  | 'ring'; // the Lift: feed it fish cells, survive, leave
export interface Poi {
  id: number; kind: PoiKind; x: number; z: number; heading: number;
  /** Scrip price now, 0 if free. */
  cost: number;
  used: boolean;
}
export interface RingState {
  /** 'sunk' only in the last arena: under water in the middle until the sender is dead, then it comes up 'open'. */
  phase: 'cold' | 'charging' | 'open' | 'sunk';
  /** Fish cells fed and needed. */
  fed: number; need: number;
  /** 0-1, rises only while the boat is inside `radius`. */
  charge: number; radius: number;
}

// ---------- Moving things ----------

export interface Boat {
  x: number; z: number; vx: number; vz: number; heading: number;
  /** Signed turn rate and forward speed, for lean and wake. */
  turn: number; speed: number;
  hull: number; maxHull: number;
  /** 0-1. At 1 the engine overheats: no boost until it cools to 0. */
  heat: number; overheated: boolean; boosting: boolean;
  /** Seconds left. */
  invuln: number;
  ability: { id: AbilityId; left: number; cooldown: number; charges: number };
  /** Lamp reach in metres, and whether it's on (always on from dusk to dawn). */
  lamp: number; lampOn: boolean;
  /** Where the deck gun points (world heading), and seconds since it fired. */
  aim: number; sinceShot: number;
  /** Boarded by this many hullmites. */
  boarders: number;
  docked: boolean;
}
export type EnemyState =
  | 'arrive' // surfacing or fading in; harmless
  | 'roam' | 'chase'
  | 'windup' // the telegraph; `t / dur` is its progress
  | 'attack' | 'recover' | 'stun'
  | 'attached' // hullmite on the boat
  | 'dying'; // corpse on show; `t / dur`, then removed
export interface Enemy {
  id: number; kind: EnemyKind; elite: EliteId | null; boss: boolean;
  x: number; z: number;
  /** Height of its waterline above the sea; negative is sunk that far. */
  y: number;
  heading: number; vx: number; vz: number;
  /** Body radius in metres. */
  r: number;
  hp: number; maxHp: number;
  state: EnemyState; t: number; dur: number;
  /** Which attack a windup or attack is, for bosses: 0, 1, 2… documented in sim/enemies.ts. */
  move: number;
  /** Where the attack goes, valid in windup and attack. */
  aimX: number; aimZ: number;
  /** Seconds since last hurt (starts at 99), and burn/slow/shock left. */
  sinceHurt: number; burn: number; slow: number;
  /** A hallucination: looks real, does nothing, dissolves when lit or touched. */
  phantom: boolean;
  /** The sender only: 0, 1, 2. Changes with a 'boss-phase' event. */
  phase?: number;
  /** Serpents only: joints from head to tail. */
  body?: { x: number; y: number; z: number; r: number }[];
}
export type ShotKind =
  | 'harpoon' | 'crit' | 'flare' | 'spark' | 'beam' | 'buoyshot' // ours
  | 'bolt' | 'slab' | 'tar' | 'orb' | 'rock' | 'crate' | 'note' | 'letter'; // theirs; 'letter' is the sender's envelope, flying flat and edge-on
export interface Shot { id: number; kind: ShotKind; friendly: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; age: number }
/** Anything drawn flat on the water that matters. Warnings run `t` to `dur`, then strike. */
export interface Zone {
  id: number;
  kind:
    | 'warn' // enemy strike landing at `dur`
    | 'line' // enemy lane or laser sight, from x,z to x2,z2, half-width r
    | 'laser' // live beam, same shape
    | 'oil' | 'fire' | 'implode' | 'vent' | 'bloom' // bloom heals you
    | 'inhale' // break line of sight with rock or island
    | 'wave' // a ring of water running outward from x, z. `r` is its radius NOW, `x2` the heading of the middle of its first gap, `z2` half a gap's width in radians, `gaps` how many, evenly spaced. Sail through a gap
    | 'edge'; // the arena closing: outside `r` (its radius NOW) the storm hurts
  x: number; z: number; r: number; x2: number; z2: number; t: number; dur: number;
  gaps?: number;
}
export interface Pickup { id: number; kind: 'scrip' | 'cargo' | 'item'; x: number; z: number; value: number; left: number; fish?: FishId; item?: ItemId }
export interface Buoy { id: number; x: number; z: number; left: number; aim: number; sinceShot: number }
/** Dread's false rocks. Real once dread reaches the last band. */
export interface PhantomRock extends Circle { id: number; real: boolean; fade: number }

// ---------- Hold ----------

export const HOLD_W = 6;
export const HOLD_H = 5;
export type Rot = 0 | 1 | 2 | 3;
export interface Piece {
  id: number;
  kind: 'fish' | 'gear';
  fish?: FishId; aberrant?: boolean;
  /** 1 fresh to 0 rotten; price scales with it. */
  fresh?: number;
  gear?: GearKind; tier?: number;
  shape: Shape; rot: Rot;
  x: number; y: number;
}
/** `open`: usable. `shut`: not part of this hull (yet). `broken`: holed, repair at the dock. `mite`: being chewed. */
export type CellState = 'open' | 'shut' | 'broken';
export interface Hold {
  w: number; h: number;
  /** Row by row, w * h long. */
  cells: CellState[];
  pieces: Piece[];
  /** Caught and waiting for a place; fishing can't resume until it's stowed or thrown back. */
  pending: Piece | null;
}

// ---------- Fishing ----------

/**
 * Reeling runs by itself; good presses speed it up and misses slip line. You never lose the fish, only
 * time, and the sea keeps moving while you play. Angles and positions are 0-1 turns or 0-1 along the bar.
 */
export interface Minigame {
  kind: MinigameKind;
  /** Null for a wreck. */
  fish: FishId | null;
  aberrant: boolean;
  /** 0-1 reeled in. */
  progress: number;
  /** ring: needle angle 0-1. pendulum: needle position 0-1. dredge: angle of the pick 0-1. */
  needle: number;
  /** ring, pendulum: zones to press in, in needle units. `gold` is the trophy. Dredge: gaps to avoid, by lane. */
  zones: { at: number; size: number; gold: boolean; lane: number; hit: boolean }[];
  /** catcher: notes falling to the bar at 1. */
  balls: { id: number; at: number; gold: boolean }[];
  /** dredge: 0 inner, 1 outer. */
  lane: 0 | 1;
  streak: number;
  /** Seconds since the last good and bad press, for feedback; 99 if none. */
  sinceHit: number; sinceMiss: number;
}

// ---------- The run ----------

export interface GearOffer { gear: GearKind; tier: number; cost: number; text: string }
export type Mode =
  | 'sail'
  | 'fishing' // a minigame is up; the sea keeps moving
  | 'stow' // a catch needs placing, or the hold is open; the sea is paused
  | 'dock' // shop; paused
  | 'choice' // pick one of three; paused
  | 'over';
export interface RunStats { time: number; kills: number; fish: number; aberrant: number; scrip: number; damage: number; topFish: { fish: FishId; aberrant: boolean; value: number } | null }

export interface GameView {
  readonly mode: Mode;
  readonly seed: number;
  /** Real seconds simulated, for animation. */
  readonly time: number;
  /** The run clock in seconds. Slows to a trickle while you drift with the engine off. */
  readonly clock: number;
  /** Whether that clock is running at full speed. */
  readonly clockRunning: boolean;
  /** 0-24. */
  readonly hour: number;
  readonly day: number;
  readonly phase: DayPhase;
  /** 0 full day to 1 full night, smooth. */
  readonly dark: number;
  /** Difficulty coefficient, 1 and up. */
  readonly threat: number;
  /** 0-100; bands at 25, 50, 75. */
  readonly dread: number;
  readonly scrip: number;
  readonly captain: CaptainId;
  readonly stage: StageDef;
  readonly world: World;
  readonly boat: Boat;
  readonly enemies: readonly Enemy[];
  readonly shots: readonly Shot[];
  readonly zones: readonly Zone[];
  readonly pickups: readonly Pickup[];
  readonly buoys: readonly Buoy[];
  readonly phantomRocks: readonly PhantomRock[];
  readonly spots: readonly Spot[];
  readonly pois: readonly Poi[];
  readonly ring: RingState;
  readonly hold: Hold;
  readonly items: ReadonlyMap<ItemId, number>;
  readonly minigame: Minigame | null;
  readonly choice: readonly ItemId[] | null;
  readonly offers: readonly GearOffer[];
  readonly repairCost: number;
  /** What the interact button would do now, already worded ("Fish: Mudskip", "Open pod"), or null. */
  readonly prompt: { text: string; cost: number; affordable: boolean; kind: 'spot' | PoiKind; id: number } | null;
  readonly stats: RunStats;
  readonly outcome: 'won' | 'sunk' | null;
  /** What finished you, for the end card. */
  readonly killer: EnemyKind | 'rock' | 'dread' | 'fire' | null;
}

export interface Input {
  /** World-space direction to steer toward; length 0-1 is throttle. Already turned by the camera. */
  moveX: number; moveZ: number;
  boost: boolean;
}

export interface GameCommands {
  /** The one context button: start fishing, open, dock, feed the ring, leave. */
  interact(): void;
  ability(): void;
  /** The minigame's one button. */
  reel(): void;
  stopFishing(): void;
  openHold(): void;
  closeHold(): void;
  /** Move or place a piece (including `hold.pending`). False if it doesn't fit; nothing changes. */
  place(pieceId: number, x: number, y: number, rot: Rot): boolean;
  canPlace(pieceId: number, x: number, y: number, rot: Rot): boolean;
  /** Find room for the pending catch by itself. False if there's none. */
  autoStow(): boolean;
  /** Throw a fish overboard. Gear can't be. */
  discard(pieceId: number): void;
  sellAll(): number;
  sellValue(pieceId?: number): number;
  repair(): void;
  buyGear(index: number): void;
  /** Rest at the dock until 06:00. Costs clock like anything else. */
  sleep(): void;
  leaveDock(): void;
  choose(index: number): void;
}

/** What happened this step, for sound, effects and toasts. */
export type GameEvent =
  | { type: 'stage'; stage: StageId; index: number }
  | { type: 'phase'; phase: DayPhase }
  | { type: 'threat'; level: number } // crossed into the next named band
  | { type: 'dread'; band: 0 | 1 | 2 | 3; up: boolean }
  | { type: 'shot'; kind: ShotKind; x: number; y: number; z: number; heading: number }
  | { type: 'hurt'; id: number; kind: EnemyKind; x: number; y: number; z: number; amount: number; crit: boolean; dx: number; dz: number }
  | { type: 'killed'; id: number; kind: EnemyKind; x: number; y: number; z: number; r: number; boss: boolean }
  | { type: 'phantom'; x: number; z: number } // a hallucination dissolved
  | { type: 'telegraph'; id: number; kind: EnemyKind; move: number; x: number; z: number; dur: number }
  | { type: 'strike'; kind: EnemyKind; x: number; z: number; r: number; big: boolean }
  | { type: 'boat-hit'; amount: number; x: number; z: number; dx: number; dz: number; fatal: boolean }
  | { type: 'blocked'; x: number; z: number }
  | { type: 'bump'; x: number; z: number; force: number } // ran into rock
  | { type: 'breach'; cell: number; lost: string | null } // a hold cell broke; the fish that went overboard
  | { type: 'board' } | { type: 'shake-off' }
  | { type: 'boost'; on: boolean } | { type: 'overheat' }
  | { type: 'ability'; id: AbilityId; x: number; z: number; r: number }
  | { type: 'proc'; item: ItemId; x: number; y: number; z: number; x2?: number; z2?: number; r?: number }
  | { type: 'cast'; x: number; z: number }
  | { type: 'reel'; good: boolean; gold: boolean; streak: number }
  | { type: 'caught'; fish: FishId; aberrant: boolean; value: number }
  | { type: 'stowed' } | { type: 'discard' }
  | { type: 'pickup'; kind: Pickup['kind']; value: number }
  | { type: 'item'; item: ItemId; count: number; x: number; z: number }
  | { type: 'poi'; kind: PoiKind; id: number; x: number; z: number }
  | { type: 'denied'; reason: string }
  | { type: 'dock' } | { type: 'undock' } | { type: 'sold'; total: number; count: number } | { type: 'repaired' } | { type: 'bought'; gear: GearKind; tier: number }
  | { type: 'boss'; kind: EnemyKind; name: string }
  | { type: 'boss-phase'; kind: EnemyKind; phase: number; x: number; z: number } // the sender breaks into its next phase (1, 2)
  | { type: 'ring'; phase: RingState['phase'] }
  | { type: 'revive' }
  | { type: 'over'; outcome: 'won' | 'sunk' };
