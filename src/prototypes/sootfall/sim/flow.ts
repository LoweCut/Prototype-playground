/** Grid queries: collision, sight lines, the flow field to the hero, and the run's random stream. */
import { TILE, type Gate, type Level, type Vec } from '../types';

/** Same generator as models/kit.ts, copied so the sim never pulls in three. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Box { x0: number; z0: number; x1: number; z1: number }
const gateBox = (g: Gate): Box => {
  const half = g.width / 2;
  const thick = 0.35;
  return g.axis === 'x'
    ? { x0: g.at.x - half, x1: g.at.x + half, z0: g.at.z - thick, z1: g.at.z + thick }
    : { x0: g.at.x - thick, x1: g.at.x + thick, z0: g.at.z - half, z1: g.at.z + half };
};

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export class Grid {
  private dist: Int32Array;
  private queue: Int32Array;
  private gates: Box[] = [];
  private readonly fixed: Box[];
  private target = -1;

  constructor(private level: Level) {
    this.fixed = (level.stations ?? []).flatMap(({ at, half }) =>
      half ? [{ x0: at.x - half.x, x1: at.x + half.x, z0: at.z - half.z, z1: at.z + half.z }] : []);
    this.gates = this.fixed;
    this.dist = new Int32Array(level.cols * level.rows);
    this.queue = new Int32Array(level.cols * level.rows);
  }

  setGates(shut: Set<number>): void {
    this.gates = [...this.fixed, ...this.level.gates.filter((g) => shut.has(g.id)).map(gateBox)];
    this.target = -1;
  }

  cell(cx: number, cz: number): number {
    if (cx < 0 || cz < 0 || cx >= this.level.cols || cz >= this.level.rows) return 0;
    return this.level.cells[cz * this.level.cols + cx] ?? 0;
  }

  private blocked(cx: number, cz: number, flies: boolean): boolean {
    // Fliers cross ash drops inside the map, but never leave it.
    if (flies) return cx < 0 || cz < 0 || cx >= this.level.cols || cz >= this.level.rows || this.cell(cx, cz) === 2;
    return this.cell(cx, cz) !== 1;
  }

  /** Is a circle of this radius clear of walls, drops and shut gates? */
  free(x: number, z: number, r: number, flies = false): boolean {
    for (let cz = Math.floor((z - r) / TILE); cz <= Math.floor((z + r) / TILE); cz++) {
      for (let cx = Math.floor((x - r) / TILE); cx <= Math.floor((x + r) / TILE); cx++) {
        if (!this.blocked(cx, cz, flies)) continue;
        const dx = x - Math.max(cx * TILE, Math.min(x, (cx + 1) * TILE));
        const dz = z - Math.max(cz * TILE, Math.min(z, (cz + 1) * TILE));
        if (dx * dx + dz * dz < r * r - 1e-6) return false;
      }
    }
    for (const g of this.gates) {
      const dx = x - Math.max(g.x0, Math.min(x, g.x1));
      const dz = z - Math.max(g.z0, Math.min(z, g.z1));
      if (dx * dx + dz * dz < r * r - 1e-6) return false;
    }
    return true;
  }

  private pushOut(at: Vec, r: number, x0: number, z0: number, x1: number, z1: number): void {
    const px = Math.max(x0, Math.min(at.x, x1));
    const pz = Math.max(z0, Math.min(at.z, z1));
    const dx = at.x - px;
    const dz = at.z - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      at.x += (dx / d) * (r - d);
      at.z += (dz / d) * (r - d);
      return;
    }
    // Centre inside the box: leave by the nearest face.
    const l = at.x - x0, rt = x1 - at.x, t = at.z - z0, b = z1 - at.z;
    const m = Math.min(l, rt, t, b);
    if (m === l) at.x = x0 - r;
    else if (m === rt) at.x = x1 + r;
    else if (m === t) at.z = z0 - r;
    else at.z = z1 + r;
  }

  /** Move a circle, sliding along whatever it touches. Sub-stepped so dashes can't tunnel. */
  move(at: Vec, dx: number, dz: number, r: number, flies = false): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let s = 0; s < steps; s++) {
      const ox = at.x, oz = at.z;
      at.x += dx / steps;
      at.z += dz / steps;
      const x0 = Math.floor((at.x - r) / TILE), x1 = Math.floor((at.x + r) / TILE);
      const z0 = Math.floor((at.z - r) / TILE), z1 = Math.floor((at.z + r) / TILE);
      for (let cz = z0; cz <= z1; cz++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (this.blocked(cx, cz, flies)) this.pushOut(at, r, cx * TILE, cz * TILE, (cx + 1) * TILE, (cz + 1) * TILE);
        }
      }
      for (const g of this.gates) this.pushOut(at, r, g.x0, g.z0, g.x1, g.z1);
      // A squeeze between two boxes can push into a third: stay put instead.
      if (this.blocked(Math.floor(at.x / TILE), Math.floor(at.z / TILE), flies)) {
        at.x = ox;
        at.z = oz;
        return;
      }
    }
  }

  private inGate(ax: number, az: number, bx: number, bz: number): boolean {
    for (const g of this.gates) {
      if (Math.max(ax, bx) >= g.x0 && Math.min(ax, bx) <= g.x1 && Math.max(az, bz) >= g.z0 && Math.min(az, bz) <= g.z1) return true;
    }
    return false;
  }

  /** Sight and shots: walls and shut gates block, drops don't. `walk` also needs floor under it. */
  clear(a: Vec, b: Vec, walk = false, r = 0): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4);
    for (let i = 1; i <= steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const z = a.z + ((b.z - a.z) * i) / steps;
      if (walk) {
        if (!this.free(x, z, r)) return false;
      } else if (this.cell(Math.floor(x / TILE), Math.floor(z / TILE)) === 2 || this.inGate(x, z, x, z)) return false;
    }
    return true;
  }

  private flood(start: number): void {
    const { cols } = this.level;
    const dist = this.dist;
    const queue = this.queue;
    dist.fill(-1);
    dist[start] = 0;
    queue[0] = start;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const i = queue[head]!;
      const cx = i % cols, cz = Math.floor(i / cols);
      for (let k = 0; k < 4; k++) {
        const nx = cx + DIRS[k]![0], nz = cz + DIRS[k]![1];
        if (this.cell(nx, nz) !== 1) continue;
        const n = nz * cols + nx;
        if (dist[n] !== -1) continue;
        if (this.gates.length && this.inGate((cx + 0.5) * TILE, (cz + 0.5) * TILE, (nx + 0.5) * TILE, (nz + 0.5) * TILE)) continue;
        dist[n] = dist[i]! + 1;
        queue[tail++] = n;
      }
    }
  }

  /** Unit direction from `from` towards `to`, round walls. */
  pathTo(from: Vec, to: Vec): Vec {
    let tx = to.x, tz = to.z;
    if (!this.clear(from, to, true, 0.4)) {
      const { cols } = this.level;
      const goal = Math.floor(to.z / TILE) * cols + Math.floor(to.x / TILE);
      if (goal !== this.target) {
        this.target = goal;
        this.flood(goal);
      }
      const cx = Math.floor(from.x / TILE), cz = Math.floor(from.z / TILE);
      let best = this.dist[cz * cols + cx] ?? -1;
      if (best < 0) best = 1e9;
      for (const [ox, oz] of DIRS) {
        const nx = cx + ox, nz = cz + oz;
        if (this.cell(nx, nz) !== 1) continue;
        if (ox && oz && (this.cell(cx + ox, cz) !== 1 || this.cell(cx, cz + oz) !== 1)) continue;
        const d = this.dist[nz * cols + nx] ?? -1;
        if (d >= 0 && d < best) {
          best = d;
          tx = (nx + 0.5) * TILE;
          tz = (nz + 0.5) * TILE;
        }
      }
    }
    const l = Math.hypot(tx - from.x, tz - from.z) || 1;
    return { x: (tx - from.x) / l, z: (tz - from.z) / l };
  }
}
