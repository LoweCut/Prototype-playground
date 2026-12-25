/**
 * The seam inside the simulation. `game.ts` (run, world, boat, hold, fishing, money, clock, dread) and
 * `combat.ts` (enemies, bosses, director, shots, zones, item effects) both work on one mutable `Sim`.
 * Randomness goes through `sim.rng` so a seed replays; time only through `dt`.
 */
import type { Boat, Buoy, CaptainDef, Enemy, EnemyKind, GameEvent, GameView, Hold, ItemId, Input, Minigame, Mode, PhantomRock, Pickup, Poi, RingState, RunStats, Shot, Spot, World, Zone } from '../types';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export interface Sim extends Mutable<Omit<GameView, 'enemies' | 'shots' | 'zones' | 'pickups' | 'buoys' | 'phantomRocks' | 'spots' | 'pois' | 'items' | 'prompt' | 'offers'>> {
  mode: Mode; world: World; boat: Boat; ring: RingState; hold: Hold; minigame: Minigame | null; stats: RunStats;
  enemies: Enemy[]; shots: Shot[]; zones: Zone[]; pickups: Pickup[]; buoys: Buoy[]; phantomRocks: PhantomRock[]; spots: Spot[]; pois: Poi[];
  items: Map<ItemId, number>;
  captainDef: CaptainDef;
  input: Input;
  events: GameEvent[];
  /** 0 up to, not including, 1. */
  rng: () => number;
  nextId: number;
  /** Clock seconds that passed this step (dt times the clock's present rate). The director spends on this. */
  clockDt: number;
  /** Set by combat when the stage boss dies; the ring opens once it's also charged. */
  bossDead: boolean;
  /** Test bots: never sink. */
  immortal?: boolean;
}

export const emit = (sim: Sim, event: GameEvent): void => void sim.events.push(event);
export const count = (sim: Sim, item: ItemId): number => sim.items.get(item) ?? 0;
export const range = (sim: Sim, a: number, b: number): number => a + sim.rng() * (b - a);
export const pick = <T>(sim: Sim, list: readonly T[]): T => list[Math.floor(sim.rng() * list.length)]!;

/** Small, fast, seedable. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Everything items and gear add up to. Computed by `derive()` in sim/items.ts. */
export interface Derived {
  damage: number; fireRate: number; crit: number;
  speed: number; maxHull: number; block: number;
  reel: number; sell: number;
  /** Multiplies dread gained. */
  dread: number;
  /** Multiplies how fast minutes count toward the threat. */
  threat: number;
  lamp: number;
  abilityCooldown: number; abilityCharges: number;
  /** Extra hold cells. */
  cells: number;
}

/** True if rock or land lies between two points. */
export function blocked(world: World, x1: number, z1: number, x2: number, z2: number): boolean {
  const dx = x2 - x1, dz = z2 - z1, len2 = dx * dx + dz * dz || 1;
  const hits = (c: { x: number; z: number; r: number }) => {
    const t = Math.max(0, Math.min(1, ((c.x - x1) * dx + (c.z - z1) * dz) / len2));
    return (x1 + dx * t - c.x) ** 2 + (z1 + dz * t - c.z) ** 2 < c.r * c.r;
  };
  return world.rocks.some(hits) || world.islands.some((i) => i.lobes.some(hits));
}

export type HurtSource = EnemyKind | 'rock' | 'dread' | 'fire';
