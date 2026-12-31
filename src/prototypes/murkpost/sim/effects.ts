/** Where-you-packed-it: Per counts, Aura bonuses and Spot conditions against a pack. */
import { ITEMS } from '../data/items';
import { PACK_H, PACK_W, type Act, type Aura, type Item, type ItemDef, type Pack, type Per, type Spot, type Where } from '../types';
import { indicesOf } from './shape';

export const def = (it: Item): ItemDef => ITEMS[it.id];

export interface Board { pack: Pack; grid: (Item | undefined)[]; cellsBy: Map<Item, number[]>; x0: number; x1: number; y0: number; y1: number; memo: Map<string, Item[]> }

/** A snapshot of a pack; make a new one after anything moves. */
export function boardOf(pack: Pack): Board {
  const b: Board = { pack, grid: new Array(PACK_W * PACK_H), cellsBy: new Map(), x0: PACK_W, x1: 0, y0: PACK_H, y1: 0, memo: new Map() };
  for (let i = 0; i < pack.cells.length; i++) if (pack.cells[i]) {
    const x = i % PACK_W, y = (i / PACK_W) | 0;
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
  }
  for (const it of pack.items) {
    const cells = indicesOf(it);
    b.cellsBy.set(it, cells);
    for (const i of cells) b.grid[i] = it;
  }
  return b;
}

/** Unlocked cells on the given side of an item. */
export function regionCells(b: Board, it: Item, where: Where): number[] {
  const own = b.cellsBy.get(it) ?? [];
  const out: number[] = [];
  const xy = own.map((i) => ({ x: i % PACK_W, y: (i / PACK_W) | 0 }));
  for (let i = 0; i < b.pack.cells.length; i++) {
    if (!b.pack.cells[i] || own.includes(i)) continue;
    const x = i % PACK_W, y = (i / PACK_W) | 0;
    let ok = false;
    if (where === 'pack') ok = true;
    else if (where === 'adjacent') ok = xy.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) === 1);
    else if (where === 'row') ok = xy.some((c) => c.y === y);
    else if (where === 'column') ok = xy.some((c) => c.x === x);
    else {
      const col = xy.filter((c) => c.x === x);
      ok = col.length > 0 && (where === 'above' ? y < Math.min(...col.map((c) => c.y)) : y > Math.max(...col.map((c) => c.y)));
    }
    if (ok) out.push(i);
  }
  return out;
}

/** Distinct other items with a cell in the region. */
export function regionItems(b: Board, it: Item, where: Where): Item[] {
  const key = `${it.uid}:${where}`;
  let out = b.memo.get(key);
  if (!out) {
    out = [];
    for (const i of regionCells(b, it, where)) { const o = b.grid[i]; if (o && o !== it && !out.includes(o)) out.push(o); }
    b.memo.set(key, out);
  }
  return out;
}

export function spotOk(b: Board, it: Item, spot: Spot | undefined): boolean {
  if (!spot) return true;
  const own = b.cellsBy.get(it);
  if (!own) return false;
  if (spot === 'alone') return regionItems(b, it, 'adjacent').length === 0;
  return own.some((i) => {
    const x = i % PACK_W, y = (i / PACK_W) | 0;
    return spot === 'top' ? y === b.y0 : spot === 'bottom' ? y === b.y1 : x === b.x0 || x === b.x1;
  });
}

export function perBonus(b: Board, it: Item, per: Per | undefined): number {
  if (!per || !b.cellsBy.has(it)) return 0;
  const count = per.kind === 'empty'
    ? regionCells(b, it, per.where).filter((i) => !b.grid[i]).length
    : regionItems(b, it, per.where).filter((o) => !per.kind || (per.kind as string[]).includes(def(o).kind)).length;
  return count * per.add;
}

const reaches = (b: Board, from: Item, aura: Aura, to: Item): boolean =>
  (!aura.kind || aura.kind.includes(def(to).kind)) && spotOk(b, from, aura.when) && regionItems(b, from, aura.to).includes(to);

/** Sum of every standing bonus landing on an item. */
export function aurasOn(b: Board, it: Item): { hit: number; block: number; cost: number } {
  const sum = { hit: 0, block: 0, cost: 0 };
  if (!b.cellsBy.has(it)) return sum;
  for (const from of b.pack.items) {
    if (from === it) continue;
    for (const a of def(from).auras ?? []) if (reaches(b, from, a, it)) { sum.hit += a.hit ?? 0; sum.block += a.block ?? 0; sum.cost += a.cost ?? 0; }
  }
  return sum;
}

export function costOf(b: Board, it: Item): number | undefined {
  const c = def(it).cost;
  return c === undefined ? undefined : Math.max(0, c + aurasOn(b, it).cost);
}

/** Uses allowed a turn. Anything that ends up free is once a turn, so discounts can't make a loop. */
export function capOf(b: Board, it: Item): number {
  return def(it).perTurn ?? (costOf(b, it) === 0 ? 1 : Infinity);
}

/** The ammo a bow would spend: the most top-left one touching it. */
export function ammoFor(b: Board, it: Item): Item | undefined {
  if (def(it).needs !== 'ammo') return undefined;
  return regionItems(b, it, 'adjacent')
    .filter((o) => def(o).kind === 'ammo' && (o.charges ?? 1) > 0)
    .sort((a, c) => a.y - c.y || a.x - c.x)[0];
}

/** An act's number with counts and auras in; might and chill are the fighter's business. */
export function actValue(b: Board, it: Item, act: Act, auras = aurasOn(b, it)): number {
  const n = act.n + perBonus(b, it, act.per);
  return Math.max(0, act.do === 'hit' ? n + auras.hit : act.do === 'block' ? n + auras.block : n);
}

/** The acts of one use, with a bow's ammo folded in: its damage joins the shot, the rest follows. */
export function useActs(b: Board, it: Item): Act[] {
  const acts = def(it).use ?? [], ammo = ammoFor(b, it);
  if (!ammo) return acts.slice();
  const extra = (def(ammo).use ?? []).slice();
  const i = extra.findIndex((a) => a.do === 'hit');
  const add = i >= 0 ? extra.splice(i, 1)[0]!.n : 0;
  return [...acts.map((a) => (a.do === 'hit' ? { ...a, n: a.n + add } : a)), ...extra];
}

/** Can anything here ever hurt a foe? If not, Blot flails instead. */
export function hasDamage(b: Board): boolean {
  const hurts = (a: Act) => a.do === 'hit' || (a.do === 'status' && a.status === 'venom' && a.to !== 'self');
  return b.pack.items.some((it) => {
    const d = def(it);
    if (d.triggers?.some((t) => (t.on === 'turn' || t.on === 'battle') && spotOk(b, it, t.when) && t.acts.some(hurts))) return true;
    if (d.cost === undefined || (costOf(b, it) ?? 9) > 3) return false;
    if (d.needs === 'ammo' && !ammoFor(b, it)) return false;
    return !!d.use?.some(hurts);
  });
}

export const maxHpOf = (pack: Pack): number => pack.items.reduce((n, i) => n + (def(i).maxHp ?? 0), 0);

/** Items whose auras, counts, ammo or neighbour triggers tie them to this one. */
export function linkedTo(b: Board, it: Item): number[] {
  const touches = (from: Item, to: Item): boolean => {
    const d = def(from);
    if (d.auras?.some((a) => reaches(b, from, a, to))) return true;
    const acts = [...(d.use ?? []), ...(d.triggers ?? []).flatMap((t) => t.acts)];
    if (acts.some((a) => a.per && a.per.kind !== 'empty' && (!a.per.kind || (a.per.kind as string[]).includes(def(to).kind)) && regionItems(b, from, a.per.where).includes(to))) return true;
    if (d.needs === 'ammo' && def(to).kind === 'ammo' && regionItems(b, from, 'adjacent').includes(to)) return true;
    return !!d.triggers?.some((t) => t.on === 'neighbour-used') && def(to).cost !== undefined && regionItems(b, from, 'adjacent').includes(to);
  };
  return b.pack.items.filter((o) => o !== it && (touches(o, it) || touches(it, o))).map((o) => o.uid);
}
