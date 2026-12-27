/** Trees and bamboo come back overnight, out of sight, so wood and fibre never run out for good. */
import { T, W } from '../ids';
import type { State } from '../types';
import { WORLD } from '../data/tune';
import { THING_HP } from './dig';

const WANT = { tree: 14, bamboo: 18 } as const, AT_ONCE = 5;
const SOIL = new Set<number>([T.grass, T.dirt, T.snow]);

export function regrow(s: State): void {
  const w = s.world, have = { tree: 0, bamboo: 0 };
  for (const t of w.things.values()) if (t.kind === 'tree' || t.kind === 'bamboo') have[t.kind]++;
  let left = AT_ONCE;
  for (let tries = 0; tries < 300 && left > 0; tries++) {
    const kind = have.tree / WANT.tree <= have.bamboo / WANT.bamboo ? 'tree' : 'bamboo';
    if (have[kind] >= WANT[kind]) return;
    const x = 6 + Math.floor(s.random() * (WORLD.dunesStart - 12)), y = w.surface[x]!, h = 7 + Math.floor(s.random() * 4);
    // not in anyone's face, and not in the yard
    if (Math.abs(x - s.hero.x) < 24 || Math.abs(x - w.spawn.x) < 28 || !SOIL.has(w.tile(x, y - 1))) continue;
    let room = true;
    for (let j = 0; j < h && room; j++) for (let i = -2; i <= 2; i++) if (w.thing(x + i, y + j) || (i === 0 && (w.tile(x, y + j) !== T.air || w.wall(x, y + j) !== W.none))) { room = false; break; }
    if (!room) continue;
    w.addThing({ id: s.nextId++, kind, x, y, w: 1, h, hp: THING_HP[kind], variant: Math.floor(s.random() * 4), open: false, biome: w.biome(x, y), hit: 9 });
    have[kind]++; left--;
  }
}
