/** Set pieces of the two lower regions: fluted stone, bronze, bone, chains, fire. */
import * as THREE from 'three';
import { outside } from '../../../sim/level';
import { addLamp } from '../../ink';
import { between, rand, TAU } from '../common';
import type { Builder, Put, Surface } from '../kit';

export type V = [number, number, number];

export const BRONZE = 0xc8903f, BRONZE_DARK = 0x7d5326, BONE = 0xd9cba0, INK = 0x1a1420;

/** Loose triangles, three points each; for flat inlay, jagged tops and sheets. */
export function tris(b: Builder, surface: Surface, color: number, points: V[], put: Put = {}): void {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  b.add(surface, g, color, put);
}
export function quad(b: Builder, surface: Surface, color: number, p: V, q: V, r: V, s: V, put: Put = {}): void {
  tris(b, surface, color, [p, q, r, p, r, s], put);
}

/** A tube that tapers from `r0` to `r1` along a curve: horns, ribs, claws. */
export function taper(b: Builder, surface: Surface, color: number, path: V[], r0: number, r1: number, segs = 10, sides = 6, put: Put = {}): void {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, segs, 1, sides);
  const pos = g.getAttribute('position'), at = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, at);
    const r = r0 + (r1 - r0) * (i / segs);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(pos, k).sub(at).multiplyScalar(r).add(at);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  b.add(surface, g, color, put);
}

/** A fluted shaft from y0 to y1; a broken one ends in splinters. */
function shaft(b: Builder, color: number, x: number, z: number, y0: number, y1: number, r: number, broken: boolean, put: Put): void {
  const n = 16, low: V[] = [], high: V[] = [], pts: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = i % 2 ? 0.82 : 1;
    low.push([x + Math.cos(a) * r * k, y0, z + Math.sin(a) * r * k]);
    high.push([x + Math.cos(a) * r * k * 0.86, y1 + (broken ? between(-1.3, 0.2) * r * 1.6 : 0), z + Math.sin(a) * r * k * 0.86]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    pts.push(low[i]!, high[j]!, low[j]!, low[i]!, high[i]!, high[j]!);
    if (broken) pts.push(high[i]!, [x, y1 - r, z], high[j]!);
  }
  tris(b, 'concrete', color, pts, put);
}

/** A column standing on `y`, its foot carried down `sink` metres into whatever is below. */
export function column(b: Builder, x: number, y: number, z: number, r: number, h: number, color: number, broken = false, sink = 0): void {
  const put: Put = { ground: y - sink, fade: 2.5 };
  if (sink) b.cyl('concrete', color, r * 1.4, r * 1.5, sink, 8, { x, y: y - sink / 2, z, ...put });
  b.cyl('concrete', color, r * 1.45, r * 1.6, r * 0.55, 8, { x, y: y + r * 0.27, z, ...put });
  b.cyl('plain', BRONZE, r * 1.18, r * 1.3, r * 0.3, 12, { x, y: y + r * 0.7, z });
  shaft(b, color, x, z, y + r * 0.8, y + h, r, broken, put);
  if (broken) return;
  b.cyl('plain', BRONZE, r * 0.95, r * 0.95, r * 0.25, 12, { x, y: y + h - r * 0.1, z });
  b.cyl('concrete', color, r * 1.55, r * 0.9, r * 0.8, 12, { x, y: y + h + r * 0.4, z });
  b.box('concrete', color, r * 3.3, r * 0.5, r * 3.3, { x, y: y + h + r * 1.05, z });
}

/** Drums of a fallen column, lying along `yaw`. */
export function toppled(b: Builder, x: number, y: number, z: number, yaw: number, r: number, color: number): void {
  for (let i = 0; i < 3; i++) {
    const s = i * r * 2.5 - r * 2.5, turn = yaw + between(-0.2, 0.2);
    const g = new THREE.CylinderGeometry(r, r, r * 2.1, 14);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const flute = Math.round((Math.atan2(p.getZ(k), p.getX(k)) / TAU) * 14) % 2 ? 0.82 : 1;
      p.setXYZ(k, p.getX(k) * flute, p.getY(k), p.getZ(k) * flute);
    }
    g.rotateX(Math.PI / 2);
    b.add('concrete', g, color, { x: x + Math.sin(yaw) * s, y: y + r * 0.55 - i * 0.12, z: z + Math.cos(yaw) * s, ry: turn, rz: between(-0.4, 0.4), ground: y - r, fade: r * 2 });
  }
}

/** A pointed arch between two springing points `span` apart, with its spandrel and cornice. */
export function arch(b: Builder, x: number, y: number, z: number, yaw: number, span: number, rise: number, color: number): void {
  const w = span / 2, top = rise + 0.7;
  const s = new THREE.Shape();
  s.moveTo(-w - 0.5, 0);
  s.lineTo(-w + 0.35, 0);
  s.quadraticCurveTo(-w + 0.5, rise * 0.75, 0, rise);
  s.quadraticCurveTo(w - 0.5, rise * 0.75, w - 0.35, 0);
  s.lineTo(w + 0.5, 0);
  s.lineTo(w + 0.5, top);
  s.lineTo(-w - 0.5, top);
  b.add('concrete', new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.35), color, { x, y, z, ry: yaw });
  b.box('plain', BRONZE, span + 1.3, 0.16, 0.86, { x, y: y + top, z, ry: yaw });
  b.add('plain', new THREE.OctahedronGeometry(0.34).scale(0.8, 1.5, 0.6), BRONZE, { x, y: y + rise + 0.15, z, ry: yaw });
}

/** Links strung from `a` to `c`, hanging `sag` metres in the middle. */
export function chain(b: Builder, a: V, c: V, sag: number, color = BRONZE, size = 0.17): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) + sag;
  const n = Math.max(2, Math.round(len / (size * 1.5)));
  const at = (t: number): THREE.Vector3 => new THREE.Vector3(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t);
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const p = at(i / n), r = at((i + 1) / n);
    dir.subVectors(r, p).normalize();
    const g = new THREE.TorusGeometry(size * 0.72, size * 0.24, 3, 6).scale(0.75, 1.3, 1).rotateY(i % 2 ? Math.PI / 2 : 0);
    g.applyQuaternion(q.setFromUnitVectors(up, dir));
    b.add('plain', g, color, { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2, z: (p.z + r.z) / 2 });
  }
}

/** Spiked bronze railing from (ax, az) to (bx, bz); posts that would stand on the path are left out. */
export function railing(b: Builder, ax: number, az: number, bx: number, bz: number, height: (x: number, z: number) => number): void {
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.55)), yaw = Math.atan2(bx - ax, bz - az);
  let last: V | null = null;
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    if (outside(x, z) < 0.4) { last = null; continue; }
    const y = height(x, z) - 0.15, main = i % 4 === 0, h = main ? 1.35 : 1;
    const w = main ? 0.11 : 0.055;
    b.box('plain', BRONZE_DARK, w, h + 0.3, w, { x, y: y + h / 2 - 0.15, z, ry: yaw });
    b.cyl('plain', BRONZE, 0, main ? 0.13 : 0.08, main ? 0.4 : 0.26, 4, { x, y: y + h + (main ? 0.2 : 0.13), z, ry: yaw });
    if (main) b.box('concrete', 0x4f706a, 0.34, 0.5, 0.34, { x, y: y - 0.1, z, ry: yaw });
    if (last) for (const rail of [0.28, 0.86]) {
      const mx = (x + last[0]) / 2, mz = (z + last[2]) / 2, d = Math.hypot(x - last[0], z - last[2]);
      b.box('plain', BRONZE_DARK, 0.05, 0.06, d, { x: mx, y: (y + last[1]) / 2 + rail, z: mz, ry: yaw, rx: -Math.atan2(y - last[1], d) });
    }
    last = [x, y, z];
  }
}

/** Tongues of flame; the hot colour sits low in the middle. */
export function flame(b: Builder, x: number, y: number, z: number, s: number, outer: number, inner: number): void {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, out = i ? 0.16 * s : 0, h = (i ? between(0.35, 0.6) : 0.8) * s;
    b.cyl('glow', outer, 0, 0.13 * s, h, 4, { x: x + Math.cos(a) * out, y: y + h / 2, z: z + Math.sin(a) * out, ry: a, rz: i ? Math.cos(a) * -0.3 : 0, rx: i ? Math.sin(a) * 0.3 : 0 });
  }
  b.add('glow', new THREE.OctahedronGeometry(0.12 * s).scale(1, 1.7, 1), inner, { x, y: y + 0.16 * s, z });
}

export interface Fire { outer: number; inner: number; lamp: number }
export const GREEN: Fire = { outer: 0x2fe08a, inner: 0xd8ffd0, lamp: 0x35e89a };
export const EMBER: Fire = { outer: 0xff7a18, inner: 0xffd890, lamp: 0xff7a30 };

/** A bronze tripod bowl with its own pool of light. */
export function brazier(b: Builder, x: number, y: number, z: number, s: number, fire: Fire): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    taper(b, 'plain', BRONZE_DARK, [[x + Math.cos(a) * 0.45 * s, y, z + Math.sin(a) * 0.45 * s], [x + Math.cos(a) * 0.12 * s, y + 0.55 * s, z + Math.sin(a) * 0.12 * s], [x + Math.cos(a) * 0.3 * s, y + 1.05 * s, z + Math.sin(a) * 0.3 * s]], 0.08 * s, 0.05 * s, 5, 4);
  }
  b.cyl('plain', BRONZE, 0.5 * s, 0.22 * s, 0.34 * s, 10, { x, y: y + 1.17 * s, z });
  b.cyl('plain', BRONZE_DARK, 0.55 * s, 0.55 * s, 0.08 * s, 10, { x, y: y + 1.36 * s, z });
  flame(b, x, y + 1.4 * s, z, s, fire.outer, fire.inner);
  addLamp(x, y + 2 * s, z, fire.lamp, 6.5 * s, 0.9);
}

/** A skull about `s` metres across, looking along `yaw`. */
export function skull(b: Builder, x: number, y: number, z: number, s: number, yaw: number, color = BONE, tilt = 0): void {
  const f: V = [Math.sin(yaw), 0, Math.cos(yaw)], r: V = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const put = (side: number, up: number, fwd: number): Put => ({ x: x + (r[0] * side + f[0] * fwd) * s, y: y + up * s, z: z + (r[2] * side + f[2] * fwd) * s, ry: yaw, rz: tilt });
  b.add('plain', new THREE.SphereGeometry(0.5 * s, 8, 6).scale(1, 0.9, 1.05), color, put(0, 0.5, -0.05));
  b.box('plain', color, 0.48 * s, 0.26 * s, 0.34 * s, put(0, 0.13, 0.24));
  for (const side of [-0.19, 0.19]) b.add('plain', new THREE.OctahedronGeometry(0.15 * s).scale(1, 0.85, 0.5), INK, put(side, 0.42, 0.46));
  b.add('plain', new THREE.OctahedronGeometry(0.07 * s).scale(0.8, 1.3, 0.5), INK, put(0, 0.24, 0.44));
}

export function skullPile(b: Builder, x: number, y: number, z: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const tier = i < count * 0.6 ? 0 : i < count * 0.9 ? 1 : 2;
    const a = between(0, TAU), d = between(0.1, 0.55 - tier * 0.2);
    skull(b, x + Math.cos(a) * d, y + tier * 0.24, z + Math.sin(a) * d, between(0.3, 0.42), between(0, TAU), BONE, between(-0.4, 0.4));
  }
}

/**
 * Greek key inlaid flat in a floor. `map` turns (along, across) metres into a point on the ground,
 * so the same strip runs straight or round a circle. `across` spans 0 to `w`.
 */
export function meander(b: Builder, color: number, from: number, to: number, w: number, map: (u: number, v: number) => V): void {
  const period = w * 1.45, t = w * 0.16;
  const rect = (u0: number, u1: number, v0: number, v1: number): void => quad(b, 'plain', color, map(u0, v0), map(u0, v1), map(u1, v1), map(u1, v0));
  for (let u = from; u + period <= to + 1e-3; u += period) {
    rect(u, u + period, 0, t);
    rect(u, u + t, t, w);
    rect(u + t, u + period * 0.72, w - t, w);
    rect(u + period * 0.72 - t, u + period * 0.72, w * 0.3, w - t);
    rect(u + period * 0.34, u + period * 0.72 - t, w * 0.3, w * 0.3 + t);
    rect(u + period * 0.34, u + period * 0.34 + t, w * 0.3 + t, w * 0.66);
  }
}

/** A flat band of a circle. */
export function ring(b: Builder, color: number, x: number, y: number, z: number, r0: number, r1: number, segs = 56): void {
  b.add('plain', new THREE.RingGeometry(r0, r1, segs).rotateX(-Math.PI / 2), color, { x, y, z });
}

/** A hooded stone guard, spear grounded, facing `yaw`. `y` is the top of its plinth's footing. */
export function guard(b: Builder, x: number, y: number, z: number, s: number, yaw: number, color: number): void {
  const at = (side: number, up: number, fwd: number, more: Put = {}): Put => ({ x: x + (Math.cos(yaw) * side + Math.sin(yaw) * fwd) * s, y: y + up * s, z: z + (-Math.sin(yaw) * side + Math.cos(yaw) * fwd) * s, ry: yaw, ground: y - s, fade: 3 * s, ...more });
  const lathe = (profile: [number, number][], sides: number): THREE.BufferGeometry => new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r * s, h * s)), sides);
  b.cyl('concrete', color, 0.8 * s, 0.95 * s, 0.8 * s, 6, at(0, 0.4, 0));
  b.cyl('plain', BRONZE, 0.86 * s, 0.86 * s, 0.1 * s, 6, at(0, 0.8, 0));
  b.add('concrete', lathe([[0.72, 0], [0.45, 0.9], [0.32, 1.7], [0.55, 2.25], [0.62, 2.55], [0.2, 2.75]], 9), color, at(0, 0.85, 0, { sz: 0.75 }));
  b.add('concrete', lathe([[0.36, 0], [0.4, 0.28], [0.26, 0.55], [0, 0.86]], 8), color, at(0, 3.42, 0));
  b.add('plain', new THREE.SphereGeometry(0.23 * s, 7, 5).scale(1, 1.25, 0.6), INK, at(0, 3.66, 0.3));
  for (const side of [-0.6, 0.6]) b.add('concrete', new THREE.OctahedronGeometry(0.34 * s).scale(1.1, 0.7, 1), color, at(side, 3.25, 0, { rz: -side * 0.6 }));
  b.cyl('plain', BRONZE_DARK, 0.06 * s, 0.06 * s, 4.6 * s, 5, at(0.62, 3, 0.45));
  b.add('plain', new THREE.OctahedronGeometry(0.2 * s).scale(0.7, 2.4, 0.3), BRONZE, at(0.62, 5.6, 0.45));
  b.box('concrete', color, 0.7 * s, 0.2 * s, 0.26 * s, at(0.3, 2.45, 0.42));
  // A round bronze shield on the other arm, and a crest over the hood.
  b.cyl('plain', BRONZE, 0.62 * s, 0.62 * s, 0.1 * s, 12, at(-0.42, 2.05, 0.55, { rx: Math.PI / 2 }));
  b.cyl('plain', BRONZE_DARK, 0.4 * s, 0.4 * s, 0.14 * s, 12, at(-0.42, 2.05, 0.56, { rx: Math.PI / 2 }));
  b.add('plain', new THREE.OctahedronGeometry(0.16 * s), BRONZE, at(-0.42, 2.05, 0.66));
  b.add('plain', new THREE.OctahedronGeometry(0.34 * s).scale(0.22, 1.2, 1.3), BRONZE_DARK, at(0, 4.2, -0.04));
}

/** A hanging cage; (x, y, z) is where the chain holds it. */
export function cage(b: Builder, x: number, y: number, z: number, s: number): void {
  b.cyl('plain', BRONZE_DARK, 0, 0.75 * s, 0.6 * s, 8, { x, y: y - 0.3 * s, z });
  for (const h of [0.6, 1.9]) b.add('plain', new THREE.TorusGeometry(0.68 * s, 0.07 * s, 3, 10).rotateX(Math.PI / 2), BRONZE, { x, y: y - h * s, z });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.box('plain', BRONZE_DARK, 0.06 * s, 1.5 * s, 0.06 * s, { x: x + Math.cos(a) * 0.68 * s, y: y - 1.3 * s, z: z + Math.sin(a) * 0.68 * s });
  }
  b.cyl('plain', BRONZE_DARK, 0.72 * s, 0.2 * s, 0.35 * s, 8, { x, y: y - 2.22 * s, z });
  skull(b, x, y - 2.02 * s, z, 0.45 * s, rand() * TAU);
}
