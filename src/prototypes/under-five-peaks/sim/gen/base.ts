/** The tools every part of generation shares: seeded chance, noise, carving, and setting things down. */
import { T, W, type PowerId, type ThingKind } from '../../ids';
import type { Thing, Vec } from '../../types';
import { WORLD } from '../../data/tune';
import { SIZE, type World } from '../grid';

/** Blows of a plain pick that each thing takes. The same numbers as `THING_HP` in `sim/dig.ts`. */
const HP: Partial<Record<ThingKind, number>> = { tree: 4, bamboo: 2, deadtree: 3, pot: 1, chest: 3, peach: 3, cocoon: 3, geode: 5, statue: 3, bell: 5, brazier: 2, table: 2, bed: 2, shrine: 9999, altar: 9999 };

export interface Box { x: number; y: number; w: number; h: number }
/** One end of a passage. `out`: which way is open from there. */
export interface End extends Vec { out?: number }
export type Layer = 'roots' | 'loess' | 'silk' | 'kiln';

export class Gen {
  /** Built places: later carving, ore and patches leave these tiles alone. */
  readonly keep: Uint8Array;
  /** The way down: carved while `dry` is on, and never flooded. */
  readonly route: Uint8Array;
  dry = false;
  /** Open rooms worth furnishing. */
  readonly rooms: (Box & { layer: Layer; used: boolean })[] = [];
  /** Good places for a chest, found while building ruins. */
  readonly chestSpots: Vec[] = [];
  private state: number;
  private readonly lattice = new Float32Array(1024);

  constructor(readonly world: World, readonly seed: number, readonly id: () => number) {
    this.keep = new Uint8Array(world.w * world.h); this.route = new Uint8Array(world.w * world.h);
    this.state = (seed ^ 0x9e3779b9) >>> 0;
    for (let i = 0; i < 8; i++) this.rnd();
    for (let i = 0; i < this.lattice.length; i++) this.lattice[i] = this.rnd() * 2 - 1;
  }

  // ---- chance
  rnd(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Whole number from a to b, both included. */
  int(a: number, b: number): number { return a + Math.floor(this.rnd() * (b - a + 1)); }
  range(a: number, b: number): number { return a + this.rnd() * (b - a); }
  chance(p: number): boolean { return this.rnd() < p; }
  pick<A>(list: readonly A[]): A { return list[Math.floor(this.rnd() * list.length)]!; }
  shuffle<A>(list: A[]): A[] { for (let i = list.length - 1; i > 0; i--) { const j = this.int(0, i); [list[i], list[j]] = [list[j]!, list[i]!]; } return list; }

  private node(a: number, b: number): number { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return this.lattice[(h >>> 11) & 1023]!; }
  /** Smooth value noise, -1 to 1. `ch` picks an unrelated field. */
  noise(x: number, y: number, ch: number): number {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), ax = xi + ch * 131, ay = yi + ch * 57;
    const a = this.node(ax, ay), b = this.node(ax + 1, ay), c = this.node(ax, ay + 1), d = this.node(ax + 1, ay + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  fbm(x: number, y: number, ch: number): number { return (this.noise(x, y, ch) + this.noise(x * 2.1, y * 2.1, ch + 1) * 0.5) / 1.5; }

  // ---- tiles
  at(x: number, y: number): number { return this.world.tile(x, y); }
  open(x: number, y: number): boolean { const t = this.world.tile(x, y); return t === T.air || t === T.web; }
  firm(x: number, y: number): boolean { return !this.open(x, y) && this.world.tile(x, y) !== T.platform; }
  kept(x: number, y: number): boolean { return !this.world.inside(x, y) || this.keep[y * this.world.w + x] === 1; }
  put(x: number, y: number, t: number): void { if (this.world.inside(x, y)) this.world.tiles[y * this.world.w + x] = t; }
  back(x: number, y: number, t: number): void { if (this.world.inside(x, y)) this.world.walls[y * this.world.w + x] = t; }
  hold(b: Box): void { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (this.world.inside(x, y)) this.keep[y * this.world.w + x] = 1; }
  /** Whether any of the box is already built on. */
  heldIn(b: Box): boolean { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (this.kept(x, y)) return true; return false; }
  /** Built on already, or part of the way down. */
  taken(b: Box): boolean { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (this.kept(x, y) || this.route[y * this.world.w + x]) return true; return false; }
  fill(b: Box, t: number, wall?: number): void { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { this.put(x, y, t); if (wall !== undefined) this.back(x, y, wall); } }

  carve(x: number, y: number): void {
    const w = this.world;
    if (x < 3 || x >= w.w - 3 || y < 4 || y >= w.surface[x]! || this.kept(x, y)) return;
    w.tiles[y * w.w + x] = T.air;
    if (this.dry) this.route[y * w.w + x] = 1;
  }
  oval(cx: number, cy: number, rx: number, ry: number, rough = 0): void {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) + (rough ? this.noise(x / 4, y / 4, 90) * rough : 0);
      if (d < 1) this.carve(x, y);
    }
  }
  /** A walkable tunnel, `r` tiles in radius, that wanders a little on the way. */
  tunnel(ax: number, ay: number, bx: number, by: number, r = 2, wander = 1.5): void {
    const d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / 0.8)), ph = this.rnd() * 50;
    const nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1);
    for (let i = 0; i <= n; i++) {
      const k = i / n, ease = Math.min(1, Math.min(k, 1 - k) * 5), w = this.noise(ph + (d * k) / 7, 0.5, 91) * wander * ease;
      const rr = r + this.noise(ph + k * d * 0.2, 9, 92) * 0.4;
      this.oval(ax + (bx - ax) * k + nx * w, ay + (by - ay) * k + ny * w, rr, r + 0.1);
    }
  }
  /** Down from a to b in slanting legs, so nobody has to fall. The turns stay between `lo` and `hi`. Returns them. */
  zigzag(a: End, b: End, r = 2.1, lo = 12, hi = WORLD.w - 12): Vec[] {
    const legs = Math.max(1, Math.round(Math.abs(b.y - a.y) / 8)), turns: Vec[] = [{ x: a.x, y: a.y }], slack = Math.max(0, 11 - Math.abs(b.x - a.x) / legs / 2);
    let last = turns[0]!, side = a.out ?? (this.chance(0.5) ? 1 : -1);
    for (let i = 1; i <= legs; i++) {
      const k = i / legs, y = a.y + (b.y - a.y) * k;
      let x = b.x;
      if (i < legs) {
        x = a.x + (b.x - a.x) * k + side * slack * this.range(0.7, 1.15);
        // Leave and arrive on the open side, so that no leg runs into the building it serves.
        if (i === 1 && a.out) x = a.out * Math.max(a.out * x, a.out * a.x + 3);
        if (i === legs - 1 && b.out) x = b.out * Math.max(b.out * x, b.out * b.x + 3);
        x = Math.max(lo, Math.min(hi, x));
      }
      this.tunnel(last.x, last.y, x, y, r, 1);
      side = -side; last = { x, y }; turns.push(last);
    }
    return turns;
  }

  // ---- things
  /** Puts a thing with its bottom-left at (x, y) if the space is clear. `level` packs earth under a rough floor. */
  thing(kind: ThingKind, x: number, y: number, o: { h?: number; variant?: number; power?: PowerId; level?: boolean; hang?: boolean; float?: boolean } = {}): Thing | null {
    const w = this.world, [sw, sh] = SIZE[kind], h = o.h ?? sh;
    let firm = 0;
    for (let i = 0; i < sw; i++) {
      for (let j = 0; j < h; j++) if (!w.inside(x + i, y + j) || !this.open(x + i, y + j) || w.thing(x + i, y + j)) return null;
      if (this.firm(x + i, o.hang ? y + h : y - 1)) firm++;
    }
    if (!o.float && (firm === 0 || (firm < sw && !o.level && !o.hang))) return null;
    for (let i = 0; i < sw; i++) {
      for (let j = 0; j < h; j++) this.put(x + i, y + j, T.air);
      if (o.level && !this.firm(x + i, y - 1)) this.put(x + i, y - 1, rockLike(y));
    }
    const t: Thing = { id: this.id(), kind, x, y, w: sw, h, hp: HP[kind] ?? 1, variant: o.variant ?? this.int(0, 7), open: false, biome: w.biome(x, y), hit: 99 };
    if (o.power) t.power = o.power;
    w.addThing(t);
    return t;
  }
  /** The first standing place at or below (x, y): the row of the open tile over a floor. */
  floor(x: number, y: number, most = 30): number | null {
    for (let i = 0; i < most; i++, y--) if (this.open(x, y) && this.firm(x, y - 1)) return y;
    return null;
  }
  ceiling(x: number, y: number, most = 30): number | null {
    for (let i = 0; i < most; i++, y++) if (this.open(x, y) && this.firm(x, y + 1)) return y;
    return null;
  }
}

const rockLike = (y: number): number => (y < WORLD.kiln ? T.basalt : y < WORLD.silk ? T.stone : y < WORLD.loess ? T.loess : T.stone);
export const naturalWall = (y: number, stony: boolean): number => (y < WORLD.kiln ? W.basalt : y < WORLD.silk ? W.silk : y < WORLD.loess ? W.loess : stony ? W.stone : W.dirt);
