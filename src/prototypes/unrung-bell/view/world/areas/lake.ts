import * as THREE from 'three';
import { nodes, outside } from '../../../sim/level';
import type { Put, Builder } from '../kit';
import { beside, between, rand, scatter, TAU, type Region } from '../common';
import { lantern, head, rock, slots, door, archway } from '../pieces';

export const lake: Region = {
  id: 'lake',
  mood: { top: 0x08040e, horizon: 0x3a0f2c, near: 30, far: 190, sun: 0xffd9a8, power: 1.05, from: [-0.45, 0.8, -0.5], shade: 0x35183f, rim: 0xd99a4a, disc: 0xf0c070, size: 0.2, at: [0.12, 0.36, 1], shape: 0x1a0818, river: { deep: 0x26040f, bright: 0x9c1230, burn: 0.8, y: 41.4 } },
  ground: { top: 0x6e5a78, alt: 0x5c4a68, side: 0x40304c, deep: 0x16081a, kerb: 0xc89a50, surface: 'tiles', depth: 3 },
  landmark() {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const cyl = (t: number, b: number, h: number, n: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(t, b, h, n).translate(x, y, z);
    const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, 0.5).translate(x, y, z);

    // Lake: clocks and bells hung on threads from nowhere.
    const hung: THREE.BufferGeometry[] = [];
    const clockAt = (x: number, yy: number, z: number, r: number, hour: number): void => {
      hung.push(new THREE.RingGeometry(r * 0.84, r, 20).translate(x, yy, z), new THREE.RingGeometry(0.01, r * 0.08, 8).translate(x, yy, z));
      for (let i = 0; i < 12; i++) hung.push(box(r * 0.05, r * 0.14, 0.2, 0, r * 0.7, 0).rotateZ((i * Math.PI) / 6).translate(x, yy, z));
      for (const [len, turn] of [[0.45, hour], [0.68, hour * 5.3]] as const) hung.push(box(r * 0.07, r * len, 0.2, 0, (r * len) / 2, 0).rotateZ(turn).translate(x, yy, z));
      hung.push(box(0.35, 200, 0.2, x, yy + r + 100, z));
    };
    const bellAt = (x: number, yy: number, z: number, s: number): void => {
      hung.push(cyl(s * 0.55, s * 0.8, s * 1.4, 10, x, yy, z), ball(s * 0.55, x, yy + s * 0.7, z), cyl(s * 0.95, s * 0.95, s * 0.14, 10, x, yy - s * 0.72, z), box(0.35, 200, 0.2, x, yy + s + 100, z));
    };
    clockAt(-78, 66, 190, 17, 1.1); clockAt(-128, 34, 200, 9, 3.9); clockAt(100, 80, 210, 13, 5.2); clockAt(58, 38, 230, 6, 2.2);
    bellAt(-42, 40, 220, 7); bellAt(76, 46, 180, 10); bellAt(128, 30, 190, 6);
    for (const [x, w, h] of [[-190, 80, 16], [-110, 60, 9], [130, 90, 22], [200, 60, 12]] as const) hung.push(new THREE.ConeGeometry(w / 2, h, 5).translate(x, h / 2 - 4, 280));
    return hung.map((g) => g.scale(1, 1, 1).translate(0, 0, 0));
  },
  dress: {
    door(b, o, y, c) {
      const { x, z } = o;
      door(b, x, y, z, o.yaw, 0x8a8f9a, 0xa9a6a0);
    },
    signal(b, o, y, c) {
      const { x, z } = o;
      b.cyl('plain', 0x1a1d2a, 0.09, 0.12, 3.8, 6, { x, y: y + 1.9, z });
      b.box('plain', 0x11131d, 0.55, 1.1, 0.35, { x, y: y + 3.9, z });
      b.ball('glow', 0xe0903a, 0.14, 1, { x, y: y + 4.15, z: z - 0.19 });
      b.ball('plain', 0x23262f, 0.14, 1, { x, y: y + 3.65, z: z - 0.19 });
      for (let i = 0; i < 3; i++) b.box('plain', i % 2 ? 0x1a1d2a : 0xc9ccd6, 0.26, 0.4, 0.26, { x, y: y + 0.2 + i * 0.4, z });
    },
  },
  build(level, c) {
    // White posts along the causeway, their feet in the black water.
    const runs = [['t4', 'l1'], ['l1', 'l2'], ['l2', 'belleater'], ['belleater', 'bell']] as const;
    for (const [a, e] of runs) for (let t = 0.12; t < 1; t += 0.19) for (const side of [-1, 1]) {
      const p = beside(a, e, t, side * 3.55);
      const d = outside(p.x, p.z);
      if (d < 0.2 || d > 1) continue;
      c.at(p.z).box('concrete', 0xd4d6de, 0.3, 1.9, 0.3, { x: p.x, y: level.height(p.x, p.z) - 0.25, z: p.z, ry: p.yaw });
      c.at(p.z).box('concrete', 0xd4d6de, 0.42, 0.14, 0.42, { x: p.x, y: level.height(p.x, p.z) + 0.77, z: p.z, ry: p.yaw });
    }
    for (const [a, e, t, side] of [['t4', 'l1', 0.6, -3.6], ['l1', 'l2', 0.55, 3.6], ['l2', 'belleater', 0.2, -3.6]] as const) {
      const p = beside(a, e, t, side);
      c.at(p.z).box('concrete', 0x8d90a0, 1, 2, 1, { x: p.x, y: 42.4, z: p.z });
      lantern(c.at(p.z), p.x, 43.3, p.z, p.yaw, 0xc9ccd6);
    }
    const a = nodes.belleater;
    for (let i = 0; i < 28; i++) {
      const t = (i / 28) * TAU, x = a.x + Math.sin(t) * 16, z = a.z + Math.cos(t) * 16;
      if (outside(x, z) < 0.6) continue;
      const h = i % 4 === 0 ? 4.6 : 1.3;
      c.at(z).box('concrete', 0xc9ccd6, 0.7, h + 1, 0.45, { x, y: a.h + h / 2 - 0.8, z, ry: t });
    }
    // Monoliths and drowned gates out on the water.
    for (const [x, z, w, h] of [[-30, 424, 4, 16], [26, 446, 2.5, 24], [-36, 468, 10, 9], [34, 490, 5, 30], [-22, 506, 3, 20], [18, 512, 12, 7]] as const) c.at(z).box('concrete', 0x53586e, w, h, 2, { x, y: 42 + h / 2, z, ry: x * 0.07, ground: 42.4, fade: 8 });
    archway(c.at(452), 19, 41.8, 452, 0.5, 6, 7, 0x8f93a6);
    archway(c.at(424), -28, 41.6, 436, -0.6, 4, 5, 0x6d728a);
    head(c.at(436), 24, 41, 424, 3.6, -2.6, 0x6d728a, 0.45);

    // The frame the bell hangs in, waiting.
    const p = nodes.bell, z = p.z + 2, b = c.at(z);
    for (const side of [-2.4, 2.4]) b.box('concrete', 0xc9ccd6, 0.7, 6.4, 0.7, { x: p.x + side, y: p.h + 3, z, ground: p.h });
    b.box('concrete', 0xc9ccd6, 7, 0.7, 1, { x: p.x, y: p.h + 6.4, z });
    b.box('concrete', 0x9da1b2, 2.6, 0.24, 1.8, { x: p.x, y: p.h + 0.06, z });
  },
};
