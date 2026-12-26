/** Scenery: what stands on and around the path. Everything here is static and merged by chunk. */
import * as THREE from 'three';
import { layout, nodes, outside, type NodeId, type Obstacle } from '../../sim/level';
import type { Level } from '../../types';
import { seeded, type Builder, type Put } from './kit';

export interface Stalk { x: number; z: number; base: number; height: number; thick: number; turn: number; tint: number }
export interface Chunks { at(z: number): Builder; stalks(z: number): Stalk[] }

const TAU = Math.PI * 2;
const rand = seeded(97);
const between = (a: number, b: number): number => a + (b - a) * rand();

/** Somewhere off the path: `out` metres beyond the edge, within [min, max]. */
function scatter(count: number, z0: number, z1: number, min: number, max: number, then: (x: number, z: number, out: number) => void, halfWidth = 46): void {
  for (let i = 0, placed = 0; placed < count && i < count * 30; i++) {
    const x = between(-halfWidth, halfWidth), z = between(z0, z1);
    const d = outside(x, z);
    if (d < min || d > max) continue;
    placed++;
    then(x, z, d);
  }
}

/** A point beside a node-to-node run: `t` along it, `side` metres to the right (+) or left of the way up. */
function beside(a: NodeId, b: NodeId, t: number, side: number): { x: number; z: number; yaw: number } {
  const p = nodes[a], q = nodes[b];
  const yaw = Math.atan2(q.x - p.x, q.z - p.z);
  return { x: p.x + (q.x - p.x) * t - Math.cos(yaw) * side, z: p.z + (q.z - p.z) * t + Math.sin(yaw) * side, yaw };
}

// ---------------------------------------------------------------- pieces

function rock(b: Builder, x: number, y: number, z: number, r: number, color: number): void {
  const g = new THREE.IcosahedronGeometry(r, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.5 * Math.abs(Math.sin(p.getX(i) * 7.1 + p.getY(i) * 3.3 + p.getZ(i) * 5.7));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  b.add('earth', g, color, { x, y: y + r * 0.25, z, ry: x * 3, ground: y, fade: r });
}

function lantern(b: Builder, x: number, y: number, z: number, yaw: number, stone: number, lit = true): void {
  const put = (dy: number): Put => ({ x, y: y + dy, z, ry: yaw, ground: y });
  b.box('concrete', stone, 0.7, 0.18, 0.7, put(0.09));
  b.box('concrete', stone, 0.24, 1, 0.24, put(0.65));
  b.box('concrete', stone, 0.6, 0.12, 0.6, put(1.2));
  b.box(lit ? 'glow' : 'plain', lit ? 0xd99052 : 0x1b1820, 0.34, 0.34, 0.34, { x, y: y + 1.43, z, ry: yaw });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('concrete', stone, 0.07, 0.36, 0.07, { x: x + sx * 0.2, y: y + 1.44, z: z + sz * 0.2 });
  b.cyl('concrete', stone, 0.08, 0.62, 0.34, 4, { x, y: y + 1.79, z, ry: yaw + Math.PI / 4 });
}

/** A colossal head, eyes shut, sunk to the cheeks. `s` is roughly its radius. */
function head(b: Builder, x: number, y: number, z: number, s: number, yaw: number, stone: number, lean = 0.2): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(lean * 0.5, yaw, lean, 'YXZ');
  g.updateMatrix();
  const part = (shape: THREE.BufferGeometry, color: number, px: number, py: number, pz: number, rz = 0): void => {
    shape.rotateZ(rz).translate(px * s, py * s, pz * s).applyMatrix4(g.matrix);
    b.add('concrete', shape, color, { ground: y - s * 0.2, fade: s });
  };
  const ball = (r: number, sx: number, sy: number, sz: number, d = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r * s, d).scale(sx, sy, sz);
  const slab = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w * s, h * s, d * s);
  const dark = new THREE.Color(stone).multiplyScalar(0.42).getHex();
  part(ball(1, 0.86, 1.05, 0.86), stone, 0, 0.3, 0);
  part(ball(0.78, 1.05, 0.42, 1), dark, 0, 1.2, -0.25);      // hair
  part(ball(0.3, 1, 1, 1), dark, 0, 1.55, -0.1);                // topknot
  for (const side of [-1, 1]) {
    part(slab(0.42, 0.1, 0.12), dark, side * 0.34, 0.42, 0.91, side * -0.08);   // shut eye
    part(slab(0.5, 0.1, 0.18), stone, side * 0.34, 0.62, 0.9, side * 0.14); // brow
    part(slab(0.14, 0.62, 0.26), stone, side * 0.88, 0.18, 0.05);               // long ear
  }
  part(slab(0.18, 0.46, 0.22), stone, 0, 0.24, 0.95);
  part(slab(0.46, 0.11, 0.12), dark, 0, -0.18, 0.88);
}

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

/** A lone door in its frame, a little open, leading nowhere. */
function door(b: Builder, x: number, y: number, z: number, yaw: number, frame: number, leaf: number, s = 1): void {
  const at = (side: number, dy: number, w: number, h: number, d: number, color: number, turn = 0): void => {
    b.box('planks', color, w * s, h * s, d * s, { x: x + Math.cos(yaw) * side * s, y: y + dy * s, z: z - Math.sin(yaw) * side * s, ry: yaw + turn });
  };
  at(-0.72, 1.3, 0.16, 2.6, 0.2, frame);
  at(0.72, 1.3, 0.16, 2.6, 0.2, frame);
  at(0, 2.66, 1.8, 0.16, 0.24, frame);
  at(-0.08, 1.28, 1.18, 2.5, 0.08, leaf, 0.22);
  // Light from the other side, where there is no other side.
  b.box('glow', 0xf0d2a8, 0.1 * s, 2.45 * s, 0.03 * s, { x: x + Math.cos(yaw) * 0.56 * s, y: y + 1.28 * s, z: z - Math.sin(yaw) * 0.56 * s, ry: yaw });
  at(0.3, 1.2, 0.09, 0.09, 0.24, 0x2a2622, 0.22);
}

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

function deadTree(b: Builder, x: number, y: number, z: number, s: number): void {
  const color = 0x1c1619;
  b.cyl('planks', color, 0.12 * s, 0.34 * s, 4 * s, 5, { x, y: y + 2 * s, z, rz: between(-0.1, 0.1) });
  for (let i = 0; i < 5; i++) {
    const a = between(0, TAU), tilt = between(0.6, 1.2), len = between(1.2, 2.4) * s, h = y + between(2.2, 4.2) * s;
    b.cyl('planks', color, 0.02 * s, 0.1 * s, len, 4, { x: x + Math.sin(a) * Math.sin(tilt) * len / 2, y: h + Math.cos(tilt) * len / 2, z: z + Math.cos(a) * Math.sin(tilt) * len / 2, ry: a, rx: tilt });
  }
}

function pine(b: Builder, x: number, y: number, z: number, s: number): void {
  b.cyl('planks', 0x3b302c, 0.14 * s, 0.24 * s, 2.4 * s, 5, { x, y: y + 1.2 * s, z });
  for (let i = 0; i < 4; i++) {
    b.cyl('plain', 0x2f3a4a, 0, (1.6 - i * 0.3) * s, 1.1 * s, 7, { x, y: y + (1.9 + i * 0.75) * s, z, ry: i });
    b.cyl('plain', 0xdfe5f0, 0, (0.8 - i * 0.13) * s, 0.42 * s, 7, { x, y: y + (2.33 + i * 0.75) * s, z, ry: i });
  }
}

/** Two posts and two crossbeams: the shrine-gate shape, in concrete or old lacquer. */
function archway(b: Builder, x: number, y: number, z: number, yaw: number, width: number, height: number, color: number): void {
  const side = (k: number): [number, number] => [x + Math.cos(yaw) * k, z - Math.sin(yaw) * k];
  for (const k of [-1, 1]) {
    const [px, pz] = side((k * width) / 2);
    b.box('concrete', color, 0.6, height + 1, 0.6, { x: px, y: y + height / 2 - 0.5, z: pz, ry: yaw, ground: y });
  }
  b.box('concrete', color, width + 2.6, 0.55, 0.8, { x, y: y + height, z, ry: yaw });
  b.box('concrete', color, width + 0.7, 0.32, 0.5, { x, y: y + height - 1, z, ry: yaw });
}

/** Storey lines and blind slot windows down a monolith: scale you can count. */
function slots(b: Builder, x: number, top: number, z: number, w: number, d: number, yaw: number, dark: number, band: number): void {
  const n = Math.max(1, Math.floor(w / 1.6));
  for (let row = 0; row < 6; row++) {
    const y = top - row * 3.4;
    if (row % 2 === 0) b.box('plain', band, w + 0.3, 0.22, d + 0.3, { x, y: y + 1.5, z, ry: yaw });
    for (let i = 0; i < n; i++) {
      if (rand() > 0.55) continue;
      const k = (i + 0.5) * (w / n) - w / 2;
      for (const face of [-1, 1]) b.box('plain', dark, 0.45, 1.5, 0.06, { x: x + Math.cos(yaw) * k + Math.sin(yaw) * face * (d / 2), y, z: z - Math.sin(yaw) * k + Math.cos(yaw) * face * (d / 2), ry: yaw });
    }
  }
}

// ---------------------------------------------------------------- what stands on obstacles

function obstacle(o: Obstacle, level: Level, c: Chunks): void {
  const b = c.at(o.z), x = o.x, z = o.z, y = level.height(x, z);
  switch (o.dress) {
    case 'bamboo':
      for (let i = 0; i < 9; i++) {
        const a = between(0, TAU), r = o.r * 0.75 * Math.sqrt(rand());
        c.stalks(z).push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, base: y - 0.2, height: between(7, 12), thick: between(0.8, 1.1), turn: a, tint: rand() });
      }
      rock(b, x, y - 0.3, z, o.r * 0.7, 0x5c6450);
      break;
    case 'pool': {
      b.cyl('plain', 0x2e4440, o.r - 0.25, o.r - 0.25, 0.06, 18, { x, y: y + 0.03, z });
      b.cyl('plain', 0x5f7a70, o.r * 0.45, o.r * 0.45, 0.07, 14, { x: x - 0.7, y: y + 0.031, z: z + 0.4 });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        rock(b, x + Math.cos(a) * (o.r - 0.2), y - 0.08, z + Math.sin(a) * (o.r - 0.2), between(0.24, 0.4), 0x80877a);
      }
      for (let i = 0; i < 9; i++) b.cyl('plain', 0x6e8f4e, between(0.15, 0.4), 0.2, 0.04, 7, { x: x + between(-2, 2), y: y + 0.09, z: z + between(-2, 2) });
      break;
    }
    case 'rock':
      rock(b, x, y, z, o.r, 0x8a8f85);
      break;
    case 'pillar':
      b.box('concrete', 0x6a5d58, o.hw * 2, 0.5, o.hd * 2, { x, y: y + 0.25, z, ry: o.yaw });
      b.cyl('planks', 0x5a3a32, 0.38, 0.46, 7, 8, { x, y: y + 3.6, z, ground: y, fade: 2.5 });
      b.box('planks', 0x2e2422, 1.5, 0.3, 0.55, { x, y: y + 7.2, z, ry: o.yaw, rz: 0.12 });
      break;
    case 'slab':
      b.box('concrete', 0x6f778b, 1.2, 3.4, 0.7, { x, y: y + 1.5, z, ry: 0.5, rz: 0.08, ground: y });
      b.box('plain', 0xeef1f6, 1.25, 0.14, 0.75, { x: x - 0.14, y: y + 3.24, z, ry: 0.5, rz: 0.08 });
      break;
    case 'head':
      head(b, x, y + 0.2, z, 1.45, 1.75, 0x9aa1b5, 0.05);
      for (let i = 0; i < 7; i++) rock(b, x + Math.cos(i * 0.9) * 1.1, y - 0.15, z + Math.sin(i * 0.9) * 1.1, 0.4, 0x7a8196);
      break;
    case 'statue':
      headlessStatue(b, x, y, z, 1, -1.7, 0x756a66);
      break;
    case 'stele':
      b.box('concrete', 0x655b58, 0.9, 0.3, 0.7, { x, y: y + 0.15, z });
      b.box('concrete', 0x857a75, 0.7, 1.7, 0.2, { x, y: y + 1.1, z, ry: 0.3, rz: -0.07, ground: y });
      break;
    case 'chair': {
      // The red plastic chair. Nobody brought it.
      const red = 0xb52f27, put = (dx: number, dy: number, dz: number): Put => ({ x: x + dx * 0.9 - dz * 0.45, y: y + dy, z: z + dz * 0.9 + dx * 0.45, ry: -0.46 });
      for (const sx of [-0.24, 0.24]) for (const sz of [-0.24, 0.24]) b.box('plain', red, 0.07, 0.5, 0.07, put(sx, 0.25, sz));
      b.box('plain', red, 0.6, 0.07, 0.6, put(0, 0.52, 0));
      for (const sx of [-0.25, 0.25]) b.box('plain', red, 0.07, 0.55, 0.07, put(sx, 0.82, -0.27));
      for (const dy of [0.86, 1.05]) b.box('plain', red, 0.58, 0.14, 0.05, put(0, dy, -0.28));
      break;
    }
    case 'vending': {
      const put = (dx: number, dy: number, dz: number): Put => ({ x: x + Math.cos(o.yaw) * dx + Math.sin(o.yaw) * dz, y: y + dy, z: z - Math.sin(o.yaw) * dx + Math.cos(o.yaw) * dz, ry: o.yaw });
      b.box('plain', 0x39405a, 1.3, 2.3, 0.8, put(0, 1.15, 0));
      b.box('glow', 0xf4f0f6, 0.86, 1.5, 0.06, put(-0.14, 1.4, 0.4));
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) b.box('glow', [0xc9788c, 0x8d92d6, 0xd9a066, 0x8fae7c][(row + i) % 4]!, 0.12, 0.26, 0.04, put(-0.45 + i * 0.21, 0.92 + row * 0.46, 0.44));
      b.box('plain', 0x14151f, 0.8, 0.24, 0.06, put(-0.14, 0.35, 0.4));
      b.box('glow', 0xc9788c, 1.2, 0.14, 0.06, put(0, 2.17, 0.4));
      b.box('plain', 0xeef1f6, 1.42, 0.2, 0.92, put(0, 2.38, 0));
      break;
    }
    case 'door':
      door(b, x, y, z, o.yaw, 0x8a8f9a, 0xa9a6a0);
      break;
    case 'signal':
      b.cyl('plain', 0x1a1d2a, 0.09, 0.12, 3.8, 6, { x, y: y + 1.9, z });
      b.box('plain', 0x11131d, 0.55, 1.1, 0.35, { x, y: y + 3.9, z });
      b.ball('glow', 0xe0903a, 0.14, 1, { x, y: y + 4.15, z: z - 0.19 });
      b.ball('plain', 0x23262f, 0.14, 1, { x, y: y + 3.65, z: z - 0.19 });
      for (let i = 0; i < 3; i++) b.box('plain', i % 2 ? 0x1a1d2a : 0xc9ccd6, 0.26, 0.4, 0.26, { x, y: y + 0.2 + i * 0.4, z });
      break;
    case 'brazier':
      break; // shrines are live things
  }
}

// ---------------------------------------------------------------- the four places

function grove(level: Level, c: Chunks): void {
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
}

function stairs(level: Level, c: Chunks): void {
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
}

function temple(level: Level, c: Chunks): void {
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
}

function lake(level: Level, c: Chunks): void {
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
}

export function buildProps(level: Level, c: Chunks): void {
  for (const o of layout.obstacles) obstacle(o, level, c);
  grove(level, c);
  stairs(level, c);
  temple(level, c);
  lake(level, c);
}
