/** Body wear, in Blot's own coordinates (feet at 0). It stops below the eyes at y ≈ 0.53. */
import type * as THREE from 'three';
import type { BodyForm } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, box, cone, cyl, group, lathe, onBody, shade, shell, slab, torus, tube, type Pat, type V3 } from '../kit';
import { brass, dark, flat, lit, main, motes, trim, type Builder, type Spec } from './common';

const TAU = Math.PI * 2;
const cloth = (p: Pat = 'weave') => mat(0xffffff, p, { vertexColors: true, double: true });
/** A ring following the body at height y. */
function hoop(g: THREE.Group, m: THREE.Material, y: number, pad: number, r = 0.022): void {
  const pts: V3[] = [];
  for (let i = 0; i <= 14; i++) pts.push(onBody((i / 14) * TAU, y, pad));
  add(g, tube(pts, r, 28, 4), m);
}
/** Places a child on the body facing outward: its local +x is the normal. */
function stick(g: THREE.Group, az: number, y: number, pad: number, tilt = 0): THREE.Group {
  return group(g, onBody(az, y, pad), [0, -az, tilt]);
}
function collar(g: THREE.Group, s: Spec, top: number, bottom: number): void {
  if (s.tier >= 1) hoop(g, trim(s), top, 0.022, 0.022);
  if (s.tier >= 2) hoop(g, trim(s), bottom, 0.028, 0.022);
}

const vest: Builder = (s) => {
  const g = group();
  hoop(g, trim(s), 0.515, 0.012, 0.024);
  hoop(g, main(s), 0.21, 0.015, 0.022);
  for (let i = 0; i < 12; i++) for (const dir of [1, -1]) {
    const a = (i / 12) * TAU, pts: V3[] = [];
    for (let k = 0; k <= 4; k++) pts.push(onBody(a + dir * k * 0.17, 0.51 - (k / 4) * 0.3, 0.012));
    add(g, tube(pts, 0.014, 4, 3), main(s));
  }
  for (const z of [0.5, 1.35]) add(g, ball(0.028, 0), trim(s), onBody(z, 0.51, 0.03));
  collar(g, s, 0.515, 0.21);
  return g;
};
const quilt: Builder = (s) => {
  const g = group(), colours = [s.main, s.accent, 0xc9b27a, shade(s.main, 0.65)];
  add(g, shell('quilt' + s.main, 0.18, 0.52, 0.02, (i, j) => colours[(i + j * 2 + (j % 2)) % 4]!, { rows: 3 }), cloth());
  for (let j = 0; j <= 3; j++) hoop(g, flat(0xe4d8b4), 0.18 + (j * 0.34) / 3, 0.022, 0.008);
  for (let i = 0; i < 14; i++) add(g, tube([0, 1, 2, 3].map((j) => onBody((i / 14) * TAU, 0.18 + (j * 0.34) / 3, 0.023)), 0.008, 6, 3), flat(0xe4d8b4));
  hoop(g, trim(s, 'weave'), 0.52, 0.018, 0.025);
  collar(g, s, 0.52, 0.19);
  return g;
};
const bark: Builder = (s) => {
  const g = group();
  add(g, shell('bark' + s.main, 0.17, 0.5, 0.012, (i) => (i % 2 ? s.main : shade(s.main, 0.75))), cloth('plank'));
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.1, h = 0.27 + (i % 3) * 0.04;
    const p = stick(g, a, 0.32 + (i % 2) * 0.025, 0.018, 0.12);
    add(p, box(0.045, h, 0.13), main(s, 'plank'));
    add(p, cone(0.035, 0.09, 4), main(s), [0.01, h / 2 + 0.02, 0.03], [0, 0, -0.2]);
  }
  for (const [a, y] of [[1.3, 0.46], [0.1, 0.24], [2.4, 0.36], [5.2, 0.47]] as const) add(g, ball(0.062, 0), trim(s, 'moss'), onBody(a, y, 0.028), [a, a, 0], [1, 0.7, 1]);
  collar(g, s, 0.49, 0.2);
  return g;
};
const scutes: Builder = (s) => {
  const g = group();
  add(g, shell('scutes' + s.main, 0.18, 0.5, 0.008, () => shade(s.main, 0.6)), cloth('chitin'));
  for (let row = 0; row < 3; row++) for (let i = 0; i < 11; i++) {
    const a = ((i + (row % 2) * 0.5) / 11) * TAU, y = 0.235 + row * 0.11;
    const p = stick(g, a, y, 0.018, 0.25 + row * 0.12);
    add(p, slab([[-0.075, 0.07], [0.075, 0.07], [0.07, -0.02], [0, -0.085], [-0.07, -0.02]], 0.028), main(s, 'chitin'), [0, 0, 0], [0, Math.PI / 2, 0]);
    add(p, box(0.018, 0.09, 0.02), trim(s), [0.018, -0.01, 0]);
  }
  hoop(g, trim(s), 0.52, 0.014, 0.026);
  collar(g, s, 0.52, 0.18);
  return g;
};
const bells: Builder = (s) => {
  const g = group();
  add(g, shell('bells' + s.main, 0.16, 0.52, 0.015, (i) => (i % 2 ? s.main : shade(s.main, 1.25)), { flare: 0.07 }), cloth());
  const bell = (a: number, y: number, pad: number) => {
    const b = group(g, onBody(a, y, pad));
    add(b, lathe([[0.001, 0.045], [0.028, 0.035], [0.034, -0.01], [0.052, -0.035]], 7), mat(s.accent, 'plain', { double: true, glow: 0.25 }));
    add(b, ball(0.017, 0), flat(dark), [0, -0.035, 0]);
  };
  for (let i = 0; i < 12; i++) bell((i / 12) * TAU, 0.19, 0.08);
  for (let i = 0; i < 9; i++) bell(((i + 0.5) / 9) * TAU, 0.38, 0.05);
  hoop(g, trim(s), 0.52, 0.018, 0.022);
  collar(g, s, 0.52, 0.29);
  return g;
};
const ledger: Builder = (s) => {
  const g = group();
  add(g, shell('ledger' + s.main, 0.18, 0.5, 0.008, () => shade(s.main, 0.55)), cloth('paper'));
  for (let row = 0; row < 3; row++) for (let i = 0; i < 12; i++) {
    const a = ((i + (row % 2) * 0.5) / 12) * TAU;
    const p = stick(g, a, 0.24 + row * 0.105, 0.018 + (i % 2) * 0.006, 0.22 + row * 0.1);
    add(p, box(0.022, 0.13, 0.15), flat((i + row) % 3 ? s.main : shade(s.main, 0.85), 'paper'), [0, 0, 0], [((i % 3) - 1) * 0.1, 0, 0]);
  }
  hoop(g, trim(s), 0.33, 0.052, 0.026);
  hoop(g, trim(s), 0.52, 0.016, 0.022);
  const clasp = stick(g, 0.45, 0.33, 0.085);
  add(clasp, box(0.04, 0.11, 0.11), flat(brass));
  add(clasp, box(0.02, 0.05, 0.05), flat(0xa5312b), [0.025, 0, 0]);
  collar(g, s, 0.52, 0.18);
  return g;
};
const stove: Builder = (s) => {
  const g = group();
  add(g, cyl(0.445, 0.445, 0.33, 12, true), main(s, 'rust'), [0, 0.345, 0]);
  for (const [y, r] of [[0.515, 0.445], [0.18, 0.445]] as const) add(g, torus(r, 0.028, 16, 4), flat(shade(s.main, 1.7)), [0, y, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; add(g, ball(0.022, 0), flat(brass), [Math.cos(a) * 0.448, 0.46, Math.sin(a) * 0.448]); }
  const door = group(g, [0, 0, 0], [0, -0.62, 0]);
  add(door, box(0.06, 0.23, 0.3), flat(dark, 'speckle'), [0.43, 0.33, 0]);
  add(door, box(0.02, 0.17, 0.23), lit(s.accent, 1), [0.458, 0.33, 0]);
  for (let i = -2; i <= 2; i++) add(door, box(0.025, 0.18, 0.018), flat(dark), [0.475, 0.33, i * 0.05]);
  add(door, box(0.04, 0.03, 0.1), flat(brass), [0.47, 0.465, 0]);
  const pipe = group(g, [-0.3, 0, -0.3]);
  add(pipe, cyl(0.07, 0.07, 0.5, 7), main(s, 'rust'), [0, 0.62, 0]);
  add(pipe, cyl(0.095, 0.095, 0.06, 7), flat(shade(s.main, 1.7)), [0, 0.89, 0]);
  add(pipe, ball(0.052, 0), lit(s.accent, 1), [0, 0.91, 0]);
  motes(g, s, [[-0.34, 1.0, -0.3], [-0.25, 1.1, -0.34], [0.5, 0.55, 0.15]]);
  return g;
};

export const ARMOUR_BUILDERS: Record<BodyForm, Builder> = {
  'string-vest': vest, quilt, bark, scutes, 'bell-coat': bells, 'ledger-mail': ledger, stove,
};
/** How far each armour stands off the body, so straps and satchel can sit outside it. */
export const ARMOUR_PAD: Record<BodyForm, number> = {
  'string-vest': 0.025, quilt: 0.035, bark: 0.05, scutes: 0.05, 'bell-coat': 0.07, 'ledger-mail': 0.065, stove: 0.07,
};
