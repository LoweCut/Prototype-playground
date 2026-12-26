/** Enemies and bosses. Moves and strings are data in `foes/`; `foes/enemy.ts` runs them. */
import type { FoeKind } from '../types';
import type { CreateFoe } from './ports';
import { abbot, belleater, general } from './foes/bosses';
import type { KindSpec } from './foes/data';
import { Enemy } from './foes/enemy';
import { crane, drummer, firstHowler, howler, lantern } from './foes/regulars';

export const KINDS: Record<FoeKind, KindSpec> = { howler, lantern, crane, drummer, general, abbot, belleater };

export const createFoe: CreateFoe = (id, spec, level) => {
  const first = level.encounters.find((e) => e.id === 'grove-first')?.foes.some((q) => q.x === spec.x && q.z === spec.z);
  return new Enemy(id, spec, level, first ? firstHowler : KINDS[spec.kind]);
};
