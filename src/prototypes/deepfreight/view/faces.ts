/** Inked faces: hand-drawn-looking pixel eyes (64 × 64) and mouths (128 × 74) to float on blank heads. */
import { NearestMipmapNearestFilter } from 'three';
import type * as THREE from 'three';
import { CREAM, INK, pixelTexture } from './kit';
import { Pix } from './sprites';

export type EyeKind = 'happy' | 'plead' | 'sleepy' | 'focused' | 'shut' | 'shock' | 'dizzy' | 'pin' | 'blank' | 'slot' | 'hollow' | 'cross';
export type MouthKind = 'w' | 'smile' | 'open' | 'grit' | 'fangs' | 'jaws' | 'line' | 'squiggle' | 'human';

const RED = '#ac0029', SALMON = '#f6856a', TEAL = '#008583', BONE = '#d9b98e';

const ring = (x: number, y: number, rx: number, ry: number, n = 12): number[] =>
  Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).flatMap((a) => [x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
/** Pen-inked ball: a lumpy ink edge round a cream white. */
function ball(p: Pix, rx: number, ry: number, line: number, fill = CREAM, cy = 33): void {
  p.blob(ring(32, cy, rx, ry), fill).pen(ring(32, cy, rx, ry), line, INK, 0.9, true);
}

const EYES: Record<EyeKind, (p: Pix) => void> = {
  happy(p) {
    ball(p, 21, 25, 3);
    p.ellipse(32, 27, 17, 19, INK).ellipse(25, 19, 5, 6, CREAM).ellipse(39, 34, 2.4, 2.4, CREAM);
  },
  plead(p) {
    ball(p, 24, 24, 3, TEAL, 37);
    p.ellipse(32, 33, 22, 20, INK).ellipse(24, 25, 7, 8, CREAM).ellipse(41, 39, 4, 4, CREAM).ellipse(27, 44, 2, 2, CREAM);
    p.pen([14, 8, 28, 4, 40, 5], 3, INK);
  },
  sleepy(p) {
    ball(p, 23, 21, 3, CREAM, 35);
    p.ellipse(33, 36, 13, 16, INK).ellipse(28, 42, 2.5, 2.5, CREAM);
    p.rect(0, 0, 64, 34, null).pen([6, 32, 20, 35, 44, 34, 59, 30], 5, INK).pen([18, 61, 32, 62, 46, 60], 2, INK);
  },
  focused(p) {
    ball(p, 22, 22, 3, CREAM, 36);
    p.ellipse(34, 36, 13, 16, INK).ellipse(29, 31, 4, 4, CREAM);
    p.poly([0, 0, 64, 0, 64, 28, 0, 17], null).pen([6, 17, 30, 22, 58, 28], 5, INK);
  },
  shut(p) {
    p.pen([8, 42, 18, 27, 32, 22, 46, 27, 56, 42], 5, INK).pen([9, 38, 2, 34], 3, INK).pen([15, 29, 8, 23], 3, INK);
  },
  shock(p) {
    ball(p, 24, 25, 3, CREAM, 36);
    p.ellipse(32, 36, 7.5, 9, INK).ellipse(29, 32, 2.4, 2.4, CREAM).pen([12, 8, 6, 2], 3, INK).pen([51, 8, 57, 2], 3, INK);
  },
  dizzy(p) {
    p.pen(Array.from({ length: 26 }, (_, i) => [32 + Math.cos(i * 0.62) * (2 + i), 32 + Math.sin(i * 0.62) * (2 + i)]).flat(), 4, INK);
  },
  pin(p) {
    ball(p, 26, 27, 5);
    p.ellipse(33, 32, 3.4, 3.8, INK);
    p.pen([10, 36, 17, 34, 22, 37], 1.4, RED).pen([54, 26, 47, 28, 43, 25], 1.4, RED).pen([24, 55, 27, 49, 25, 44], 1.4, RED).pen([42, 53, 40, 47], 1.4, RED);
  },
  blank(p) {
    ball(p, 23, 26, 5, BONE);
    p.ellipse(28, 30, 19, 22, CREAM);
  },
  slot(p) {
    ball(p, 27, 20, 4, '#f2c14e', 36);
    p.blob([12, 35, 20, 30, 44, 29, 53, 34, 45, 41, 21, 42], INK).rect(19, 32, 7, 2, CREAM).pen([8, 9, 30, 6, 54, 11], 3, INK);
  },
  hollow(p) {
    p.blob([6, 30, 14, 9, 34, 5, 54, 12, 59, 34, 50, 55, 31, 60, 12, 52], INK).ellipse(33, 34, 4.5, 4.5, CREAM).pen([22, 56, 21, 63], 4, INK).pen([42, 56, 43, 63], 3, INK);
  },
  cross(p) { p.pen([10, 11, 30, 30, 53, 54], 6, INK).pen([53, 9, 33, 31, 11, 55], 6, INK); },
};

/** A zigzag of teeth between two heights. */
const teeth = (x0: number, x1: number, n: number, base: number, tip: number): number[] =>
  Array.from({ length: n * 2 + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / (n * 2), i % 2 ? tip + Math.sin(i * 5) * 2 : base]).flat();

const MOUTHS: Record<MouthKind, (p: Pix) => void> = {
  w(p) { p.pen([14, 22, 20, 42, 40, 50, 58, 42, 64, 28], 5, INK).pen([64, 28, 70, 42, 88, 50, 108, 42, 114, 22], 5, INK); },
  smile(p) { p.pen([18, 24, 36, 44, 64, 51, 92, 44, 110, 24], 5, INK).pen([12, 27, 24, 20], 3, INK).pen([116, 27, 104, 20], 3, INK); },
  open(p) {
    const shape = [22, 14, 42, 19, 64, 15, 86, 19, 106, 14, 100, 42, 82, 63, 64, 67, 46, 63, 28, 42];
    p.blob(shape, RED).inside().ellipse(64, 66, 26, 20, SALMON).rect(20, 10, 90, 14, CREAM).all().pen(shape, 4, INK, 0.7, true);
  },
  grit(p) {
    const shape = [18, 22, 42, 16, 64, 19, 88, 16, 110, 22, 110, 48, 88, 55, 64, 52, 40, 55, 18, 48];
    p.blob(shape, CREAM).inside().pen([12, 36, 40, 34, 64, 37, 90, 34, 116, 36], 2.4, INK);
    for (let i = 0; i < 6; i++) p.pen([32 + i * 13, 12, 31 + i * 13, 60], 2.4, INK);
    p.all().pen(shape, 4, INK, 0.7, true);
  },
  fangs(p) {
    for (const t of [[26, 28, 34, 62, 46, 32], [82, 32, 94, 62, 102, 28]]) p.poly(t, CREAM).pen(t, 2.6, INK, 0.3, false, true);
    p.pen([8, 16, 24, 28, 46, 33, 64, 24, 82, 33, 104, 28, 120, 16], 3.6, INK);
  },
  jaws(p) {
    const shape = [4, 12, 30, 5, 64, 9, 98, 5, 124, 12, 118, 46, 94, 66, 64, 70, 34, 66, 10, 46];
    p.blob(shape, '#4a0f22').inside();
    // A second row, further in, that has no business there.
    p.poly([...teeth(8, 120, 14, 28, 43), 120, 0, 8, 0], BONE);
    const top = teeth(2, 126, 10, 8, 33), low = teeth(8, 120, 9, 70, 45);
    p.poly([...top, 126, 0, 2, 0], CREAM).pen(top, 1.8, INK, 0, false, true).poly([...low, 120, 74, 8, 74], CREAM).pen(low, 1.8, INK, 0, false, true);
    p.all().pen(shape, 4, INK, 0.7, true);
  },
  line(p) { p.pen([22, 40, 50, 38, 78, 41, 106, 38], 5, INK); },
  squiggle(p) { p.pen([14, 38, 24, 28, 36, 46, 50, 28, 64, 46, 78, 28, 92, 46, 104, 30, 114, 38], 5, INK, 0.4); },
  /** Too well drawn. */
  human(p) {
    const lips = [8, 36, 32, 20, 54, 14, 64, 19, 74, 14, 96, 20, 120, 36, 94, 57, 64, 64, 34, 57], gap = [16, 36, 40, 28, 64, 29, 88, 28, 112, 36, 88, 48, 64, 51, 40, 48];
    p.blob(lips, '#b8605e').inside().ellipse(64, 78, 60, 26, '#d98a80').rect(0, 0, 128, 21, '#8f4148').ellipse(58, 57, 17, 2.4, '#f2b6a4').ellipse(44, 23, 9, 1.6, '#c97a74').all();
    p.blob(gap, '#3a1018').inside();
    for (let i = -4; i <= 4; i++) {
      const w = 11 - Math.abs(i) * 0.7, x = 64 + i * 10.2;
      p.rect(x - w / 2, 24, w - 1, 17 - Math.abs(i), '#f3e3c2').rect(x + w / 2 - 3, 24, 2, 16 - Math.abs(i), '#cbb088').rect(x - w / 2 + 3, 46, w - 1, 9, '#d9c19a');
    }
    p.all();
  },
};

/** Half size, keeping the ink: plain nearest sampling breaks the lines up when a face is small on screen. */
function half(p: Pix): Pix {
  const out = new Pix(Math.max(1, p.w >> 1), Math.max(1, p.h >> 1));
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const four = [p.at(x * 2, y * 2), p.at(x * 2 + 1, y * 2), p.at(x * 2, y * 2 + 1), p.at(x * 2 + 1, y * 2 + 1)], solid = four.filter((c) => c !== null);
      if (solid.length < 2) continue;
      out.rect(x, y, 1, 1, solid.filter((c) => c === INK).length > 1 ? INK : solid.find((c) => c !== INK) ?? INK);
    }
  return out;
}
const cache = new Map<string, THREE.Texture>();
function once(key: string, w: number, h: number, draw: (p: Pix) => void): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    let p = new Pix(w, h);
    draw(p);
    cache.set(key, (t = pixelTexture(p.canvas())));
    const levels = [t.image as HTMLCanvasElement];
    while (p.w > 1 || p.h > 1) levels.push((p = half(p)).canvas());
    t.mipmaps = levels;
    t.minFilter = NearestMipmapNearestFilter;
  }
  return t;
}
/** Cached and shared: never dispose. Drawn as the viewer's left eye; mirror the plane for the other. */
export const eyeTexture = (kind: EyeKind): THREE.Texture => once(`eye-${kind}`, 64, 64, EYES[kind]);
/** Cached and shared: never dispose. */
export const mouthTexture = (kind: MouthKind): THREE.Texture => once(`mouth-${kind}`, 128, 74, MOUTHS[kind]);
