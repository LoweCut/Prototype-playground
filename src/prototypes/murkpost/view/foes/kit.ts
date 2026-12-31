/** Small building and timing kit shared by the foe models. Creatures are built facing -x, feet at y = 0. */
import * as THREE from 'three';
import { mat, own, type MatOptions } from '../lofi';

export type V3 = readonly [number, number, number];
export type Pat = Parameters<typeof mat>[1];
export type Mat = THREE.Material;
export { mat };

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Smooth 0→1 as t goes from a to b. */
export const ramp = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Accelerating 0→1: for falls and strikes. */
export const fall = (t: number, a: number, b: number) => clamp((t - a) / (b - a)) ** 2;
/** 0→1→0 over a..b. */
export const bump = (t: number, a: number, b: number) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
export const sin = Math.sin, PI = Math.PI;

export class Kit {
  readonly geometries: THREE.BufferGeometry[] = [];
  readonly materials: THREE.Material[] = [];
  readonly nodes: THREE.Object3D[] = [];
  private cache = new Map<string, THREE.BufferGeometry>();

  private geo(key: string, make: () => THREE.BufferGeometry) {
    let g = this.cache.get(key);
    if (!g) { this.cache.set(key, (g = make())); this.geometries.push(g); }
    return g;
  }
  own(color: number, pattern?: Pat, options?: MatOptions) {
    const m = own(color, pattern, options);
    this.materials.push(m);
    return m;
  }
  /** A group that is put back to its rest pose before every frame, so animations can simply write to it. */
  node(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    this.nodes.push(g);
    return g;
  }
  add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: Mat, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...pos);
    m.rotation.set(...rot);
    parent.add(m);
    return m;
  }
  /** Ellipsoid with radii r. */
  ball(p: THREE.Object3D, m: Mat, r: number | V3, pos: V3 = [0, 0, 0], seg = 8, rot?: V3) {
    const o = this.add(p, this.geo(`s${seg}`, () => new THREE.SphereGeometry(1, Math.max(4, Math.round(seg * 0.85)), Math.max(3, Math.round(seg * 0.6)))), m, pos, rot);
    if (typeof r === 'number') o.scale.setScalar(r); else o.scale.set(...r);
    return o;
  }
  /** Upper half of an ellipsoid: shells, caps, eyelids. */
  dome(p: THREE.Object3D, m: Mat, r: V3, pos: V3 = [0, 0, 0], seg = 10, rot?: V3) {
    const o = this.add(p, this.geo(`d${seg}`, () => new THREE.SphereGeometry(1, seg, Math.max(3, Math.round(seg * 0.4)), 0, PI * 2, 0, PI / 2)), m, pos, rot);
    o.scale.set(...r);
    return o;
  }
  box(p: THREE.Object3D, m: Mat, s: V3, pos: V3 = [0, 0, 0], rot?: V3) {
    return this.add(p, this.geo(`b${s}`, () => new THREE.BoxGeometry(...s)), m, pos, rot);
  }
  cyl(p: THREE.Object3D, m: Mat, top: number, bottom: number, h: number, pos: V3 = [0, 0, 0], rot?: V3, seg = 7, open = false) {
    return this.add(p, this.geo(`c${top},${bottom},${h},${seg},${open}`, () => new THREE.CylinderGeometry(top, bottom, h, seg, 1, open)), m, pos, rot);
  }
  cone(p: THREE.Object3D, m: Mat, r: number, h: number, pos: V3 = [0, 0, 0], rot?: V3, seg = 6) {
    return this.cyl(p, m, 0, r, h, pos, rot, seg);
  }
  ring(p: THREE.Object3D, m: Mat, r: number, tube: number, pos: V3 = [0, 0, 0], rot?: V3, seg = 10, arc = PI * 2) {
    return this.add(p, this.geo(`t${r},${tube},${seg},${arc}`, () => new THREE.TorusGeometry(r, tube, 3, seg, arc)), m, pos, rot);
  }
  rock(p: THREE.Object3D, m: Mat, r: number | V3, pos: V3 = [0, 0, 0], rot?: V3) {
    const o = this.add(p, this.geo('rock', () => new THREE.DodecahedronGeometry(1)), m, pos, rot);
    if (typeof r === 'number') o.scale.setScalar(r); else o.scale.set(...r);
    return o;
  }
  /** A tapered stick from a to b. */
  rod(p: THREE.Object3D, m: Mat, a: V3, b: V3, r0: number, r1 = r0, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    const o = this.add(p, this.geo(`r${r0},${r1},${len.toFixed(3)},${seg}`, () => new THREE.CylinderGeometry(r1, r0, len, seg)), m,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return o;
  }
  /** A jointed limb through the points, thinning from r0 to r1, with knobbly joints. */
  limb(p: THREE.Object3D, m: Mat, points: readonly V3[], r0: number, r1 = r0 * 0.6) {
    const n = points.length - 1;
    for (let i = 0; i < n; i++) {
      const a = r0 + (r1 - r0) * (i / n), b = r0 + (r1 - r0) * ((i + 1) / n);
      this.rod(p, m, points[i]!, points[i + 1]!, a, b, 4);
      if (i) this.ball(p, m, a * 1.25, points[i]!, 4);
    }
  }
  /** A flat two-sided shape in the x/y plane: wings, paper. */
  flat(p: THREE.Object3D, m: Mat, outline: readonly (readonly [number, number])[], pos: V3 = [0, 0, 0], rot?: V3) {
    return this.add(p, this.geo(`f${outline}`, () => new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))))), m, pos, rot);
  }
  /** A lamp-bright eye with a dark pupil looking forward and a heavy lid; `tilt` > 0 scowls. */
  eye(p: THREE.Object3D, pos: V3, r: number, iris: number, lid: Mat, tilt = 0.3, open = 0.55) {
    const e = this.node(p, ...pos);
    r *= 1.12;
    const side = pos[2] < 0 ? -1 : 1;
    this.ball(e, mat(iris, 'plain', { glow: 0.75 }), r, [0, 0, 0], 8);
    this.ball(e, mat(0x14100c), [r * 0.26, r * 0.4, r * 0.26], [-r * 0.77, -r * 0.1, r * 0.55], 5);
    this.ball(e, mat(0xfff6d8, 'plain', { glow: 1 }), r * 0.13, [-r * 0.99, r * 0.13, r * 0.56], 4);
    this.dome(e, lid, [r * 1.14, r * 1.14, r * 1.14], [0, 0, 0], 8, [side * (1 - open) * 0.5, 0, open * 0.7 - 0.55 + tilt]);
    return e;
  }
  dispose() {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}

export interface Strike {
  /** Seconds since the attack began. */ t: number;
  /** Seconds since contact (negative before). */ after: number;
  /** 0→1→0: pulled back ready. */ wind: number;
  /** 0→1→0: thrown forward, 1 at contact. */ go: number;
}
/** What a creature's builder hands back. Every pose writes onto freshly rested nodes. */
export interface Spec {
  height: number;
  idle(t: number): void;
  /** `wind` = when the pull-back peaks, `hit` = contact, `end` = settled. */
  attack: { wind: number; hit: number; end: number; reach: number; pose(s: Strike): void };
  /** k: 0→1 over the collapse. Ends still. */
  die(k: number): void;
  /** k: 0→1→0 while the guard is up. */
  guard?(k: number): void;
  /** k: 0→1→0 while casting; t seconds. */
  spell?(k: number, t: number): void;
  arrive?: 'drop' | 'scuttle';
}
export type Build = (kit: Kit, body: THREE.Group) => Spec;
