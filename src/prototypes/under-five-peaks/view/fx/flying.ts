/**
 * Shots and zones. One rule reads at a glance: the hero's are pale, gold or green with no edge; a foe's sit on a dark
 * wine-red backing with a vermilion rim. A zone that isn't dangerous yet is an outline that fills in.
 */
import type { Foe, Shot, State, Zone } from '../../types';
import type { World } from '../../sim/grid';
import type { RGB } from '../kit';
import { hash } from './draw';
import type { Ink } from './marks';
import { C, tileTones } from './palette';
import type { Bits } from './particles';

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export class Flying {
  private readonly shed = new Map<number, number>();
  clear(): void { this.shed.clear(); }
  /** Smoke, embers and grit left behind. rate is bits a second. */
  private drip(id: number, dt: number, rate: number, make: () => void): void { let n = (this.shed.get(id) ?? 0) + dt * rate; while (n >= 1) { n -= 1; make(); } this.shed.set(id, n); }
  update(dt: number, s: State, bits: Bits, calm: boolean): void {
    if (this.shed.size > 60) this.shed.clear(); const f = calm ? 0.4 : 1, R = Math.random;
    for (const q of s.shots) {
      if (q.kind === 'coal' || q.kind === 'emberling' || q.kind === 'spark' || q.kind === 'drip') this.drip(q.id, dt, 26 * f, () => { bits.add('dust', q.x, q.y, (R() - 0.5) * 1.5 - q.vx * 0.08, 1 + R(), 0.17, 0.35, q.kind === 'spark' ? C.lamp : R() < 0.5 ? C.ember : C.ash, 0.8).rank = 0; });
      else if (q.kind === 'windcutter') this.drip(q.id, dt, 24 * f, () => { bits.add('spark', q.x, q.y + (R() - 0.5) * q.r * 2, -q.vx * 0.2, 0, 0.1, 0.2, C.wind, 1).rank = 0; });
      else if (q.kind === 'petal') this.drip(q.id, dt, 10 * f, () => { bits.add('flake', q.x, q.y, (R() - 0.5) * 2, 0, 0.12, 0.8, C.petal, 0.6).rank = 0; });
      else if (q.kind === 'sandblade') this.drip(q.id, dt, 34 * f, () => { bits.add('chunk', q.x, q.y + (R() - 0.5) * 1.4, -q.vx * 0.15, 2 * R(), 0.13, 0.6, C.sand, 0.2).rank = 0; });
    }
    for (const z of s.zones) {
      const hot = z.age >= z.warning; const x = z.x + (R() * 2 - 1) * z.r;
      if (z.kind === 'fire' || z.kind === 'firering') this.drip(-z.id, dt, (hot ? 12 : 7) * f, () => { bits.add('spark', x, z.y + 0.2, (R() - 0.5) * 2, 3 + R() * 4, 0.12, 0.45, R() < 0.5 ? C.lamp : C.ember, 1).rank = 0; });
      else if (z.kind === 'pillar') this.drip(-z.id, dt, (hot ? 34 : 12) * f, () => { bits.add('spark', x, z.y + 0.2, 0, hot ? 14 + R() * 8 : 4, 0.17, 0.4, R() < 0.5 ? C.lamp : C.ember, 1).rank = 0; });
      else if (z.kind === 'shock' && hot) { const q = front(z), t = tileTones(s.world.tile(Math.floor(z.x + q), Math.floor(z.y - 0.5))); this.drip(-z.id, dt, 60 * f, () => { const side = R() < 0.5 ? 1 : -1, b = bits.add('chunk', z.x + side * q, z.y + 0.2, side * 3, 5 + R() * 6, 0.12 + R() * 0.14, 0.8, t[R() < 0.5 ? 0 : 1]); b.rank = 0; }); }
      else if (z.kind === 'twister') this.drip(-z.id, dt, 26 * f, () => { bits.add('dust', x, z.y + R() * 0.6, (R() - 0.5) * 6, 5 + R() * 5, 0.2, 0.5, C.sand).rank = 0; });
      else if (z.kind === 'sandcloud') this.drip(-z.id, dt, 14 * f, () => { bits.add('dust', x, z.y + (R() - 0.3) * z.r, (R() - 0.5) * 3, R(), 0.3, 0.7, R() < 0.5 ? C.sand : C.sandDark).rank = 0; });
    }
  }

  shots(ink: Ink, list: readonly Shot[]): void {
    for (const q of list) {
      const { x, y, angle } = q, r = Math.max(q.r, 0.22), foe = q.side === 'foe', s = ink.back, c = ink.cubes, art = ink.art, tick = Math.floor(ink.time * 12); s.z = 0.42;
      const back = (R: number, sides = 8, squash = 1) => { if (!foe) return; s.z = 0.4; s.ink(C.vermilion, 1); s.disc(x, y, R + 0.13, sides, 0.39, squash); s.ink(C.wine, 1); s.disc(x, y, R, sides, 0.39, squash); s.z = 0.46; };
      switch (q.kind) {
        case 'windcutter': { const R = Math.max(1, r * 1.7), dx = Math.cos(angle), dy = Math.sin(angle), o = ink.over; o.z = 0.6; for (let i = 0; i < 3; i++) { o.ink(i === 0 ? C.white : i === 1 ? C.wind : C.leaf, 1, i === 2 ? 0.6 : 1); const cx = x - dx * (R * 0.7 + i * 0.35), cy = y - dy * (R * 0.7 + i * 0.35); o.arc(cx, cy, R, 0.34, angle - 1.25, angle, 5); o.arc(cx, cy, R, 0.34, angle + 1.25, angle, 5); } break; }
        case 'petal': s.ink(C.white, 0.9); s.sprite(art.petal, x, y, 1.2, 0.7, angle + Math.sin(q.age * 14) * 0.5); s.sprite(art.petal, x - Math.cos(angle) * 0.4, y - Math.sin(angle) * 0.4, 0.8, 0.48, angle + 1.1 + Math.sin(q.age * 11) * 0.5); break;
        case 'spark': s.ink(C.gold, 1); s.star(x, y, 0.62, 0.34, 5, q.age * 9); s.ink(C.white, 1); s.star(x, y, 0.36, 0.45, 5, q.age * 9); ink.lamp(x, y, 0.6, 4, '#ffc46b', 0.7); break;
        case 'arrow': { const dx = Math.cos(angle), dy = Math.sin(angle); s.ink(C.vermilion, 1, 0.8); s.line(x - dx * 2.6, y - dy * 2.6, x - dx * 0.8, y - dy * 0.8, 0.03, 0.2); c.at(x, y, 0.4, angle).part(-0.2, 0, 0, 1.5, 0.13, 0.13, C.bone, 0.45).part(0.62, 0, 0, 0.36, 0.3, 0.2, C.ink, 0.4).part(0.86, 0, 0, 0.2, 0.15, 0.13, C.red, 1).part(-0.86, 0.13, 0, 0.4, 0.2, 0.08, C.vermilion, 0.7).part(-0.86, -0.13, 0, 0.4, 0.2, 0.08, C.vermilion, 0.7); break; }
        case 'emberling': back(0.42); s.ink(C.white, 1); s.sprite(art.flame[tick % 3]!, x, y + 0.12, 0.85, 0.95); ink.lamp(x, y, 0.5, 4, '#ff8a3c', 0.8); break;
        case 'webspit': back(0.36); s.ink(C.silk, 0.7); s.sprite(art.web, x, y, 1.05, 0.98, q.age * 7); break;
        case 'dust': s.z = 0.4; s.ink(C.vermilion, 0.8, 0.28); s.disc(x, y, r + 0.45, 9, q.age); for (let i = 0; i < 7; i++) { const a = i * 0.9 + q.age * (1 + (i % 3) * 0.4), d = r * (0.3 + hash(q.id + i) * 0.9), w = 0.15 + hash(q.id + i * 3) * 0.16; c.put(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.5, w, w, w, a, a, 0, i % 3 ? C.sand : C.cream, 0.5); } break;
        case 'coal': back(0.44); c.put(x, y, 0.5, 0.56, 0.5, 0.52, q.age * 9, 0.4, q.age * 7, C.coal, 0.5); c.put(x, y, 0.5, 0.36, 0.6, 0.36, q.age * 9, 0.4, q.age * 7, C.ember, 1); ink.lamp(x, y, 0.5, 4.5, '#ff8a3c', 0.9); break;
        case 'bellwave': { const o = ink.over, R = Math.max(0.5, q.r); o.z = 0.5; for (let i = 0; i < 3; i++) { const p = R - i * 0.42; if (p <= 0.2) break; o.ink(i === 0 ? C.vermilion : i === 1 ? C.gold : C.cream, 1, 1 - i * 0.18); o.ring(x, y, p + 0.07, 0.24, 20, 0.72, q.age * (i & 1 ? -2 : 2)); } break; }
        case 'gavel': back(r + 0.1, 8); c.at(x, y, 0.5, -q.age * 10 * (Math.sign(q.vx) || 1), 0, Math.max(0.9, r * 1.5)).part(0, -0.35, 0, 0.17, 1.0, 0.17, C.bronze, 0.4).part(0, 0.25, 0, 0.95, 0.5, 0.5, C.vermilion, 0.45).part(0.42, 0.25, 0, 0.14, 0.6, 0.58, C.gilt, 0.7).part(-0.42, 0.25, 0, 0.14, 0.6, 0.58, C.gilt, 0.7); break;
        case 'sandblade': { const R = Math.max(1.1, r * 1.8), dx = Math.cos(angle), dy = Math.sin(angle), o = ink.over; o.z = 0.55; for (let i = 0; i < 3; i++) { o.ink([C.vermilion, C.sandDark, C.cream][i]!, 1); const cx = x - dx * R * (0.72 + i * 0.05), cy = y - dy * R * (0.72 + i * 0.05), w = [0.62, 0.48, 0.18][i]!; o.arc(cx, cy, R + 0.1 - i * 0.1, w, angle - 1.3, angle, 6); o.arc(cx, cy, R + 0.1 - i * 0.1, w, angle + 1.3, angle, 6); } break; }
        case 'needle': { const dx = Math.cos(angle), dy = Math.sin(angle); s.z = 0.4; s.ink(C.vermilion, 1); s.line(x - dx * 1.5, y - dy * 1.5, x + dx * 0.95, y + dy * 0.95, 0.08, 0.42); s.z = 0.46; s.ink(C.white, 1); s.sprite(art.needle, x, y, 1.7, 0.4, angle); break; }
        case 'drip': back(0.34); c.at(x, y, 0.5, angle).part(0, 0, 0, 0.52, 0.46, 0.46, C.ember, 1).part(-0.38, 0, 0, 0.34, 0.26, 0.26, C.flame, 1).part(0.08, 0.08, 0.12, 0.22, 0.22, 0.3, C.cream, 1); ink.lamp(x, y, 0.5, 3.5, '#ff8a3c', 0.6); break;
        case 'shard': back(0.36, 5); c.at(x, y, 0.5, angle + q.age * 6, q.age * 5).part(0, 0, 0, 0.86, 0.34, 0.16, C.verdigris, 0.6).part(0.3, 0.1, 0, 0.3, 0.34, 0.18, C.jade, 0.8); break;
        case 'peachpit': back(0.42); s.ink(C.white, 0.7); s.sprite(art.pit, x, y, 0.82, 0.82, -q.age * 9 * (Math.sign(q.vx) || 1)); break;
      }
    }
  }

  zones(ink: Ink, list: readonly Zone[]): void { for (const z of list) if (z.age < z.warning) this.warn(ink, z, clamp(z.age / z.warning)); else this.zone(ink, z, clamp((z.life - z.age) / 0.35)); }

  private warn(ink: Ink, z: Zone, k: number): void {
    const s = ink.over, foe = z.side === 'foe', a: RGB = foe ? C.red : C.gold, b: RGB = foe ? C.ember : C.cream, beat = 0.6 + 0.4 * Math.sin(ink.time * 12); s.z = 0.4;
    switch (z.kind) {
      case 'thread': { const n = 14; for (let i = 0; i < n; i++) { const p = (i + 0.2) / n, q = (i + 0.2 + 0.35 + 0.45 * k) / n; s.ink(i / n < k ? b : a, 1, 0.55 + 0.45 * k); const X = z.x2 - z.x, Y = z.y2 - z.y; s.line(z.x + X * p, z.y + Y * p, z.x + X * Math.min(1, q), z.y + Y * Math.min(1, q), 0.09 + 0.09 * k); } for (const [px, py] of [[z.x, z.y], [z.x2, z.y2]] as const) { s.ink(a, 1); s.rect(px, py, 0.4, 0.4, 0.785); } break; }
      case 'pillar': {
        const top = Math.max(z.y2, z.y + 3); s.ink(a, 1, 0.16 + 0.3 * k); s.rect(z.x, (z.y + top) / 2, z.r * 2 * k, top - z.y); s.ink(a, 1);
        for (let y = z.y; y < top; y += 1) for (const q of [-1, 1]) s.rect(z.x + q * z.r, y + 0.35, 0.13, 0.55);
        for (let i = 0; i < 2; i++) { const y = z.y + 0.5 + i * 0.75 + ((ink.time * 2) % 0.75); s.ink(b, 1); chevron(s, z.x, y, Math.min(0.6, z.r * 0.7), 0.17, 1); } s.ink(b, 1); s.rect(z.x, z.y + 0.08, z.r * 2, 0.17); break;
      }
      case 'shock': { s.ink(a, 1); s.rect(z.x, z.y + 0.08, z.r * 2, 0.14); for (let i = 1; i <= 4; i++) for (const q of [-1, 1]) { const at = z.r * (i / 4.5), on = k * 4.5 > i - 0.6; s.ink(on ? b : a, 1, on ? 1 : 0.4); s.line(z.x + q * (at - 0.3), z.y + 0.85, z.x + q * at, z.y + 0.5, 0.17); s.line(z.x + q * (at - 0.3), z.y + 0.15, z.x + q * at, z.y + 0.5, 0.17); } break; }
      case 'twister': { s.ink(a, 1, 0.7); for (let i = 0; i < 4; i++) s.ring(z.x, z.y + 0.25 + i * 1.2, z.r * (0.5 + i * 0.17) * (0.4 + 0.6 * k), 0.13, 12, 0.5, ink.time * 6 + i, 0.3); s.ink(b, 1); s.rect(z.x, z.y + 0.08, z.r * 2 * k, 0.16); break; }
      default: {
        s.ink(a, 1, 0.12 + 0.28 * k * beat); s.disc(z.x, z.y, z.r * k, 14); s.ink(a, 1); s.ring(z.x, z.y, z.r, 0.15, 14, 0.62, ink.calm ? 0 : ink.time * 0.6); s.ink(b, 1); s.ring(z.x, z.y, z.r * (1.35 - 0.35 * k), 0.1, 14, 0.3, 0.2);
      }
    }
  }

  private zone(ink: Ink, z: Zone, f: number): void {
    const s = ink.back, o = ink.over, foe = z.side === 'foe', tick = Math.floor(ink.time * 12), age = z.age - z.warning, art = ink.art, { x, y, r } = z, open = clamp(age / 0.12, 0.45); s.z = 0.5; o.z = 0.5;
    switch (z.kind) {
      case 'fire': {
        const n = Math.max(2, Math.round((r * 2) / 0.65)); s.z = 0.44; s.ink(foe ? C.wine : C.bronze, 1, 0.8 * f); s.rect(x, y + 0.14, r * 2.1, 0.32); s.z = 0.5;
        for (let i = 0; i < n; i++) { const p = -1 + ((i + 0.5) / n) * 2, h = (1.25 + 0.5 * hash(z.id + i) - Math.abs(p) * 0.5) * open * (0.4 + 0.6 * f); s.ink(foe ? [1, 0.82, 0.72] : C.white, 1); s.sprite(art.flame[(tick + i * 2) % 3]!, x + p * r, y + h / 2, 0.98, h, 0, ((tick >> 1) + i) % 2 === 0); }
        ink.lamp(x, y + 0.8, 0.8, 4 + r * 1.6, foe ? '#ff7a3c' : '#ffc46b', 0.9 * f); break;
      }
      case 'firering': {
        s.z = -0.4; ringOfFire(ink, z, tick, f, true); s.z = 0.75; ringOfFire(ink, z, tick, f, false); o.ink(foe ? C.red : C.gold, 1, 0.6 * f); o.ring(x, y, r, 0.1, 22, 0.35, ink.time * 0.5); ink.lamp(x, y + 1, 0.8, r + 4, foe ? '#ff7a3c' : '#ffc46b', f); break;
      }
      case 'shock': {
        const q = front(z), h = 0.95 * (1 - (q / z.r) * 0.35) * f; for (const d of [-1, 1]) {
          const at = x + d * q; o.ink(foe ? C.vermilion : C.gold, 1); o.tri(at - d * 1.6, y, at + d * 0.2, y, at + d * 0.45, y + h * 1.25); o.ink(foe ? C.lamp : C.white, 1); o.tri(at - d * 0.95, y, at + d * 0.08, y, at + d * 0.3, y + h * 0.95); o.ink(foe ? C.wine : C.bronze, 1); o.tri(at - d * 0.5, y, at, y, at + d * 0.1, y + h * 0.5);
          for (let i = 1; i < 4; i++) { o.ink(foe ? C.vermilion : C.gilt, 1, 0.75 - i * 0.18); o.tri(at - d * (0.6 + i * 0.8), y, at - d * (0.1 + i * 0.8), y, at - d * (i * 0.8), y + h * (0.75 - i * 0.18)); }
        } break;
      }
      case 'twister': for (let i = 0; i < 9; i++) { const h = i / 8, w = r * (0.38 + 0.75 * h) * open, sway = Math.sin(ink.time * 5 + i * 0.7) * 0.28 * h, Y = y + 0.2 + h * 4.7; s.z = 0.5 - i * 0.02; s.ink(i & 1 ? C.sand : C.sandDark, 0.35, (i % 3 ? 0.85 : 0.6) * f); s.ring(x + sway, Y, w, 0.42, 12, 0.72, -ink.time * (13 - i) + i, 0.34); if (foe && i % 3 === 1) { s.z += 0.03; s.ink(C.vermilion, 1, f); s.ring(x + sway, Y, w + 0.09, 0.12, 12, 0.4, -ink.time * (13 - i) + i, 0.34); } } break;
      case 'web': {
        s.z = 0.62; s.ink(foe ? C.silk : C.jade, 0.55, 0.9 * f); const R = r * open; for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, q = R * (0.8 + hash(z.id + i) * 0.3); s.line(x, y, x + Math.cos(a) * q, y + Math.sin(a) * q, 0.1, 0.07); } for (const m of [0.35, 0.65, 0.92]) s.ring(x, y, R * m, 0.09, 8, 1, 0.2);
        if (foe) { s.ink(C.red, 1, 0.8 * f); s.ring(x, y, R, 0.1, 16, 0.35, 0.2); } break;
      }
      case 'bloom': {
        s.z = 0.55; const R = r * (0.6 + 0.4 * open) * (0.94 + 0.06 * Math.sin(ink.time * 4)); s.ink(foe ? C.wine : C.rose, 1, 0.45 * f); s.disc(x, y, R * 0.8, 12); for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) { const a = i * 0.785 + ring * 0.39 + age * 0.3, d = R * (ring ? 0.42 : 0.74), w = R * (ring ? 0.7 : 0.85); s.ink(ring ? C.white : foe ? C.red : C.cream, 1, f); s.sprite(art.petal, x + Math.cos(a) * d, y + Math.sin(a) * d, w, w * 0.6, a); }
        s.ink(C.gold, 1, f); s.disc(x, y, R * 0.2, 7); ink.lamp(x, y, 0.8, r + 2.5, '#f7a0a0', 0.8 * f); break;
      }
      case 'thread': {
        const X = z.x2 - z.x, Y = z.y2 - z.y, hum = Math.sin(ink.time * 60) * 0.03, w = age < 0.08 ? 0.55 : 0.26; o.ink(foe ? C.red : C.gilt, 1, f); o.line(z.x, z.y + hum, z.x2, z.y2 - hum, w + 0.16); o.ink(C.white, 1, f); o.line(z.x, z.y + hum, z.x2, z.y2 - hum, w * 0.55);
        for (let i = 0; i < 2; i++) { const p = (ink.time * 0.7 + i * 0.5 + hash(z.id)) % 1; o.ink(C.lamp, 1, f); o.star(z.x + X * p, z.y + Y * p, 0.45, 0.25, 4, 0); } break;
      }
      case 'pillar': {
        const top = Math.max(z.y2, z.y + 3), h = (top - y) * clamp(age / 0.07, 0.6), w = r * (0.85 + 0.15 * hash(tick)) * (0.35 + 0.65 * f), mid = y + h / 2; const [p, q, m] = foe ? [C.vermilion, C.ember, C.cream] : [C.bronze, C.gold, C.white];
        o.ink(p, 1); o.rect(x, mid, w * 2, h); o.ink(q, 1); o.rect(x + (hash(tick + 1) - 0.5) * 0.12, mid, w * 1.45, h); o.ink(m, 1); o.rect(x, mid, w * 0.7, h);
        for (let i = 0; i < 4; i++) { const Y = y + ((ink.time * 9 + i * h * 0.25) % h); o.ink(i & 1 ? m : p, 1); o.rect(x + (hash(i + z.id) - 0.5) * w * 1.7, Y, 0.17, 0.9); } for (let i = -1; i <= 1; i++) { o.ink(C.white, 1); o.sprite(art.flame[(tick + i + 3) % 3]!, x + i * w * 0.75, y + h + 0.3 - Math.abs(i) * 0.3, w * 1.1, 1.4); }
        ink.lamp(x, y + 1.5, 1, 7, foe ? '#ff8a3c' : '#ffc46b', f); break;
      }
      case 'sandcloud': { for (let i = 0; i < 9; i++) { const a = i * 0.7 + ink.time * (0.3 + (i % 3) * 0.12), d = r * (0.15 + 0.65 * hash(z.id + i)), w = r * (0.32 + 0.2 * hash(i * 3)); s.z = 0.5 + (i % 3) * 0.05; s.ink(i & 1 ? C.sand : C.sandDark, 0.15, 0.5 * f); s.disc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, w, 7, a); } s.ink(foe ? C.vermilion : C.gilt, 1, 0.7 * f); s.ring(x, y, r, 0.12, 18, 0.35, ink.time * 0.4); break; }
    }
  }

  /** The archer's line, the bound foes' rings: read off the creatures themselves. */
  foes(ink: Ink, world: World, foes: readonly Foe[]): void {
    const o = ink.over;
    for (const f of foes) {
      if (f.action?.move === 'arrow' && f.action.phase === 'windup') {
        const { angle, k } = f.action, c = Math.cos(angle), n = Math.sin(angle), x = f.x + f.facing * 0.4, y = f.y + f.h * 0.62, locked = k >= 0.65; let far = Math.max(2, f.action.reach); for (let d = 1; d < far; d += 0.5) if (world.solid(Math.floor(x + c * d), Math.floor(y + n * d))) { far = d; break; }
        o.z = 0.5; for (let d = 0.7; d < far; d += 0.9) { o.ink(locked ? C.lamp : C.red, 1, locked ? 1 : 0.45 + 0.5 * k); o.line(x + c * d, y + n * d, x + c * Math.min(far, d + (locked ? 0.75 : 0.5)), y + n * Math.min(far, d + (locked ? 0.75 : 0.5)), locked ? 0.17 : 0.1); }
        if (locked) { o.ink(C.red, 1); o.ring(x + c * far, y + n * far, 0.4, 0.13, 8); }
      }
      if (f.bound > 0) { const w = Math.max(0.9, f.w * 0.75), fade = clamp(f.bound / 0.4), t = ink.time * 1.4, s = ink.back; for (let i = 0; i < 2; i++) { const Y = f.y + f.h * (0.18 + i * 0.45); s.z = 0.95; s.ink(C.bronze, 1, fade); s.ring(f.x, Y, w + 0.06, 0.24, 14, 1, 0, 0.3); s.z = 0.97; s.ink(C.gold, 1, fade); s.ring(f.x, Y, w, 0.12, 14, 0.8, i ? t : -t, 0.3); } }
    }
  }
}
/** Shock front distance from the middle. */
const front = (z: Zone): number => z.r * clamp((z.age - z.warning) / Math.max(0.01, z.life - z.warning));
function chevron(s: Ink['over'], x: number, y: number, w: number, t: number, up: 1 | -1): void { s.line(x - w, y - w * 0.6 * up, x, y, t); s.line(x + w, y - w * 0.6 * up, x, y, t); }
function ringOfFire(ink: Ink, z: Zone, tick: number, f: number, behind: boolean): void {
  const s = ink.back, n = Math.max(10, Math.round(z.r * 5)), foe = z.side === 'foe';
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; if (Math.sin(a) > 0 !== behind) continue; const h = (behind ? 0.9 : 1.2) * (0.45 + 0.55 * f) * (0.85 + 0.3 * hash(i + z.id)); s.ink(foe ? [1, 0.8, 0.7] : C.white, behind ? 0.75 : 1); s.sprite(ink.art.flame[(tick + i * 2) % 3]!, z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * 0.35 + h / 2, 0.85, h, 0, (tick + i) % 4 < 2); }
}
