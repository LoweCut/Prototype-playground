/** Everything somebody built: home, the hut, the cave mouth, four arenas and the altars. Ruins are in `ruins.ts`. */
import { T, W, type BossId, type PowerId } from '../../ids';
import type { Vec } from '../../types';
import { WORLD } from '../../data/tune';
import type { Box, End, Gen } from './base';
import { FLAT } from './terrain';

const HOME = WORLD.surface;

// ---------------------------------------------------------------- the surface round home
export function home(g: Gen): void {
  const x = WORLD.home;
  g.world.spawn = { x: x + 5.5, y: HOME };         // clear of the shrine, or he is lost against it
  g.hold({ x: FLAT.from + 4, y: HOME - 2, w: 62, h: 12 });
  g.thing('shrine', x - 2, HOME);
  g.thing('bell', x + 11, HOME);
  g.world.marks.shrine = { x: x + 0.5, y: HOME };
  mark(g, 'cinderpaw', { x: x - 8, y: HOME, w: 40, h: 16 });
  hut(g, x - 28);
}
/** Half the roof gone, no door, holes in the back: enough to teach what a room is. */
function hut(g: Gen, x: number): void {
  const wide = 12, high = 5, top = HOME + high;
  for (let i = 0; i < wide; i++) g.put(x + i, HOME - 1, T.planks);
  for (let j = 0; j < high; j++) {
    g.put(x, HOME + j, T.planks);
    if (j > 2) g.put(x + wide - 1, HOME + j, T.planks);        // the doorway below stands empty
    for (let i = 1; i < wide - 1; i++) g.back(x + i, HOME + j, W.planks);
  }
  for (let j = 0; j < 3; j++) for (let i = -1 + j * 2; i <= wide - j * 2; i++) g.put(x + i, top + j, T.rooftile);
  for (const [a, b] of [[7, 0], [8, 0], [9, 0], [7, 1], [8, 1], [9, 1], [6, 2], [7, 2], [8, 2]] as const) g.put(x + a, top + b, T.air);
  for (const [a, b] of [[7, 4], [8, 4], [9, 4], [8, 3], [9, 3], [3, 2]] as const) g.back(x + a, HOME + b, W.none);
  g.thing('torch', x + 2, HOME + 2, { float: true });
  g.thing('pot', x + 1, HOME);
  g.world.marks.hut = { x: x + wide / 2, y: HOME };
}

/** The first cave: a lit throat in the hill with ore and a chest in plain sight. Returns where it goes on down. */
export function caveMouth(g: Gen): End {
  const x = FLAT.to + 1, s = g.world.surface;                  // the hill's first column
  for (let i = -1; i < 13; i++) {
    const low = i < 4 ? 0 : -Math.min(3, i - 3), top = Math.min(i < 3 ? 4 : i < 10 ? 6 + low : 5 + low, i < 0 ? 9 : s[x + i]! - HOME - 1);
    for (let j = low; j < top; j++) g.put(x + i, HOME + j, T.air);
    g.put(x + i, HOME + low - 1, i > 3 ? T.stone : T.dirt);
    if (i >= 0) g.put(x + i, HOME + top, T.stone);
  }
  for (const [i, j] of [[3, 4], [4, 5], [3, 5], [4, 6], [5, 6], [10, -4], [11, -4], [12, -4], [11, -5], [12, -5], [12, -6]] as const) if (HOME + j < s[x + i]!) g.put(x + i, HOME + j, T.bronze);
  g.hold({ x: x - 1, y: HOME - 6, w: 14, h: 13 });
  g.thing('chest', x + 7, HOME - 3);
  g.thing('torch', x + 6, HOME, { float: true });
  g.thing('pot', x + 10, HOME - 3);
  g.world.marks.cave = { x: x + 1, y: HOME };
  return { x: x + 13, y: HOME - 1, out: 1 };
}

// ---------------------------------------------------------------- arenas
function mark(g: Gen, boss: BossId, b: Box): void {
  g.world.marks[boss] = { x: b.x + b.w / 2, y: b.y };
  g.world.marks[`${boss}.min`] = { x: b.x, y: b.y };
  g.world.marks[`${boss}.max`] = { x: b.x + b.w, y: b.y + b.h };
}
export interface Arena { left: End; right: End; box: Box }
/** A shell of masonry two thick, open inside, with a doorway at each end of the floor. */
function shell(g: Gen, b: Box, tile: number, wall: number): Arena {
  const outer = { x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 };
  g.fill(outer, tile, wall);
  g.fill(b, T.air, wall);
  g.fill({ x: b.x - 2, y: b.y, w: b.w + 4, h: 4 }, T.air, wall);
  g.hold(outer);
  return { left: { x: b.x - 4, y: b.y + 2, out: -1 }, right: { x: b.x + b.w + 3, y: b.y + 2, out: 1 }, box: b };
}
function planks(g: Gen, b: Box, list: readonly (readonly [number, number, number])[]): void {
  for (const [x, y, w] of list) for (let i = 0; i < w; i++) if (g.open(b.x + x + i, b.y + y)) g.put(b.x + x + i, b.y + y, T.platform);
}

/** The court: a coffered ceiling, balconies either side, statues for a jury. */
export function court(g: Gen, cx: number): Arena {
  const b = { x: cx - 22, y: 97, w: 44, h: 18 }, a = shell(g, b, T.temple, W.temple);
  for (let i = 0; i < b.w; i++) {
    if (i % 11 < 2) g.put(b.x + i, b.y + b.h - 1, T.temple);
    // Worn through to the loess in places.
    for (let j = 5; j < b.h; j++) if (g.fbm((b.x + i) / 6, (b.y + j) / 4, 50) > 0.42) g.back(b.x + i, b.y + j, W.loess);
  }
  planks(g, b, [[0, 5, 9], [35, 5, 9], [4, 10, 7], [33, 10, 7], [17, 8, 10]]);
  g.thing('statue', b.x + 4, b.y); g.thing('statue', b.x + 38, b.y);
  for (const i of [13, 30]) g.thing('banner', b.x + i, b.y + 10, { float: true });
  for (const i of [9, 33]) g.thing('brazier', b.x + i, b.y);
  mark(g, 'magistrate', b);
  return a;
}
/** The nest: a round-topped hollow, webbed at the shoulders. */
export function nest(g: Gen, cx: number): Arena {
  const b = { x: cx - 23, y: 52, w: 46, h: 22 }, a = shell(g, b, T.temple, W.silk);
  for (let i = -2; i < b.w + 2; i++) for (let j = 0; j < b.h + 2; j++) {
    const x = b.x + i, y = b.y + j, u = Math.abs(((i + 0.5) / b.w) * 2 - 1), over = (j - 11) / 11;
    const edge = over > 0 ? Math.hypot(over, u) + g.noise(x / 4, y / 4, 51) * 0.1 : 0;
    if (edge > 1.02 || ((i < 0 || i >= b.w) && j >= 4)) g.put(x, y, g.noise(x / 3, y / 3, 52) > 0.35 ? T.glowcap : T.silkstone);
    else if (edge > 0.93 && j < b.h) g.put(x, y, T.web);
    if (g.fbm(x / 7, y / 5, 53) > 0.25) g.back(x, y, W.temple);
  }
  planks(g, b, [[1, 6, 9], [36, 6, 9], [11, 11, 7], [28, 11, 7]]);
  for (const i of [8, 14, 21, 31, 36]) { const y = g.ceiling(b.x + i, b.y + 12, 12); if (y !== null) g.thing('cocoon', b.x + i, y - 1, { hang: true, float: true }); }
  for (const i of [3, 42]) g.thing('lantern', b.x + i, b.y + 7, { float: true });
  mark(g, 'loom', b);
  return a;
}
/** The throne hall: pillars on the back wall, a stepped roof, braziers that never went out. */
export function throne(g: Gen, cx: number): Arena {
  const b = { x: cx - 25, y: 13, w: 50, h: 20 }, a = shell(g, b, T.basalt, W.basalt);
  for (let i = -2; i < b.w + 2; i++) { g.put(b.x + i, b.y - 1, T.temple); g.put(b.x + i, b.y + b.h, T.temple); }
  for (let i = 0; i < b.w; i++) {
    for (let j = Math.floor(Math.min(i, b.w - 1 - i) / 3); j < 4; j++) g.put(b.x + i, b.y + b.h - 4 + j, T.basalt);
    if (i % 9 > 5) for (let j = 0; j < b.h; j++) g.back(b.x + i, b.y + j, W.temple);
  }
  planks(g, b, [[0, 5, 8], [42, 5, 8], [8, 10, 8], [34, 10, 8]]);
  for (const i of [3, 11, 37, 45]) g.thing('brazier', b.x + i, b.y);
  for (const i of [16, 33]) g.thing('banner', b.x + i, b.y + 8, { float: true });
  mark(g, 'oldkiln', b);
  return a;
}

// ---------------------------------------------------------------- altars
/** A broken pavilion with a scroll on its altar, open at both sides. `y` is the row stood on. */
export function altar(g: Gen, at: Vec, power: PowerId): void {
  const half = 6, cx = Math.round(at.x), y = at.y;
  for (let i = -half; i <= half; i++) for (let j = 0; j < 7; j++) {
    const s = Math.abs(i), stone = j === 6 ? s > 1 : j === 5 ? s >= half - 1 : j === 4 && s === half;
    g.put(cx + i, y + j, stone ? T.temple : T.air);
    if (s < half && j < 6 && g.noise((cx + i) / 3, (y + j) / 3, 54) < 0.4) g.back(cx + i, y + j, W.temple);
  }
  // The hold below keeps the way in from carving the column outside each side, so it is opened here.
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) g.put(cx + s * (half + 1), y + j, T.air);
  for (let i = -half - 1; i <= half + 1; i++) { g.put(cx + i, y - 1, T.temple); if (Math.abs(i) < half) g.put(cx + i, y - 2, T.temple); }
  g.hold({ x: cx - half - 1, y: y - 2, w: half * 2 + 3, h: 9 });
  g.thing('altar', cx - 1, y, { power });
  g.thing(y < WORLD.kiln ? 'brazier' : 'lantern', cx - 4, y);
  g.thing('pot', cx + 4, y);
  g.world.marks[`altar.${power}`] = { x: cx + 0.5, y };
}
