/** What the caves hold: ore, fungus, webs, pools, and all the loose things. */
import { T, W, LIQUID } from '../../ids';
import type { Vec } from '../../types';
import { WORLD } from '../../data/tune';
import type { Gen } from './base';
import { wet } from './terrain';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

// ---------------------------------------------------------------- ore
function vein(g: Gen, x: number, y: number, tile: number, size: number): void {
  const edge: Vec[] = [{ x, y }];
  for (let n = 0; n < size && edge.length;) {
    const p = edge.splice(g.int(Math.max(0, edge.length - 5), edge.length - 1), 1)[0]!, at = g.at(p.x, p.y);
    if (at === tile || at === T.bedrock || !g.firm(p.x, p.y) || g.kept(p.x, p.y) || p.y >= g.world.surface[p.x]! - 1) continue;
    g.put(p.x, p.y, tile); n++;
    for (const [dx, dy] of g.shuffle([...DIRS])) edge.push({ x: p.x + dx, y: p.y + dy });
  }
}
export function ores(g: Gen): void {
  const s = g.world.surface;
  // One vein per cell, nudged to a cave wall when one is close, so that explorers see most of them.
  const seed = (tile: number, low: number, high: (x: number) => number, cw: number, ch: number, a: number, b: number, p: number) => {
    for (let cx = 6; cx < WORLD.w - 6; cx += cw) for (let cy = low; cy < high(cx); cy += ch) {
      let x = Math.min(WORLD.w - 4, cx + g.int(0, cw - 1)), y = cy + g.int(0, ch - 1);
      if (!g.chance(p) || y >= high(x)) continue;
      look: for (let r = 0; r < 7; r++) for (const [dx, dy] of DIRS) if (g.open(x + dx * (r + 1), y + dy * (r + 1)) && y + dy * r < (s[x + dx * r] ?? 0) - 1) { x += dx * r; y += dy * r; break look; }
      vein(g, x, y, tile, g.int(a, b));
    }
  };
  seed(T.bronze, WORLD.loess + 2, (x) => s[x]! - 5, 21, 16, 8, 14, 0.92);
  seed(T.sunore, WORLD.silk + 2, () => WORLD.loess - 1, 21, 15, 8, 14, 0.92);
  seed(T.jade, WORLD.kiln + 2, () => WORLD.silk - 1, 21, 15, 8, 14, 0.92);
  seed(T.ember, 5, () => WORLD.kiln - 1, 22, 12, 8, 14, 0.92);
  // A tease of the next layer's ore in the one above.
  seed(T.sunore, WORLD.loess + 6, () => WORLD.loess + 20, 66, 14, 4, 6, 0.9);
  seed(T.jade, WORLD.silk + 3, () => WORLD.silk + 14, 80, 11, 4, 6, 0.9);
  seed(T.ember, WORLD.kiln + 3, () => WORLD.kiln + 12, 80, 9, 4, 6, 0.9);
}

// ---------------------------------------------------------------- silk dressing
export function silk(g: Gen): void {
  for (let y = WORLD.kiln + 1; y < WORLD.silk + 2; y++) for (let x = 3; x < WORLD.w - 3; x++) {
    if (g.kept(x, y)) continue;
    if (g.open(x, y)) {
      // Webs gather in corners: walls on one side and above.
      const side = !g.open(x - 1, y) || !g.open(x + 1, y) || !g.open(x - 2, y) || !g.open(x + 2, y), lid = !g.open(x, y + 1) || !g.open(x, y + 2);
      if ((side && lid ? 0.35 : lid ? -0.15 : side ? -0.25 : -0.62) + g.noise(x / 5, y / 4, 60) * 0.75 > 0.12) g.put(x, y, T.web);
    } else if (g.fbm(x / 6, y / 6, 62) > 0.3 && g.at(x, y) !== T.jade && DIRS.some(([a, b]) => g.open(x + a, y + b))) g.put(x, y, T.glowcap);
  }
}

// ---------------------------------------------------------------- pools
/** Fills the hollow round (x, y) up to that row. Gives up if it would grow past `most`. */
function pool(g: Gen, x: number, y: number, kind: number, least: number, most: number): number {
  const w = g.world, seen = new Set<number>(), todo = [y * w.w + x];
  while (todo.length) {
    const i = todo.pop()!, px = i % w.w, py = (i - px) / w.w;
    if (py > y || seen.has(i) || w.solid(px, py)) continue;
    if (w.liquid[i] || w.thingAt[i] || g.kept(px, py) || g.route[i] || seen.size >= most) return 0;
    seen.add(i);
    todo.push(i + 1, i - 1, i - w.w, i + w.w);
  }
  if (seen.size < least) return 0;
  for (const i of seen) { w.liquid[i] = 8; w.liquidKind[i] = kind; w.tiles[i] = T.air; }
  return seen.size;
}
/** Every hollow below this row is full of fire. */
const FIRE = 10;
export function pools(g: Gen): void {
  const w = g.world;
  for (let y = 3; y < FIRE; y++) for (let x = 3; x < WORLD.w - 3; x++) if (g.open(x, y) && !g.kept(x, y)) { const i = y * w.w + x; w.tiles[i] = T.air; w.liquid[i] = 8; w.liquidKind[i] = LIQUID.lava; }
  let lakes = 0, small = 0;
  for (let i = 0; i < 5000 && (lakes < 10 || small < 24); i++) {
    const grove = i % 3 > 0, x = grove ? g.int(WORLD.snowEnd, WORLD.dunesStart) : g.int(10, WORLD.w - 10), low = g.floor(x, g.int(grove ? WORLD.loess : WORLD.kiln + 6, 172));
    if (low === null || low < WORLD.kiln + 3) continue;
    for (let up = g.int(2, 4); up >= 0; up--) if (g.open(x, low + up)) {
      const big = grove && lakes < 10, n = pool(g, x, low + up, LIQUID.water, big ? 24 : 6, big ? 140 : 24);
      if (n) { if (big) lakes++; else small++; break; }
    }
  }
}

// ---------------------------------------------------------------- loose things
const tall = (g: Gen, a: number, b: number) => { const h = g.int(a, b); return { h, variant: h }; };
export function forest(g: Gen): void {
  const s = g.world.surface;
  let last = 0;
  for (let x = 6; x < WORLD.w - 6; x++) {
    if (x > WORLD.home - 31 && x < WORLD.home + 40) continue;              // home's open ground
    const y = s[x]!, clump = g.noise(x / 11, 4, 70), gap = x - last;
    if (g.kept(x, y) || wet(x)) continue;                                  // ruins, ways down and standing water
    let ok = false;
    if (x < WORLD.snowEnd) ok = gap > 4 && g.chance(0.28 + clump * 0.2) && !!g.thing(g.chance(0.72) ? 'tree' : 'deadtree', x, y, tall(g, 7, 11));
    else if (x > WORLD.dunesStart) ok = gap > 9 && g.chance(0.16) && !!g.thing('deadtree', x, y, tall(g, 4, 7));
    else if (clump > -0.15) ok = gap > 1 && g.chance(0.6) && !!g.thing('bamboo', x, y, tall(g, 8, 13));
    else ok = gap > 4 && g.chance(0.3) && !!g.thing('tree', x, y, tall(g, 7, 11));
    if (ok) last = x;
  }
}

/** Tiles to dig from the way down to everywhere, for a thin digger who can't break masonry or sandstone. Past `most`: 255. */
function digsFrom(g: Gen, most: number): Uint8Array {
  const w = g.world, cost = new Uint8Array(w.w * w.h).fill(255), rings: number[][] = [[Math.floor(w.marks.cave!.y) * w.w + Math.floor(w.marks.cave!.x)]];
  cost[rings[0]![0]!] = 0;
  for (let c = 0; c <= most; c++) { const ring = rings[c] ?? []; for (let k = 0; k < ring.length; k++) {
    const i = ring[k]!;
    if (cost[i] !== c) continue;
    for (const n of [i + 1, i - 1, i + w.w, i - w.w]) {
      const t = w.tiles[n];
      if (t === undefined || t === T.bedrock || t === T.temple || t === T.sandstone) continue;
      const to = c + (t === T.air || t === T.web || t === T.platform ? 0 : 1);
      if (to < cost[n]! && to <= most) { cost[n] = to; (rings[to] ??= []).push(n); }
    }
  } }
  return cost;
}

/** Chests, peaches and small breakables, spread by layer and kept apart. */
export function furnish(g: Gen): void {
  const w = g.world, standing: Vec[] = [], digs = digsFrom(g, 254);
  for (let y = FIRE + 1; y < WORLD.surface + 20; y++) for (let x = 6; x < WORLD.w - 6; x++) {
    if (y < w.surface[x]! - 4 && !g.kept(x, y) && g.open(x, y) && g.open(x, y + 1) && g.open(x, y + 2) && g.firm(x, y - 1) && !w.liquid[y * w.w + x]) standing.push({ x, y });
  }
  g.shuffle(standing);
  const layer = (p: Vec) => (p.y > w.surface[p.x]! - 13 ? 0 : p.y < WORLD.kiln ? 4 : p.y < WORLD.silk ? 3 : p.y < WORLD.loess ? 2 : 1);
  const spread = (kind: 'chest' | 'peach', want: number[], spots: Vec[], apart: number) => {
    const done: Vec[] = [];
    for (const t of w.things.values()) if (t.kind === kind) { done.push(t); want[layer(t)]!--; }
    for (const [room, blind] of [[apart, 10], [apart / 2, 10], [apart / 2, 30], [3, 254]] as const) for (const p of spots) {
      const l = layer(p);
      if (digs[p.y * w.w + p.x]! > blind) continue;                                             // nothing worth having behind a long blind dig
      if (kind === 'chest' && Math.hypot(p.x - w.spawn.x, p.y - w.spawn.y) < 56) continue;       // the lit one in the cave mouth stays the nearest
      if (want[l]! > 0 && !done.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < room) && g.thing(kind, p.x, p.y, { level: true })) { done.push(p); want[l]!--; }
    }
  };
  // Ruins first; bare floors take what's left over.
  spread('chest', [8, 10, 10, 8, 8], g.shuffle(g.chestSpots), 26);
  spread('chest', [8, 10, 10, 8, 8], standing, 26);
  spread('peach', [0, 6, 4, 2, 2], standing, 34);
  let pots = 0, geodes = 0;
  for (const p of standing) {
    if (p.y < WORLD.kiln) { if (geodes < 36 && g.thing('geode', p.x, p.y, { level: true })) geodes++; }
    else if (pots < 180 && g.thing('pot', p.x, p.y)) { pots++; if (g.chance(0.5)) g.thing('pot', p.x + 1, p.y); }
  }
  for (let x = 6; x < WORLD.w - 6; x++) if (g.chance(0.05) && Math.abs(x - WORLD.home) > 34 && !wet(x)) g.thing('pot', x, w.surface[x]!);
  for (const r of g.rooms) if (r.layer === 'silk') for (let i = 0; i < 9; i++) {
    const x = r.x + g.int(3, r.w - 4), y = g.ceiling(x, r.y + (r.h >> 1), 14);
    if (y !== null) g.thing('cocoon', x, y - 1, { hang: true });
  }
}
/** Boards and the odd torch at the turns of the way down, where porters rested. */
export function rests(g: Gen, turns: Vec[]): void {
  for (const c of turns) {
    const x = Math.round(c.x), y = g.floor(x, Math.round(c.y), 8);
    if (y === null || g.kept(x, y) || c.y < WORLD.loess - 6 || !g.chance(0.5)) continue;
    for (let i = -1; i < 2; i++) for (let j = 0; j < 3; j++) if (g.open(x + i, y + j)) g.back(x + i, y + j, W.planks);
    g.thing('torch', x, y + 1, { float: true });
  }
}
