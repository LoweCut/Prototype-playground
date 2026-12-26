import * as THREE from 'three';
import { nodes, outside } from '../../../sim/level';
import type { Put, Builder } from '../kit';
import { beside, between, rand, scatter, TAU, type Region } from '../common';
import { lantern, head, rock, slots, door, archway } from '../pieces';

function headlessStatue(b: Builder, x: number, y: number, z: number, s: number, yaw: number, color: number): void {
  const put = (dy: number, out = 0, side = 0, more: Put = {}): Put => ({ x: x + (Math.sin(yaw) * out + Math.cos(yaw) * side) * s, y: y + dy * s, z: z + (Math.cos(yaw) * out - Math.sin(yaw) * side) * s, ry: yaw, ground: y, fade: s * 2, ...more });
  b.box('concrete', color, 1.6 * s, 0.6 * s, 1.4 * s, put(0.3));
  b.ball('concrete', color, 0.72 * s, 1, put(0.8, 0.12, 0, { sy: 0.36, sz: 0.85 }));      // crossed legs
  b.cyl('concrete', color, 0.5 * s, 0.34 * s, 0.95 * s, 7, put(1.42, -0.08));
  b.ball('concrete', color, 0.55 * s, 1, put(1.86, -0.08, 0, { sy: 0.45, sz: 0.62 }));     // shoulders
  for (const side of [-0.52, 0.52]) b.box('concrete', color, 0.2 * s, 0.85 * s, 0.24 * s, put(1.38, 0.05, side, { rz: side * 0.3 }));
  b.box('concrete', color, 0.46 * s, 0.16 * s, 0.3 * s, put(1.02, 0.46));                  // folded hands
  b.cyl('concrete', color, 0.13 * s, 0.17 * s, 0.2 * s, 6, put(2.18, -0.08, 0, { rz: 0.2 }));
}

function deadTree(b: Builder, x: number, y: number, z: number, s: number): void {
  const color = 0x1c1619;
  b.cyl('planks', color, 0.12 * s, 0.34 * s, 4 * s, 5, { x, y: y + 2 * s, z, rz: between(-0.1, 0.1) });
  for (let i = 0; i < 5; i++) {
    const a = between(0, TAU), tilt = between(0.6, 1.2), len = between(1.2, 2.4) * s, h = y + between(2.2, 4.2) * s;
    b.cyl('planks', color, 0.02 * s, 0.1 * s, len, 4, { x: x + Math.sin(a) * Math.sin(tilt) * len / 2, y: h + Math.cos(tilt) * len / 2, z: z + Math.cos(a) * Math.sin(tilt) * len / 2, ry: a, rx: tilt });
  }
}

export const temple: Region = {
  id: 'temple',
  mood: { top: 0x0a2438, horizon: 0x3f9a94, near: 14, far: 110, sun: 0xfff0b8, power: 1.15, from: [0.5, 0.85, -0.45], shade: 0x23405e, rim: 0xffe08a, disc: 0xfff2c0, size: 0.15, at: [-0.15, 0.3, 1], shape: 0x175058, river: null },
  ground: { top: 0x6fae78, alt: 0x5a9a74, side: 0xc4bda0, deep: 0x1c4a50, kerb: 0xe8dcb8, surface: 'earth', depth: 26 },
  landmark() {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const cyl = (t: number, b: number, h: number, n: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(t, b, h, n).translate(x, y, z);
    const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, 0.5).translate(x, y, z);

    // Temple: the black ridge of roofs and broken columns in front of the ember sun.
    const ridge: THREE.BufferGeometry[] = [box(700, 40, 4, 0, -26, 300)];
    for (const [x, w, h] of [[-150, 26, 44], [-112, 9, 66], [-78, 40, 22], [-30, 8, 34], [34, 34, 18], [66, 10, 58], [108, 46, 30], [160, 14, 70]] as const) {
      ridge.push(box(w, h, 4, x, h / 2 - 8, 300));
      if (w > 20) ridge.push(box(w * 1.5, 4, 4, x, h - 6, 300), box(w * 1.1, 4, 4, x, h + 3, 300), box(w * 0.5, 7, 4, x, h - 1, 300));
      else ridge.push(box(w * 1.8, 4, 4, x, h - 8, 300, 0, 0.18));
    }
    return ridge.map((g) => g.scale(1, 1.3, 1).translate(0, 6, 0));

  },
  dress: {
    pillar(b, o, y, c) {
      const { x, z } = o;
      b.box('concrete', 0x6a5d58, o.hw * 2, 0.5, o.hd * 2, { x, y: y + 0.25, z, ry: o.yaw });
      b.cyl('planks', 0x5a3a32, 0.38, 0.46, 7, 8, { x, y: y + 3.6, z, ground: y, fade: 2.5 });
      b.box('planks', 0x2e2422, 1.5, 0.3, 0.55, { x, y: y + 7.2, z, ry: o.yaw, rz: 0.12 });
    },
    statue(b, o, y, c) {
      const { x, z } = o;
      headlessStatue(b, x, y, z, 1, -1.7, 0x756a66);
    },
    stele(b, o, y, c) {
      const { x, z } = o;
      b.box('concrete', 0x655b58, 0.9, 0.3, 0.7, { x, y: y + 0.15, z });
      b.box('concrete', 0x857a75, 0.7, 1.7, 0.2, { x, y: y + 1.1, z, ry: 0.3, rz: -0.07, ground: y });
    },
  },
  build(level, c) {
    // Columns that no longer hold anything, along both edges and leaning.
    const runs = [['s5', 't1'], ['t1', 't2'], ['t2', 't3'], ['t3', 'abbot'], ['abbot', 't4']] as const;
    for (const [a, e] of runs) for (const t of [0.3, 0.62, 0.9]) for (const side of [-1, 1]) {
      const p = beside(a, e, t, side * between(4.6, 6));
      if (outside(p.x, p.z) < 0.7) continue;
      const y = level.height(p.x, p.z), h = between(3, 9), b = c.at(p.z);
      const tilt = rand() > 0.6 ? between(-0.22, 0.22) : 0;
      b.box('concrete', 0x4a4340, 1.3, 24, 1.3, { x: p.x, y: y - 12.3, z: p.z, ry: p.yaw });
      b.cyl('planks', 0x523630, 0.36, 0.44, h, 7, { x: p.x, y: y + h / 2 - 0.3, z: p.z, rz: tilt, ground: y - 0.5, fade: 3 });
      if (rand() > 0.55) b.box('planks', 0x2a201f, 2.2, 0.34, 0.4, { x: p.x, y: y + h - 0.1, z: p.z, ry: p.yaw, rz: tilt * 2 });
    }
    // Broken walls and headless guardians beyond.
    for (const [a, e, t, side, s] of [['s5', 't1', 0.6, -11, 2.4], ['t1', 't2', 0.3, 13, 1.8], ['t2', 't3', 0.55, -9, 2], ['t3', 'abbot', 0.4, 11, 3.2], ['abbot', 't4', 0.8, -12, 2.6]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z);
      c.at(p.z).box('concrete', 0x3f3636, 3 * s, 30, 3 * s, { x: p.x, y: y - 15.4, z: p.z, ry: p.yaw });
      headlessStatue(c.at(p.z), p.x, y - 0.4, p.z, s, Math.atan2(nodes[a].x - p.x, nodes[a].z - p.z), 0x5c5050);
    }
    for (let i = 0; i < 26; i++) {
      const z = 280 + i * 4.4, x = (i % 2 ? 36 : -20) + between(-6, 8) + (z > 355 ? -14 : 0);
      if (outside(x, z) < 5) continue;
      const h = between(8, 20), y = level.height(x, z), b = c.at(z), yaw = between(-0.4, 0.4) + Math.PI / 2;
      const w = between(5, 10);
      b.box('concrete', 0x3a3033, w, h + 24, 1.2, { x, y: y + h / 2 - 16, z, ry: yaw });
      slots(b, x, y + h - 6, z, w, 1.2, yaw, 0x191218, 0x4a3d40);
      b.box('planks', 0x1f181c, w + 2, 0.5, 2.4, { x, y: y + h - 3.4, z, ry: yaw, rz: between(-0.25, 0.25) });
    }
    for (const [x, z] of [[-10, 291], [15, 297], [12, 326], [34, 330], [12, 344], [-9, 356], [26, 372], [-8, 388]] as const) {
      if (outside(x, z) < 0.8) continue;
      const y = level.height(x, z);
      c.at(z).box('concrete', 0x3d3434, 2, 20, 2, { x, y: y - 10.6, z });
      deadTree(c.at(z), x, y - 0.6, z, between(1, 1.5));
    }
    // Doors that have come loose and float.
    for (const [x, dy, z, yaw] of [[-8, 4, 318, 0.9], [33, 7, 299, -1.2], [36, 5, 358, -2], [-12, 9, 372, 1.4], [15, 12, 396, 0.2]] as const) door(c.at(z), x, level.height(x, z) + dy, z, yaw, 0x6b5e58, 0x4a2f2c, 1.3);
    // Low embers along the way.
    scatter(46, 284, 396, -0.35, 0.1, (x, z) => {
      const y = level.height(x, z);
      c.at(z).box('glow', 0xc2571f, 0.09, 0.06, 0.09, { x, y: y + 0.04, z, ry: x });
      c.at(z).ball('earth', 0x241c1d, between(0.15, 0.4), 0, { x: x + 0.15, y, z: z + 0.1, sy: 0.45 });
    }, 40);
    for (const [a, e, t, side] of [['s5', 't1', 0.45, 3], ['t1', 't2', 0.55, -3], ['t2', 't3', 0.5, 3], ['t3', 'abbot', 0.3, -3], ['abbot', 't4', 0.7, 2.7]] as const) {
      const p = beside(a, e, t, side);
      lantern(c.at(p.z), p.x, level.height(p.x, p.z), p.z, p.yaw, 0x6b5e58);
    }
    const g1 = beside('s5', 't1', 0.42, 0);
    archway(c.at(g1.z), g1.x, level.height(g1.x, g1.z), g1.z, g1.yaw, 8.2, 6.4, 0x6e3b32);

    // The Abbot's court: a ring of seated-height pillars and a great incense vat behind.
    const a = nodes.abbot;
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * TAU + 0.22, x = a.x + Math.sin(t) * 14, z = a.z + Math.cos(t) * 14;
      if (outside(x, z) < 0.8) continue;
      const b = c.at(z);
      b.box('concrete', 0x453b3b, 1.6, 20, 1.6, { x, y: a.h - 10.4, z, ry: t });
      b.box('concrete', 0x655855, 1, i % 4 === 1 ? 5.5 : 2.6, 1, { x, y: a.h + (i % 4 === 1 ? 2.2 : 0.8), z, ry: t });
      b.box('glow', 0xd96a28, 0.4, 0.14, 0.4, { x, y: a.h + (i % 4 === 1 ? 5 : 2.15), z, ry: t });
    }
  },
};
