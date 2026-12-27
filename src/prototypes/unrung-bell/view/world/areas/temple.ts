/** The Pale Meadow: a heroes' paradise gone wrong. */
import * as THREE from 'three';
import { layout, nodes, outside } from '../../../sim/level';
import { addLamp } from '../../ink';
import type { Level } from '../../../types';
import type { Builder } from '../kit';
import { beside, between, rand, sideGap, SIDE_CLEAR, TAU, type Chunks, type Region } from '../common';
import {
  brazier, BRONZE, chain, column, cut, garland, GOLD, hero, INKY, inlay, island, lathe, limb, litter, marbleArch, MARBLE, MARBLE_SHADE,
  obelisk, rim, ring, stand, tree, tuft, urn,
} from './upper-pieces';

const JADE = 0x3f9c72, ROCK = 0x2e6a76, WARM = 0xffb050;

/** A broken run of colonnade with its pediment, far enough off to read as one shape. */
function ruin(b: Builder, x: number, y: number, z: number, yaw: number, n: number, h: number): void {
  const gap = 2.6, half = ((n - 1) * gap) / 2;
  const at = (k: number): [number, number] => [x + Math.cos(yaw) * k, z - Math.sin(yaw) * k];
  const whole = 2 + Math.floor(rand() * (n - 1));
  for (let i = 0; i < n; i++) {
    const [px, pz] = at(i * gap - half);
    column(b, px, y, pz, i < whole ? h : between(2, h - 1), 0.55, { broken: i >= whole, yaw });
  }
  const w = (whole - 1) * gap + 1.6, mid = (whole - 1) * gap / 2 - half;
  const put = stand(b, at(mid)[0], y, at(mid)[1], yaw);
  put('concrete', new THREE.BoxGeometry(w, 0.7, 1.4), MARBLE, 0, h + 0.35);
  put('plain', new THREE.BoxGeometry(w + 0.1, 0.16, 1.5), GOLD, 0, h + 0.78);
  if (whole < 3) return;
  put('concrete', cut([[-w / 2 - 0.3, 0], [w / 2 + 0.3, 0], [w * 0.16, w * 0.17], [w * 0.07, w * 0.11], [0, w * 0.22]], 0.9), MARBLE_SHADE, 0, h + 0.86);
  put('plain', new THREE.TorusGeometry(w * 0.06, w * 0.014, 4, 12), GOLD, -w * 0.08, h + 0.86 + w * 0.07, 0.5);
}

/** The Oracle's floor: pale marble set flush in the meadow, ringed in gold. */
function court(b: Builder, level: Level, x: number, y: number, z: number): void {
  b.add('concrete', new THREE.CircleGeometry(10.9, 64).rotateX(-Math.PI / 2), 0x7fa89c, { x, y: y + 0.008, z });
  ring(b, GOLD, x, y + 0.02, z, 10.5, 10.9);
  ring(b, 0x2a5a62, x, y + 0.018, z, 9.4, 10.2);
  ring(b, GOLD, x, y + 0.02, z, 9.1, 9.25);
  ring(b, GOLD, x, y + 0.02, z, 3.3, 3.5);
  ring(b, 0x2a5a62, x, y + 0.018, z, 2.7, 3.1);
  // Laurel leaves round the outer band, long points out from the middle.
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU, s = Math.sin(a), c = Math.cos(a), t = i & 1 ? 0.035 : -0.035;
    const p = (r: number, turn: number): [number, number] => [x + Math.sin(a + turn) * r, z + Math.cos(a + turn) * r];
    const [ax, az] = p(9.5, -t), [mx, mz] = p(9.8, 0), [bx, bz] = p(10.1, t);
    inlay(b, level, GOLD, ax, az, mx, mz, 0, 0.26, 0.026);
    inlay(b, level, GOLD, mx, mz, bx, bz, 0.26, 0, 0.026);
    if (i % 11 === 0) inlay(b, level, GOLD, x + s * 3.5, z + c * 3.5, x + s * 9.1, z + c * 9.1, 0.14, 0.03);
  }
}

export const temple: Region = {
  id: 'temple',
  mood: { top: 0x0e2a58, horizon: 0x2f9c90, near: 18, far: 125, sun: 0xffe4a0, power: 1.2, from: [0.5, 0.85, -0.45], shade: 0x2a3470, rim: 0xffd870, disc: 0xffe9a0, size: 0.13, at: [-0.15, 0.3, 1], shape: 0x143a5c, river: { deep: 0x0c4a5e, bright: 0x52d0a8, burn: 0.85, y: 24 }, rock: 0.2, rays: 1 },
  ground: { top: 0x489a70, alt: 0x3a8668, side: 0x3c7c80, deep: 0x123a4a, kerb: 0xd8d8b8, surface: 'earth', depth: 26 },
  landmark() {
    const out: THREE.BufferGeometry[] = [];
    const add = (g: THREE.BufferGeometry, x: number, y: number, z = 300): void => void out.push(g.translate(x, y, z));
    const isle = (x: number, y: number, w: number): void => add(cut([[-w / 2, 0], [w / 2, 0], [w * 0.34, -w * 0.12], [w * 0.2, -w * 0.1], [w * 0.04, -w * 0.42], [-w * 0.14, -w * 0.16], [-w * 0.3, -w * 0.22]], 3), x, y);
    const colonnade = (x: number, y: number, n: number, gap: number, h: number, whole: number): void => {
      for (let i = 0; i < n; i++) {
        const cx = x + i * gap, tall = i < whole ? h : h * (0.35 + 0.3 * Math.abs(Math.sin(i * 2.7)));
        add(new THREE.CylinderGeometry(gap * 0.14, gap * 0.18, tall, 8), cx, y + tall / 2);
        if (i < whole) add(new THREE.BoxGeometry(gap * 0.46, h * 0.05, 3), cx, y + h);
      }
      const w = (whole - 1) * gap + gap * 0.6, mid = x + ((whole - 1) * gap) / 2;
      add(new THREE.BoxGeometry(w, h * 0.13, 3), mid, y + h * 1.08);
      add(cut([[-w / 2 - 2, 0], [w / 2 + 2, 0], [w * 0.14, w * 0.17], [w * 0.07, w * 0.12], [0, w * 0.2]], 3), mid, y + h * 1.14);
    };
    // The great temple on its torn-up rock, and lesser ruins adrift beside it.
    isle(52, 4, 130);
    colonnade(12, 2, 7, 13, 40, 5);
    isle(-132, 14, 74);
    colonnade(-158, 12, 4, 14, 30, 3);
    isle(164, 26, 46);
    colonnade(150, 24, 3, 12, 22, 2);
    // A colossal hero, spear raised, before the sun.
    isle(-62, 6, 46);
    add(cut([
      [-12, 0], [-6, 0], [-3, 22], [1, 22], [6, 0], [12, 0], [7, 24], [6, 30], [10, 44], [13, 46], [18, 40], [24, 48], [20, 52], [13, 53], [8, 56], [4, 54],
      [5, 59], [10, 66], [6, 72], [-2, 73], [-7, 68], [-5, 66], [-1, 69], [2, 66], [-3, 62], [-4, 55], [-10, 54], [-16, 62], [-19, 70], [-23, 68], [-18, 55], [-12, 46], [-8, 44], [-6, 30],
    ], 3), -62, 6, 298);
    add(new THREE.CircleGeometry(13, 20), 24 - 62, 44, 299);
    add(cut([[-1, 0], [1, 0], [1, 86], [4, 90], [0, 104], [-4, 90], [-1, 86]], 2), -84, 16, 297);
    for (const [x, y, w] of [[-190, 46, 34], [112, 70, 22], [214, 6, 70], [-226, 2, 90]] as const) isle(x, y, w);
    return out;
  },
  dress: {
    pillar(b, o, y) {
      column(b, o.x, y, o.z, 7, 0.46, { yaw: o.yaw, plinth: o.hw * 2 });
    },
    statue(b, o, y) {
      hero(b, o.x, y, o.z, -1.7, 1, { snapped: true });
    },
    stele(b, o, y) {
      const { x, z } = o;
      // The one under the bell is a low striking altar; elsewhere a hero's grave marker.
      if (z > 480) {
        const put = stand(b, x, y, z, 0, 1, { ground: y, fade: 1 });
        put('concrete', lathe([[0.6, 0], [0.56, 0.2], [0.36, 0.32], [0.34, 0.8], [0.52, 0.92], [0.52, 1.06], [0, 1.06]], 8), 0x42285e);
        put('plain', new THREE.TorusGeometry(0.46, 0.05, 4, 16), GOLD, 0, 1.07, 0, Math.PI / 2);
        put('plain', new THREE.CylinderGeometry(0.4, 0.4, 0.1, 8), BRONZE, 0, 0.5);
        return;
      }
      const put = stand(b, x, y, z, 1.97, 1, { ground: y, fade: 1.2 });
      put('concrete', new THREE.BoxGeometry(1, 0.26, 0.7), MARBLE_SHADE, 0, 0.13);
      put('concrete', cut([[-0.4, 0], [0.4, 0], [0.34, 1.35], [0.48, 1.4], [0.14, 1.66], [0.05, 1.56], [0, 1.9], [-0.48, 1.4], [-0.34, 1.35]], 0.22), MARBLE, 0, 0.26);
      put('plain', new THREE.TorusGeometry(0.2, 0.045, 4, 12), GOLD, 0, 1.2, 0.13);
      put('plain', cut([[0, 0.5], [0.05, 0.34], [0.02, -0.5], [-0.02, -0.5], [-0.05, 0.34]], 0.03), GOLD, 0, 0.9, 0.14, 0, 0, 0.5);
      put('plain', new THREE.BoxGeometry(0.76, 0.06, 0.25), GOLD, 0, 0.4);
    },
  },
  build(level, c) {
    rimGrass(level, c);

    // Columns along both edges, each on its own spur of rock, laurel strung between some.
    const runs = [['s5', 't1'], ['t1', 't2'], ['t2', 't3'], ['t3', 'abbot'], ['abbot', 't4']] as const;
    for (const [a, e] of runs) {
      let last: [number, number, number] | null = null;
      for (const t of [0.3, 0.62, 0.9]) for (const side of [-1, 1]) {
        const p = beside(a, e, t, side * between(4.9, 6));
        if (outside(p.x, p.z) < 1 || sideGap(p.x, p.z) < 4) continue;
        const y = level.height(p.x, p.z) - 0.1, b = c.at(p.z), broken = rand() > 0.62, h = broken ? between(1.8, 3.8) : between(4.4, 6.4);
        island(b, p.x, y, p.z, 0.95, between(14, 20), JADE, ROCK);
        column(b, p.x, y, p.z, h, 0.36, { broken, yaw: p.yaw });
        if (side > 0) continue;
        if (!broken && last && Math.hypot(last[0] - p.x, last[2] - p.z) < 10) garland(b, last, [p.x, y + h - 0.5, p.z], 0.9);
        last = broken ? null : [p.x, y + h - 0.5, p.z];
      }
    }

    // Wind-bent trees on islets off the path, leaning with one wind.
    for (const [x, z, s] of [
      [-13, 288, 1.3], [14, 286, 1], [-9, 318, 1.5], [15, 298, 0.9], [11, 326, 1.2], [34, 298, 1.3], [33, 328, 1.1], [10, 343, 1], [32, 347, 1.4],
      [-3, 345, 1.3], [-11, 379, 1.2], [21, 384, 1.1], [-12, 394, 0.9], [24, 362, 1], [44, 318, 1.4], [-22, 300, 1.2],
    ] as const) {
      if (outside(x, z) < 3.2 || sideGap(x, z) < SIDE_CLEAR + 4) continue;
      const y = level.height(x, z) - between(0.3, 1.4), b = c.at(z);
      island(b, x, y, z, 1.5 * s, between(13, 19), JADE, ROCK);
      tree(b, x, y, z, s, 0.5 + between(-0.4, 0.4));
    }

    // Broken heroes standing watch further out.
    for (const [a, e, t, side, s, headless, snapped] of [
      ['s5', 't1', 0.6, -12, 2.4, false, true], ['t1', 't2', 0.3, 14, 1.9, true, false], ['t2', 't3', 0.55, -11, 2.1, false, false], ['t3', 'abbot', 0.4, 12, 3, true, true],
    ] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z) - 0.4, b = c.at(p.z);
      if (outside(p.x, p.z) < 2) continue;
      island(b, p.x, y, p.z, 1.3 * s, 20, JADE, ROCK);
      hero(b, p.x, y, p.z, Math.atan2(nodes[a].x - p.x, nodes[a].z - p.z), s, { headless, snapped });
    }

    // Ruined colonnades adrift at the edge of sight, turned to face the climb.
    for (let i = 0; i < 14; i++) {
      const z = 284 + i * 8.4, x = (i % 2 ? 40 : -24) + between(-5, 6) + (z > 352 ? -14 : 0);
      if (outside(x, z) < 12 || sideGap(x, z) < 12) continue;
      const y = level.height(x, z) + between(-4, 4), b = c.at(z), yaw = between(-0.3, 0.3) + Math.PI / 2;
      island(b, x, y, z, 5.4, 16, JADE, ROCK);
      ruin(b, x, y, z, yaw, 3 + (i % 3), between(6, 9));
    }

    // Urns and fire bowls on little ledges beside the way.
    for (const [a, e, t, side, fire] of [['s5', 't1', 0.18, 4.6, true], ['t1', 't2', 0.55, -4.6, false], ['t2', 't3', 0.5, 4.6, true], ['t3', 'abbot', 0.3, -4.5, true], ['abbot', 't4', 0.7, 4.3, false]] as const) {
      const p = beside(a, e, t, side);
      if (outside(p.x, p.z) < 0.6) continue;
      const y = level.height(p.x, p.z), b = c.at(p.z);
      island(b, p.x, y, p.z, 0.8, 9, JADE, ROCK);
      if (fire) addLamp(p.x, brazier(b, p.x, y, p.z), p.z, WARM, 6.5, 0.9);
      else { urn(b, p.x, y, p.z, 1.1); urn(b, p.x + 0.5, y, p.z + 0.35, 0.65); }
    }

    for (const [a, e, t] of [['s5', 't1', 0.42], ['t2', 't3', 0.55]] as const) {
      const p = beside(a, e, t, 0);
      marbleArch(c.at(p.z), p.x, level.height(p.x, p.z), p.z, p.yaw, 8.4);
    }

    abbotsCourt(level, c);
  },
};

/** Sharp jade grass along the whole rim, and petals blown against it. */
function rimGrass(level: Level, c: Chunks): void {
  rim('temple', 0.2, 0.62, (x, z, _tx, _tz, ox, oz) => {
    if (rand() > 0.84) return;
    tuft(c.at(z), x, level.height(x, z) + 0.12, z, ox, oz, between(0.3, 0.62));
  });
  for (const p of layout.pieces) if (p.area === 'temple' && p.kind === 'nook') for (let i = 0; i < 6; i++) {
    const a = between(0, TAU), x = p.bx + Math.sin(a) * (p.r + 0.15), z = p.bz + Math.cos(a) * (p.r + 0.15);
    if (outside(x, z) > 0.08) tuft(c.at(z), x, level.height(x, z) + 0.12, z, Math.sin(a), Math.cos(a), 0.6);
  }
  litter((z) => c.at(z), level, 'temple', [0xe04486, 0xff86ac, 0xc02c6c], 0.8, 0.2);
}

function abbotsCourt(level: Level, c: Chunks): void {
  const a = nodes.abbot, from = nodes.t3;
  court(c.at(a.z), level, a.x, a.h, a.z);
  // The way she came in, turned about: everything grand stands at the far side.
  const back = Math.atan2(a.x - from.x, a.z - from.z);
  const tops: ([number, number, number] | null)[] = [];
  for (let i = -5; i <= 5; i++) {
    const t = back + i * 0.34, x = a.x + Math.sin(t) * 14.4, z = a.z + Math.cos(t) * 14.4;
    if (outside(x, z) < 1) { tops.push(null); continue; }
    const b = c.at(z), h = 9.5 - Math.abs(i) * 0.6, broken = Math.abs(i) === 4;
    island(b, x, a.h, z, 1.2, 17, JADE, ROCK);
    column(b, x, a.h, z, broken ? 4 : h, 0.55, { broken, yaw: t });
    tops.push(broken ? null : [x, a.h + h - 0.55, z]);
  }
  for (let i = 1; i < tops.length; i++) {
    const p = tops[i - 1], q = tops[i];
    if (p && q) garland(c.at(q[2]), p, q, 1.3);
  }
  // The rest of the ring, lower, with fire at the quarters.
  for (let i = 0; i < 9; i++) {
    const t = back + Math.PI + (i - 4) * 0.34, x = a.x + Math.sin(t) * 15.4, z = a.z + Math.cos(t) * 15.4;
    if (outside(x, z) < 0.9) continue;
    const b = c.at(z);
    island(b, x, a.h, z, 0.9, 14, JADE, ROCK);
    if (i % 3 === 1) addLamp(x, brazier(b, x, a.h, z, 1.2), z, WARM, 8, 1);
    else column(b, x, a.h, z, between(1.6, 3), 0.4, { broken: true, yaw: t });
  }
  for (const k of [-1, 1]) {
    const t = back + k * 1.15, x = a.x + Math.sin(t) * 13.8, z = a.z + Math.cos(t) * 13.8;
    if (outside(x, z) < 0.7) continue;
    island(c.at(z), x, a.h, z, 0.9, 12, JADE, ROCK);
    addLamp(x, brazier(c.at(z), x, a.h, z, 1.3), z, WARM, 9, 1);
  }

  // The fallen champion of champions, broken, looming behind the court.
  const gx = a.x + Math.sin(back - 0.46) * 26, gz = a.z + Math.cos(back - 0.46) * 26, gy = a.h - 3;
  const b = c.at(gz);
  island(b, gx, gy, gz, 7, 18, JADE, ROCK);
  hero(b, gx, gy, gz, back + Math.PI, 4.6, { headless: true, snapped: true, stone: 0xb8d4c4 });
  // His head, helm and all, where it rolled.
  const hx = gx - Math.cos(back) * 8.5, hz = gz + Math.sin(back) * 8.5;
  island(c.at(hz), hx, gy + 1, hz, 3.2, 14, JADE, ROCK);
  const put = stand(c.at(hz), hx, gy + 1, hz, back + Math.PI + 0.5, 1, { ground: gy + 1, fade: 2 });
  put('concrete', lathe([[0, 0], [1.3, 0.3], [1.8, 1.6], [1.5, 2.8], [0, 3.5]], 11), 0xb8d4c4, 0, -0.3, 0, 0, 0, 0.45);
  put('plain', cut([[-1.2, 0.5], [1.2, 0.5], [1.15, -0.1], [0.3, -0.2], [0.18, -1.3], [-0.18, -1.3], [-0.3, -0.2], [-1.15, -0.1]], 0.3), INKY, -0.7, 1.6, 1.65, 0, 0, 0.45);
  put('plain', limb([[0, 3, 1], [-0.9, 4.4, 0.2], [-2.6, 3.9, -1], [-3.3, 2, -1.6]], [0.3, 0.6, 0.55, 0], 6), GOLD);
  for (const k of [-1, 1]) {
    const sx = gx + Math.cos(back) * k * 5.5, sz = gz - Math.sin(back) * k * 5.5;
    obelisk(c.at(sz), sx - Math.sin(back) * 3, gy, sz - Math.cos(back) * 3, 11, 1.3, back, 0x8ab8b0);
    chain(c.at(sz), [sx - Math.sin(back) * 3, gy + 9, sz - Math.cos(back) * 3], [gx, gy + 9.5, gz], 2.4, 0.34, BRONZE);
  }
}
