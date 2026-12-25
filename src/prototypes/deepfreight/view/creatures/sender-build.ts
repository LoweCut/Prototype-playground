/**
 * The Sender's body: brown parcel paper and string, a postage stamp for a face, two hands that aren't attached.
 * Model space: it faces +Z, its right (the rubber stamp) is -X, the water is at y 0.
 * The torso is split so it can breathe, tear open and, at the end, come apart.
 */
import * as THREE from 'three';
import { CREAM, INK, NAVY, hash } from '../kit';
import { blob, box, frill, lathe, limb, place, rough, sheet, type Builder, type V3 } from './build';

const TAU = Math.PI * 2;
const WAX = '#ac0029', WAX_DARK = '#76001c', STRING = '#f0dcae', GLOVE = '#f0e2c8', SEAM = '#8a6a58', WOOD = '#6a4420', BRASS = '#e69d00';
const STAMP = '#dcc7a2', ENVELOPE = '#e8d6b6', LAMP = '#ffb445', HOT = '#fff0b8';
const KRAFT = ['#b98556', '#ad7a4d', '#c4925f'], WET = ['#6f4a36', '#5e3d2e'];
/** Where the stamp hand's contact face and the letter hand's palm rest, in model space. */
export const REST_R: V3 = [-9.7, 1.4, 6.2], REST_L: V3 = [9.7, 6.2, 6];
export const ENVELOPES = 7, STRIPS = 9, DRIPS = 14;
/** Where its eyes and face are: sunk between the shoulders, and low enough to see under the boss bar. */
export const EYE_Y = 9.6, FACE_Z = 4.9;
const REAR = -5.2;

/** Height, half width, half depth, how far forward. */
const PROFILE = [[-1.5, 4.9, 3.5, 0], [1.5, 4.9, 3.6, 0], [3.8, 4.6, 3.4, 0.1], [6.4, 5.8, 3.7, -0.1], [8.7, 7.4, 4, -0.5], [10.4, 6.9, 3.7, -0.9], [11.7, 4.7, 2.9, -1.2], [12.4, 0.2, 0.2, -1.2]] as const;
/** A point on the parcel paper: `a` round from the front, `y` up, `out` metres proud of it. */
function skin(a: number, y: number, out = 0): [number, number, number] {
  let i = 0;
  while (i < PROFILE.length - 2 && y > PROFILE[i + 1]![0]) i++;
  const [y0, rx0, rz0, z0] = PROFILE[i]!, [y1, rx1, rz1, z1] = PROFILE[i + 1]!, k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
  const s = Math.sin(a), c = Math.cos(a), square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.75;
  return [square(s) * (rx0 + (rx1 - rx0) * k + out), y, z0 + (z1 - z0) * k + square(c) * (rz0 + (rz1 - rz0) * k + out)];
}
const tris = (v: number[]): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
/** A jagged ribbon across the skin through [a, y] corners, widest in the middle. */
function crack(path: readonly (readonly [number, number])[], width: number, out: number): THREE.BufferGeometry {
  const v: number[] = [], edge: number[][][] = path.map(([a, y], i) => {
    const w = width * (0.15 + Math.sin((i / (path.length - 1)) * Math.PI)) / 2;
    return [skin(a - w / 5, y, out), skin(a + w / 5, y, out)];
  });
  for (let i = 1; i < edge.length; i++) {
    const [a, b] = edge[i - 1]!, [c, d] = edge[i]!;
    v.push(...a!, ...b!, ...c!, ...c!, ...b!, ...d!);
  }
  return tris(v);
}
/** A postage stamp's outline: a rectangle bitten all round. */
function perforated(w: number, h: number, nx: number, ny: number, cut = 0): [number, number][] {
  const out: [number, number][] = [];
  const side = (x0: number, y0: number, x1: number, y1: number, n: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, step = len / n, r = step * 0.28;
    out.push([x0, y0]);
    for (let i = 0; i < n; i++) for (let j = 0; j <= 4; j++) {
      const a = Math.PI - (j / 4) * Math.PI, along = step * (i + 0.5) + Math.cos(a) * r, deep = Math.sin(a) * r;
      out.push([x0 + ux * along - uy * deep, y0 + uy * along + ux * deep]);
    }
  };
  // Anticlockwise, so "deep" is inward. `cut` takes the bottom-left corner off.
  side(-w / 2 + cut, -h / 2, w / 2, -h / 2, nx - (cut ? 2 : 0));
  side(w / 2, -h / 2, w / 2, h / 2, ny);
  side(w / 2, h / 2, -w / 2, h / 2, nx);
  side(-w / 2, h / 2, -w / 2, -h / 2 + cut, ny - (cut ? 2 : 0));
  if (cut) out.push([-w / 2, -h / 2 + cut], [-w / 2 + cut * 0.62, -h / 2 + cut * 0.66], [-w / 2 + cut * 0.5, -h / 2 + cut * 0.4]);
  return out;
}
const paint = (p: THREE.Vector3) => {
  const n = Math.floor(hash(Math.round(p.x * 3) + Math.round(p.z * 3) * 31, Math.round(p.y * 2)) * 3);
  return p.y < 2.2 ? WET[n % 2]! : KRAFT[n]!;
};

function torso(b: Builder): void {
  for (const [name, x] of [['lower', 0], ['shL', 0.3], ['shR', -0.3]] as const) b.bone(name, 'root', x, name === 'lower' ? 0 : 4.6, 0);
  const ys = [-1.5, 0.3, 2, 3.4, 4.6, 6, 7.4, 8.7, 9.7, 10.5, 11.7, 12.4], N = 18;
  const parts: Record<string, number[]> = { lower: [], shL: [], shR: [] };
  const corner = (i: number, j: number) => skin((i / N) * TAU, ys[j]!);
  for (let i = 0; i < N; i++) for (let j = 0; j < ys.length - 1; j++) {
    // The band at the waist is in both, so hunching never opens a level slot.
    const quad = [...corner(i, j), ...corner(i + 1, j), ...corner(i, j + 1), ...corner(i, j + 1), ...corner(i + 1, j), ...corner(i + 1, j + 1)];
    if (ys[j]! < 4.5) parts.lower!.push(...quad);
    if (ys[j]! > 3) parts[i < N / 2 ? 'shL' : 'shR']!.push(...quad);
  }
  // The same jitter wherever a corner is shared, so it stays shut until it tears.
  for (const [name, v] of Object.entries(parts)) b.body(name, rough(tris(v), 0.45, 5), paint);
  const side = (x: number, y: number) => (y < 4.5 ? 'lower' : x > 0 ? 'shL' : 'shR');
  const cord = (a0: number, y0: number, a1: number, y1: number, steps: number, r = 0.17) => {
    for (let i = 0; i < steps; i++) {
      const at = (k: number) => skin(a0 + (a1 - a0) * k, y0 + (y1 - y0) * k, 0.3), p = at(i / steps), q = at((i + 1) / steps);
      b.body(side((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), limb(p, q, r, r, 4), STRING);
    }
  };
  for (const y of [2.9, 8.5]) cord(0, y, TAU, y + 0.25, 20);
  for (const s of [-1, 1]) {
    cord(s * 0.82, -0.5, s * 0.95, 11.3, 10);
    cord(s * 0.95, 11.3, s * 2.3, 9, 6);
    cord(s * 2.3, 9, s * 2.45, 0, 7);
    // Creases, where it was folded round something that isn't that shape.
    b.body(s > 0 ? 'shL' : 'shR', crack([[s * 1.1, 10.2], [s * 1.35, 9.2], [s * 1.25, 7.8], [s * 1.5, 6.4]], 0.09, 0.28), '#7c5133');
    b.body('lower', crack([[s * 0.4, 4.3], [s * 0.6, 3.1], [s * 0.5, 1.2]], 0.1, 0.3), '#6b442e');
  }
  // The knot, on the shoulder, tied with care.
  const knot = skin(-1.05, 10.3, 0.5);
  b.body('shR', blob(knot, [0.55, 0.45, 0.55], 0), STRING);
  for (const s of [-1, 1]) {
    b.body('shR', place(new THREE.TorusGeometry(0.85, 0.17, 4, 8), [knot[0] + s * 0.85, knot[1] + 0.35, knot[2]], [0.4, 0.3, s * 0.5], [1, 0.62, 1]), STRING);
    b.body('shR', limb(knot, [knot[0] + s * 0.9, knot[1] - 1.7, knot[2] + 0.9], 0.17, 0.12, 4), STRING);
  }
  // Labels and old postage, stuck on crooked.
  const sticker = (bone: string, a: number, y: number, w: number, h: number, colour: string, roll: number) => {
    const at = skin(a, y, 0.45);
    b.body(bone, box(at, [w, h, 0.12], [0, a, roll]), colour);
    return { at: skin(a, y, 0.54), roll };
  };
  const one = sticker('shL', 0.8, 7.1, 3, 1.55, WAX_DARK, -0.12);
  b.decal('body', 'shL', 'sender', one.at, 2.8, 1.45, 0.8, 0, one.roll);
  const two = sticker('shR', -0.78, 6.4, 2.6, 1.35, '#2f6f7a', 0.16);
  b.decal('body', 'shR', 'fragile', two.at, 2.4, 1.25, -0.78, 0, two.roll);
  for (const [bone, a, y, c, roll] of [['shL', 0.62, 9.9, '#2f6f7a', 0.2], ['shR', -1.3, 8, WAX, -0.25], ['shL', 1.5, 8.2, '#d39a2a', 0.1]] as const) {
    sticker(bone, a, y, 1.5, 1.8, CREAM, roll);
    sticker(bone, a, y, 1.05, 1.3, c, roll);
    b.decal('body', bone, 'postmark', skin(a + 0.1, y - 0.5, 0.62), 1.4, 1.4, a, 0, 0, false, INK);
  }
  // Shoulders hunched up past its ears.
  for (const [s, bone] of [[1, 'shL'], [-1, 'shR']] as const) {
    b.body(bone, rough(blob([s * 5, 10.6, -1], [2.9, 2.5, 2.6], 1, [0, 0, -s * 0.35]), 0.45, 20 + s), paint);
    b.body(bone, limb([s * 2.8, 11.6, 0.9], [s * 5.4, 13.1, -0.6], 0.17, 0.17, 4), STRING);
    b.body(bone, limb([s * 5.4, 13.1, -0.6], [s * 7.4, 10.8, -0.4], 0.17, 0.17, 4), STRING);
  }
  // Wet paper where it meets the sea, hanging in points.
  b.body('lower', place(frill(4.9, 2.4, 6, 0.7, 13, 1.7), [0, 0, 0], [0, 0, 0], [1.08, 1, 0.8]), (p) => (p.y > 1.4 ? WET[0]! : WET[1]!));
  b.body('lower', place(frill(4.9, 1.2, 6.8, -0.1, 11, 1.4), [0, 0, 0], [0, 0.3, 0], [1.05, 1, 0.8]), '#4a3040');
}

/** The wax seal, in two halves so it can break. */
function seal(b: Builder): void {
  const at = skin(0, 3.1, 0.55);
  for (const s of [-1, 1]) {
    const bone = b.bone(`seal${s}`, 'lower', s * 0.2, at[1], at[2]);
    const half = (r: number, depth: number, z: number) => place(new THREE.CylinderGeometry(r, r * 1.08, depth, 9, 1, false, s > 0 ? 0 : Math.PI, Math.PI), [0, at[1], at[2] + z], [Math.PI / 2, 0, 0]);
    b.body(bone, rough(half(1.85, 0.5, 0), 0.3, 11), WAX);
    b.body(bone, half(1.25, 0.3, 0.32), WAX_DARK);
    b.body(bone, box([s * 0.42, at[1], at[2] + 0.52], [0.62, 0.22, 0.12], [0, 0, s * 0.5]), '#d65f5a');
    b.body(bone, box([s * 0.42, at[1] - 0.45, at[2] + 0.52], [0.62, 0.22, 0.12], [0, 0, s * 0.5]), '#d65f5a');
    for (const [x, y, len] of [[1.45, -1.1, 1.1], [0.6, -1.7, 0.6]] as const) b.body(bone, limb([s * x, at[1] + y + 0.4, at[2]], [s * x, at[1] + y - len * 0.5, at[2]], 0.3, 0.12, 5), WAX);
  }
}

/** What's inside: lamplight under the paper, and in the end something looking out. */
function inside(b: Builder): void {
  b.bone('core', 'root', 0, 7.2, -0.4);
  b.glow('core', blob([0, 7.2, -0.4], [4.6, 4.2, 2.7], 1), (p) => (p.y > 8 ? '#ff8a2a' : LAMP));
  // Splits, one set on each shoulder and the waist.
  b.bone('splitL', 'shL', 0.3, 4.6, 0); b.bone('splitR', 'shR', -0.3, 4.6, 0); b.bone('splitLow', 'lower', 0, 0, 0);
  const splits: [string, [number, number][], number][] = [
    ['splitL', [[0.06, 10.6], [0.36, 9.6], [0.3, 8.4], [0.62, 7.3], [0.56, 6.1], [0.74, 5]], 0.3],
    ['splitL', [[0.62, 7.3], [1.02, 7.9], [1.2, 9.2], [1.55, 9.8]], 0.2],
    ['splitR', [[-0.45, 9.4], [-0.52, 8], [-0.34, 6.8], [-0.6, 5.6], [-0.5, 4.7]], 0.26],
    ['splitR', [[-0.52, 8], [-1, 8.6], [-1.3, 7.4], [-1.72, 7.8]], 0.18],
    ['splitL', [[2.5, 10], [2.9, 8], [2.7, 6], [3.1, 4.8]], 0.25],
    ['splitR', [[-2.4, 9], [-2.9, 7.4], [-2.6, 5]], 0.22],
    ['splitLow', [[0.34, 4.3], [0.55, 3.3], [0.44, 2.2], [0.7, 1]], 0.2],
    ['splitLow', [[-0.5, 4.2], [-0.36, 2.6], [-0.66, 1.4]], 0.18],
  ];
  for (const [bone, path, w] of splits) {
    b.glow(bone, crack(path, w * 1.7, 0.36), '#ff7a1c');
    b.glow(bone, crack(path, w * 0.65, 0.42), HOT);
    // The paper curls back off the edge.
    for (let i = 1; i < path.length - 1; i += 2) {
      const [a, y] = path[i]!;
      b.body(bone, tris([...skin(a, y + 0.6, 0.4), ...skin(a + 0.14, y, 1.35), ...skin(a, y - 0.6, 0.4)]), '#e2bd8c');
    }
  }
  // Phase 2: the chest has come open under the face.
  const z = skin(0, 3, 0.62)[2] + 0.1;
  b.bone('hole', 'lower', 0, 3.1, z);
  const ragged = (rx: number, ry: number, seed: number): [number, number][] => Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * TAU, r = i % 2 ? 1 : 0.76 + hash(seed, i) * 0.12;
    return [Math.sin(a) * rx * r, Math.cos(a) * ry * r];
  });
  b.body('hole', place(sheet(ragged(4.4, 3, 2)), [0, 3.1, z]), '#e2bd8c');
  b.glow('hole', place(sheet(ragged(3.7, 2.5, 3)), [0, 3.1, z + 0.06]), LAMP);
  b.glow('hole', place(sheet(ragged(3.15, 2.1, 4)), [0, 3.1, z + 0.12]), '#2a0f22');
  b.face('inner', 'hole', [0, 3.6, z + 0.24], { size: 1.55, gap: 1, yaw: 0, back: 0, idle: 'pin', mouth: 'm-human', angry: 'm-jaws', mouthSize: 3.1, mouthY: 1.75 });
  // Strips of it hanging.
  const strips: [string, number, number, number, number][] = [
    ['shL', 0.85, 11.6, 6.4, 1.7], ['shL', 1.35, 11, 8, 2.1], ['shR', -0.85, 11.4, 5.6, 1.5], ['shR', -1.45, 10.8, 7.8, 2.2], ['shL', 2.1, 10, 6, 1.6],
    ['shR', -2.2, 10.4, 6.4, 1.6], ['lower', 0.85, 4.6, 4, 1.2], ['lower', -0.9, 4.4, 3.6, 1.3], ['lower', 1.5, 4.4, 3.6, 1.2],
  ];
  strips.forEach(([parent, a, y, len, w], i) => {
    const at = skin(a, y, 1.2), bone = b.bone(`strip${i}`, parent, ...at), c = Math.cos(a), s = Math.sin(a);
    const v: number[] = [], p = (k: number, side: number): V3 => {
      const hw = (w / 2) * (1 - k * 0.55) * side, out = Math.sin(k * Math.PI * 0.8) * 0.9;
      return [at[0] + c * hw + s * out + Math.sin(k * 5 + i) * 0.2, at[1] - len * k, at[2] - s * hw + c * out];
    };
    for (let j = 0; j < 4; j++) v.push(...p(j / 4, -1), ...p(j / 4, 1), ...p((j + 1) / 4, -1), ...p((j + 1) / 4, -1), ...p(j / 4, 1), ...p((j + 1) / 4, 1));
    b.body(bone, tris(v), (q) => (Math.floor(q.y * 0.8 + i) % 2 ? '#e8c795' : '#c99763'));
  });
}

function head(b: Builder): void {
  b.bone('neck', 'root', 0, 6.8, 1);
  b.bone('head', 'neck', 0, 7.6, 2.2);
  b.body('head', rough(blob([0, 8.9, 2.3], [3.3, 3.7, 2.1], 1), 0.35, 8), paint);
  const y = EYE_Y - 0.8, z = FACE_Z, w = 6.8, h = 7.4;
  // The stamp: card backing, bitten edge, a ruled frame. Its bottom-left corner is a piece of its own.
  b.glow('head', place(sheet(perforated(w, h, 8, 9, 2.4)), [0, y, z]), STAMP);
  b.body('head', place(sheet(perforated(w, h, 8, 9, 2.4)), [0.22, y - 0.22, z - 0.12]), '#6e4a3a');
  for (const [x, yy, ww, hh] of [[0, h / 2 - 0.5, w - 0.8, 0.14], [0.9, -h / 2 + 0.5, w - 2.6, 0.14], [-w / 2 + 0.5, 0.75, 0.14, h - 2.4], [w / 2 - 0.5, 0, 0.14, h - 0.9]] as const)
    b.glow('head', box([x, y + yy, z + 0.02], [ww, hh, 0.02]), WAX_DARK);
  const cx = -w / 2, cy = y - h / 2;
  b.bone('corner', 'head', cx, cy + 2.4, z);
  b.glow('corner', tris([cx, cy + 2.4, z, cx + 1.2, cy + 0.96, z, cx, cy, z, cx + 1.2, cy + 0.96, z, cx + 1.5, cy + 1.6, z, cx, cy + 2.4, z, cx, cy, z, cx + 1.2, cy + 0.96, z, cx + 2.4, cy, z]), '#cdb590');
  // Behind it, when it falls: one more eye.
  b.bone('peek', 'head', cx + 0.9, cy + 0.95, z);
  b.glow('peek', place(new THREE.CircleGeometry(1.2, 9), [cx + 1, cy + 1.05, z - 0.1]), '#2a0f22');
  b.glow('peek', place(new THREE.RingGeometry(1.2, 1.45, 9), [cx + 1, cy + 1.05, z - 0.09]), LAMP);
  b.decal('glow', 'peek', 'pin', [cx + 1, cy + 1.05, z + 0.04], 1.6, 1.6);
  // Cancelled.
  b.decal('glow', 'head', 'postmark', [2.75, y - 2.75, z + 0.3], 2.7, 2.7, 0, 0, -0.25, false, '#5a3468');
  b.face('face', 'head', [0, EYE_Y, z + 0.2], { size: 2.5, gap: 1.45, yaw: 0, back: 0, idle: 'sleepy', pin: 'pin', mouth: 'm-line', angry: 'm-open', mouthSize: 2.2, mouthY: 3.5 });
  // Sad eyes for the very end.
  b.bone('plead', 'head', 0, EYE_Y, z + 0.22);
  for (const s of [-1, 1]) b.decal('glow', 'plead', 'plead', [s * 1.45, EYE_Y, z + 0.24], 2.5, 2.5, 0, 0, 0, s < 0);
  for (const s of [-1, 1]) {
    const bone = b.bone(`brow${s}`, 'head', s * 1.45, EYE_Y + 1.45, z + 0.45);
    b.body(bone, rough(box([s * 1.45, EYE_Y + 1.45, z + 0.45], [2.2, 0.5, 0.45]), 0.12, 3), '#2a1c2c');
    // A moustache of tarred string.
    const m = b.bone(`tache${s}`, 'head', 0, EYE_Y - 1.7, z + 0.55);
    b.body(m, rough(blob([s * 0.95, EYE_Y - 1.9, z + 0.55], [1.2, 0.56, 0.5], 1, [0, 0, -s * 0.3]), 0.15, 4), '#2a1c2c');
    b.body(m, limb([s * 1.8, EYE_Y - 2.15, z + 0.55], [s * 2.55, EYE_Y - 3.3, z + 0.6], 0.42, 0.06, 5), '#2a1c2c');
    b.body('head', blob([s * 0.35, EYE_Y - 1.4, z + 0.5], [0.42, 0.34, 0.4], 0), WAX_DARK);
  }
  // The mouth that takes it all back.
  b.bone('maw', 'head', 0, EYE_Y - 3.2, z + 0.4);
  b.glow('maw', place(new THREE.CircleGeometry(1.5, 10), [0, EYE_Y - 3.2, z + 0.34]), '#2a0f22');
  b.glow('maw', place(new THREE.RingGeometry(1.5, 1.85, 10), [0, EYE_Y - 3.2, z + 0.35]), WAX);
  // Its cap: official, and a size too small.
  b.bone('cap', 'head', 0.5, y + h / 2 - 0.1, z - 1);
  const capAt = (g: THREE.BufferGeometry) => place(g, [0.5, y + h / 2 - 0.15, z - 1], [-0.06, 0, -0.17], [1.12, 1.12, 1.12]);
  b.body('cap', capAt(lathe([[0, 0], [1.45, 0], [1.5, 0.55]], 10)), WAX);
  b.body('cap', capAt(lathe([[1.5, 0.55], [1.55, 1.1], [2.2, 1.85], [1.8, 2.2], [0, 2.3]], 10)), '#2b3f6b');
  b.body('cap', capAt(place(new THREE.CylinderGeometry(1.95, 1.95, 0.18, 10, 1, false, -Math.PI / 2, Math.PI), [0, 0.12, 0.35], [0.18, 0, 0])), NAVY);
  b.glow('cap', capAt(place(new THREE.CircleGeometry(0.48, 6), [0, 0.72, 1.55])), BRASS);
  b.glow('cap', capAt(box([0, 0.72, 1.57], [0.5, 0.3, 0.02])), HOT);
  // A second face on the back of its head, for looking both ways. Shows once the paper splits.
  b.bone('rear', 'root', 0, EYE_Y, REAR);
  b.glow('rear', place(sheet(perforated(5.4, 4.2, 6, 5)), [0, EYE_Y - 0.3, REAR], [0, Math.PI, 0]), '#c9b08a');
  for (const s of [-1, 1]) b.decal('glow', 'rear', 'pin', [s * 1.15, EYE_Y, REAR - 0.07], 2, 2, Math.PI, 0, 0, s > 0);
  b.decal('glow', 'rear', 'm-squiggle', [0, EYE_Y - 1.6, REAR - 0.08], 2.6, 1.4, Math.PI);
  // Light from the eyes down to where the beam runs along the water, ahead and behind.
  for (const [bone, on, from, to] of [['gaze', 'head', z + 0.3, 10.5], ['gazeBack', 'rear', REAR - 0.1, -10.5]] as const) {
    b.bone(bone, on, 0, EYE_Y, from);
    for (const s of [-1, 1]) {
      const eye: V3 = [s * (bone === 'gaze' ? 1.45 : 1), EYE_Y - (bone === 'gaze' ? 0 : 0.1), from], end: V3 = [s * 0.25, 1.1, to];
      b.glow(bone, limb(eye, end, 0.14, 0.5, 5), '#ff617b');
      b.glow(bone, limb(eye, end, 0.3, 0.14, 5), HOT);
      b.glow(bone, blob(eye, [0.7, 0.7, 0.35], 0), HOT);
    }
  }
}

/** A ragged paper cuff and a turn of string, where a wrist ends in nothing. */
function cuff(b: Builder, bone: string, from: V3, to: V3): void {
  const d = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  const on = (g: THREE.BufferGeometry, k: number) => g.applyQuaternion(turn).translate(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k);
  b.body(bone, limb(from, to, 1.15, 1.35, 7), GLOVE);
  b.body(bone, on(frill(1.45, 0.4, 2, -1, 9, 1), 0.75), (p) => (hash(Math.round(p.x * 4), Math.round(p.y * 4)) > 0.5 ? '#b98556' : '#a06e45'));
  b.body(bone, on(new THREE.TorusGeometry(1.55, 0.2, 4, 10).rotateX(Math.PI / 2), 0.7), STRING);
}
/** Segmented fingers: fat joints, so they read as fingers from far off. */
function finger(b: Builder, bone: string, pts: V3[], r: number): void {
  for (let i = 1; i < pts.length; i++) {
    b.body(bone, limb(pts[i - 1]!, pts[i]!, r * (1 - (i - 1) * 0.08), r * (1 - i * 0.1), 6), GLOVE);
    b.body(bone, blob(pts[i]!, [r * (1.04 - i * 0.08), r * (1.04 - i * 0.08), r * (1.04 - i * 0.08)], 0), GLOVE);
  }
}

function hands(b: Builder): void {
  {
    // The right: a rubber stamp the size of your boat. The bone is at the middle of its inked face.
    const [x, y, z] = REST_R, h = b.bone('hr', 'root', x, y, z);
    const at = (px: number, py: number, pz: number): V3 => [x + px, y + py, z + pz];
    b.body(h, box(at(0, 0.3, 0), [4.9, 0.6, 3.8]), WAX);
    b.body(h, box(at(0, 0.02, 0), [4.5, 0.08, 3.4]), '#3a1028');
    b.body(h, box(at(0, 1.25, 0), [5.3, 1.3, 4.2]), WOOD);
    b.body(h, box(at(0, 1.95, 0), [4.7, 0.25, 3.6]), '#8a5a2c');
    b.decal('glow', h, 'sender', at(0, 1.25, 2.14), 2.6, 1.25);
    b.body(h, lathe([[1.5, 2], [1.55, 2.4], [0.8, 2.7], [0.65, 3.8], [0.95, 4.3]], 8).translate(x, y, z), WOOD);
    b.body(h, lathe([[1.55, 2.05], [1.75, 2.3], [1.3, 2.55]], 8).translate(x, y, z), BRASS);
    b.body(h, blob(at(0, 4.9, 0), [1.3, 1.1, 1.3], 1), WOOD);
    // A fist over the knob: four fat fingers down the front with shadow between them, thumb outside.
    b.body(h, rough(blob(at(-0.2, 5.9, -0.8), [2.4, 1.15, 1.7], 1), 0.2, 6), GLOVE);
    for (let i = 0; i < 4; i++) {
      const fx = -1.8 + i * 1.2;
      finger(b, h, [at(fx * 0.9, 6.3, -0.2), at(fx, 6.1, 1.5), at(fx * 1.02, 4.5, 1.95), at(fx * 0.96, 3.6, 1.3)], 0.5);
      if (i) b.body(h, limb(at(fx - 0.6, 6.45, 0), at(fx - 0.6, 5.1, 1.75), 0.11, 0.11, 4), SEAM);
    }
    finger(b, h, [at(-2.2, 5.7, -0.7), at(-2.9, 4.5, 0.3), at(-1.9, 3.5, 1.1)], 0.72);
    cuff(b, h, at(-1.6, 6, -1.4), at(-4, 7, -2.6));
  }
  {
    // The left: letters, fanned. The bone is at its palm.
    const [x, y, z] = REST_L, h = b.bone('hl', 'root', x, y, z);
    const at = (px: number, py: number, pz: number): V3 => [x + px, y + py, z + pz];
    b.body(h, rough(blob(at(0, -0.1, -0.35), [2.1, 1.9, 0.85], 1), 0.25, 9), GLOVE);
    for (let i = 0; i < 4; i++) {
      const fx = -1.35 + i * 0.95;
      finger(b, h, [at(fx, 1, -0.45), at(fx * 1.35, 2.7, -0.8), at(fx * 1.55, 4.1 - Math.abs(i - 1.3) * 0.4, -0.5)], 0.55);
    }
    finger(b, h, [at(-1.7, -0.5, -0.1), at(-1.75, 0.55, 1.15), at(-0.45, 1.15, 1.25)], 0.66);
    cuff(b, h, at(0.2, -1.4, -0.45), at(1.1, -4, -1));
    for (let i = 0; i < ENVELOPES; i++) {
      const e = b.bone(`env${i}`, h, x, y - 0.2, z + 0.25 + i * 0.09), ez = 0.25 + i * 0.09, ey = 3.1;
      b.glow(e, box(at(0, ey, ez), [2.5, 3.7, 0.05]), i % 2 ? ENVELOPE : '#d6bf9a');
      b.glow(e, box(at(0, ey, ez - 0.02), [2.74, 3.94, 0.03]), '#4a3048');
      const top = ey + 1.85;
      b.glow(e, tris([...at(-1.25, top, ez + 0.035), ...at(0, top - 1.45, ez + 0.035), ...at(1.25, top, ez + 0.035)]), '#bfa079');
      b.glow(e, place(new THREE.CircleGeometry(0.34, 7), at(0, top - 1.35, ez + 0.05)), WAX);
      b.glow(e, box(at(-0.25, ey - 0.6, ez + 0.035), [1.5, 0.14, 0.02]), '#4a3048');
      b.glow(e, box(at(-0.4, ey - 1.05, ez + 0.035), [1.2, 0.14, 0.02]), '#4a3048');
    }
  }
}

export function buildSender(b: Builder): void {
  torso(b);
  inside(b);
  seal(b);
  head(b);
  hands(b);
  // Water coming off it as it rises.
  for (let i = 0; i < DRIPS; i++) {
    const a = (i / DRIPS) * TAU + 0.2, at = i % 4 === 3 ? ([Math.sin(a) * 3, 13.5, 3 + Math.cos(a)] as [number, number, number]) : skin(a, 9 + (i % 3), 0.8), bone = b.bone(`drip${i}`, 'root', ...at);
    b.glow(bone, limb([at[0], at[1] - 0.5, at[2]], [at[0], at[1] + 1.3, at[2]], 0.28, 0.02, 5), '#9fd8cc');
    b.glow(bone, blob([at[0], at[1] - 0.5, at[2]], [0.3, 0.3, 0.3], 0), '#cfeee4');
  }
  b.hat = { bone: 'head', at: [0, 17, 4], size: 1 };
}
