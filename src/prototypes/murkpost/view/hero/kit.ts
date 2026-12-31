/** Small geometry helpers for Blot and his gear. Geometry is cached by shape and shared; `retain`
 * once per owner and call the returned function on dispose, and the cache empties with the last one. */
import * as THREE from 'three';
import { mat, mesh } from '../lofi';

export type Pat = Parameters<typeof mat>[1];
export type V3 = [number, number, number];

const cache = new Map<string, THREE.BufferGeometry>();
let owners = 0;
export function retain(): () => void {
  owners++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--owners) return;
    for (const g of cache.values()) g.dispose();
    cache.clear();
  };
}
export function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}

export const box = (w: number, h: number, d: number) => cached(`b${[w, h, d]}`, () => new THREE.BoxGeometry(w, h, d));
export const cyl = (top: number, bottom: number, h: number, seg = 8, open = false) =>
  cached(`c${[top, bottom, h, seg, open]}`, () => new THREE.CylinderGeometry(top, bottom, h, seg, 1, open));
export const cone = (r: number, h: number, seg = 6) => cyl(0, r, h, seg);
export const ball = (r: number, detail = 1) => cached(`i${[r, detail]}`, () => new THREE.IcosahedronGeometry(r, detail));
export const dome = (r: number, seg = 10, rows = 4, frac = 0.5) =>
  cached(`d${[r, seg, rows, frac]}`, () => new THREE.SphereGeometry(r, seg, rows, 0, Math.PI * 2, 0, Math.PI * frac));
export const torus = (r: number, tube: number, seg = 12, sides = 5, arc = Math.PI * 2) =>
  cached(`t${[r, tube, seg, sides, arc]}`, () => new THREE.TorusGeometry(r, tube, sides, seg, arc));
export const lathe = (pts: [number, number][], seg = 10) =>
  cached(`l${seg}:${pts.join(';')}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
/** A flat outline in x/y, given thickness along z and centred on z = 0. */
export const slab = (pts: [number, number][], depth: number) =>
  cached(`s${depth}:${pts.join(';')}`, () => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2);
    return g;
  });
export const tube = (pts: V3[], r: number, seg = 10, sides = 5) =>
  cached(`u${r},${seg},${sides}:${pts.join(';')}`, () =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, sides, false));

/** Adds a mesh to `parent`. Scale may be one number or three. */
export function add(
  parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material,
  at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], scale: V3 | number = 1,
): THREE.Mesh {
  const m = mesh(geometry, material, ...at);
  m.rotation.set(...turn);
  if (typeof scale === 'number') m.scale.setScalar(scale);
  else m.scale.set(...scale);
  parent.add(m);
  return m;
}
export function group(parent?: THREE.Object3D, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.set(...turn);
  g.scale.setScalar(scale);
  parent?.add(g);
  return g;
}

/** Scales a colour's brightness. */
export function shade(color: number, k: number): number {
  const c = (s: number) => Math.min(255, Math.round(((color >> s) & 255) * k));
  return (c(16) << 16) | (c(8) << 8) | c(0);
}

// ---------- Blot's shape, which armour, straps and cloaks all follow ----------
/** [height, radius] of the idle teardrop. */
export const PROFILE: [number, number][] = [
  [0.15, 0], [0.16, 0.27], [0.23, 0.385], [0.35, 0.43], [0.49, 0.415], [0.62, 0.365],
  [0.74, 0.295], [0.84, 0.23], [0.93, 0.17], [1.01, 0.12], [1.08, 0.07], [1.13, 0],
];
export function bodyR(y: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [y1, r1] = PROFILE[i]!, [y0, r0] = PROFILE[i - 1]!;
    if (y <= y1) return y <= y0 ? r0 : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}
/** A point on (or `pad` off) the body. Azimuth 0 is the front (+x), π/2 Blot's right (+z). */
export function onBody(az: number, y: number, pad = 0): V3 {
  const r = bodyR(y) + pad;
  return [Math.cos(az) * r, y, Math.sin(az) * r];
}
/** A band hugging the body from y0 to y1, one colour per facet. `skip` leaves facets out. */
export function shell(
  key: string, y0: number, y1: number, pad: number, colour: (col: number, row: number) => number | null,
  o: { seg?: number; rows?: number; flare?: number } = {},
): THREE.BufferGeometry {
  const { seg = 14, rows = 4, flare = 0 } = o;
  return cached(`shell:${key}`, () => {
    const pos: number[] = [], col: number[] = [], uv: number[] = [];
    const c = new THREE.Color();
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const hex = colour(i, j);
      if (hex === null) continue;
      c.setHex(hex);
      const at = (ci: number, rj: number) => {
        const t = rj / rows, y = y0 + (y1 - y0) * t;
        const p = onBody((ci / seg) * Math.PI * 2, y, pad + flare * (1 - t) ** 2);
        pos.push(...p); col.push(c.r, c.g, c.b); uv.push((ci / seg) * 4, t);
      };
      at(i, j); at(i, j + 1); at(i + 1, j);
      at(i + 1, j); at(i, j + 1); at(i + 1, j + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  });
}
