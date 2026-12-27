/** The Drowned Halls: a prison-palace sunk to its capitals in black water. */
import * as THREE from 'three';
import { layout, nodes, outside } from '../../../sim/level';
import { addLamp } from '../../ink';
import { beside, between, rand, scatter, TAU, type Region } from '../common';
import type { Builder } from '../kit';
import { arch, BONE, brazier, BRONZE, BRONZE_DARK, cage, chain, column, flame, GREEN, guard, INK, meander, quad, railing, ring, skull, skullPile, taper, toppled, tris, type V } from './lower-pieces';

const STONE = 0x6ba596, STONE_DEEP = 0x4d8279, JADE = 0x2fc98a;
/** The river, and how far down footings are carried so none floats. */
const WATER = -1.3, FOOT = -2.6;

/** A block of the old prison: barred, arched cells under a crown of spikes. */
function cells(b: Builder, x: number, z: number, w: number, h: number, yaw: number): void {
  const at = (side: number, fwd: number): [number, number] => [x + Math.cos(yaw) * side + Math.sin(yaw) * fwd, z - Math.sin(yaw) * side + Math.cos(yaw) * fwd];
  const base = FOOT, top = base + h;
  b.box('concrete', STONE_DEEP, w, h, 2.4, { x, y: base + h / 2, z, ry: yaw, ground: WATER, fade: 7 });
  for (const [dy, t] of [[0, 0.45], [-2.6, 0.2]] as const) b.box('concrete', STONE, w + 0.6, t, 3, { x, y: top + dy, z, ry: yaw });
  b.box('plain', BRONZE, w + 0.7, 0.14, 3.1, { x, y: top - 0.3, z, ry: yaw });
  const n = Math.max(2, Math.floor(w / 3));
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * w - w / 2, [px, pz] = at(s, 0);
    b.cyl('plain', INK, 0, 0.3, 1.5, 4, { x: px, y: top + 0.9, z: pz });
    for (const face of [-1, 1]) { const [qx, qz] = at(s, face * 1.3); b.box('concrete', STONE, 0.5, h - 1, 0.35, { x: qx, y: base + h / 2 - 0.5, z: qz, ry: yaw, ground: WATER, fade: 6 }); }
    if (i === n) continue;
    const c = s + w / n / 2;
    for (const face of [-1, 1]) for (let y = top - 6; y > 1; y -= 5) {
      const win = (dx: number, dy: number, fwd: number): V => { const [qx, qz] = at(c + dx, face * fwd); return [qx, y + dy, qz]; };
      tris(b, 'plain', INK, [win(-0.7, 0, 1.22), win(0.7, 0, 1.22), win(0.7, 2, 1.22), win(-0.7, 0, 1.22), win(0.7, 2, 1.22), win(-0.7, 2, 1.22), win(-0.7, 2, 1.22), win(0.7, 2, 1.22), win(0, 2.9, 1.22)]);
      for (const k of [-0.35, 0, 0.35]) { const p = win(k, 1.2, 1.28); b.box('plain', BRONZE_DARK, 0.08, 2.5, 0.08, { x: p[0], y: p[1], z: p[2] }); }
      const sill = win(0, -0.1, 1.3);
      b.box('plain', BRONZE, 1.7, 0.18, 0.25, { x: sill[0], y: sill[1], z: sill[2], ry: yaw });
    }
  }
}

/** Columns in a row beside a run of the path, arched where two neighbours still stand. */
function colonnade(b: (z: number) => Builder, ax: number, az: number, bx: number, bz: number, y: number): void {
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 4.6)), yaw = Math.atan2(bx - ax, bz - az);
  let last = false;
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    if (outside(x, z) < 4) { last = false; continue; }
    const broken = i % 4 === 3, h = broken ? between(1.5, 4) : 6;
    column(b(z), x, y - 0.6, z, 0.55, h, STONE, broken, y - 0.6 - FOOT);
    if (!broken && last) arch(b(z), x - ((bx - ax) / n) / 2, y - 0.6 + h + 0.72, z - ((bz - az) / n) / 2, yaw + Math.PI / 2, len / n, 1.8, STONE_DEEP);
    last = !broken;
  }
}

export const grove: Region = {
  id: 'grove',
  mood: { top: 0x041014, horizon: 0x10525a, near: 14, far: 90, sun: 0xc4f6d0, power: 1.1, from: [-0.5, 1, -0.3], shade: 0x1a3850, rim: 0x5fe0b0, disc: 0x6fe3a8, size: 0.1, at: [0.25, 0.42, 1], shape: 0x06242a, river: { deep: 0x032822, bright: JADE, burn: 1.15, y: WATER } },
  ground: { top: 0x5f9488, alt: 0x52857c, side: 0x2c5a58, deep: 0x0b2224, kerb: 0x80ae9c, surface: 'tiles', depth: 8 },
  landmark() {
    const parts: THREE.BufferGeometry[] = [];
    const cyl = (t: number, b: number, h: number, n: number, x: number, y: number, z: number): void => void parts.push(new THREE.CylinderGeometry(t, b, h, n).translate(x, y, z));
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0): void => void parts.push(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z));
    // Prison towers, their arms hung with cages.
    for (const [x, z, h, r] of [[-30, 280, 140, 13], [42, 300, 100, 10], [-105, 250, 76, 9], [100, 240, 62, 8]] as const) {
      cyl(r * 0.8, r * 1.25, h, 10, x, h / 2 - 30, z);
      const top = h - 30;
      for (const [y, k] of [[top, 1.2], [top - h * 0.26, 1.15]] as const) cyl(r * k, r * 0.85 * k, 4, 10, x, y, z);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; cyl(0, r * 0.16, r * 1.5, 4, x + Math.cos(a) * r, top + r * 0.8, z + Math.sin(a) * r); }
      cyl(0, r * 0.7, r * 3, 6, x, top + r * 1.5, z);
      for (const side of [-1, 1]) {
        const ax = x + side * r * 2.4;
        box(r * 2, 1.6, 2, x + side * r * 1.5, top - 12, z, side * 0.12);
        box(0.6, 18, 0.6, ax, top - 21, z);
        cyl(0, 4, 4, 8, ax, top - 31, z);
        for (const k of [-3, -1, 1, 3]) box(0.5, 9, 0.5, ax + k, top - 37, z);
        cyl(3.8, 2, 2, 8, ax, top - 42, z);
      }
    }
    // An arcade marching between them.
    for (let i = -5; i <= 5; i++) {
      const x = i * 26 + 6;
      box(5, 50, 4, x, -2, 330);
      parts.push(new THREE.TorusGeometry(13, 2.6, 4, 10, Math.PI).translate(x + 13, 22, 330));
    }
    box(300, 5, 6, 0, 40, 330);
    return parts;
  },
  dress: {
    cypress(b, o, y, c) {
      const { x, z } = o;
      // A black cypress grown in a stone ring as wide as what stops you.
      b.cyl('concrete', STONE_DEEP, o.r * 0.95, o.r, 0.6, 10, { x, y: y + 0.3, z, ground: y });
      b.cyl('plain', BRONZE, o.r, o.r, 0.12, 10, { x, y: y + 0.58, z });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + o.x, r = i ? o.r * 0.4 : 0;
        c.stalks(z).push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, base: y + 0.3, height: i ? between(3.5, 5) : 8, thick: (o.r / 1.3) * (i ? 0.6 : 0.95), turn: a, tint: rand() });
      }
    },
    font(b, o, y) {
      const { x, z } = o;
      // A font of jade water, rimmed in bronze.
      b.cyl('glow', 0x0e6448, o.r - 0.35, o.r - 0.35, 0.06, 28, { x, y: y + 0.1, z });
      for (const [r, w] of [[0.9, 0.07], [1.7, 0.05], [2.45, 0.09]] as const) ring(b, 0x1c9a6c, x, y + 0.145, z, r, r + w, 40);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU;
        b.box('concrete', STONE, 0.95, 0.42, 0.42, { x: x + Math.sin(a) * (o.r - 0.22), y: y + 0.21, z: z + Math.cos(a) * (o.r - 0.22), ry: a, ground: y - 0.2, fade: 0.7 });
        if (i % 4 === 0) skull(b, x + Math.sin(a) * (o.r - 0.22), y + 0.4, z + Math.cos(a) * (o.r - 0.22), 0.36, a);
      }
      b.add('plain', new THREE.TorusGeometry(o.r - 0.3, 0.06, 4, 40).rotateX(Math.PI / 2), BRONZE, { x, y: y + 0.43, z });
      addLamp(x, y + 1.2, z, JADE, 7, 0.8);
    },
    rock(b, o, y) {
      toppled(b, o.x, y, o.z, o.x, o.r * 0.55, STONE);
    },
    throne(b, o, y) {
      const { x, z } = o;
      // An empty seat of bone, waiting.
      const yaw = -0.46, f: V = [Math.sin(yaw), 0, Math.cos(yaw)], r: V = [Math.cos(yaw), 0, -Math.sin(yaw)];
      const p = (side: number, up: number, fwd: number): V => [x + r[0] * side + f[0] * fwd, y + up, z + r[2] * side + f[2] * fwd];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) taper(b, 'plain', BONE, [p(sx * 0.42, 0, sz * 0.4), p(sx * 0.22, 0.25, sz * 0.2), p(sx * 0.3, 0.52, sz * 0.26)], 0.07, 0.1, 6, 5);
      b.box('plain', BONE, 0.72, 0.1, 0.66, { x, y: y + 0.55, z, ry: yaw });
      b.box('plain', 0x6e1f2c, 0.56, 0.07, 0.5, { x, y: y + 0.63, z, ry: yaw });
      for (const sx of [-1, 1]) taper(b, 'plain', BONE, [p(sx * 0.3, 0.55, -0.28), p(sx * 0.34, 1.1, -0.38), p(sx * 0.2, 1.5, -0.3), p(sx * 0.5, 1.75, -0.2)], 0.08, 0.015, 8, 5);
      for (const k of [0.9, 1.15]) taper(b, 'plain', BONE, [p(-0.3, k, -0.34), p(0, k + 0.1, -0.4), p(0.3, k, -0.34)], 0.045, 0.045, 5, 4);
      const head = p(0, 1.26, -0.36);
      skull(b, head[0], head[1], head[2], 0.32, yaw);
    },
  },
  build(level, c) {
    const at = (z: number): Builder => c.at(z);
    const arena = nodes.general;
    const inArena = (x: number, z: number, r: number): boolean => Math.hypot(x - arena.x, z - arena.z) < r;
    const tree = (x: number, z: number, height: number, thick: number): void => {
      c.stalks(z).push({ x, z, base: WATER - 0.4, height, thick, turn: between(0, TAU), tint: rand() });
    };

    // Cypress: a few near, standing clear of each other, more lost in the mist.
    scatter(26, -24, 164, 2.4, 6, (x, z) => { if (!inArena(x, z, 17)) tree(x, z, level.height(x, z) + between(5, 9), between(0.6, 0.9)); }, 34);
    scatter(60, -30, 170, 9, 24, (x, z) => tree(x, z, level.height(x, z) + between(7, 15), between(0.9, 1.5)), 48);
    // Slender columns, most of them snapped.
    scatter(46, -22, 162, 1.6, 8, (x, z, out) => {
      if (inArena(x, z, 17)) return;
      const h = level.height(x, z), whole = out > 4.5 && rand() > 0.6;
      column(at(z), x, WATER - 0.3, z, between(0.26, 0.42), h + (whole ? between(4, 7) : between(0.3, 3)) - WATER, rand() > 0.5 ? STONE : STONE_DEEP, !whole, 1.3);
    }, 34);
    scatter(24, -16, 160, 2, 9, (x, z) => { if (!inArena(x, z, 16)) toppled(at(z), x, WATER - 0.2, z, between(0, TAU), between(0.45, 0.75), STONE_DEEP); }, 36);

    for (const [a, e, side] of [['start', 'g1', -10], ['start', 'g1', 10], ['g1', 'g2', -9.5], ['g2', 'g3', 10], ['g3', 'g4', -10], ['g4', 'g5', 10.5], ['g4', 'g5', -10.5], ['general', 'g6', -9], ['general', 'g6', 9]] as const) {
      const p = beside(a, e, 0.05, side), q = beside(a, e, 0.95, side);
      colonnade(at, p.x, p.z, q.x, q.z, level.height((p.x + q.x) / 2, (p.z + q.z) / 2));
    }
    for (const [x, z, w, h, yaw] of [[-34, 20, 12, 20, 0.5], [27, 38, 9, 24, -0.3], [-38, 84, 16, 15, 1.2], [42, 118, 10, 26, -0.7], [-28, 130, 12, 22, 0.2], [24, 170, 14, 20, 0.9], [6, -26, 20, 17, 0.1], [30, 64, 12, 13, -1.4]] as const) cells(at(z), x, z, w, h, yaw);

    // Cages over the water, each from a bronze claw.
    for (const [a, e, t, side] of [['start', 'g1', 0.75, 6], ['g1', 'g2', 0.4, 6], ['g3', 'g4', 0.3, 6.5], ['g4', 'g5', 0.75, -6]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z), inward = -Math.sign(side);
      const tip: V = [p.x - Math.cos(p.yaw) * inward * -1.6, y + 6.2, p.z + Math.sin(p.yaw) * inward * -1.6];
      column(at(p.z), p.x, y - 0.5, p.z, 0.36, 5.4, STONE_DEEP, true, y - 0.5 - FOOT);
      taper(at(p.z), 'plain', BRONZE_DARK, [[p.x, y + 3.5, p.z], [p.x, y + 6.6, p.z], [(p.x + tip[0]) / 2, y + 7.2, (p.z + tip[2]) / 2], tip], 0.24, 0.07, 12, 5);
      chain(at(p.z), tip, [tip[0], y + 4.6, tip[2]], 0);
      cage(at(p.z), tip[0], y + 4.6, tip[2], 0.85);
    }

    // Spiked bronze railing along stretches of the edge.
    for (const [a, e, t0, t1, side] of [['start', 'g1', 0.28, 0.82, 3.95], ['g1', 'g2', 0.2, 0.75, -3.65], ['g2', 'g3', 0.3, 0.6, 3.45], ['g3', 'g4', 0.45, 0.85, -3.65], ['g4', 'g5', 0.2, 0.7, 3.45], ['general', 'g6', 0.55, 0.95, -3.95], ['general', 'g6', 0.55, 0.95, 3.95]] as const) {
      const p = beside(a, e, t0, side), q = beside(a, e, t1, side);
      railing(at((p.z + q.z) / 2), p.x, p.z, q.x, q.z, level.height);
    }

    // Green fire on pillars just off the path.
    for (const [a, e, t, side] of [['start', 'g1', 0.33, -4.4], ['start', 'g1', 0.82, 4.4], ['g1', 'g2', 0.5, 4.1], ['g2', 'g3', 0.5, -3.9], ['g3', 'g4', 0.55, 4.1], ['g4', 'g5', 0.55, -3.9], ['general', 'g6', 0.72, -4.4], ['general', 'g6', 0.72, 4.4]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z);
      if (outside(p.x, p.z) < 0.5) continue;
      column(at(p.z), p.x, y - 0.3, p.z, 0.32, 0.55, STONE, false, y - 0.3 - FOOT);
      brazier(at(p.z), p.x, y + 0.75, p.z, 0.95, GREEN);
    }

    // Skulls heaped on stone footings, and sconces on broken piers.
    for (const [a, e, t, side] of [['start', 'g1', 0.6, -4.8], ['g1', 'g2', 0.15, 4.6], ['g2', 'g3', 0.75, 4.6], ['g3', 'g4', 0.2, -4.8], ['g4', 'g5', 0.4, 4.6], ['general', 'g6', 0.9, -5]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z);
      if (outside(p.x, p.z) < 1) continue;
      at(p.z).cyl('concrete', STONE_DEEP, 0.85, 1.1, y - 0.35 - FOOT, 7, { x: p.x, y: (y - 0.35 + FOOT) / 2, z: p.z, ground: WATER, fade: 3 });
      skullPile(at(p.z), p.x, y - 0.4, p.z, 9);
    }
    for (const [a, e, t, side] of [['g1', 'g2', 0.72, -4.4], ['g2', 'g3', 0.2, 4.4], ['g3', 'g4', 0.82, 4.6], ['g4', 'g5', 0.15, -4.4]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z), inward = Math.sign(side);
      if (outside(p.x, p.z) < 0.8) continue;
      column(at(p.z), p.x, y - 0.4, p.z, 0.45, 3.4, STONE, true, y - 0.4 - FOOT);
      const sx = p.x + Math.cos(p.yaw) * inward * 0.6, sz = p.z - Math.sin(p.yaw) * inward * 0.6;
      at(p.z).cyl('plain', BRONZE, 0.24, 0.08, 0.3, 8, { x: sx, y: y + 1.9, z: sz });
      flame(at(p.z), sx, y + 2.05, sz, 0.7, GREEN.outer, GREEN.inner);
      addLamp(sx, y + 2.3, sz, GREEN.lamp, 5, 0.8);
    }

    // Bronze key pattern inlaid along both edges of the flags, and cracks between.
    for (const p of layout.pieces) {
      if (p.area !== 'grove' || p.kind !== 'path') continue;
      const len = Math.hypot(p.bx - p.ax, p.bz - p.az), dx = (p.bx - p.ax) / len, dz = (p.bz - p.az) / len;
      for (const side of [-1, 1]) {
        const map = (u: number, v: number): V => {
          const off = side * (p.r - 0.95 + v), x = p.ax + dx * u - dz * off, z = p.az + dz * u + dx * off;
          return [x, level.height(x, z) + 0.014, z];
        };
        for (let u = 0; u + 0.8 < len; u += 0.8) {
          const mid = map(u + 0.4, 0.25), d = outside(mid[0], mid[2]);
          // Steps and junctions break the strip.
          if (d > -0.4 || d < -1.3 || Math.abs(level.height(mid[0], mid[2]) - level.height(mid[0] + dx * 0.5, mid[2] + dz * 0.5)) > 0.06) continue;
          meander(at(mid[2]), 0xa87a36, u, u + 0.8, 0.55, map);
        }
      }
    }
    scatter(150, -6, 164, -3.4, -0.7, (x, z) => {
      let px = x, pz = z, a = between(0, TAU), w = between(0.03, 0.055);
      for (let i = 0; i < 4; i++) {
        a += between(-0.9, 0.9);
        const qx = px + Math.cos(a) * 0.4, qz = pz + Math.sin(a) * 0.4, nx = -Math.sin(a) * w, nz = Math.cos(a) * w;
        if (outside(qx, qz) > -0.4) break;
        const y = level.height(px, pz) + 0.008, v = level.height(qx, qz) + 0.008;
        quad(at(z), 'plain', 0x1f4744, [px - nx, y, pz - nz], [px + nx, y, pz + nz], [qx + nx * 0.6, v, qz + nz * 0.6], [qx - nx * 0.6, v, qz - nz * 0.6]);
        px = qx; pz = qz; w *= 0.72;
      }
    }, 30);

    // The General's court: a ringed floor, hooded guards and columns, a great arch at each door.
    const floor = arena.h + 0.016, court = at(arena.z);
    for (const [r, w, color] of [[10.55, 0.16, BRONZE], [9.45, 0.12, BRONZE], [5.1, 0.2, BRONZE], [4.6, 0.07, BRONZE_DARK], [1.5, 0.18, BRONZE]] as const) ring(court, color, arena.x, floor, arena.z, r, r + w, 72);
    const around = (a: number, r: number): V => [arena.x + Math.sin(a) * r, floor, arena.z + Math.cos(a) * r];
    meander(court, BRONZE, 0, TAU * 10, 0.72, (u, v) => around(u / 10, 9.65 + v));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      tris(court, 'plain', i % 2 ? BRONZE_DARK : BRONZE, [around(a - 0.16, 1.75), around(a, i % 2 ? 3.6 : 4.55), around(a + 0.16, 1.75)]);
    }
    const doors = (['g5', 'g6'] as const).map((n) => Math.atan2(nodes[n].x - arena.x, nodes[n].z - arena.z));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + 0.05;
      if (doors.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < 0.5)) continue;
      const statue = i % 2 === 0, r = statue ? 13.6 : 14.2, x = arena.x + Math.sin(a) * r, z = arena.z + Math.cos(a) * r;
      if (outside(x, z) < 0.9) continue;
      if (statue) {
        at(z).cyl('concrete', STONE_DEEP, 0.95, 1.15, arena.h - 0.4 - FOOT, 6, { x, y: (arena.h - 0.4 + FOOT) / 2, z, ground: WATER, fade: 4 });
        guard(at(z), x, arena.h - 0.4, z, 1.15, a + Math.PI, 0x44706e);
      } else column(at(z), x, arena.h - 0.4, z, 0.6, i % 6 === 1 ? 2.8 : 6.4, STONE, i % 6 === 1, arena.h - 0.4 - FOOT);
      if (i % 4 === 0) addLamp(arena.x + Math.sin(a) * 11.5, arena.h + 1.4, arena.z + Math.cos(a) * 11.5, GREEN.lamp, 6, 0.7);
    }
    for (const a of doors) {
      const x = arena.x + Math.sin(a) * 12.6, z = arena.z + Math.cos(a) * 12.6, side: [number, number] = [Math.cos(a) * 5.6, -Math.sin(a) * 5.6];
      for (const k of [-1, 1]) column(at(z), x + side[0] * k, arena.h - 0.3, z + side[1] * k, 0.6, 6, STONE, false, arena.h - 0.3 - FOOT);
      arch(at(z), x, arena.h + 6.4, z, a, 11.2, 2.6, STONE_DEEP);
      for (const k of [-1, 1]) chain(at(z), [x + side[0] * k * 0.9, arena.h + 6.3, z + side[1] * k * 0.9], [x + side[0] * k * 0.28, arena.h + 7.4, z + side[1] * k * 0.28], 1.4);
    }
  },
};
