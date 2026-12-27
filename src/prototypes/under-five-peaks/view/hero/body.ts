/**
 * The bare hero: a small hunched monkey hatched from a stone. Hand-pixelled in one 256 atlas, about 500 triangles.
 * Also in two other stuffings: `hair` (a paler clone) and `straw` (the decoy).
 */
import * as THREE from 'three';
import { Atlas, Build, type Patch, type Pixels } from '../kit';
import { DIM, type ArmourModel, type Dangle, type JointName, type Skeleton } from '../rig';

export type Stuffing = 'fur' | 'hair' | 'straw';
export type Face = 'rest' | 'effort' | 'hurt' | 'blink' | 'dead';
export type Bit = ArmourModel['hides'][number] | 'cloth';
interface Dye { fur: string; dark: string; light: string; pale: string; blush: string; ink: string; cloth: string; clothDark: string; clothLight: string; scarf: string; scarfDark: string; rope: string; band: string }
const DYE: Record<Stuffing, Dye> = {
  fur: { fur: '#886c54', dark: '#57412f', light: '#a68a6c', pale: '#efd2ac', blush: '#cf9276', ink: '#1c1614', cloth: '#3b4a63', clothDark: '#29344a', clothLight: '#566a88', scarf: '#d8432f', scarfDark: '#96291f', rope: '#d8b474', band: '#ddd0b0' },
  hair: { fur: '#b3a48e', dark: '#8d7d68', light: '#cbbfa8', pale: '#ecdcc0', blush: '#d6b69c', ink: '#3a2f28', cloth: '#8791a0', clothDark: '#6b7484', clothLight: '#a3adba', scarf: '#cf8d7c', scarfDark: '#a96b5e', rope: '#dccba0', band: '#e4dcc6' },
  straw: { fur: '#c0a05a', dark: '#8f7238', light: '#dabf78', pale: '#d8cba6', blush: '#b8a67c', ink: '#2c2118', cloth: '#7d5a3a', clothDark: '#5c412a', clothLight: '#977150', scarf: '#b5382e', scarfDark: '#842722', rope: '#7a5c34', band: '#b89a5c' },
};

// 18 x 14, over the front of the head below the brow. F fur, D dark fur, p pale, b blush, K ink, w glint, m mouth
const FACES: Record<Face, string[]> = {
  rest: [
    'FFFFFFFFFFFFFFFFFF', 'FFFFpppFFFFpppFFFF', 'FFpppppppFpppppppF', 'FppppppppppppppppF', 'FpppDDDpppppDDpppF', 'FppppppppppppppppF', 'FpppKKKpppppKKpppF', 'FpppKKKpppppKKpppF', 'FpppKKKpppppKKpppF', 'FbbppppppppppppbbF', 'FFbbppppppppppbbFF', 'FFFppppppppppppFFF', 'FFFFppppppppppFFFF', 'FFFFFFppppppFFFFFF'],
  blink: [
    'FFFFFFFFFFFFFFFFFF', 'FFFFpppFFFFpppFFFF', 'FFpppppppFpppppppF', 'FppppppppppppppppF', 'FppppppppppppppppF', 'FpppDDDpppppDDpppF', 'FppppppppppppppppF', 'FppKKKKKpppKKKKppF', 'FppppppppppppppppF', 'FbbppppppppppppbbF', 'FFbbppppppppppbbFF', 'FFFppppppppppppFFF', 'FFFFppppppppppFFFF', 'FFFFFFppppppFFFFFF'],
  effort: [
    'FFFFFFFFFFFFFFFFFF', 'FFFFpppFFFFpppFFFF', 'FFpppppppFpppppppF', 'FppDDppppppppDDppF', 'FpppDDDppppDDDpppF', 'FpppppDDppDDpppppF', 'FppKKKKppppKKKKppF', 'FpppKKKppppKKKpppF', 'FppppppppppppppppF', 'FbbppppppppppppbbF', 'FbbbppppppppppbbbF', 'FFFppppppppppppFFF', 'FFFFppppppppppFFFF', 'FFFFFFppppppFFFFFF'],
  hurt: [
    'FFFFFFFFFFFFFFFFFF', 'FFFFpppFFFFpppFFFF', 'FFpppppppFpppppppF', 'FppppDDppppDDppppF', 'FppDDDppppppDDDppF', 'FppKpppppppppppKpF', 'FppKKKpppppppKKKpF', 'FppppKKppppKKppppF', 'FppKKKpppppppKKKpF', 'FbbKppppppppppKbbF', 'FbbbppppppppppbbbF', 'FFFppppppppppppFFF', 'FFFFppppppppppFFFF', 'FFFFFFppppppFFFFFF'],
  dead: [
    'FFFFFFFFFFFFFFFFFF', 'FFFFpppFFFFpppFFFF', 'FFpppppppFpppppppF', 'FppppppppppppppppF', 'FpppppDppppDpppppF', 'FpppDDppppppDDpppF', 'FppppppppppppppppF', 'FppKpppKppKpppKppF', 'FpppKKKppppKKKpppF', 'FppppppppppppppppF', 'FFppppppppppppppFF', 'FFFppppppppppppFFF', 'FFFFppppppppppFFFF', 'FFFFFFppppppFFFFFF'],
};
const STRAW_FACE = ['FFFFFFFFFFFFFFFFFF', 'FFppppppppppppppFF', 'FFpKppKppppppppppF', 'FppKKKKpppppKKpppF', 'FpppKKppppppKKpppF', 'FppKKKKppppppppppF', 'FppKppKppppppppppF', 'FppppppppppppppppF', 'FpKpKpKpKpKpKpKppF', 'FppKKKKKKKKKKKKppF', 'FpKpKpKpKpKpKpKppF', 'FFppppppppppppppFF', 'FFFppppppppppppFFF', 'FFFFFFFFFFFFFFFFFF'];

interface Skin { atlas: Atlas; faces: Record<Face, Patch>; furP: Patch; limb: Patch; paw: Patch; chestF: Patch; chestB: Patch; crown: Patch; muzzle: Patch; hip: Patch; flap: Patch; scarfP: Patch; scarfEnd: Patch; band: Patch; ear: Patch; toes: Patch; tail: Patch; tailTip: Patch; uses: number }
const skins = new Map<Stuffing, Skin>();
/** Fur drawn as short tufts in rows: flat colour with marks, not noise. */
function fur(p: Pixels, d: Dye, edge = true): Pixels { p.fill(d.fur); for (let y = 2; y < p.h; y += 4) for (let x = (y >> 2) % 2 ? 1 : 4; x < p.w; x += 6) { p.dot(x, y, d.dark).dot(x + 1, y + 1, d.dark).dot(x + 2, y, d.dark); } if (edge) p.rect(0, p.h - 1, p.w, 1, d.dark); return p; }
function paint(kind: Stuffing): Skin {
  const d = DYE[kind], atlas = new Atlas(256, 11), straw = kind === 'straw', key = { F: d.fur, D: d.dark, p: d.pale, b: d.blush, K: d.ink };
  const F = (w: number, h: number, more?: (p: Pixels) => void): Patch => atlas.patch(w, h, (p) => { if (straw) { p.fill(d.fur); for (let x = 0; x < w; x += 2) p.rect(x, (x * 5) % 4, 1, h - ((x * 3) % 5), x % 4 ? d.light : d.dark); } else fur(p, d); more?.(p); });
  const tie = (p: Pixels, y: number): void => { p.rect(0, y, p.w, 1, d.rope); if (straw) p.rect(0, y + 1, p.w, 1, d.ink); };
  const faces = {} as Record<Face, Patch>; for (const f of Object.keys(FACES) as Face[]) faces[f] = atlas.patch(18, 14, (p) => p.rows(0, 0, key, straw ? STRAW_FACE : FACES[f]));
  return { atlas, faces, uses: 0,
    furP: F(16, 14), crown: F(14, 8, (p) => p.rect(0, 0, 14, 2, d.dark)),
    limb: F(8, 10, (p) => straw && tie(p, 5)),
    paw: atlas.patch(8, 6, (p) => p.fill(d.pale).rect(0, 4, 8, 2, d.blush).dot(2, 3, d.blush).dot(5, 3, d.blush)),
    chestF: F(14, 15, (p) => { if (!straw) { p.rect(4, 3, 6, 11, d.pale).rect(3, 5, 8, 7, d.pale).rect(5, 11, 4, 2, d.blush).dot(6, 9, d.blush).dot(7, 9, d.blush); } else { p.rect(0, 7, 14, 1, d.rope); for (let i = 0; i < 7; i++) p.dot(i * 2, 6 + (i % 2) * 2, d.ink); } }),
    chestB: F(14, 15, (p) => p.rect(5, 0, 4, 15, d.dark)),
    muzzle: atlas.patch(10, 6, (p) => { p.fill(d.pale).dot(3, 1, d.ink).dot(6, 1, d.ink).rect(2, 4, 5, 1, d.blush).dot(7, 3, d.blush); if (straw) p.fill(d.pale).rect(1, 3, 8, 1, d.ink); }),
    hip: atlas.patch(16, 6, (p) => p.fill(d.cloth).rect(0, 0, 16, 2, d.rope).dot(3, 0, d.dark).dot(7, 1, d.dark).dot(11, 0, d.dark).dot(14, 1, d.dark).rect(0, 5, 16, 1, d.clothDark)),
    flap: atlas.patch(10, 12, (p) => { p.fill(d.cloth).rect(0, 9, 10, 1, d.clothLight).rect(0, 11, 10, 1, d.clothDark).rect(3, 0, 1, 8, d.clothDark).rect(6, 2, 1, 7, d.clothDark).rows(6, 4, { o: d.clothLight, r: d.rope }, ['ror', 'oor', 'rro']); p.clear(1, 11).clear(5, 11).clear(8, 11); }),
    scarfP: atlas.patch(16, 5, (p) => { p.fill(d.scarf).rect(0, 4, 16, 1, d.scarfDark); for (let i = 1; i < 16; i += 5) p.dot(i, 1, d.scarfDark).dot(i + 1, 2, d.scarfDark); }),
    scarfEnd: atlas.patch(5, 10, (p) => p.fill(d.scarf).rect(2, 0, 1, 7, d.scarfDark).rect(0, 7, 5, 1, d.band).rect(0, 9, 5, 1, d.scarfDark).clear(1, 9).clear(3, 9)),
    band: atlas.patch(16, 4, (p) => p.fill(d.cloth).rect(0, 0, 16, 1, d.clothLight).rect(0, 3, 16, 1, d.clothDark).dot(5, 2, d.clothDark).dot(11, 1, d.clothDark)),
    ear: atlas.patch(5, 6, (p) => p.fill(d.fur).rect(1, 1, 3, 4, d.blush).rect(2, 2, 1, 2, d.dark)),
    toes: atlas.patch(6, 4, (p) => p.fill(d.pale).rect(1, 1, 1, 3, d.blush).rect(4, 1, 1, 3, d.blush)),
    tail: F(6, 6), tailTip: atlas.patch(6, 6, (p) => p.fill(d.dark).dot(2, 2, d.ink).dot(4, 4, d.ink)) };
}

export interface MonkeyBody {
  atlas: Atlas; dangles: Dangle[];
  face(f: Face): void;
  /** Hide what armour covers. */ hide(bits: ReadonlySet<Bit>): void;
  dispose(): void;
}
/** Dress a skeleton in the monkey. */
export function buildMonkey(s: Skeleton, kind: Stuffing = 'fur'): MonkeyBody {
  let k = skins.get(kind); if (!k) skins.set(kind, (k = paint(kind))); k.uses++;
  const K = k, d = DYE[kind], { atlas } = K, bits: Partial<Record<Bit, THREE.Object3D[]>> = {}, dangles: Dangle[] = [], made: THREE.Object3D[] = [];
  const put = (joint: THREE.Object3D, draw: (b: Build) => void, bit?: Bit): THREE.Mesh => { const b = new Build(); draw(b); const mesh = b.mesh(atlas); joint.add(mesh); made.push(mesh); if (bit) (bits[bit] ??= []).push(mesh); return mesh; };
  const loose = (joint: THREE.Object3D, at: readonly [number, number, number], rest: readonly [number, number, number], loose: number, settle: number, bit: Bit, draw: (b: Build) => void, lift?: number): THREE.Group => {
    const node = new THREE.Group(); node.position.set(...at); node.rotation.set(...rest); joint.add(node); made.push(node); put(node, draw); (bits[bit] ??= []).push(node); dangles.push({ node, rest: node.rotation.clone(), loose, settle, ...(lift ? { lift } : {}) }); return node;
  };
  const J = s.joints, [hw, hh, hd] = DIM.head;

  // ---- head: jaw widening to the brow, a lower crown, the pale face laid on the front
  put(J.head, (b) => {
    b.box({ at: [0, 0, 0], size: [hw * 0.8, hh * 0.66, hd * 0.84], taper: [1.25, 1.17], from: 'base', patch: K.furP, faces: { bottom: d.dark } })
      .box({ at: [0, hh * 0.66, 0], size: [hw, hh * 0.31, hd * 0.98], taper: [0.72, 0.72], lean: [0, -0.04], from: 'base', patch: K.crown });
    // cheek ruffs: the wide monkey face from any side
    for (const x of [-1, 1]) b.box({ at: [x * hw * 0.45, hh * 0.3, -0.04], rot: [0, 0, x * -0.5], size: [0.13, 0.26, 0.3], taper: [0.35, 0.6], patch: K.tail, color: '#f2ece6' });
  });
  const faceMesh = put(J.head, () => undefined), at = (f: Face): THREE.BufferGeometry => { const y0 = 0.02, y1 = hh * 0.66, z0 = hd * 0.42 + 0.018, z1 = hd * 0.492 + 0.018; return new Build().poly({ points: [[-hw * 0.41, y0, z0], [hw * 0.41, y0, z0], [hw * 0.49, y1, z1], [-hw * 0.49, y1, z1]], patch: K.faces[f] }).geometry(); };
  const looks = Object.fromEntries((Object.keys(FACES) as Face[]).map((f) => [f, at(f)])) as Record<Face, THREE.BufferGeometry>; faceMesh.geometry.dispose(); faceMesh.geometry = looks.rest;
  put(J.head, (b) => b.box({ at: [0.01, 0.13, hd * 0.44 + 0.07], size: [0.36, 0.2, 0.16], taper: [0.72, 0.8], faces: { front: K.muzzle }, color: d.pale }));
  put(J.head, (b) => { for (const x of [-1, 1]) b.box({ at: [x * (hw / 2 + 0.07), hh * 0.5 + x * 0.015, -0.03], rot: [0, x * -0.35, x * -0.12], size: [0.2, 0.25, 0.09], taper: [0.8, 1], patch: K.ear }); }, 'ears');
  put(J.head, (b) => { // tufts, swept back and a bit to one side
    const tuft = (x: number, y: number, z: number, rx: number, rz: number, w: number, h: number, c = '#ffffff'): void => { b.box({ at: [x, y, z], rot: [rx, 0, rz], size: [w, h, w * 0.8], taper: 0.12, lean: [0.02, -0.05], from: 'base', patch: K.tail, color: c }); };
    tuft(0.03, hh * 0.9, 0.12, 0.1, -0.12, 0.2, 0.34); tuft(-0.13, hh * 0.86, 0.05, -0.3, 0.35, 0.19, 0.28, '#e2d6ca'); tuft(0.17, hh * 0.84, 0.02, -0.3, -0.5, 0.18, 0.27, '#e2d6ca'); tuft(0.0, hh * 0.86, -0.13, -0.75, 0.08, 0.24, 0.36, '#d6c8ba'); tuft(0.02, hh * 0.66, -0.28, -1.35, 0, 0.24, 0.28, '#d0c0b0');
  }, 'hair');
  put(J.head, (b) => { // headcloth and its knot
    b.box({ at: [0, hh * 0.7, 0], rot: [0.05, 0, 0.05], size: [hw * 1.05, 0.13, hd * 1.05], taper: 0.96, patch: K.band }).box({ at: [-0.1, hh * 0.72, -hd * 0.55], rot: [0.2, 0, 0.5], size: [0.17, 0.15, 0.13], color: d.clothLight });
  }, 'cloth');
  loose(J.head, [-0.12, hh * 0.7, -hd * 0.58], [0.5, 0, 0.45], 0.7, 0.4, 'cloth', (b) => b.box({ size: [0.13, 0.3, 0.05], taper: 0.7, from: 'top', color: d.cloth }), 0.5);
  loose(J.head, [-0.06, hh * 0.7, -hd * 0.58], [0.7, 0, -0.2], 0.8, 0.5, 'cloth', (b) => b.box({ size: [0.12, 0.24, 0.05], taper: 0.7, from: 'top', color: d.clothDark }), 0.5);

  // ---- trunk
  const [cw, ch, cd] = DIM.chest;
  put(J.chest, (b) => b.box({ size: [cw * 0.84, ch * 0.96, cd * 0.94], taper: [1.16, 1.0], from: 'base', patch: K.furP, faces: { front: K.chestF, back: K.chestB } }));
  put(J.hips, (b) => b.box({ size: [0.46, 0.2, 0.34], at: [0, -0.02, 0], taper: 0.98, from: 'base', patch: K.furP }));
  put(J.chest, (b) => b.lathe({ at: [0, DIM.headY - 0.13, 0.03], rot: [0.12, 0.4, -0.06], profile: [[0.3, 0], [0.37, 0.09], [0.28, 0.21]], sides: 8, squash: 0.86, patch: K.scarfP }).box({ at: [-0.18, DIM.headY - 0.06, -0.24], rot: [0, 0, 0.3], size: [0.17, 0.16, 0.14], color: d.scarfDark }), 'scarf');
  for (const [x, len, z, w] of [[-0.2, 0.4, 0.22, 0.2], [-0.1, 0.32, -0.16, 0.17]] as const) { // two ends, each of two lengths
    const upper = loose(J.chest, [x, DIM.headY - 0.08, -0.28], [0.55, 0, z], 0.9, 0.55, 'scarf', (b) => b.box({ size: [w, len, 0.06], taper: 0.8, from: 'top', color: d.scarf }), 0.9);
    loose(upper, [0, -len + 0.02, 0], [-0.15, 0, -z * 0.5], 1, 0.7, 'scarf', (b) => b.box({ size: [w * 1.15, len * 1.05, 0.05], taper: 0.85, from: 'top', patch: K.scarfEnd }), 0.3);
  }
  // ---- loincloth: rope belt, side cloths, long front and back flaps
  put(J.hips, (b) => b.box({ at: [0, 0.03, 0], size: [0.52, 0.17, 0.4], taper: 0.94, from: 'base', patch: K.hip }), 'skirt');
  loose(J.hips, [0.02, 0.06, 0.19], [-0.1, 0, 0.04], 0.6, 0.35, 'skirt', (b) => b.box({ size: [0.36, 0.42, 0.05], taper: 0.92, from: 'top', patch: K.flap }), 0.2);
  loose(J.hips, [0, 0.06, -0.18], [0.16, 0, -0.03], 0.7, 0.4, 'skirt', (b) => b.box({ size: [0.42, 0.38, 0.05], taper: 0.85, from: 'top', patch: K.flap }), 0.7);
  loose(J.hips, [-0.25, 0.06, 0], [0, 0, -0.14], 0.4, 0.3, 'skirt', (b) => b.box({ size: [0.05, 0.3, 0.3], taper: [1, 0.85], from: 'top', color: d.clothDark }));
  loose(J.hips, [0.25, 0.06, 0], [0, 0, 0.14], 0.4, 0.3, 'skirt', (b) => b.box({ size: [0.05, 0.3, 0.3], taper: [1, 0.85], from: 'top', color: d.clothDark }));

  // ---- limbs: thin at the top, heavy at the end
  for (const S of ['L', 'R'] as const) {
    const x = S === 'L' ? 1 : -1, j = (n: string): THREE.Group => J[`${n}${S}` as JointName];
    put(j('arm'), (b) => b.box({ at: [0, 0.05, 0], size: [0.16, 0.48, 0.16], taper: 1.2, from: 'top', patch: K.limb }));
    put(j('fore'), (b) => b.box({ at: [0, 0.03, 0], size: [0.2, 0.42, 0.2], taper: 0.78, from: 'top', patch: K.limb }).box({ at: [0, -0.3, 0], size: [0.215, 0.13, 0.215], taper: 0.96, color: d.band }));
    put(j('hand'), (b) => b.box({ at: [0, 0.02, 0], size: [0.24, 0.24, 0.24], taper: 0.86, from: 'top', patch: K.paw, color: '#ffffff' }).box({ at: [x * -0.1, -0.07, 0.1], rot: [0.5, 0, x * 0.4], size: [0.08, 0.13, 0.09], color: d.pale }));
    put(j('leg'), (b) => b.box({ at: [0, 0.04, 0], size: [0.2, 0.43, 0.22], taper: 1.18, from: 'top', patch: K.limb }));
    put(j('shin'), (b) => b.box({ at: [0, 0.03, 0], size: [0.19, 0.34, 0.2], taper: 0.92, from: 'top', patch: K.limb }));
    put(j('foot'), (b) => b.box({ at: [0, 0.01, 0.08], size: [0.25, 0.13, 0.4], taper: [0.86, 0.82], from: 'top', color: d.pale, faces: { top: K.limb, front: K.toes, left: d.blush, right: d.blush } }));
  }
  // ---- tail: swells, then a dark tuft
  s.tail.forEach((n, i) => {
    const w0 = [0.1, 0.12, 0.13, 0.14, 0.17][i]!, w1 = [0.12, 0.13, 0.14, 0.17, 0.06][i]!, last = i === 4;
    put(n, (b) => b.tube({ points: last ? [[0, 0, 0.03], [0, 0.02, -0.16], [0, 0.05, -0.36]] : [[0, 0, 0.02], [0, 0, -0.28]], radii: last ? [w0 * 0.72, 0.15, 0.03] : [w0 * 0.72, w1 * 0.72], sides: 5, patch: last ? K.tailTip : K.tail }), 'tail');
    dangles.push({ node: n, rest: n.rotation.clone(), loose: 0.3 + i * 0.1, settle: 0.35 });
  });
  let now: Face = 'rest';
  return { atlas, dangles,
    face(f) { if (f !== now) { now = f; faceMesh.geometry = looks[f]; } },
    hide(set) { for (const [bit, list] of Object.entries(bits) as [Bit, THREE.Object3D[]][]) for (const o of list) o.visible = !set.has(bit); },
    dispose() { for (const g of Object.values(looks)) g.dispose(); for (const o of made) { if (o instanceof THREE.Mesh) o.geometry.dispose(); o.removeFromParent(); } if (--K.uses === 0) { K.atlas.dispose(); skins.delete(kind); } } };
}

/** The boulder power: a river stone with a monkey's face carved on it. Radius 1, rolls about Z. */
export function buildBoulder(): { mesh: THREE.Mesh; dispose(): void } {
  const atlas = new Atlas(128, 5), stone = atlas.patch(40, 24, (p) => p.bands('#8a8578', '#7d786c', '#6a655c').rect(6, 9, 5, 1, '#565149').rect(20, 14, 7, 1, '#565149').rect(30, 5, 1, 6, '#565149').rect(2, 18, 4, 2, '#5d6b46').rect(15, 3, 4, 2, '#5d6b46'));
  const face = atlas.patch(20, 20, (p) => p.fill('#8a8578').rows(0, 0, { D: '#565149', L: '#a39d8e', K: '#2f2c28', m: '#5d6b46' }, [
    '....DDDDDDDDDDDD....', '..DDLLLLLLLLLLLLDD..', '.DLLLLLLDDDDLLLLLLD.', '.DLLLLLLLDDLLLLLLLD.', 'DLLDDDDDLLLLDDDDDLLD', 'DLDKKKKKDLLDKKKKKDLD', 'DLDKKLKKDLLDKKLKKDLD', 'DLDKKKKKDLLDKKKKKDLD', 'DLLDDDDDLLLLDDDDDLLD', 'DLLLLLLLLLLLLLLLLLLD', 'DmLLLLLDKLLKDLLLLLLD', '.DmLLLLLLLLLLLLLLLD.', '.DmmLLKLLLLLLKLLLLD.', '.DDLLLLKKKKKKLLLLDD.', '..DLLLLLLLLLLLLLLD..', '..DDLLLLLLLLLLLLDD..', '...DDDLLLLLLLLDDD...', '....DDDDDDDDDDDD....', '....................', '....................']));
  const b = new Build(); b.lathe({ rot: [Math.PI / 2, 0, 0.2], profile: [[0, -0.86], [0.55, -0.8], [0.93, -0.4], [1, 0.1], [0.86, 0.52], [0.62, 0.72]], sides: 9, patch: stone }).poly({ points: [[-0.66, -0.66, 0.73], [0.66, -0.66, 0.73], [0.66, 0.66, 0.73], [-0.66, 0.66, 0.73]], patch: face });
  for (const x of [-1, 1]) b.box({ at: [x * 1.0, 0.12, 0.2], rot: [0, 0, x * -0.2], size: [0.28, 0.36, 0.2], color: '#7d786c' });
  const mesh = b.mesh(atlas); return { mesh, dispose() { mesh.geometry.dispose(); mesh.removeFromParent(); atlas.dispose(); } };
}
