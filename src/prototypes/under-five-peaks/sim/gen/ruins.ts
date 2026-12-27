/** What's left of whoever lived here, above and below. Each kind leaves places for a chest. */
import { T, W } from '../../ids';
import { WORLD } from '../../data/tune';
import type { Box, Gen } from './base';

// ---------------------------------------------------------------- on the surface
/** Two pillars and most of a roof on a stone floor. */
function pavilion(g: Gen, x: number, w: number, chest: boolean): void {
  let y = 0;
  for (let i = 0; i < w; i++) y = Math.max(y, g.world.surface[x + i]!);
  const box = { x: x - 1, y: y - 3, w: w + 2, h: 12 };
  if (g.heldIn(box)) return;
  for (let i = -1; i <= w; i++) for (let j = 1; j < 9; j++) if (j < 3 || g.open(x + i, y - j)) g.put(x + i, y - j, j < 3 ? T.temple : T.stone);
  for (const i of [0, w - 1]) for (let j = 3; j < 5; j++) g.put(x + i, y + j, T.temple);
  for (let i = 0; i < w; i++) for (let j = 0; j < 5; j++) if (i === 0 || i === w - 1 || g.noise((x + i) / 2.5, (y + j) / 2.5, 55) < 0.25) g.back(x + i, y + j, W.temple);
  for (let r = 0; r < 3; r++) for (let i = -2 + r * 2; i <= w + 1 - r * 2; i++) if (g.noise((x + i) / 3, r + 0.5, 56) < 0.3) g.put(x + i, y + 5 + r, T.rooftile);
  if (chest) g.chestSpots.push({ x: x + (w >> 1), y });
  g.thing('pot', x + 1, y); g.thing('pot', x + 2, y);
  if (g.chance(0.6)) g.thing('lantern', x + w - 2, y); else g.thing('banner', x + w - 2, y + 1, { float: true });
  g.hold(box);
}
/** A stone figure sunk a tile into the ground. */
function sunken(g: Gen, x: number): void {
  const s = g.world.surface, y = Math.min(s[x]!, s[x + 1]!) - 1;
  if (g.heldIn({ x: x - 1, y: y - 1, w: 4, h: 5 })) return;
  for (let i = 0; i < 2; i++) for (let j = y; j < y + 4; j++) g.put(x + i, j, T.air);
  g.thing('statue', x, y, { level: true });
  g.hold({ x, y: y - 1, w: 2, h: 4 });
}
export function surfaceRuins(g: Gen): void {
  // [leftmost column, width, holds a chest]: something in sight every few screens, all the way out.
  for (const [x, w, chest] of [[100, 8, true], [200, 9, true], [236, 8, false], [330, 9, true], [484, 8, true], [562, 10, true], [664, 9, true], [782, 8, false]] as const) pavilion(g, x + g.int(-3, 3), w, chest);
  for (const x of [24, 120, 222, 252, 354, 464, 540, 586, 650, 716]) sunken(g, x + g.int(-4, 4));
}

// ---------------------------------------------------------------- below
/** Loess courtyard house: rooms cut in the wall each side of a chamber, brick round every arch. */
function courtyard(g: Gen, r: Box): void {
  const y = r.y;
  for (const s of [-1, 1]) {
    const w = g.int(7, 9), x0 = s < 0 ? r.x - w : r.x + r.w, box = { x: x0 - 1, y: y - 1, w: w + 2, h: 8 };
    if (g.taken(box)) continue;
    const at = (i: number) => (s < 0 ? x0 + w - 1 - i : x0 + i);       // i counts inwards from the arch
    for (let i = -1; i <= w; i++) for (let j = -1; j < 7; j++) {
      const x = at(i), arch = i === 0, roof = i === 0 || i === w - 1 ? 4 : 5;
      if (i >= 0 && i < w && j >= 0 && j < roof) { g.put(x, y + j, T.air); g.back(x, y + j, arch || g.chance(0.12) ? W.temple : W.loess); }
      else if (i >= 0 && (i < w || j >= 4 || j < 0)) g.put(x, y + j, i < 2 || j === -1 ? T.temple : T.loess);
    }
    g.chestSpots.push({ x: Math.min(at(w - 2), at(w - 3)), y });
    if (g.chance(0.5)) g.thing('bed', Math.min(at(2), at(5)), y); else { g.thing('table', Math.min(at(1), at(3)), y); g.thing('chair', at(4), y); }
    g.thing('lantern', at(1), y + 3, { hang: true, float: true });
    g.hold(box);
  }
  g.thing('statue', r.x + (r.w >> 1), y, { level: true });
}
/** Silk village: plank houses at the bottom of a hollow, given up and wrapped. */
function village(g: Gen, r: Box): void {
  for (let x = r.x + 2; x < r.x + r.w - 8; x += g.int(10, 12)) {
    const w = g.int(8, 9), y = g.floor(x + (w >> 1), r.y + (r.h >> 1), 20);
    if (y === null || g.taken({ x: x - 1, y: y - 2, w: w + 2, h: 9 })) continue;
    for (let i = 0; i < w; i++) {
      for (let j = 1; j < 9 && (j < 3 || g.open(x + i, y - j)); j++) g.put(x + i, y - j, j === 1 ? T.planks : T.stone);
      for (let j = 0; j < 5; j++) {
        const post = i === 0 || i === w - 1;
        g.put(x + i, y + j, post ? (j < 3 ? T.air : T.planks) : j > 2 && g.chance(0.4) ? T.web : T.air);
        if (g.chance(0.75)) g.back(x + i, y + j, W.planks);
      }
    }
    for (let i = -1; i <= w; i++) if (g.chance(0.85)) g.put(x + i, y + 5, T.rooftile);
    for (let i = 1; i < w - 1; i++) if (g.chance(0.8)) g.put(x + i, y + 6, T.rooftile);
    g.chestSpots.push({ x: x + w - 3, y });
    g.thing('lantern', x + 1, y); g.thing('table', x + 2, y);
    g.hold({ x: x - 1, y: y - 1, w: w + 2, h: 8 });
  }
}
/** Kiln hall: temple piers, braziers between them, banners nobody took down. */
function firingHall(g: Gen, r: Box): void {
  for (let i = 0; i < r.w; i++) if (!g.kept(r.x + i, r.y - 1) && g.firm(r.x + i, r.y - 1)) g.put(r.x + i, r.y - 1, g.noise((r.x + i) / 4, 2, 57) > -0.3 ? T.temple : T.basalt);
  g.chestSpots.push({ x: g.chance(0.5) ? r.x + 2 : r.x + r.w - 4, y: r.y });
  for (let x = r.x + 4; x < r.x + r.w - 4; x += 8) {
    for (let j = 0; j < r.h + 1; j++) for (let i = 0; i < 2; i++) { g.back(x + i, r.y + j, W.temple); if (j >= r.h - 3 && !g.kept(x + i, r.y + j)) g.put(x + i, r.y + j, T.temple); }
    g.thing(g.chance(0.6) ? 'brazier' : 'statue', x + 3, r.y, { level: true });
    if (g.chance(0.5)) g.thing('banner', x, r.y + 3, { float: true });
  }
}
/** Roots: a porters' shelter, half its boards gone. */
function shelter(g: Gen, x: number, y: number): boolean {
  if (g.taken({ x: x - 5, y: y - 2, w: 11, h: 8 })) return false;
  for (let i = -4; i <= 4; i++) {
    for (let j = 0; j < 4; j++) { g.put(x + i, y + j, T.air); if (g.chance(0.7)) g.back(x + i, y + j, g.chance(0.4) ? W.temple : W.planks); }
    g.put(x + i, y - 1, T.temple);
    if (g.chance(0.85)) g.put(x + i, y + 4, T.planks);
  }
  g.put(x - 4, y + 3, T.planks); g.put(x + 4, y + 3, T.planks);
  g.chestSpots.push({ x: x + g.int(-1, 1), y });
  g.thing('torch', x + 3, y + 1, { float: true });
  g.thing('pot', x - 3, y); g.thing('pot', x - 2, y);
  g.hold({ x: x - 5, y: y - 1, w: 11, h: 6 });
  return true;
}
export function deepRuins(g: Gen): void {
  for (const [layer, most, build] of [['loess', 12, courtyard], ['silk', 6, village], ['kiln', 9, firingHall]] as const) {
    let n = 0;
    for (const r of g.shuffle(g.rooms.filter((q) => q.layer === layer && q.x > 14 && q.x + q.w < WORLD.w - 14))) { if (n++ >= most) break; build(g, r); r.used = true; }
  }
  for (let i = 0, n = 0; i < 600 && n < 10; i++) {
    const x = g.int(20, WORLD.w - 20), y = g.floor(x, g.int(WORLD.loess + 8, 172));
    if (y !== null && y > WORLD.loess + 4 && g.open(x, y + 2) && (g.open(x - 4, y + 1) || g.open(x + 4, y + 1)) && shelter(g, x, y)) n++;
  }
}
