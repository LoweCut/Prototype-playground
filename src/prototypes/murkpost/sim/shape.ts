/** Item footprints under rotation (quarter turns clockwise), normalised to start at 0,0. */
import { ITEMS } from '../data/items';
import { PACK_H, PACK_W, type Item, type ItemId, type Pack } from '../types';

export interface Cell { x: number; y: number }
const cache = new Map<string, Cell[]>();

export function cellsOf(id: ItemId, turns: number): Cell[] {
  const t = ((turns % 4) + 4) % 4, key = `${id}:${t}`;
  let out = cache.get(key);
  if (!out) {
    let cells: Cell[] = ITEMS[id].shape.flatMap((row, y) => [...row].flatMap((c, x) => (c === 'X' ? [{ x, y }] : [])));
    for (let i = 0; i < t; i++) {
      const h = Math.max(...cells.map((c) => c.y));
      cells = cells.map((c) => ({ x: h - c.y, y: c.x }));
    }
    out = cells.sort((a, b) => a.y - b.y || a.x - b.x);
    cache.set(key, out);
  }
  return out;
}

export function sizeOf(id: ItemId, turns: number): { w: number; h: number } {
  const c = cellsOf(id, turns);
  return { w: Math.max(...c.map((p) => p.x)) + 1, h: Math.max(...c.map((p) => p.y)) + 1 };
}

/** Pack cell indices covered by an item (assumed to be in bounds). */
export const indicesOf = (it: Item): number[] => cellsOf(it.id, it.turns).map((c) => (it.y + c.y) * PACK_W + it.x + c.x);

/** Would the item fit at x,y: in bounds, all cells unlocked, nothing else there. */
export function fits(pack: Pack, it: Item, x: number, y: number, turns: number): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  const taken = new Set<number>();
  for (const o of pack.items) if (o.uid !== it.uid) for (const i of indicesOf(o)) taken.add(i);
  return cellsOf(it.id, turns).every((c) => {
    const px = x + c.x, py = y + c.y, i = py * PACK_W + px;
    return px >= 0 && px < PACK_W && py >= 0 && py < PACK_H && pack.cells[i] && !taken.has(i);
  });
}

/** Can all of these be packed at once into the unlocked cells? Backtracking, giving up (false) after a while. */
export function canPackAll(cells: boolean[], ids: ItemId[]): boolean {
  const free = cells.slice();
  const order = ids.slice().sort((a, b) => cellsOf(b, 0).length - cellsOf(a, 0).length);
  if (order.reduce((n, id) => n + cellsOf(id, 0).length, 0) > free.filter(Boolean).length) return false;
  let budget = 20000;
  const go = (k: number): boolean => {
    if (k === order.length) return true;
    const seen = new Set<string>();
    for (const t of [0, 1, 2, 3]) {
      const shape = cellsOf(order[k]!, t), key = shape.map((c) => `${c.x},${c.y}`).join();
      if (seen.has(key)) continue;
      seen.add(key);
      for (let y = 0; y < PACK_H; y++) for (let x = 0; x < PACK_W; x++) {
        if (!shape.every((c) => x + c.x < PACK_W && y + c.y < PACK_H && free[(y + c.y) * PACK_W + x + c.x])) continue;
        if (--budget < 0) return false;
        for (const c of shape) free[(y + c.y) * PACK_W + x + c.x] = false;
        const ok = go(k + 1);
        for (const c of shape) free[(y + c.y) * PACK_W + x + c.x] = true;
        if (ok) return true;
      }
    }
    return false;
  };
  return go(0);
}
