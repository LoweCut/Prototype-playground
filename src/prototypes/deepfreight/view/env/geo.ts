/** Builds one big vertex-coloured mesh out of small shapes. Every shape sits on y = 0 of the current frame. */
import * as THREE from 'three';
import { hash } from '../kit';

/** How the land shader treats a face. */
export const PLAIN = 0, GRASS = 1, CLIFF = 2, BLINK = 3, STRIP = 4;

// 3 x 5 pixel digits and letters, one row per character: bits 4, 2, 1.
const FONT: Record<string, string> = {
  '0': '75557', '1': '26227', '2': '71747', '3': '71717', '4': '55711', '5': '74717', '6': '74757', '7': '71122', '8': '75757', '9': '75717',
  A: '25755', N: '57755', S: '74717', E: '74647', L: '44447', '-': '00700',
};

// A 42-point ball, shared by every blob.
const BALL = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1).getAttribute('position');
  const points: number[][] = [], faces: number[] = [];
  for (let i = 0; i < g.count; i++) {
    const p = [g.getX(i), g.getY(i), g.getZ(i)];
    let at = points.findIndex((q) => Math.abs(q[0]! - p[0]!) + Math.abs(q[1]! - p[1]!) + Math.abs(q[2]! - p[2]!) < 0.01);
    if (at < 0) at = points.push(p) - 1;
    faces.push(at);
  }
  return { points, faces };
})();

const local = new THREE.Matrix4(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), quat = new THREE.Quaternion(), place = new THREE.Vector3(), scale = new THREE.Vector3();
type V = readonly [number, number, number];

export class Geo {
  private pos: number[] = [];
  private col: number[] = [];
  private fx: number[] = [];
  private m = new THREE.Matrix4();
  private r = 1; private g = 1; private b = 1;
  private static color = new THREE.Color();
  private kind = PLAIN; private sway = 0; private glow = 0;

  get empty(): boolean { return this.pos.length === 0; }
  get triangles(): number { return this.pos.length / 9; }

  /** Colour, and how it behaves: a face kind, sway in metres, and glow 0-1. */
  ink(color: string, kind = PLAIN, glow = 0): this {
    const c = Geo.color.set(color);
    this.r = c.r; this.g = c.g; this.b = c.b;
    this.kind = kind; this.glow = glow;
    return this;
  }
  swaying(metres: number): this { this.sway = metres; return this; }
  /** Draw inside a moved, turned (yaw, pitch, roll) and scaled frame. */
  at(x: number, y: number, z: number, yaw: number, draw: () => void, size = 1, pitch = 0, roll = 0): this {
    const before = this.m.clone();
    this.m.multiply(local.compose(place.set(x, y, z), quat.setFromEuler(euler.set(pitch, yaw, roll)), scale.setScalar(size)));
    draw();
    this.m.copy(before);
    return this;
  }
  private put(x: number, y: number, z: number): void {
    const e = this.m.elements;
    this.pos.push(e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, e[2]! * x + e[6]! * y + e[10]! * z + e[14]!);
    this.col.push(this.r, this.g, this.b);
    this.fx.push(this.kind, this.sway, this.glow);
  }
  tri(a: V, b: V, c: V): this {
    this.put(...a); this.put(...b); this.put(...c);
    return this;
  }
  quad(a: V, b: V, c: V, d: V): this { return this.tri(a, b, c).tri(a, c, d); }
  /** `top` scales the upper face, so 0 is a wedge to a point. */
  box(w: number, h: number, d: number, top = 1): this {
    const x = w / 2, z = d / 2, X = x * top, Z = z * top;
    this.quad([-X, h, -Z], [-X, h, Z], [X, h, Z], [X, h, -Z]).quad([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]);
    this.quad([-x, 0, z], [x, 0, z], [X, h, Z], [-X, h, Z]).quad([x, 0, -z], [-x, 0, -z], [-X, h, -Z], [X, h, -Z]);
    return this.quad([x, 0, z], [x, 0, -z], [X, h, -Z], [X, h, Z]).quad([-x, 0, -z], [-x, 0, z], [-X, h, Z], [-X, h, -Z]);
  }
  /** Rings of [radius, height], joined up and capped. `rough` 0-1 makes it lumpy. */
  lathe(rings: readonly (readonly [number, number])[], sides = 8, rough = 0, seed = 1, cap = true): this {
    const at = (k: number, i: number): V => {
      const [r, y] = rings[k]!, a = ((i % sides) / sides) * Math.PI * 2, n = 1 + (hash(seed + k * 0.37, i % sides) - 0.5) * rough;
      return [Math.sin(a) * r * n, y, Math.cos(a) * r * n];
    };
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) {
      if (rings[k + 1]![0] === 0) this.tri(at(k, i), at(k, i + 1), at(k + 1, i));
      else this.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i));
    }
    const last = rings.length - 1;
    if (cap && rings[last]![0] > 0) for (let i = 0; i < sides; i++) this.tri(at(last, i), at(last, i + 1), [0, rings[last]![1], 0]);
    return this;
  }
  /** A squashed, faceted ball centred on the frame. */
  blob(rx: number, ry: number, rz: number, seed = 1, rough = 0.16): this {
    const p = (i: number): V => {
      const [x, y, z] = BALL.points[i]!, n = 1 + (hash(seed, i) - 0.5) * rough;
      return [x! * rx * n, y! * ry * n, z! * rz * n];
    };
    for (let i = 0; i < BALL.faces.length; i += 3) this.tri(p(BALL.faces[i]!), p(BALL.faces[i + 1]!), p(BALL.faces[i + 2]!));
    return this;
  }
  /** A bent pipe through points; radius runs from r0 to r1. */
  tube(points: readonly V[], r0: number, r1 = r0, sides = 5): this {
    const n = points.length, rings: V[][] = [];
    const t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      const a = points[Math.max(0, k - 1)]!, b = points[Math.min(n - 1, k + 1)]!, p = points[k]!, r = r0 + ((r1 - r0) * k) / (n - 1);
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      u.set(0, 0, 1);
      if (Math.abs(t.z) > 0.9) u.set(1, 0, 0);
      v.crossVectors(t, u).normalize();
      u.crossVectors(v, t);
      rings.push(Array.from({ length: sides }, (_, i): V => {
        const s = Math.sin((i / sides) * Math.PI * 2) * r, c = Math.cos((i / sides) * Math.PI * 2) * r;
        return [p[0] + u.x * s + v.x * c, p[1] + u.y * s + v.y * c, p[2] + u.z * s + v.z * c];
      }));
    }
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(rings[k]![i]!, rings[k]![j]!, rings[k + 1]![j]!, rings[k + 1]![i]!);
    }
    const end = rings[n - 1]!;
    if (r1 > 0.05) for (let i = 1; i < sides - 1; i++) this.tri(end[0]!, end[i]!, end[i + 1]!);
    return this;
  }
  /** Stencilled text in the XY plane, facing +Z, centred; `h` is the height of a character. */
  text(words: string, h: number): this {
    const p = h / 5, width = words.length * 4 - 1;
    [...words].forEach((ch, n) => [...(FONT[ch] ?? '')].forEach((row, j) => {
      for (let i = 0; i < 3; i++) if (Number(row) & (4 >> i)) {
        const x = (n * 4 + i - width / 2) * p, y = (4 - j) * p;
        this.quad([x, y, 0], [x + p, y, 0], [x + p, y + p, 0], [x, y + p, 0]);
      }
    }));
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 3));
    g.computeBoundingSphere();
    return g;
  }
}
