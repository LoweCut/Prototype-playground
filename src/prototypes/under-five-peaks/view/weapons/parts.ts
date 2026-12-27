/** Shared by the weapon, pick and gourd models: one hand-pixelled atlas and a few shapes. Blades lie in the y-z plane, +Z is the edge. */
import * as THREE from 'three';
import { Atlas, Build, type Patch, type Pixels, type V3 } from '../kit';
import type { Dangle, WeaponModel } from '../rig';

type P2 = readonly [z: number, y: number];
const metal = (base: string, dark: string, light: string) => (p: Pixels): void => { p.fill(base).rect(1, 0, 1, p.h, light).rect(p.w - 2, 0, 2, p.h, dark); };
function paint() {
  const atlas = new Atlas(256, 23), P = (w: number, h: number, d: (p: Pixels) => void): Patch => atlas.patch(w, h, d);
  const node = (base: string, dark: string, light: string, seam: string) => (p: Pixels): void => { p.fill(base).rect(2, 0, 2, p.h, light).rect(p.w - 3, 0, 3, p.h, dark); for (let y = 6; y < p.h; y += 13) p.rect(0, y, p.w, 1, seam).rect(0, y + 1, p.w, 1, light); };
  return { atlas, uses: 0,
    bamboo: P(12, 52, node('#b59a5e', '#8a7040', '#d0b87c', '#5e4a2a')), green: P(12, 52, node('#7d8a55', '#5a6a3c', '#a0ab6c', '#3e4a2a')),
    wood: P(8, 32, (p) => { p.fill('#6e4d36').rect(1, 0, 2, 32, '#86624a').rect(6, 0, 2, 32, '#4e3525').rect(4, 5, 1, 7, '#4e3525').rect(3, 19, 1, 6, '#4e3525'); }),
    darkwood: P(8, 32, (p) => { p.fill('#4a3430').rect(1, 0, 2, 32, '#614740').rect(6, 0, 2, 32, '#33221f').rect(4, 9, 1, 8, '#33221f'); }),
    wrap: P(8, 12, (p) => { p.fill('#8a3a30'); for (let y = 0; y < 12; y += 3) p.rect(0, y, 8, 1, '#5e2420').dot((y * 2) % 8, y + 1, '#b0574a'); }),
    cord: P(8, 12, (p) => { p.fill('#c9b48a'); for (let y = 0; y < 12; y += 2) p.rect(0, y, 8, 1, '#94805a'); }),
    bronze: P(8, 8, metal('#a9834a', '#76572e', '#d6b878')), iron: P(8, 8, metal('#6a6f78', '#474b54', '#a4abb4')), gilt: P(8, 8, metal('#d9a441', '#9c6e28', '#f4d584')), jade: P(8, 8, metal('#5f9a80', '#3c6e5c', '#a5cfb0')), black: P(8, 8, metal('#34303a', '#201d26', '#5b5666')),
    bone: P(10, 10, (p) => p.fill('#cfc0a0').rect(0, 8, 10, 2, '#9f8d6c').dot(3, 3, '#9f8d6c').dot(4, 3, '#9f8d6c').dot(7, 5, '#9f8d6c').rect(1, 0, 2, 7, '#e6dcc2')),
    blade: P(6, 24, (p) => p.fill('#a9b0b4').rect(0, 0, 1, 24, '#e2e6e4').rect(4, 0, 2, 24, '#767d86').rect(3, 4, 1, 14, '#767d86')),
    cloth: P(14, 18, (p) => { p.fill('#d8cdb4').rect(0, 0, 14, 1, '#a89a7c').rect(0, 12, 14, 2, '#4d5f80').rect(0, 15, 14, 1, '#4d5f80').rect(4, 1, 1, 11, '#bfb294').rect(10, 2, 1, 9, '#bfb294').rect(6, 6, 4, 4, '#b09a78').rect(6, 6, 4, 1, '#7c6a4c'); p.clear(2, 17).clear(7, 17, 2, 1).clear(12, 17); }),
    leaf: P(6, 12, (p) => p.rows(0, 0, { a: '#8f9f5a', b: '#6a7a42', c: '#b4bf78' }, ['..ab..', '.aab..', '.acbb.', 'aacbb.', 'aacbbb', 'aacbbb', 'aacbbb', 'aacbb.', '.acbb.', '.acb..', '..cb..', '..c...'])),
    tongue: P(8, 24, (p) => { p.fill('#b8424a').rect(3, 0, 2, 24, '#8c2c38').rect(0, 0, 1, 24, '#d9707a'); for (let y = 2; y < 24; y += 5) p.dot(1, y, '#e79aa0').dot(6, y + 2, '#d9707a'); }),
    toad: P(8, 16, (p) => { p.fill('#5d6b46').rect(6, 0, 2, 16, '#414d30'); for (let y = 1; y < 16; y += 4) p.rect(1 + (y % 3), y, 2, 2, '#87955f'); }),
    glass: P(8, 8, (p) => p.fill('#a9bdb8').rect(1, 0, 1, 8, '#e4efe6').rect(6, 0, 2, 8, '#7e9694')), sand: P(8, 8, (p) => p.fill('#d3a65a').rect(6, 0, 2, 8, '#a67a3a').dot(2, 2, '#eccb88').dot(4, 5, '#a67a3a')),
    reed: P(9, 44, (p) => { p.fill('#c4bd8a').rect(0, 0, 2, 44, '#ece6bc').rect(7, 0, 2, 44, '#8b8455').rect(4, 0, 1, 44, '#a39c6a'); for (const [y, h] of [[6, 5], [17, 5], [28, 4]] as const) { p.rect(2, y - 1, 5, h + 2, '#6d6740'); p.clear(3, y, 3, h); } }),
    silk: P(12, 14, (p) => { p.fill('#d8d0dc'); for (let y = 0; y < 14; y += 2) for (let x = 0; x < 12; x++) p.dot(x, y + ((x + y) % 6 < 3 ? 0 : 1), '#a596b4'); p.rect(0, 13, 12, 1, '#6d5a78'); }),
    chitin: P(10, 10, (p) => p.fill('#7e4a30').rect(0, 0, 10, 2, '#a8653a').rect(0, 8, 10, 2, '#4c2a20').rect(2, 3, 2, 3, '#c0885a')),
    mantis: P(8, 24, (p) => { p.fill('#8a9a58').rect(0, 0, 2, 24, '#cdd49a').rect(6, 0, 2, 24, '#5d6b46').rect(4, 0, 1, 24, '#6f7f48'); }),
    petal: P(8, 12, (p) => p.rows(0, 0, { a: '#c98794', b: '#e2b1b4', c: '#f1d9cf' }, ['...aa...', '..abba..', '.aabbaa.', '.abbbba.', 'aabbbbaa', 'abbccbba', 'abbccbba', 'abcccbba', '.bccccb.', '.bccccb.', '..cccc..', '..cccc..'])),
    lacquer: P(24, 12, (p) => { p.fill('#8f3029').rect(0, 0, 24, 2, '#5d1f1e').rect(0, 10, 24, 2, '#5d1f1e'); for (let x = 1; x < 24; x += 4) p.dot(x, 1, '#e3bd62').dot(x, 10, '#e3bd62'); for (let x = 3; x < 24; x += 12) p.rows(x, 3, { g: '#d9a441' }, ['.ggg..', 'g...g.', 'g.g.g.', '..gg.g', '....g.']); }),
    skin: P(12, 12, (p) => p.rows(0, 0, { a: '#e0d3b4', b: '#b7a37c', k: '#3b4a63' }, ['...bbbbbb...', '..baaaaaab..', '.baakkkkaab.', 'baakkaakkaab', 'bakkaaaakkab', 'baaaaakkakab', 'bakakkaaaaab', 'bakkaaaakkab', 'baakkaakkaab', '.baakkkkaab.', '..baaaaaab..', '...bbbbbb...'])),
    pin: P(8, 40, (p) => { p.fill('#5a2a2c').rect(1, 0, 2, 40, '#8a4640').rect(6, 0, 2, 40, '#38181c'); for (let y = 4; y < 40; y += 9) p.rect(2, y, 1, 3, '#d9a441').rect(4, y + 1, 1, 2, '#d9a441'); }),
    gourd: P(12, 14, (p) => p.fill('#b98a4a').rect(1, 0, 3, 14, '#d8ae6c').rect(9, 0, 3, 14, '#8a6232').dot(6, 4, '#8a6232').dot(7, 9, '#8a6232')),
    stone: P(10, 10, (p) => p.fill('#7d8288').rect(0, 0, 10, 3, '#a0a5a8').rect(0, 8, 10, 2, '#565b62').dot(3, 5, '#565b62').dot(7, 4, '#a0a5a8')),
    basalt: P(10, 10, (p) => p.fill('#2c2a30').rect(0, 0, 10, 2, '#4a4650').rows(1, 2, { e: '#ff8a3c', y: '#ffc46b' }, ['..e.....', '..ee..e.', '...y.ee.', '...ey...', '..e.e...', '.e...e..'])),
  };
}
export type Paints = ReturnType<typeof paint>;
let paints: Paints | null = null;

/** Builds one model: static parts go in one mesh, loose and moving parts in their own nodes. */
export class Forge {
  readonly p: Paints; readonly group = new THREE.Group(); readonly dangles: Dangle[] = []; private readonly main = new Build(); private done = false;
  constructor() { this.p = paints ??= paint(); this.p.uses++; }
  get b(): Build { return this.main; }
  /** Six-sided shaft from y0 to y1, at least 0.12 thick. */
  pole(y0: number, y1: number, r: number, patch: Patch, b = this.main, r1 = r): void { b.lathe({ profile: [[0, y0], [r, y0 + 0.001], [r1, y1], [0, y1 + 0.001]], sides: 6, patch }); }
  /** Collar round the shaft. */
  band(y: number, h: number, r: number, patch: Patch, color?: string): void { this.main.lathe({ profile: [[r * 0.8, y - h / 2], [r, y - h / 4], [r, y + h / 4], [r * 0.8, y + h / 2]], sides: 6, patch, ...(color ? { color } : {}) }); }
  /** Flat blade between two curves in the y-z plane, `thick` across x, pinched at the outer (sharp) curve. */
  blade(outer: readonly P2[], inner: readonly P2[], thick: number, colors: { face: string; sharp: string; back: string }, glow = 0, b = this.main): void {
    const t = thick / 2, s = t * 0.35, v = (x: number, p: P2): V3 => [x, p[1], p[0]];
    for (let i = 0; i + 1 < outer.length; i++) { const a = outer[i]!, c = outer[i + 1]!, d = inner[i]!, f = inner[i + 1]!, m = (q: P2, w: P2): P2 => [q[0] * 0.7 + w[0] * 0.3, q[1] * 0.7 + w[1] * 0.3], a2 = m(a, d), c2 = m(c, f);
      for (const x of [1, -1]) { b.poly({ points: [v(x * t, d), v(x * t * 0.9, a2), v(x * t * 0.9, c2), v(x * t, f)], color: colors.face, glow }); b.poly({ points: [v(x * t * 0.9, a2), v(x * s, a), v(x * s, c), v(x * t * 0.9, c2)], color: colors.sharp, glow }); }
      b.poly({ points: [v(s, a), v(-s, a), v(-s, c), v(s, c)], color: colors.sharp, glow }); b.poly({ points: [v(t, d), v(-t, d), v(-t, f), v(t, f)], color: colors.back, glow }); }
  }
  node(at: V3, draw?: (b: Build) => void, parent: THREE.Object3D = this.group): THREE.Group { const n = new THREE.Group(); n.position.set(at[0], at[1], at[2]); parent.add(n); if (draw) { const b = new Build(); draw(b); n.add(b.mesh(this.p.atlas)); } return n; }
  loose(at: V3, rest: V3, loose: number, settle: number, draw: (b: Build) => void, parent: THREE.Object3D = this.group): THREE.Group { const n = this.node(at, draw, parent); n.rotation.set(rest[0], rest[1], rest[2]); this.dangles.push({ node: n, rest: n.rotation.clone(), loose, settle }); return n; }
  finish(): THREE.Group { if (!this.done && this.main.triangles) { this.done = true; this.group.add(this.main.mesh(this.p.atlas)); } return this.group; }
  model(length: number, update?: WeaponModel['update']): WeaponModel { this.finish(); return { group: this.group, length, dangles: this.dangles, ...(update ? { update } : {}), dispose: () => this.dispose() }; }
  dispose(): void { this.group.traverse((n) => { if (n instanceof THREE.Mesh) n.geometry.dispose(); }); this.group.removeFromParent(); if (--this.p.uses === 0) { this.p.atlas.dispose(); paints = null; } }
}
export const curve = (n: number, f: (t: number) => P2): P2[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const ring = (n: number, r: number, at: V3, plane: 'yz' | 'xy' = 'yz', from = 0, to = Math.PI * 2): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n, c = Math.cos(a) * r, s = Math.sin(a) * r; return plane === 'yz' ? [at[0], at[1] + s, at[2] + c] : [at[0] + c, at[1] + s, at[2]]; });
