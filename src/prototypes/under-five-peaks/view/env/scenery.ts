/**
 * The painted distance. A plate is a repeating picture storing not colour but shade (r), how much snow, moss or dust lies on it (g),
 * self-light (b) and cut-out (a), so one plate serves dawn, noon and a red moon. Painting is sliced over many frames.
 */
import { clamp01, cells, fbm, hash, noise, smooth, vein } from './noise';

export class Plate {
  readonly data: Uint8Array;
  constructor(readonly w: number, readonly h: number, readonly wrapY: boolean) { this.data = new Uint8Array(w * h * 4); }
  set(x: number, y: number, shade: number, cap = 0, glow = 0): void {
    x = ((x % this.w) + this.w) % this.w; if (this.wrapY) y = ((y % this.h) + this.h) % this.h; else if (y < 0 || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.data; d[i] = clamp01(shade) * 255; d[i + 1] = clamp01(cap) * 255; d[i + 2] = clamp01(glow) * 255; d[i + 3] = 255;
  }
  /** Paint the box centred on (cx, y0), `half` wide each way: dx from the centre, dy up from the base. Return NaN to leave a pixel alone. */
  stamp(cx: number, y0: number, half: number, tall: number, f: (dx: number, dy: number) => number, cap: (dx: number, dy: number) => number = () => 0): void { cx = Math.round(cx); y0 = Math.round(y0); half = Math.ceil(half); for (let y = 0; y < tall; y++) for (let x = -half; x <= half; x++) { const v = f(x, y); if (v === v) this.set(cx + x, y0 + y, v, cap(x, y)); } }
  glow(cx: number, y0: number, w: number, h: number, g = 1): void { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.set(Math.round(cx - w / 2) + x, Math.round(y0) + y, 0.8, 0, g * (0.8 + 0.2 * hash(x, y, 7))); }
}
export type Paint = Generator<void, void, void>;
const no = NaN;

// ---------------------------------------------------------------- stone, near and far
/** Raked-light rock shading for any plate. Periods keep it seamless. */
const rock = (x: number, y: number, w: number, h: number, seed: number, k = 5, sx = 24, sy = 64): number => { const px = w / sx, py = h / sy, f = (a: number, b: number) => fbm(a / sx, b / sy, px, py, 5, seed); return 0.5 + (f(x, y) - f(x - 2, y + 2)) * k + (f(x, y) - 0.5) * 0.7; };
/** Fill every column up to a skyline. */
function* land(p: Plate, top: (x: number) => number, seed: number, o: { k?: number; sx?: number; sy?: number; cap?: number; base?: number } = {}): Paint {
  for (let x = 0; x < p.w; x++) { const t = top(x), slope = top(x + 2) - top(x - 2); for (let y = 0; y < Math.min(p.h, t); y++) { const v = rock(x, y, p.w, p.h, seed, o.k ?? 5, o.sx ?? 32, o.sy ?? 64), d = t - y; p.set(x, y, v + (o.base ?? 0) + (d < 2 ? 0.2 : 0) + slope * 0.03, o.cap ? smooth(o.cap * (0.6 + v * 1.4), 0, d) : 0); } if ((x & 15) === 0) yield; }
}
/** The five peaks: a hand that became a mountain. */
export function* fingers(p: Plate): Paint {
  const F = [[300, 118, 25, -0.17], [402, 186, 34, -0.05], [486, 214, 36, 0.01], [570, 196, 34, 0.06], [650, 146, 27, 0.15]] as const;
  for (let y = 0; y < p.h; y++) { for (let x = 0; x < p.w; x++) {
    let v = no, cap = 0;
    for (const [cx, tall, r0, lean] of F) {
      const w = (fbm(y / 22, cx / 9, 64, 64, 3, 3) - 0.5) * 13, knuckle = Math.sin((y / tall) * Math.PI * 2.6 + cx) * 2.6, r = (r0 + (1 - y / tall) * 17 + knuckle) * (y > tall - r0 ? Math.sqrt(Math.max(0, 1 - ((y - tall + r0) / r0) ** 2)) : 1), dx = x - cx - lean * y - w; if (y >= tall || Math.abs(dx) > r) continue;
      const n = dx / r, crease = Math.abs(((y / tall) * 2.9 + cx * 0.01) % 1 - 0.5) < 0.03 + 0.02 * Math.abs(n) ? -0.16 : 0, a = 0.56 - n * 0.36 + (rock(x, y, p.w, p.h, 11, 4.5, 16, 64) - 0.5) * 0.85 + crease; if (!(v > a) || n < -0.1) { v = a; cap = smooth(26, 2, tall - y) * smooth(0.55, -0.2, n) + smooth(0.62, 0.75, fbm(x / 16, y / 16, 64, 16, 3, 15)) * 0.7; }
    }
    // the palm, and lesser hills either side
    const palm = 44 * Math.exp(-(((x - 480) / 250) ** 2)) + 22 + fbm(x / 64, 0, 16, 1, 4, 19) * 38; if (y < palm) v = rock(x, y, p.w, p.h, 13, 4.5, 32, 32) - 0.06;
    if (v === v) p.set(x, y, v, cap);
  } if ((y & 3) === 0) yield; }
}
const karst = (seed: number, w: number, n: number, low: number, high: number) => { const at = Array.from({ length: n }, (_, i) => ({ x: ((i + hash(i, seed) * 0.7) / n) * w, r: 16 + hash(i, seed, 2) * 26, h: low + hash(i, seed, 3) * (high - low) })); return (x: number): number => { let t = low * 0.35 + fbm(x / 32, 0, w / 32, 1, 3, seed) * 26; for (const k of at) { let d = Math.abs(x - k.x); d = Math.min(d, w - d) / k.r; if (d < 1) t = Math.max(t, k.h * (1 - d ** 5) - d * 14 + (noise(x / 5, 0, 512, 1, seed) - 0.5) * 9); } return t; }; };
const ridges = (seed: number, w: number, base: number, amp: number) => (x: number): number => base + amp * (1 - Math.abs(fbm(x / 64, 0, w / 64, 1, 5, seed) * 2 - 1) * 2.2);
const dunes = (seed: number, w: number, base: number, amp: number) => (x: number): number => { const a = ((x / w) * 3 + noise(x / 128, 0, w / 128, 1, seed) * 0.6) % 1, b = ((x / w) * 5 + 0.4) % 1; return base + amp * (a < 0.7 ? smooth(0, 0.7, a) : 1 - smooth(0.7, 1, a)) + amp * 0.35 * (b < 0.6 ? b / 0.6 : (1 - b) / 0.4); };

// ---------------------------------------------------------------- buildings and figures
function eave(p: Plate, cx: number, y: number, half: number, tall: number, tone: number): void { p.stamp(cx, y - 2, half + 4, tall + 6, (dx, dy) => { const a = Math.abs(dx) / half, low = 2 + Math.max(0, a - 0.55) ** 2 * 11, high = 2 + tall * Math.max(0, 1 - a) ** 0.62 + Math.max(0, a - 0.55) ** 2 * 13; return a <= 1.06 && dy >= low && dy <= high ? tone + (dx < 0 ? 0.1 : -0.06) + ((dx & 3) === 0 ? -0.09 : 0) + (dy - low < 1.1 ? 0.12 : 0) : no; }, (_, dy) => dy > tall * 0.3 ? 0.6 : 0.2); }
function pagoda(p: Plate, cx: number, y: number, floors: number, w: number, lit: number): void {
  let h = y; for (let i = 0; i < floors; i++) { const half = Math.round(w * (1 - i * 0.13)), wall = Math.round(w * 0.62) + (i === 0 ? 3 : 0); p.stamp(cx, h, half * 0.66, wall, (dx) => 0.3 - dx * 0.012 + (Math.abs(dx) % 5 < 1 ? -0.12 : 0)); if (hash(cx, i, lit) < 0.6) p.glow(cx + (i % 2 ? 2 : -2), h + wall * 0.25, 3, Math.max(3, wall * 0.45), 0.95); h += wall; eave(p, cx, h, half, Math.round(w * 0.42), 0.36); h += Math.round(w * 0.3); }
  p.stamp(cx, h, 1, w * 0.9, (dx, dy) => Math.abs(dx) < 1 || dy % 4 === 0 ? 0.4 : no);
}
function pine(p: Plate, cx: number, y: number, tall: number, tone: number, seed: number): void { p.stamp(cx, y, tall * 0.3, tall, (dx, dy) => { const t = dy / tall; if (t < 0.16) return Math.abs(dx) < 1.6 ? tone * 0.7 : no; const tier = ((t - 0.16) * 6.5) % 1, r = (1 - t) * tall * 0.3 * (1.05 - tier * 0.62) + (hash(dx, dy >> 1, seed) - 0.5) * 2.5; return Math.abs(dx) < r ? tone - dx / tall * 0.5 - tier * 0.12 : no; }, (dx, dy) => { const tier = (((dy / tall) - 0.16) * 6.5) % 1; return tier < 0.42 && hash(dx >> 1, dy, seed + 1) > 0.25 && dx < tall * 0.12 ? 0.95 : 0; }); }
function stalk(p: Plate, cx: number, y: number, tall: number, r: number, tone: number, seed: number): void {
  const bend = (hash(seed, 1) - 0.5) * 0.16, at = (dy: number) => bend * dy * (dy / tall), gap = 15 + r * 6; p.stamp(cx, y, Math.abs(bend) * tall + r + 1, tall, (dx, dy) => { const e = dx - at(dy); return Math.abs(e) <= r ? tone - (e / r) * 0.16 + (dy % gap < 1.5 ? 0.2 : dy % gap < 3 ? -0.14 : 0) : no; });
  for (let i = 0; i < 9 + r * 2; i++) { const dy = tall * (0.42 + hash(seed, i, 2) * 0.56), s = hash(seed, i, 3) < 0.5 ? -1 : 1, l = 6 + hash(seed, i, 4) * 9 + r * 2, a = 0.15 + hash(seed, i, 5) * 0.75; for (let q = 0; q < l; q++) { const t = q / l, w = Math.sin(t * Math.PI) * (0.8 + r * 0.35); for (let k = -Math.ceil(w); k <= w; k++) p.set(Math.round(cx + at(dy) + s * q), Math.round(y + dy - q * a + k), tone + 0.1 - t * 0.1 + (k > 0 ? 0.1 : 0), 0.5); } }
}
/** A colossal seated figure, worn smooth. `broken` leaves it without a head. */
function sitter(p: Plate, cx: number, y: number, s: number, tone: number, broken: boolean, seed: number): void {
  const shade = (n: number, dx: number, dy: number) => tone - n * 0.24 + (rock(cx + dx, y + dy, p.w, p.h, seed, 3, 16, 32) - 0.5) * 0.65;
  p.stamp(cx, y, s * 1.1, s * 0.42, (dx, dy) => { const t = dy / (s * 0.42), r = s * 1.05 * Math.sqrt(1 - (t * 0.8) ** 2); return Math.abs(dx) < r ? shade(dx / r, dx, dy) - (Math.abs(Math.sin(dx / s * 5 + t * 2)) < 0.14 ? 0.14 : 0) : no; }, (_, dy) => dy > s * 0.32 ? 0.7 : 0);
  p.stamp(cx, y + s * 0.3, s * 0.75, s * 1.02, (dx, dy) => { const t = dy / (s * 1.02), r = s * (0.6 + 0.1 * Math.sin(t * 3)) * (t > 0.78 ? Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.24) ** 2)) : 1); return Math.abs(dx) < r ? shade(dx / r, dx, dy) - (Math.abs((dx + dy * 0.75) % (s * 0.22)) < 1.3 && dy > s * 0.12 ? 0.16 : 0) : no; }, (dx, dy) => dy > s * 0.86 && dx < 0 ? 0.8 : 0);
  if (!broken) head(p, cx, y + s * 1.22, s * 0.38, tone + 0.03, seed);
}
function head(p: Plate, cx: number, y: number, r: number, tone: number, seed: number): void {
  p.stamp(cx, y, r * 1.35, r * 2.9, (dx, dy) => { const e = dy / r, x = dx / r;
    if (e > 2.2) { const t = (e - 2.2) / 0.55; return Math.abs(x) < 0.42 * Math.sqrt(Math.max(0, 1 - t * t)) ? tone - 0.12 - x * 0.2 : no; }
    if (Math.abs(x) > 0.98 && Math.abs(x) < 1.22 && e > 0.35 && e < 1.3) return tone - 0.08 - x * 0.12;                        // long ears
    const w = e < 0.9 ? 0.62 + 0.4 * Math.sqrt(Math.max(0, e / 0.9)) : Math.sqrt(Math.max(0, 1 - ((e - 0.9) / 1.42) ** 2)) * 1.02; if (Math.abs(x) > w) return no;
    let v = tone - x * 0.26 + (rock(cx + dx, y + dy, p.w, p.h, seed, 2.4, 16, 16) - 0.5) * 0.5; const ax = Math.abs(x);
    if (e > 1.55) v -= 0.14 + ((Math.round(dx) + (Math.round(dy) >> 1)) & 1) * 0.08; else if (Math.abs(e - 1.06 - ax * 0.12) < 0.05 && ax > 0.2 && ax < 0.68) v -= 0.4; else if (Math.abs(e - 1.3 + (ax - 0.4) ** 2 * 0.6) < 0.045 && ax > 0.12 && ax < 0.78) v -= 0.24; else if (x > 0 && x < 0.17 && e > 0.66 && e < 1.25) v -= 0.24; else if (Math.abs(e - 0.46 - ax * 0.16) < 0.045 && ax < 0.34) v -= 0.36; return v; }, (_, dy) => dy > r * 2.1 ? 0.6 : 0);
}
function gate(p: Plate, cx: number, y: number, s: number, tone: number): void { for (const k of [-1, 1]) p.stamp(cx + k * s * 0.7, y, s * 0.1, s * 1.5, (dx) => tone - dx * 0.05); p.stamp(cx, y + s * 1.08, s * 0.95, s * 0.12, () => tone + 0.05); eave(p, cx, y + s * 1.45, s * 1.1, s * 0.4, tone); }

// ---------------------------------------------------------------- undergrounds: these repeat both ways
function* cave(p: Plate, seed: number, o: { sx: number; sy: number; k?: number; base?: number; hollow?: number; cap?: number; strata?: number }): Paint {
  for (let y = 0; y < p.h; y++) { for (let x = 0; x < p.w; x++) { let v = rock(x, y, p.w, p.h, seed, o.k ?? 5, o.sx, o.sy) + (o.base ?? 0); if (o.strata) v += (noise(0, y / 8 + (fbm(x / 64, y / 64, p.w / 64, p.h / 64, 3, seed + 2) - 0.5) * 7, 1, p.h / 8, seed + 5) - 0.5) * o.strata;
    if (o.hollow) { const q = fbm(x / 64, y / 64, p.w / 64, p.h / 64, 4, seed + 40); v *= 1 - smooth(0.52 - o.hollow * 0.1, 0.6, q) * 0.85; v += smooth(0.03, 0, Math.abs(q - 0.52)) * 0.12; }
    p.set(x, y, v, o.cap ? smooth(1 - o.cap, 1.1 - o.cap, fbm(x / 32, y / 32, p.w / 32, p.h / 32, 4, seed + 9)) * 0.8 : 0); } if ((y & 3) === 0) yield; }
}
function tubeLine(p: Plate, x: number, y: number, dx: number, dy: number, n: number, r0: number, r1: number, tone: number, seed: number, wander = 1): void { for (let i = 0; i < n; i++) { const t = i / n, r = r0 + (r1 - r0) * t; x += dx + (noise(i / 14, seed, 256, 256, seed) - 0.5) * 2.4 * wander; y += dy; for (let k = -Math.ceil(r); k <= r; k++) if (Math.abs(k) <= r) p.set(Math.round(x + (Math.abs(dy) >= Math.abs(dx) ? k : 0)), Math.round(y + (Math.abs(dy) >= Math.abs(dx) ? 0 : k)), tone - (k / r) * 0.2 * (Math.abs(dy) >= Math.abs(dx) ? 1 : -1) + (noise(i / 3 + k, k, 256, 256, seed) - 0.5) * 0.22, k < -r * 0.3 && hash(i >> 2, seed) > 0.6 ? 0.5 : 0); } }
/** A cave dwelling: arched door, lattice window, light left on. */
function dwelling(p: Plate, cx: number, y: number, s: number, lit: boolean): void { p.stamp(cx, y - 1, s * 1.1, s * 2.1, (dx, dy) => { const r = s * (dy > s ? Math.sqrt(Math.max(0, 1 - ((dy - s) / (s * 0.95)) ** 2)) : 1); return Math.abs(dx) < r ? (Math.abs(dx) > r - 2.2 || dy > s * 1.8 ? 0.62 : 0.1) : no; }); if (lit) { p.stamp(cx, y, s * 0.7, s * 1.1, (dx) => (Math.abs(dx) < 1 ? 0.1 : 0.2)); for (let j = 0; j < s; j++) for (let i = -Math.floor(s * 0.6); i <= s * 0.6; i++) if (i % 3 !== 0 && j % 4 !== 3) p.set(Math.round(cx + i), Math.round(y + 2 + j), 0.8, 0, 0.9); } p.stamp(cx, y - 4, s * 1.3, 3, () => 0.55); }
function bottleKiln(p: Plate, cx: number, y: number, s: number, tone: number, seed: number): void {
  p.stamp(cx, y, s, s * 3.6, (dx, dy) => { const t = dy / s, r = s * (t < 1.1 ? 0.95 - 0.06 * t * t : t < 2 ? 0.88 - (t - 1.1) * 0.6 : 0.36 + (t > 3.4 ? 0.07 : 0)); return Math.abs(dx) < r ? tone - (dx / r) * 0.22 + ((Math.round(dy) % 5 === 0) || ((Math.round(dx) + (Math.floor(dy / 5) & 1) * 4) % 8 === 0) ? -0.12 : 0) + (hash(Math.round(dx) >> 2, Math.floor(dy / 5), seed) - 0.5) * 0.16 : no; });
  p.stamp(cx, y, s * 0.36, s * 0.7, (dx, dy) => { const r = s * 0.34 * Math.sqrt(Math.max(0, 1 - (dy / (s * 0.7)) ** 2)); if (Math.abs(dx) < r) p.set(Math.round(cx) + dx, Math.round(y) + dy, 1, 0, 1 - dy / s * 0.7); return no; }); p.glow(cx, y + s * 3.55, s * 0.5, 3, 0.8);
}
/** Cloth or silk between two points, sagging. */
function swag(p: Plate, x0: number, x1: number, y: number, sag: number, deep: number, tone: number, seed: number): void { for (let x = x0; x <= x1; x++) { const t = (x - x0) / (x1 - x0), top = y - Math.sin(t * Math.PI) * sag, d = deep * (0.25 + 0.75 * Math.sin(t * Math.PI)) * (0.8 + noise(x / 7, seed, 128, 64, seed) * 0.5); for (let k = 0; k < d; k++) if (k < d * 0.7 || (x + k) % 2 === 0) p.set(x, Math.round(top - k), tone + Math.sin(x * 0.5 + k * 0.12) * 0.12 - (k / d) * 0.2, k < 2 ? 0.9 : 0.35); } }

/** A layer: how it's painted, how far away it is, and its size. */
export interface Layer { w: number; h: number; wrapY?: boolean; /** 0 stuck to the sky, 1 moves with the ground */ near: number; /** height of its base on screen: 0 bottom, 1 top */ base: number; /** 0-1 lost in fog */ fog: number; paint: (p: Plate) => Paint }
const layer = (w: number, h: number, near: number, base: number, fog: number, paint: (p: Plate) => Paint): Layer => ({ w, h, near, base, fog, paint });
const deep = (near: number, fog: number, paint: (p: Plate) => Paint): Layer => ({ w: 512, h: 384, wrapY: true, near, base: 0, fog, paint });
const spread = (n: number, w: number, seed: number, f: (x: number, r: number, i: number) => void): void => { for (let i = 0; i < n; i++) f(((i + 0.15 + hash(i, seed, 1) * 0.7) / n) * w, hash(i, seed, 2), i); };

export const FAR: Layer = layer(1024, 256, 0.045, 0.3, 0.6, fingers);
export const LAYERS = {
  grove: [
    layer(512, 224, 0.12, 0.24, 0.5, function* (p) { const top = karst(5, 512, 7, 60, 165); yield* land(p, top, 21, { sx: 16, cap: 20 }); pagoda(p, 118, top(118) - 6, 5, 11, 1); pagoda(p, 402, top(402) - 5, 3, 9, 2); spread(26, 512, 7, (x, r, i) => pine(p, x, top(x) - 4, 10 + r * 9, 0.3, i)); }),
    layer(512, 224, 0.26, 0.17, 0.3, function* (p) { const top = (x: number) => 34 + fbm(x / 64, 0, 8, 1, 4, 31) * 58; yield* land(p, top, 32, { cap: 14, base: -0.05 }); spread(64, 512, 33, (x, r, i) => stalk(p, x, top(x) - 8, 46 + r * 64, 1, 0.42 + r * 0.12, i + 100)); yield; pagoda(p, 250, top(250) - 4, 2, 21, 3); gate(p, 340, top(340) - 5, 22, 0.32); sitter(p, 60, top(60) - 14, 34, 0.52, false, 12); }),
    layer(768, 288, 0.5, 0.02, 0.08, function* (p) { const top = (x: number) => 26 + fbm(x / 64, 0, 12, 1, 4, 41) * 30; yield* land(p, top, 42, { cap: 7, base: -0.16 }); for (let i = 0; i < 46; i++) { const g = hash(i, 5); stalk(p, (g < 0.55 ? 120 : 520) + (hash(i, 6) - 0.5) * 250, 0, 170 + hash(i, 7) * 110, 2 + (i % 3), 0.2 + hash(i, 8) * 0.13, i + 300); if (i % 4 === 0) yield; } }),
  ],
  snow: [
    layer(512, 240, 0.12, 0.24, 0.45, function* (p) { const top = ridges(51, 512, 96, 74); yield* land(p, top, 52, { sx: 32, sy: 32, k: 7, cap: 74 }); pagoda(p, 330, top(330) - 6, 3, 9, 4); }),
    layer(512, 192, 0.26, 0.16, 0.26, function* (p) { const top = (x: number) => 40 + fbm(x / 64, 0, 8, 1, 4, 61) * 62; yield* land(p, top, 62, { cap: 60 }); spread(38, 512, 63, (x, r, i) => pine(p, x, top(x) - 5, 28 + r * 42, 0.26, i)); yield; gate(p, 170, top(170) - 4, 24, 0.24); pagoda(p, 420, top(420) - 5, 3, 15, 5); }),
    layer(768, 288, 0.5, 0, 0.06, function* (p) { const top = (x: number) => 22 + fbm(x / 64, 0, 12, 1, 4, 71) * 34; yield* land(p, top, 72, { cap: 26 }); spread(11, 768, 73, (x, r, i) => pine(p, x, top(x) - 6, 110 + r * 120, 0.15, i)); }),
  ],
  dunes: [
    layer(512, 224, 0.12, 0.24, 0.5, function* (p) { const m = karst(8, 512, 5, 50, 118); yield* land(p, (x) => Math.min(m(x), 96 + (noise(x / 6, 1, 256, 8, 81) - 0.5) * 5), 82, { sx: 64, sy: 16, cap: 5 }); }),
    layer(512, 192, 0.26, 0.17, 0.28, function* (p) { const top = dunes(91, 512, 36, 40); sitter(p, 140, top(140) - 16, 40, 0.5, false, 92); head(p, 392, top(392) - 22, 34, 0.55, 93); yield; pagoda(p, 280, top(280) - 9, 4, 13, 6); yield* land(p, top, 94, { sx: 64, sy: 16, k: 2.6, cap: 7 }); }),
    layer(768, 224, 0.5, 0.0, 0.06, function* (p) { const top = dunes(101, 768, 26, 46); gate(p, 560, top(560) - 12, 44, 0.16); spread(5, 768, 103, (x, r, i) => { for (let k = 0; k < 4; k++) tubeLine(p, x, top(x) - 6, (hash(i, k) - 0.5) * 1.4, 1, 44 + r * 50, 3 - k * 0.5, 0.7, 0.15, i * 9 + k, 0.8); }); yield* land(p, top, 104, { sx: 64, sy: 16, k: 2.6, cap: 6, base: -0.12 }); }),
  ],
  roots: [
    deep(0.12, 0.5, function* (p) { yield* cave(p, 111, { sx: 32, sy: 64, hollow: 1, cap: 0.32 }); sitter(p, 130, 60, 74, 0.5, false, 112); yield; sitter(p, 390, 210, 52, 0.46, true, 113); }),
    deep(0.28, 0.2, function* (p) { for (let i = 0; i < 13; i++) { tubeLine(p, hash(i, 3) * 512, 384, (hash(i, 4) - 0.5) * 0.7, -1, 384, 5 + hash(i, 5) * 11, 4 + hash(i, 6) * 6, 0.36, i + 7, 1.2); for (let k = 0; k < 4; k++) tubeLine(p, hash(i, 3) * 512, 384 - 80 * k, hash(i, k, 8) < 0.5 ? -1 : 1, -1.1, 90, 3.4, 0.6, 0.3, i * 7 + k, 1.6); yield; } head(p, 300, 40, 44, 0.44, 122); }),
  ],
  loess: [
    deep(0.12, 0.42, function* (p) { yield* cave(p, 131, { sx: 64, sy: 32, strata: 0.75, k: 4, hollow: 0.4 }); spread(9, 512, 132, (x, r, i) => dwelling(p, x, 24 + (i % 3) * 122 + r * 22, 13 + r * 5, r > 0.35)); yield; sitter(p, 262, 176, 62, 0.62, false, 133); }),
    deep(0.28, 0.16, function* (p) { for (let i = 0; i < 4; i++) { const x = 50 + i * 128 + hash(i, 141) * 40, r = 15 + hash(i, 142) * 9; p.stamp(x, 0, r + 9, 384, (dx, dy) => { const e = Math.abs(dy - 192) > 176 ? r + 7 : r + (noise(dy / 9, i, 64, 8, 143) - 0.5) * 5; return Math.abs(dx) < e ? 0.44 - dx / e * 0.24 + (noise(0, dy / 5 + dx * 0.04, 1, 77, 144) - 0.5) * 0.4 : no; }); yield; } head(p, 370, 90, 52, 0.55, 145); sitter(p, 110, 20, 44, 0.46, true, 146); }),
  ],
  silk: [
    deep(0.12, 0.42, function* (p) { yield* cave(p, 151, { sx: 32, sy: 128, hollow: 1, cap: 0.2 }); pagoda(p, 120, 40, 4, 24, 7); yield; pagoda(p, 380, 190, 3, 28, 8); spread(6, 512, 152, (x, r, i) => swag(p, Math.round(x - 50 - r * 30), Math.round(x + 50 + r * 30), 60 + i * 56, 26, 34, 0.55, i)); }),
    deep(0.28, 0.16, function* (p) { for (let i = 0; i < 9; i++) { swag(p, Math.round(hash(i, 161) * 512), Math.round(hash(i, 161) * 512 + 120 + hash(i, 162) * 90), Math.round((i / 9) * 384), 44, 58, 0.5, i + 20); yield; } for (let i = 0; i < 26; i++) { const x = hash(i, 163) * 512, y = hash(i, 164) * 384, l = 50 + hash(i, 165) * 90, s = 6 + hash(i, 166) * 7; tubeLine(p, x, y + l, 0, -1, l, 0.4, 0.4, 0.65, i, 0); p.stamp(x, y - s * 2.6, s, s * 2.8, (dx, dy) => { const r = s * Math.sin(Math.min(1, dy / (s * 2.8)) * Math.PI) ** 0.6; return Math.abs(dx) < r ? 0.56 - dx / s * 0.24 + ((dx + dy) % 4 === 0 ? 0.12 : 0) : no; }, () => 0.5); } }),
  ],
  kiln: [
    deep(0.12, 0.35, function* (p) { yield* cave(p, 171, { sx: 16, sy: 128, hollow: 0.8, base: -0.06 }); for (let y = 0; y < p.h; y++) { for (let x = 0; x < p.w; x++) { const v = vein(x / 64, y / 64, 8, 6, 172, 0.012) * smooth(0.5, 0.62, fbm(x / 64, y / 64, 8, 6, 2, 174)); if (v > 0.25) p.set(x, y, 0.9, 0, v); } if ((y & 15) === 0) yield; } bottleKiln(p, 110, 60, 34, 0.42, 1); yield; bottleKiln(p, 190, 60, 24, 0.38, 2); bottleKiln(p, 400, 200, 40, 0.42, 3); }),
    deep(0.28, 0.12, function* (p) { for (let i = 0; i < 4; i++) { const x = 60 + i * 128, r = 13 + hash(i, 181) * 9; p.stamp(x, 0, r, 384, (dx, dy) => { const c = cells((dx + 40) / 11, dy / 60, 64, 6, 182 + i, 0.5); return Math.abs(dx) < r - (hash(dx >> 2, dy >> 3) > 0.86 ? 2 : 0) ? 0.42 - (dx / r) * 0.2 + c.id * 0.2 - (c.d2 - c.d1 < 0.08 ? 0.26 : 0) : no; }); yield; } bottleKiln(p, 128, 120, 30, 0.34, 5); bottleKiln(p, 316, 30, 38, 0.36, 6); for (let i = 0; i < 6; i++) { const x = Math.round(hash(i, 191) * 512), y0 = Math.round(hash(i, 192) * 384), l = 130 + hash(i, 193) * 120; for (let k = 0; k < l; k++) { const q = k % 9; for (let d = -2; d <= 2; d++) if (q < 7 && (Math.abs(d) === 2 || q === 0 || q === 6)) p.set(x + d, y0 + k, 0.4 - d * 0.05); } } }),
  ],
} satisfies Record<string, Layer[]>;
