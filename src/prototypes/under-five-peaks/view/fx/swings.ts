/** Weapon trails: one flat arc per blow, full size on the first frame, its tail catching up. Each weapon leaves its own mark. */
import type { WeaponId } from '../../ids';
import type { Anim, GameEvent, State } from '../../types';
import type { RGB } from '../kit';
import { hash } from './draw';
import type { Ink } from './marks';
import { C } from './palette';
import type { Bits } from './particles';

type Style = 'plain' | 'reed' | 'jingle' | 'tongue' | 'bone' | 'sand' | 'crescent' | 'wind' | 'silk' | 'hook' | 'petal' | 'segments' | 'embers' | 'spine' | 'lightning' | 'pin' | 'foe';
const STYLE: Record<WeaponId, { style: Style; a: RGB; b: RGB }> = {
  laundrypole: { style: 'plain', a: C.white, b: C.dust }, greennode: { style: 'reed', a: C.wind, b: C.leaf }, almsrattle: { style: 'jingle', a: C.cream, b: C.gilt }, frogtongue: { style: 'tongue', a: C.petal, b: C.rose },
  jawbone: { style: 'bone', a: C.white, b: C.bone }, sandglass: { style: 'sand', a: C.cream, b: C.sand }, crescent: { style: 'crescent', a: C.white, b: C.moon }, whistlereed: { style: 'wind', a: C.white, b: C.wind },
  silkspindle: { style: 'silk', a: C.white, b: C.violet }, mantishook: { style: 'hook', a: C.wind, b: C.leaf }, lotuslantern: { style: 'petal', a: C.white, b: C.petal }, centipede: { style: 'segments', a: C.ember, b: C.vermilion },
  kilnpoker: { style: 'embers', a: C.cream, b: C.ember }, dragonspine: { style: 'spine', a: C.bone, b: C.jade }, thunderhead: { style: 'lightning', a: C.white, b: C.volt }, thepin: { style: 'pin', a: C.cream, b: C.gold },
};
const FOE = { style: 'foe' as Style, a: C.bone, b: C.vermilion };
/** From, to: angles before mirroring, 0 straight ahead, positive up. */
const SWEEP: Partial<Record<Anim, [number, number]>> = { slashA: [2.1, -0.95], slashB: [-1.1, 1.75], slashC: [-2.3, 0.95], spin: [2.4, -4.2], smash: [2.7, -0.95], slam: [2.5, -0.95], roar: [0, 0], leap: [1.6, -0.8], dive: [1.4, -0.7] };

class Swing { live = false; who: 'hero' | 'double' | number = 'hero'; anim: Anim = 'slashA'; x = 0; y = 0; angle = 0; reach = 2; charge = 0; age = 0; life = 0.2; seed = 0; look = FOE; shed = 0; weapon: WeaponId | null = null }

export class Swings {
  private readonly pool = Array.from({ length: 14 }, () => new Swing()); private next = 0;
  clear(): void { for (const s of this.pool) s.live = false; }
  add(e: Extract<GameEvent, { type: 'swing' }>, hero: State['hero']): void {
    if (!SWEEP[e.anim] && e.anim !== 'thrust' && e.anim !== 'pillar' && e.anim !== 'bite') return;
    const s = this.pool[this.next]!; this.next = (this.next + 1) % this.pool.length, s.live = true;
    s.who = e.who; s.anim = e.anim; s.x = e.x; s.y = e.y; s.angle = e.angle; s.reach = Math.max(1, e.reach); s.charge = e.charge; s.age = 0; s.seed = Math.random() * 100; s.shed = 0;
    s.weapon = typeof e.who === 'number' ? null : e.weapon ?? hero.look.weapon; s.look = s.weapon ? STYLE[s.weapon] : FOE; if (e.anim === 'slam' && Math.sin(e.angle) < -0.9) s.anim = 'pillar';   // coming down off the vault
    s.life = e.anim === 'smash' || e.anim === 'spin' || e.anim === 'slam' ? 0.3 : e.anim === 'pillar' ? 0.36 : e.anim === 'thrust' ? 0.24 : 0.19;
  }

  update(dt: number, s: State, bits: Bits, calm: boolean): void {
    for (const w of this.pool) {
      if (!w.live) continue; w.age += dt; if (w.age >= w.life) { w.live = false; continue; }
      if (w.who === 'hero') { w.x = s.hero.x; w.y = s.hero.y + 1.45; } else if (typeof w.who === 'number') { const f = s.foes.find((q) => q.id === w.who); if (f) { w.x = f.x; w.y = f.y + f.h * 0.58; } }
      // What falls off it.
      const n = calm ? 0.4 : 1; w.shed += dt * n * (w.look.style === 'embers' ? 90 : w.look.style === 'petal' || w.look.style === 'reed' ? 45 : w.look.style === 'sand' ? 100 : w.look.style === 'jingle' ? 30 : 0);
      while (w.shed >= 1) {
        w.shed -= 1; const [, , head] = this.span(w), r = w.reach * (0.6 + Math.random() * 0.4), a = w.anim === 'thrust' ? w.angle : head, x = w.x + Math.cos(a) * r, y = w.y + Math.sin(a) * r;
        if (w.look.style === 'embers') bits.add('spark', x, y, Math.cos(a) * 5 + (Math.random() - 0.5) * 6, 3 + Math.random() * 5, 0.14, 0.3, Math.random() < 0.5 ? C.lamp : C.flame, 1);
        else if (w.look.style === 'sand') { const b = bits.add('chunk', x, y, Math.cos(a) * 4, Math.sin(a) * 4 + 2, 0.09, 0.7, C.sand, 0.4); b.rank = 0; }
        else if (w.look.style === 'petal') bits.add('flake', x, y, Math.cos(a) * 3, 2 + Math.random() * 2, 0.17, 1.4, Math.random() < 0.6 ? C.petal : C.white, 0.6);
        else if (w.look.style === 'reed') bits.add('flake', x, y, Math.cos(a) * 3, 1.5, 0.15, 1.2, Math.random() < 0.6 ? C.leaf : C.wind, 0.2);
        else bits.add('spark', x, y, Math.cos(a) * 7, Math.sin(a) * 7, 0.12, 0.22, C.gold, 1);
      }
    }
  }
  /** Tail and head angles now, in the world. */
  private span(w: Swing): [number, number, number] {
    const [from, to] = SWEEP[w.anim] ?? [0, 0], right = Math.cos(w.angle) >= 0, tilt = right ? w.angle : Math.PI - w.angle, t = Math.atan2(Math.sin(tilt), Math.cos(tilt)) * 0.8;
    const quick = w.life > 0.25 ? 0.09 : 0.055, head = Math.min(1, 0.62 + (w.age / quick) * 0.38), tail = Math.pow(Math.min(1, Math.max(0, (w.age - quick * 0.6) / (w.life - quick * 0.6))), 1.4);
    const a = from + (to - from) * tail + t, b = from + (to - from) * head + t; return right ? [a, b, b] : [Math.PI - a, Math.PI - b, Math.PI - b];
  }

  draw(ink: Ink): void {
    const s = ink.over;
    for (const w of this.pool) {
      if (!w.live) continue; const k = w.age / w.life, { x, y, seed } = w, { style, a, b } = w.look, big = w.anim === 'smash' || w.anim === 'spin' || w.anim === 'slam' ? 1 : 0; s.z = 0.55;
      const fade = k > 0.55 ? 1 - (k - 0.55) / 0.6 : 1;
      if (w.anim === 'thrust' || w.anim === 'pillar') { this.lance(ink, w, k, a, b, fade); continue; }
      const R = w.reach * (1 + 0.12 * w.charge), [t, h] = this.span(w), W = (style === 'foe' ? 0.5 : 0.62) + 0.2 * big + 0.35 * w.charge;
      if (w.anim === 'bite') { s.ink(b, 1, fade); const g = 0.5 * (1 - Math.min(1, w.age / 0.05)); for (const q of [1, -1]) s.arc(x + Math.cos(w.angle) * R * 0.6, y + Math.sin(w.angle) * R * 0.6 + q * g, R * 0.5, 0.24, w.angle + q * 2.2, w.angle + q * 0.1, 6); continue; }
      switch (style) {
        case 'reed': case 'plain': case 'foe': s.ink(b, 1, 0.8 * fade); s.arc(x, y, R, W, t, h, 10); s.ink(a, 1, fade); s.arc(x, y, R, W * 0.4, t, h, 10); break;
        case 'jingle': s.ink(b, 1, 0.85 * fade); s.arc(x, y, R, W * 0.8, t, h, 10); s.ink(a, 1, fade); s.arc(x, y, R, W * 0.3, t, h, 10); for (let i = 0; i < 4; i++) { const p = h - (h - t) * i * 0.24; s.ink(i & 1 ? C.gold : C.cream, 1, fade); s.ring(x + Math.cos(p) * (R + 0.15), y + Math.sin(p) * (R + 0.15), 0.3 - i * 0.03, 0.11, 7); } break;
        case 'tongue': s.ink(b, 1, fade); s.arc(x, y, R * 1.08, W * 0.75, t, h, 12); s.ink(a, 1, fade); s.arc(x, y, R * 1.02, W * 0.34, t, h, 12); s.disc(x + Math.cos(h) * R, y + Math.sin(h) * R, 0.36 * (1 - k * 0.6), 7); break;
        case 'bone': s.ink(C.ink, 1, 0.5 * fade); s.arc(x, y, R + 0.08, W * 1.1, t, h, 9); s.ink(b, 1, fade); s.arc(x, y, R, W * 0.85, t, h, 9); for (let i = 1; i < 6; i++) { const p = t + (h - t) * (i / 6); s.ink(a, 1, fade); s.tri(x + Math.cos(p - 0.09) * (R - 0.1), y + Math.sin(p - 0.09) * (R - 0.1), x + Math.cos(p + 0.09) * (R - 0.1), y + Math.sin(p + 0.09) * (R - 0.1), x + Math.cos(p) * (R + 0.38), y + Math.sin(p) * (R + 0.38)); } break;
        case 'sand': s.ink(C.sandDark, 1, 0.45 * fade); s.arc(x, y, R + 0.12, W * 1.25, t, h, 10); s.ink(b, 1, 0.75 * fade); s.arc(x, y, R, W * 0.8, t, h, 10); s.ink(a, 1, fade); s.arc(x, y, R - 0.12, W * 0.22, t, h, 10, 0.4); break;
        case 'crescent': s.ink(C.cloudDark, 1, 0.6 * fade); s.arc(x, y, R + 0.1, W * 1.35, t, h, 12); s.ink(b, 1, fade); s.arc(x, y, R + 0.05, W * 0.9, t, h, 12); s.ink(a, 1, fade); s.arc(x, y, R + 0.05, W * 0.32, t, h, 12); break;
        case 'wind': for (let i = 0; i < 4; i++) { s.ink(i & 1 ? b : a, 1, fade); s.arc(x, y, R - i * 0.3 + 0.12, 0.17, t + (h - t) * i * 0.08, h - (h - t) * (0.05 * ((i * 3) % 4)), 10); } break;
        case 'silk': for (let i = 0; i < 5; i++) { const q = Math.sin(k * 6 + i * 1.7) * 0.14; s.ink(i & 1 ? b : a, 1, fade); s.arc(x, y, R - i * 0.2 + q, 0.12, t - 0.1 * i * (h > t ? 1 : -1), h - 0.07 * i * (h > t ? 1 : -1), 11); } s.sprite(ink.art.web, x + Math.cos(h) * R, y + Math.sin(h) * R, 0.7, 0.65, h); break;
        case 'hook': s.ink(C.leaf, 1, 0.7 * fade); s.arc(x, y, R, W * 0.9, t, h, 9); s.ink(a, 1, fade); s.arc(x, y, R, W * 0.36, t, h, 9); s.ink(b, 1, 0.9 * fade); s.arc(x, y, R * 0.68, W * 0.5, t, h, 8); break;
        case 'petal': s.ink(C.rose, 1, 0.6 * fade); s.arc(x, y, R, W * 0.9, t, h, 9); for (let i = 0; i < 6; i++) { const p = h - (h - t) * i * 0.17, f = 1 - i * 0.1; s.ink(a, 1, fade); s.sprite(ink.art.petal, x + Math.cos(p) * (R - 0.15), y + Math.sin(p) * (R - 0.15), 1.05 * f, 0.62 * f, p + (h > t ? 1.57 : -1.57)); } ink.lamp(x + Math.cos(h) * R, y + Math.sin(h) * R, 0.8, 4, '#f7a0a0', 0.6 * fade); break;
        case 'segments': s.ink(C.wine, 1, 0.8 * fade); s.arc(x, y, R + 0.06, W * 0.95, t, h, 9); s.ink(b, 1, fade); s.arc(x, y, R, W * 0.75, t, h, 9, 0.28); for (let i = 1; i < 9; i++) { const p = t + (h - t) * (i / 9); s.ink(a, 1, fade); s.line(x + Math.cos(p) * R, y + Math.sin(p) * R, x + Math.cos(p - 0.06) * (R + 0.38), y + Math.sin(p - 0.06) * (R + 0.38), 0.13, 0.04); } break;
        case 'embers': s.ink(C.vermilion, 1, 0.75 * fade); s.arc(x, y, R + 0.08, W * 1.1, t, h, 10); s.ink(b, 1, fade); s.arc(x, y, R, W * 0.72, t, h, 10, 0.12); s.ink(a, 1, fade); s.arc(x, y, R - 0.06, W * 0.28, t, h, 10); ink.lamp(x + Math.cos(h) * R, y + Math.sin(h) * R, 0.8, 5, '#ff8a3c', 0.9 * fade); break;
        case 'spine': s.ink(C.verdigris, 1, 0.7 * fade); s.arc(x, y, R, W * 0.9, t, h, 10); for (let i = 0; i < 7; i++) { const p = h - (h - t) * i * 0.135, f = 1 - i * 0.09; s.ink(i & 1 ? b : a, 1, fade); s.rect(x + Math.cos(p) * R, y + Math.sin(p) * R, 0.24 * f, 0.72 * f, p + 1.57 + 1.57); } break;
        case 'lightning': {
          s.ink(C.plum, 1, 0.6 * fade); s.arc(x, y, R, W, t, h, 9); const step = Math.floor(w.age * 24); let px = 0, py = 0;
          for (let i = 0; i <= 8; i++) { const p = t + (h - t) * (i / 8), q = R + (hash(seed + step + i * 5) - 0.5) * 0.9, X = x + Math.cos(p) * q, Y = y + Math.sin(p) * q; if (i) { s.ink(b, 1, fade); s.line(px, py, X, Y, 0.3 * (i / 8), 0.34 * (i / 8)); s.ink(a, 1, fade); s.line(px, py, X, Y, 0.13, 0.15); } px = X; py = Y; }
          ink.lamp(px, py, 0.8, 5, '#bfe6ff', fade); break;
        }
        case 'pin': {   // the staff itself, longer than it should be
          const g = R * (1 + 0.1 * Math.sin(Math.min(1, k * 3) * 1.57)); s.ink(C.bronze, 1, 0.75 * fade); s.arc(x, y, g + 0.1, W * 1.5, t, h, 12); s.ink(b, 1, fade); s.arc(x, y, g, W * 1.1, t, h, 12); s.ink(a, 1, fade); s.arc(x, y, g, W * 0.34, t, h, 12);
          s.ink(C.ink, 1, fade); s.arc(x, y, g * 0.9, 0.1, t, h, 12); ink.lamp(x + Math.cos(h) * g, y + Math.sin(h) * g, 0.8, 5, '#ffc46b', 0.8 * fade); break;
        }
      }
    }
  }
  private lance(ink: Ink, w: Swing, k: number, a: RGB, b: RGB, fade: number): void {
    const s = ink.over, up = w.anim === 'pillar', angle = up ? -Math.PI / 2 : w.angle, c = Math.cos(angle), n = Math.sin(angle), R = w.reach * (1 + 0.15 * w.charge), tail = Math.pow(k, 1.6), width = (0.55 + 0.4 * w.charge) * (1 - k * 0.75);
    if (up) { const y0 = w.y - 1.45, y1 = y0 + R + 1.2; s.ink(b, 1, 0.8 * fade); s.rect(w.x, (y0 + y1) / 2, width * 1.1, y1 - y0); s.ink(a, 1, fade); s.rect(w.x, (y0 + y1) / 2, width * 0.45, y1 - y0); s.ink(b, 1, fade); s.ring(w.x, y0 + 0.1, 0.8 + k * 1.8, 0.24 * (1 - k), 12, 1, 0, 0.3); return; }
    const from = 0.7 + (R - 0.7) * tail * 0.85, x0 = w.x + c * from, y0 = w.y + n * from, x1 = w.x + c * R, y1 = w.y + n * R;
    s.ink(b, 1, 0.85 * fade); s.line(x0, y0, x1, y1, width * 0.25, width); s.tri(x1 - n * width * 0.9, y1 + c * width * 0.9, x1 + n * width * 0.9, y1 - c * width * 0.9, x1 + c * width * 1.7, y1 + n * width * 1.7);
    s.ink(a, 1, fade); s.line(x0, y0, x1 + c * width * 0.8, y1 + n * width * 0.8, 0.05, width * 0.42);
    for (let i = 0; i < 4; i++) { const o = (i < 2 ? 1 : -1) * (0.45 + (i & 1) * 0.3), f = 0.3 + hash(w.seed + i) * 0.4 + k * 0.3, g = Math.min(1, f + 0.35); s.ink(i & 1 ? a : b, 1, fade); s.line(w.x + c * R * f - n * o, w.y + n * R * f + c * o, w.x + c * R * g - n * o, w.y + n * R * g + c * o, 0.04, 0.12); }
    if (w.look.style === 'lightning') { s.ink(a, 1, fade); s.zig(x0, y0, x1, y1, 0.3, 0.6, w.seed + Math.floor(w.age * 24), 7); }
    if (w.look.style === 'pin') { s.ink(C.ink, 1, fade); s.line(x1 - c * 0.5, y1 - n * 0.5, x1 - c * 0.25, y1 - n * 0.25, width); }
  }
}
