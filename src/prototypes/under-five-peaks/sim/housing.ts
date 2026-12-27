/** Is this a room somebody would live in? Flood fill from a point, with the answer in words. */
import { W, type ThingKind } from '../ids';
import type { State, Vec } from '../types';
import type { World } from './grid';

export interface Room {
  ok: boolean; lines: { label: string; ok: boolean }[];
  /** Tiles inside. */ size: number;
  /** Where its tenant stands: x centre, y feet. */ floor: Vec;
  /** Inner tiles with no built wall behind them, 40 at most. */ missing: Vec[];
}
const LEAST = 24, MOST = 400;
const LIGHTS: ThingKind[] = ['torch', 'lantern', 'brazier'], TABLES: ThingKind[] = ['table', 'workbench'], SEATS: ThingKind[] = ['chair', 'bed'];
const built = (wall: number) => wall === W.planks || wall === W.bamboo || wall === W.brick || wall === W.temple;
const frame = (world: World, x: number, y: number) => world.solid(x, y) || world.platform(x, y) || world.thing(x, y)?.kind === 'door';
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, STARTS = [[0, 0], [0, 1], [-1, 0], [1, 0], [-1, 1], [1, 1]] as const;

/** Every tile reached without passing a wall, platform or door, nearest first. Stops just past `MOST`. */
function flood(world: World, x: number, y: number): Set<number> {
  const seen = new Set<number>(), todo: number[] = [];
  const go = (tx: number, ty: number) => { const i = ty * world.w + tx; if (world.inside(tx, ty) && !seen.has(i) && !frame(world, tx, ty)) { seen.add(i); todo.push(i); } };
  go(x, y);
  for (let n = 0; n < todo.length && seen.size <= MOST; n++) { const i = todo[n]!, tx = i % world.w, ty = (i - tx) / world.w; for (const [dx, dy] of SIDES) go(tx + dx, ty + dy); }
  return seen;
}

export function checkRoom(world: World, x: number, y: number): Room {
  const tx = Math.floor(x), ty = Math.floor(y + 0.01), fits = (c: Set<number>) => c.size > 0 && c.size <= MOST;
  let cells = flood(world, tx, ty);
  // In a doorway or on a sill, the room beside it is the one meant.
  if (!cells.size) for (const [dx, dy] of STARTS) { cells = flood(world, tx + dx, ty + dy); if (fits(cells)) break; }
  const has = new Set<ThingKind>(), missing: Vec[] = [], shut = fits(cells);
  let gaps = 0, way = false, floor: Vec = { x, y }, best = Infinity, sum = 0;
  for (const i of cells) sum += i % world.w;
  for (const i of cells) {
    const cx = i % world.w, cy = (i - cx) / world.w, here = world.thing(cx, cy);
    // Still open? Then only what's close by is said to be in it.
    if (!shut && (Math.abs(cx - tx) > 10 || Math.abs(cy - ty) > 5)) continue;
    if (here) has.add(here.kind);
    if (shut && !built(world.walls[i]!)) { gaps++; if (missing.length < 40) missing.push({ x: cx, y: cy }); }
    for (const [dx, dy] of SIDES) if (world.platform(cx + dx, cy + dy) || world.thing(cx + dx, cy + dy)?.kind === 'door') way = true;
    if ((world.solid(cx, cy - 1) || world.platform(cx, cy - 1)) && cells.has(i + world.w) && cells.has(i + 2 * world.w)) {
      const score = Math.abs(cx - sum / cells.size) + cy * 0.01;
      if (score < best) { best = score; floor = { x: cx + 0.5, y: cy }; }
    }
  }
  const any = (list: ThingKind[]) => list.some((k) => has.has(k));
  const lines = [
    { label: shut ? 'Closed in on all sides' : 'Closed in on all sides (it\'s open somewhere, or too big)', ok: shut },
    { label: shut && cells.size < LEAST ? `Room to stand up in (${cells.size} of ${LEAST} tiles)` : 'Room to stand up in', ok: shut && cells.size >= LEAST && best < Infinity },
    { label: shut && gaps ? `Built back wall (${gaps} ${gaps === 1 ? 'gap' : 'gaps'} left)` : 'Built back wall', ok: shut && gaps === 0 },
    { label: 'A door, or a platform to climb through', ok: way },
    { label: 'A light', ok: any(LIGHTS) },
    { label: 'A table or workbench', ok: any(TABLES) },
    { label: 'A chair or bed', ok: any(SEATS) },
  ];
  return { ok: lines.every((l) => l.ok), lines, size: shut ? cells.size : 0, floor, missing };
}

/** Every good room within a walk of the shrine. A room needs a light, so the lights are where to look. */
export function findRooms(s: State): Room[] {
  const w = s.world, out: Room[] = [];
  for (const t of w.things.values()) {
    if (!LIGHTS.includes(t.kind) || Math.abs(t.x - w.spawn.x) > 90 || Math.abs(t.y - w.spawn.y) > 40) continue;
    const r = checkRoom(w, t.x + 0.5, t.y);
    if (r.ok && !out.some((o) => o.floor.x === r.floor.x && o.floor.y === r.floor.y)) out.push(r);
  }
  return out;
}
