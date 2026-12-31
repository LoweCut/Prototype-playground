/** Static scenery, merged into one mesh per pattern so a whole room costs a handful of draws. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../lofi';

export type Pattern = Parameters<typeof mat>[1] & string;
export interface At { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }

const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler();
const pos = new THREE.Vector3(), scale = new THREE.Vector3(), colour = new THREE.Color();

export function rng(seed: number): () => number {
  let s = (seed ^ 0x5f3759df) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Places a geometry, paints it, and gives it box-projected UVs so textures keep one texel size. */
function prepare(g: THREE.BufferGeometry, color: number, at: At): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone();
  g.dispose();
  euler.set(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0);
  matrix.compose(pos.set(at.x ?? 0, at.y ?? 0, at.z ?? 0), quat.setFromEuler(euler), scale.set(at.sx ?? 1, at.sy ?? 1, at.sz ?? 1));
  out.applyMatrix4(matrix);
  out.computeVertexNormals(); // non-indexed, so this is flat
  const p = out.getAttribute('position'), n = out.getAttribute('normal');
  const uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
  colour.setHex(color);
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    for (let j = i; j < i + 3; j++) {
      uv[j * 2] = nx > ny && nx > nz ? p.getZ(j) : p.getX(j);
      uv[j * 2 + 1] = ny > nx && ny >= nz ? p.getZ(j) : p.getY(j);
      col[j * 3] = colour.r; col[j * 3 + 1] = colour.g; col[j * 3 + 2] = colour.b;
    }
  }
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.clearGroups();
  return out;
}

let halo: THREE.CanvasTexture | null = null;
/** A stepped radial gradient; the screen dither turns the steps into speckle. */
function haloTexture(): THREE.CanvasTexture {
  if (halo) return halo;
  const S = 32, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.3, '#999');
  grad.addColorStop(0.65, '#333');
  grad.addColorStop(1, '#000');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  halo = new THREE.CanvasTexture(c);
  halo.magFilter = halo.minFilter = THREE.NearestFilter;
  halo.generateMipmaps = false;
  return halo;
}
export function freeHalo(): void { halo?.dispose(); halo = null; }

export class Build {
  private solids = new Map<Pattern, THREE.BufferGeometry[]>();
  private glows: THREE.BufferGeometry[] = [];
  private pools: THREE.BufferGeometry[][] = [[], []];

  add(g: THREE.BufferGeometry, color: number, pattern: Pattern, at: At = {}): void {
    let list = this.solids.get(pattern);
    if (!list) this.solids.set(pattern, (list = []));
    list.push(prepare(g, color, at));
  }
  box(w: number, h: number, d: number, color: number, pattern: Pattern, at: At = {}): void {
    this.add(new THREE.BoxGeometry(w, h, d), color, pattern, at);
  }
  cyl(top: number, bottom: number, h: number, sides: number, color: number, pattern: Pattern, at: At = {}): void {
    this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, pattern, at);
  }
  cone(r: number, h: number, sides: number, color: number, pattern: Pattern, at: At = {}): void {
    this.add(new THREE.ConeGeometry(r, h, sides), color, pattern, at);
  }
  rock(r: number, color: number, pattern: Pattern, at: At = {}): void {
    this.add(new THREE.IcosahedronGeometry(r, 0), color, pattern, at);
  }
  /** Unlit and fog-free: bulbs, fire, windows. */
  glow(g: THREE.BufferGeometry, color: number, at: At = {}): void {
    this.glows.push(prepare(g, color, at));
  }
  /** Additive light, faked: a halo facing the camera, or a pool on the floor. */
  light(color: number, radius: number, set: 0 | 1, at: At, flat = false, squash = 1): void {
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2 * squash);
    if (flat) g.rotateX(-Math.PI / 2);
    const uv = g.getAttribute('uv').clone();
    const out = prepare(g, color, at);
    const index = [0, 2, 1, 2, 3, 1];
    const fixed = new Float32Array(12);
    index.forEach((v, i) => { fixed[i * 2] = uv.getX(v); fixed[i * 2 + 1] = uv.getY(v); });
    out.setAttribute('uv', new THREE.BufferAttribute(fixed, 2));
    this.pools[set]!.push(out);
  }

  /** Turns everything collected into meshes. Returns what the room must free or animate. */
  finish(group: THREE.Group): { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; glow: THREE.MeshBasicMaterial; pools: THREE.MeshBasicMaterial[] } {
    const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
    const put = (list: THREE.BufferGeometry[], material: THREE.Material, order = 0) => {
      if (!list.length) return;
      const merged = mergeGeometries(list);
      list.forEach((g) => g.dispose());
      geometries.push(merged);
      const m = new THREE.Mesh(merged, material);
      m.renderOrder = order;
      m.matrixAutoUpdate = false;
      group.add(m);
    };
    for (const [pattern, list] of this.solids) put(list, mat(0xffffff, pattern, { vertexColors: true }));
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    materials.push(glow);
    put(this.glows, glow);
    const pools = this.pools.map((list) => {
      const m = new THREE.MeshBasicMaterial({
        map: haloTexture(), vertexColors: true, transparent: true, depthWrite: false, fog: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      materials.push(m);
      put(list, m, 2);
      return m;
    });
    this.solids.clear();
    return { geometries, materials, glow, pools };
  }
}
