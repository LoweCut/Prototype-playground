/** Shared by every armour piece: the assembler, a drawer of small grey textures that vertex colour dyes, and skirt helpers. */
import * as THREE from 'three';
import { Atlas, Build, disposeTree, type Patch, type Pixels, type V3 } from '../kit';
import type { ArmourModel, Dangle, JointName } from '../rig';

export type Joint = JointName | 'back';
export type S = 1 | -1;
export interface Loose { rest?: V3; loose: number; settle: number; lift?: number }

/** One texture for all armour. Its pixels are kept; the GPU copy goes when the last piece does. */
export const atlas = new Atlas(512, 41);
let worn = 0;

/** Patches paint themselves the first time a piece asks. */
const drawer = new Map<string, Patch>();
export function painted(name: string, w: number, h: number, draw: (p: Pixels) => void): Patch {
  let patch = drawer.get(name); if (!patch) drawer.set(name, (patch = atlas.patch(w, h, draw))); return patch;
}

/** Collects one piece. Shapes go on joints; loose bits get their own swinging pivots. */
export class Piece {
  private readonly nodes = new Map<THREE.Object3D, Build>();
  private readonly joints: ArmourModel['on'] = {};
  private readonly dangles: Dangle[] = [];
  private readonly hidden: ArmourModel['hides'] = [];
  private node(parent: Joint | THREE.Group): THREE.Group { if (typeof parent !== 'string') return parent; return (this.joints[parent] ??= new THREE.Group()) as THREE.Group; }
  on(parent: Joint | THREE.Group): Build { const n = this.node(parent); let b = this.nodes.get(n); if (!b) this.nodes.set(n, (b = new Build())); return b; }
  /** Same thing on both limbs: s is +1 on the creature's left. */
  both(limb: 'arm' | 'fore' | 'hand' | 'leg' | 'shin' | 'foot', draw: (b: Build, s: S, joint: JointName) => void): this { draw(this.on(`${limb}L`), 1, `${limb}L`); draw(this.on(`${limb}R`), -1, `${limb}R`); return this; }
  /** A fixed, turned frame, e.g. to make a dangle swing about another axis. */
  frame(parent: Joint | THREE.Group, at: V3, rot: V3 = [0, 0, 0]): THREE.Group { const n = new THREE.Group(); n.position.set(...at); n.rotation.set(...rot); this.node(parent).add(n); return n; }
  /**
   * A loose part, drawn round its own pivot. The body adds lag × loose to rotation.x. Things that hang or trail take a positive
   * `loose`; things that stand up take a negative one, so everything lags backwards with one formula.
   */
  hang(parent: Joint | THREE.Group, at: V3, o: Loose, draw: (b: Build) => void): THREE.Group {
    const node = this.frame(parent, at, o.rest); draw(this.on(node));
    this.dangles.push({ node, rest: node.rotation.clone(), loose: o.loose, settle: o.settle, ...(o.lift === undefined ? {} : { lift: o.lift }) }); return node;
  }
  hide(...what: ArmourModel['hides']): this { this.hidden.push(...what); return this; }
  finish(): ArmourModel {
    worn++; let gone = false;
    for (const [node, b] of this.nodes) if (b.triangles) node.add(b.mesh(atlas));
    const { joints, dangles, hidden } = this;
    return { on: joints, dangles, hides: hidden, dispose() { if (gone) return; gone = true; for (const n of Object.values(joints)) disposeTree(n); if (--worn === 0) atlas.dispose(); } };
  }
}

// ---------------------------------------------------------------- grey cloth, dyed by `color`
const A = '#ffffff', B = '#e6dfda', C = '#c3b7b6', D = '#93838c', E = '#5f5060';
export const tex = {
  /** Metal or lacquer plate: lit top edge, dark rim, a painted streak. */
  plate: () => painted('plate', 12, 12, (p) => { p.fill(B).rect(0, 7, 12, 5, C).rect(0, 0, 12, 1, A).rect(0, 11, 12, 1, E).rect(0, 1, 1, 10, D).rect(11, 1, 1, 10, D); for (let i = 0; i < 5; i++) p.rect(8 - i, 2 + i, 2, 1, A); }),
  /** Plate with rivets and a middle seam. */
  rivets: () => painted('rivets', 12, 12, (p) => { p.fill(B).rect(0, 8, 12, 4, C).rect(0, 0, 12, 2, A).rect(0, 2, 12, 1, D).rect(0, 11, 12, 1, E).rect(6, 3, 1, 8, D); for (const x of [1, 4, 8, 10]) p.dot(x, 1, E); }),
  /** Cloth with folds and a stitched hem. */
  cloth: () => painted('cloth', 14, 14, (p) => { p.fill(B); for (const x of [2, 6, 11]) p.rect(x, 1, 1, 12, C); for (const x of [3, 9]) p.rect(x, 3, 1, 9, A); p.rect(5, 6, 1, 7, D).rect(0, 12, 14, 2, C).rect(0, 11, 14, 1, E); }),
  /** Plain weave: seams at the sides only. */
  weave: () => painted('weave', 12, 12, (p) => p.fill(B).rect(0, 0, 1, 12, D).rect(11, 0, 1, 12, D).rect(3, 5, 5, 1, C).rect(5, 8, 5, 1, C).rect(2, 2, 3, 1, A).rect(0, 11, 12, 1, D)),
  wrap: () => painted('wrap', 12, 12, (p) => { p.fill(B); for (let y = -2; y < 12; y += 5) for (let x = 0; x < 12; x++) { const j = y + (x >> 2); p.dot(x, j, D); p.dot(x, j + 1, A); p.dot(x, j - 1, C); } }),
  fur: () => painted('fur', 16, 16, (p) => { p.fill(B); for (let y = 0; y < 16; y += 4) for (let x = (y >> 2) % 2 ? 0 : 2; x < 16; x += 4) p.rect(x, y, 1, 3, C).dot(x + 1, y + 3, D).dot(x + 2, y, A).dot(x + 2, y + 1, A); }),
  furEdge: () => painted('furEdge', 20, 12, (p) => { p.fill(B); for (let x = 0; x < 20; x++) { const cut = [0, 1, 3, 4, 2][x % 5]!; p.rect(x, 12 - cut, 1, cut, A).clear(x, 12 - cut, 1, cut); p.dot(x, 11 - cut, C); if (x % 5 === 4) p.rect(x, 2, 1, 6, C); if (x % 5 === 1) p.rect(x, 4, 1, 4, A); if (x % 5 === 3) p.dot(x, 6, D); } }),
  straw: () => painted('straw', 16, 16, (p) => { p.fill(B); for (let x = 0; x < 16; x++) { if (x % 3 === 0) p.rect(x, 0, 1, 16, C); if (x % 4 === 1) p.rect(x, 2, 1, 9, A); if (x % 5 === 2) p.rect(x, 7, 1, 7, D); } p.rect(0, 5, 16, 1, D).rect(0, 11, 16, 1, D); }),
  /** Tier of loose straw: tied at the top, ragged at the bottom. */
  thatch: () => painted('thatch', 24, 14, (p) => { p.fill(B).rect(0, 0, 24, 1, E).rect(0, 1, 24, 1, A); for (let x = 0; x < 24; x++) { if (x % 3 === 0) p.rect(x, 2, 1, 12, C); if (x % 4 === 2) p.rect(x, 3, 1, 7, A); if (x % 5 === 3) p.rect(x, 5, 1, 9, D); const cut = [1, 4, 0, 2, 5, 1, 3][x % 7]!; if (cut) p.dot(x, 13 - cut, D).clear(x, 14 - cut, 1, cut); } }),
  scales: () => painted('scales', 16, 16, (p) => { p.fill(B); for (let y = 0; y < 16; y += 4) for (let x = (y >> 2) % 2 ? -2 : 0; x < 16; x += 4) { p.rect(x + 1, y, 2, 1, A).rect(x, y + 3, 4, 1, C).rect(x + 1, y + 3, 2, 1, D).rect(x, y, 1, 3, C); p.dot(x, y, D); } }),
  wicker: () => painted('wicker', 16, 16, (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.dot(x, y, ((x >> 1) + (y >> 1)) % 2 ? B : (x & 1) ? D : C); p.rect(0, 0, 16, 1, A).rect(0, 1, 16, 1, E).rect(0, 14, 16, 1, A).rect(0, 15, 16, 1, E).rect(7, 0, 2, 16, D); }),
  bone: () => painted('bone', 12, 12, (p) => p.fill(A).rect(0, 8, 12, 4, B).rect(0, 11, 12, 1, D).rect(3, 3, 1, 4, C).rect(4, 6, 1, 3, D).rect(8, 1, 1, 4, C).rect(9, 9, 2, 1, D)),
  /** Overlapping feather tips, cut at the bottom. */
  plumage: () => painted('plumage', 20, 16, (p) => { p.fill(B); for (const [j, y] of [2, 7, 12].entries()) for (let x = j % 2 ? -2 : 0; x < 20; x += 5) { p.rect(x, y - 1, 5, 1, C).rect(x, y, 1, 3, D).rect(x + 2, y - 1, 1, 3, A).dot(x + 1, y + 2, C).dot(x + 4, y + 2, C); } for (let x = 0; x < 20; x++) { const cut = [0, 1, 2, 1, 0][x % 5]! ? 0 : 3; p.clear(x, 16 - cut, 1, cut); } p.rect(0, 0, 20, 1, D); }),
  /** One long feather, root at the top. */
  feather: () => painted('feather', 9, 32, (p) => { for (let y = 0; y < 32; y++) { const w = y < 3 ? 0 : y < 8 ? 2 : y < 26 ? 4 : y < 29 ? 3 : y < 31 ? 2 : 1; p.rect(4 - w, y, w * 2 + 1, 1, B); if (w > 1) p.dot(4 - w, y, C).dot(4 + w, y, D); if (y % 3 === 0 && w > 1) p.rect(4 - w + 1, y, w - 1, 1, C); p.dot(4, y, y > 4 ? E : D); } p.clear(8, 13).clear(8, 14).clear(0, 20); }),
  /** Glazed or roof tiles in rows. */
  tiles: () => painted('tiles', 18, 14, (p) => { p.fill(B); for (let x = 0; x < 18; x += 6) p.rect(x, 0, 1, 14, E).rect(x + 1, 0, 1, 14, C).rect(x + 3, 0, 1, 13, A).rect(x + 5, 0, 1, 14, C); p.rect(0, 6, 18, 1, D).rect(0, 12, 18, 2, E); for (let x = 0; x < 18; x += 6) p.rect(x + 2, 11, 3, 3, A).dot(x + 3, 12, D); }),
  segment: () => painted('segment', 14, 10, (p) => p.fill(B).rect(0, 0, 14, 1, D).rect(2, 2, 10, 2, A).rect(0, 7, 14, 2, C).rect(0, 9, 14, 1, E).rect(6, 1, 2, 7, C)),
};

export interface Flare { /** From the top of the skirt to its bottom. */ y: readonly [number, number]; /** Half width, half depth. */ top: readonly [number, number]; bottom: readonly [number, number]; patch?: Patch; color?: string; glow?: number; /** f b l r */ sides?: string; x?: number; z?: number }
/** An open four-sided flare: capes, cuffs, collars. */
export function flare(b: Build, o: Flare): Build {
  const [y0, y1] = o.y, [tw, td] = o.top, [bw, bd] = o.bottom, x = o.x ?? 0, z = o.z ?? 0, s = o.sides ?? 'fblr';
  const quad = (points: V3[]) => b.poly({ points, patch: o.patch, color: o.color, glow: o.glow, at: [x, 0, z] });
  if (s.includes('f')) quad([[-bw, y1, bd], [bw, y1, bd], [tw, y0, td], [-tw, y0, td]]);
  if (s.includes('b')) quad([[bw, y1, -bd], [-bw, y1, -bd], [-tw, y0, -td], [tw, y0, -td]]);
  if (s.includes('l')) quad([[bw, y1, bd], [bw, y1, -bd], [tw, y0, -td], [tw, y0, td]]);
  if (s.includes('r')) quad([[-bw, y1, -bd], [-bw, y1, bd], [-tw, y0, td], [-tw, y0, -td]]);
  return b;
}
/**
 * A skirt shared between the thighs, so it strides with them instead of stretching or being kneed through.
 * Sizes are half width and half depth from the middle of the body. sides: f b o(uter)
 */
export function legSkirt(p: Piece, o: Omit<Flare, 'x' | 'z'>): void {
  const [y0, y1] = o.y, [tw, td] = o.top, [bw, bd] = o.bottom, sides = o.sides ?? 'fbo';
  p.both('leg', (b, s) => {
    const m = -0.16 * s, q = (points: V3[]) => b.poly({ points, patch: o.patch, color: o.color, glow: o.glow }), X = (v: number) => v * s + m, mid = -0.02;
    if (sides.includes('f')) q([[X(mid), y1, bd], [X(bw), y1, bd], [X(tw), y0, td], [X(mid), y0, td]]);
    if (sides.includes('b')) q([[X(bw), y1, -bd], [X(mid), y1, -bd], [X(mid), y0, -td], [X(tw), y0, -td]]);
    if (sides.includes('o')) q([[X(bw), y1, bd], [X(bw), y1, -bd], [X(tw), y0, -td], [X(tw), y0, td]]);
  });
}
export interface Dress { patch?: Patch; color: string; front?: Patch; back?: Patch }
/** The basic wrap round the torso, just outside the body. */
export function torso(p: Piece, o: Dress, grow = 0): Build {
  return p.on('chest').box({ at: [0, -0.03, 0], size: [0.64 + grow, 0.71, 0.46 + grow], taper: 1.07, from: 'base', color: o.color, patch: o.patch ?? tex.weave() });
}
export function hips(p: Piece, o: Dress, grow = 0): Build { return p.on('hips').box({ at: [0, -0.04, 0], size: [0.55 + grow, 0.26, 0.41 + grow], from: 'base', color: o.color, patch: o.patch ?? tex.weave() }); }
export function sleeves(p: Piece, o: Dress, length = 0.34, width = 0.25): void { p.both('arm', (b) => b.box({ at: [0, 0.06, 0], size: [width, length, width], from: 'top', taper: 1.08, color: o.color, patch: o.patch ?? tex.weave() })); }
export function thighs(p: Piece, o: Dress, width = 0.28, taper = 1.05): void { p.both('leg', (b) => b.box({ at: [0, 0.05, 0], size: [width, 0.43, width + 0.03], from: 'top', taper, color: o.color, patch: o.patch ?? tex.weave() })); }
export function shins(p: Piece, o: Dress, width = 0.24, taper = 1): void { p.both('shin', (b) => b.box({ at: [0, 0.03, 0], size: [width, 0.33, width + 0.03], from: 'top', taper, color: o.color, patch: o.patch ?? tex.weave() })); }
/** The bare foot is 0.26 × 0.12 × 0.42, reaching forward from the ankle; this covers it. */
export function shoes(p: Piece, o: Dress & { sole?: string; width?: number; length?: number; high?: number }): void {
  const w = o.width ?? 0.3, l = o.length ?? 0.48, h = o.high ?? 0.16;
  p.both('foot', (b) => { b.box({ at: [0, -0.07, 0.09], size: [w, h, l], from: 'base', taper: [0.92, 0.82], lean: [0, -0.03], color: o.color, patch: o.patch ?? tex.weave() }); b.box({ at: [0, -0.125, 0.095], size: [w + 0.03, 0.065, l + 0.03], from: 'base', color: o.sole ?? '#3a3038' }); });
}
/** A little cluster for fringes, curls and pom-poms. */
export function knob(b: Build, at: V3, r: number, color: string, glow = 0, patch?: Patch): Build { return b.box({ at, size: [r * 2, r * 2, r * 2], rot: [0.5, 0.6, 0.3], color, glow, patch }); }
/** Flat blade or tongue with thickness along x, drawn in the y-z plane: outline goes round from the root. */
export function blade(b: Build, x: number, thick: number, outline: readonly (readonly [number, number])[], color: string, edge = color, glow = 0): Build {
  const pts = outline.map(([z, y]) => [x + thick / 2, y, z] as V3), other = outline.map(([z, y]) => [x - thick / 2, y, z] as V3);
  b.poly({ points: pts, color, glow }).poly({ points: other, color, glow });
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; b.poly({ points: [pts[i]!, pts[j]!, other[j]!, other[i]!], color: edge, glow }); }
  return b;
}
