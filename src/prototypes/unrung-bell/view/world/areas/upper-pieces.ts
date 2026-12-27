/** Set pieces of the two highest regions: marble, gold, rose canopies, obsidian and chain. */
import * as THREE from 'three';
import { layout, outside } from '../../../sim/level';
import type { AreaId, Level } from '../../../types';
import type { Builder, Put, Surface } from '../kit';
import { between, rand, TAU } from '../common';

export const MARBLE = 0xe9f0dc, MARBLE_SHADE = 0xa8c8c0, GOLD = 0xe8ac38, BRONZE = 0xa86a2c, OBSIDIAN = 0x3a2458, OBSIDIAN_LIT = 0x5a3a82, INKY = 0x1a0e24;

type V = [number, number, number];
type Shade = Pick<Put, 'ground' | 'fade'>;

/** Something made in its own space, then turned and stood where it belongs. */
export function stand(b: Builder, x: number, y: number, z: number, yaw = 0, s = 1, shade: Shade = {}): (surface: Surface, shape: THREE.BufferGeometry, color: number, px?: number, py?: number, pz?: number, rx?: number, ry?: number, rz?: number) => void {
  const g = new THREE.Object3D();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  g.scale.setScalar(s);
  g.updateMatrix();
  return (surface, shape, color, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0) => {
    shape.rotateX(rx).rotateZ(rz).rotateY(ry).translate(px, py, pz).applyMatrix4(g.matrix);
    b.add(surface, shape, color, shade);
  };
}

/** A bent, tapering run of rod through `pts`: trunks, horns, limbs. */
export function limb(pts: readonly V[], radii: readonly number[], sides = 6): THREE.BufferGeometry {
  const pos: number[] = [], rings: THREE.Vector3[][] = [];
  const dir = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, c = pts[Math.min(pts.length - 1, i + 1)]!;
    q.setFromUnitVectors(up, dir.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize());
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < sides; k++) ring.push(new THREE.Vector3(Math.cos((k / sides) * TAU) * radii[i]!, 0, Math.sin((k / sides) * TAU) * radii[i]!).applyQuaternion(q).add(dir.set(...pts[i]!)));
    rings.push(ring);
  }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => void pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) {
    const a = rings[i]![k]!, b = rings[i]![(k + 1) % sides]!, c = rings[i + 1]![(k + 1) % sides]!, d = rings[i + 1]![k]!;
    tri(a, c, b);
    if (radii[i + 1]! > 0) tri(a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A flat outline given thickness, centred on z. */
export function cut(points: readonly (readonly [number, number])[], depth: number, holes: readonly (readonly (readonly [number, number])[])[] = []): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

export const lathe = (profile: readonly (readonly [number, number])[], sides = 10): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

/** A fluted shaft from y 0 to h. A broken one ends in a jagged slant. */
function shaft(r: number, h: number, broken: boolean, flutes = 9): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.84, r, h, flutes * 2, 1, !broken);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = Math.round((a / TAU) * flutes * 2);
    if (x || z) { const f = k & 1 ? 0.86 : 1; p.setX(i, x * f); p.setZ(i, z * f); }
    if (broken && p.getY(i) > 0) p.setY(i, p.getY(i) + Math.sin(a + 1) * r * 0.8 + (k & 1 ? r * 0.3 : -r * 0.2));
  }
  return g.translate(0, h / 2, 0);
}

/** A marble column with a gold capital. `h` is to the top of the abacus. */
export function column(b: Builder, x: number, y: number, z: number, h: number, r: number, o: { broken?: boolean; yaw?: number; stone?: number; trim?: number; plinth?: number; lean?: number } = {}): void {
  const stone = o.stone ?? MARBLE, trim = o.trim ?? GOLD, side = o.plinth ?? r * 2.4;
  const put = stand(b, x, y, z, o.yaw ?? 0, 1, { ground: y - 0.3, fade: Math.min(2.4, h * 0.5) });
  put('concrete', new THREE.BoxGeometry(side, 0.34, side), stone, 0, 0.17, 0);
  put('concrete', lathe([[r * 1.18, 0], [r * 1.22, 0.12], [r, 0.2], [r * 1.08, 0.3]], 12), stone, 0, 0.3, 0);
  put('plain', new THREE.CylinderGeometry(r * 1.04, r * 1.06, 0.09, 12), trim, 0, 0.62, 0);
  const body = h - (o.broken ? 0.6 : 1.3);
  put('concrete', shaft(r, body, !!o.broken), stone, 0, 0.6, 0, 0, 0, o.lean ?? 0);
  if (o.broken) return;
  put('plain', new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.1, 12), trim, 0, h - 0.68, 0);
  put('plain', lathe([[r * 0.82, 0], [r * 0.9, 0.14], [r * 1.34, 0.42], [r * 1.3, 0.5]], 12), trim, 0, h - 0.7, 0);
  put('concrete', new THREE.BoxGeometry(r * 2.8, 0.22, r * 2.8), stone, 0, h - 0.11, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put('plain', new THREE.TorusGeometry(r * 0.24, r * 0.09, 3, 7), trim, sx * r * 1.18, h - 0.4, sz * r * 1.2);
}

/** A colossus of a fallen hero: crest, round shield, long spear. About 3.4 m tall at s = 1, feet on y. */
export function hero(b: Builder, x: number, y: number, z: number, yaw: number, s: number, o: { headless?: boolean; snapped?: boolean; stone?: number; detail?: boolean } = {}): void {
  const stone = o.stone ?? MARBLE, dim = new THREE.Color(stone).multiplyScalar(0.74).getHex();
  const put = stand(b, x, y, z, yaw, s, { ground: y, fade: s * 1.6 });
  put('concrete', new THREE.BoxGeometry(1.3, 0.26, 1.2), dim, 0, 0.13);
  put('concrete', new THREE.BoxGeometry(1.1, 0.34, 1), stone, 0, 0.42);
  put('plain', new THREE.BoxGeometry(1.14, 0.08, 1.04), GOLD, 0, 0.5);
  // A wide, planted stance.
  put('concrete', limb([[-0.14, 1.72, 0], [-0.25, 1.18, 0.14], [-0.34, 0.6, 0.18]], [0.17, 0.11, 0.08]), stone);
  put('concrete', limb([[0.14, 1.72, 0], [0.27, 1.16, -0.04], [0.36, 0.6, -0.2]], [0.17, 0.11, 0.08]), stone);
  for (const [gx, gz, sx] of [[-0.3, 0.17, -1], [0.33, -0.13, 1]] as const) put('plain', new THREE.CylinderGeometry(0.125, 0.085, 0.42, 6), GOLD, gx, 0.9, gz, 0, 0, sx * 0.14);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    put('concrete', cut([[-0.1, 0], [0.1, 0], [0.12, -0.34], [0, -0.44], [-0.12, -0.34]], 0.05), i & 1 ? dim : stone, Math.sin(a) * 0.25, 1.86, Math.cos(a) * 0.19, -0.2, a, 0);
  }
  put('plain', new THREE.CylinderGeometry(0.27, 0.29, 0.14, 10), GOLD, 0, 1.86);
  put('concrete', lathe([[0.25, 0], [0.24, 0.14], [0.4, 0.48], [0.47, 0.66], [0.32, 0.8], [0.12, 0.86]], 10).scale(1, 1, 0.62), stone, 0, 1.9);
  for (const sx of [-1, 1]) put('plain', new THREE.SphereGeometry(0.2, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1.1, 0.8, 1), GOLD, sx * 0.47, 2.52, 0, 0, 0, -sx * 0.35);
  if (!o.headless) {
    put('concrete', lathe([[0, 0], [0.13, 0.04], [0.18, 0.2], [0.16, 0.34], [0, 0.42]], 9), stone, 0, 2.76);
    put('plain', cut([[-0.13, 0.19], [0.13, 0.19], [0.13, 0.13], [0.03, 0.12], [0.02, 0.02], [-0.02, 0.02], [-0.03, 0.12], [-0.13, 0.13]], 0.04), INKY, 0, 2.77, 0.17);
    put('plain', cut([[0.26, 0.3], [0.3, 0.56], [0.08, 0.74], [-0.22, 0.68], [-0.42, 0.34], [-0.36, 0.02], [-0.24, 0.3], [-0.12, 0.44], [0.08, 0.46]], 0.09), GOLD, 0, 2.76, 0, 0, Math.PI / 2, 0);
  } else put('concrete', limb([[0, 2.72, 0], [0.02, 2.86, 0]], [0.11, 0.07]), dim);
  // Spear arm out, shield arm across.
  put('concrete', limb([[-0.48, 2.5, 0], [-0.74, 2.08, 0.04], [-0.72, 1.98, 0.36]], [0.13, 0.09, 0.07]), stone);
  put('concrete', limb([[0.48, 2.5, 0], [0.66, 2.04, 0.1], [0.42, 1.92, 0.36]], [0.13, 0.09, 0.07]), stone);
  const tip = o.snapped ? 2.5 : 3.75;
  put('plain', new THREE.CylinderGeometry(0.04, 0.045, tip - 0.3, 6), BRONZE, -0.72, (tip + 0.3) / 2, 0.38);
  if (!o.snapped) put('plain', cut([[0, 0.6], [0.14, 0.2], [0.05, 0], [-0.05, 0], [-0.14, 0.2]], 0.05), GOLD, -0.72, tip, 0.38);
  put('concrete', new THREE.CylinderGeometry(0.56, 0.56, 0.1, 18), dim, 0.44, 1.86, 0.48, Math.PI / 2, 0.16, 0);
  put('plain', new THREE.TorusGeometry(0.55, 0.06, 4, 18), GOLD, 0.445, 1.86, 0.535, 0, 0.16, 0);
  put('plain', new THREE.ConeGeometry(0.17, 0.16, 8), GOLD, 0.46, 1.86, 0.6, Math.PI / 2, 0.16, 0);
  put('plain', cut([[-0.3, 0], [-0.08, 0.06], [0, 0.34], [0.08, 0.06], [0.3, 0], [0.08, -0.06], [0, -0.34], [-0.08, -0.06]], 0.02), BRONZE, 0.455, 1.86, 0.55, 0, 0.16, 0);
  put('concrete', cut([[-0.42, 0], [0.42, 0], [0.66, -1.35], [0.4, -1.2], [0.3, -1.75], [0.08, -1.42], [-0.16, -1.85], [-0.3, -1.3], [-0.62, -1.55]], 0.06), o.stone ? dim : 0x2f8c84, 0, 2.54, -0.3, 0.16);
}

/** A gold amphora on a small marble foot; 1.3 m at s = 1. */
export function urn(b: Builder, x: number, y: number, z: number, s = 1): void {
  const put = stand(b, x, y, z, 0.4, s, { ground: y, fade: s });
  put('concrete', new THREE.BoxGeometry(0.6, 0.24, 0.6), MARBLE, 0, 0.12);
  put('plain', lathe([[0.16, 0], [0.1, 0.1], [0.34, 0.4], [0.38, 0.62], [0.13, 0.86], [0.12, 1], [0.24, 1.08]], 10), GOLD, 0, 0.24);
  put('plain', new THREE.CylinderGeometry(0.385, 0.385, 0.09, 10), INKY, 0, 0.82);
  for (const sx of [-1, 1]) put('plain', new THREE.TorusGeometry(0.17, 0.035, 3, 8, Math.PI), BRONZE, sx * 0.24, 1.08, 0, 0, 0, -sx * Math.PI / 2);
}

/** A gold fire bowl on three legs. Returns the height of the flame's heart, for a lamp. */
export function brazier(b: Builder, x: number, y: number, z: number, s = 1): number {
  const put = stand(b, x, y, z, x * 2, s, { ground: y - 0.4, fade: s });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    put('plain', limb([[Math.sin(a) * 0.48, 0, Math.cos(a) * 0.48], [Math.sin(a) * 0.14, 0.55, Math.cos(a) * 0.14], [Math.sin(a) * 0.34, 1.1, Math.cos(a) * 0.34]], [0.07, 0.05, 0.06], 4), BRONZE);
  }
  put('plain', lathe([[0.12, 0], [0.44, 0.14], [0.56, 0.36], [0.5, 0.4]], 10), GOLD, 0, 1);
  put('glow', new THREE.CylinderGeometry(0.47, 0.47, 0.04, 10), 0xd86818, 0, 1.34);
  for (const [dx, dz, h, r, c] of [[0, 0, 0.85, 0.24, 0xffa828], [-0.2, 0.08, 0.5, 0.14, 0xe86818], [0.18, -0.1, 0.6, 0.15, 0xf07a1c], [0.02, 0.2, 0.36, 0.11, 0xffd060]] as const) {
    put('glow', limb([[dx, 1.34, dz], [dx * 1.3, 1.34 + h * 0.35, dz], [dx * 0.5 + 0.07, 1.34 + h, dz]], [r, r * 0.7, 0], 5), c);
  }
  return y + 1.8 * s;
}

/** One flat clump of canopy: a low dome whose ragged points droop. */
function clump(put: ReturnType<typeof stand>, x: number, y: number, z: number, r: number, color: number, turn: number): void {
  const n = 22, pos: number[] = [];
  const rim = (i: number): V => {
    const a = (i / n) * TAU + turn, tip = !(i & 1), k = r * (tip ? 1.08 + 0.2 * Math.sin((i % n) * 2.3 + turn) : 0.78);
    return [Math.cos(a) * k, tip ? -r * 0.13 : 0, Math.sin(a) * k * 0.72];
  };
  for (let i = 0; i < n; i++) pos.push(0, r * 0.34, 0, ...rim(i + 1), ...rim(i), 0, -r * 0.08, 0, ...rim(i), ...rim(i + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  put('earth', g, color, x, y, z);
}

/** A wind-bent tree with flat rose canopies and trailing ribbons. About 5 m at s = 1. */
export function tree(b: Builder, x: number, y: number, z: number, s: number, yaw: number): void {
  const put = stand(b, x, y, z, yaw, s, { ground: y, fade: s });
  const bark = 0x5c2450;
  put('planks', limb([[0, -0.3, 0], [-0.25, 1.2, 0], [0.15, 2.4, 0.1], [1, 3.4, 0.1], [2.1, 3.9, 0]], [0.42, 0.28, 0.2, 0.12, 0.04]), bark);
  put('planks', limb([[0.1, 2.3, 0.1], [-0.8, 3.2, -0.4], [-0.6, 4.3, -0.3], [0.5, 4.8, -0.2]], [0.16, 0.11, 0.07, 0.03]), bark);
  put('planks', limb([[0.2, 2.6, 0.1], [0.6, 3, 0.9], [1.6, 3.1, 1.3]], [0.11, 0.07, 0.03], 5), bark);
  for (const [cx, cy, cz, r] of [[2.2, 4, 0, 1.25], [0.5, 4.9, -0.3, 1.5], [1.7, 3.2, 1.3, 0.9], [-0.9, 3.9, -0.5, 0.85]] as const) {
    clump(put, cx - 0.1, cy - 0.12, cz, r * 1.08, 0x8a1c5c, cx);
    clump(put, cx + 0.2, cy + 0.14, cz, r * 0.86, 0xe04486, cx + 2);
    clump(put, cx + 0.45, cy + 0.36, cz + 0.1, r * 0.48, 0xff86ac, cx + 4);
  }
  for (let i = 0; i < 9; i++) {
    const rx = -0.6 + i * 0.36 + Math.sin(i * 3.7) * 0.2, ry = 3.9 + Math.sin(i * 1.9) * 0.4, len = 0.9 + Math.abs(Math.sin(i * 5.1));
    put('earth', cut([[-0.07, 0], [0.07, 0], [0.16, -len * 0.6], [0.34, -len], [0.04, -len * 0.62]], 0.02), i % 3 ? 0xb050c0 : 0xf06498, rx, ry, Math.cos(i * 2.2) * 0.6, 0, i, 0);
  }
}

/** A tuft of sharp blades leaning the way (ox, oz). */
export function tuft(b: Builder, x: number, y: number, z: number, ox: number, oz: number, h: number): void {
  const pos: number[] = [], dark: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + x, reach = h * between(0.25, 0.7), tall = h * between(0.55, 1.2);
    const bx = x + Math.cos(a) * 0.07, bz = z + Math.sin(a) * 0.07;
    const tx = bx + (ox * 0.8 + Math.cos(a) * 0.45) * reach, tz = bz + (oz * 0.8 + Math.sin(a) * 0.45) * reach;
    const list = i & 1 ? dark : pos;
    list.push(bx - 0.055, y, bz, bx + 0.055, y, bz, tx, y + tall, tz, bx, y, bz - 0.055, bx, y, bz + 0.055, tx, y + tall, tz);
  }
  for (const [list, color] of [[pos, 0x6fe0a0], [dark, 0x1f8670]] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    b.add('earth', g, color);
  }
}

/** A chunk of rock holding something up out of the depths, its top at `y`. */
export function island(b: Builder, x: number, y: number, z: number, r: number, depth: number, top: number, rock: number): void {
  const g = new THREE.CylinderGeometry(r, r * 0.3, depth, 9, 3);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i);
    if (h > depth / 2 - 0.01) continue;
    const k = 1 + 0.3 * Math.sin(p.getX(i) * 4.1 + h * 2.3 + p.getZ(i) * 5.3 + x);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  b.add('concrete', g, rock, { x, y: y - depth / 2 - 0.12, z, ground: y - depth * 0.7, fade: depth * 0.6 });
  b.cyl('earth', top, r * 1.05, r * 0.96, 0.24, 9, { x, y: y - 0.12, z });
}

/** A swag of laurel leaves from a to b. */
export function garland(b: Builder, a: V, c: V, sag: number, color = 0x6fae3c): void {
  const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / 0.2);
  const yaw = Math.atan2(c[0] - a[0], c[2] - a[2]);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    b.add('plain', new THREE.OctahedronGeometry(1).scale(0.05, 0.07, 0.19), i % 4 === 0 ? GOLD : color, {
      x: a[0] + (c[0] - a[0]) * t, y: a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, z: a[2] + (c[2] - a[2]) * t, ry: yaw + (i & 1 ? 0.7 : -0.7), rx: i & 1 ? 0.3 : -0.3,
    });
  }
}

/** Iron links from a to b, hanging by `sag`. `r` is a link's radius. */
export function chain(b: Builder, a: V, c: V, sag: number, r: number, color: number): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) + sag;
  const n = Math.max(2, Math.ceil(len / (r * 2.1)));
  const at = (t: number): THREE.Vector3 => new THREE.Vector3(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (c[2] - a[2]) * t);
  const q = new THREE.Quaternion(), x = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n);
    q.setFromUnitVectors(x, dir.copy(at((i + 1) / n)).sub(at(i / n)).normalize());
    const g = new THREE.TorusGeometry(r, r * 0.3, 3, 7).scale(1.45, 1, 1).rotateX(i & 1 ? Math.PI / 2 : 0).applyQuaternion(q).translate(p.x, p.y, p.z);
    b.add('plain', g, color);
  }
}

/** A marble arch over the way: two columns, a round head, a gold keystone and laurel. */
export function marbleArch(b: Builder, x: number, y: number, z: number, yaw: number, width: number): void {
  const half = width / 2, spring = 3.8;
  const put = stand(b, x, y, z, yaw);
  const side = (k: number, h: number, f = 0): V => [x + Math.cos(yaw) * k + Math.sin(yaw) * f, y + h, z - Math.sin(yaw) * k + Math.cos(yaw) * f];
  for (const k of [-1, 1]) { const [px, , pz] = side(k * half, 0); column(b, px, y - 0.1, pz, spring + 0.1, 0.34, { yaw }); }
  const ring: [number, number][] = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; ring.push([Math.cos(a) * (half + 0.45), Math.sin(a) * (half + 0.45) * 0.72]); }
  for (let i = 14; i >= 0; i--) { const a = (i / 14) * Math.PI; ring.push([Math.cos(a) * (half - 0.2), Math.sin(a) * (half - 0.2) * 0.72]); }
  put('concrete', cut(ring, 0.62), MARBLE, 0, spring);
  for (let i = 1; i < 14; i++) {
    const a = (i / 14) * Math.PI;
    put('plain', new THREE.OctahedronGeometry(0.13).scale(1, 1, 3.2), GOLD, Math.cos(a) * (half + 0.12), spring + Math.sin(a) * (half + 0.12) * 0.72);
  }
  put('plain', cut([[-0.34, 0.5], [0.34, 0.5], [0.2, -0.3], [-0.2, -0.3]], 0.8), GOLD, 0, spring + (half + 0.1) * 0.72);
  put('plain', new THREE.ConeGeometry(0.16, 0.9, 5), GOLD, 0, spring + (half + 0.45) * 0.72 + 0.7);
  for (const f of [-0.4, 0.4]) { garland(b, side(-half, spring - 0.15, f), side(0, spring + half * 0.72 - 0.55, f), 0.55); garland(b, side(0, spring + half * 0.72 - 0.55, f), side(half, spring - 0.15, f), 0.55); }
}

/** Tapering four-sided obsidian with a gold point; `h` to the tip. */
export function obelisk(b: Builder, x: number, y: number, z: number, h: number, w: number, yaw: number, color = OBSIDIAN, shade: Shade = { ground: y, fade: h * 0.6 }): void {
  const put = stand(b, x, y, z, yaw, 1, shade);
  const q = Math.PI / 4;
  put('concrete', new THREE.CylinderGeometry(w * 0.48, w * 0.72, h * 0.86, 4, 1), color, 0, h * 0.43, 0, 0, q);
  put('plain', new THREE.CylinderGeometry(w * 0.56, w * 0.54, w * 0.14, 4), GOLD, 0, h * 0.86, 0, 0, q);
  put('plain', new THREE.ConeGeometry(w * 0.5, h * 0.14, 4), GOLD, 0, h * 0.93 + w * 0.07, 0, 0, q);
  put('plain', new THREE.CylinderGeometry(w * 0.76, w * 0.8, w * 0.2, 4), BRONZE, 0, w * 0.1, 0, 0, q);
}

/** A pair of curving horns rising from (x, y, z), spread along yaw's right. */
export function horns(b: Builder, x: number, y: number, z: number, yaw: number, s: number, color: number): void {
  const put = stand(b, x, y, z, yaw, s);
  for (const k of [-1, 1]) put('plain', limb([[k * 0.2, 0, 0], [k * 0.8, 0.25, 0], [k * 1.1, 0.9, 0.05], [k * 0.85, 1.7, 0.2]], [0.24, 0.19, 0.12, 0], 6), color);
}

/** A dark violet standard with a gold bell, on a spiked pole. `y` is its foot. */
export function banner(b: Builder, x: number, y: number, z: number, yaw: number, h: number): void {
  const put = stand(b, x, y, z, yaw, h / 7);
  put('plain', new THREE.CylinderGeometry(0.08, 0.13, 7.2, 6), BRONZE, 0, 3.6);
  put('plain', cut([[0, 0.9], [0.2, 0.3], [0.07, 0], [-0.07, 0], [-0.2, 0.3]], 0.08), GOLD, 0, 7.2);
  put('plain', new THREE.CylinderGeometry(0.06, 0.06, 2.3, 5), GOLD, 0, 6.9, 0, 0, 0, Math.PI / 2);
  const cloth: [number, number][] = [[-1, 0], [1, 0], [0.96, -3.9], [0.62, -3.5], [0.34, -4.5], [0, -3.7], [-0.34, -4.5], [-0.62, -3.5], [-0.96, -3.9]];
  put('earth', cut(cloth, 0.05), 0x5a2090, 0, 6.85, 0.06);
  for (const k of [-0.82, 0.82]) put('plain', new THREE.BoxGeometry(0.1, 3.3, 0.09), GOLD, k, 5.2, 0.06);
  put('plain', cut([[-0.55, -0.4], [-0.4, -0.3], [-0.34, 0.2], [-0.2, 0.42], [0, 0.5], [0.2, 0.42], [0.34, 0.2], [0.4, -0.3], [0.55, -0.4]], 0.09), GOLD, 0, 5, 0.07);
  put('plain', new THREE.OctahedronGeometry(0.13), GOLD, 0, 4.45, 0.08);
  put('plain', new THREE.TorusGeometry(0.11, 0.04, 3, 8), GOLD, 0, 5.62, 0.08);
}

/** A flat strip lying on the ground from a to b, its width tapering from w0 to w1. */
export function inlay(b: Builder, level: Level, color: number, ax: number, az: number, bx: number, bz: number, w0: number, w1 = w0, lift = 0.016): void {
  const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
  const v = (x: number, z: number, w: number): V => [x + nx * w / 2, level.height(x, z) + lift, z + nz * w / 2];
  const p = v(ax, az, -w0), q = v(ax, az, w0), r = v(bx, bz, w1), s = v(bx, bz, -w1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...q, ...r, ...p, ...r, ...s], 3));
  b.add('plain', g, color);
}

/** A flat ring laid on level ground. */
export function ring(b: Builder, color: number, x: number, y: number, z: number, inner: number, outer: number): void {
  b.add('plain', new THREE.RingGeometry(inner, outer, 64).rotateX(-Math.PI / 2), color, { x, y, z });
}

/**
 * Walks the rim of one region's ground, `off` metres beyond its edge (negative: inside), every `step` metres.
 * (tx, tz) runs along the rim, (ox, oz) points out. Where pieces overlap, only the true outline is visited.
 */
export function rim(area: AreaId, off: number, step: number, then: (x: number, z: number, tx: number, tz: number, ox: number, oz: number) => void): void {
  const seen = new Set<string>();
  const at = (x: number, z: number, tx: number, tz: number, ox: number, oz: number): void => {
    if (Math.abs(outside(x, z) - off) > 0.04) return;
    const key = `${Math.round(x / step)}:${Math.round(z / step)}`;
    if (seen.has(key)) return;
    seen.add(key);
    then(x, z, tx, tz, ox, oz);
  };
  for (const p of layout.pieces) {
    if (p.area !== area) continue;
    const r = p.r + off, len = Math.hypot(p.bx - p.ax, p.bz - p.az);
    if (!len) {
      const n = Math.floor((TAU * r) / step);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = Math.sin(a), c = Math.cos(a); at(p.ax + s * r, p.az + c * r, c, -s, s, c); }
      continue;
    }
    const tx = (p.bx - p.ax) / len, tz = (p.bz - p.az) / len;
    for (let d = step / 2; d < len; d += step) for (const k of [-1, 1]) at(p.ax + tx * d - tz * r * k, p.az + tz * d + tx * r * k, tx, tz, -tz * k, tx * k);
  }
}

/** Loose petals or chips lying flat near the rim. */
export function litter(at: (z: number) => Builder, level: Level, area: AreaId, colors: readonly number[], step: number, size: number): void {
  for (const off of [-0.3, -0.75]) rim(area, off, step, (x, z) => {
    if (rand() > 0.6) return;
    const a = between(0, TAU), px = x + between(-0.2, 0.2), pz = z + between(-0.2, 0.2);
    inlay(at(pz), level, colors[Math.floor(rand() * colors.length)]!, px, pz, px + Math.cos(a) * size, pz + Math.sin(a) * size, size * 0.6, 0, 0.022);
  });
}
