import * as THREE from 'three';
import { nodes, outside } from '../../../sim/level';
import type { Put, Builder } from '../kit';
import { beside, between, rand, scatter, TAU, type Region } from '../common';
import { lantern, head, rock, slots, door, archway } from '../pieces';

export const grove: Region = {
  id: 'grove',
  mood: { top: 0x04100f, horizon: 0x0f4a43, near: 12, far: 85, sun: 0xb8f2c4, power: 1.05, from: [-0.5, 1, -0.3], shade: 0x1c3a4a, rim: 0x5fe0b0, disc: 0x6fe3a8, size: 0.1, at: [0.25, 0.42, 1], shape: 0x062420, river: { deep: 0x032a24, bright: 0x2fc98a, burn: 1.1, y: -1.3 } },
  ground: { top: 0x5d8a78, alt: 0x4b7568, side: 0x2d4f4a, deep: 0x0b1f1e, kerb: 0x86a892, surface: 'tiles', depth: 8 },
  landmark() {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const cyl = (t: number, b: number, h: number, n: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(t, b, h, n).translate(x, y, z);
    const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, 0.5).translate(x, y, z);

    // Grove: a pagoda taller than anything has a right to be.
    const pagoda: THREE.BufferGeometry[] = [];
    let y = -30;
    for (let i = 0; i < 7; i++) {
      const w = 40 - i * 4;
      pagoda.push(cyl(w * 0.42, w * 0.42, 15, 8, -24, y + 7.5, 280), cyl(w * 0.34, w * 0.78, 4.5, 8, -24, y + 17, 280));
      y += 19;
    }
    pagoda.push(cyl(0.4, 2.2, 26, 6, -24, y + 13, 280), ball(4, -24, y + 8, 280));
    return pagoda.map((g) => g.scale(1, 1.3, 1).translate(0, 8, 0));

  },
  dress: {
    bamboo(b, o, y, c) {
      const { x, z } = o;
      for (let i = 0; i < 9; i++) {
        const a = between(0, TAU), r = o.r * 0.75 * Math.sqrt(rand());
        c.stalks(z).push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, base: y - 0.2, height: between(7, 12), thick: between(0.8, 1.1), turn: a, tint: rand() });
      }
      rock(b, x, y - 0.3, z, o.r * 0.7, 0x5c6450);
    },
    pool(b, o, y, c) {
      const { x, z } = o;
      b.cyl('plain', 0x2e4440, o.r - 0.25, o.r - 0.25, 0.06, 18, { x, y: y + 0.03, z });
      b.cyl('plain', 0x5f7a70, o.r * 0.45, o.r * 0.45, 0.07, 14, { x: x - 0.7, y: y + 0.031, z: z + 0.4 });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        rock(b, x + Math.cos(a) * (o.r - 0.2), y - 0.08, z + Math.sin(a) * (o.r - 0.2), between(0.24, 0.4), 0x80877a);
      }
      for (let i = 0; i < 9; i++) b.cyl('plain', 0x6e8f4e, between(0.15, 0.4), 0.2, 0.04, 7, { x: x + between(-2, 2), y: y + 0.09, z: z + between(-2, 2) });
    },
    rock(b, o, y, c) {
      const { x, z } = o;
      rock(b, x, y, z, o.r, 0x8a8f85);
    },
    chair(b, o, y, c) {
      const { x, z } = o;
      // The red plastic chair. Nobody brought it.
      const red = 0xb52f27, put = (dx: number, dy: number, dz: number): Put => ({ x: x + dx * 0.9 - dz * 0.45, y: y + dy, z: z + dz * 0.9 + dx * 0.45, ry: -0.46 });
      for (const sx of [-0.24, 0.24]) for (const sz of [-0.24, 0.24]) b.box('plain', red, 0.07, 0.5, 0.07, put(sx, 0.25, sz));
      b.box('plain', red, 0.6, 0.07, 0.6, put(0, 0.52, 0));
      for (const sx of [-0.25, 0.25]) b.box('plain', red, 0.07, 0.55, 0.07, put(sx, 0.82, -0.27));
      for (const dy of [0.86, 1.05]) b.box('plain', red, 0.58, 0.14, 0.05, put(0, dy, -0.28));
    },
  },
  build(level, c) {
    // Bamboo: a thick wall just past the edge, thinning into the water.
    const stalk = (x: number, z: number): void => {
      const h = level.height(x, z);
      c.stalks(z).push({ x, z, base: -2, height: h + between(8, 16), thick: between(0.7, 1.25), turn: between(0, TAU), tint: rand() });
    };
    const arena = nodes.general;
    scatter(400, -24, 164, 0.9, 4.5, (x, z) => { if (Math.hypot(x - arena.x, z - arena.z) > 15.5 || rand() > 0.6) stalk(x, z); }, 40);
    scatter(300, -30, 168, 4.5, 17, stalk, 48);
    scatter(70, -10, 160, 0.3, 1.6, (x, z) => rock(c.at(z), x, level.height(x, z) - 0.55, z, between(0.35, 0.9), 0x6f7862), 34);
    scatter(120, -14, 160, 0.5, 6, (x, z) => {
      const y = Math.max(-1.3, level.height(x, z) - 3);
      for (let i = 0; i < 4; i++) c.at(z).cyl('plain', 0x6e8f4e, 0, 0.09, between(0.8, 1.8), 3, { x: x + between(-0.4, 0.4), y: y + 0.6, z: z + between(-0.4, 0.4), rz: between(-0.3, 0.3) });
    }, 36);

    // The path is half flooded: still, pale sheets lying in the ruts.
    scatter(70, 6, 116, -3, -0.9, (x, z) => {
      const y = level.height(x, z);
      if (Math.abs(level.height(x, z + 1.2) - y) > 0.01 || Math.abs(level.height(x, z - 1.2) - y) > 0.01) return;
      const sx = between(0.35, 1), sz = between(0.25, 0.6), ry = between(0, TAU);
      c.at(z).cyl('plain', 0x465446, 1, 1, 0.02, 11, { x, y: y + 0.008, z, sx: sx * 1.15, sz: sz * 1.15, ry });
      c.at(z).cyl('plain', 0x627c70, 1, 1, 0.02, 11, { x, y: y + 0.016, z, sx, sz, ry });
    }, 30);

    // The red doorframe, standing alone by the first bend.
    const d = beside('g1', 'g2', 0.45, 1.9);
    const dy = level.height(d.x, d.z), b = c.at(d.z);
    for (const k of [-0.85, 0.85]) b.box('planks', 0x9c3b2e, 0.2, 3, 0.22, { x: d.x + Math.cos(d.yaw + 0.4) * k, y: dy + 1.5, z: d.z - Math.sin(d.yaw + 0.4) * k, ry: d.yaw + 0.4, ground: dy });
    b.box('planks', 0x9c3b2e, 2.3, 0.22, 0.28, { x: d.x, y: dy + 3.08, z: d.z, ry: d.yaw + 0.4 });

    for (const [a, e, t, side] of [['start', 'g1', 0.55, -3], ['g1', 'g2', 0.9, -2.8], ['g2', 'g3', 0.55, 2.6], ['g3', 'g4', 0.45, -2.8], ['g4', 'g5', 0.6, 2.6], ['general', 'g6', 0.75, -3], ['general', 'g6', 0.75, 3]] as const) {
      const p = beside(a, e, t, side);
      lantern(c.at(p.z), p.x, level.height(p.x, p.z), p.z, p.yaw, 0x8a8f7c, rand() > 0.35);
    }

    // Concrete walls standing out of the water, far enough to be shapes in the mist.
    for (const [x, z, w, h, yaw] of [[-34, 20, 12, 22, 0.5], [26, 38, 5, 30, -0.3], [-38, 84, 16, 16, 1.2], [42, 118, 9, 34, -0.7], [-26, 128, 6, 26, 0.2], [20, 172, 14, 24, 0.9], [8, -24, 20, 18, 0.1]] as const) {
      c.at(z).box('concrete', 0x8c9a8c, w, h, 2.4, { x, y: h / 2 - 3, z, ry: yaw, ground: -1.3, fade: 9 });
    }
    // A giant head sleeping in the water.
    head(c.at(62), 24, -1.6, 60, 4.4, -1.9, 0x8d998b, 0.35);
    head(c.at(14), -20, -1.8, 12, 2.6, 1.3, 0x879385, -0.25);

    // The General's ground: a moon gate in, standing stones and torn banners round it.
    for (const [from, k] of [['g5', 1], ['g6', 1]] as const) {
      const p = nodes[from], len = Math.hypot(p.x - arena.x, p.z - arena.z), dx = (p.x - arena.x) / len, dz = (p.z - arena.z) / len;
      const x = arena.x + dx * 12.3 * k, z = arena.z + dz * 12.3 * k, y = level.height(x, z), yaw = Math.atan2(dx, dz), bb = c.at(z);
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 1.5 - Math.PI * 0.25;
        bb.box('concrete', 0x9aa092, 0.8, 1.55, 0.9, { x: x + Math.cos(yaw) * Math.cos(a) * 4.55, y: y + 2.7 + Math.sin(a) * 4.55, z: z - Math.sin(yaw) * Math.cos(a) * 4.55, ry: yaw, rz: a });
      }
      for (const side of [-1, 1]) bb.box('concrete', 0x8a8f85, 4, 3.2, 0.9, { x: x + Math.cos(yaw) * side * 6.6, y: y + 1, z: z - Math.sin(yaw) * side * 6.6, ry: yaw, ground: y - 0.5 });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.2, x = arena.x + Math.sin(a) * 13.4, z = arena.z + Math.cos(a) * 13.4;
      if (outside(x, z) < 0.6) continue;
      const bb = c.at(z), h = between(2.2, 4.6);
      bb.box('concrete', 0x858d7e, 1.1, h + 4, 0.55, { x, y: arena.h + h / 2 - 2.4, z, ry: a, rz: between(-0.08, 0.08), ground: arena.h - 1 });
      if (i % 3 === 0) {
        bb.cyl('planks', 0x352c28, 0.06, 0.08, 6, 4, { x: x * 0.98 + arena.x * 0.02, y: arena.h + 2.4, z: z * 0.98 + arena.z * 0.02 });
        bb.box('plain', 0x7d4038, 0.9, 2, 0.04, { x: x * 0.98 + arena.x * 0.02, y: arena.h + 4.2, z: z * 0.98 + arena.z * 0.02, ry: a });
      }
    }
  },
};
