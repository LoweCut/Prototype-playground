/** What the hero half and the foe half of the simulation offer each other. `game.ts` implements `World`. */
import type { FoeView, GameEvent, Guarded, HazardKind, HeroView, Level, ShotKind, SpawnSpec, Vec } from '../types';

export interface Blow {
  damage: number;
  /** Poise damage (to foes) or how hard the hero is knocked. 0-1. */
  force: number;
  fury: boolean;
  /** The foe behind it, or null for hazards. */
  foe: number | null;
  /** Unit vector the blow travels along. */
  dirX: number; dirZ: number;
  at: Vec;
  /** Metres the hero slides when hit. */
  push?: number;
  /** Knocks the hero off their feet. */
  down?: boolean;
  /** Can't be parried or guarded, only avoided (fire on the ground). */
  raw?: boolean;
}

export interface World {
  readonly level: Level;
  readonly hero: HeroView;
  readonly foes: readonly Foe[];
  readonly shut: ReadonlySet<string>;
  random(): number;
  emit(event: GameEvent): void;
  /** Resolve a blow against the hero: dodge, parry, guard or hurt. 'missed' when invulnerable. On a parry the caller must react (see `Foe.parried`). */
  strikeHero(blow: Blow): Guarded | 'missed';
  /** Foe shots. The hero's own go through hero.ts. */
  shoot(spec: { kind: ShotKind; foe: number; from: Vec; vel: Vec; radius: number; damage: number; force: number; fury?: boolean; /** turn rate, rad/s */ homing?: number; gravity?: number; life?: number }): void;
  /** `warn` seconds of warning first, then `life` seconds of hurting. Shockwaves grow from 0 to `radius` over `life`. */
  hazard(spec: { kind: HazardKind; at: Vec; radius: number; warn: number; life: number; damage: number; foe: number | null }): void;
  spawn(spec: SpawnSpec, awake?: boolean): Foe;
}

export interface HitOnFoe { damage: number; /** 0-1 of its poise bar */ poise: number; dirX: number; dirZ: number; at: Vec; power: number; how: Extract<GameEvent, { type: 'hit' }>['how']; weak: boolean; /** Charged heavy or shell: topples it when open. */ topples: boolean; /** A tick of burning: it hurts but never makes a foe flinch. */ quiet?: boolean }

/** A foe: its view plus the ways the rest of the simulation acts on it. */
export interface Foe extends FoeView {
  /** Embers it gives. */
  readonly worth: number;
  /** Thread pulls it to the hero, instead of the hero to it. */
  readonly light: boolean;
  /** Weak point centre (its head) and radius, world space. */
  weak(out: Vec): number;
  step(dt: number, world: World): void;
  /** Applies damage and poise, emits 'hit', 'reel', 'topple', 'kill'. Returns the damage dealt. */
  hit(hit: HitOnFoe, world: World): number;
  /** Its blow was parried: `force` is poise damage 0-1. May break its string or carry on to the next strike. */
  parried(force: number, world: World): void;
  /** Frozen in place for this long. */
  hold(seconds: number, world: World): void;
  /** The hero has begun a fatal blow: stay put until `hit` with how 'fatal'. */
  seize(world: World): void;
  /** Dragged towards a point by the thread. */
  pull(x: number, z: number, world: World): void;
  wake(world: World): void;
}
export type CreateFoe = (id: number, spec: SpawnSpec, level: Level) => Foe;

