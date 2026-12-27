/** Water and lava: a slow, whole-number flow in a window round the hero. Still pools cost only a look. */
import { LIQUID, T } from '../ids';
import type { State } from '../types';
import type { World } from './grid';

const TICK = 1 / 15, HALF_W = 44, HALF_H = 26, FAR = 20;
const clocks = new WeakMap<World, { left: number; n: number }>();

export function stepLiquid(s: State, dt: number): void {
  let k = clocks.get(s.world);
  if (!k) clocks.set(s.world, (k = { left: 0, n: 0 }));
  k.left -= dt;
  if (k.left > 0) return;
  k.left = TICK; k.n++;
  flow(s, k.n);
}

function pour(w: World, from: number, to: number, amount: number): void {
  const { liquid, liquidKind } = w;
  liquidKind[to] = liquidKind[from]!; liquid[to] = liquid[to]! + amount; liquid[from] = liquid[from]! - amount;
  if (!liquid[from]) liquidKind[from] = LIQUID.none;
  w.touch(from); w.touch(to);
}

function flow(s: State, n: number): void {
  const w = s.world, { liquid, liquidKind, w: W } = w, hx = Math.floor(s.hero.x), hy = Math.floor(s.hero.y), right = n % 2 === 0;
  const x0 = Math.max(1, hx - HALF_W), x1 = Math.min(w.w - 2, hx + HALF_W), y0 = Math.max(1, hy - HALF_H), y1 = Math.min(w.h - 2, hy + HALF_H);
  for (let y = y0; y <= y1; y++) for (let j = x0; j <= x1; j++) {
    const x = right ? j : x1 - (j - x0), i = y * W + x, full = liquid[i]!;
    if (!full) continue;
    if (w.solid(x, y)) { liquid[i] = 0; liquidKind[i] = LIQUID.none; w.touch(i); continue; }
    const kind = liquidKind[i]!;
    if (kind === LIQUID.lava && (harden(s, x, y, i) || n % 4)) continue;      // lava is slow
    // Down first.
    if (!w.solid(x, y - 1)) {
      const d = i - W, room = 8 - liquid[d]!;
      if (room > 0 && (!liquid[d] || liquidKind[d] === kind)) { pour(w, i, d, Math.min(room, full)); if (!liquid[i]) continue; }
    }
    if (liquid[i]! < 2) {   // a film with nothing beside or under it dries up
      if (kind === LIQUID.water && w.solid(x, y - 1) && !liquid[i - 1] && !liquid[i + 1] && (n + x * 7) % 60 === 0) { liquid[i] = 0; liquidKind[i] = LIQUID.none; w.touch(i); }
      continue;
    }
    // Then along: to the nearest place on this row that is two lower, unless it would fall down a gap on the way.
    let best = 0;
    for (let side = 0; side < 2 && !best; side++) for (let r = 1, dir = (side === 0) === right ? 1 : -1; r <= FAR; r++) {
      const t = i + dir * r, tx = x + dir * r;
      if (tx < 1 || tx > w.w - 2 || w.solid(tx, y) || (liquid[t] && liquidKind[t] !== kind)) break;
      if (liquid[t]! <= liquid[i]! - 2) { best = t; break; }
      if (!w.solid(tx, y - 1) && liquid[t - W]! < 8) break;
    }
    if (best) pour(w, i, best, Math.max(1, Math.floor((liquid[i]! - liquid[best]!) / 3)));
  }
}
/** Lava that meets water turns to basalt and drinks some of it. */
function harden(s: State, x: number, y: number, i: number): boolean {
  const w = s.world, h = s.hero;
  for (const n of [i + 1, i - 1, i + w.w, i - w.w]) if (w.liquid[n] && w.liquidKind[n] === LIQUID.water) {
    if (w.thingAt[i] || (x + 1 > h.x - h.w / 2 && x < h.x + h.w / 2 && y + 1 > h.y && y < h.y + h.h)) return false;   // never sets round the hero
    w.liquid[i] = 0; w.liquidKind[i] = LIQUID.none;
    w.liquid[n] = Math.max(0, w.liquid[n]! - 3);
    if (!w.liquid[n]) w.liquidKind[n] = LIQUID.none;
    w.setTile(x, y, T.basalt); w.touch(n);
    s.events.push({ type: 'place', x: x + 0.5, y: y + 0.5, tile: T.basalt, thing: null, wall: 0 });
    return true;
  }
  return false;
}
