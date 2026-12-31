/** Gloves (one per hand, origin at the hand), boots (one per foot, origin on the floor) and shields
 * (origin at the middle, face toward +x). */
import type * as THREE from 'three';
import type { BootForm, GloveForm, ShieldForm } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, box, cone, cyl, group, lathe, shade, slab, torus, tube, type V3 } from '../kit';
import { brass, dark, flat, lit, main, motes, trim, wood, type Builder, type Spec } from './common';

const RING: V3 = [Math.PI / 2, 0, 0], FACE: V3 = [0, Math.PI / 2, 0], AXIS: V3 = [0, 0, Math.PI / 2];
/** Gloves and boots come in pairs; `side` is +1 for Blot's right. */
export type PairBuilder = (s: Spec, side: 1 | -1) => THREE.Group;

const mitts: PairBuilder = (s, side) => {
  const g = group();
  add(g, ball(0.11, 1), main(s, 'weave'), [0.015, 0.005, 0], [0, 0, 0], [1.15, 1, 0.95]);
  add(g, ball(0.055, 0), main(s, 'weave'), [0.04, 0.085, -side * 0.055], [0, 0, 0], [0.85, 1.3, 0.85]);
  add(g, cyl(0.082, 0.095, 0.085, 8), trim(s, 'weave'), [-0.1, 0, 0], AXIS);
  if (s.tier >= 2) {
    add(g, torus(0.09, 0.02, 9, 4), flat(brass), [-0.06, 0, 0], FACE);
    add(g, box(0.07, 0.03, 0.07), trim(s), [0.03, 0.105, 0.01]);
  } else add(g, tube([[-0.12, 0.05, 0], [-0.17, -0.04, -side * 0.02], [-0.19, -0.13, -side * 0.04]], 0.01, 5, 3), trim(s));
  return g;
};
const pincers: PairBuilder = (s) => {
  const g = group();
  add(g, ball(0.095, 0), main(s, 'chitin'), [0, 0, 0], [0.4, 0, 0]);
  add(g, cyl(0.07, 0.085, 0.09, 7), trim(s), [-0.09, 0, 0], AXIS);
  add(g, slab([[0, 0.02], [0.1, 0.13], [0.22, 0.11], [0.27, 0.03], [0.17, 0.065], [0.08, 0.02]], 0.075), main(s, 'chitin'));
  add(g, slab([[0, -0.02], [0.09, -0.11], [0.2, -0.09], [0.23, -0.02], [0.15, -0.045], [0.07, -0.015]], 0.065), main(s, 'chitin'));
  for (const x of [0.13, 0.18]) add(g, cone(0.018, 0.035, 3), trim(s), [x, 0.045, 0], [0, 0, Math.PI]);
  return g;
};
const tin: PairBuilder = (s, side) => {
  const g = group();
  add(g, box(0.17, 0.15, 0.16), main(s), [0.01, 0, 0]);
  add(g, box(0.19, 0.03, 0.18), flat(shade(s.main, 0.75)), [0.01, 0.075, 0]);
  add(g, box(0.19, 0.03, 0.18), flat(shade(s.main, 0.75)), [0.01, -0.075, 0]);
  add(g, box(0.1, 0.09, 0.175), trim(s), [0.01, 0, 0]);
  add(g, cyl(0.075, 0.09, 0.11, 6), main(s, 'rust'), [-0.12, 0, 0], AXIS);
  // The sardine tin's key, curled on top.
  add(g, torus(0.035, 0.012, 8, 3), flat(brass), [0.02, 0.12, side * 0.03]);
  add(g, box(0.02, 0.05, 0.02), flat(brass), [0.02, 0.08, side * 0.03]);
  return g;
};
export const GLOVE_BUILDERS: Record<GloveForm, PairBuilder> = { mitts, pincers, tin };

const clogs: PairBuilder = (s) => {
  const g = group();
  add(g, ball(0.13, 1), main(s, 'plank'), [0.01, 0.08, 0], [0, 0, 0], [1.3, 0.72, 0.95]);
  add(g, cone(0.065, 0.14, 6), main(s, 'plank'), [0.18, 0.105, 0], [0, 0, -0.9]);
  add(g, box(0.28, 0.035, 0.2), flat(shade(s.main, 0.65)), [0.01, 0.018, 0]);
  add(g, torus(0.085, 0.025, 10, 4), trim(s), [-0.02, 0.165, 0], RING);
  add(g, box(0.035, 0.04, 0.2), trim(s), [0.07, 0.15, 0]);
  return g;
};
const skates: PairBuilder = (s) => {
  const g = group();
  add(g, ball(0.12, 1), flat(s.accent, 'weave'), [0, 0.14, 0], [0, 0, 0], [1.3, 0.75, 0.9]);
  add(g, cyl(0.085, 0.095, 0.09, 8), flat(s.accent), [-0.04, 0.2, 0]);
  add(g, torus(0.09, 0.018, 9, 4), main(s), [-0.04, 0.245, 0], RING);
  for (const x of [-0.08, 0.08]) add(g, box(0.035, 0.06, 0.06), main(s), [x, 0.065, 0]);
  // A long bone for a runner, curled at the toe.
  add(g, tube([[-0.19, 0.025, 0], [0, 0.022, 0], [0.16, 0.025, 0], [0.23, 0.08, 0]], 0.024, 10, 4), main(s));
  add(g, ball(0.038, 0), main(s), [-0.2, 0.03, 0]);
  add(g, ball(0.038, 0), main(s), [0.235, 0.09, 0]);
  return g;
};
const springs: PairBuilder = (s) => {
  const g = group();
  add(g, cyl(0.095, 0.11, 0.025, 8), trim(s), [0, 0.013, 0]);
  for (let i = 0; i < 3; i++) add(g, torus(0.078, 0.018, 10, 4), main(s), [0, 0.045 + i * 0.038, 0], [Math.PI / 2 + (i % 2 ? 0.16 : -0.16), 0, 0]);
  add(g, box(0.25, 0.028, 0.17), trim(s), [0.02, 0.155, 0]);
  add(g, ball(0.11, 1), flat(0x6a5a50), [0.03, 0.19, 0], [0, 0, 0], [1.25, 0.65, 0.85]);
  add(g, box(0.02, 0.05, 0.175), main(s), [0.04, 0.215, 0], [0, 0, -0.2]);
  return g;
};
const waders: PairBuilder = (s) => {
  const g = group();
  add(g, ball(0.125, 1), main(s), [0.04, 0.08, 0], [0, 0, 0], [1.3, 0.7, 1]);
  add(g, box(0.31, 0.045, 0.21), flat(dark), [0.035, 0.022, 0]);
  add(g, cyl(0.115, 0.095, 0.19, 8), main(s), [-0.01, 0.17, 0]);
  add(g, cyl(0.135, 0.125, 0.065, 8), trim(s, 'weave'), [-0.01, 0.27, 0]);
  add(g, box(0.03, 0.04, 0.05), flat(brass), [0.1, 0.19, 0]);
  add(g, ball(0.035, 0), flat(0x6f8f46, 'moss'), [0.1, 0.1, 0.09]);
  return g;
};
export const BOOT_BUILDERS: Record<BootForm, PairBuilder> = { clogs, skates, springs, waders };

/** A disc in the y/z plane. */
const disc = (g: THREE.Object3D, r: number, t: number, m: THREE.Material, at: V3 = [0, 0, 0]) => add(g, cyl(r, r, t, 12), m, at, AXIS);

const button: Builder = (s) => {
  const g = group();
  disc(g, 0.2, 0.05, main(s));
  add(g, torus(0.19, 0.042, 14, 5), main(s), [0.025, 0, 0], FACE);
  for (const y of [-0.055, 0.055]) for (const z of [-0.055, 0.055]) disc(g, 0.032, 0.02, flat(dark), [0.026, y, z]);
  for (const a of [0.78, -0.78]) add(g, box(0.022, 0.035, 0.19), trim(s, 'weave'), [0.042, 0, 0], [a, 0, 0]);
  return g;
};
const potLid: Builder = (s) => {
  const g = group();
  add(g, lathe([[0.001, 0.09], [0.11, 0.08], [0.21, 0.045], [0.24, 0.005], [0.27, 0]], 12), mat(s.main, 'speckle', { double: true }), [0, 0, 0], [0, 0, -Math.PI / 2]);
  add(g, torus(0.255, 0.022, 16, 4), trim(s), [0.005, 0, 0], FACE);
  add(g, torus(0.13, 0.012, 14, 3), flat(shade(s.main, 1.25)), [0.082, 0, 0], FACE);
  add(g, cyl(0.022, 0.035, 0.06, 7), flat(brass), [0.115, 0, 0], AXIS);
  add(g, ball(0.055, 0), trim(s), [0.16, 0, 0]);
  return g;
};
const door: Builder = (s) => {
  const g = group();
  if (s.w > s.h) {
    // The counter hatch: a wide shuttered window with a sill and a sign.
    add(g, box(0.05, 0.4, 0.5), main(s, 'plank'));
    for (let i = 0; i < 4; i++) add(g, box(0.03, 0.05, 0.42), flat(shade(s.main, 1.45), 'plank'), [0.035, -0.11 + i * 0.075, 0], [0, 0, 0.25]);
    for (const z of [-0.25, 0.25]) add(g, box(0.085, 0.46, 0.05), trim(s), [0.01, 0.01, z]);
    add(g, box(0.085, 0.05, 0.55), trim(s), [0.01, 0.235, 0]);
    add(g, box(0.13, 0.055, 0.58), trim(s), [0.03, -0.215, 0]);
    add(g, box(0.02, 0.085, 0.24), flat(0xe8e0c8, 'paper'), [0.06, 0.16, 0]);
    add(g, box(0.022, 0.028, 0.17), flat(0xa5312b), [0.063, 0.16, 0]);
    add(g, ball(0.035, 0), lit(0xffc860), [0.075, -0.17, 0.17]);
    motes(g, s, [[0.1, 0.33, 0.28], [0.1, -0.3, -0.3]]);
  } else {
    add(g, box(0.055, 0.56, 0.35), main(s, 'plank'));
    for (const y of [-0.13, 0.13]) {
      add(g, box(0.02, 0.2, 0.25), flat(shade(s.main, 0.7), 'plank'), [0.03, y, 0]);
      add(g, box(0.02, 0.15, 0.19), main(s, 'plank'), [0.042, y, 0]);
    }
    for (const y of [-0.19, 0.19]) add(g, box(0.02, 0.045, 0.12), flat(dark), [0.04, y, -0.13]);
    add(g, ball(0.045, 0), trim(s), [0.08, 0, 0.11]);
    add(g, box(0.07, 0.03, 0.37), trim(s), [0, 0.29, 0]);
  }
  return g;
};
const lilypad: Builder = (s) => {
  const g = group(), pts: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 12; i++) { const a = 1.85 + (i / 12) * (Math.PI * 2 - 0.55), r = 0.26 + (i % 2) * 0.012; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  add(g, slab(pts, 0.035), main(s, 'moss'), [0, 0, 0], FACE);
  for (const a of [0.2, 1.4, 2.9, 3.9, 4.9]) add(g, box(0.012, 0.016, 0.2), flat(shade(s.main, 1.35)), [0.02, Math.sin(a) * 0.11, Math.cos(a) * 0.11], [-a, 0, 0]);
  const f = group(g, [0.05, -0.09, -0.08]);
  for (let i = 0; i < 6; i++) add(f, cone(0.034, 0.11, 4), trim(s), [0, Math.sin(i) * 0.045, Math.cos(i) * 0.045], [Math.PI / 2 - i, 0, -0.5]);
  add(f, ball(0.033, 0), flat(0xe8c04a), [0.045, 0, 0]);
  return g;
};
const mirror: Builder = (s) => {
  const g = group();
  const oval = group(g, [0, 0.07, 0]);
  oval.scale.set(1, 1.2, 0.95);
  disc(oval, 0.17, 0.04, trim(s));
  disc(oval, 0.138, 0.02, mat(s.main, 'plain', { glow: 0.35 }), [0.022, 0, 0]);
  add(oval, torus(0.162, 0.028, 14, 4), trim(s), [0.028, 0, 0], FACE);
  for (const [y, h] of [[0.04, 0.13], [-0.02, 0.06]] as const) add(g, box(0.008, h, 0.018), lit(0xf4ffff, 0.8), [0.04, 0.08 + y, 0.03 - y], [0.75, 0, 0]);
  add(g, cyl(0.035, 0.028, 0.2, 7), flat(wood), [0, -0.22, 0]);
  add(g, ball(0.045, 0), trim(s), [0, -0.33, 0]);
  add(g, ball(0.04, 0), trim(s), [0, 0.3, 0]);
  return g;
};
export const SHIELD_BUILDERS: Record<ShieldForm, Builder> = { button, 'pot-lid': potLid, door, lilypad, mirror };
