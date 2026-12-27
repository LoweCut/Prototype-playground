/** Drops on the ground and the cursor on what's being worked. */
import { ITEMS } from '../../data/items';
import type { ItemId } from '../../ids';
import type { Drop, State } from '../../types';
import type { RGB } from '../kit';
import type { Sheet } from './draw';
import type { Ink } from './marks';
import { C, RARITY, tileTones } from './palette';
import type { Bits } from './particles';
import type { IconAtlas } from './sprites';

const BIG = new Set(['weapon', 'armour', 'curio', 'gourd', 'pick', 'summon']);
const RARITY_HEX = ['#d8d0c0', '#8fc48a', '#7fc4e0', '#d08ae0', '#ffc04a'];

export function drawDrops(ink: Ink, sheet: Sheet, icons: IconAtlas, drops: readonly Drop[]): void {
  const s = ink.back;
  for (const d of drops) {
    const born = Math.min(1, d.age / 0.12), t = ink.time, wave = Math.sin(t * 2.6 + d.id * 1.7), y = d.y + 0.42 + (d.magnet || ink.calm ? 0 : wave * 0.09), x = d.x;
    if (d.magnet) { const v = Math.hypot(d.vx, d.vy) || 1, l = Math.min(1.6, v * 0.07); s.z = 0.3; s.ink(d.stack ? C.cream : d.will > 0 ? C.gold : C.heal, 1, 0.75); s.line(x - (d.vx / v) * l, y - (d.vy / v) * l, x, y, 0.03, 0.3); }
    if (!d.stack) {
      if (d.heal > 0) { s.z = 0.52; s.ink(C.white, 0.85); s.sprite(ink.art.peach, x, y, 0.62 * born, 0.69 * born); }
      else { const big = d.will >= 20 ? 2 : d.will >= 5 ? 1.5 : 1, q = 5 * ink.px * Math.max(1, Math.round(big)), blink = (t * 1.3 + d.id * 0.37) % 1 < 0.12; s.z = 0.52; s.ink(C.bronze, 1); s.rect(x, y, q * 1.12, q * 1.12, 0.785); s.ink(blink ? C.white : C.cream, 1); s.sprite(ink.art.mote, x, y, q * born, q * born); if (blink) { s.ink(C.white, 1); s.star(x, y, q * 1.2, 0.16, 4, 0); } }
      continue;
    }
    const info = ITEMS[d.stack.id], rarity = info?.rarity ?? 0, kind = info?.kind ?? 'material', big = BIG.has(kind), yaw = ink.calm ? 0.35 : t * 2.1 + d.id;
    if (rarity >= 2) {   // seen from across the screen, and never mistaken for a hazard: it's thin, still and pale
      const c = RARITY[rarity]!, h = 5 + rarity; s.z = -0.7; for (let i = 0; i < 5; i++) { s.ink(c, 1, (0.62 - i * 0.12) * born); s.rect(x, d.y + (i + 0.5) * (h / 5), 0.85 - i * 0.05, h / 5); s.ink(C.white, 1, (0.9 - i * 0.17) * born); s.rect(x, d.y + (i + 0.5) * (h / 5), 0.22, h / 5); }
      s.ink(c, 1, 0.9); s.z = 0.3; s.ring(x, d.y + 0.08, 0.95 + wave * 0.08, 0.17, 12, 0.7, t * 0.8, 0.3); ink.lamp(x, y + 0.5, 0.9, 3.5, RARITY_HEX[rarity]!, 0.55);
    }
    if (kind === 'block' && info?.tile !== undefined) { const c = tileTones(info.tile), q = 0.46 * born; ink.cubes.put(x, y, 0.45, q, q, q, 0.35, yaw, 0, c[0], 0.15); ink.cubes.put(x, y + q * 0.36, 0.45, q * 1.06, q * 0.34, q * 1.06, 0.35, yaw, 0, c[1], 0.15); continue; }
    const icon = icons.get(d.stack.id), size = (big ? 32 * ink.px : 16 * ink.px) * born;
    if (!icon) { const c = RARITY[rarity]!, q = (big ? 0.7 : 0.42) * born; ink.cubes.put(x, y, 0.45, q, q, q, 0.5, yaw, 0.4, c, 0.3); continue; }
    // Five copies of the picture an inch apart: a slab of pixels that turns.
    const cy = d.y + 0.12 + size / 2 + (y - d.y - 0.42), nx = Math.sin(yaw), nz = Math.cos(yaw); for (let i = -2; i <= 2; i++) { const o = i * 0.045, dark = Math.abs(i) === 2 ? 1 : 0.55; sheet.ink([dark, dark, dark], 0.55); sheet.card(icon, x + nx * o, cy, 0.4 + nz * o, size, size, yaw); }
    if (rarity >= 1 && (t * 0.6 + d.id * 0.31) % 1 < 0.13) { const k = ((t * 0.6 + d.id * 0.31) % 1) / 0.13, q = Math.sin(k * 3.14) * 0.4; s.z = 0.95; s.ink(C.white, 1); s.star(x + size * 0.28, cy + size * 0.25, q, 0.2, 4, 0); }
  }
}
export function shedDrops(dt: number, drops: readonly Drop[], bits: Bits, calm: boolean): void {
  for (const d of drops) { const r = d.stack ? ITEMS[d.stack.id]?.rarity ?? 0 : 0; if (r >= 2 && Math.random() < dt * (calm ? 1 : 4)) { const b = bits.add('spark', d.x + (Math.random() - 0.5) * 1.1, d.y + 0.2, 0, 2.5, 0.1, 0.9, RARITY[r]!, 1); b.drag = 0.6; b.rank = 0; } }
}

/** `clang`: seconds since the pick last bounced off. */
export function drawCursor(ink: Ink, sheet: Sheet, icons: IconAtlas, s: State, clang: number): void {
  const t = s.hero.target; if (!t || s.mode !== 'play' || s.hero.state === 'dead') return;
  const o = ink.over, tough = t.tough, bump = clang < 0.18 ? (1 - clang / 0.18) : 0, c: RGB = tough ? C.red : t.ok ? (t.mode === 'wall' ? C.moon : C.cream) : C.dustDark, fade = t.ok || tough ? 1 : 0.6;
  const jig = ink.calm ? 0 : Math.sin(clang * 90) * 0.09 * bump, x0 = t.x + jig, y0 = t.y, x1 = t.x + t.w + jig, y1 = t.y + t.h, out = 0.08 + bump * 0.16, arm = 0.34, w = 2 * ink.px;
  if (t.mode !== 'dig') ghost(ink, sheet, icons, s, t);
  // Tile faces stand a little nearer the camera than the play plane, so the brackets do too.
  o.z = 1.02;
  for (let pass = 0; pass < 2; pass++) { const e = pass ? 0 : ink.px; o.ink(pass ? c : C.ink, 1, pass ? fade : fade * 0.8);
    for (const [cx, cy, sx, sy] of [[x0 - out, y0 - out, 1, 1], [x1 + out, y0 - out, -1, 1], [x0 - out, y1 + out, 1, -1], [x1 + out, y1 + out, -1, -1]] as const) { o.rect(cx + (sx * arm) / 2, cy + (sy * w) / 2, arm + e * 2, w + e * 2); o.rect(cx + (sx * w) / 2, cy + (sy * arm) / 2, w + e * 2, arm + e * 2); } }
  if (tough) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = 0.22 + bump * 0.12; for (let pass = 0; pass < 2; pass++) { o.ink(pass ? C.red : C.ink, 1); const q = pass ? w : w + ink.px * 2; o.line(mx - r, my - r, mx + r, my + r, q); o.line(mx - r, my + r, mx + r, my - r, q); } }
}
function ghost(ink: Ink, sheet: Sheet, icons: IconAtlas, s: State, t: NonNullable<State['hero']['target']>): void {
  const id: ItemId | undefined = s.hero.hand >= 0 ? s.bag.slots[s.hero.hand]?.id : undefined, info = id && ITEMS[id]; if (!id || !info || info.kind === 'pick') return; const o = ink.over, x = t.x + t.w / 2, y = t.y + t.h / 2;
  if (info.tile !== undefined || info.kind === 'wall') { const c = info.tile !== undefined ? tileTones(info.tile) : ([C.dust, C.cream, C.dustDark] as const); o.z = 0.95; o.ink(t.ok ? c[0] : C.vermilion, 1, 0.6); o.rect(x, y, t.w, t.h); o.ink(t.ok ? c[1] : C.red, 1, 0.75); o.rect(x, t.y + t.h - 0.1, t.w, 0.2); return; }
  const icon = icons.get(id); if (!icon) return; const q = Math.min(32 * ink.px, Math.max(t.w, t.h)); sheet.ink(t.ok ? C.white : C.red, 1, 0.65); sheet.card(icon, x, y, 0.9, q, q, 0);
}
