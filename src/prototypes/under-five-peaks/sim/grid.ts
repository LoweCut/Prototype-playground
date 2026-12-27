/** The tile world: storage and the questions everyone asks of it. Generation is `worldgen.ts`; bodies move in `physics.ts`. */
import { T, W, type BiomeId, type ThingKind } from '../ids';
import type { Thing, Vec } from '../types';
import { WORLD } from '../data/tune';

/** Region borders of the 400-wide mountains in old saves, which still play as their own smaller map. */
const NARROW = { home: 200, snowEnd: 120, dunesStart: 285 };

export class World {
  /** Home's column, and where the snow ends and the dunes begin. They go with the width. */
  readonly home: number; readonly snowEnd: number; readonly dunesStart: number;
  readonly tiles: Uint8Array;
  readonly walls: Uint8Array;
  /** 0-8 how full, and LIQUID kind. */
  readonly liquid: Uint8Array;
  readonly liquidKind: Uint8Array;
  readonly things = new Map<number, Thing>();
  /** thing id covering each tile, 0 if none. Ids start at 1. */
  readonly thingAt: Int32Array;
  /** Surface height (y of the first air tile) per column at generation, before anyone dug. */
  readonly surface: Int16Array;
  /** Bumped on any change; `dirty` lists changed tile indexes since the view last cleared it. */
  version = 0;
  readonly dirty: number[] = [];
  /** Half-dug tiles: index → 0-1 done. */
  readonly cracks = new Map<number, number>();
  spawn: Vec = { x: 0, y: 0 };
  /** Where each boss's lair and other marked places are. */
  readonly marks: Record<string, Vec> = {};

  constructor(readonly w = WORLD.w, readonly h = WORLD.h) {
    const n = w * h;
    this.tiles = new Uint8Array(n); this.walls = new Uint8Array(n); this.liquid = new Uint8Array(n); this.liquidKind = new Uint8Array(n);
    this.thingAt = new Int32Array(n); this.surface = new Int16Array(w);
    ({ home: this.home, snowEnd: this.snowEnd, dunesStart: this.dunesStart } = w < WORLD.w ? NARROW : WORLD);
  }
  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  /** Integer tile coordinates. Off the sides and bottom is bedrock; above is air. */
  tile(x: number, y: number): number { return this.inside(x, y) ? this.tiles[y * this.w + x]! : y >= this.h ? T.air : T.bedrock; }
  wall(x: number, y: number): number { return this.inside(x, y) ? this.walls[y * this.w + x]! : W.none; }
  setTile(x: number, y: number, t: number): void { if (this.inside(x, y)) { const i = y * this.w + x; this.tiles[i] = t; this.cracks.delete(i); this.touch(i); } }
  setWall(x: number, y: number, t: number): void { if (this.inside(x, y)) { const i = y * this.w + x; this.walls[i] = t; this.touch(i); } }
  touch(i: number): void { this.version++; this.dirty.push(i); }
  thing(x: number, y: number): Thing | null { return this.inside(x, y) ? this.things.get(this.thingAt[y * this.w + x]!) ?? null : null; }
  addThing(t: Thing): void { this.things.set(t.id, t); this.mark(t, t.id); }
  removeThing(id: number): void { const t = this.things.get(id); if (t) { this.mark(t, 0); this.things.delete(id); } }
  private mark(t: Thing, id: number): void { for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) if (this.inside(x, y)) { this.thingAt[y * this.w + x] = id; this.touch(y * this.w + x); } }
  /** Blocks bodies from every side. Shut doors do; platforms and webs don't. */
  solid(x: number, y: number): boolean {
    const t = this.tile(x, y);
    if (t !== T.air && t !== T.web && t !== T.platform) return true;
    const thing = this.thing(x, y);
    return thing !== null && thing.kind === 'door' && !thing.open;
  }
  /** Stops light and shots. */
  opaque(x: number, y: number): boolean { return this.solid(x, y); }
  platform(x: number, y: number): boolean { return this.tile(x, y) === T.platform; }
  biome(x: number, y: number): BiomeId {
    if (y < WORLD.kiln) return 'kiln';
    if (y < WORLD.silk) return 'silk';
    if (y < WORLD.loess) return 'loess';
    if (y < (this.surface[Math.max(0, Math.min(this.w - 1, Math.floor(x)))] ?? WORLD.surface) - 8) return 'roots';
    return x < this.snowEnd ? 'snow' : x > this.dunesStart ? 'dunes' : 'grove';
  }
  /** Straight line of sight between two points. */
  sees(ax: number, ay: number, bx: number, by: number): boolean {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d * 2);
    for (let i = 1; i < n; i++) if (this.opaque(Math.floor(ax + ((bx - ax) * i) / n), Math.floor(ay + ((by - ay) * i) / n))) return false;
    return true;
  }
}

/** Footprint in tiles of each placed or natural thing. Trees and bamboo set their own height. */
export const SIZE: Record<ThingKind, [number, number]> = {
  tree: [1, 8], bamboo: [1, 8], deadtree: [1, 6], pot: [1, 1], chest: [2, 2], peach: [2, 2],
  torch: [1, 1], lantern: [1, 2], brazier: [2, 2], workbench: [2, 1], kiln: [3, 3], anvil: [2, 1], loom: [3, 2], still: [2, 2],
  table: [3, 2], chair: [1, 2], bed: [4, 2], door: [1, 3], banner: [1, 3], statue: [2, 3], bell: [2, 2], shrine: [5, 4], altar: [3, 2], cocoon: [2, 2], geode: [2, 2],
};
