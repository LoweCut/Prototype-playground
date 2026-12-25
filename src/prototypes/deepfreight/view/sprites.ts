/**
 * Pixel art drawn in code: fish, freight and gear, plus the little pixel canvas everything inked is made
 * with. No three here, so the interface can use it on its own. Fish face right.
 */
import { FISH } from '../data/fish';
import type { FishId, GearKind, ItemId } from '../types';

const INK = '#050b15', NAVY = '#101c31', CREAM = '#ffeed5';
const CARD = '#c98f52', CARD_LIGHT = '#e3b878', CARD_DARK = '#8a5a34', STEEL = '#7a8a90', STEEL_LIGHT = '#b9c6c4', STEEL_DARK = '#4a5866';
const RED = '#ac0029', SALMON = '#f6856a', TEAL = '#008583', TEAL_LIGHT = '#5fc4b4', YELLOW = '#f2c14e', ORANGE = '#e8743a', WOOD = '#6a4420', WOOD_LIGHT = '#a06a38', GREEN = '#6f8a3a';

type Points = readonly number[];
/** Smooth curve through points, as a polyline. */
function curve(points: Points, closed: boolean): number[] {
  const n = points.length / 2, out: number[] = [];
  const at = (i: number, k: number) => points[(closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))) * 2 + k]!;
  for (let i = 0; i < (closed ? n : n - 1); i++)
    for (let s = 0; s < 8; s++) {
      const t = s / 8;
      for (const k of [0, 1]) {
        const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k);
        out.push(b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))));
      }
    }
  if (!closed) out.push(at(n - 1, 0), at(n - 1, 1));
  return out;
}
/** Blend two hex colours. */
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** A grid of hard pixels. Every call chains; `null` erases. */
export class Pix {
  private px: (string | null)[];
  private last: Uint8Array;
  private mask: Uint8Array | null = null;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Array<string | null>(w * h).fill(null);
    this.last = new Uint8Array(w * h);
  }
  at(x: number, y: number): string | null { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x]!; }
  private fill(x0: number, y0: number, x1: number, y1: number, test: (x: number, y: number) => boolean, c: string | null): this {
    this.last = new Uint8Array(this.w * this.h);
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(this.h, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(this.w, Math.ceil(x1)); x++)
        if (test(x + 0.5, y + 0.5)) {
          const i = y * this.w + x;
          this.last[i] = 1;
          if (!this.mask || this.mask[i]) this.px[i] = c;
        }
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string | null): this { return this.fill(Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + h), () => true, c); }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string | null, turn = 0): this {
    const m = Math.max(rx, ry), s = Math.sin(turn), k = Math.cos(turn);
    return this.fill(cx - m, cy - m, cx + m, cy + m, (x, y) => ((((x - cx) * k + (y - cy) * s) / rx) ** 2 + (((y - cy) * k - (x - cx) * s) / ry) ** 2) <= 1, c);
  }
  poly(p: Points, c: string | null): this {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!); y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!); }
    return this.fill(x0, y0, x1, y1, (x, y) => {
      let odd = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const yi = p[i + 1]!, yj = p[j + 1]!;
        if (yi > y !== yj > y && x < ((p[j]! - p[i]!) * (y - yi)) / (yj - yi) + p[i]!) odd = !odd;
      }
      return odd;
    }, c);
  }
  /** Smooth closed shape. */
  blob(p: Points, c: string | null): this { return this.poly(curve(p, true), c); }
  /** A line `w` thick. `wobble` in pixels makes it look drawn by hand. */
  pen(p: Points, w: number, c: string | null, wobble = 0, closed = false, straight = false): this {
    const l = straight ? [...p] : curve(p, closed);
    if (closed) l.push(l[0]!, l[1]!);
    let step = 0;
    for (let i = 0; i + 3 < l.length; i += 2) {
      const dx = l[i + 2]! - l[i]!, dy = l[i + 3]! - l[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.5));
      for (let k = 0; k <= n; k++, step++) {
        const r = Math.max(0.5, w / 2 + wobble * 0.7 * (Math.sin(step * 0.13) * 0.6 + Math.sin(step * 0.047 + 2) * 0.5));
        const x = l[i]! + (dx * k) / n, y = l[i + 1]! + (dy * k) / n;
        if (w <= 1) this.fill(Math.floor(x), Math.floor(y), Math.floor(x) + 1, Math.floor(y) + 1, () => true, c);
        else this.ellipse(x, y, r, r, c);
      }
    }
    return this;
  }
  /** Keep the following calls inside the last filled shape, until `all()`. */
  inside(): this { this.mask = this.last; return this; }
  all(): this { this.mask = null; return this; }
  /** Shade the part of the current mask whose neighbour at this offset is outside it. */
  rim(dx: number, dy: number, c: string): this {
    const m = this.mask!;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const nx = x + dx, ny = y + dy;
        if (m[y * this.w + x] && (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h || !m[ny * this.w + nx])) this.px[y * this.w + x] = c;
      }
    return this;
  }
  /** Single-pixel marks, `size` square. */
  dots(p: Points, c: string | null, size = 1): this {
    for (let i = 0; i < p.length; i += 2) this.rect(p[i]!, p[i + 1]!, size, size, c);
    return this;
  }
  outline(c: string, size: number): this {
    const old = this.px.slice();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (old[y * this.w + x]) continue;
        for (let dy = -size; dy <= size; dy++) for (let dx = -size; dx <= size; dx++)
          if (Math.abs(dx) + Math.abs(dy) <= size + 1 && x + dx >= 0 && x + dx < this.w && old[(y + dy) * this.w + x + dx]) this.px[y * this.w + x] = c;
      }
    return this;
  }
  /** Paint to a canvas, centred on what was drawn if asked. */
  canvas(centre = false): HTMLCanvasElement {
    let ox = 0, oy = 0;
    if (centre) {
      let x0 = this.w, x1 = 0, y0 = this.h, y1 = 0;
      this.px.forEach((c, i) => { if (c) { const x = i % this.w, y = Math.floor(i / this.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
      ox = Math.round((this.w - 1 - x0 - x1) / 2); oy = Math.round((this.h - 1 - y0 - y1) / 2);
    }
    const canvas = document.createElement('canvas');
    canvas.width = this.w; canvas.height = this.h;
    const c = canvas.getContext('2d')!;
    this.px.forEach((color, i) => { if (color) { c.fillStyle = color; c.fillRect((i % this.w) + ox, Math.floor(i / this.w) + oy, 1, 1); } });
    return canvas;
  }
}

// ---------- Fish ----------

/** Round fish eye looking right. */
const eye = (p: Pix, x: number, y: number, r = 4, white = CREAM): Pix => p.ellipse(x, y, r + 1, r + 1, INK).ellipse(x, y, r, r, white).ellipse(x + r * 0.25, y, r * 0.6, r * 0.7, INK).rect(x - r * 0.3, y - r * 0.6, Math.max(1, r / 3), Math.max(1, r / 3), CREAM);
/** The aberrants' eye: all white, with a pinprick that has found you. */
const stare = (p: Pix, x: number, y: number, r = 4): Pix => p.ellipse(x, y, r + 1, r + 1, INK).ellipse(x, y, r, r, CREAM).rect(x - 0.5, y - 0.5, r > 5 ? 3 : r > 2.5 ? 2 : 1, r > 5 ? 3 : r > 2.5 ? 2 : 1, INK);
/** Straight human teeth in a dark gap. */
function grin(p: Pix, x: number, y: number, w: number, h: number, tooth = 4): Pix {
  p.rect(x - 1, y - 1, w + 2, h + 2, '#4a0f22');
  for (let i = 0; i + tooth <= w + 1; i += tooth) p.rect(x + i, y, tooth - 1, h / 2 - 0.5, '#fff6e2').rect(x + i, y + h / 2 + 0.5, tooth - 1, h / 2 - 0.5, '#e6cfa4');
  return p;
}
const SKIN = '#e0a283', SKIN_DARK = '#b06a5c';
/** A small human hand, palm at x, y, fingers pointing along `turn`. */
function hand(p: Pix, x: number, y: number, turn: number, size = 1, skin = SKIN, dark = SKIN_DARK): Pix {
  const at = (a: number, r: number) => [x + Math.cos(turn + a) * r * size, y + Math.sin(turn + a) * r * size];
  for (const c of [dark, skin]) {
    const w = (c === dark ? 4.2 : 2.4) * size;
    for (const [a, r] of [[-0.55, 9], [-0.2, 11], [0.12, 11], [0.45, 9], [1.35, 7]] as const) p.pen([x, y, ...at(a, r)], w, c, 0, false, true);
    p.ellipse(x, y, (c === dark ? 5 : 4) * size, (c === dark ? 5 : 4) * size, c);
  }
  return p;
}
/** A standard fish body: dark back, pale belly, shaded underside. */
function body(p: Pix, shape: Points, c: readonly [string, string, string], belly: Points): Pix {
  return p.blob(shape, c[0]).inside().rim(0, -4, mix(c[0], NAVY, 0.3)).blob(belly, c[1]).rim(0, 3, mix(c[1], c[0], 0.55)).rim(0, 1, mix(c[0], NAVY, 0.45));
}
const fin = (p: Pix, points: Points, c: string, rays: Points = []): Pix => {
  p.poly(points, c).inside().rim(-1, -1, mix(c, CREAM, 0.25));
  for (let i = 0; i < rays.length; i += 4) p.pen(rays.slice(i, i + 4), 1, mix(c, NAVY, 0.35), 0, false, true);
  return p.all();
};

type FishArt = (p: Pix, c: readonly [string, string, string], odd: boolean) => void;
const FISH_ART: Record<FishId, FishArt> = {
  mudskip(p, c, odd) {
    const dark = mix(c[0], NAVY, 0.35);
    p.blob([24, 36, 10, 28, 5, 32, 8, 40, 14, 44, 26, 43], c[2]).inside().rim(0, 2, dark).pen([8, 33, 22, 38], 1, dark).pen([9, 38, 22, 41], 1, dark).all();
    fin(p, [28, 28, 32, 10, 38, 16, 42, 11, 46, 18, 51, 15, 54, 28], c[2], [34, 14, 36, 28, 42, 14, 43, 28, 49, 18, 48, 28]);
    p.dots([37, 20, 45, 21, 40, 25], TEAL_LIGHT, 2);
    if (odd) for (const [x, k] of [[34, -3], [44, 2], [57, -2], [66, 3]] as const) p.pen([x, 42, x + k + 3, 49, x + k, 56], 4.6, SKIN_DARK).pen([x, 42, x + k + 3, 49, x + k, 56], 3, SKIN).poly([x + k - 2, 55, x + k + 3, 55, x + k + 8, 58, x + k + 7, 60, x + k - 2, 60], SKIN).rect(x + k - 2, 59, 9, 1, SKIN_DARK).rect(x + k + 6, 57, 2, 1, CREAM);
    body(p, [16, 37, 30, 28, 52, 24, 70, 22, 82, 28, 85, 36, 78, 44, 56, 47, 30, 44], c, [20, 42, 44, 40, 66, 41, 86, 38, 84, 52, 30, 52]);
    p.dots([32, 32, 40, 35, 48, 30, 56, 34, 28, 36, 45, 38, 62, 28], dark, 3).dots([36, 29, 51, 27, 58, 27, 68, 26], CREAM, 2).all();
    p.pen([85, 36, 76, 38, 70, 36], 1.6, INK);
    if (!odd) p.poly([54, 40, 62, 42, 58, 52, 50, 56, 48, 52, 44, 53, 46, 48], c[2]).pen([54, 43, 48, 52], 1, dark).pen([57, 44, 53, 53], 1, dark);
    for (const x of [70, 79]) { p.ellipse(x, 21, 6, 6, x === 70 ? c[0] : dark); (odd ? stare : eye)(p, x, 19, 4); }
  },
  parcelperch(p, c, odd) {
    const dark = mix(c[0], NAVY, 0.3), string = c[1];
    fin(p, [18, 32, 4, 17, 8, 32, 4, 47], c[2], [15, 30, 7, 22, 15, 34, 7, 42]);
    fin(p, [28, 18, 32, 6, 38, 12, 43, 5, 48, 12, 54, 7, 60, 18], c[2], [33, 9, 34, 18, 43, 8, 44, 18, 54, 10, 53, 18]);
    fin(p, [36, 46, 34, 57, 46, 53, 48, 46], c[2], [39, 47, 38, 54]);
    p.poly([14, 28, 24, 16, 68, 15, 82, 24, 88, 33, 80, 43, 66, 48, 24, 48, 14, 36], c[0]).inside().rim(0, -4, CARD_LIGHT).rim(0, 4, dark).rect(66, 0, 2, 64, dark);
    p.rect(24, 0, 5, 64, string).rect(0, 30, 66, 4, string).rect(0, 33, 66, 1, mix(string, dark, 0.5)).rect(28, 0, 1, 64, mix(string, dark, 0.5)).all();
    p.ellipse(22, 27, 4, 3, string).ellipse(31, 27, 4, 3, string).ellipse(22, 27, 2, 1, dark).ellipse(31, 27, 2, 1, dark).rect(25, 28, 4, 5, c[2]);
    if (odd) {
      p.rect(35, 18, 29, 27, '#fff6e2').rect(35, 43, 29, 2, dark);
      p.pen([38, 23, 42, 21, 45, 24, 50, 21, 54, 24, 60, 22], 1.4, INK).pen([38, 28, 44, 26, 50, 29, 57, 26], 1.4, INK);
      for (const [x, y] of [[41, 36], [50, 37], [59, 35]] as const) stare(p, x, y, 3);
      grin(p, 74, 34, 11, 6, 3); stare(p, 74, 25, 4);
    } else {
      p.rect(38, 19, 16, 9, '#fff6e2').rect(40, 21, 11, 1, NAVY).rect(40, 24, 8, 1, NAVY).rect(56, 20, 7, 8, c[2]).rect(58, 22, 3, 4, CREAM);
      p.poly([40, 39, 43, 35, 46, 39], c[2]).rect(42, 39, 2, 4, c[2]).poly([49, 39, 52, 35, 55, 39], c[2]).rect(51, 39, 2, 4, c[2]);
      p.pen([88, 34, 81, 36], 1.6, INK).ellipse(73, 37, 3, 2, SALMON); eye(p, 75, 27, 4);
    }
  },
  stampray(p, c, odd) {
    const dark = mix(c[0], NAVY, 0.35), edge = [8, 32, 34, 10, 58, 8, 76, 22, 80, 32, 76, 42, 58, 56, 34, 54];
    p.pen([14, 32, 7, 35, 1, 31], 3, dark);
    // Perforations all the way round.
    p.poly(edge, c[1]).inside().rim(0, 2, mix(c[1], c[0], 0.4)).all();
    for (let i = 0; i < edge.length; i += 2) {
      const x = edge[i]!, y = edge[i + 1]!, x2 = edge[(i + 2) % edge.length]!, y2 = edge[(i + 3) % edge.length]!, n = Math.round(Math.hypot(x2 - x, y2 - y) / 5);
      for (let k = 0; k < n; k++) p.ellipse(x + ((x2 - x) * (k + 0.5)) / n, y + ((y2 - y) * (k + 0.5)) / n, 1.6, 1.6, null);
    }
    p.poly([17, 32, 37, 15, 57, 13, 71, 24, 75, 32, 71, 40, 57, 51, 37, 49], c[0]).inside().rim(0, 4, dark).poly([17, 32, 37, 15, 45, 14, 26, 32], mix(c[0], CREAM, 0.25)).all();
    if (odd) {
      for (const [x, y, r] of [[34, 27, 4], [47, 22, 5], [44, 37, 5], [59, 30, 6], [57, 43, 3], [32, 39, 3], [60, 18, 3]] as const) stare(p, x, y, r);
      for (const y of [22, 29, 36, 43]) p.pen([24, y + 3, 34, y, 44, y + 3, 54, y, 68, y + 2], 1.4, c[2]);
    } else {
      p.ellipse(41, 32, 11, 11, c[1]).ellipse(41, 32, 9, 9, c[2]).ellipse(41, 32, 5, 5, c[1]).rect(39, 30, 4, 4, c[2]);
      for (const y of [25, 31, 37]) p.pen([50, y, 55, y - 2, 60, y, 65, y - 2], 1.2, NAVY);
      eye(p, 67, 26, 3); eye(p, 67, 38, 3); p.dots([28, 28, 33, 22, 52, 17, 58, 17], CREAM, 2);
    }
  },
  lampsprat(p, c, odd) {
    fin(p, [20, 36, 5, 24, 10, 36, 6, 50], c[0], [17, 35, 9, 28, 17, 38, 9, 46]);
    fin(p, [34, 28, 40, 17, 52, 26], mix(c[0], NAVY, 0.25), [40, 20, 41, 28]);
    fin(p, [38, 45, 36, 54, 50, 47], mix(c[0], NAVY, 0.25));
    body(p, [15, 36, 32, 28, 52, 24, 70, 26, 80, 36, 71, 45, 50, 49, 30, 44], c, [15, 41, 40, 40, 60, 42, 82, 40, 70, 56, 30, 54]);
    for (let i = 0; i < 5; i++) p.ellipse(28 + i * 8, 41 - (i % 2), 1.7, 1.7, c[2]);
    p.dots([38, 29, 45, 28, 48, 32, 34, 32], c[1], 2).all();
    p.pen([64, 26, 68, 12, 80, 8, 88, 14], 2, c[1]);
    p.ellipse(87, 18, 6, 6, mix(c[2], ORANGE, 0.45)).ellipse(87, 17, 4.5, 4.5, c[2]).ellipse(86, 16, 2, 2, '#fff8dc').rect(85, 11, 4, 2, NAVY);
    p.pen([79, 38, 72, 40, 68, 38], 1.6, INK);
    if (odd) {
      // A front door, open, with the hall light on.
      p.rect(33, 27, 17, 21, '#2b1a18').rect(35, 29, 13, 19, c[2]).poly([48, 29, 55, 32, 55, 47, 48, 48], '#8a4a34').rect(52, 39, 2, 2, c[2]);
      p.ellipse(41, 36, 2.4, 2.8, INK).rect(39, 39, 5, 9, INK).poly([35, 48, 48, 48, 54, 58, 31, 58], c[2]).pen([41, 48, 42, 57], 2, NAVY);
      stare(p, 69, 33, 5); stare(p, 60, 31, 2);
    } else eye(p, 68, 33, 5);
  },
  boxcrab(p, c, odd) {
    const leg = c[2];
    for (const [x, d] of [[26, -1], [33, -1], [60, 1], [67, 1]] as const) p.pen([x, 44, x + d * 8, 47, x + d * 11, 59], 4, leg).pen([x, 43, x + d * 8, 46], 2, c[0]);
    p.pen([24, 40, 14, 36, 12, 28], 5, leg).pen([70, 40, 80, 36, 82, 28], 5, leg);
    if (odd) hand(p, 10, 24, -1.7, 1.15); else p.blob([4, 26, 6, 15, 12, 11, 12, 18, 16, 14, 18, 22, 15, 30, 8, 31], c[0]).inside().rim(0, 3, leg).rim(-1, -2, c[1]).all();
    p.blob([90, 24, 88, 11, 80, 8, 80, 16, 75, 12, 73, 21, 77, 30, 85, 31], c[0]).inside().rim(0, 3, leg).rim(-1, -2, c[1]).all();
    p.poly([20, 22, 27, 14, 74, 14, 74, 40, 67, 48, 20, 48], CARD).poly([20, 22, 27, 14, 74, 14, 67, 22], CARD_LIGHT).poly([67, 22, 74, 14, 74, 40, 67, 48], CARD_DARK).rect(20, 45, 47, 3, CARD_DARK);
    p.rect(41, 22, 6, 9, c[1]).poly([41, 22, 47, 14, 53, 14, 47, 22], c[1]);
    if (odd) {
      p.rect(27, 27, 33, 16, CARD_DARK).rect(29, 29, 29, 12, '#ffe08a').rect(43, 28, 2, 14, CARD_DARK);
      stare(p, 36, 35, 4); stare(p, 51, 35, 4); p.rect(29, 29, 4, 12, RED).rect(54, 29, 4, 12, RED);
    } else {
      p.rect(27, 33, 33, 9, '#3a1c20'); eye(p, 37, 37, 3.4); eye(p, 50, 37, 3.4);
      p.poly([24, 30, 27, 25, 30, 30], c[0]).rect(26, 29, 2, 2, c[0]).poly([55, 30, 58, 25, 61, 30], c[0]).rect(57, 29, 2, 2, c[0]);
    }
  },
  spirepike(p, c, odd) {
    const dark = mix(c[0], NAVY, 0.35);
    fin(p, [13, 33, 1, 20, 5, 33, 1, 46], dark, [11, 32, 4, 24, 11, 35, 4, 42]);
    for (const [x, h] of [[18, 7], [25, 11], [32, 15], [40, 19], [48, 13], [55, 8]] as const) p.poly([x - 1, 29, x + 3, 28 - h, x + 7, 29], dark).poly([x + 3, 28 - h, x + 7, 29, x + 3, 29], mix(c[0], CREAM, 0.15)).rect(x + 2, 26 - h, 2, 4, c[2]);
    fin(p, [28, 40, 24, 50, 38, 42], dark); fin(p, [52, 40, 50, 49, 60, 41], dark);
    body(p, [9, 34, 24, 28, 46, 26, 66, 28, 82, 33, 95, 37, 94, 40, 78, 41, 50, 43, 24, 40], c, [9, 38, 40, 38, 70, 38, 96, 39, 80, 48, 24, 48]);
    for (let i = 0; i < 7; i++) p.poly([20 + i * 7, 33, 22 + i * 7, 30, 24 + i * 7, 33, 22 + i * 7, 36], i % 2 ? c[1] : dark);
    p.all().pen([95, 38, 82, 38, 76, 37], 1.6, INK);
    if (odd) {
      for (let i = 0; i < 5; i++) { const x = 20 + i * 9; p.rect(x, 32, 5, 8, INK).ellipse(x + 2.5, 32, 2.5, 3, INK).rect(x + 1, 32, 3, 7, i === 2 ? RED : c[2]).rect(x + 2, 30, 1, 9, INK); }
      p.blob([30, 47, 33, 43, 38, 43, 41, 47, 43, 54, 28, 54], c[2]).inside().rim(0, 2, '#a8702a').all().ellipse(35.5, 55, 2, 2, INK);
      stare(p, 70, 32, 4); for (let i = 0; i < 4; i++) p.rect(80 + i * 3, 36, 2, 4, '#fff6e2');
    } else { eye(p, 71, 33, 3); for (let i = 0; i < 4; i++) p.rect(82 + i * 3, 38, 1, 2, CREAM); }
  },
  fogherring(p, c, odd) {
    fin(p, [24, 32, 8, 20, 14, 32, 9, 45], c[2]);
    fin(p, [40, 24, 46, 14, 56, 24], c[2], [46, 16, 47, 24]); fin(p, [42, 42, 42, 50, 54, 43], c[2]);
    body(p, [19, 32, 34, 24, 54, 21, 72, 24, 83, 32, 73, 41, 54, 45, 34, 40], c, [20, 36, 44, 35, 66, 36, 86, 34, 74, 52, 34, 50]);
    if (odd) {
      // A window clean through, with the bones left in.
      p.blob([28, 32, 38, 27, 52, 26, 60, 32, 52, 39, 38, 38], null); p.all().pen([26, 32, 62, 32], 2, CREAM);
      for (let x = 33; x < 60; x += 6) p.pen([x, 27, x + 2, 32, x, 38], 1.4, CREAM);
      stare(p, 71, 30, 5); p.ellipse(80, 36, 2.5, 3, INK);
    } else {
      p.pen([24, 30, 44, 27, 64, 28], 2, c[2]).dots([36, 32, 42, 32, 48, 32, 54, 32, 60, 32], c[2], 2).dots([44, 24, 50, 24, 58, 24], CREAM, 3).all();
      eye(p, 71, 30, 4); p.pen([83, 33, 77, 35], 1.4, INK);
    }
    // It comes apart into mist toward the tail.
    for (let y = 0; y < 64; y++) for (let x = 0; x < 34; x++) if ((x + y * 2) % 4 < (34 - x) / 9) p.rect(x, y, 1, 1, null);
    p.pen([4, 24, 12, 22, 22, 24], 2, c[1]).pen([2, 40, 10, 42, 22, 40], 2, c[1]).pen([84, 48, 74, 50, 62, 48], 2, c[1]);
  },
  chalkcod(p, c, odd) {
    fin(p, [22, 33, 7, 20, 11, 33, 7, 47], c[2], [18, 31, 10, 25, 18, 35, 10, 42]);
    for (const x of [32, 47, 60]) fin(p, [x - 5, 20, x, 9, x + 9, 19], c[2], [x + 1, 12, x + 2, 20]);
    fin(p, [36, 48, 36, 57, 50, 50], c[2]);
    body(p, [16, 33, 32, 20, 54, 14, 74, 19, 85, 32, 76, 45, 54, 51, 32, 45], c, [18, 40, 44, 41, 66, 41, 88, 34, 78, 60, 34, 58]);
    p.dots([36, 24, 45, 21, 54, 26, 41, 30, 62, 21, 50, 33, 31, 29], c[2], 3).dots([40, 26, 58, 31, 34, 33, 49, 17], '#ffffff', 3);
    if (odd) {
      // Counting something. Then the slate, then the mouth.
      for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) { const x = 28 + i * 16 + row * 2, y = 21 + row * 9; for (let k = 0; k < 4; k++) p.rect(x + k * 3, y, 1, 7, INK); p.pen([x - 2, y + 6, x + 11, y], 1.2, RED); }
      p.all(); stare(p, 71, 26, 6); grin(p, 65, 36, 17, 8, 4);
    } else { p.all(); eye(p, 70, 28, 5); p.pen([84, 36, 76, 39, 70, 37], 1.8, INK).pen([75, 44, 76, 51], 2, c[2]).ellipse(66, 38, 3, 2, SALMON); }
  },
  moonjelly(p, c, odd) {
    const dark = mix(c[0], NAVY, 0.3);
    for (let i = 0; i < 7; i++) { const x = 25 + i * 7.5, s = i % 2 ? 4 : -4; p.pen([x, 34, x + s, 42, x - s, 50, x + s, 58 + (i % 3) * 2], 1.8, i % 2 ? c[2] : dark); }
    for (const x of [38, 47, 56]) p.pen([x, 34, x - 4, 40, x + 3, 45, x - 3, 51], 4.4, c[1]).pen([x, 34, x - 4, 40, x + 3, 45], 1.6, c[2]);
    p.blob([18, 33, 21, 17, 34, 6, 50, 3, 65, 8, 76, 20, 78, 33, 70, 38, 60, 34, 48, 39, 36, 34, 26, 38], c[0]).inside().rim(0, 5, dark).rim(4, 0, dark).pen([25, 26, 30, 14, 42, 8], 4, c[1]);
    if (odd) p.all().ellipse(49, 21, 18, 12, INK).ellipse(49, 21, 16, 10, CREAM).ellipse(50, 21, 8.5, 8.5, '#c54400').ellipse(50, 21, 7, 7, '#f2b84b').ellipse(50, 21, 3.4, 7, INK).ellipse(47, 17, 1.6, 1.6, '#ffffff').pen([34, 24, 39, 22], 1.2, RED).pen([65, 18, 60, 20], 1.2, RED);
    else {
      p.ellipse(50, 20, 10, 10, c[1]).ellipse(54, 18, 9, 9, c[0]).dots([66, 16, 34, 26, 62, 28, 69, 25], c[2], 3).all();
      p.rect(38, 27, 2, 4, INK).rect(56, 27, 2, 4, INK).pen([45, 30, 48, 32, 51, 30], 1.2, INK).ellipse(34, 31, 2, 1.4, SALMON).ellipse(61, 31, 2, 1.4, SALMON);
    }
  },
  nestler(p, c, odd) {
    fin(p, [20, 40, 5, 27, 9, 40, 6, 53], mix(c[0], NAVY, 0.3), [16, 39, 8, 31, 16, 42, 8, 49]);
    fin(p, [42, 54, 38, 62, 54, 56], mix(c[0], NAVY, 0.3));
    body(p, [15, 40, 28, 28, 50, 23, 70, 27, 82, 38, 72, 50, 50, 56, 28, 51], c, [16, 46, 40, 44, 64, 47, 84, 42, 74, 64, 30, 62]);
    for (const [x, y] of [[32, 37], [41, 34], [38, 43], [48, 40], [57, 36], [54, 45]] as const) p.pen([x, y, x + 3, y + 3, x + 6, y], 1.4, mix(c[0], NAVY, 0.4));
    p.all();
    // The nest, and who's in it.
    for (const [x, h] of [[37, 11], [47, 7], [57, 11]] as const) if (odd) { p.pen([x, 22, x + (x - 47) * 0.2, h + 2], 5, SALMON).poly([x - 5, h + 3, x, h - 8, x + 1, h + 1, x + 7, h - 6, x + 5, h + 5], c[2]).poly([x - 2, h + 3, x + 1, h - 2, x + 4, h + 3], RED); stare(p, x - 3, h + 4, 1.6); stare(p, x + 5, h + 5, 1.6); } else p.ellipse(x, 16, 6, 8, TEAL_LIGHT).inside().rim(1, 2, TEAL).rim(-1, -2, CREAM).dots([x - 2, 13, x + 2, 16], NAVY, 1).all();
    p.blob([27, 20, 36, 22, 48, 22, 60, 22, 68, 19, 64, 29, 48, 33, 32, 29], WOOD);
    for (const l of [[24, 21, 44, 26], [70, 19, 50, 27], [30, 27, 56, 22], [38, 30, 66, 23], [30, 23, 60, 29]]) p.pen(l, 1.5, l[0]! % 4 ? WOOD_LIGHT : '#d5aa73', 0, false, true);
    (odd ? stare : eye)(p, 71, 36, 4.5); p.pen([81, 42, 75, 45, 70, 43], 1.6, INK); fin(p, [52, 44, 40, 48, 50, 53], c[2]);
  },
  cinderbass(p, c, odd) {
    fin(p, [22, 32, 4, 14, 9, 32, 4, 51], c[2], [18, 30, 7, 19, 18, 35, 7, 46]);
    fin(p, [28, 18, 30, 4, 36, 10, 42, 2, 48, 9, 55, 4, 62, 14], c[2], [31, 7, 33, 18, 42, 5, 43, 16, 55, 7, 53, 14]);
    fin(p, [36, 50, 34, 60, 50, 53], c[2]);
    body(p, [15, 33, 32, 17, 55, 11, 76, 17, 88, 33, 78, 47, 55, 54, 32, 48], c, [18, 42, 42, 43, 64, 44, 90, 38, 80, 64, 34, 62]);
    for (const x of [30, 41, 52]) p.poly([x, 10, x + 7, 10, x + 4, 25, x + 7, 34, x + 2, 44, x, 34, x - 2, 25], c[2]).pen([x + 3, 18, x + 1, 26, x + 3, 36], 1.6, '#ff7a3c');
    p.dots([38, 20, 48, 17, 60, 17, 27, 30], '#f5b06a', 2).all();
    if (odd) {
      p.ellipse(77, 33, 15, 17, INK).ellipse(78, 34, 11, 12, '#c54400').ellipse(79, 35, 8, 8, YELLOW).ellipse(80, 36, 4, 4, '#fff8dc');
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, q = (d: number, r: number) => [77 + Math.cos(a + d) * r, 33 + Math.sin(a + d) * r * 1.13]; p.poly([...q(-0.24, 15), ...q(0.24, 15), ...q(0, 8.5)], CREAM); }
      stare(p, 58, 19, 4);
    } else { p.pen([87, 37, 78, 41, 70, 38], 2.2, INK).pen([63, 22, 60, 32, 64, 43], 1.6, c[2]); eye(p, 73, 26, 5, YELLOW); fin(p, [58, 36, 46, 38, 52, 46], '#f5b06a'); }
  },
  slagfluke(p, c, odd) {
    const dark = mix(c[0], NAVY, 0.45), hot = c[2];
    fin(p, [18, 33, 4, 20, 8, 33, 4, 46], c[1]);
    p.poly([14, 33, 22, 20, 26, 21, 30, 12, 35, 14, 41, 7, 46, 11, 54, 7, 58, 12, 66, 11, 70, 17, 78, 20, 88, 32, 78, 45, 70, 47, 64, 54, 58, 52, 50, 58, 45, 54, 37, 56, 33, 50, 26, 48], c[1]).inside().rim(0, 3, mix(c[1], NAVY, 0.4)).all();
    p.blob([18, 33, 34, 19, 54, 15, 74, 21, 84, 32, 74, 42, 54, 48, 34, 45], c[0]).inside().rim(0, 4, dark).rim(0, -2, mix(c[0], CREAM, 0.2));
    if (odd) {
      hand(p, 42, 33, -0.25, 2.3, hot, '#8f2f1c'); p.all();
      stare(p, 74, 27, 4); stare(p, 66, 23, 3);
    } else {
      for (const l of [[22, 33, 32, 30, 38, 35, 46, 30, 58, 34], [38, 35, 36, 45], [46, 30, 44, 18], [58, 34, 62, 45], [32, 30, 30, 22]]) p.pen(l, 3.4, '#b83a1c', 0, false, true).pen(l, 1.6, YELLOW, 0, false, true);
      p.all().dots([28, 36, 50, 38, 54, 22], dark, 4); eye(p, 74, 28, 4); eye(p, 65, 23, 4);
    }
    p.pen([87, 34, 80, 37, 76, 36], 1.8, INK);
  },
  ventshrimp(p, c, odd) {
    const dark = mix(c[0], RED, 0.4);
    p.pen([72, 18, 84, 10, 93, 16], 1.6, dark).pen([72, 20, 86, 18, 92, 28], 1.6, dark);
    p.poly([24, 44, 10, 36, 13, 46, 8, 52, 18, 52, 20, 60, 30, 52], c[2]).inside().rim(0, 2, TEAL).all();
    for (const [x, y] of [[40, 45], [47, 46], [54, 45], [61, 43], [67, 40]] as const) p.pen([x, y - 6, x + 3, y + 4, x - 1, y + 12], 2, dark);
    p.pen([70, 28, 60, 20, 44, 19, 31, 28, 25, 41, 27, 50], 17, c[0]);
    p.pen([70, 24, 60, 15, 44, 14, 28, 25, 20, 40, 23, 50], 4, mix(c[0], CREAM, 0.35));
    p.pen([68, 35, 58, 28, 46, 27, 37, 34, 33, 43], 3, c[1]);
    for (const l of [[58, 10, 55, 29], [45, 9, 47, 29], [31, 16, 38, 32], [21, 30, 34, 38], [17, 43, 33, 45]]) p.pen(l, 1.6, dark, 0, false, true);
    p.blob([60, 14, 74, 12, 86, 22, 80, 32, 68, 37, 58, 30], c[0]).inside().rim(0, 3, dark).rim(0, -2, c[1]).all().poly([76, 14, 92, 9, 80, 19], c[0]);
    if (odd) {
      p.blob([80, 24, 87, 21, 92, 25, 91, 31, 84, 33, 79, 29], '#c4606a').inside().rim(0, 2, '#8f3a50').all().ellipse(87, 27, 2, 2.4, INK);
      stare(p, 72, 21, 4); stare(p, 64, 27, 2.4); stare(p, 80, 17, 2);
      p.ellipse(88, 47, 2.6, 2, NAVY).rect(89, 38, 2, 9, NAVY).pen([90, 38, 94, 41], 2, NAVY);
    } else { eye(p, 74, 22, 4, c[2]); p.dots([50, 17, 38, 21, 64, 18], CREAM, 2); }
  },
  emberling(p, c, odd) {
    // Fins are flames: hot inside, dark at the root.
    for (const [k, col] of [[1, c[0]], [0.62, YELLOW]] as const) {
      const f = (x: number, y: number, pts: Points) => p.blob(pts.map((v, i) => (i % 2 ? y : x) + v * k), col);
      f(26, 36, [0, -6, -10, -18, -12, -9, -23, -14, -17, -3, -24, 4, -14, 4, -16, 15, -4, 8]);
      f(46, 28, [-13, 4, -14, -12, -6, -7, -3, -25, 5, -9, 11, -17, 14, 4]);
    }
    p.blob([24, 36, 36, 26, 54, 23, 70, 28, 78, 37, 68, 47, 50, 51, 34, 46], c[2]).inside().blob([28, 42, 44, 42, 62, 43, 80, 40, 68, 60, 32, 58], c[0]).rim(0, 2, mix(c[2], NAVY, 0.4)).dots([38, 32, 46, 30, 54, 32, 42, 38, 50, 37], c[0], 3).all();
    if (odd) {
      p.blob([32, 37, 40, 30, 52, 30, 57, 38, 50, 46, 38, 45], INK);
      p.blob([44, 46, 36, 43, 39, 36, 42, 39, 45, 27, 49, 37, 53, 35, 53, 43], c[0]).blob([45, 46, 41, 43, 45, 34, 49, 43], c[1]).dots([43, 41, 47, 41], INK, 1).rect(44, 43, 3, 1, INK);
      stare(p, 68, 34, 5); p.pen([77, 41, 70, 43, 65, 41], 1.8, YELLOW);
    } else { eye(p, 67, 34, 5, c[1]); p.pen([77, 40, 71, 42], 1.8, INK).dots([57, 27, 48, 26], c[1], 2); fin(p, [54, 42, 42, 44, 50, 52], YELLOW); }
  },
  crucible(p, c, odd) {
    const lit = mix(c[0], CREAM, 0.28), hot = c[1];
    for (const [x, d] of [[28, -1], [35, -1], [60, 1], [67, 1]] as const) p.pen([x, 48, x + d * 9, 48, x + d * 13, 61], 4.4, c[0]).pen([x, 46, x + d * 9, 46], 1.6, lit);
    p.pen([25, 44, 12, 42, 9, 32], 6, c[0]).pen([71, 44, 84, 42, 87, 32], 6, c[0]);
    p.blob([1, 28, 2, 16, 9, 10, 9, 19, 15, 13, 17, 23, 13, 32, 5, 33], c[0]).inside().rim(-1, -2, lit).all().pen([9, 19, 10, 26], 2, hot);
    if (odd) { hand(p, 87, 25, -1.45, 1.25); p.rect(82, 31, 10, 6, INK).ellipse(87, 33, 4.5, 4.5, c[2]).ellipse(87, 33, 3, 3, CREAM).rect(87, 30, 1, 4, INK).rect(87, 33, 3, 1, INK); }
    else p.blob([95, 28, 94, 16, 87, 10, 87, 19, 81, 13, 79, 23, 83, 32, 91, 33], c[0]).inside().rim(-1, -2, lit).all().pen([87, 19, 86, 26], 2, hot);
    p.blob([18, 22, 78, 22, 78, 36, 66, 52, 48, 55, 30, 52, 18, 36], c[0]).inside().rim(3, -1, NAVY).pen([25, 28, 30, 42, 40, 49], 3, lit).all();
    p.ellipse(48, 21, 32, 8, lit).ellipse(48, 21, 29, 6, '#c54400').ellipse(48, 20, 25, 4.6, hot).ellipse(42, 19, 13, 2.4, YELLOW).pen([66, 24, 68, 32, 66, 38], 4, hot).pen([66, 24, 67, 31], 1.6, YELLOW);
    p.ellipse(54, 14, 2.4, 2.4, hot).ellipse(38, 11, 1.6, 1.6, hot);
    if (odd) { p.blob([26, 15, 28, 6, 48, 2, 66, 6, 70, 15, 80, 17, 48, 20, 22, 17], YELLOW).inside().rim(0, 3, '#c98a2a').rect(45, 0, 5, 30, '#fff0a8').all(); stare(p, 39, 35, 5); stare(p, 56, 35, 5); grin(p, 38, 45, 20, 6, 4); }
    else { eye(p, 40, 36, 4, c[2]); eye(p, 56, 36, 4, c[2]); p.pen([44, 45, 48, 47, 52, 45], 1.6, hot); }
  },
  starsardine(p, c, odd) {
    const star = (x: number, y: number, r: number, col: string) => p.pen([x - r, y, x + r, y], 1, col).pen([x, y - r, x, y + r], 1, col).ellipse(x + 0.5, y + 0.5, r * 0.5, r * 0.5, col);
    fin(p, [20, 32, 5, 22, 11, 32, 6, 43], c[0], [16, 31, 9, 25, 16, 34, 9, 40]); fin(p, [44, 26, 47, 16, 56, 25], c[0]); fin(p, [48, 39, 46, 47, 56, 39], c[0]);
    body(p, [14, 32, 32, 26, 54, 23, 74, 25, 87, 32, 74, 39, 54, 42, 32, 39], c, [15, 36, 40, 35, 66, 36, 88, 34, 76, 50, 32, 50]);
    if (odd) {
      p.all().blob([16, 32, 32, 27, 54, 24, 66, 26, 62, 32, 66, 38, 54, 41, 32, 38], INK);
      const at = [[24, 32], [33, 29], [41, 35], [49, 28], [58, 35]] as const;
      p.pen(at.flat(), 1, '#8a6fd0', 0, false, true); for (const [x, y] of at) star(x, y, 2.5, c[2]);
      p.pen([49, 28, 52, 12, 64, 7], 1, '#8a6fd0', 0, false, true).pen([41, 35, 38, 52, 24, 56], 1, '#8a6fd0', 0, false, true);
      star(52, 12, 3, c[2]); star(64, 7, 3, c[2]); star(38, 52, 3, c[2]); stare(p, 24, 56, 4);
      stare(p, 75, 31, 4);
    } else { p.pen([24, 33, 48, 31, 66, 32], 1.6, '#ffffff').all(); star(34, 30, 2.5, c[2]); star(47, 28, 3.4, c[2]); star(60, 30, 2.5, c[2]); p.dots([28, 33, 41, 33, 54, 35], c[2], 1); eye(p, 75, 31, 3.6); }
    p.pen([87, 33, 81, 35], 1.4, INK);
  },
  hushray(p, c, odd) {
    const dark = mix(c[0], INK, 0.4), edge = c[2];
    p.pen([26, 40, 14, 44, 8, 54, 2, 56], 2.6, c[1]);
    // Far wing, body, near wing.
    p.blob([40, 34, 34, 18, 22, 5, 44, 9, 62, 24], dark);
    p.blob([22, 40, 38, 30, 56, 24, 74, 25, 86, 31, 88, 36, 78, 42, 60, 44, 40, 44], c[0]).inside().rim(0, -3, c[1]).all();
    p.blob([64, 34, 58, 48, 42, 62, 26, 63, 34, 50, 36, 38, 50, 32], c[0]).inside().rim(0, 2, edge).rim(-3, 0, mix(c[0], c[1], 0.5)).all();
    p.pen([22, 5, 32, 14, 38, 28], 2, edge).blob([84, 30, 92, 28, 95, 32, 88, 34], c[1]).blob([84, 37, 92, 38, 94, 42, 86, 40], c[1]);
    p.dots([46, 48, 52, 42, 40, 55], edge, 2);
    if (odd) {
      const ear = (x: number, y: number, s: number) => p.blob([x - 4 * s, y + 6 * s, x - 5 * s, y - 4 * s, x, y - 8 * s, x + 6 * s, y - 5 * s, x + 5 * s, y + 2 * s, x + 1 * s, y + 8 * s], SKIN_DARK).blob([x - 3 * s, y + 5 * s, x - 3.6 * s, y - 3 * s, x, y - 6.6 * s, x + 4.6 * s, y - 4 * s, x + 3.6 * s, y + 1.4 * s, x + 0.6 * s, y + 6.4 * s], SKIN).pen([x - 1.6 * s, y - 2 * s, x + 1 * s, y - 4 * s, x + 2.4 * s, y - 1.6 * s, x, y + 1 * s, x, y + 3 * s], 1.6, SKIN_DARK);
      ear(46, 24, 1.3); ear(61, 21, 1.6); ear(46, 46, 1.1); ear(33, 12, 0.8);
      p.rect(72, 31, 10, 2, INK).pen([72, 34, 77, 36, 82, 34], 1.4, c[1]);
    } else { p.ellipse(77, 32, 4, 3, INK).ellipse(77, 32, 3, 2, edge).rect(76, 31, 3, 1, CREAM); p.dots([60, 28, 54, 29, 66, 28], CREAM, 2); }
  },
  inkcod(p, c0, odd) {
    const c = mix(c0[0], c0[1], 0.3), line = c0[2], lit = c0[1];
    p.pen([18, 36, 10, 44, 12, 52, 6, 58], 3, c).pen([26, 44, 22, 52, 26, 58], 2.4, c).ellipse(26, 60, 2, 2.4, c);
    if (odd) { hand(p, 10, 29, 3.0, 1.3); p.pen([4, 12, 14, 42], 2.4, YELLOW, 0, false, true).poly([13, 40, 16, 39, 16, 46], INK); }
    else fin(p, [22, 32, 6, 17, 10, 31, 4, 46], c, [18, 30, 9, 21, 18, 34, 8, 42]);
    fin(p, [32, 19, 40, 7, 50, 10, 62, 15], c, [41, 10, 42, 18, 50, 12, 50, 17]);
    p.blob([16, 33, 32, 20, 54, 14, 72, 19, 82, 32, 72, 45, 54, 51, 32, 46], c).inside().rim(0, -3, lit).blob([18, 44, 44, 44, 66, 45, 86, 38, 74, 62, 32, 60], mix(c, lit, 0.4)).all();
    // Nib for a nose.
    p.poly([74, 22, 95, 33, 74, 43, 78, 33], STEEL_LIGHT).poly([78, 33, 95, 33, 74, 43], STEEL).pen([83, 33, 94, 33], 1, INK).ellipse(82, 33, 1.5, 1.5, INK);
    if (odd) {
      for (let r = 0; r < 4; r++) { const pts: number[] = []; for (let x = 26 + Math.abs(r - 1) * 2; x < 62; x += 2) pts.push(x, 24 + r * 6 + (((x * 7 + r * 5) % 11) / 11) * 3.5 - 1.5); p.pen(pts, 1, line); }
      stare(p, 69, 29, 4); stare(p, 68, 39, 2);
    } else { for (const [x, y, r] of [[34, 28, 3], [45, 24, 4], [40, 38, 3], [53, 34, 3], [27, 36, 2]] as const) p.ellipse(x, y, r, r, INK).rect(x - 1, y - 2, 1, 1, line); eye(p, 68, 29, 4.4, line); p.dots([56, 20, 38, 23, 62, 22], line, 2); }
  },
  voidlantern(p, c, odd) {
    const dark = mix(c[0], INK, 0.45);
    for (let i = 0; i < 5; i++) { const x = 32 + i * 8, s = i % 2 ? 3 : -3; p.pen([x, 42, x + s, 49, x - s, 55, x, 62], i === 2 ? 3 : 1.8, i % 2 ? c[1] : c[0]); }
    p.pen([40, 7, 48, 1, 56, 7], 2, c[1]);
    p.blob([24, 26, 30, 12, 48, 7, 66, 12, 72, 26, 66, 38, 48, 43, 30, 38], c[0]).inside().rim(0, 3, dark);
    if (odd) {
      p.all().rect(29, 13, 38, 25, INK).rect(31, 15, 34, 21, '#1f7a5c').rect(31, 15, 34, 2, '#5fc48a');
      p.poly([42, 17, 54, 17, 54, 25, 60, 25, 48, 35, 36, 25, 42, 25], CREAM);
      p.rect(32, 42, 32, 4, INK).rect(36, 46, 24, 4, c[1]).rect(40, 50, 16, 4, c[0]).rect(44, 54, 8, 4, INK);
      stare(p, 24, 22, 3); stare(p, 72, 22, 3); stare(p, 48, 21, 2.4);
    } else {
      p.ellipse(48, 25, 16, 14, c[1]).ellipse(48, 25, 11, 10, c[2]).ellipse(48, 26, 5, 6, '#ffffff');
      for (const x of [-15, -6, 6, 15]) p.pen([48 + x * 0.5, 7, 48 + x * 1.35, 25, 48 + x * 0.5, 43], 1.6, dark);
      p.all().ellipse(41, 28, 1.6, 2.6, INK).ellipse(55, 28, 1.6, 2.6, INK).pen([45, 33, 48, 34, 51, 33], 1.2, INK);
    }
    p.rect(37, 6, 22, 4, NAVY).rect(37, 40, 22, 4, NAVY).rect(39, 7, 16, 1, c[1]).rect(39, 41, 16, 1, c[1]);
  },
  oldname(p, c, odd) {
    const shade = mix(c[0], '#7a6a9c', 0.5), spine = [3, 44, 12, 52, 23, 46, 30, 30, 41, 22, 52, 30, 60, 43, 70, 42, 76, 30];
    // A ribbon of fin along the back, then the long body.
    const back = spine.map((v, i) => v - (i % 2 ? 6 : -1));
    p.pen(back, 6, mix(c[2], NAVY, 0.2)).pen(back.map((v, i) => v - (i % 2 ? 1 : 0)), 3, c[2]);
    p.pen(spine, 11, shade).pen(spine.map((v, i) => v - (i % 2 ? 1 : 0)), 8, c[0]).pen(spine.map((v, i) => v - (i % 2 ? 2.4 : 0)), 3, '#ffffff');
    p.pen([3, 44, 0, 38], 3, c[2]).pen([70, 18, 66, 8, 58, 4], 2, c[2]).pen([73, 17, 72, 7, 66, 1], 2, c[2]).ellipse(57, 4, 2.4, 2.4, c[2]).ellipse(65, 2, 2.4, 2.4, c[2]);
    // Writing nobody can quite read.
    for (const [x, y] of [[12, 50], [24, 42], [31, 29], [42, 21], [52, 29], [60, 41]] as const) p.pen([x - 2, y - 2, x + 2, y - 1, x - 1, y + 2, x + 2, y + 3], 1, odd ? RED : '#6a4a8c');
    if (odd) {
      // A person's face, nearly.
      p.blob([68, 28, 69, 14, 79, 9, 89, 14, 91, 27, 87, 39, 80, 44, 72, 38], SKIN_DARK).blob([70, 28, 71, 16, 79, 11, 87, 15, 89, 27, 85, 37, 80, 41, 74, 36], '#f0c8a8');
      for (const x of [75, 85]) p.ellipse(x, 24, 3.4, 2.2, INK).ellipse(x, 24, 2.8, 1.5, '#ffffff').rect(x - 1, 23, 2, 2, '#3a5a7a').pen([x - 4, 19, x, 18, x + 3, 19], 1.4, '#6a4a3a');
      p.pen([81, 24, 82, 30, 79, 31], 1.2, SKIN_DARK).ellipse(80, 35, 4, 1.8, '#b0505a').rect(77, 35, 7, 1, INK);
    } else { p.blob([68, 30, 70, 17, 80, 13, 92, 20, 94, 27, 84, 33, 76, 37], c[0]).inside().rim(0, 3, shade).rim(0, -2, '#ffffff').all(); eye(p, 80, 22, 4, c[2]); p.pen([94, 26, 86, 29], 1.6, INK); }
  },
};

// ---------- Freight ----------

const label = (p: Pix, x: number, y: number, w: number, h: number): Pix => p.rect(x, y, w, h, CREAM).rect(x + 2, y + 2, w - 4, 1, NAVY).rect(x + 2, y + 4, w - 7, 1, NAVY);
const tilt = (x: number, y: number, a: number, pts: Points): number[] => pts.map((_, i) => (i % 2 ? y + pts[i - 1]! * Math.sin(a) + pts[i]! * Math.cos(a) : x + pts[i]! * Math.cos(a) - pts[i + 1]! * Math.sin(a)));

const ITEM_ART: Record<ItemId, (p: Pix) => void> = {
  rivets(p) {
    for (const [x, y] of [[13, 16], [22, 11], [32, 15]] as const) p.rect(x - 1, y, 5, 10, STEEL_DARK).ellipse(x + 1.5, y, 6, 4, STEEL_LIGHT).rect(x - 3, y + 1, 9, 2, STEEL);
    p.poly([5, 22, 43, 22, 40, 42, 8, 42], CARD).poly([5, 22, 43, 22, 42, 27, 6, 27], CARD_LIGHT).rect(9, 39, 30, 3, CARD_DARK); label(p, 15, 30, 17, 8);
  },
  matches(p) {
    for (const [x, y, r] of [[15, 8, RED], [23, 5, ORANGE], [31, 9, RED]] as const) p.rect(x, y + 3, 3, 20, CARD_LIGHT).ellipse(x + 1.5, y + 3, 3.4, 4, r);
    p.rect(8, 21, 32, 21, TEAL).rect(8, 21, 32, 3, TEAL_LIGHT).rect(8, 37, 32, 5, WOOD).ellipse(24, 30, 7, 6, CREAM).blob([24, 25, 27, 30, 24, 34, 21, 30], RED);
    p.ellipse(41, 36, 2, 3, TEAL_LIGHT).ellipse(37, 44, 1.6, 2, TEAL_LIGHT);
  },
  propwax(p) {
    for (const a of [0.2, 2.3, 4.4]) p.ellipse(24 + Math.cos(a) * 11, 17 + Math.sin(a) * 11, 9, 5, '#d89a3a', a).ellipse(24 + Math.cos(a) * 11, 15.6 + Math.sin(a) * 11, 6, 2, YELLOW, a);
    p.ellipse(24, 17, 4, 4, WOOD);
    p.ellipse(24, 40, 16, 5, STEEL_DARK).rect(8, 33, 32, 7, STEEL).ellipse(24, 33, 16, 5, STEEL_LIGHT).ellipse(24, 33, 13, 3.4, '#fff0a8');
  },
  chum(p) {
    p.poly([22, 16, 10, 5, 13, 14, 6, 19], '#6f858f').ellipse(26, 17, 9, 6, '#a9b7b5'); eye(p, 31, 15, 2);
    p.ellipse(24, 41, 15, 4, '#7a0a22').rect(9, 23, 30, 18, RED).rect(9, 23, 5, 18, '#d8304a').ellipse(24, 23, 15, 4.4, STEEL_LIGHT).ellipse(24, 23, 12, 2.8, '#5a1a20').pen([36, 21, 43, 12, 39, 7], 3, STEEL_LIGHT);
    p.rect(14, 28, 19, 9, CREAM).poly([17, 32, 20, 30, 27, 30, 30, 34, 27, 35, 20, 35], RED).poly([19, 33, 15, 30, 15, 36], RED);
  },
  cork(p) {
    p.pen([10, 12, 24, 4, 38, 12, 24, 17], 3, YELLOW, 0, true);
    p.blob([13, 22, 18, 13, 30, 13, 35, 22, 33, 42, 15, 42], '#d5a76a').inside().rim(3, 1, '#a4754a').dots([18, 19, 29, 28, 20, 36, 26, 39, 31, 17], '#a4754a', 2).all();
    p.rect(19, 23, 3, 2, INK).rect(27, 23, 3, 2, INK).pen([21, 28, 24, 29, 27, 28], 1.4, INK).poly([19, 38, 24, 30, 29, 38], CREAM).rect(23, 31, 2, 7, CARD_DARK);
    p.pen([5, 41, 12, 43, 24, 41, 36, 43, 43, 41], 3, TEAL_LIGHT);
  },
  gaff(p) { p.pen([8, 42, 21, 27, 24, 20, 33, 12], 6, WOOD).pen([8, 40, 20, 26, 23, 19, 32, 11], 2.4, WOOD_LIGHT).pen([30, 14, 39, 5, 43, 13, 38, 21, 32, 19], 4, STEEL_LIGHT).poly([35, 16, 29, 21, 36, 24], STEEL_LIGHT).pen([26, 14, 31, 20], 3, RED).pen([23, 17, 28, 23], 3, RED).pen([6, 38, 12, 44], 3, NAVY); },
  thermos(p) {
    p.pen([32, 21, 42, 22, 41, 34, 32, 34], 3.4, STEEL_DARK).rect(14, 14, 20, 28, '#b8372e').rect(14, 14, 5, 28, '#e0604a').rect(14, 22, 20, 5, CREAM).rect(14, 30, 20, 2, CREAM).ellipse(24, 42, 10, 3, '#7a1f1e').rect(16, 7, 16, 8, STEEL_LIGHT).rect(16, 12, 16, 3, STEEL).ellipse(24, 7, 8, 2.4, CREAM);
    p.pen([7, 14, 10, 10, 6, 6, 9, 3], 2.4, CREAM).ellipse(24, 25, 2, 2, RED);
  },
  trigger(p) { p.blob([6, 12, 40, 12, 42, 20, 30, 23, 22, 24, 18, 41, 8, 41, 10, 24, 5, 20], STEEL).inside().rim(0, 3, STEEL_DARK).rim(0, -2, STEEL_LIGHT).all().pen([22, 24, 38, 24, 36, 37, 20, 37], 3, STEEL_DARK).pen([28, 22, 32, 28, 29, 34], 4, YELLOW).ellipse(14, 18, 3, 3, INK).ellipse(14, 18, 1.4, 1.4, STEEL_LIGHT).pen([37, 6, 44, 3], 2, ORANGE).pen([42, 11, 46, 10], 2, ORANGE); },
  receipt(p) {
    p.blob([10, 5, 30, 4, 34, 9, 30, 13, 30, 36, 12, 37], CREAM).ellipse(31, 9, 5, 5, '#d9c7a4').ellipse(31, 9, 2.4, 2.4, CARD_DARK);
    for (let i = 0; i < 6; i++) p.rect(14, 12 + i * 4, 8 + ((i * 5) % 6), 1, NAVY).rect(25, 12 + i * 4, 3, 1, RED);
    p.blob([12, 32, 30, 32, 36, 38, 44, 36, 43, 43, 30, 44, 15, 43, 6, 38], '#e8d5b0').poly([12, 28, 30, 28, 30, 36, 12, 37], CREAM).rect(16, 32, 10, 1, RED).pen([10, 41, 24, 41, 38, 42], 1, '#a4754a');
  },
  optics(p) {
    p.poly([4, 17, 9, 11, 39, 11, 44, 17, 44, 20, 4, 20], '#5a4030').rect(20, 20, 8, 4, '#5a4030');
    for (const x of [13, 35]) p.ellipse(x, 26, 10.4, 11, '#5a4030').ellipse(x, 26, 7.4, 8, '#86c1b2').ellipse(x - 3, 22, 2.4, 3, CREAM);
    p.pen([35, 17, 33, 24, 38, 27, 35, 35], 1.4, INK, 0, false, true).pen([33, 24, 28, 26], 1.4, INK).pen([38, 27, 42, 24], 1.4, INK);
  },
  eel(p) {
    p.rect(11, 14, 26, 28, '#2f4a5a').rect(11, 14, 6, 28, '#4f7486').rect(11, 14, 26, 7, ORANGE).rect(20, 9, 8, 5, STEEL_LIGHT).rect(11, 39, 26, 3, NAVY);
    p.pen([43, 40, 30, 38, 18, 33, 33, 28, 38, 20], 7, '#3d4f1c').pen([43, 39, 30, 36, 18, 32, 33, 27, 38, 19], 4, '#a4aa39').ellipse(39, 15, 6, 5, '#a4aa39').rect(39, 12, 3, 3, CREAM).rect(41, 13, 1, 2, INK).pen([38, 18, 44, 17], 1.2, INK);
    p.poly([9, 3, 14, 3, 11, 9, 15, 9, 6, 19, 8, 11, 4, 11], YELLOW);
  },
  gull(p) {
    p.poly([4, 25, 30, 22, 32, 42, 7, 44], CREAM).pen([9, 30, 24, 28], 1, NAVY).pen([9, 34, 26, 32], 1, NAVY).pen([13, 42, 15, 37], 1.6, ORANGE).pen([10, 38, 15, 37, 19, 39], 1.6, ORANGE).ellipse(25, 38, 3, 3, RED);
    p.blob([19, 24, 18, 12, 26, 4, 36, 7, 38, 17, 42, 26, 32, 31, 24, 29], '#f4f1e4').inside().rim(3, 2, '#b9c6c4').all().poly([18, 14, 5, 17, 9, 20, 19, 19], YELLOW).rect(8, 18, 3, 2, RED).ellipse(25, 13, 3, 3, INK).rect(24, 12, 1, 1, CREAM).pen([20, 9, 29, 9], 2, INK).blob([30, 20, 38, 21, 46, 31, 36, 31], STEEL).pen([28, 30, 28, 36], 2, ORANGE).pen([34, 30, 35, 36], 2, ORANGE);
  },
  anchor(p) { p.pen([24, 13, 24, 40], 5.4, STEEL_DARK).pen([23, 13, 23, 38], 2, STEEL_LIGHT).pen([15, 17, 33, 17], 4.4, WOOD).pen([8, 28, 12, 38, 24, 42, 36, 38, 40, 28], 5.4, STEEL_DARK).pen([9, 28, 14, 37, 24, 40], 2, STEEL_LIGHT).poly([3, 32, 9, 22, 15, 32], STEEL_DARK).poly([33, 32, 39, 22, 45, 32], STEEL_DARK).pen([24, 4, 29, 8, 24, 12, 19, 8], 3, STEEL, 0, true).pen([28, 9, 38, 10, 34, 20, 42, 20], 2.4, CARD_LIGHT); },
  organ(p) {
    p.blob([22, 41, 7, 32, 6, 20, 14, 14, 22, 17, 32, 12, 41, 19, 39, 32], '#b0304a').inside().rim(2, 4, '#7a1838').rim(-2, -3, SALMON).all();
    for (const [x, h, c] of [[14, 8, STEEL_LIGHT], [21, 13, YELLOW], [28, 11, STEEL_LIGHT], [35, 7, YELLOW]] as const) p.rect(x - 2, 17 - h, 5, h + 3, c).rect(x - 2, 17 - h, 5, 2, INK).rect(x + 1, 19 - h, 2, h, STEEL_DARK);
    p.pen([14, 28, 20, 32, 19, 38], 1.8, '#f6a0a0').pen([34, 26, 28, 31, 30, 36], 1.8, '#5a4a94').ellipse(24, 28, 3, 3, '#5a1a30');
  },
  bell(p) { p.pen([24, 4, 28, 8, 24, 11, 20, 8], 2.6, WOOD, 0, true).blob([24, 9, 34, 14, 36, 28, 42, 35, 24, 38, 6, 35, 12, 28, 14, 14], '#d89a3a').inside().rim(4, 0, '#9a5f26').pen([16, 30, 18, 18, 22, 13], 3, '#fff0a8').all().ellipse(24, 36, 18, 3, '#9a5f26').ellipse(24, 40, 4, 4, NAVY).pen([4, 18, 2, 24, 4, 30], 2, TEAL_LIGHT).pen([44, 18, 46, 24, 44, 30], 2, TEAL_LIGHT).pen([12, 25, 24, 27, 36, 25], 1.6, '#9a5f26'); },
  kelp(p) {
    p.pen([24, 44, 20, 34, 26, 24, 22, 14, 26, 4], 3, '#445c36');
    for (const [x, y, d] of [[21, 36, -1], [24, 30, 1], [25, 23, -1], [23, 16, 1], [24, 9, -1]] as const) p.ellipse(x + d * 8, y - 3, 8, 3.4, d > 0 ? GREEN : '#a4aa39', d * -0.5).ellipse(x + d * 2, y - 1, 2, 2, YELLOW);
    p.pen([10, 40, 24, 42, 38, 40], 5, CARD_LIGHT).pen([10, 34, 24, 36, 38, 34], 5, CARD_LIGHT);
    for (let i = 0; i < 5; i++) p.pen([12 + i * 5, 43, 15 + i * 5, 38], 1, CARD_DARK).pen([12 + i * 5, 37, 15 + i * 5, 32], 1, CARD_DARK);
  },
  flares(p) { for (const [x, a, c] of [[14, -0.35, '#d8304a'], [24, 0, ORANGE], [34, 0.35, '#d8304a']] as const) p.poly(tilt(x, 30, a, [-4, 14, 4, 14, 4, -10, -4, -10]), c).poly(tilt(x, 30, a, [-4, 14, -2, 14, -2, -10, -4, -10]), SALMON).poly(tilt(x, 30, a, [-5, 2, 5, 2, 5, 6, -5, 6]), CREAM).blob(tilt(x, 30, a, [-4, -11, 0, -23, 4, -11, 0, -8]), YELLOW).ellipse(x + Math.sin(a) * 14, 30 - Math.cos(a) * 13, 1.6, 2.4, '#fff8dc'); p.rect(12, 33, 24, 4, WOOD); },
  flatpack(p) { p.poly([6, 16, 32, 6, 43, 12, 43, 32, 18, 43, 6, 36], CARD_DARK).poly([6, 16, 32, 6, 43, 12, 18, 23], CARD_LIGHT).poly([6, 16, 18, 23, 18, 43, 6, 36], CARD).poly([19, 7, 36, 15, 32, 17, 15, 13], '#d8c090'); p.pen([25, 28, 35, 24], 1.6, CREAM).pen([25, 34, 35, 30], 1.6, CREAM).pen([30, 26, 30, 35], 1.6, CREAM).pen([9, 27, 14, 30], 3, INK).pen([5, 41, 11, 45], 3, STEEL_LIGHT).ellipse(5, 40, 3, 3, STEEL_LIGHT); },
  tooth(p) {
    p.poly([24, 11, 46, 3, 46, 19], '#fff0a8').poly([24, 11, 46, 7, 46, 14], CREAM);
    p.blob([10, 22, 16, 15, 24, 18, 32, 15, 38, 22, 36, 33, 33, 44, 28, 42, 24, 34, 19, 42, 15, 44, 12, 33], '#fff6e2').inside().rect(0, 20, 48, 5, RED).rect(0, 30, 48, 5, RED).rim(3, 1, '#d9b98e').all();
    p.rect(18, 7, 12, 9, YELLOW).rect(18, 7, 3, 9, NAVY).rect(27, 7, 3, 9, NAVY).poly([15, 7, 24, 1, 33, 7], NAVY).rect(15, 15, 18, 3, NAVY);
  },
  letter(p) { p.poly([4, 14, 44, 14, 44, 40, 4, 40], CREAM).poly([4, 40, 20, 25, 28, 25, 44, 40], '#e8d2ac').pen([5, 39, 20, 26], 1, CARD_DARK).pen([43, 39, 28, 26], 1, CARD_DARK).poly([4, 14, 44, 14, 24, 30], '#fff8ea').pen([4, 14, 24, 30, 44, 14], 1.4, CARD_DARK, 0, false, true).ellipse(24, 29, 6, 6, '#7a0a22').ellipse(24, 28, 5, 5, RED).poly([24, 32, 20, 27, 22, 25, 24, 27, 26, 25, 28, 27], SALMON).rect(36, 17, 5, 6, TEAL_LIGHT).pen([10, 9, 14, 5], 2, YELLOW).pen([24, 8, 24, 3], 2, YELLOW).pen([38, 9, 34, 5], 2, YELLOW); },
  glove(p) { for (const [x, y] of [[13, 12], [20, 7], [28, 7], [35, 12]] as const) p.pen([x, y, x * 0.6 + 10, 26], 7, WOOD).pen([x - 1, y, x * 0.6 + 9, 26], 3, '#b07a44'); p.pen([42, 24, 32, 31], 7, WOOD).blob([13, 22, 34, 22, 34, 34, 15, 35], WOOD).inside().rim(-3, 0, '#b07a44').all().rect(13, 34, 22, 10, NAVY).rect(13, 34, 22, 3, '#3a5a8a').rect(16, 39, 16, 2, YELLOW); stare(p, 23, 27, 5); },
  whalefall(p) {
    p.pen([24, 26, 22, 16, 26, 8], 3, GREEN).ellipse(17, 14, 7, 3.4, '#a4aa39', 0.5).ellipse(32, 11, 7, 3.4, GREEN, -0.5).ellipse(26, 5, 4, 4, '#f07bd8').ellipse(26, 5, 1.6, 1.6, YELLOW);
    p.blob([5, 34, 10, 26, 24, 22, 37, 26, 43, 35, 34, 43, 16, 43], '#e8dcc0').inside().rim(0, 4, '#b8a488').all().ellipse(15, 33, 3.6, 4, INK).pen([24, 28, 22, 34, 25, 42], 1.8, '#8a7a60').pen([31, 28, 30, 34, 33, 41], 1.8, '#8a7a60').pen([6, 38, 13, 40, 19, 38], 1.4, INK);
  },
  clock(p) { p.ellipse(24, 24, 20, 20, '#9a5f26').ellipse(23, 23, 18, 18, '#d89a3a').ellipse(24, 24, 15, 15, CREAM).inside().rect(0, 27, 48, 20, TEAL).pen([6, 27, 14, 25, 22, 28, 32, 25, 42, 28], 3, TEAL_LIGHT).all(); for (const [x, y] of [[24, 11], [36, 24], [24, 36], [11, 24]] as const) p.rect(x - 1, y - 1, 3, 3, INK); p.pen([24, 24, 24, 14], 2.6, INK).pen([24, 24, 32, 28], 2.6, RED).ellipse(24, 24, 2.4, 2.4, INK).ellipse(24, 3, 4, 2.4, '#d89a3a'); },
  glass(p) { p.blob([3, 18, 18, 22, 34, 20, 45, 12, 40, 30, 24, 40, 10, 34], '#a9dfe0').inside().rim(0, 4, '#5f9fb0').rim(0, -3, '#e8fffa').all().pen([10, 22, 14, 34], 1.6, '#5f9fb0').pen([22, 22, 24, 39], 1.6, '#5f9fb0').pen([35, 20, 33, 34], 1.6, '#5f9fb0').pen([27, 22, 31, 27, 27, 31, 30, 36], 1.4, NAVY, 0, false, true).pen([12, 26, 17, 29], 2, '#ffffff').poly([37, 5, 42, 2, 40, 10], '#e8fffa').poly([12, 9, 16, 5, 18, 13], '#a9dfe0').rect(8, 41, 32, 4, RED).rect(8, 40, 32, 1, YELLOW); },
  metronome(p) { p.poly([17, 6, 31, 6, 41, 42, 7, 42], '#4a2c4a').poly([19, 9, 29, 9, 34, 32, 14, 32], '#2a1b3a').rect(6, 38, 36, 6, WOOD).rect(6, 38, 36, 2, WOOD_LIGHT); for (let i = 0; i < 5; i++) p.rect(23, 12 + i * 4, 3, 1, CREAM); p.pen([24, 33, 38, 5], 2.4, STEEL_LIGHT, 0, false, true).poly([30, 12, 37, 15, 34, 21, 28, 18], YELLOW).pen([11, 14, 7, 20, 11, 26, 8, 32], 3, TEAL).pen([12, 34, 18, 36, 20, 42], 3, TEAL); p.ellipse(39, 28, 2, 3, TEAL_LIGHT); },
  hungry(p) { p.rect(6, 8, 36, 10, WOOD).rect(6, 8, 36, 3, WOOD_LIGHT).rect(5, 29, 38, 14, WOOD).rect(5, 29, 38, 3, WOOD_LIGHT).rect(8, 16, 32, 15, '#3a0c20').ellipse(25, 29, 9, 5, SALMON).pen([25, 27, 28, 34, 26, 39], 6, SALMON).pen([25, 27, 27, 36], 1.4, RED); for (let i = 0; i < 6; i++) p.poly([8 + i * 5.4, 16, 13 + i * 5.4, 16, 10.5 + i * 5.4, 23], CREAM).poly([8 + i * 5.4, 31, 13 + i * 5.4, 31, 10.5 + i * 5.4, 25], i > 1 && i < 5 ? SALMON : CREAM); p.rect(10, 6, 5, 38, STEEL_DARK).rect(35, 6, 5, 38, STEEL_DARK).rect(10, 17, 5, 13, null).rect(35, 17, 5, 13, null).rect(10, 17, 5, 13, '#3a0c20').rect(35, 17, 5, 13, '#3a0c20'); stare(p, 19, 11, 4); stare(p, 30, 11, 4); },
  moon(p) { p.ellipse(24, 25, 18, 18, '#f4ecc8').inside().rim(5, 4, '#b9b490').ellipse(16, 18, 4, 3.4, '#d0c8a0').ellipse(31, 34, 5, 4, '#a8a284').ellipse(30, 14, 2.4, 2, '#d0c8a0').ellipse(14, 33, 2.4, 2.4, '#d0c8a0').all().rect(18, 23, 3, 4, INK).rect(28, 23, 3, 4, INK).pen([22, 30, 24, 31, 26, 30], 1.4, INK).pen([24, 7, 30, 2], 2, CARD_LIGHT).poly([28, 1, 42, 4, 40, 13, 26, 9], CREAM).rect(30, 5, 8, 1, RED).rect(29, 8, 7, 1, NAVY); },
};

const GEAR_ART: Record<GearKind, readonly ((p: Pix) => void)[]> = {
  engine: [
    (p) => { p.rect(20, 24, 7, 16, STEEL_DARK).ellipse(23, 41, 11, 3, CARD).ellipse(23, 41, 3, 3, WOOD).pen([32, 16, 44, 14], 4, WOOD).blob([10, 12, 16, 6, 30, 6, 35, 13, 34, 25, 12, 25], RED).inside().rim(3, 2, '#7a0a22').rect(0, 15, 48, 3, CREAM).all().rect(17, 4, 9, 3, NAVY); },
    (p) => { for (const x of [13, 33]) p.blob([x - 9, 24, x - 7, 15, x + 7, 15, x + 9, 24, x + 8, 34, x - 8, 34], '#d07a3a').inside().rim(3, 2, '#8f4a26').rim(-2, -2, '#f2b06a').all().rect(x - 2, 5, 5, 11, STEEL_DARK).rect(x - 3, 4, 7, 3, NAVY).ellipse(x, 25, 3.4, 3.4, CREAM).pen([x, 25, x + 2, 23], 1.2, RED); p.rect(4, 34, 40, 7, STEEL).rect(4, 34, 40, 2, STEEL_LIGHT).rect(20, 22, 8, 4, STEEL_DARK); },
    (p) => { p.rect(5, 9, 38, 32, STEEL_DARK).rect(5, 9, 38, 4, STEEL_LIGHT).rect(5, 37, 38, 4, NAVY).ellipse(24, 25, 12, 12, NAVY).ellipse(24, 25, 9.5, 9.5, TEAL).ellipse(24, 25, 6.5, 6.5, TEAL_LIGHT).ellipse(24, 25, 3, 3, '#f2fff8'); for (const [x, y] of [[8, 15], [38, 15], [8, 33], [38, 33]] as const) p.rect(x, y, 3, 3, STEEL_LIGHT); p.rect(14, 3, 5, 6, ORANGE).rect(29, 3, 5, 6, ORANGE); },
  ],
  rod: [
    (p) => { p.pen([7, 43, 18, 30, 22, 27, 35, 9, 37, 5], 4.4, WOOD).pen([7, 41, 18, 28, 34, 9], 1.6, WOOD_LIGHT).pen([24, 24, 31, 24], 2.4, WOOD).ellipse(33, 23, 3, 2, '#a4aa39').pen([37, 5, 42, 20, 40, 34], 1.2, CREAM).pen([40, 34, 41, 39, 37, 38], 1.8, STEEL_LIGHT); },
    (p) => { p.pen([6, 43, 16, 31], 6, NAVY).pen([16, 31, 30, 14, 38, 4], 3.6, RED).pen([24, 20, 27, 23], 2, CREAM).pen([31, 11, 34, 14], 2, CREAM).ellipse(21, 34, 6, 6, STEEL).ellipse(20, 33, 3, 3, STEEL_LIGHT).pen([24, 37, 30, 39], 2.4, INK).pen([38, 4, 43, 18, 41, 30], 1.2, CREAM).ellipse(41, 32, 3.4, 3.4, CREAM).rect(38, 32, 7, 3, RED); },
    (p) => { p.pen([5, 43, 14, 33], 7, '#2a1b4a').pen([14, 33, 28, 18, 34, 4], 4.4, TEAL).pen([13, 32, 27, 17, 33, 4], 1.4, TEAL_LIGHT).ellipse(21, 35, 8, 8, '#d89a3a').ellipse(21, 35, 5, 5, NAVY).ellipse(21, 35, 2, 2, TEAL_LIGHT).pen([34, 4, 42, 14, 41, 28], 1.4, TEAL_LIGHT).ellipse(41, 33, 4.4, 5, '#f07bd8').ellipse(40, 32, 2, 2, CREAM).pen([38, 38, 38, 43], 1.6, STEEL_LIGHT).pen([44, 38, 44, 43], 1.6, STEEL_LIGHT); },
  ],
  lamp: [
    (p) => { p.pen([14, 11, 24, 2, 34, 11], 2, STEEL_DARK).blob([13, 15, 35, 15, 37, 40, 24, 43, 11, 40], '#a9dfd8').inside().rim(0, 3, '#5f9fa0').ellipse(24, 31, 8, 9, YELLOW).ellipse(24, 32, 4, 5, '#fff8dc').rect(15, 18, 2, 14, '#ffffff').all().rect(13, 10, 22, 6, CARD).rect(13, 10, 22, 2, CARD_LIGHT); },
    (p) => { p.rect(20, 34, 8, 9, STEEL_DARK).rect(12, 41, 24, 3, NAVY).blob([8, 8, 28, 8, 34, 14, 34, 28, 28, 34, 8, 34], STEEL).inside().rim(0, 3, STEEL_DARK).rim(0, -2, STEEL_LIGHT).all().ellipse(32, 21, 8, 14, NAVY).ellipse(33, 21, 6, 11.4, YELLOW).ellipse(34, 20, 3, 7, '#fff8dc').pen([42, 14, 46, 12], 2, YELLOW).pen([43, 21, 47, 21], 2, YELLOW).pen([42, 28, 46, 30], 2, YELLOW); },
    (p) => { p.poly([12, 10, 24, 3, 36, 10], RED).rect(12, 10, 24, 22, NAVY).rect(15, 12, 18, 18, YELLOW).ellipse(24, 21, 6, 7, '#fff8dc').rect(20, 10, 2, 22, NAVY).rect(27, 10, 2, 22, NAVY).rect(9, 31, 30, 4, STEEL_LIGHT).poly([13, 35, 35, 35, 39, 44, 9, 44], CREAM).rect(11, 39, 26, 3, RED); for (const y of [14, 21, 28]) p.rect(3, y, 6, 2, YELLOW).rect(39, y, 6, 2, YELLOW); },
  ],
  gun: [
    (p) => { p.rect(6, 17, 25, 9, WOOD).rect(6, 17, 25, 3, WOOD_LIGHT).rect(29, 15, 5, 13, STEEL_LIGHT).ellipse(39, 21, 6, 6, '#d5a76a').ellipse(38, 20, 2.4, 2, CARD_LIGHT).pen([33, 27, 28, 34, 34, 38], 1.4, CREAM).poly([10, 25, 18, 25, 14, 40, 6, 40], WOOD).pen([18, 26, 23, 31, 18, 33], 2, STEEL_DARK); },
    (p) => { p.poly([18, 27, 30, 27, 36, 43, 12, 43], STEEL_DARK).rect(6, 16, 26, 11, STEEL).rect(6, 16, 26, 3, STEEL_LIGHT).rect(2, 18, 5, 7, RED).rect(31, 19, 9, 4, WOOD_LIGHT).poly([36, 12, 47, 21, 36, 30, 39, 21], STEEL_LIGHT).pen([12, 27, 10, 34, 18, 36], 2, CARD_LIGHT).ellipse(24, 34, 3, 3, NAVY).rect(14, 11, 4, 5, NAVY); },
    (p) => { p.rect(5, 13, 32, 18, ORANGE).rect(5, 13, 32, 3, '#f6a06a').rect(5, 28, 32, 3, '#8f3a1c'); for (let x = 9; x < 34; x += 5) p.rect(x, 16, 2, 12, '#b04a22'); p.rect(35, 10, 8, 24, NAVY).rect(37, 13, 6, 18, INK).ellipse(41, 22, 2.4, 6, RED).ellipse(14, 38, 6.5, 6.5, STEEL_DARK).ellipse(14, 38, 3, 3, STEEL_LIGHT).ellipse(29, 38, 6.5, 6.5, STEEL_DARK).ellipse(29, 38, 3, 3, STEEL_LIGHT); label(p, 13, 18, 14, 7); },
  ],
};

const cache = new Map<string, HTMLCanvasElement>();
function once(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = cache.get(key);
  if (!c) cache.set(key, (c = make()));
  return c;
}
const icon = (draw: (p: Pix) => void) => (): HTMLCanvasElement => { const p = new Pix(48, 48); draw(p); return p.outline(NAVY, 2).canvas(true); };

/** 96 × 64, facing right. The cached canvas itself: draw from it, or clone it before adding it to the page. */
export const fishSprite = (id: FishId, aberrant = false): HTMLCanvasElement =>
  once(`${id}${aberrant ? '!' : ''}`, () => { const p = new Pix(96, 64); FISH_ART[id](p, FISH[id].colors, aberrant); return p.canvas(true); });
/** 48 × 48, cached like `fishSprite`. */
export const itemSprite = (id: ItemId): HTMLCanvasElement => once(id, icon(ITEM_ART[id]));
/** 48 × 48, tier 1-3 as in the sim, cached like `fishSprite`. */
export const gearSprite = (kind: GearKind, tier: number): HTMLCanvasElement => {
  const t = Math.max(0, Math.min(2, Math.round(tier) - 1));
  return once(`${kind}${t}`, icon(GEAR_ART[kind][t]!));
};
