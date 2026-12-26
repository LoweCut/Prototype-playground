/** Enemies and bosses. Moves and strings are data in `foes/`; `foes/enemy.ts` runs them. */
import type { FoeKind } from '../types';
import type { CreateFoe } from './ports';
import { abbot, belleater, general } from './foes/bosses';
import type { KindSpec } from './foes/data';
import { Enemy } from './foes/enemy';
import { crane, drummer, howler, lantern } from './foes/regulars';

export const KINDS: Record<FoeKind, KindSpec> = { howler, lantern, crane, drummer, general, abbot, belleater };

export const createFoe: CreateFoe = (id, spec, level) => new Enemy(id, spec, level, KINDS[spec.kind]);
