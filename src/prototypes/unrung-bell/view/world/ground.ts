/** The walkable ground, built from the same shapes the simulation walks on: top, kerb, the sides below, and stair treads. */
import * as THREE from 'three';
import { outside, rampHeight, type Piece } from '../../sim/level';
import { layout } from '../../sim/level';
import type { Level } from '../../types';
import { region } from './areas';
import { seeded, type Builder, type Surface } from './kit';

const CELL = 1, LIP = 0.3;
/** Metal let into the kerbs, and the groove cut beside it. */
const BRONZE = 0xc8903f, GROOVE = 0x241a2a, SEAM = 0xff7a18;

/** Ramps steep enough to be cut into steps. */
const stairs = layout.pieces.filter((p) => {
  const run = Math.hypot(p.bx - p.ax, p.bz - p.az) - p.ma - p.mb;
  return run > 0 && Math.abs(p.hb - p.ha) / run > 0.14;
});

/** Is (x, z) on the sloping part of a stair? */
function onFlight(x: number, z: number): boolean {
  for (const p of stairs) {
    const dx = p.bx - p.ax, dz = p.bz - p.az, len = Math.hypot(dx, dz);
    const along = ((x - p.ax) * dx + (z - p.az) * dz) / len, across = Math.abs((x - p.ax) * dz - (z - p.az) * dx) / len;
    if (along > p.ma + 0.4 && along < len - p.mb - 0.4 && across < p.r + 0.5) return true;
  }
  return false;
}

/** Calls `out` with the builder for the chunk at z. */
export function buildGround(level: Level, at: (z: number) => Builder): void {
  const rand = seeded(5);
  type V = [number, number, number];
  const tris = new Map<Builder, Map<string, { surface: Surface; color: number; pos: number[] }>>();
  const tri = (z: number, surface: Surface, color: number, a: V, b: V, c: V): void => {
    const builder = at(z);
    let lists = tris.get(builder);
    if (!lists) tris.set(builder, (lists = new Map()));
    const key = `${surface}:${color}`;
    let list = lists.get(key);
    if (!list) lists.set(key, (list = { surface, color, pos: [] }));
    list.pos.push(...a, ...b, ...c);
  };
  const quad = (z: number, surface: Surface, color: number, a: V, b: V, c: V, d: V): void => { tri(z, surface, color, a, b, c); tri(z, surface, color, a, c, d); };

  /** A molten crack wandering down the face under the kerb. */
  const seam = (p: V, q: V, nx: number, nz: number, z: number): void => {
    let t = rand(), drop = 0.45;
    for (let i = 0; i < 4; i++) {
      const next = Math.min(1, Math.max(0, t + (rand() - 0.5) * 0.7)), deeper = drop + 0.25 + rand() * 0.35, w = 0.09 - i * 0.02;
      const on = (k: number, down: number): V => [p[0] + (q[0] - p[0]) * k + nx * 0.02, p[1] + (q[1] - p[1]) * k - down, p[2] + (q[2] - p[2]) * k + nz * 0.02];
      const a = on(t - w / 2, drop), b = on(t + w / 2, drop), c = on(next + w / 3, deeper), d = on(next - w / 3, deeper);
      quad(z, 'glow', SEAM, a, b, c, d);
      quad(z, 'glow', SEAM, d, c, b, a);
      t = next; drop = deeper;
    }
  };

  const cache = new Map<number, number>();
  const sd = (i: number, j: number): number => {
    const key = i * 10000 + j;
    let v = cache.get(key);
    if (v === undefined) cache.set(key, (v = outside(i * CELL, j * CELL) - LIP));
    return v;
  };
  const point = (x: number, z: number): V => [x, level.height(x, z) - (onFlight(x, z) ? 0.45 : 0), z];

  // The grid covers whatever the layout covers, side arenas included.
  const span = (a: 'ax' | 'az', b: 'bx' | 'bz'): [number, number] => [
    Math.floor(Math.min(...layout.pieces.map((p) => Math.min(p[a], p[b]) - p.r)) / CELL) - 2,
    Math.ceil(Math.max(...layout.pieces.map((p) => Math.max(p[a], p[b]) + p.r)) / CELL) + 2,
  ];
  const [x0, x1] = span('ax', 'bx'), [z0, z1] = span('az', 'bz');
  for (let i = x0; i < x1; i++) for (let j = z0; j < z1; j++) {
    const corners = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as const;
    const d = corners.map(([a, b]) => sd(a, b));
    if (d.every((v) => v > 0)) continue;
    const poly: V[] = [], cut: V[] = [];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = corners[k]!, [bx, bz] = corners[(k + 1) % 4]!;
      const da = d[k]!, db = d[(k + 1) % 4]!;
      if (da <= 0) poly.push(point(ax * CELL, az * CELL));
      if (da <= 0 !== db <= 0) {
        const t = da / (da - db);
        const v = point((ax + (bx - ax) * t) * CELL, (az + (bz - az) * t) * CELL);
        poly.push(v);
        cut.push(v);
      }
    }
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
    const g = region[level.area(x, z)].ground;
    // Patches, not checkers: low-frequency blotches of the second tone. Arena floors stay plain.
    const arena = layout.pieces.some((p) => p.kind === 'arena' && Math.hypot(x - p.ax, z - p.az) < p.r);
    const blotch = Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) + Math.sin(z * 0.23 - x * 0.11);
    const top = !arena && blotch + (rand() - 0.5) * 0.6 > 0.7 ? g.alt : g.top;
    for (let k = 1; k + 1 < poly.length; k++) tri(z, g.surface, top, poly[0]!, poly[k]!, poly[k + 1]!);

    if (cut.length !== 2) continue;
    const [a, b] = cut as [V, V];
    // Which way is out: up the distance field.
    const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
    let nx = outside(mx + 0.1, mz) - outside(mx - 0.1, mz), nz = outside(mx, mz + 0.1) - outside(mx, mz - 0.1);
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const flip = (b[0] - a[0]) * nz - (b[2] - a[2]) * nx > 0;
    const [p, q] = flip ? [b, a] : [a, b];
    // Kerb: a low lip that says "edge" from any angle.
    const up = (v: V, h: number, back = 0): V => [v[0] - nx * back, v[1] + h, v[2] - nz * back];
    const kh = 0.2;
    quad(mz, 'concrete', g.kerb, up(p, kh), up(q, kh), up(q, kh, 0.32), up(p, kh, 0.32));
    quad(mz, 'plain', BRONZE, up(p, kh + 0.006, 0.07), up(q, kh + 0.006, 0.07), up(q, kh + 0.006, 0.15), up(p, kh + 0.006, 0.15));
    quad(mz, 'plain', GROOVE, up(p, kh + 0.006, 0.22), up(q, kh + 0.006, 0.22), up(q, kh + 0.006, 0.255), up(p, kh + 0.006, 0.255));
    if (level.area(mx, mz) === 'stairs' && rand() < 0.3) seam(p, q, nx, nz, mz);
    quad(mz, 'concrete', g.kerb, up(p, -0.3, 0.32), up(p, kh, 0.32), up(q, kh, 0.32), up(q, -0.3, 0.32));
    quad(mz, 'concrete', g.kerb, up(q, -0.5), up(q, kh), up(p, kh), up(p, -0.5));
    // Sides: two bands, darkening into whatever is below. Slight flare for the embankment in the grove.
    const flare = g.depth < 10 ? 0.5 : 0;
    const low = (v: V, depth: number, out: number): V => [v[0] + nx * out, v[1] - depth, v[2] + nz * out];
    const mid = Math.min(3, g.depth * 0.4);
    quad(mz, 'concrete', g.side, low(q, mid, flare), up(q, -0.5), up(p, -0.5), low(p, mid, flare));
    quad(mz, 'plain', g.deep, low(q, g.depth, flare * 2), low(q, mid, flare), low(p, mid, flare), low(p, g.depth, flare * 2));
  }

  for (const [builder, lists] of tris) for (const list of lists.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.pos, 3));
    // Wind everything so lit faces look outward: tops must face up.
    builder.add(list.surface, g, list.color);
  }

  for (const p of stairs) flight(p, at);
}

function flight(p: Piece, at: (z: number) => Builder): void {
  const dx = p.bx - p.ax, dz = p.bz - p.az, len = Math.hypot(dx, dz);
  const run = len - p.ma - p.mb, n = Math.round(run / 0.75), tread = run / n;
  const yaw = Math.atan2(dx, dz);
  const g = region[p.area].ground;
  for (let i = 0; i < n; i++) {
    const s = p.ma + (i + 0.5) * tread, x = p.ax + (dx / len) * s, z = p.az + (dz / len) * s;
    const h = rampHeight(p, x, z) + 0.02;
    const b = at(z);
    const width = p.r * 2 + LIP * 2;
    b.box(g.surface, i % 2 ? g.top : g.alt, width, 0.6, tread + 0.04, { x, y: h - 0.3, z, ry: yaw });
    // A darker nosing so each step reads through fog.
    b.box('plain', p.area === 'stairs' ? 0x8a5a34 : g.kerb, width, 0.07, 0.1, { x: x - (dx / len) * tread / 2, y: h - 0.02, z: z - (dz / len) * tread / 2, ry: yaw });
    for (const side of [-1, 1]) {
      const sx = x + Math.cos(yaw) * side * (width / 2 + 0.2), sz = z - Math.sin(yaw) * side * (width / 2 + 0.2);
      if (outside(sx, sz) < LIP) continue;
      b.box('concrete', g.side, 0.45, 2.4, tread + 0.05, { x: sx, y: h - 0.95, z: sz, ry: yaw });
    }
  }
}
