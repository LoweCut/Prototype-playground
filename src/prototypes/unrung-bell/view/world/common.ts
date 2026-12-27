/** What every region's scenery is built with. The regions themselves are in `areas/`. */
import * as THREE from 'three';
import { nodes, outside, sides, type Dress, type NodeId, type Obstacle, type SideId } from '../../sim/level';
import type { AreaId, Level } from '../../types';
import { seeded, type Builder, type Surface } from './kit';

export interface Stalk { x: number; z: number; base: number; height: number; thick: number; turn: number; tint: number }
export interface Chunks {
  at(z: number): Builder;
  stalks(z: number): Stalk[];
  /** A side arena's own batch, shown and hidden by distance rather than by z. */
  side(id: SideId): Builder;
}

/** Light, sky and river of one region. */
export interface Mood {
  /** Sky: overhead and at the horizon. The horizon is also the fog. */
  top: number; horizon: number; near: number; far: number;
  /** The key light, its strength and where it comes from. */
  sun: number; power: number; from: [number, number, number];
  /** What the light misses is multiplied by this: deep and saturated. */
  shade: number;
  /** Rim light on figures. */
  rim: number;
  /** The disc in the sky: colour, angular radius, direction. */
  disc: number; size: number; at: [number, number, number];
  /** The far silhouettes. */
  shape: number;
  /** 0-1: how much of the cavern's roof shows overhead. */
  rock?: number;
  /** 0-1: rays round the disc. */
  rays?: number;
  /** The river: deep colour, the glowing bands drifting on it, how bright they burn (over 1 blooms), its height. */
  river: { deep: number; bright: number; burn: number; y: number; /** If set, climbs with the way: never lower than `y`, else this far under the path at the same z. */ follow?: number } | null;
}
export interface Ground { top: number; alt: number; side: number; deep: number; kerb: number; surface: Surface; depth: number }
export interface Region {
  id: AreaId;
  mood: Mood;
  ground: Ground;
  /** The enormous silhouettes on the horizon, placed round the hero, who never gets nearer. */
  landmark(): THREE.BufferGeometry[];
  /** How to dress the obstacles that stand in this region. Shapes must fill the obstacle's footprint, no more. */
  dress: Partial<Record<Dress, (b: Builder, o: Obstacle, y: number, c: Chunks) => void>>;
  /** Everything else that stands around. */
  build(level: Level, c: Chunks): void;
}

export const TAU = Math.PI * 2;
export const rand = seeded(97);
export const between = (a: number, b: number): number => a + (b - a) * rand();

/** How far beyond the edge of the nearest side arena or its corridor; negative inside. */
export function sideGap(x: number, z: number): number {
  let d = Infinity;
  for (const s of Object.values(sides)) {
    const f = nodes[s.from], dx = s.x - f.x, dz = s.z - f.z;
    const t = Math.max(0, Math.min(1, ((x - f.x) * dx + (z - f.z) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - f.x - dx * t, z - f.z - dz * t) - 3.2, Math.hypot(x - s.x, z - s.z) - s.r);
  }
  return d;
}
/** Room the scattered scenery leaves round the side arenas: they are dressed on purpose, in `areas/sides.ts`. */
export const SIDE_CLEAR = 8;

/** Somewhere off the path: `out` metres beyond the edge, within [min, max]. */
export function scatter(count: number, z0: number, z1: number, min: number, max: number, then: (x: number, z: number, out: number) => void, halfWidth = 46): void {
  for (let i = 0, placed = 0; placed < count && i < count * 30; i++) {
    const x = between(-halfWidth, halfWidth), z = between(z0, z1);
    const d = outside(x, z);
    if (d < min || d > max || sideGap(x, z) < SIDE_CLEAR) continue;
    placed++;
    then(x, z, d);
  }
}

/** A point beside a node-to-node run: `t` along it, `side` metres to the right (+) or left of the way up. */
export function beside(a: NodeId, b: NodeId, t: number, side: number): { x: number; z: number; yaw: number } {
  const p = nodes[a], q = nodes[b];
  const yaw = Math.atan2(q.x - p.x, q.z - p.z);
  return { x: p.x + (q.x - p.x) * t - Math.cos(yaw) * side, z: p.z + (q.z - p.z) * t + Math.sin(yaw) * side, yaw };
}
