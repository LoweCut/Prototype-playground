/** The three districts: floor, back wall, and the things that make each one itself. */
import * as THREE from 'three';
import { Build } from './kit';

export interface Mood {
  fog: number; sky: number; ground: number; sun: number; lamp: number;
  hemi: number; key: number;
}
export const MOODS: readonly Mood[] = [
  { fog: 0x6f8c94, sky: 0xd4eaf2, ground: 0x6d7a82, sun: 0xfff0dc, lamp: 0xffa640, hemi: 2.1, key: 1.7 },
  { fog: 0x6d7450, sky: 0xe6ecc4, ground: 0x6c6248, sun: 0xffe9bc, lamp: 0xffb13a, hemi: 2.2, key: 1.8 },
  { fog: 0x6e4438, sky: 0xf0d0c0, ground: 0x7c4c34, sun: 0xffdcb8, lamp: 0xff8a2a, hemi: 2.1, key: 1.8 },
];

export interface Moving { x: number; y: number; z: number; len: number; speed: number }
export interface Dressed {
  /** Where the two real lights hang. */
  lamps: [THREE.Vector3, THREE.Vector3];
  conveyor?: Moving;
}

const box = () => new THREE.BoxGeometry(1, 1, 1);
const pick = <T>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]!;

/** A sodium lamp: post or cord, shade, bulb, halo and the pool under it. */
function lamp(b: Build, x: number, z: number, y: number, set: 0 | 1, hung: boolean): THREE.Vector3 {
  if (hung) b.box(0.04, 5.6 - y, 0.04, 0x283238, 'plain', { x, y: y + (5.6 - y) / 2, z });
  else {
    b.cyl(0.055, 0.08, y, 6, 0x2c3a40, 'rust', { x, y: y / 2, z });
    b.cyl(0.14, 0.18, 0.12, 6, 0x2c3a40, 'rust', { x, y: 0.06, z });
  }
  b.cone(0.3, 0.24, 8, 0x2f4a4c, 'rust', { x, y: y + 0.14, z });
  b.glow(new THREE.IcosahedronGeometry(0.12, 0), 0xffe0a0, { x, y: y - 0.02, z });
  b.light(0x8a5418, 0.75, set, { x, y, z: z + 0.16 });
  b.light(0x4a2c0c, 1.7, set, { x, y: 0.015, z: z + 0.5 }, true, 0.7);
  return new THREE.Vector3(x, y - 0.15, z + 0.35);
}

function luggage(b: Build, r: () => number, x: number, z: number, n: number): void {
  let y = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 + r() * 0.5, h = 0.2 + r() * 0.22, c = pick(r, [0x8a5a3c, 0x4f6a66, 0x77434a, 0x9a8a62, 0x44546a]);
    const ry = (r() - 0.5) * 0.5, px = x + (r() - 0.5) * 0.25;
    b.box(w, h, 0.5, c, 'speckle', { x: px, y: y + h / 2, z, ry });
    b.box(0.07, h + 0.02, 0.52, 0x3a2e26, 'plain', { x: px - w * 0.25, y: y + h / 2, z, ry });
    b.box(0.07, h + 0.02, 0.52, 0x3a2e26, 'plain', { x: px + w * 0.25, y: y + h / 2, z, ry });
    y += h;
  }
  b.box(0.6, 0.08, 0.45, 0xeef4f6, 'snow', { x, y: y + 0.04, z });
}

function frost(b: Build, r: () => number, open: boolean): Dressed {
  // Platform, its worn edge, and the track bed below.
  b.box(26, 0.6, 5.8, 0xb8c6cc, 'snow', { x: 1, y: -0.3, z: 1.2 });
  b.box(26, 0.1, 0.22, 0xc9a352, 'speckle', { x: 1, y: -0.035, z: -1.62 });
  b.box(26, 0.55, 0.1, 0x5a6a70, 'brick', { x: 1, y: -0.35, z: -1.72 });
  b.box(26, 0.1, 6, 0x6b7a82, 'speckle', { x: 1, y: -0.75, z: -4.7 });
  for (let x = -10; x < 13; x += 0.6) b.box(0.18, 0.08, 1.5, 0x4a3c34, 'plank', { x, y: -0.66, z: -2.8 });
  for (const z of [-2.35, -3.25]) b.box(26, 0.1, 0.09, 0x8d9aa2, 'rust', { x: 1, y: -0.58, z });
  // Trodden snow and grit on the platform.
  for (let i = 0; i < 26; i++) {
    const z = r() < 0.5 ? -1.1 - r() * 0.4 : 0.9 + r() * 1.4;
    b.rock(0.1 + r() * 0.22, 0xdfe9ec, 'snow', { x: -6 + r() * 14, y: -0.02, z, sy: 0.3, ry: r() * 6 });
  }
  // Back wall with arched tunnel mouths.
  b.box(28, 15, 0.4, 0x7d9ca0, 'brick', { x: 1, y: 6.5, z: -6.4 });
  for (let x = -9.5 + r() * 1.5; x < 13; x += 3.4) {
    b.box(0.5, 6, 0.5, 0x9ab2b4, 'brick', { x, y: 2.3, z: -6.1 });
    b.box(0.72, 0.2, 0.7, 0xc6d6d8, 'snow', { x, y: 3.6, z: -6.05 });
    b.add(new THREE.CircleGeometry(1.15, 9, 0, Math.PI), 0x2c444c, 'plain', { x: x + 1.7, y: 2.2, z: -6.18 });
    b.box(2.3, 3, 0.05, 0x2c444c, 'plain', { x: x + 1.7, y: 0.7, z: -6.19 });
  }
  b.box(28, 0.25, 0.6, 0xb9cbce, 'snow', { x: 1, y: 4.55, z: -6 });
  // The dead train, sunk in drifts.
  const cx = -1.2 + (r() - 0.5) * 2.4;
  const car = (x: number, len: number, body: number) => {
    b.box(len, 1.9, 1.3, body, 'rust', { x, y: 0.5, z: -4.3 });
    b.box(len + 0.04, 0.16, 1.34, 0xd9c9a0, 'speckle', { x, y: 0.3, z: -4.3 });
    b.cyl(0.68, 0.68, len, 8, 0x4a6266, 'rust', { x, y: 1.45, z: -4.3, rz: Math.PI / 2, sx: 0.55 });
    b.box(len * 0.96, 0.22, 1.2, 0xeaf2f4, 'snow', { x, y: 1.85, z: -4.3 });
    for (let w = -len / 2 + 0.55; w < len / 2 - 0.3; w += 0.85) {
      const lit = r() < 0.16;
      b.box(0.62, 0.6, 0.06, 0xc3d2d4, 'plain', { x: x + w, y: 0.95, z: -3.66 });
      if (lit) b.glow(box(), 0xd9a45a, { x: x + w, y: 0.95, z: -3.62, sx: 0.5, sy: 0.48, sz: 0.04 });
      else b.box(0.5, 0.48, 0.04, 0x25363e, 'plain', { x: x + w, y: 0.95, z: -3.62 });
    }
  };
  car(cx, 5.4, 0x557a7a);
  car(cx + 6.3, 5.6, 0x6a5a5e);
  for (let i = 0; i < 16; i++) {
    b.rock(0.4 + r() * 0.6, pick(r, [0xe6eef0, 0xd3e0e4]), 'snow', { x: -8 + i * 1.15 + r(), y: -0.55, z: -3.5 + r() * 0.5, sy: 0.55, ry: r() * 6 });
  }
  // A canopy beam hung with icicles.
  b.box(26, 0.28, 0.5, 0x3c5054, 'rust', { x: 1, y: 4.25, z: -1.9 });
  b.box(26, 0.14, 0.62, 0xeef5f7, 'snow', { x: 1, y: 4.45, z: -1.9 });
  for (let x = -8; x < 11; x += 0.18 + r() * 0.3) {
    const h = 0.12 + r() * r() * 0.75;
    b.cone(0.03 + h * 0.07, h, 5, 0xcfeaf2, 'plain', { x, y: 4.11 - h / 2, z: -1.75 + r() * 0.12, rx: Math.PI });
  }
  // The clock that stopped.
  if (open) {
    const x = -0.3 + r() * 1.2, y = 3.25, z = -2;
    b.box(0.06, 0.7, 0.06, 0x2c3a40, 'plain', { x, y: y + 0.65, z });
    b.cyl(0.42, 0.42, 0.16, 12, 0x2f4a4c, 'rust', { x, y, z, rx: Math.PI / 2 });
    b.cyl(0.34, 0.34, 0.18, 12, 0xe6dcc0, 'speckle', { x, y, z, rx: Math.PI / 2 });
    b.box(0.04, 0.26, 0.02, 0x20262a, 'plain', { x: x - 0.06, y: y + 0.09, z: z + 0.1, rz: 0.55 });
    b.box(0.05, 0.18, 0.02, 0x20262a, 'plain', { x: x + 0.07, y: y - 0.04, z: z + 0.1, rz: 1.1 });
  }
  luggage(b, r, -3.5 - r() * 0.4, -1.15, 3 + Math.floor(r() * 2));
  luggage(b, r, -2.85, -1.35, 1 + Math.floor(r() * 2));
  luggage(b, r, 4.5 + r() * 0.5, -1.25, 2 + Math.floor(r() * 2));
  return { lamps: [lamp(b, -2.55 + r() * 0.3, -1.5, 2.55, 0, false), lamp(b, 3.85 + r() * 0.3, -1.5, 2.85, 1, false)] };
}

function mushroom(b: Build, r: () => number, x: number, z: number, size: number, cap: number): void {
  const lean = (r() - 0.5) * 0.3;
  b.cyl(0.09 * size, 0.14 * size, 0.7 * size, 6, 0xd5cfa6, 'speckle', { x, y: 0.35 * size, z, rz: lean });
  const top = x - Math.sin(lean) * 0.7 * size;
  b.add(new THREE.SphereGeometry(0.4 * size, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), cap, 'moss', { x: top, y: 0.66 * size, z, sy: 0.75, rz: lean });
  b.cyl(0.4 * size, 0.1 * size, 0.08 * size, 8, 0x8f8660, 'plain', { x: top, y: 0.64 * size, z, rz: lean });
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + r() * 2.1;
    b.glow(new THREE.IcosahedronGeometry(0.035 * size, 0), 0xc4e6a0, { x: top + Math.cos(a) * 0.3 * size, y: 0.82 * size, z: z + Math.sin(a) * 0.3 * size });
  }
}

function mildew(b: Build, r: () => number, open: boolean): Dressed {
  b.box(26, 0.6, 9, 0x9a8a60, 'plank', { x: 1, y: -0.3, z: -0.5 });
  for (let i = 0; i < 22; i++) {
    const z = r() < 0.6 ? -1 - r() * 1.6 : 0.95 + r() * 1.4;
    b.box(0.22 + r() * 0.1, 0.012, 0.15, pick(r, [0xe4dcba, 0xcfc59a, 0xd8cca8]), 'paper', { x: -6 + r() * 14, y: 0.008 + r() * 0.004, z, ry: r() * 3 });
    if (i % 3 === 0) b.cyl(0.25 + r() * 0.3, 0.3 + r() * 0.3, 0.02, 7, 0x6f7c3c, 'moss', { x: -6 + r() * 14, y: 0.004, z: -1.3 - r() });
  }
  // The pigeonhole wall.
  b.box(26, 14, 0.2, 0x55583a, 'moss', { x: 1, y: 6.9, z: -3.75 });
  for (const y of [5.4, 7.6, 10]) b.box(26, 0.16, 0.3, 0x6c6436, 'plank', { x: 1, y, z: -3.6 });
  const W = 0.62, H = 0.52, x0 = -8.6, rows = 7;
  for (let row = 0; row <= rows; row++) b.box(20, 0.07, 0.42, 0x8a7444, 'plank', { x: x0 + 10, y: 0.3 + row * H, z: -3.45 });
  for (let i = 0; i <= 32; i++) b.box(0.07, rows * H, 0.4, 0x7a663c, 'plank', { x: x0 + i * W, y: 0.3 + (rows * H) / 2, z: -3.46 });
  for (let i = 0; i < 32; i++) for (let row = 0; row < rows; row++) {
    const roll = r();
    const x = x0 + (i + 0.5) * W, y = 0.34 + row * H;
    if (roll < 0.34) {
      const h = 0.12 + r() * 0.24;
      b.box(0.34 + r() * 0.14, h, 0.1, pick(r, [0xd6cba2, 0xbfae7c, 0xc9c6a8, 0xa98a62]), 'paper', { x, y: y + h / 2, z: -3.45, rz: (r() - 0.5) * 0.25 });
    } else if (roll < 0.39) b.rock(0.2, pick(r, [0xc49a34, 0x8c9c40]), 'moss', { x, y: y + 0.08, z: -3.4, sy: 0.6 });
  }
  // Pneumatic tubes.
  const ty = 3.55 + r() * 0.25;
  b.cyl(0.15, 0.15, 24, 8, 0x83a89c, 'rust', { x: 1, y: ty, z: -2.9, rz: Math.PI / 2 });
  b.cyl(0.1, 0.1, 24, 6, 0xb59a50, 'rust', { x: 1, y: ty + 0.42, z: -3.1, rz: Math.PI / 2 });
  for (let x = -8 + r(); x < 11; x += 1.9) b.cyl(0.2, 0.2, 0.14, 8, 0x4c6458, 'rust', { x, y: ty, z: -2.9, rz: Math.PI / 2 });
  for (const x of [-3.4 + r() * 0.4, 4.5 + r() * 0.4]) {
    b.cyl(0.13, 0.13, ty - 1.1, 8, 0x83a89c, 'rust', { x, y: 1.1 + (ty - 1.1) / 2, z: -2.8 });
    b.cyl(0.2, 0.13, 0.25, 8, 0x4c6458, 'rust', { x, y: 1.05, z: -2.8 });
    b.rock(0.2, 0x4c6458, 'rust', { x, y: ty, z: -2.85 });
  }
  // Sorting tables.
  for (const [x, z] of [[-3.7, -1.7], [4.4, -1.8], ...(open ? [[1.5, -2.55]] : [])] as [number, number][]) {
    b.box(1.6, 0.12, 0.75, 0x6e5432, 'plank', { x, y: 0.72, z });
    for (const dx of [-0.68, 0.68]) b.box(0.12, 0.7, 0.6, 0x584228, 'plank', { x: x + dx, y: 0.35, z });
    for (let i = 0; i < 4; i++) {
      const h = 0.06 + r() * 0.3;
      b.box(0.24, h, 0.3, pick(r, [0xe0d8b4, 0xc8b884, 0xb89c74]), 'paper', { x: x - 0.55 + i * 0.36, y: 0.78 + h / 2, z, ry: (r() - 0.5) * 0.6 });
    }
  }
  const caps = [0xcf9a2c, 0x97a640, 0xb8742e, 0x7f9a62];
  for (const [x, z, s] of [[-2.9, -2.4, 1.5], [-4.6, -1.2, 1.9], [-2.6, -1.25, 0.7], [4.0, -2.5, 1.7], [5.4, -1.4, 2.1], [3.7, -1.15, 0.6], [6.6, -2.6, 2.4], [-6.2, -2.2, 2.6]] as [number, number, number][]) {
    mushroom(b, r, x + (r() - 0.5) * 0.5, z, s * (0.8 + r() * 0.35), pick(r, caps));
  }
  return { lamps: [lamp(b, -2.35 + r() * 0.3, -1.7, 2.6, 0, true), lamp(b, 2.9 + r() * 0.5, -1.7, 3.0, 1, true)] };
}

function chain(b: Build, x: number, z: number, down: number): void {
  for (let y = 6, i = 0; y > down; y -= 0.17, i++) {
    b.add(new THREE.TorusGeometry(0.085, 0.022, 3, 6), 0x4a4044, 'rust', { x, y, z, ry: i % 2 ? Math.PI / 2 : 0, sy: 1.3 });
  }
  b.add(new THREE.TorusGeometry(0.13, 0.03, 3, 8, Math.PI * 1.4), 0x5a4a44, 'rust', { x, y: down - 0.12, z, rz: 2.6 });
}

/** A brick oven mouth with a fire in it. */
function oven(b: Build, r: () => number, x: number, z: number, w: number, set: 0 | 1): void {
  const spring = 1.05;
  b.box(w * 2, spring, 0.08, 0x2a1512, 'plain', { x, y: spring / 2, z });
  b.add(new THREE.CircleGeometry(w, 9, 0, Math.PI), 0x2a1512, 'plain', { x, y: spring, z: z + 0.04 });
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    b.box(0.3, 0.26, 0.34, pick(r, [0xb5694a, 0x9c5640, 0xc47a52]), 'speckle', { x: x + Math.cos(a) * (w + 0.1), y: spring + Math.sin(a) * (w + 0.1), z: z + 0.1, rz: a - Math.PI / 2 });
  }
  for (const s of [-1, 1]) b.box(0.28, spring, 0.34, 0xa65e44, 'brick', { x: x + s * (w + 0.1), y: spring / 2, z: z + 0.1 });
  for (let i = 0; i < 7; i++) {
    const fx = x + (i / 6 - 0.5) * w * 1.6, h = 0.3 + r() * 0.65;
    b.glow(new THREE.ConeGeometry(0.17, h, 5), pick(r, [0xff7a1e, 0xffa02c, 0xe8541a]), { x: fx, y: 0.1 + h / 2, z: z + 0.1 });
    b.glow(new THREE.ConeGeometry(0.08, h * 0.55, 4), 0xffd870, { x: fx, y: 0.1 + h * 0.27, z: z + 0.22 });
  }
  b.box(w * 2, 0.14, 0.4, 0x33282a, 'rust', { x, y: 0.07, z: z + 0.16 });
  b.light(0x702808, w * 1.9, set, { x, y: 0.75, z: z + 0.45 });
  b.light(0x4a1c06, w * 1.8, set, { x, y: 0.016, z: z + 1 }, true, 0.8);
}

function coal(b: Build, r: () => number, x: number, z: number): void {
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.65, s = 0.1 + r() * 0.15;
    b.rock(s, pick(r, [0x2a2830, 0x383440, 0x221f26]), 'speckle', { x: x + Math.cos(a) * d, y: (0.65 - d) * 0.6, z: z + Math.sin(a) * d * 0.5, rx: r() * 3, ry: r() * 3 });
  }
}

function kiln(b: Build, r: () => number, open: boolean): Dressed {
  b.box(26, 0.6, 9, 0x82706a, 'brick', { x: 1, y: -0.3, z: -0.5 });
  for (let i = 0; i < 24; i++) {
    const z = r() < 0.6 ? -1 - r() * 1.4 : 0.95 + r() * 1.3;
    b.rock(0.05 + r() * 0.08, pick(r, [0x3a3238, 0x6a5650, 0x8a7a70]), 'speckle', { x: -6 + r() * 14, y: 0.02, z, sy: 0.4, ry: r() * 6 });
  }
  b.box(28, 15, 0.4, 0x584a50, 'brick', { x: 1, y: 6.5, z: -3.7 });
  for (const y of [6, 8.8]) b.box(28, 0.3, 0.3, 0x5a3a36, 'rust', { x: 1, y, z: -3.45 });
  const shift = (r() - 0.5) * 0.7;
  oven(b, r, -2.9 + shift, -3.45, 0.85, 0);
  oven(b, r, 0.3 + shift, -3.45, open ? 1.05 : 0.9, 1);
  oven(b, r, 3.5 + shift, -3.45, 0.85, 0);
  oven(b, r, -6.1 + shift, -3.45, 0.9, 1);
  oven(b, r, 6.7 + shift, -3.45, 0.9, 1);
  for (const x of [-4.5, -1.3, 1.9, 5.1]) {
    b.box(0.45, 6, 0.3, 0x453c44, 'brick', { x: x + shift, y: 3, z: -3.45 });
    b.box(0.62, 0.18, 0.4, 0x4a3a3c, 'rust', { x: x + shift, y: 2.6, z: -3.45 });
  }
  b.cyl(0.14, 0.14, 24, 7, 0x5c6a6a, 'rust', { x: 1, y: 3.55, z: -3.25, rz: Math.PI / 2 });
  for (const [x, down] of [[-3.3, 2.5], [-0.8, 3.5], [1.6, 3.2], [4.6, 2.3], [5.3, 3.0]] as [number, number][]) chain(b, x + r() * 0.4, -2.2, down + r() * 0.3);
  coal(b, r, -3.9 - r() * 0.3, -1.3);
  coal(b, r, 4.7 + r() * 0.4, -1.4);
  // The conveyor that feeds the fires.
  const belt = { x: -7, y: 0.66, z: -2.15, len: 16, speed: 0.45 };
  b.box(belt.len, 0.12, 0.55, 0x3c3438, 'rust', { x: belt.x + belt.len / 2, y: 0.56, z: belt.z });
  for (const dz of [-0.3, 0.3]) b.box(belt.len, 0.1, 0.06, 0x8a6a4a, 'rust', { x: belt.x + belt.len / 2, y: 0.64, z: belt.z + dz });
  for (let x = belt.x + 0.3; x < belt.x + belt.len; x += 1.35) {
    b.box(0.1, 0.5, 0.45, 0x4a3c3c, 'rust', { x, y: 0.25, z: belt.z });
    b.cyl(0.09, 0.09, 0.62, 6, 0x6a5650, 'rust', { x, y: 0.53, z: belt.z, rx: Math.PI / 2 });
  }
  return { lamps: [lamp(b, -2.3 + r() * 0.3, -1.6, 2.7, 0, true), lamp(b, 3.2 + r() * 0.4, -1.6, 3.05, 1, true)], conveyor: belt };
}

/** Low dark shapes in front of the lane, and tall ones only a wide screen sees. */
function foreground(b: Build, r: () => number, district: 0 | 1 | 2): void {
  const dark = [0x2c444e, 0x383c24, 0x34201e][district]!;
  for (let x = -6; x < 9; x += 1.3 + r() * 1.7) {
    const z = 1.55 + r() * 0.8, s = 0.16 + r() * 0.16;
    if (district === 0) {
      if (r() < 0.55) b.rock(s * 1.5, dark, 'speckle', { x, y: 0, z, sy: 0.6, ry: r() * 6 });
      else b.box(s * 2.4, s * 1.5, 0.35, dark, 'speckle', { x, y: s * 0.7, z, ry: r() - 0.5, rz: (r() - 0.5) * 0.3 });
    } else if (district === 1) {
      for (let i = 0; i < 3; i++) {
        const k = s * (0.5 + r() * 0.6), px = x + (i - 1) * 0.28;
        b.cyl(k * 0.2, k * 0.25, k * 1.6, 5, dark, 'plain', { x: px, y: k * 0.8, z });
        b.cone(k, k * 0.8, 7, dark, 'moss', { x: px, y: k * 1.8, z });
      }
    } else for (let i = 0; i < 4; i++) b.rock(s * (0.6 + r() * 0.5), dark, 'speckle', { x: x + (r() - 0.5) * 0.7, y: r() * 0.12, z, ry: r() * 6, rx: r() * 3 });
  }
  for (const [x, z] of [[-5.1, 0.6], [6.7, 0.4]] as [number, number][]) {
    b.box(0.4, 7, 0.4, dark, district === 2 ? 'brick' : 'rust', { x: x + (r() - 0.5) * 0.4, y: 3.2, z });
    b.box(0.7, 0.3, 0.7, dark, 'rust', { x, y: 0.15, z });
    b.box(1.3, 0.14, 0.2, dark, 'rust', { x: x + (x < 0 ? 0.6 : -0.6), y: 4.3, z, rz: x < 0 ? -0.1 : 0.1 });
  }
}

/** `open` leaves the middle of the backdrop free for a prop or a boss. */
export function dress(b: Build, district: 0 | 1 | 2, r: () => number, open: boolean): Dressed {
  const made = [frost, mildew, kiln][district]!(b, r, open);
  foreground(b, r, district);
  return made;
}
