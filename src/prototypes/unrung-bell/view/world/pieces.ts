/** Set pieces used by more than one region. */
import * as THREE from 'three';
import type { Builder, Put } from './kit';
import { between, rand } from './common';

export function lantern(b: Builder, x: number, y: number, z: number, yaw: number, stone: number, lit = true): void {
  const put = (dy: number): Put => ({ x, y: y + dy, z, ry: yaw, ground: y });
  b.box('concrete', stone, 0.7, 0.18, 0.7, put(0.09));
  b.box('concrete', stone, 0.24, 1, 0.24, put(0.65));
  b.box('concrete', stone, 0.6, 0.12, 0.6, put(1.2));
  b.box(lit ? 'glow' : 'plain', lit ? 0xd99052 : 0x1b1820, 0.34, 0.34, 0.34, { x, y: y + 1.43, z, ry: yaw });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('concrete', stone, 0.07, 0.36, 0.07, { x: x + sx * 0.2, y: y + 1.44, z: z + sz * 0.2 });
  b.cyl('concrete', stone, 0.08, 0.62, 0.34, 4, { x, y: y + 1.79, z, ry: yaw + Math.PI / 4 });
}

/** A colossal head, eyes shut, sunk to the cheeks. `s` is roughly its radius. */
export function head(b: Builder, x: number, y: number, z: number, s: number, yaw: number, stone: number, lean = 0.2): void {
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

export function rock(b: Builder, x: number, y: number, z: number, r: number, color: number): void {
  const g = new THREE.IcosahedronGeometry(r, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.5 * Math.abs(Math.sin(p.getX(i) * 7.1 + p.getY(i) * 3.3 + p.getZ(i) * 5.7));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  b.add('earth', g, color, { x, y: y + r * 0.25, z, ry: x * 3, ground: y, fade: r });
}

/** Storey lines and blind slot windows down a monolith: scale you can count. */
export function slots(b: Builder, x: number, top: number, z: number, w: number, d: number, yaw: number, dark: number, band: number): void {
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

/** A lone door in its frame, a little open, leading nowhere. */
export function door(b: Builder, x: number, y: number, z: number, yaw: number, frame: number, leaf: number, s = 1): void {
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

/** Two posts and two crossbeams: the shrine-gate shape, in concrete or old lacquer. */
export function archway(b: Builder, x: number, y: number, z: number, yaw: number, width: number, height: number, color: number): void {
  const side = (k: number): [number, number] => [x + Math.cos(yaw) * k, z - Math.sin(yaw) * k];
  for (const k of [-1, 1]) {
    const [px, pz] = side((k * width) / 2);
    b.box('concrete', color, 0.6, height + 1, 0.6, { x: px, y: y + height / 2 - 0.5, z: pz, ry: yaw, ground: y });
  }
  b.box('concrete', color, width + 2.6, 0.55, 0.8, { x, y: y + height, z, ry: yaw });
  b.box('concrete', color, width + 0.7, 0.32, 0.5, { x, y: y + height - 1, z, ry: yaw });
}
