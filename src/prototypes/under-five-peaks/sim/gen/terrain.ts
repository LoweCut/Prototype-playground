/** The lie of the land: surface line, what each layer is made of, and the natural caves of each. */
import { T } from '../../ids';
import { WORLD } from '../../data/tune';
import { naturalWall, type Gen } from './base';

/** Level ground round the shrine; the cave mouth's hill starts just right of it. */
export const FLAT = { from: WORLD.home - 34, to: WORLD.home + 33 };
const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Rises and dips that break up the long walk out: column, half-width, height. */
const SWELLS = [[55, 30, 6], [150, 22, -8], [212, 20, 8], [305, 26, -9], [505, 22, 9], [635, 26, -8], [722, 28, 14]] as const;
/** Water lying in one dip, ice in another. */
export const LAKE = { from: 292, to: 318 }, POND = { from: 138, to: 164 };
export const wet = (x: number): boolean => [LAKE, POND].some((b) => x >= b.from && x <= b.to);
/** No higher, or the far landmarks leave the world. */
const PEAK = 208;

export function surfaceLine(g: Gen): void {
  const s = g.world.surface, home = WORLD.surface, raw: number[] = [];
  for (let x = 0; x < WORLD.w; x++) {
    const roll = g.noise(x / 26, 3, 1) * 5 + g.noise(x / 9, 7, 2) * 1.6;
    const shoulder = smooth(WORLD.snowEnd + 12, 14, x) * 17 + smooth(WORLD.snowEnd, WORLD.snowEnd - 40, x) * g.noise(x / 13, 1, 3) * 4;
    // Dunes lean: a long back and a short steep face.
    const along = x / 23 + g.noise(x / 40, 2, 4) * 0.8, f = along - Math.floor(along), dune = (f < 0.72 ? f / 0.72 : (1 - f) / 0.28) * 7 - 3;
    const sandy = smooth(WORLD.dunesStart - 14, WORLD.dunesStart + 10, x);
    let swell = 0;
    for (const [at, half, high] of SWELLS) swell += high * Math.exp(-(((x - at) / half) ** 2));
    raw.push(Math.min(PEAK, home + swell + (roll + shoulder) * (1 - sandy) + (dune + roll * 0.35) * sandy));
  }
  for (const b of [LAKE, POND]) raw.fill(raw[(b.from + b.to) >> 1]!, b.from - 2, b.to + 3);
  for (let x = 0; x < WORLD.w; x++) {
    const near = Math.min(smooth(FLAT.from - 16, FLAT.from, x), 1 - smooth(FLAT.to + 24, FLAT.to + 44, x));
    // A knuckle of rock over the cave mouth, climbed in one jump and a slope.
    const hill = x > FLAT.to ? 5 + 4 * smooth(FLAT.to, FLAT.to + 8, x) - 9 * smooth(FLAT.to + 16, FLAT.to + 34, x) : 0;
    s[x] = Math.round(raw[x]! * (1 - near) + (home + hill) * near);
  }
  // One step per tile, so everything can be walked, but for a few cliffs on the snow.
  const cliffs = [g.int(88, 100), g.int(170, 186)];
  for (const dir of [1, -1]) for (let x = dir > 0 ? FLAT.to + 2 : FLAT.from; x > 0 && x < WORLD.w; x += dir) {
    const most = cliffs.includes(x) ? 5 : 1, last = s[x - dir]!;
    s[x] = Math.max(last - most, Math.min(last + most, s[x]!));
  }
  s[0] = s[1]!;
  // Both sit level with the lowest ground beside them. The lake's bed shelves a tile at a time, so it can be walked out of.
  for (const b of [LAKE, POND]) {
    let level = PEAK;
    for (let x = b.from - 1; x <= b.to + 1; x++) level = Math.min(level, s[x]!);
    for (let x = b.from; x <= b.to; x++) s[x] = level - (b === LAKE ? Math.min(4, x - b.from + 1, b.to - x + 1) : 0);
    // Banks left standing over it are cut back to one step a tile.
    for (let x = b.to + 1; x < WORLD.w && s[x]! > s[x - 1]! + 1; x++) s[x] = s[x - 1]! + 1;
    for (let x = b.from - 1; x > 0 && s[x]! > s[x + 1]! + 1; x--) s[x] = s[x + 1]! + 1;
    g.world.marks[b === LAKE ? 'lake' : 'pond'] = { x: (b.from + b.to) / 2, y: level };
  }
}

/** What the ground is made of at a place, before anyone built or dug there. */
export function rock(g: Gen, x: number, y: number): number {
  const top = g.world.surface[x] ?? WORLD.surface, d = top - 1 - y;
  if (d < 0) return T.air;
  const wob = g.noise(x / 14, 5, 10) * 3, patch = g.fbm(x / 9, y / 7, 11), grain = g.fbm(x / 6, y / 5, 13);
  if (y < WORLD.kiln + wob) return patch > 0.34 ? T.stone : T.basalt;
  if (y < WORLD.silk + wob) return patch > 0.3 ? T.stone : T.silkstone;
  if (y < WORLD.loess + wob) return g.fbm(x / 22, y / 3.2, 15) > 0.36 ? T.sandstone : grain > 0.52 ? T.bone : patch < -0.45 ? T.clay : T.loess;
  const edge = g.noise(x / 3, y / 5, 16) * 4 + g.noise(4, y / 9, 17) * 5;
  if (x + edge < WORLD.snowEnd) {
    if (d < 4 + g.noise(x / 6, 2, 18) * 2) return T.snow;
    if (y > 146 && grain > 0.3) return T.ice;
    if (d < 9) return patch > 0.1 ? T.stone : T.dirt;
  } else if (x + edge > WORLD.dunesStart) {
    if (d < 9 + g.noise(x / 8, 2, 18) * 4) return T.sand;
    if (y > 146 && patch > 0.3) return T.sandstone;
    if (y > 146 && patch < -0.25) return T.sand;
  } else {
    if (d === 0) return T.grass;
    if (d < 6 + g.noise(x / 6, 2, 18) * 2) return T.dirt;
  }
  if (grain < -0.48) return T.clay;
  // Stone thickens on the way down.
  return patch > 0.28 - Math.min(0.3, d * 0.006) ? T.stone : T.dirt;
}

export function lay(g: Gen): void {
  const { w, surface } = g.world;
  for (let x = 0; x < w; x++) for (let y = 0; y < surface[x]!; y++) {
    const rim = y < 2 + (g.noise(x / 3, 1, 19) > 0 ? 1 : 0) || x < 2 || x >= w - 2;
    g.put(x, y, rim ? T.bedrock : rock(g, x, y));
    if (y < surface[x]! - 1) g.back(x, y, naturalWall(y, x < WORLD.snowEnd || g.fbm(x / 11, y / 9, 20) > 0.05));
  }
}

/** Roots: narrow winding tunnels, all of one tangle. */
export function rootTunnels(g: Gen): void {
  for (let x = 4; x < WORLD.w - 4; x++) for (let y = WORLD.loess + 4; y < g.world.surface[x]! - 7; y++) {
    const ridge = Math.abs(g.fbm(x / 30, y / 15, 30)), fade = Math.min(1, (g.world.surface[x]! - 7 - y) / 6, (y - WORLD.loess - 3) / 5);
    if (ridge < 0.085 * fade && g.noise(x / 24, y / 20, 33) > -0.4) g.carve(x, y);
  }
}

/** Loess: tall round-headed chambers on flat floors, with low passages between. */
export function loessChambers(g: Gen): void {
  const rows = [WORLD.silk + 5, WORLD.loess - 19], made: { x: number; y: number }[] = [];
  for (const [r, base] of rows.entries()) {
    let last: { x: number; y: number } | null = null;
    for (let cx = 20 + r * 16; cx < WORLD.w - 16; cx += g.int(30, 38)) {
      const w = g.int(10, 18), h = g.int(9, 14), x = cx - (w >> 1), y = base + g.int(-1, 3);
      if (g.heldIn({ x: x - 2, y: y - 2, w: w + 4, h: h + 4 })) { last = null; continue; }
      const straight = h - w / 3;
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        const over = (j - straight) / (w / 3), side = Math.abs(((i + 0.5) / w) * 2 - 1);
        if (over <= 0 || Math.hypot(over, side) < 1) g.carve(x + i, y + j);
      }
      g.rooms.push({ x, y, w, h, layer: 'loess', used: false });
      if (last && g.chance(0.85)) g.tunnel(last.x, last.y + 1.8, x, y + 1.8, 1.9, 0.8);
      last = { x: x + w, y };
      made.push({ x: cx, y });
    }
  }
  // A few slanting ways between the two rows.
  const low = made.filter((p) => p.y < WORLD.silk + 12), high = made.filter((p) => p.y >= WORLD.silk + 12);
  for (let i = 0; i < 14 && low.length && high.length; i++) {
    const a = g.pick(high), b = [...low].sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[g.int(0, 1)];
    if (b) g.zigzag({ x: a.x, y: a.y + 1 }, { x: b.x, y: b.y + 3 }, 1.8);
  }
}

/** Silk: a few huge hollows with ragged edges. */
export function silkHollows(g: Gen): void {
  const rows = [WORLD.kiln + 13, WORLD.kiln + 32];
  for (const [r, cy0] of rows.entries()) {
    let last: { x: number; y: number } | null = null;
    for (let cx = 26 + r * 22; cx < WORLD.w - 20; cx += g.int(40, 50)) {
      const rx = g.range(12, 18), ry = g.range(5.5, 8), cy = cy0 + g.int(-2, 2);
      if (g.heldIn({ x: Math.floor(cx - rx * 0.7), y: Math.floor(cy - 4), w: Math.floor(rx * 1.4), h: 8 })) { last = null; continue; }
      g.oval(cx, cy, rx, ry, 0.28);
      g.rooms.push({ x: Math.round(cx - rx), y: Math.round(cy - ry), w: Math.round(rx * 2), h: Math.round(ry * 2), layer: 'silk', used: false });
      if (last) g.tunnel(last.x, last.y, cx, cy, 2, 3);
      if (r === 1 && g.chance(0.6)) g.zigzag({ x: cx, y: cy - ry + 2 }, { x: cx + g.int(-18, 18), y: rows[0]! }, 2);
      last = { x: cx, y: cy };
    }
  }
}

/** Kiln: long level halls, and under them the fire. */
export function kilnHalls(g: Gen): void {
  for (let cx = 34; cx < WORLD.w - 24; cx += g.int(48, 58)) {
    const w = g.int(26, 40), h = g.int(8, 10), y = 23 + g.int(-1, 2), x = cx - (w >> 1);
    if (g.heldIn({ x, y, w, h })) continue;
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (j < h - 1 - Math.round(Math.abs(g.noise((x + i) / 5, 3, 40)) * 3)) g.carve(x + i, y + j);
    g.rooms.push({ x, y, w, h, layer: 'kiln', used: false });
  }
  const halls = g.rooms.filter((r) => r.layer === 'kiln');
  halls.forEach((a, i) => { const b = halls[i + 1]; if (b && b.x - a.x < 75) g.tunnel(a.x + a.w - 1, a.y + 2.2, b.x, b.y + 2.2, 2, 1); });
  for (const a of halls) {   // the fire lies open below each hall, with a way down at one end
    const cx = a.x + a.w / 2 + g.int(-6, 6), rx = g.range(14, 21), end = g.chance(0.5) ? 1 : -1;
    g.oval(cx, 11, rx, 6, 0.16);
    g.tunnel(cx + end * (rx - 5), 14, cx + end * (a.w / 2 - 4), a.y + 1, 1.8, 0.5);
  }
}

/** Rubs out lone tiles and pinholes left by the noise. */
export function tidy(g: Gen): void {
  const { w, h } = g.world;
  for (let pass = 0; pass < 2; pass++) for (let y = 4; y < h - 2; y++) for (let x = 3; x < w - 3; x++) {
    if (y >= g.world.surface[x]! || g.kept(x, y)) continue;
    const n = (g.open(x - 1, y) ? 1 : 0) + (g.open(x + 1, y) ? 1 : 0) + (g.open(x, y - 1) ? 1 : 0) + (g.open(x, y + 1) ? 1 : 0);
    if (g.open(x, y)) { if (n === 0) g.put(x, y, rock(g, x, y)); } else if (n >= 3) g.put(x, y, T.air);
  }
}
