import type * as THREE from 'three';
import { ITEMS, type ItemId } from '../../../data/items';
import type { Rarity } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, type Pat, type V3 } from '../kit';

/** What a builder is told about the item it is making. */
export interface Spec {
  main: number; accent: number;
  /** 0 common … 3 fabled: more trim, and a glow at the top. */
  tier: 0 | 1 | 2 | 3;
  /** The pack shape's size at turns 0. */
  w: number; h: number;
}
export type Builder = (s: Spec) => THREE.Group;

const TIERS: Record<Rarity, Spec['tier']> = { common: 0, uncommon: 1, rare: 2, fabled: 3 };
export function specOf(id: ItemId): Spec {
  const d = ITEMS[id];
  return { main: d.look.main, accent: d.look.accent, tier: TIERS[d.rarity], w: Math.max(...d.shape.map((r) => r.length)), h: d.shape.length };
}
/** Main colour; fabled items glow softly. */
export const main = (s: Spec, p: Pat = 'plain') => mat(s.main, p, s.tier === 3 ? { glow: 0.3 } : {});
export const trim = (s: Spec, p: Pat = 'plain') => mat(s.accent, p, s.tier === 3 ? { glow: 0.55 } : {});
export const flat = (color: number, p: Pat = 'plain') => mat(color, p);
export const lit = (color: number, glow = 0.9) => mat(color, 'plain', { glow });
export const brass = 0xc9a24e, steel = 0x9aa3a6, wood = 0x7a5432, leather = 0x6b4128, dark = 0x2a2628;

/** Little motes for fabled things. */
export function motes(parent: THREE.Object3D, s: Spec, at: V3[]): void {
  if (s.tier < 3) return;
  for (const p of at) add(parent, ball(0.018, 0), lit(0xffd88a, 1), p);
}
