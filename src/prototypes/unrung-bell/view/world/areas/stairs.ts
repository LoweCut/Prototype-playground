import * as THREE from 'three';
import { nodes, outside } from '../../../sim/level';
import type { Put, Builder } from '../kit';
import { beside, between, rand, scatter, TAU, type Region } from '../common';
import { lantern, head, rock, slots, door, archway } from '../pieces';

function flags(b: Builder, ax: number, az: number, bx: number, bz: number, y: number): void {
  const colours = [0x52607e, 0x8d7a63, 0xe9e6e0, 0x5f7360, 0x8a5560];
  const n = 20, dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  for (const [x, z] of [[ax, az], [bx, bz]] as const) b.cyl('planks', 0x3b3330, 0.09, 0.13, 7.4, 5, { x, y: y + 3.5, z });
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, sag = 1.1 * 4 * k * (1 - k);
    const x = ax + dx * k, z = az + dz * k, h = y + 7 - sag;
    b.box('plain', 0x2f2a2c, 0.02, 0.02, len / n + 0.05, { x, y: h, z, ry: yaw });
    if (i % 2 === 0 || rand() > 0.4) b.box('plain', colours[i % colours.length]!, 0.03, 0.42, 0.3, { x, y: h - 0.23, z, ry: yaw, rx: between(-0.2, 0.2) });
  }
}

function pine(b: Builder, x: number, y: number, z: number, s: number): void {
  b.cyl('planks', 0x3b302c, 0.14 * s, 0.24 * s, 2.4 * s, 5, { x, y: y + 1.2 * s, z });
  for (let i = 0; i < 4; i++) {
    b.cyl('plain', 0x2f3a4a, 0, (1.6 - i * 0.3) * s, 1.1 * s, 7, { x, y: y + (1.9 + i * 0.75) * s, z, ry: i });
    b.cyl('plain', 0xdfe5f0, 0, (0.8 - i * 0.13) * s, 0.42 * s, 7, { x, y: y + (2.33 + i * 0.75) * s, z, ry: i });
  }
}

export const stairs: Region = {
  id: 'stairs',
  mood: { top: 0x140508, horizon: 0x6e1d14, near: 14, far: 110, sun: 0xffc08a, power: 1.05, from: [0.7, 0.9, -0.4], shade: 0x4a1c34, rim: 0xff8a3a, disc: 0xffb050, size: 0.07, at: [-0.55, 0.5, 1], shape: 0x250a10, river: { deep: 0x7a1503, bright: 0xffa028, burn: 1.7, y: 0 } },
  ground: { top: 0x8a6660, alt: 0x755350, side: 0x4a3034, deep: 0x5a1a10, kerb: 0xa8806c, surface: 'concrete', depth: 34 },
  landmark() {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const cyl = (t: number, b: number, h: number, n: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(t, b, h, n).translate(x, y, z);
    const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, 0.5).translate(x, y, z);

    // Stairs: a stone head as big as a hill, eyes shut, and a doorway standing in the sky.
    const hx = 45, hz = 270;
    return [
      ball(46, hx, 34, hz + 8, 0.86, 1.12), ball(20, hx, 90, hz + 8), ball(9, hx, 112, hz + 8),
      box(5, 30, 4, hx - 3, 30, hz - 18), box(22, 3, 4, hx - 17, 44, hz - 18, 0, 0.1), box(22, 3, 4, hx + 14, 44, hz - 18, 0, -0.1), box(20, 3, 4, hx - 2, 9, hz - 18),
      box(8, 44, 5, hx - 44, 26, hz), box(8, 44, 5, hx + 44, 26, hz), box(96, 14, 10, hx, -16, hz),
      box(9, 80, 9, -116, 50, 270), box(9, 80, 9, -78, 50, 270), box(56, 10, 10, -97, 94, 270),
    ].map((g) => g.scale(1, 1.25, 1).translate(0, 26, 0));

  },
  dress: {
    head(b, o, y, c) {
      const { x, z } = o;
      head(b, x, y + 0.2, z, 1.45, 1.75, 0x9aa1b5, 0.05);
      for (let i = 0; i < 7; i++) rock(b, x + Math.cos(i * 0.9) * 1.1, y - 0.15, z + Math.sin(i * 0.9) * 1.1, 0.4, 0x7a8196);
    },
    slab(b, o, y, c) {
      const { x, z } = o;
      b.box('concrete', 0x6f778b, 1.2, 3.4, 0.7, { x, y: y + 1.5, z, ry: 0.5, rz: 0.08, ground: y });
      b.box('plain', 0xeef1f6, 1.25, 0.14, 0.75, { x: x - 0.14, y: y + 3.24, z, ry: 0.5, rz: 0.08 });
    },
    vending(b, o, y, c) {
      const { x, z } = o;
      const put = (dx: number, dy: number, dz: number): Put => ({ x: x + Math.cos(o.yaw) * dx + Math.sin(o.yaw) * dz, y: y + dy, z: z - Math.sin(o.yaw) * dx + Math.cos(o.yaw) * dz, ry: o.yaw });
      b.box('plain', 0x39405a, 1.3, 2.3, 0.8, put(0, 1.15, 0));
      b.box('glow', 0xf4f0f6, 0.86, 1.5, 0.06, put(-0.14, 1.4, 0.4));
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) b.box('glow', [0xc9788c, 0x8d92d6, 0xd9a066, 0x8fae7c][(row + i) % 4]!, 0.12, 0.26, 0.04, put(-0.45 + i * 0.21, 0.92 + row * 0.46, 0.44));
      b.box('plain', 0x14151f, 0.8, 0.24, 0.06, put(-0.14, 0.35, 0.4));
      b.box('glow', 0xc9788c, 1.2, 0.14, 0.06, put(0, 2.17, 0.4));
      b.box('plain', 0xeef1f6, 1.42, 0.2, 0.92, put(0, 2.38, 0));
    },
  },
  build(level, c) {
    // Brutalist slabs rising out of the void, snow on their shoulders.
    for (let i = 0; i < 34; i++) {
      const z = 170 + i * 3.5 + between(-3, 3), side = i % 2 ? 1 : -1;
      const x = -9 + side * between(24, 44), y = level.height(-9, Math.min(z, 275));
      if (outside(x, z) < 7) continue;
      const w = between(3, 9), d = between(2, 5), top = y + between(-4, 18), yaw = between(-0.5, 0.5);
      c.at(z).box('concrete', 0x737c93, w, 60, d, { x, y: top - 30, z, ry: yaw, ground: top - 46, fade: 40 });
      c.at(z).box('plain', 0xe8ecf4, w + 0.1, 0.4, d + 0.1, { x, y: top + 0.1, z, ry: yaw });
      slots(c.at(z), x, top - 2.5, z, w, d, yaw, 0x3d4560, 0x9aa2b8);
    }
    head(c.at(196), 10, 7, 190, 5.5, -1.2, 0x8b92a6, -0.25);
    head(c.at(235), -36, 16, 228, 7, 1.9, 0x848ca1, 0.3);
    head(c.at(268), 17, 26, 262, 6, -2.2, 0x8b92a6, -0.15);

    for (const [a, e, t] of [['s1', 's2', 0.2], ['s2', 's3', 0.14], ['s3', 's4', 0.82], ['s4', 's5', 0.35], ['s4', 's5', 0.78]] as const) {
      const l = beside(a, e, t, -4.2), r = beside(a, e, t, 4.2);
      flags(c.at(l.z), l.x, l.z, r.x, r.z, level.height((l.x + r.x) / 2, (l.z + r.z) / 2));
    }
    for (const [a, e, t, side] of [['g6', 's1', 0.5, 3], ['s1', 's2', 0.78, -3], ['s2', 's3', 0.75, 3], ['s3', 's4', 0.3, -3], ['s4', 's5', 0.6, 3]] as const) {
      const p = beside(a, e, t, side);
      lantern(c.at(p.z), p.x, level.height(p.x, p.z), p.z, p.yaw, 0x6d758a, rand() > 0.5);
    }
    // A pine clinging on at each landing, on a rock shelf off the edge; snow drifted against the kerb.
    for (const [n, dx, dz] of [['s2', -5, 7], ['s3', -10, 3], ['s4', 2, 10], ['s5', 9.5, -1]] as const) {
      const p = nodes[n], x = p.x + dx, z = p.z + dz;
      c.at(z).box('concrete', 0x5d6474, 3, 16, 3, { x, y: p.h - 8.8, z, ry: 0.7 });
      pine(c.at(z), x, p.h - 0.8, z, 1.1);
    }
    scatter(90, 168, 280, -0.3, -0.05, (x, z) => c.at(z).ball('plain', 0xeef1f6, between(0.2, 0.55), 0, { x, y: level.height(x, z) - 0.05, z, sy: 0.3, ry: x }), 34);
    // Doorways hung in the void.
    door(c.at(206), 9, 16, 206, 2.4, 0x6d758a, 0x9a8f88, 1.6);
    door(c.at(258), -31, 34, 262, 0.8, 0x6d758a, 0x8a93a8, 1.3);
  },
};
