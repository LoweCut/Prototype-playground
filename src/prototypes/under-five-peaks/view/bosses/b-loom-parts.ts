/** Madam Ninefold Loom's painted patches and parts: brocade, lacquer, wings with shut eyes, the eyes open, needles and shears. */
import type { Atlas, Build, Patch, Pixels, V3 } from '../kit';

export const PLUM = '#4a3a50', PLUM_D = '#2f2436', VIOLET = '#6d5a78', GOLD = '#b59a4e', GOLD_L = '#d6bd6a', RED = '#b5382e', LACQUER = '#e8dfcc', INK = '#1c1620';
export type LArt = ReturnType<typeof paintLoom>;

/** A wing drawn as a filled outline, root at the lower inner corner. `pts` in texels. */
function membrane(p: Pixels, pts: readonly (readonly [number, number])[], fill: string): void {
  for (let y = 0; y < p.h; y++) {
    const xs: number[] = [];
    pts.forEach(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length]!; if ((y0 > y + 0.5) !== (y1 > y + 0.5)) xs.push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0)); });
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) p.rect(Math.round(xs[i]!), y, Math.round(xs[i + 1]!) - Math.round(xs[i]!), 1, fill);
  }
}
const disc = (p: Pixels, cx: number, cy: number, rx: number, ry: number, c: string): void => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0,
  1 - (y * y) / (ry * ry + 0.5)))); p.rect(cx - w, cy + y, w * 2 + 1, 1, c); } };

/** Where the eye-spots sit on each wing, in texels: the open eyes are laid over exactly these. */
export const FORE = { w: 52, h: 40, ex: 34, ey: 15, r: 8 }, HIND = { w: 38, h: 34, ex: 23, ey: 17, r: 6 };

export function paintLoom(A: Atlas) {
  /** A wing: dark edge, plum field, veins of thread, a pale scalloped rim, and one eye with its lid down. */
  const wing = (s: typeof FORE, outline: readonly (readonly [number, number])[], root: readonly [number, number]) => A.patch(s.w, s.h, (p) => {
    membrane(p, outline, PLUM_D);
    const inner = outline.map(([x, y]) => [x + (s.ex - x) * 0.1, y + (s.ey - y) * 0.1] as const); membrane(p, inner, VIOLET);
    const mid = outline.map(([x, y]) => [x + (root[0] - x) * 0.38, y + (root[1] - y) * 0.38] as const); membrane(p, mid, PLUM);
    for (const [x, y] of outline) for (let k = 0.15; k < 0.86; k += 0.02) p.dot(Math.round(root[0] + (x - root[0]) * k), Math.round(root[1] + (y - root[1]) * k), GOLD);
    for (let i = 0; i < inner.length; i++) { const [x0, y0] = inner[i]!, [x1, y1] = inner[(i + 1) % inner.length]!; for (let k = 0.1; k < 1; k += 0.22) p.rect(Math.round(x0 + (x1 - x0) * k) - 1,
      Math.round(y0 + (y1 - y0) * k) - 1, 2, 2, '#d3c3a6'); }
    disc(p, s.ex, s.ey, s.r + 2, s.r + 2, INK); disc(p, s.ex, s.ey, s.r, s.r, GOLD); disc(p, s.ex, s.ey, s.r - 2, s.r - 2, PLUM_D);
    // Shut: a plum lid under a stitched seam that sags in the middle.
    disc(p, s.ex, s.ey, s.r - 3, s.r - 3, PLUM);
    for (let x = -s.r + 2; x <= s.r - 2; x++) { const y = s.ey + Math.round(2 * (1 - (x * x) / ((s.r - 2) * (s.r - 2)))) - 1; p.dot(s.ex + x, y, '#d3c3a6');
      if ((x + 30) % 3 === 0) p.rect(s.ex + x, y - 1, 1, 3, GOLD_L); }
  });
  const open = (r: number) => A.patch(r * 2 + 5, r * 2 + 5, (p) => {
    const c = r + 2; disc(p, c, c, r + 2, r, '#f2dc8a'); disc(p, c, c, r, r - 2, '#fbf3d6'); disc(p, c, c, r - 3, r - 2, '#e0452e'); disc(p, c, c, Math.max(1, r - 5), r - 3, INK); p.rect(c - 2,
      c - r + 3, 2, 2, '#ffffff');
  });
  return {
    fore: wing(FORE, [[2, 39], [4, 26], [12, 12], [26, 2], [44, 0], [51, 6], [49, 18], [44, 22], [45, 29], [36, 29], [30, 36], [20, 34], [12, 39]], [3, 38]),
    hind: wing(HIND, [[1, 2], [12, 0], [28, 4], [37, 13], [36, 24], [29, 26], [28, 33], [20, 29], [16, 32], [10, 24], [3, 15]], [2, 3]),
    openFore: open(FORE.r), openHind: open(HIND.r),
    brocade: A.patch(48, 12, (p) => {
      p.fill(PLUM).rect(0, 0, 48, 1, PLUM_D);
      for (let x = 0; x < 48; x += 8) p.rows(x, 2, { g: GOLD, l: GOLD_L, v: VIOLET, r: RED }, ['...g....', '..glg.v.', '.gl.lg..', '..glg..v', 'v..g....']);
      p.rect(0, 8, 48, 1, GOLD_L).rect(0, 9, 48, 3, RED); for (let x = 1; x < 48; x += 4) p.rect(x, 10, 2, 1, '#e0a04a');
    }),
    goldCloth: A.patch(24, 12, (p) => { p.fill(GOLD).rect(0, 0, 24, 1, '#8a7236'); for (let x = 0; x < 24; x += 6) p.rows(x, 2, { d: '#8a7236', l: GOLD_L, p: PLUM }, ['.ll...', 'l..d..',
      '.dp...', '...d..']); p.rect(0, 8, 24, 1, PLUM_D).rect(0, 9, 24, 3, RED); }),
    bodice: A.patch(14, 16, (p) => p.fill(PLUM).rows(0, 0, { g: GOLD, r: RED, d: PLUM_D, w: LACQUER }, [
      'wwg........gww', '.wwg......gww.', '..wwg....gww..', '...wwg..gww...', '....wwggww....', 'd....wwww....d', 'd.....rr.....d', 'd....rggr....d', 'd.....rr.....d', 'd.....g......d',
        'gggggggggggggg', 'rrrrrrrrrrrrrr', 'rrgrrgrrgrrgrr', 'gggggggggggggg', 'dddddddddddddd', 'dddddddddddddd'])),
    // The painted bridal face: eyes down, brows like two strokes, a red mouth smaller than the one it was painted over.
    face: A.patch(14, 16, (p) => p.fill(LACQUER).rows(0, 0, { k: INK, r: RED, p: '#dc9a8c', g: GOLD, d: '#c4b89e' }, [
      'kkkkkkkkkkkkkk', 'kkkkk....kkkkk', 'kk....rr....kk', 'k.....rr.....k', '..kkk....kkk..', '.k..........k.', '..............', '.kkkk....kkkk.', '...kk....kk...', '.pp........pp.',
        'pppp......pppp', '.pp...rr...pp.', '....rrrrrr....', '.....rrrr.....', 'd.....rr.....d', 'dddd......dddd'])),
    hair: A.patch(12, 12, (p) => p.fill(INK).rect(2, 0, 1, 12, '#3a2f46').rect(7, 0, 1, 10, '#3a2f46')),
    leg: A.patch(6, 16, (p) => p.fill('#3d3040').rect(0, 0, 1, 16, '#6d5a78').rect(0, 7, 6, 2, GOLD).rect(0, 13, 6, 1, RED)),
    fur: A.patch(16, 8, (p) => p.fill('#d3c3a6').speckle('#f0e6cc', 0.2).speckle('#a8967a', 0.2).rect(0, 6, 16, 2, '#a8967a')),
    silk: A.patch(32, 32, (p) => { p.fill('#d8d2c2'); for (let y = 2; y < 32; y += 5) for (let x = 0; x < 32; x++) p.dot(x, (y + Math.floor(x / 5)) % 32, '#aca596'); for (let y = 0; y < 32;
      y += 9) for (let x = 0; x < 32; x++) p.dot(x, (y + 40 - Math.floor(x / 3)) % 32, '#f3efe4'); p.rows(9, 12, { r: RED }, ['rr....rr', '..r..r..', '...rr...']); }),
  };
}

/** One wing on a flat card, its root at the origin, reaching towards `s`·x. */
export function wingCard(b: Build, patch: Patch, w: number, h: number, s: number, fromTop: boolean): void {
  const y0 = fromTop ? -h : 0, x1 = s * w, z = 0;
  // The picture is drawn for the right-hand side; the left is the same picture turned over.
  const p: V3[] = s > 0 ? [[0, y0, z], [x1, y0, z], [x1, y0 + h, z], [0, y0 + h, z]] : [[x1, y0, z], [0, y0, z], [0, y0 + h, z], [x1, y0 + h, z]];
  b.poly({ points: p, patch: s > 0 ? patch : { ...patch, u0: patch.u1, u1: patch.u0 } });
}
/** One blade of the shears with its finger loop, pivot at the origin, blade along +Z. `s`: which side of the pivot the edge is on. */
export function blade(b: Build, s: number): void {
  b.box({ at: [0, -s * 0.05, 1.05], size: [0.12, 0.44, 1.9], taper: 1, color: '#c9ccc4' }).box({ at: [0, s * 0.17, 1.0], size: [0.14, 0.11, 1.75], color: '#f0f0e6' }).box({ at: [0, -s * 0.05,
    2.2], rot: [s * 0.16, 0, 0], size: [0.1, 0.26, 0.6], color: '#e4e6da' });
  b.box({ at: [0, -s * 0.12, -0.4], rot: [-s * 0.22, 0, 0], size: [0.15, 0.16, 0.85], color: '#7a2a30' });
  const ring: V3[] = Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return [0, -s * 0.3 + Math.sin(a) * 0.3, -1.05 + Math.cos(a) * 0.3] as V3; });
  b.tube({ points: ring, radii: 0.09, color: '#a8322c', sides: 3 });
}
/** The hairpiece: a fan of needles behind the head, spools on top. */
export function needleFan(b: Build): void {
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.38, len = i % 2 ? 1.05 : 1.4, x = Math.sin(a), y = Math.cos(a);
    b.tube({ points: [[x * 0.3, y * 0.3, 0], [x * (0.3 + len), y * (0.3 + len), -0.05]], radii: [0.055, 0.035], color: '#dfe2da', sides: 3 });
    b.box({ at: [x * (0.3 + len), y * (0.3 + len), -0.05], rot: [0, 0, -a], size: [0.14, 0.2, 0.1], color: i % 2 ? GOLD_L : RED });
  }
}
export function spool(b: Build, x: number, y: number, z: number, s: number, thread: string, lean: number): void {
  b.lathe({ at: [x, y, z], rot: [0, 0, lean], profile: [[0.21 * s, 0], [0.21 * s, 0.09 * s], [0.14 * s, 0.1 * s], [0.14 * s, 0.33 * s], [0.21 * s, 0.34 * s], [0.01, 0.46 * s]], sides: 5,
    colors: ['#5e4030', thread, thread, thread, '#7a5640'] });
}
