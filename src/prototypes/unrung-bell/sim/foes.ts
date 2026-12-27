/** Enemies and bosses. Moves and strings are data in `foes/`; `foes/enemy.ts` runs them. */
import type { FoeKind } from '../types';
import type { CreateFoe } from './ports';
import { abbot, belleater, gaoler, general, huntress, smith } from './foes/bosses';
import type { KindSpec } from './foes/data';
import { Enemy } from './foes/enemy';
import { archer, crane, drummer, firstHowler, hound, howler, lantern, oarsman, warden } from './foes/regulars';

export const KINDS: Record<FoeKind, KindSpec> = { howler, lantern, crane, drummer, warden, hound, archer, oarsman, general, abbot, belleater, gaoler, smith, huntress };

export const createFoe: CreateFoe = (id, spec, level) => {
  const first = level.encounters.find((e) => e.id === 'grove-first')?.foes.some((q) => q.x === spec.x && q.z === spec.z);
  return new Enemy(id, spec, level, first ? firstHowler : KINDS[spec.kind]);
};
