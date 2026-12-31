/** One floor: a connected patch of a 5×4 grid, linked orthogonally. */
import type { Room, RoomKind } from '../types';
import { int, rand, shuffle, type Rng } from './rng';

export const MAP_W = 5, MAP_H = 4;
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

export function makeFloor(rng: Rng, floor: number): Room[] {
  for (let attempt = 0; ; attempt++) {
    const rooms = tryFloor(rng, floor, attempt > 200);
    if (rooms) return rooms;
  }
}

function tryFloor(rng: Rng, floor: number, lax: boolean): Room[] | null {
  const chests = floor === 0 ? int(rng, 1, 2) : 1, elite = floor > 0;
  const count = 1 + 4 + (elite ? 1 : 0) + chests + 3 + 1;
  const rooms: Room[] = [];
  const add = (x: number, y: number, from?: Room): Room => {
    const r: Room = { id: rooms.length, x, y, kind: 'fight', links: [], seen: false, done: false };
    rooms.push(r);
    if (from) { from.links.push(r.id); r.links.push(from.id); }
    return r;
  };
  const freeBeside = (r: Room) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([dx, dy]) => ({ x: r.x + dx, y: r.y + dy }))
    .filter((p) => p.x >= 0 && p.x < MAP_W && p.y >= 0 && p.y < MAP_H && !rooms.some((o) => o.x === p.x && o.y === p.y));
  // Floor 0 starts with a fixed corridor: start, one easy fight, a chest.
  const start = add(floor === 0 ? int(rng, 0, 1) * (MAP_W - 1) : int(rng, 0, MAP_W - 1), int(rng, 0, MAP_H - 1));
  start.kind = 'start';
  if (floor === 0) {
    let from = start;
    for (let i = 0; i < 2; i++) {
      const spots = shuffle(rng, freeBeside(from));
      if (!spots.length) return null;
      from = add(spots[0]!.x, spots[0]!.y, from);
    }
    from.kind = 'chest';
  }
  const fixed = floor === 0 ? 3 : 1;
  while (rooms.length < count) {
    // Never grow from floor 0's start or first fight; favour the newest room, for corridors.
    const open = rooms.filter((r) => (floor !== 0 || r.id > 1) && freeBeside(r).length);
    if (!open.length) return null;
    const from = (rand(rng) < 0.5 ? open[open.length - 1] : open[int(rng, 0, open.length - 1)])!;
    const spots = freeBeside(from), p = spots[int(rng, 0, spots.length - 1)]!;
    add(p.x, p.y, from);
  }
  // A few loops so there is sometimes a way round.
  for (const a of rooms) for (const b of rooms) {
    if (a.id < b.id && near(a, b) && !a.links.includes(b.id) && (floor !== 0 || (a.id > 1 && b.id > 1)) && rand(rng) < 0.15) { a.links.push(b.id); b.links.push(a.id); }
  }
  const dist = distances(rooms, start.id);
  const rest = rooms.slice(fixed);
  const exit = rest.slice().sort((a, b) => dist[b.id]! - dist[a.id]! || a.links.length - b.links.length || a.id - b.id)[0]!;
  if (dist[exit.id]! < 4 && !lax) return null;
  exit.kind = floor % 2 ? 'boss' : 'stairs';
  const pool = shuffle(rng, rest.filter((r) => r !== exit));
  const take = (kind: RoomKind, want: (r: Room) => number) => {
    pool.sort((a, b) => want(b) - want(a));
    const r = pool.shift();
    if (r) r.kind = kind;
    shuffle(rng, pool);
  };
  // The elite sits down a side branch or deep in; never right beside the start.
  if (elite) take('elite', (r) => (dist[r.id]! > 1 ? 2 : 0) + (r.links.length === 1 ? 1 : 0));
  for (let i = floor === 0 ? 1 : 0; i < chests; i++) take('chest', (r) => (r.links.length === 1 ? 1 : 0));
  take('rest', (r) => (near(r, exit) ? 2 : dist[r.id]! > 1 ? 1 : 0));
  take('shop', (r) => (dist[r.id]! > 1 ? 1 : 0));
  take('event', () => 0);
  // Whatever is left (four of them) stays a fight.
  start.done = true; start.seen = true;
  for (const id of start.links) rooms[id]!.seen = true;
  return rooms;
}

export function distances(rooms: readonly Room[], from: number): number[] {
  const d = rooms.map(() => Infinity);
  d[from] = 0;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) for (const n of rooms[queue[i]!]!.links) if (d[n] === Infinity) { d[n] = d[queue[i]!]! + 1; queue.push(n); }
  return d;
}

/** Rooms you can step into from `from` for free: every neighbour of the finished rooms you can walk. */
export function reachable(rooms: readonly Room[], from: number): Set<number> {
  const out = new Set<number>(), queue = [from];
  for (let i = 0; i < queue.length; i++) for (const n of rooms[queue[i]!]!.links) {
    if (out.has(n)) continue;
    out.add(n);
    if (rooms[n]!.done) queue.push(n);
  }
  out.delete(from);
  return out;
}
