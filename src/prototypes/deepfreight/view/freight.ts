/** The freight you've picked up, bolted, tied and stacked on the boat until it's a ridiculous pile of junk. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ItemId } from '../types';

type Paint = string | ((x: number, y: number, z: number) => string);
/** Kit-bashing: throw painted primitives together and get one vertex-coloured geometry back. */
export class Build {
  private parts: THREE.BufferGeometry[] = [];
  private here = new THREE.Matrix4();
  /** Work in a moved, turned, scaled frame. */
  at(x: number, y: number, z: number, yaw: number, scale: number, work: () => void): this {
    const before = this.here;
    this.here = before.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(scale, scale, scale)));
    work();
    this.here = before;
    return this;
  }
  /** Painted face by face. The first `quads` vertices are pairs of triangles that share a colour. */
  add(source: THREE.BufferGeometry, paint: Paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, quads = 0): this {
    const g = source.index ? source.toNonIndexed() : source;
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    const p = g.getAttribute('position') as THREE.BufferAttribute, colors = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0, n = 0; i < p.count; i += n) {
      n = i < quads ? 6 : 3;
      const mid = (k: 0 | 1 | 2) => { let sum = 0; for (let j = 0; j < n; j++) sum += p.getComponent(i + j, k); return sum / n; };
      c.set(typeof paint === 'string' ? paint : paint(mid(0), mid(1), mid(2)));
      for (let k = 0; k < n; k++) c.toArray(colors, (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z).premultiply(this.here));
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, paint: Paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this { return this.add(new THREE.BoxGeometry(w, h, d), paint, x, y, z, rx, ry, rz); }
  /** Radii are top then bottom. */
  tube(top: number, bottom: number, h: number, sides: number, paint: Paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this { return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), paint, x, y, z, rx, ry, rz); }
  ball(r: number, paint: Paint, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): this { return this.add(new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz), paint, x, y, z); }
  hoop(r: number, thick: number, paint: Paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2): this { return this.add(new THREE.TorusGeometry(r, thick, 5, 12, arc), paint, x, y, z, rx, ry, rz); }
  /** A straight rod between two points. */
  rod(a: readonly [number, number, number], b: readonly [number, number, number], r: number, paint: Paint, end = r): this {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(end, r, d.length(), 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    from.add(to).multiplyScalar(0.5);
    return this.add(g, paint, from.x, from.y, from.z);
  }
  /** Stacked cross-sections [y, rx, rz, z offset], capped. `ring` is the outline of a unit section, seen from above. */
  loft(sections: readonly (readonly [number, number, number, number?])[], ring: number | readonly (readonly [number, number])[], paint: Paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const outline = typeof ring === 'number' ? Array.from({ length: ring }, (_, i) => { const a = ((i + 0.5) / ring) * Math.PI * 2; return [Math.sin(a), Math.cos(a)] as const; }) : ring;
    const pos: number[] = [], n = outline.length;
    const v = (s: readonly [number, number, number, number?], i: number) => [outline[i % n]![0] * s[1], s[0], outline[i % n]![1] * s[2] + (s[3] ?? 0)];
    for (let j = 0; j + 1 < sections.length; j++) {
      const a = sections[j]!, b = sections[j + 1]!;
      for (let i = 0; i < n; i++) pos.push(...v(a, i), ...v(a, i + 1), ...v(b, i + 1), ...v(a, i), ...v(b, i + 1), ...v(b, i));
    }
    const quads = pos.length / 3, lo = sections[0]!, hi = sections[sections.length - 1]!;
    for (let i = 0; i < n; i++) pos.push(0, lo[0], lo[3] ?? 0, ...v(lo, i + 1), ...v(lo, i), 0, hi[0], hi[3] ?? 0, ...v(hi, i), ...v(hi, i + 1));
    return this.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), paint, x, y, z, rx, ry, rz, quads);
  }
  get empty(): boolean { return !this.parts.length; }
  geometry(): THREE.BufferGeometry {
    const g = this.parts.length ? mergeGeometries(this.parts)! : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    for (const p of this.parts) p.dispose();
    this.parts = [];
    if (g.getAttribute('position').count) g.computeVertexNormals();
    return g;
  }
}

const CREAM = '#ffeed5', INK = '#050b15', NAVY = '#101c31', WOOD = '#6a4420', WOOD_LIGHT = '#a06a38', CARD = '#c98f52', CARD_LIGHT = '#e3b878', STEEL = '#7a8a90', STEEL_LIGHT = '#b9c6c4', STEEL_DARK = '#4a5866', RED = '#ac0029', TEAL = '#008583', TEAL_LIGHT = '#5fc4b4', YELLOW = '#f2c14e', BRASS = '#d89a3a', ORANGE = '#e8743a', OLIVE = '#8f9a35', PINK = '#e58a8a';

/** A round eye on a stick-free surface, looking along +Z. */
const eyeball = (b: Build, x: number, y: number, z: number, r: number): Build => b.tube(r * 1.15, r * 1.15, r * 0.3, 8, INK, x, y, z, Math.PI / 2).tube(r, r, r * 0.4, 8, CREAM, x, y, z + r * 0.05, Math.PI / 2).tube(r * 0.4, r * 0.4, r * 0.5, 6, INK, x, y, z + r * 0.08, Math.PI / 2);

/** Where it goes (deck 0.35, rail about 0.75, bow +Z), its turn, where each further copy goes from there, and the thing itself, standing on its origin. */
interface Fitting { at: readonly [number, number, number]; yaw?: number; next: readonly [number, number, number]; build(b: Build): void }
const FITTINGS: Record<ItemId, Fitting> = {
  rivets: { at: [-0.68, 0.35, -1.62], yaw: 0.2, next: [0.05, 0.42, 0.03], build(b) { b.box(0.52, 0.34, 0.44, CARD, 0, 0.17).box(0.56, 0.06, 0.48, CARD_LIGHT, 0, 0.32); for (const [x, z] of [[-0.14, 0], [0.04, 0.1], [0.12, -0.1]] as const) b.tube(0.05, 0.09, 0.05, 6, STEEL_LIGHT, x, 0.4, z).box(0.05, 0.08, 0.05, STEEL_DARK, x, 0.35, z); b.box(0.2, 0.12, 0.01, CREAM, 0, 0.14, -0.225); } },
  matches: { at: [0.7, 0.35, -1.55], yaw: -0.25, next: [-0.04, 0.36, 0.06], build(b) { b.box(0.5, 0.26, 0.36, TEAL, 0, 0.13).box(0.51, 0.08, 0.37, WOOD, 0, 0.09).box(0.2, 0.14, 0.01, CREAM, 0, 0.17, -0.185); for (let i = 0; i < 4; i++) b.box(0.035, 0.36, 0.035, CARD_LIGHT, -0.17 + i * 0.11, 0.36, 0, 0, 0, (i - 1.5) * -0.14).ball(0.055, i % 2 ? ORANGE : RED, -0.17 + i * 0.11 + (i - 1.5) * 0.026, 0.55, 0); } },
  propwax: { at: [0.78, 0.72, -0.72], next: [0, 0.2, 0], build(b) { b.tube(0.2, 0.2, 0.14, 10, STEEL, 0, 0.07).tube(0.17, 0.17, 0.04, 10, '#fff0a8', 0, 0.15).box(0.41, 0.05, 0.05, BRASS, 0, 0.07, 0).tube(0.02, 0.02, 0.16, 5, WOOD, 0.05, 0.2, 0, 0.3); for (let i = 0; i < 3; i++) b.box(0.08, 0.02, 0.17, BRASS, 0.05 + Math.sin(i * 2.1) * 0.09, 0.28, 0.02 + Math.cos(i * 2.1) * 0.09, 0.3, i * 2.1); } },
  chum: { at: [-1.12, 0.32, -0.72], next: [-0.02, 0.36, 0.05], build(b) { b.tube(0.19, 0.17, 0.3, 9, RED, 0, 0.15).tube(0.2, 0.2, 0.03, 9, STEEL_LIGHT, 0, 0.3).box(0.02, 0.14, 0.2, CREAM, -0.18, 0.14).ball(0.1, '#a9b7b5', 0, 0.36, 0, 0.6, 1.3, 1).tube(0, 0.11, 0.14, 4, '#6f858f', 0, 0.53, 0, Math.PI).box(0.02, 0.02, 0.3, STEEL_DARK, 0.1, 0.42, 0, 0.5); } },
  cork: { at: [0, 0.98, 2.0], next: [-0.24, -0.06, -0.12], build(b) { b.tube(0.1, 0.13, 0.3, 8, '#d5a76a', 0, 0.15).tube(0.11, 0.1, 0.07, 8, CARD_LIGHT, 0, 0.33).hoop(0.13, 0.018, YELLOW, 0, 0.46, 0, Math.PI / 2).box(0.03, 0.04, 0.02, INK, -0.04, 0.27, 0.1).box(0.03, 0.04, 0.02, INK, 0.04, 0.27, 0.1).tube(0, 0.04, 0.12, 4, CREAM, 0, 0.15, 0.13); } },
  gaff: { at: [1.08, 0.5, -0.55], next: [0.03, 0.13, 0.06], build(b) { b.rod([0, 0, -0.7], [0, 0.06, 0.1], 0.035, WOOD).rod([0, 0.06, 0.1], [0, 0.3, 0.75], 0.03, WOOD_LIGHT).hoop(0.13, 0.028, STEEL_LIGHT, 0, 0.44, 0.78, 0, Math.PI / 2, 0, 4.3).box(0.08, 0.08, 0.1, RED, 0, 0.1, 0.2).box(0.06, 0.08, 0.14, NAVY, 0, 0, -0.62); } },
  thermos: { at: [-0.86, 0.74, -0.18], next: [0.02, 0.4, 0], build(b) { b.tube(0.12, 0.12, 0.3, 8, (_, y) => (Math.abs(y) < 0.05 ? CREAM : '#b8372e'), 0, 0.15).tube(0.121, 0.121, 0.05, 8, CREAM, 0, 0.17).tube(0.08, 0.1, 0.09, 8, STEEL_LIGHT, 0, 0.345).hoop(0.08, 0.02, STEEL_DARK, -0.13, 0.17, 0, 0, 0, Math.PI / 2, Math.PI); } },
  trigger: { at: [0.42, 0.62, 1.42], next: [0.05, 0.3, -0.05], build(b) { b.box(0.07, 0.24, 0.12, STEEL_DARK, 0, 0.1).box(0.12, 0.14, 0.34, STEEL, 0, 0.26, 0.04).hoop(0.08, 0.018, STEEL_LIGHT, 0, 0.13, 0.12, 0, Math.PI / 2).rod([0, 0.18, 0.1], [0, 0.08, 0.14], 0.025, YELLOW).tube(0.03, 0.03, 0.16, 6, INK, 0, 0.28, 0.24, Math.PI / 2); } },
  receipt: { at: [-0.3, 0.74, -2.1], next: [0.24, 0.04, 0.02], build(b) { const pts = [[0, 0.1], [-0.2, 0.05], [-0.34, -0.3], [-0.6, -0.62], [-1, -0.66], [-1.35, -0.6], [-1.7, -0.68]] as const; b.tube(0.07, 0.07, 0.24, 8, CREAM, 0, 0.1, 0.03, 0, 0, Math.PI / 2); for (let i = 0; i + 1 < pts.length; i++) { const [z, y] = pts[i]!, [z2, y2] = pts[i + 1]!, l = Math.hypot(z2 - z, y2 - y), a = Math.atan2(y2 - y, z - z2); b.box(0.2, 0.012, l + 0.02, CREAM, 0, (y + y2) / 2, (z + z2) / 2, a).box(0.13, 0.014, 0.03, NAVY, -0.02, (y + y2) / 2 + 0.004, (z + z2) / 2, a).box(0.05, 0.014, 0.03, RED, 0.06, (y + y2) / 2 + 0.004, (z + z2) / 2 - l * 0.25, a); } } },
  optics: { at: [0.88, 0.7, 0.62], yaw: 0.2, next: [0.02, 0.3, 0], build(b) { b.rod([0, 0, 0], [0, 0.42, 0], 0.03, WOOD); for (const x of [-0.1, 0.1]) b.tube(0.11, 0.075, 0.3, 8, '#5a4030', x, 0.52, 0, Math.PI / 2).tube(0.09, 0.09, 0.02, 8, '#86c1b2', x, 0.52, 0.15, Math.PI / 2).tube(0.05, 0.05, 0.02, 8, '#86c1b2', x, 0.52, -0.15, Math.PI / 2); b.box(0.12, 0.06, 0.1, NAVY, 0, 0.52, 0); } },
  eel: { at: [-0.8, 0.7, 0.55], yaw: -0.2, next: [0, 0.4, 0], build(b) { b.box(0.3, 0.3, 0.3, '#2f4a5a', 0, 0.15).box(0.31, 0.08, 0.31, ORANGE, 0, 0.28).tube(0.05, 0.05, 0.06, 6, STEEL_LIGHT, 0.08, 0.35, 0); const p = [[0.2, 0.05, 0.1], [0.17, 0.12, -0.2], [-0.18, 0.17, -0.2], [-0.2, 0.22, 0.17], [0.05, 0.3, 0.2], [0.05, 0.48, 0.1]] as const; for (let i = 0; i + 1 < p.length; i++) b.rod(p[i]!, p[i + 1]!, 0.05, i % 2 ? OLIVE : '#a4aa39'); b.ball(0.08, '#a4aa39', 0.05, 0.52, 0.12, 0.9, 0.8, 1.4).box(0.12, 0.03, 0.03, INK, 0.05, 0.55, 0.16); } },
  gull: { at: [-0.92, 0.7, -1.15], yaw: 0.5, next: [0.34, 0.24, -0.34], build(b) { b.rod([0, 0, 0], [0, 0.55, 0], 0.03, WOOD).tube(0.09, 0.09, 0.04, 6, WOOD_LIGHT, 0, 0.56); b.ball(0.16, '#f4f1e4', 0, 0.76, 0, 0.85, 0.85, 1.35).ball(0.11, '#f4f1e4', 0, 0.95, 0.15).tube(0, 0.045, 0.16, 5, YELLOW, 0, 0.94, 0.31, Math.PI / 2).box(0.24, 0.03, 0.03, INK, 0, 0.99, 0.21); for (const s of [-1, 1]) b.box(0.03, 0.14, 0.32, STEEL, s * 0.14, 0.77, -0.08, 0.2).box(0.02, 0.12, 0.02, ORANGE, s * 0.05, 0.62, 0); b.box(0.08, 0.02, 0.16, INK, 0, 0.75, -0.28, 0.2); } },
  anchor: { at: [1.0, 0.2, 1.05], yaw: Math.PI / 2 + 0.25, next: [0.03, 0.12, -0.42], build(b) { b.rod([0, 0.05, 0], [0, 0.75, 0], 0.05, STEEL_DARK).box(0.36, 0.06, 0.06, WOOD, 0, 0.6).hoop(0.08, 0.025, STEEL_LIGHT, 0, 0.82).hoop(0.28, 0.05, STEEL_DARK, 0, 0.32, 0, 0, 0, Math.PI, Math.PI); for (const s of [-1, 1]) b.tube(0, 0.1, 0.18, 4, STEEL, s * 0.28, 0.38, 0); } },
  organ: { at: [0.42, 0.35, -1.98], next: [0.3, 0.12, -0.04], build(b) { b.ball(0.24, '#b0304a', 0, 0.2, 0, 1, 0.85, 0.8).rod([-0.18, 0.1, -0.14], [0.05, 0.3, -0.2], 0.025, PINK); [0.55, 0.8, 1.0, 0.7].forEach((h, i) => b.tube(0.05, 0.05, h, 7, i % 2 ? BRASS : STEEL_LIGHT, -0.18 + i * 0.12, 0.28 + h / 2, 0).tube(0.055, 0.055, 0.03, 7, INK, -0.18 + i * 0.12, 0.29 + h, 0).box(0.05, 0.05, 0.02, INK, -0.18 + i * 0.12, 0.45, -0.045)); } },
  bell: { at: [-0.62, 0.6, 1.3], yaw: 0.3, next: [0.02, 0.62, -0.02], build(b) { b.rod([-0.2, 0, 0], [-0.2, 0.62, 0], 0.03, WOOD).rod([-0.24, 0.62, 0], [0.12, 0.62, 0], 0.03, WOOD_LIGHT).loft([[0, 0.17, 0.17], [0.05, 0.14, 0.14], [0.2, 0.1, 0.1], [0.26, 0.05, 0.05]], 8, (_, y) => (y < 0.04 ? '#9a5f26' : BRASS), 0.05, 0.32).ball(0.045, NAVY, 0.05, 0.3, 0); } },
  kelp: { at: [-1.02, 0.72, 0.1], next: [2.04, 0.02, -0.05], build(b) { b.rod([0, 0, -1.1], [0, 0.04, -0.3], 0.05, '#445c36').rod([0, 0.04, -0.3], [0, 0, 0.7], 0.05, CARD_LIGHT); for (let i = 0; i < 8; i++) { const z = -1.05 + i * 0.24, d = 0.26 + ((i * 7) % 5) * 0.06; b.box(0.03, d, 0.12, i % 2 ? '#6f8a3a' : '#a4aa39', i % 3 ? -0.05 : 0.04, -d / 2, z, (i % 3) * 0.12 - 0.12, 0, 0); } } },
  flares: { at: [0.92, 0.7, -1.98], next: [-0.02, 0.3, 0.28], build(b) { b.tube(0.15, 0.12, 0.3, 7, WOOD, 0, 0.15); for (const [x, z, c] of [[-0.06, 0, '#d8304a'], [0.05, 0.05, ORANGE], [0.03, -0.07, '#d8304a']] as const) b.tube(0.04, 0.04, 0.4, 6, c, x * 1.3, 0.4, z * 1.3, z, 0, -x).tube(0, 0.045, 0.14, 5, YELLOW, x * 2, 0.66, z * 2); } },
  flatpack: { at: [-1.22, 0.12, -1.35], next: [2.44, 0, 0], build(b) { b.box(0.42, 0.36, 0.9, CARD, 0, 0.2).box(0.46, 0.06, 0.94, CARD_LIGHT, 0, 0.38).box(0.1, 0.38, 0.96, '#d8c090', 0, 0.2).box(0.44, 0.1, 0.18, CREAM, 0, 0.22, 0.2).box(0.16, 0.05, 0.05, STEEL_LIGHT, 0.05, 0.42, -0.3); } },
  tooth: { at: [-0.45, 0.35, -1.98], next: [-0.34, 0.14, 0.1], build(b) { b.loft([[0, 0.1, 0.1], [0.24, 0.17, 0.17], [0.7, 0.2, 0.2], [0.82, 0.13, 0.13]], 8, (_, y) => (y > 0.2 && y < 0.6 ? RED : '#fff6e2')).box(0.09, 0.3, 0.12, '#e6cfa4', -0.1, 0.06, 0).box(0.09, 0.3, 0.12, '#e6cfa4', 0.1, 0.06, 0).tube(0.15, 0.15, 0.03, 8, NAVY, 0, 0.83).tube(0.1, 0.1, 0.18, 8, YELLOW, 0, 0.93).tube(0, 0.16, 0.14, 8, NAVY, 0, 1.08); } },
  letter: { at: [0.96, 0.7, -0.28], next: [0, 0.32, 0.05], build(b) { b.rod([0, 0, 0], [0, 0.85, 0], 0.022, WOOD).box(0.03, 0.26, 0.4, CREAM, 0, 0.68, -0.2, 0.08).box(0.035, 0.02, 0.24, CARD, 0, 0.73, -0.29, 0.6).box(0.035, 0.02, 0.24, CARD, 0, 0.73, -0.11, -0.45).ball(0.055, RED, 0, 0.68, -0.2, 0.6, 1, 1); } },
  glove: { at: [-0.98, 0.7, 0.18], next: [0, 0.38, -0.12], build(b) { b.rod([0, 0, 0], [0, 0.4, 0], 0.03, STEEL_DARK).tube(0.1, 0.12, 0.14, 7, NAVY, 0, 0.45).ball(0.13, WOOD, 0, 0.6, 0, 1, 1, 0.6); for (let i = 0; i < 4; i++) b.rod([-0.09 + i * 0.06, 0.64, 0], [-0.13 + i * 0.09, 0.84 - Math.abs(i - 1.5) * 0.03, 0], 0.035, i % 2 ? WOOD : '#7d5228'); b.rod([0.08, 0.57, 0], [0.2, 0.68, 0], 0.035, WOOD); eyeball(b, 0, 0.6, 0.08, 0.05); b.at(0, 0, 0, Math.PI, 1, () => eyeball(b, 0, 0.6, 0.08, 0.05)); } },
  whalefall: { at: [0.42, 0.62, 1.82], next: [0.04, 0.26, -0.28], build(b) { b.loft([[0, 0.16, 0.12], [0.1, 0.22, 0.17], [0.2, 0.18, 0.14]], 7, '#e8dcc0').box(0.05, 0.06, 0.02, INK, -0.13, 0.11, 0.13).rod([0, 0.18, 0], [0.03, 0.55, 0], 0.025, '#6f8a3a').ball(0.1, '#a4aa39', -0.09, 0.32, 0, 1.2, 0.3, 0.6).ball(0.1, '#6f8a3a', 0.12, 0.4, 0, 1.2, 0.3, 0.6); for (let i = 0; i < 5; i++) b.ball(0.07, '#f07bd8', 0.03 + Math.sin(i * 1.257) * 0.09, 0.6, Math.cos(i * 1.257) * 0.09, 1, 0.5, 1); b.ball(0.05, YELLOW, 0.03, 0.62, 0); } },
  clock: { at: [0.72, 0.7, 1.02], yaw: Math.PI - 0.35, next: [0, 0.5, 0], build(b) { b.box(0.16, 0.08, 0.12, WOOD, 0, 0.04).tube(0.24, 0.24, 0.1, 12, BRASS, 0, 0.3, 0, Math.PI / 2).tube(0.2, 0.2, 0.12, 12, CREAM, 0, 0.3, 0, Math.PI / 2).box(0.36, 0.1, 0.13, TEAL_LIGHT, 0, 0.22, 0).box(0.03, 0.15, 0.14, INK, 0, 0.36, 0).box(0.11, 0.03, 0.14, RED, 0.05, 0.3, 0).hoop(0.05, 0.02, BRASS, 0, 0.58); } },
  glass: { at: [0, 0.02, 0.4], next: [0, 0.05, -0.75], build(b) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const h = 0.34 + ((i * 3) % 4) * 0.1; b.tube(0, 0.11, h, 4, i % 2 ? '#a9dfe0' : '#e8fffa', s * (1.02 - i * 0.03), 0.02 + h / 3, 0.1 + i * 0.26 - 0.3, 0.2, 0, s * -0.7); } } },
  metronome: { at: [-0.5, 0.62, 1.66], yaw: Math.PI + 0.3, next: [0.03, 0.5, 0.02], build(b) { b.box(0.34, 0.07, 0.28, WOOD, 0, 0.035).loft([[0.06, 0.16, 0.13], [0.5, 0.07, 0.06]], 4, '#4a2c4a').box(0.03, 0.46, 0.02, STEEL_LIGHT, 0.05, 0.36, 0.12, -0.12, 0, -0.35).box(0.09, 0.08, 0.05, YELLOW, 0.09, 0.44, 0.1, 0, 0, -0.35).rod([-0.16, 0.05, 0.1], [-0.1, 0.36, 0.1], 0.03, TEAL); } },
  hungry: { at: [0.02, 0.35, -1.28], yaw: Math.PI, next: [0, 0.26, -0.16], build(b) { b.box(0.56, 0.18, 0.42, WOOD, 0, 0.09).box(0.52, 0.08, 0.38, '#3a0c20', 0, 0.2).box(0.56, 0.14, 0.42, WOOD_LIGHT, 0, 0.4, -0.06, -0.45).box(0.2, 0.03, 0.34, PINK, 0.02, 0.2, 0.14).box(0.2, 0.16, 0.03, PINK, 0.02, 0.13, 0.31); for (let i = 0; i < 5; i++) b.tube(0, 0.045, 0.12, 4, CREAM, -0.22 + i * 0.11, 0.23, 0.18).tube(0.045, 0, 0.12, 4, CREAM, -0.22 + i * 0.11, 0.42, 0.13); eyeball(b, -0.13, 0.5, 0.1, 0.07); eyeball(b, 0.13, 0.5, 0.1, 0.07); } },
  moon: { at: [0.62, 0.7, -1.2], next: [-0.5, 0.75, -0.25], build(b) { b.rod([0, 0, 0], [0.1, 1.75, -0.1], 0.012, CARD_LIGHT).ball(0.36, (x, y, z) => (Math.sin(x * 19 + y * 13) + Math.cos(z * 17 - y * 9) > 1 ? '#c4bc92' : '#f4ecc8'), 0.12, 2.1, -0.12); b.box(0.04, 0.07, 0.03, INK, 0, 2.14, -0.47).box(0.04, 0.07, 0.03, INK, 0.2, 2.14, -0.47).box(0.1, 0.02, 0.03, INK, 0.1, 2.04, -0.47).box(0.2, 0.12, 0.01, CREAM, 0.14, 1.55, -0.12, 0, 0.3, 0.2); } },
};

const copies = (n: number): number => (n >= 10 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : 1);
const size = (n: number): number => 1 + Math.min(n - 1, 9) * 0.045;
function fit(b: Build, id: ItemId, n: number): void {
  const f = FITTINGS[id], s = size(n);
  for (let i = 0; i < copies(n); i++)
    // Things that step across to the other side alternate instead of marching out to sea.
    b.at(Math.abs(f.next[0]) > 1 ? f.at[0] + f.next[0] * (i % 2) : f.at[0] + f.next[0] * i * s, f.at[1] + f.next[1] * i * s, f.at[2] + f.next[2] * i * s - (Math.abs(f.next[0]) > 1 ? Math.floor(i / 2) * 0.5 : 0), (f.yaw ?? 0) + i * 0.35 * (i % 2 ? 1 : -1), s, () => f.build(b));
}

/** Two draw calls: everything that's settled, merged, and whatever is bouncing in. */
export class Freight {
  readonly group = new THREE.Group();
  private settled: THREE.Mesh;
  private fresh: THREE.Mesh;
  private have = new Map<ItemId, number>();
  private popping = new Set<ItemId>();
  private t = 9;
  /** How high the captain has to stand to see over it all. */
  perch = 0;
  constructor(material: THREE.Material, private stand: readonly [number, number, number]) {
    this.settled = new THREE.Mesh(new Build().geometry(), material);
    this.fresh = new THREE.Mesh(new Build().geometry(), material);
    this.fresh.visible = false;
    this.group.add(this.settled, this.fresh);
  }
  update(items: ReadonlyMap<ItemId, number>, dt: number, instant = false): void {
    let changed = items.size !== this.have.size;
    for (const [id, n] of items) if (this.have.get(id) !== n) { changed = true; if (n > (this.have.get(id) ?? 0)) this.popping.add(id); }
    if (changed) {
      this.have = new Map(items);
      if (instant) this.popping.clear();
      this.t = 0;
      this.rebuild();
    }
    if (!this.popping.size) return;
    this.t += dt;
    // Drop, squash, wobble, sit.
    const k = Math.min(1, this.t / 0.7), wobble = Math.cos(k * 15) * (1 - k) ** 2 * 0.35;
    this.fresh.position.y = Math.max(0, 1 - this.t * 7) * 0.9;
    this.fresh.scale.set(1 - wobble * 0.12, 1 + wobble * 0.5, 1 - wobble * 0.12);
    if (k === 1) { this.popping.clear(); this.rebuild(); }
  }
  private rebuild(): void {
    const still = new Build(), pop = new Build();
    let load = 0;
    for (const n of this.have.values()) load += copies(n) * size(n);
    this.perch = Math.max(0, Math.min(5, Math.floor((load - 8) / 12))) * 0.3;
    const [x, y, z] = this.stand;
    for (let i = 0; i < this.perch / 0.3 - 0.01; i++) still.at(x, y + i * 0.3, z, i * 0.22 - 0.15, 1, () => still.box(0.62, 0.28, 0.56, i % 2 ? CARD : WOOD_LIGHT, 0, 0.14).box(0.65, 0.05, 0.59, i % 2 ? CARD_LIGHT : WOOD, 0, 0.27).box(0.2, 0.12, 0.01, CREAM, 0.1, 0.13, -0.285));
    for (const [id, n] of this.have) if (n > 0) fit(this.popping.has(id) ? pop : still, id, n);
    this.settled.geometry.dispose(); this.fresh.geometry.dispose();
    this.settled.visible = !still.empty; this.fresh.visible = !pop.empty;
    this.settled.geometry = still.geometry(); this.fresh.geometry = pop.geometry();
  }
  dispose(): void { this.settled.geometry.dispose(); this.fresh.geometry.dispose(); }
}
