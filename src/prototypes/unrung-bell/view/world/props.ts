/** Scenery: what stands on and around the path. Everything here is static and merged by chunk. */
import { layout } from '../../sim/level';
import type { Level } from '../../types';
import { REGIONS } from './areas';
import { buildSides } from './areas/sides';
import type { Chunks } from './common';

export function buildProps(level: Level, c: Chunks): void {
  for (const o of layout.obstacles) for (const { dress } of REGIONS) dress[o.dress]?.(c.at(o.z), o, level.height(o.x, o.z), c);
  for (const { build } of REGIONS) build(level, c);
  buildSides(level, c);
}
