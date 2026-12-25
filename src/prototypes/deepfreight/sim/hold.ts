/** The hold: a boat-shaped grid of cells that gear, fish and holes compete for. */
import { ABERRANT_VALUE, FISH } from '../data/fish';
import { GEAR_SHAPE } from '../data/world';
import { HOLD_H, HOLD_W, type FishId, type GearKind, type Hold, type Pickup, type Piece, type Rot, type Shape } from '../types';
import { isOpen } from './combat';
import { emit, pick, range, type Sim } from './state';

/** A fish aboard. `trophy` multiplies its price: golden hits while reeling. */
export interface Catch extends Piece { trophy?: number }

/** Shut to start with, in the order they open: the corners that make the grid read as a hull, bow up. */
const SHUT: readonly number[] = [6, 11, 1, 4, 0, 5];
/** The order cells open in an added row: middle first. */
const ROW: readonly number[] = [2, 3, 1, 4, 0, 5];
/** What a piece of cargo in the water really is; `Pickup` only carries the kind of fish. */
const overboard = new WeakMap<Pickup, Catch>();
export const cargoOf = (p: Pickup): Catch | undefined => overboard.get(p);

const shapes = new Map<string, readonly [number, number][]>();
/** Filled cells of a shape after `rot` quarter turns clockwise, from its top left. */
export function cellsOf(shape: Shape, rot: Rot): readonly [number, number][] {
  const key = shape.join('/') + rot;
  let out = shapes.get(key);
  if (!out) {
    let rows = [...shape];
    for (let i = 0; i < rot; i++) rows = [...rows[0]!].map((_, x) => rows.map((r) => r[x]).reverse().join(''));
    out = rows.flatMap((r, y) => [...r].flatMap((c, x): [number, number][] => (c === '#' ? [[x, y]] : [])));
    shapes.set(key, out);
  }
  return out;
}
export const sizeOf = (p: Piece): number => cellsOf(p.shape, 0).length;

export function newHold(id: () => number): Hold {
  const gear = (kind: GearKind, x: number, y: number): Piece => ({ id: id(), kind: 'gear', gear: kind, tier: 1, shape: GEAR_SHAPE[kind], rot: 0, x, y });
  return {
    w: HOLD_W, h: HOLD_H, pending: null,
    cells: Array.from({ length: HOLD_W * HOLD_H }, (_, i) => (SHUT.includes(i) ? 'shut' : 'open')),
    pieces: [gear('gun', 2, 0), gear('engine', 2, 4), gear('rod', 0, 4), gear('lamp', 5, 4)],
  };
}

/** Open cells until there are `extra` more than the first hull had: the shut corners, then new rows. */
export function growHold(hold: Hold, extra: number): void {
  const want = HOLD_W * HOLD_H - SHUT.length + extra;
  let have = hold.cells.filter((c) => c !== 'shut').length;
  while (have < want) {
    const i = SHUT.find((c) => hold.cells[c] === 'shut') ?? ROW.map((x) => (hold.h - 1) * hold.w + x).find((c) => hold.cells[c] === 'shut');
    if (i === undefined) {
      hold.h++;
      for (let x = 0; x < hold.w; x++) hold.cells.push('shut');
      continue;
    }
    hold.cells[i] = 'open';
    have++;
  }
}

/** Piece on each cell. */
function occupants(hold: Hold): (Piece | undefined)[] {
  const out: (Piece | undefined)[] = new Array(hold.cells.length).fill(undefined);
  for (const p of hold.pieces) for (const [x, y] of cellsOf(p.shape, p.rot)) out[(p.y + y) * hold.w + p.x + x] = p;
  return out;
}
export const findPiece = (hold: Hold, id: number): Piece | undefined => (hold.pending?.id === id ? hold.pending : hold.pieces.find((p) => p.id === id));

function fits(hold: Hold, grid: (Piece | undefined)[], piece: Piece, x: number, y: number, rot: Rot): boolean {
  return cellsOf(piece.shape, rot).every(([cx, cy]) => {
    const gx = x + cx, gy = y + cy, i = gy * hold.w + gx;
    return gx >= 0 && gy >= 0 && gx < hold.w && gy < hold.h && hold.cells[i] === 'open' && (!grid[i] || grid[i] === piece);
  });
}
export function canPlace(hold: Hold, id: number, x: number, y: number, rot: Rot): boolean {
  const piece = findPiece(hold, id);
  return !!piece && Number.isInteger(x) && Number.isInteger(y) && fits(hold, occupants(hold), piece, x, y, rot);
}
export function place(sim: Sim, id: number, x: number, y: number, rot: Rot): boolean {
  const { hold } = sim;
  if (!canPlace(hold, id, x, y, rot)) return false;
  Object.assign(findPiece(hold, id)!, { x, y, rot });
  if (hold.pending?.id === id) {
    hold.pieces.push(hold.pending);
    hold.pending = null;
    emit(sim, { type: 'stowed' });
  }
  return true;
}
/** The snuggest place for the pending catch, so the room that's left stays in one piece. */
export function autoStow(sim: Sim): boolean {
  const { hold } = sim, piece = hold.pending;
  if (!piece) return false;
  const grid = occupants(hold);
  const solid = (x: number, y: number) => x < 0 || y < 0 || x >= hold.w || y >= hold.h || hold.cells[y * hold.w + x] !== 'open' || !!grid[y * hold.w + x];
  let best: [number, number, Rot] | null = null, most = -1;
  for (const rot of [0, 1, 2, 3] as const) for (let y = 0; y < hold.h; y++) for (let x = 0; x < hold.w; x++) {
    if (!fits(hold, grid, piece, x, y, rot)) continue;
    let touch = 0;
    for (const [cx, cy] of cellsOf(piece.shape, rot)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (solid(x + cx + dx, y + cy + dy)) touch++;
    if (touch > most) { most = touch; best = [x, y, rot]; }
  }
  return !!best && place(sim, piece.id, ...best);
}
export function removePiece(hold: Hold, piece: Piece): void {
  if (hold.pending === piece) hold.pending = null;
  else hold.pieces = hold.pieces.filter((p) => p !== piece);
}

/** Price before the seller's own multipliers. */
export const worth = (p: Catch): number => (p.kind === 'fish' ? FISH[p.fish!].value * (p.aberrant ? ABERRANT_VALUE : 1) * (p.fresh ?? 1) * (p.trophy ?? 1) : 0);
export const cheapest = (sim: Sim): Piece | undefined => sim.hold.pieces.filter((p) => p.kind === 'fish').sort((a, b) => worth(a) - worth(b))[0];
export const fishName = (fish: FishId, aberrant = false): string => (aberrant ? FISH[fish].aberrant.name : FISH[fish].name);

// ---------- For combat and items ----------

/** A blow holes the hull: one cell breaks, and a fish on it goes over the side. */
export function breach(sim: Sim): void {
  const { hold, boat } = sim, grid = occupants(hold);
  const open = hold.cells.flatMap((c, i) => (c === 'open' ? [i] : []));
  const full = open.filter((i) => grid[i]);
  if (!open.length) return;
  const cell = pick(sim, full.length && sim.rng() < 0.75 ? full : open), hit = grid[cell];
  hold.cells[cell] = 'broken';
  if (hit?.kind !== 'fish') return emit(sim, { type: 'breach', cell, lost: null });
  removePiece(hold, hit);
  let { x, z } = boat;
  for (let i = 0; i < 8; i++) {
    const a = range(sim, 0, Math.PI * 2), r = range(sim, 5, 7), px = boat.x + Math.sin(a) * r, pz = boat.z + Math.cos(a) * r;
    if (!isOpen(sim.world, px, pz, 1)) continue;
    x = px;
    z = pz;
    break;
  }
  const cargo: Pickup = { id: sim.nextId++, kind: 'cargo', x, z, value: Math.round(worth(hit)), left: 10, fish: hit.fish };
  overboard.set(cargo, hit);
  sim.pickups.push(cargo);
  emit(sim, { type: 'breach', cell, lost: fishName(hit.fish!, hit.aberrant) });
}
/** Something ate the cheapest fish. */
export function eatFish(sim: Sim): boolean {
  const fish = cheapest(sim);
  if (fish) removePiece(sim.hold, fish);
  return !!fish;
}
export function emptyCells(sim: Sim): number {
  const grid = occupants(sim.hold);
  return sim.hold.cells.filter((c, i) => c === 'open' && !grid[i]).length;
}
/** 1-3, or one less while a cell under it is broken. */
export function gearTier(sim: Sim, kind: GearKind): number {
  const p = sim.hold.pieces.find((g) => g.gear === kind);
  if (!p) return 0;
  const holed = cellsOf(p.shape, p.rot).some(([x, y]) => sim.hold.cells[(p.y + y) * sim.hold.w + p.x + x] === 'broken');
  return p.tier! - (holed ? 1 : 0);
}
