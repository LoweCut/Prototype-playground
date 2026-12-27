/** Repeating noise for the painted textures, and small integer hashes for everything placed in the world. */
import { seeded } from '../kit';

const P = new Uint8Array(512), V = new Float32Array(256);
{ const r = seeded(41); for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r(); } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]!; P[i] = P[j]!; P[j] = t; } for (let i = 0; i < 256; i++) P[i + 256] = P[i]!; }
const lattice = (x: number, y: number, s: number): number => V[P[P[P[x & 255]! + (y & 255)]! + (s & 255)]!]!;
const wrap = (i: number, n: number): number => ((i % n) + n) % n;

/** Smooth 0-1 noise that repeats every `px` × `py` units. */
export function noise(x: number, y: number, px: number, py: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const x0 = wrap(xi, px), x1 = wrap(xi + 1, px), y0 = wrap(yi, py), y1 = wrap(yi + 1, py);
  const a = lattice(x0, y0, seed), b = lattice(x1, y0, seed), c = lattice(x0, y1, seed), d = lattice(x1, y1, seed);
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}
/** Layered noise, 0-1. The period stays whole at every octave. */
export function fbm(x: number, y: number, px: number, py: number, octaves: number, seed = 0): number {
  let sum = 0, amp = 0.5, total = 0;
  for (let i = 0; i < octaves; i++) { sum += noise(x, y, px, py, seed + i * 17) * amp; total += amp; amp *= 0.55; x *= 2; y *= 2; px *= 2; py *= 2; }
  return sum / total;
}
/** 1 on thin wandering lines, falling to 0 beside them. */
export const vein = (x: number, y: number, px: number, py: number, seed: number, width: number): number => Math.max(0, 1 - Math.abs(fbm(x, y, px, py, 3, seed) - 0.5) / width);

/** Cells: distance to the nearest and second nearest point, and the nearest cell's own random number. Reuses one result. */
const cellOut = { d1: 0, d2: 0, id: 0 };
export function cells(x: number, y: number, px: number, py: number, seed: number, jitter = 0.9): Readonly<typeof cellOut> {
  const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = wrap(xi + i, px), cy = wrap(yi + j, py), a = lattice(cx, cy, seed), b = lattice(cx, cy, seed + 91);
    const dx = xi + i + 0.5 + (a - 0.5) * jitter - x, dy = yi + j + 0.5 + (b - 0.5) * jitter - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < d1) { d2 = d1; d1 = d; id = lattice(cx, cy, seed + 33); } else if (d < d2) d2 = d;
  }
  cellOut.d1 = d1; cellOut.d2 = d2; cellOut.id = id; return cellOut;
}

/** 0-1 from whole numbers: the same place always looks the same. */
export function hash(x: number, y: number, k = 0): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 974634829)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 4×4 ordered dither, -0.5..0.5. */
export const bayer = (x: number, y: number): number => (B4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 - 0.5;
export const clamp01 = (v: number): number => v < 0 ? 0 : v > 1 ? 1 : v;
export const smooth = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
