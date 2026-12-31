/** The contract between the simulation, the 3D view, the interface and the sound. */
import type { ItemId } from './data/items';
import type { FoeId } from './data/foes';
export type { ItemId, FoeId };

// ---------- Items ----------
export type Kind =
  | 'blade' | 'heavy' | 'reach' | 'bow' | 'ammo' | 'shield' | 'helm' | 'armour' | 'cloak'
  | 'gloves' | 'boots' | 'trinket' | 'lamp' | 'food' | 'curse';
export const WEAPONS: readonly Kind[] = ['blade', 'heavy', 'reach', 'bow'];
export const WORN: readonly Kind[] = ['helm', 'armour', 'cloak', 'gloves', 'boots', 'shield'];
export type Rarity = 'common' | 'uncommon' | 'rare' | 'fabled';
export type Status = 'venom' | 'chill' | 'might' | 'thorns' | 'stun' | 'mend';
/** Cells looked at from an item. "above"/"below" are every cell in its columns on that side. */
export type Where = 'adjacent' | 'row' | 'column' | 'above' | 'below' | 'pack';
/** Placement needed: touching the top/bottom row or a side of the unlocked pack, or no neighbours. */
export type Spot = 'top' | 'bottom' | 'side' | 'alone';
/** Adds `add` for each distinct matching item, or each empty unlocked cell when `kind` is 'empty'. */
export interface Per { where: Where; kind?: Kind[] | 'empty'; add: number }

export type Act =
  | { do: 'hit'; n: number; times?: number; all?: boolean; pierce?: boolean; per?: Per }
  | { do: 'block' | 'heal' | 'energy'; n: number; per?: Per }
  | { do: 'status'; to: 'foe' | 'foes' | 'self'; status: Status; n: number; per?: Per };
export interface Trigger { on: 'battle' | 'turn' | 'hurt' | 'kill' | 'neighbour-used'; when?: Spot; acts: Act[] }
/** A standing bonus to other items, by where they sit. */
export interface Aura { to: Where; kind?: Kind[]; hit?: number; block?: number; cost?: number; when?: Spot }

export interface ItemDef {
  id: string; name: string; flavour: string; kind: Kind; rarity: Rarity;
  /** Rows of 'X' (filled) and '.' (gap). */
  shape: string[];
  /** Energy to use. Missing means it can't be clicked: it works by being packed. */
  cost?: number;
  /** Uses before it's gone for good. */
  charges?: number;
  /** Uses allowed each turn. */
  perTurn?: number;
  /** Bows need an ammo item beside them; using one spends that ammo's charge and adds its acts. */
  needs?: 'ammo';
  use?: Act[]; triggers?: Trigger[]; auras?: Aura[]; maxHp?: number;
  /** What it looks like on Blot. Curses and food are drawn in the pack only. */
  look: { form: Form; main: number; accent: number };
}
export type Form = WeaponForm | HelmForm | BodyForm | CloakForm | GloveForm | BootForm | ShieldForm | TrinketForm | LampForm | PackForm;
export type WeaponForm = 'letter-knife' | 'jaw-cleaver' | 'wing-saw' | 'icicle' | 'tongs' | 'quill' | 'stamp-hammer' | 'shell-maul' | 'bell-clapper' | 'anvil' | 'signal-lance' | 'boathook' | 'umbrella' | 'whip' | 'bow' | 'crossbow' | 'blowpipe';
export type HelmForm = 'postcap' | 'acorn' | 'snail-dome' | 'cookpot' | 'moss-tuft' | 'bottle' | 'gramophone' | 'kiln-visor' | 'weathervane';
export type BodyForm = 'string-vest' | 'quilt' | 'bark' | 'scutes' | 'bell-coat' | 'ledger-mail' | 'stove';
export type CloakForm = 'envelope' | 'leaf' | 'web' | 'oilskin' | 'moth-fur';
export type GloveForm = 'mitts' | 'pincers' | 'tin';
export type BootForm = 'clogs' | 'skates' | 'springs' | 'waders';
export type ShieldForm = 'button' | 'pot-lid' | 'door' | 'lilypad' | 'mirror';
export type TrinketForm = 'bell' | 'key' | 'jar' | 'dice' | 'tooth' | 'compass' | 'spool' | 'whistle' | 'coin' | 'feather' | 'stamp';
export type LampForm = 'grub-lamp' | 'hurricane' | 'match' | 'candle-jar';
export type PackForm = 'arrows' | 'darts' | 'bun' | 'tea' | 'berry' | 'soot-lump' | 'chain' | 'wet-sack';

/** An item instance. In the pack, x/y is the top-left of its rotated shape. */
export interface Item { uid: number; id: ItemId; turns: 0 | 1 | 2 | 3; charges?: number; x: number; y: number }
export const PACK_W = 7, PACK_H = 5;
export interface Pack { /** Row-major, PACK_W × PACK_H; true = unlocked. */ cells: boolean[]; items: Item[] }

/** What Blot has on, worked out from the pack by `outfitOf` (sim/outfit.ts). */
export interface Outfit {
  helm?: ItemId; armour?: ItemId; cloak?: ItemId; gloves?: ItemId; boots?: ItemId; shield?: ItemId; lamp?: ItemId;
  /** In hand: the last weapon used, else the best one packed. */
  weapon?: ItemId;
  /** Other weapons, strapped to the satchel (max 3), and trinkets hanging off it (max 5). */
  slung: ItemId[]; trinkets: ItemId[];
  /** Unlocked cells: the satchel's size. */
  packSize: number;
}

// ---------- Foes ----------
export type FoeAct =
  | { do: 'attack'; n: number; times?: number }
  | { do: 'block' | 'heal'; n: number; all?: boolean }
  | { do: 'status'; to: 'blot' | 'self' | 'all'; status: Status; n: number }
  | { do: 'summon'; foe: string } | { do: 'curse'; item: string };
export interface FoeMove { name: string; acts: FoeAct[]; /** Only when hp is at or below this fraction. */ below?: number }
export interface FoeDef {
  id: string; name: string; note: string; district: 0 | 1 | 2; rank: 'small' | 'normal' | 'elite' | 'boss';
  hp: [number, number]; moves: FoeMove[]; order: 'cycle' | 'random';
}
export type Statuses = Partial<Record<Status, number>>;
export interface Foe { uid: number; id: FoeId; hp: number; maxHp: number; block: number; status: Statuses; intent: FoeMove }

// ---------- The run ----------
export type RoomKind = 'start' | 'fight' | 'elite' | 'chest' | 'shop' | 'rest' | 'event' | 'stairs' | 'boss';
export interface Room { id: number; x: number; y: number; kind: RoomKind; links: number[]; seen: boolean; done: boolean }
export type Phase = 'map' | 'battle' | 'loot' | 'shop' | 'rest' | 'event' | 'grow' | 'dead' | 'won';
export interface EventChoice { label: string; detail: string; enabled: boolean }
export interface GameView {
  readonly phase: Phase; readonly seed: number;
  /** 0–5; district = floor >> 1. */
  readonly floor: number; readonly district: 0 | 1 | 2;
  readonly rooms: readonly Room[]; readonly room: number;
  readonly hp: number; readonly maxHp: number; readonly block: number; readonly status: Statuses;
  readonly energy: number; readonly maxEnergy: number; readonly turn: number;
  readonly level: number; readonly xp: number; readonly xpNeed: number; readonly stamps: number;
  readonly pack: Pack;
  /** Items on the ground: loot, or things lifted out of the pack. Left behind on leaving. */
  readonly ground: readonly Item[];
  /** How many ground items can still be taken from this loot (Infinity when free). Own items lifted out don't count. */
  readonly picks: number;
  readonly foes: readonly Foe[];
  /** Cells still to unlock in 'grow'. */
  readonly growCells: number;
  readonly shop: readonly { item: Item; price: number; sold: boolean }[];
  readonly event: { title: string; text: string; choices: EventChoice[]; result?: string } | null;
  readonly stats: { fights: number; dealt: number; taken: number; items: number };
  readonly outfit: Outfit;
}
/** What happened, in order. The director plays these; the view already holds the end state. */
export type GameEvent =
  | { t: 'phase'; phase: Phase } | { t: 'moved'; room: number } | { t: 'floor'; floor: number }
  | { t: 'turn'; who: 'blot' | 'foes'; turn: number }
  | { t: 'use'; uid: number; id: ItemId } | { t: 'trigger'; uid: number; id: ItemId }
  | { t: 'hit'; target: number; dealt: number; blocked: number; hp: number; block: number; from: 'item' | 'venom' | 'thorns' } // target -1 = Blot
  | { t: 'block' | 'heal'; target: number; n: number; hp: number; block: number }
  | { t: 'status'; target: number; status: Status; n: number; total: number }
  | { t: 'energy'; n: number; energy: number }
  | { t: 'foe-move'; uid: number; name: string; kind: 'attack' | 'guard' | 'spell' | 'stunned' }
  | { t: 'summon'; uid: number; id: FoeId } | { t: 'die'; target: number }
  | { t: 'spent'; uid: number; id: ItemId } | { t: 'curse'; uid: number; id: ItemId }
  | { t: 'stamps'; n: number } | { t: 'xp'; n: number } | { t: 'level'; level: number }
  | { t: 'outfit' } | { t: 'bought' } | { t: 'refused'; why: string };

export interface Game {
  readonly view: GameView;
  /** Takes the events since the last call. */
  drain(): GameEvent[];
  /** Map: go to a linked room, or any already-seen room reachable through done rooms. */
  move(room: number): boolean;
  /** Battle: use a packed item, at a foe if it aims. */
  use(uid: number, foe?: number): boolean;
  endTurn(): void;
  /** Outside battle (map, loot, shop, rest, grow): move, rotate, take, drop. */
  canPlace(uid: number, x: number, y: number, turns: Item['turns']): boolean;
  place(uid: number, x: number, y: number, turns: Item['turns']): boolean;
  lift(uid: number): boolean;
  /** Grow: unlock a cell touching the pack. */
  canUnlock(cell: number): boolean; unlock(cell: number): boolean;
  buy(index: number): boolean; sell(uid: number): boolean;
  /** Rest: tea heals, mending lifts one curse, a tip raises max health. One per rest. */
  rest(choice: 'tea' | 'clean' | 'train'): boolean;
  choose(index: number): boolean;
  /** Leave loot/shop/rest/event. False, with a 'refused' event, while a curse is unpacked. */
  leave(): boolean;
  /** Damage/block numbers for an item as packed now, for labels and previews. */
  preview(uid: number): { cost?: number; usable: boolean; why?: string; hit?: number; times?: number; block?: number; aims: boolean };
  /** Items whose auras or counts touch this one: for highlighting links in the pack. */
  linked(uid: number): number[];
  save(): string;
}
// sim/game.ts exports: createGame(opts: { seed?: number; saved?: string }): Game
// sim/shape.ts exports: cellsOf(id, turns): {x,y}[]   sizeOf(id, turns): {w,h}
// sim/words.ts exports: describe(id): string[]  (plain-language rules text generated from the data)

// ---------- View ----------
export type HeroAnim = 'idle' | 'walk' | 'swing' | 'smash' | 'thrust' | 'shoot' | 'guard' | 'drink' | 'hurt' | 'die' | 'cheer';
export type FoeAnim = 'idle' | 'attack' | 'guard' | 'spell' | 'hurt' | 'die' | 'arrive';
/** Animations return the seconds until their moment of contact. */
export interface HeroModel {
  group: import('three').Group;
  wear(outfit: Outfit): void; play(a: HeroAnim): number;
  update(dt: number, time: number): void; dispose(): void;
}
export interface FoeModel {
  group: import('three').Group; height: number;
  play(a: FoeAnim): number; update(dt: number, time: number): void; dispose(): void;
}
