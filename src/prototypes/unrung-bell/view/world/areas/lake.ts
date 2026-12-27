/** The Last Shore: a throne-dark causeway over a crimson river, under a great golden sun. */
import * as THREE from 'three';
import { layout, nodes, outside } from '../../../sim/level';
import { addLamp } from '../../ink';
import type { Level } from '../../../types';
import type { Builder } from '../kit';
import { beside, between, TAU, type Chunks, type Region } from '../common';
import {
  banner, brazier, BRONZE, chain, cut, GOLD, horns, INKY, inlay, island, lathe, limb, obelisk, OBSIDIAN, OBSIDIAN_LIT, rim, ring, stand,
} from './upper-pieces';

const FIRE = 0xffb050, BONE = 0xd8a860, BED = 41.4, VEIN = 0xb8862c;

/** A pointed obsidian gate standing in the river, bronze-shod. */
function gate(b: Builder, x: number, y: number, z: number, yaw: number, w: number, h: number): void {
  const put = stand(b, x, y, z, yaw, 1, { ground: y, fade: h * 0.6 });
  const half = w / 2, t = w * 0.13;
  put('concrete', cut([
    [-half - t, 0], [-half + t * 0.2, 0], [-half, h * 0.58], [-half * 0.55, h * 0.8], [0, h * 0.9], [half * 0.55, h * 0.8], [half, h * 0.58], [half - t * 0.2, 0], [half + t, 0],
    [half + t * 0.7, h * 0.66], [half + t * 1.8, h * 0.86], [half * 0.66, h * 0.84], [t * 0.5, h], [0, h * 1.14], [-t * 0.5, h], [-half * 0.66, h * 0.84], [-half - t * 1.8, h * 0.86], [-half - t * 0.7, h * 0.66],
  ], t), OBSIDIAN);
  for (const k of [-1, 1]) for (const at of [0.06, 0.56]) put('plain', new THREE.BoxGeometry(t * 1.5, t * 0.35, t * 1.25), BRONZE, k * (half + t * 0.45), h * at);
  put('plain', new THREE.TorusGeometry(w * 0.11, w * 0.022, 4, 16), GOLD, 0, h * 0.9, t * 0.6);
}

/** One of the pillars round the Bell-Eater: tapered, banded, crowned with horns. */
function hornedPillar(b: Builder, x: number, y: number, z: number, yaw: number, h: number): void {
  const put = stand(b, x, y, z, yaw, 1, { ground: y, fade: 2 });
  put('concrete', lathe([[0.85, -1.4], [0.8, 0.2], [0.55, 0.4], [0.4, h - 0.3], [0.62, h - 0.1], [0.62, h + 0.15], [0, h + 0.15]], 6), OBSIDIAN_LIT);
  for (const at of [0.42, h - 0.45]) put('plain', new THREE.CylinderGeometry(0.56, 0.58, 0.14, 6), GOLD, 0, at);
  for (let i = 0; i < 3; i++) put('plain', new THREE.ConeGeometry(0.12, 0.6, 4), BRONZE, 0, h * (0.4 + i * 0.18), 0.48, Math.PI / 2 - 0.4);
  horns(b, x, y + h + 0.05, z, yaw, h > 3 ? 0.9 : 0.62, BONE);
}

/** Greek key along the edges and gold veins through the black stone, all laid flat. */
function paving(level: Level, c: Chunks): void {
  rim('lake', -0.62, 0.92, (x, z, tx, tz, ox, oz) => {
    const b = c.at(z);
    // One hook of the key, drawn in (along, out) pairs.
    const path = [[-0.46, 0.2], [0.3, 0.2], [0.3, -0.2], [-0.14, -0.2], [-0.14, 0], [0.1, 0]] as const;
    for (let i = 0; i + 1 < path.length; i++) {
      const [u, v] = path[i]!, [p, q] = path[i + 1]!;
      const du = Math.sign(p - u) * 0.035, dv = Math.sign(q - v) * 0.035;
      inlay(b, level, VEIN, x + tx * (u - du) + ox * (v - dv), z + tz * (u - du) + oz * (v - dv), x + tx * (p + du) + ox * (q + dv), z + tz * (p + du) + oz * (q + dv), 0.07);
    }
  });
  rim('lake', -1.05, 3.1, (x, z, tx, tz, ox, oz) => {
    // A vein running in from the border and forking, thinning to nothing.
    const b = c.at(z);
    let px = x, pz = z, w = between(0.07, 0.15);
    const lean = between(-1.2, 1.2);
    for (let i = 0; i < 4; i++) {
      const nx = px + tx * (lean * 0.45 + between(-0.25, 0.25)) - ox * between(0.02, 0.34), nz = pz + tz * (lean * 0.45 + between(-0.25, 0.25)) - oz * between(0.02, 0.34);
      if (outside(nx, nz) > -0.9) break;
      inlay(b, level, 0x9c7030, px, pz, nx, nz, w, w * 0.6, 0.012);
      if (i === 1) inlay(b, level, 0x9c7030, nx, nz, nx + tx * between(-0.6, 0.6) - ox * 0.3, nz + tz * between(-0.6, 0.6) - oz * 0.3, w * 0.5, 0, 0.012);
      px = nx; pz = nz; w *= 0.6;
    }
  });
}

export const lake: Region = {
  id: 'lake',
  mood: { top: 0x10072a, horizon: 0x6a1e5a, near: 30, far: 190, sun: 0xffd090, power: 1.15, from: [-0.45, 0.8, -0.5], shade: 0x3a1c58, rim: 0xffb848, disc: 0xf4b038, size: 0.2, at: [0.02, 0.22, 1], shape: 0x1c0828, river: { deep: 0x2c0414, bright: 0xa81030, burn: 0.85, y: BED }, rock: 0.55, rays: 1 },
  ground: { top: 0x66527e, alt: 0x584470, side: 0x342048, deep: 0x16081c, kerb: 0xb4883c, surface: 'tiles', depth: 3 },
  landmark() {
    const out: THREE.BufferGeometry[] = [];
    const add = (g: THREE.BufferGeometry, x: number, y: number, z = 300): void => void out.push(g.translate(x, y, z));
    // The empty throne of the dead, crowned with horns, black against the sun.
    add(cut([
      [-34, 0], [34, 0], [32, 16], [25, 17], [24, 34], [29, 36], [29, 42], [17, 42], [15, 66], [22, 82], [25, 96], [17, 86], [12, 74], [8, 72], [7, 82], [3, 74], [0, 90], [-3, 74], [-7, 82], [-8, 72], [-12, 74], [-17, 86], [-25, 96], [-22, 82], [-15, 66], [-17, 42], [-29, 42], [-29, 36], [-24, 34], [-25, 17], [-32, 16],
    ], 3, [[[-7, 48], [0, 66], [7, 48], [0, 43]]]), 0, -4);
    // Two gate towers and the chains they hold.
    for (const k of [-1, 1]) {
      const tower = cut([[-13, 0], [13, 0], [9, 60], [14, 64], [14, 70], [8, 70], [11, 92], [4, 76], [0, 108], [-4, 76], [-11, 92], [-8, 70], [-14, 70], [-14, 64], [-9, 60]], 4, [
        [[-3, 36], [3, 36], [3, 52], [0, 57], [-3, 52]],
      ]);
      add(tower, k * 72, -6);
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = k * (62 - t * 34), y = 58 - t * 20 - Math.sin(t * Math.PI) * 16;
        add(new THREE.TorusGeometry(2.3, 0.7, 3, 8).scale(i & 1 ? 0.35 : 1, 1, 1).rotateZ(k * (t - 0.4)), x, y, 299);
      }
      for (const [x, h, w] of [[120, 56, 11], [152, 34, 8], [196, 72, 14]] as const) add(cut([[-w, 0], [w, 0], [w * 0.55, h], [0, h + w * 1.7], [-w * 0.55, h]], 3), k * x, -5);
      add(cut([[-60, 0], [60, 0], [36, 14], [22, 9], [6, 26], [-12, 12], [-30, 20]], 3), k * 200, -6, 296);
    }
    return out;
  },
  dress: {
    door(b, o, y) {
      // A sealed tomb at the water's edge: bronze leaves in an obsidian face, chained shut.
      const put = stand(b, o.x, y, o.z, o.yaw, 1, { ground: y, fade: 1.4 });
      const w = o.hw * 2, d = o.hd * 2;
      put('concrete', new THREE.BoxGeometry(w, 0.24, d), OBSIDIAN_LIT, 0, 0.12);
      for (const k of [-1, 1]) put('concrete', new THREE.BoxGeometry(0.3, 2.3, d), OBSIDIAN_LIT, k * (o.hw - 0.15), 1.39);
      put('concrete', cut([[-o.hw, 0], [o.hw, 0], [o.hw, 0.24], [0, 0.86], [-o.hw, 0.24]], d), OBSIDIAN_LIT, 0, 2.5);
      put('plain', new THREE.BoxGeometry(w - 0.5, 2.26, d * 0.6), BRONZE, 0, 1.37);
      put('plain', new THREE.BoxGeometry(0.05, 2.26, d * 0.66), INKY, 0, 1.37);
      for (const side of [-1, 1]) {
        const f = side * d * 0.34;
        for (const at of [0.55, 2.15]) put('plain', new THREE.BoxGeometry(w - 0.5, 0.1, 0.05), GOLD, 0, at, f);
        for (const k of [-1, 1]) {
          put('plain', new THREE.TorusGeometry(0.13, 0.035, 4, 10), GOLD, k * 0.22, 1.3, f);
          put('plain', limb([[k * 0.62, 2.0, f * 1.15], [0, 1.45, f * 1.25], [-k * 0.62, 0.8, f * 1.15]], [0.045, 0.045, 0.045], 4), 0x8a7a98);
        }
        put('plain', new THREE.OctahedronGeometry(0.15), GOLD, 0, 2.86, f * 1.1);
      }
      horns(b, o.x, y + 3.2, o.z, o.yaw, 0.34, BONE);
      // A warm light on the side the note lies, so the bronze reads.
      addLamp(o.x + Math.sin(o.yaw), y + 2.2, o.z + Math.cos(o.yaw), FIRE, 4.5, 0.8);
    },
    signal(b, o, y) {
      // The ferry beacon.
      const put = stand(b, o.x, y, o.z, 0, 1, { ground: y, fade: 1.4 });
      put('concrete', lathe([[0.35, 0], [0.3, 0.3], [0.17, 0.45], [0.11, 3.2], [0.2, 3.35]], 6), OBSIDIAN_LIT);
      for (const at of [0.42, 1.8, 3.2]) put('plain', new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8), GOLD, 0, at);
      put('plain', lathe([[0.12, 0], [0.34, 0.18], [0.34, 0.26]], 8), GOLD, 0, 3.3);
      put('glow', limb([[0, 3.52, 0], [0.06, 3.76, 0], [-0.02, 4.1, 0]], [0.2, 0.14, 0], 5), 0xffa828);
      addLamp(o.x, y + 3.7, o.z, FIRE, 5.5, 0.8);
    },
  },
  build(level, c) {
    paving(level, c);

    // Low obsidian posts just off the edge, chain slung between neighbours.
    const runs = [['t4', 'l1'], ['l1', 'l2'], ['l2', 'belleater'], ['belleater', 'bell']] as const;
    for (const [a, e] of runs) for (const side of [-1, 1]) {
      let last: [number, number, number] | null = null;
      for (let t = 0.1; t < 1; t += 0.15) {
        const p = beside(a, e, t, side * 3.55), d = outside(p.x, p.z);
        if (d < 0.3 || d > 1) { last = null; continue; }
        const y = level.height(p.x, p.z), b = c.at(p.z);
        island(b, p.x, y - 0.3, p.z, 0.3, 2.4, OBSIDIAN_LIT, OBSIDIAN);
        obelisk(b, p.x, y - 0.4, p.z, 1.6, 0.34, p.yaw);
        const top: [number, number, number] = [p.x, y + 0.7, p.z];
        if (last && Math.hypot(last[0] - top[0], last[2] - top[2]) < 6) chain(b, last, top, 0.45, 0.11, BRONZE);
        last = top;
      }
    }

    // Standards down the causeway, turned to face whoever comes.
    for (const [a, e, t, side] of [['t4', 'l1', 0.35, -5.4], ['t4', 'l1', 0.85, 5.4], ['l1', 'l2', 0.25, 5.6], ['l1', 'l2', 0.75, -5.6], ['l2', 'belleater', 0.45, -5.2], ['l2', 'belleater', 0.45, 5.2]] as const) {
      const p = beside(a, e, t, side);
      if (outside(p.x, p.z) < 1.2) continue;
      const y = level.height(p.x, p.z) - 0.5, b = c.at(p.z);
      island(b, p.x, y, p.z, 0.8, 3, OBSIDIAN_LIT, OBSIDIAN);
      banner(b, p.x, y, p.z, p.yaw + Math.PI, 6.4);
    }

    for (const [a, e, t, side] of [['t4', 'l1', 0.6, -4.3], ['l1', 'l2', 0.55, 4.3], ['l2', 'belleater', 0.2, -4.2]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z), b = c.at(p.z);
      island(b, p.x, y, p.z, 0.75, 3, OBSIDIAN_LIT, OBSIDIAN);
      addLamp(p.x, brazier(b, p.x, y, p.z), p.z, FIRE, 7, 1);
    }

    bellEatersRing(level, c);

    // Obelisks, gates and chains out on the river.
    for (const [x, z, h, w] of [[-31, 427, 13, 2], [28, 448, 20, 2.6], [-34, 466, 16, 2.4], [32, 492, 24, 3], [-24, 508, 17, 2.4], [16, 516, 9, 1.6], [-17, 446, 6, 1.1], [15, 413, 8, 1.4], [44, 470, 12, 2], [-46, 490, 22, 3]] as const) {
      const b = c.at(z);
      island(b, x, BED + 0.5, z, w * 1.1, 2, OBSIDIAN_LIT, OBSIDIAN);
      obelisk(b, x, BED + 0.4, z, h, w, x * 0.07, OBSIDIAN, { ground: BED, fade: 8 });
    }
    gate(c.at(452), 21, BED - 0.4, 452, 0.4, 7, 9);
    gate(c.at(428), -25, BED - 0.6, 432, -0.5, 6, 7);
    gate(c.at(496), -21, BED - 0.5, 488, -0.3, 8, 11);
    // Chains as thick as trees, hauled up out of the river to the high rocks.
    for (const [x0, z0, x1, z1, h] of [[-12, 455, -34, 466, 14], [13, 434, 28, 448, 17], [-19, 394, -34, 420, 11], [20, 480, 32, 492, 20], [-30, 500, -46, 490, 18]] as const) {
      chain(c.at(z1), [x0, BED - 0.6, z0], [x1, BED + h * 0.82, z1], 2.2, 0.62, 0x6a4a78);
    }
    // A giant's war helm, half drowned.
    const put = stand(c.at(424), 23, BED - 0.8, 422, -2.5, 3.4, { ground: BED, fade: 4 });
    put('plain', lathe([[1.02, 0], [1, 0.9], [0.82, 1.5], [0.4, 1.85], [0, 1.9]], 12), BRONZE, 0, 0, 0, 0.1, 0, 0.3);
    put('plain', cut([[-0.66, 0.34], [0.66, 0.34], [0.6, 0.04], [0.16, 0], [0.1, -0.7], [-0.1, -0.7], [-0.16, 0], [-0.6, 0.04]], 0.2), INKY, -0.27, 0.72, 0.96, 0, 0, 0.3);
    put('plain', cut([[1.2, 1.2], [1.25, 2.1], [0.4, 2.75], [-0.8, 2.55], [-1.5, 1.5], [-1.35, 0.5], [-0.95, 1.55], [-0.4, 1.95], [0.4, 2]], 0.3), 0x8a1c48, -0.4, 0, 0, 0, Math.PI / 2, 0.3);

    bellFrame(c);
  },
};

function bellEatersRing(level: Level, c: Chunks): void {
  const a = nodes.belleater, arena = layout.pieces.find((p) => p.kind === 'arena' && p.area === 'lake')!;
  const b = c.at(a.z), r = arena.r;
  ring(b, VEIN, a.x, a.h + 0.02, a.z, r - 2.2, r - 1.95);
  ring(b, INKY, a.x, a.h + 0.018, a.z, r - 1.95, r - 1.45);
  ring(b, VEIN, a.x, a.h + 0.02, a.z, r - 1.45, r - 1.3);
  ring(b, VEIN, a.x, a.h + 0.02, a.z, 3.4, 3.55);
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * TAU, s = Math.sin(t), co = Math.cos(t);
    inlay(b, level, VEIN, a.x + s * (r - 1.95), a.z + co * (r - 1.95), a.x + s * (r - 1.45), a.z + co * (r - 1.45), 0.3, 0, 0.028);
    if (i % 6 === 0) inlay(b, level, VEIN, a.x + s * 3.55, a.z + co * 3.55, a.x + s * (r - 2.2), a.z + co * (r - 2.2), 0.13, 0.02);
  }
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * TAU + 0.16, x = a.x + Math.sin(t) * 16.6, z = a.z + Math.cos(t) * 16.6;
    if (outside(x, z) < 1) continue;
    const at = c.at(z);
    island(at, x, a.h - 0.4, z, 1.15, 2.4, OBSIDIAN_LIT, OBSIDIAN);
    hornedPillar(at, x, a.h - 0.4, z, t, i % 2 ? 2.4 : between(5, 6));
  }
  for (const t of [0.62, -0.62, 2.45, -2.45]) {
    const x = a.x + Math.sin(t) * 15.9, z = a.z + Math.cos(t) * 15.9;
    if (outside(x, z) < 0.7) continue;
    island(c.at(z), x, a.h - 0.1, z, 0.7, 2.6, OBSIDIAN_LIT, OBSIDIAN);
    addLamp(x, brazier(c.at(z), x, a.h - 0.1, z, 1.3), z, FIRE, 9, 1);
  }
}

/** Where the last bell will hang: obsidian and bronze, wide open beneath for its swing. */
function bellFrame(c: Chunks): void {
  const p = nodes.bell, z = p.z + 2, b = c.at(z);
  const put = stand(b, p.x, p.h, z, 0, 1, { ground: p.h, fade: 2 });
  for (const k of [-1, 1]) {
    put('concrete', lathe([[0.4, 0], [0.37, 0.4], [0.3, 0.6], [0.33, 6.1]], 8), OBSIDIAN_LIT, k * 2.4);
    for (const at of [0.5, 2.2, 4.1, 5.9]) put('plain', new THREE.CylinderGeometry(0.4, 0.4, 0.16, 8), GOLD, k * 2.4, at);
    // Curled brackets high in the corners, clear of the bell's shoulders.
    put('plain', limb([[k * 2.15, 4.7, 0], [k * 1.75, 5.5, 0], [k * 1.2, 6.05, 0]], [0.13, 0.11, 0.07], 5), BRONZE);
    put('plain', limb([[k * 2.8, 6.5, 0], [k * 3.8, 6.9, 0], [k * 4.3, 7.8, 0], [k * 3.9, 8.8, 0]], [0.36, 0.28, 0.17, 0], 7), BRONZE);
  }
  put('concrete', new THREE.BoxGeometry(6.2, 0.7, 0.9), OBSIDIAN_LIT, 0, 6.45);
  put('plain', new THREE.BoxGeometry(6.4, 0.14, 1), GOLD, 0, 6.82);
  put('plain', new THREE.BoxGeometry(5.2, 0.1, 0.96), GOLD, 0, 6.14);
  put('concrete', cut([[-3, 0], [3, 0], [1.5, 0.5], [0.5, 1.5], [0, 2.3], [-0.5, 1.5], [-1.5, 0.5]], 0.5), OBSIDIAN, 0, 6.85);
  put('plain', new THREE.TorusGeometry(0.55, 0.11, 5, 20), GOLD, 0, 7.75, -0.3);
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 0.6 + (i / 10) * Math.PI * 1.2;
    put('plain', cut([[-0.09, 0], [0.09, 0], [0, 0.5]], 0.06), GOLD, -Math.sin(a) * 0.68, 7.75 + Math.cos(a) * 0.68, -0.3, 0, 0, a);
  }
  b.cyl('concrete', OBSIDIAN_LIT, 1.5, 1.7, 0.12, 8, { x: p.x, y: p.h + 0.04, z, ry: Math.PI / 8 });
  ring(b, GOLD, p.x, p.h + 0.115, z, 1.05, 1.25);
  // Two great pylons beyond the landing, and the chains that steady the frame.
  for (const k of [-1, 1]) {
    const x = p.x + k * 7.4, pz = z + 2.6;
    if (outside(x, pz) < 1.5) continue;
    island(b, x, p.h - 0.4, pz, 1.7, 3, OBSIDIAN_LIT, OBSIDIAN);
    obelisk(b, x, p.h - 0.5, pz, 12, 1.7, 0);
    chain(b, [x - k * 0.5, p.h + 9, pz], [p.x + k * 3.1, p.h + 6.6, z], 0.8, 0.2, BRONZE);
    island(b, p.x + k * 6.6, p.h - 0.2, z - 2, 0.7, 2.6, OBSIDIAN_LIT, OBSIDIAN);
    addLamp(p.x + k * 6.6, brazier(b, p.x + k * 6.6, p.h - 0.2, z - 2, 1.4), z - 2, FIRE, 10, 1);
  }
}
