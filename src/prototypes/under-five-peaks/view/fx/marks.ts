/** Shapes that live a fraction of a second: hit stars, rings, glints, beams, and damage numbers. All start at full size. */
import type { RGB } from '../kit';
import type { Cubes, Sheet } from './draw';
import { hash } from './draw';
import { C } from './palette';
import type { Sprites } from './sprites';

export interface Ink { back: Sheet; over: Sheet; cubes: Cubes; art: Sprites; /** x, y, z, radius, #hex, strength */ lamp(x: number, y: number, z: number, radius: number, hex: string, strength: number): void; time: number; /** One screen pixel, in tiles, at the play plane. */ px: number; calm: boolean }

export type MarkKind =
  | 'hit'      // directional star, then streaks
  | 'ring'     // spreads and thins
  | 'burst'    // dark disc, light disc, gone
  | 'glint'    // four-point star, turns a little
  | 'bolt'     // lightning from (x, y) along angle for r
  | 'cracks'   // jagged lines out of a point
  | 'seal'     // the binding ring
  | 'beam'     // a column of light, thinning
  | 'gather'   // lines drawn inwards
  | 'pips'     // focus points over a head
  | 'streak'   // a dodge: flat lines left behind
  | 'wall';    // tall dust wall (boss entrances)
class Mark { live = false; kind: MarkKind = 'hit'; x = 0; y = 0; angle = 0; r = 1; age = 0; life = 0.2; a: RGB = C.white; b: RGB = C.gold; seed = 0; n = 0; follow = false; wait = 0 }
class Tag { live = false; text = ''; x = 0; y = 0; age = 0; life = 0.8; scale = 1; c: RGB = C.white; dx = 0; pop = 0.07 }

const out = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k);

export class Marks {
  private readonly pool = Array.from({ length: 72 }, () => new Mark()); private readonly tags = Array.from({ length: 28 }, () => new Tag()); private next = 0; private nextTag = 0; private stagger = 0;
  add(kind: MarkKind, x: number, y: number, r: number, life: number, a: RGB = C.white, b: RGB = C.gold, angle = 0): Mark {
    let m = this.pool[this.next]!; for (let i = 0; i < this.pool.length && m.live; i++) { this.next = (this.next + 1) % this.pool.length; m = this.pool[this.next]!; } this.next = (this.next + 1) % this.pool.length;
    m.live = true; m.kind = kind; m.x = x; m.y = y; m.r = r; m.life = life; m.a = a; m.b = b; m.angle = angle; m.age = 0; m.seed = Math.random() * 100; m.n = 0; m.follow = false; m.wait = 0; return m;
  }
  number(value: number, x: number, y: number, c: RGB, scale: 1 | 2, plus = false, life = 0.75): void {
    const t = this.tags[this.nextTag]!; this.nextTag = (this.nextTag + 1) % this.tags.length; this.stagger = (this.stagger + 1) % 5;
    t.live = true; t.text = (plus ? '+' : '') + String(Math.max(0, Math.round(value))); t.x = x + (this.stagger - 2) * 0.22; t.y = y; t.age = 0; t.life = life; t.scale = scale; t.c = c; t.dx = (this.stagger - 2) * 0.25; t.pop = scale > 1 ? 0.1 : 0.06;
  }
  clear(): void { for (const m of this.pool) m.live = false; for (const t of this.tags) t.live = false; }

  update(dt: number, realDt: number, heroX: number, heroY: number, dx: number, dy: number): void {
    void heroX; void heroY;
    for (const m of this.pool) { if (!m.live) continue; if (m.wait > 0) { m.wait -= dt; continue; } m.age += dt; if (m.follow) { m.x += dx; m.y += dy; } if (m.age >= m.life) m.live = false; }
    for (const t of this.tags) if (t.live) { t.age += realDt; if (t.age >= t.life) t.live = false; }
  }

  draw(ink: Ink): void {
    const s = ink.over;
    for (const m of this.pool) {
      if (!m.live || m.wait > 0) continue; const k = m.age / m.life, { x, y, r, angle, seed } = m; s.z = 0.6;
      switch (m.kind) {
        case 'hit': {
          const c = Math.cos(angle), n = Math.sin(angle);
          if (k < 0.45) { const q = k < 0.22 ? 1 : 0.72; s.ink(m.b, 1); s.star(x, y, r * q, 0.34, 6, angle, 2); s.ink(m.a, 1); s.star(x + c * r * 0.1, y + n * r * 0.1, r * q * 0.66, 0.42, 6, angle, 1.8); }
          for (let i = 0; i < 7; i++) {   // the streaks carry on along the blow after the star has gone
            const spread = (hash(seed + i) - 0.5) * (i < 5 ? 1.5 : 5.5), a = angle + spread, far = r * (0.7 + out(k) * (1.1 + hash(seed + i * 3)) * (i < 5 ? 1.25 : 0.8)), len = r * 0.75 * (1 - k), w = 0.17 * r ** 0.5 * (1 - k * 0.8);
            s.ink(i & 1 ? m.a : m.b, 1); s.line(x + Math.cos(a) * (far - len), y + Math.sin(a) * (far - len), x + Math.cos(a) * far, y + Math.sin(a) * far, w * 0.3, w);
          }
          break;
        }
        case 'ring': { const q = r * (0.35 + 0.65 * out(k)), w = Math.max(0.07, Math.min(q * 0.3, r * 0.26 * (1 - k)));   /* never so thick it fills: what is inside stays visible */ s.ink(m.b, 1, 1 - k * k * 0.7); s.ring(x, y, q, w, 18, k > 0.55 ? 0.6 : 1, seed); if (k < 0.5) { s.ink(m.a, 1); s.ring(x, y, q, w * 0.45, 18, 1, seed); } break; }
        case 'burst': {   // two plain circles beat any smoke texture, set behind the bodies so nobody is lost inside one
          const s = ink.back; s.z = -0.7;
          if (k < 0.3) { s.ink(m.a, 1); s.disc(x, y, r, 9, seed); } else if (k < 0.58) { s.ink(m.b, 1); s.disc(x, y, r * 1.05, 9, seed + 1); s.ink(m.a, 1); s.disc(x, y, r * 0.62, 9, seed); }
          else { s.ink(m.b, 1, 1 - (k - 0.58) * 1.6); s.ring(x, y, r * (1.05 + (k - 0.58) * 0.7), r * 0.34 * (1 - k) * 2, 11, 0.7, seed); } break;
        }
        case 'glint': { const q = r * (k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75); s.ink(m.b, 1); s.star(x, y, q, 0.2, 4, angle + k * 0.7); s.ink(m.a, 1); s.star(x, y, q * 0.6, 0.28, 4, angle + k * 0.7); break; }
        case 'bolt': { const step = Math.floor(m.age * 24), x2 = x + Math.cos(angle) * r, y2 = y + Math.sin(angle) * r; s.ink(m.b, 1, 1 - k * 0.5); s.zig(x, y, x2, y2, 0.42 * (1 - k * 0.7), r * 0.13, seed + step, 7); s.ink(m.a, 1); s.zig(x, y, x2, y2, 0.2 * (1 - k * 0.7), r * 0.13, seed + step, 7); break; }
        case 'cracks': for (let i = 0; i < 6; i++) { const a = angle + (i / 6) * 6.28 + hash(seed + i) * 0.7, q = r * (0.6 + hash(seed + i * 5) * 0.6) * (0.7 + 0.3 * out(k)); s.ink(k < 0.35 ? m.a : m.b, 1, 1 - k * 0.6); s.zig(x, y, x + Math.cos(a) * q, y + Math.sin(a) * q, 0.2 * (1 - k * 0.5), q * 0.2, seed + i * 11, 3); } break;
        case 'seal': {
          const q = r * (k < 0.12 ? 1.25 - k * 2 : 1), f = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1, spin = m.age * 0.8; s.ink(C.bronze, 1, f); s.ring(x, y, q + 0.07, 0.34, 26); s.ink(k < 0.12 ? C.white : C.gold, 1, f); s.ring(x, y, q, 0.17, 26); s.ring(x, y, q * 0.66, 0.1, 16, 0.6, -spin);
          for (let i = 0; i < 8; i++) { const a = spin + (i / 8) * 6.283, p = ink.art.glyphs[i % 4]!; s.ink(k < 0.12 ? C.white : C.cream, 1, f); s.sprite(p, x + Math.cos(a) * q * 0.83, y + Math.sin(a) * q * 0.83, 0.42, 0.42, a - 1.57); } break;
        }
        case 'beam': { const w = r * (1 - k), s = ink.back; s.z = -0.7; s.ink(m.b, 1, 0.55 * (1 - k)); s.rect(x, y + 6, w * 2, 12); s.ink(m.a, 1, 1 - k * 0.6); s.rect(x, y + 6, w * 0.8, 12); break; }
        case 'gather': for (let i = 0; i < 9; i++) { const a = seed + i * 0.698, q = r * (1 - out(k)) * (0.8 + hash(seed + i) * 0.4), l = 0.5 * (1 - k); s.ink(i & 1 ? m.a : m.b, 1); s.line(x + Math.cos(a) * (q + l), y + Math.sin(a) * (q + l), x + Math.cos(a) * q, y + Math.sin(a) * q, 0.05, 0.14); } break;
        case 'pips': for (let i = 0; i < m.n; i++) { const px = x + (i - (m.n - 1) / 2) * 0.62, last = i === m.n - 1, big = last && k < 0.3 ? 2 : 1, f = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; s.ink(C.ink, 1, f); s.rect(px, y, 0.46 * big, 0.46 * big, 0.785); s.ink(last && k < 0.3 ? C.white : C.gold, 1, f); s.rect(px, y, 0.29 * big, 0.29 * big, 0.785); } break;
        case 'streak': { const c = Math.cos(angle), n = Math.sin(angle); for (let i = 0; i < 6; i++) { const l = r * (0.5 + hash(seed + i) * 0.6), start = l * out(k), oy = 0.25 + i * 0.36, w = 0.15 * (1 - k); s.ink(i % 3 ? m.b : m.a, 1, 1 - k * 0.4); if (start < l) s.line(x - c * (r - l + start) * 0 + c * start, y + oy + n * start, x + c * l, y + oy + n * l, w * 0.4, w); } break; }
        case 'wall': { const h = r * (1 - k * 0.35); for (let i = 0; i < 9; i++) { const o = (hash(seed + i) - 0.5) * 2.4, q = (0.5 + hash(seed + i * 3) * 0.5) * h; s.ink(i & 1 ? m.a : m.b, 0, 0.8 * (1 - k)); s.line(x + o, y, x + o * 1.7 + Math.cos(angle) * k * 3, y + q, 1.3 * (1 - k * 0.6), 0.5); } break; }
      }
    }
    // Numbers sit on whole screen pixels at whole scales, or the digits crumble.
    for (const t of this.tags) {
      if (!t.live) continue; const k = t.age / t.life, grow = t.age < t.pop ? 1 : 0, u = ink.px * (t.scale + grow) * 0.985, rise = 0.95 * out(Math.min(1, k * 1.5)), n = t.text.length, w = 7 * u; s.z = 0.6;
      const x = Math.round((t.x + t.dx * k) / ink.px) * ink.px, y = Math.round((t.y + rise) / ink.px) * ink.px; s.ink(grow ? C.white : t.c, 1, k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1);
      for (let i = 0; i < n; i++) s.sprite(ink.art.digits[t.text[i]!]!, x + (i - (n - 1) / 2) * w, y + (i & 1 ? 0 : u) * (t.scale > 1 ? 1 : 0), 8 * u, 11 * u);
    }
  }
}
