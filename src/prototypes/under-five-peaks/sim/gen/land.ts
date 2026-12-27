/** What makes the long surface worth walking: more ways down, water and ice, and something to find at each far end. */
import { T, W, LIQUID } from '../../ids';
import type { Stack } from '../../types';
import type { Gen } from './base';
import { LAKE, POND } from './terrain';

/** A way down about every 120 tiles, each marked by a porter's torch. */
export function holes(g: Gen): void {
  g.dry = true;                                                        // a way, so nothing floods it or is built across it
  for (const at of [80, 182, 268, 520, 610, 700]) {
    const x = at + g.int(-5, 5), y = g.world.surface[x]!;
    g.tunnel(x, y + 1, x, y - 5, 1.8, 0);
    g.zigzag({ x, y: y - 5 }, { x: x + g.int(-14, 14), y: g.int(136, 142) });
    g.thing('torch', x + 3, g.world.surface[x + 3]!);
    g.hold({ x: x - 4, y: y - 3, w: 10, h: 8 });                       // nothing gets built on the mouth
  }
  g.dry = false;
}

/** The floor's row for a building `w` wide: the highest ground under it, with the rest built up to meet it. */
function plinth(g: Gen, x: number, w: number): number {
  let y = 0;
  for (let i = -3; i < w + 3; i++) y = Math.max(y, g.world.surface[x + i]!);    // or a bank beside a door would shut it
  for (let i = 0; i < w; i++) for (let j = 1; j < 24 && (j < 3 || g.open(x + i, y - j)); j++) g.put(x + i, y - j, j < 3 ? T.temple : T.stone);
  return y;
}
/** A chest filled now and not on opening, so what is at the end of the world is always worth the walk. */
function hoard(g: Gen, x: number, y: number, loot: Stack[]): void {
  const t = g.thing('chest', x, y);
  if (t) t.loot = loot;
}

/** White Shoulder: a three-storey watchtower, climbed through its own floors. */
function tower(g: Gen, x: number): void {
  const w = 11, y = plinth(g, x, w);
  for (let j = 0; j < 14; j++) for (let i = 0; i < w; i++) {
    const wall = i === 0 || i === w - 1, gap = j < 3 || j === 11 || j === 12;       // doors at the foot, windows at the top
    g.put(x + i, y + j, wall && !gap ? T.temple : T.air);
    if (!wall && g.noise((x + i) / 3, (y + j) / 3, 58) < 0.45) g.back(x + i, y + j, W.temple);
  }
  for (let i = 1; i < w - 1; i++) { g.put(x + i, y + 4, T.platform); g.put(x + i, y + 9, i < 7 ? T.planks : T.platform); }
  for (const j of [4, 9]) for (const i of [-2, -1, w, w + 1]) g.put(x + i, y + j, T.rooftile);
  for (let r = 0; r < 4; r++) for (let i = -2 + r * 2; i <= w + 1 - r * 2; i++) g.put(x + i, y + 14 + r, r ? T.rooftile : T.temple);
  g.thing('lantern', x + 2, y); g.thing('statue', x + 6, y);
  g.thing('pot', x + 2, y + 5, { float: true }); g.thing('banner', x + 8, y + 5, { float: true });
  hoard(g, x + 2, y + 10, [{ id: 'crescent', n: 1, mod: 'keen' }, { id: 'burrsole', n: 1 }, { id: 'peach', n: 1 }, { id: 'sunbar', n: 6 }, { id: 'persimmon', n: 5 }]);
  g.thing('brazier', x + 5, y + 10);
  g.hold({ x: x - 3, y: y - 3, w: w + 6, h: 22 });
}
/** Yellow Hem: a stepped tomb you can walk through, between two painted pylons. */
function tomb(g: Gen, x: number): void {
  const w = 19, y = plinth(g, x, w);
  for (let i = 0; i < w; i++) for (let j = 0; j < 13; j++) {
    const tier = j < 5 ? 0 : j < 9 ? 3 : 6, inside = j < 4 && i > 1 && i < w - 2, door = j < 3 && (i < 2 || i > w - 3);
    g.put(x + i, y + j, i < tier || i >= w - tier || inside || door ? T.air : j < 5 ? T.temple : T.sandstone);
    if (inside || door) g.back(x + i, y + j, W.temple);
  }
  for (const i of [-5, -4, w + 3, w + 4]) for (let j = g.world.surface[x + i]! - y; j < 14; j++) if (g.open(x + i, y + j)) g.back(x + i, y + j, W.temple);
  g.thing('lantern', x - 5, y + 9, { float: true }); g.thing('lantern', x + w + 4, y + 9, { float: true });
  g.thing('statue', x + 3, y); g.thing('statue', x + 14, y);
  g.thing('brazier', x + 6, y);
  hoard(g, x + 9, y, [{ id: 'jawbone', n: 1, mod: 'heavy' }, { id: 'windbell', n: 1 }, { id: 'peach', n: 1 }, { id: 'sunbar', n: 6 }, { id: 'torch', n: 20 }]);
  g.thing('pot', x + 12, y); g.thing('pot', x + 13, y);
  g.thing('brazier', x + 8, y + 13);
  g.hold({ x: x - 6, y: y - 3, w: w + 12, h: 18 });
}
export function landmarks(g: Gen): void {
  tower(g, g.int(38, 48));
  tomb(g, g.int(746, 758));
}

/** Fills the lake to the brim and freezes the pond. */
export function waters(g: Gen): void {
  const w = g.world, s = w.surface, lake = w.marks.lake!.y, pond = w.marks.pond!.y;
  for (let x = LAKE.from; x <= LAKE.to; x++) {
    g.put(x, s[x]! - 1, T.clay);
    for (let y = s[x]!; y < lake; y++) { w.liquid[y * w.w + x] = 8; w.liquidKind[y * w.w + x] = LIQUID.water; }
  }
  for (let x = POND.from; x <= POND.to; x++) for (let j = 1; j <= Math.min(4, x - POND.from + 1, POND.to - x + 1); j++) g.put(x, pond - j, T.ice);
}
