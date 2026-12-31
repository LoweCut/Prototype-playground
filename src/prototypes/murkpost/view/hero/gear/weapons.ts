/** Held things. Grip at the origin, business end up +y, broad side facing +z. */
import * as THREE from 'three';
import type { WeaponForm } from '../../../types';
import { add, ball, box, cone, cyl, group, lathe, shade, slab, torus, tube, type V3 } from '../kit';
import { brass, dark, flat, leather, lit, main, motes, steel, trim, wood, type Builder, type Spec } from './common';

const len = (s: Spec) => [0.6, 0.6, 0.64, 0.8, 0.94][Math.max(s.w, s.h)] ?? 0.64;
/** A wrapped handle from -0.11 to +0.09, with rings for better items. */
function grip(g: THREE.Group, s: Spec, color = wood, r = 0.036): void {
  add(g, cyl(r, r, 0.2, 6), flat(color, 'weave'), [0, -0.01, 0]);
  add(g, ball(r * 1.4, 0), trim(s), [0, -0.12, 0]);
  if (s.tier >= 1) add(g, torus(r + 0.008, 0.011, 8, 4), trim(s), [0, 0.085, 0], [Math.PI / 2, 0, 0]);
  if (s.tier >= 2) add(g, torus(r + 0.008, 0.011, 8, 4), trim(s), [0, -0.075, 0], [Math.PI / 2, 0, 0]);
}

const letterKnife: Builder = (s) => {
  const g = group(), L = len(s);
  grip(g, s, s.accent);
  if (s.tier >= 2) {
    // Guillotine arm: a deep slanted bindery blade, a spine bar and a counterweight.
    add(g, slab([[-0.05, 0.1], [0.07, 0.1], [0.19, L - 0.12], [0.14, L + 0.1], [-0.05, L + 0.02]], 0.03), main(s, 'rust'));
    add(g, box(0.05, L - 0.02, 0.055), trim(s), [-0.055, L / 2 + 0.07, 0]);
    add(g, ball(0.075, 0), flat(dark, 'speckle'), [-0.05, L + 0.04, 0]);
    add(g, cyl(0.022, 0.022, 0.05, 6), trim(s), [0.05, L - 0.08, 0], [Math.PI / 2, 0, 0]);
  } else {
    add(g, box(0.13, 0.04, 0.065), flat(brass), [0, 0.11, 0]);
    add(g, slab([[-0.06, 0.12], [0.06, 0.12], [0.078, L - 0.11], [0.045, L - 0.02], [-0.005, L], [-0.055, L - 0.09]], 0.03), main(s));
    add(g, box(0.016, L - 0.28, 0.038), flat(shade(s.main, 0.7)), [0, L / 2, 0]);
  }
  return g;
};
const jawCleaver: Builder = (s) => {
  const g = group(), L = len(s) + 0.05;
  grip(g, s, leather, 0.042);
  // A beetle jaw: a thick hooked crescent with teeth along the inside.
  add(g, slab([[-0.05, 0.08], [0.05, 0.1], [0.04, 0.25], [0.02, 0.38], [0.07, L - 0.1], [0.2, L - 0.04], [0.12, L + 0.03], [-0.04, L - 0.02], [-0.14, L - 0.17], [-0.14, 0.27]], 0.055), main(s, 'chitin'));
  for (let i = 0; i < 3; i++) add(g, cone(0.035, 0.09, 4), trim(s), [0.065 + i * 0.003, 0.2 + i * 0.12, 0], [0, 0, -Math.PI / 2 - 0.2]);
  add(g, cone(0.04, 0.12, 4), trim(s), [0.2, L - 0.07, 0], [0, 0, -2.1]);
  add(g, torus(0.055, 0.018, 8, 4), trim(s), [0, 0.1, 0], [Math.PI / 2, 0, 0]);
  return g;
};
const wingSaw: Builder = (s) => {
  const g = group(), L = len(s);
  grip(g, s);
  const pts: [number, number][] = [[-0.02, 0.1], [0.04, 0.1]];
  for (let i = 0; i < 6; i++) { const y = 0.16 + (i * (L - 0.24)) / 6, x = 0.09 + Math.sin((i / 6) * Math.PI) * 0.06; pts.push([x + 0.055, y], [x, y + 0.075]); }
  pts.push([0.08, L], [0, L + 0.03], [-0.09, L - 0.1], [-0.07, 0.25]);
  add(g, slab(pts, 0.022), main(s));
  add(g, tube([[0, 0.08, 0.016], [-0.025, L * 0.5, 0.016], [0, L - 0.03, 0.016]], 0.012, 8, 4), trim(s));
  for (let i = 0; i < 3; i++) add(g, box(0.13, 0.012, 0.03), trim(s), [0.02, 0.24 + i * 0.16, 0.001], [0, 0, 0.55]);
  return g;
};
const icicle: Builder = (s) => {
  const g = group(), L = len(s);
  grip(g, s, s.accent);
  add(g, lathe([[0.001, 0.08], [0.085, 0.12], [0.06, 0.26], [0.066, 0.3], [0.036, L - 0.18], [0.042, L - 0.15], [0.001, L + 0.04]], 6), main(s, 'snow'));
  add(g, cone(0.038, 0.22, 5), main(s, 'snow'), [0.065, 0.24, 0], [0, 0, -0.35]);
  add(g, cone(0.03, 0.16, 5), main(s, 'snow'), [-0.062, 0.21, 0.01], [0, 0, 0.4]);
  add(g, torus(0.075, 0.02, 8, 4), trim(s, 'weave'), [0, 0.11, 0], [Math.PI / 2, 0, 0]);
  return g;
};
const tongs: Builder = (s) => {
  const g = group(), L = len(s);
  for (const x of [-1, 1]) {
    add(g, tube([[x * 0.02, -0.12, 0], [x * 0.055, 0.04, 0], [x * -0.035, 0.24, 0], [x * -0.12, L - 0.17, 0], [x * -0.09, L - 0.04, 0], [x * -0.025, L, 0]], 0.028, 14, 5), main(s, 'rust'));
    add(g, box(0.055, 0.12, 0.07), trim(s), [x * 0.04, L - 0.01, 0], [0, 0, x * 0.75]);
  }
  add(g, cyl(0.04, 0.04, 0.09, 6), flat(brass), [0, 0.14, 0], [Math.PI / 2, 0, 0]);
  add(g, ball(0.055, 0), lit(0xff8a2c, 0.95), [0, L - 0.05, 0]);
  return g;
};
const quill: Builder = (s) => {
  const g = group(), L = len(s) + 0.04;
  add(g, tube([[0, -0.13, 0], [0, L * 0.4, 0], [0.04, L - 0.05, 0], [0.09, L + 0.02, 0]], 0.018, 12, 4), flat(s.tier === 3 ? 0xfff0c8 : 0xe8dcc0));
  // Ragged feather vane above the grip, split in two places.
  add(g, slab([[0.01, 0.13], [0.1, 0.25], [0.13, 0.36], [0.07, 0.35], [0.155, 0.47], [0.13, L - 0.09], [0.09, L + 0.04], [0.02, L - 0.07]], 0.018), main(s));
  add(g, slab([[0, 0.15], [0.01, L - 0.08], [-0.04, L - 0.14], [-0.11, L - 0.27], [-0.05, L - 0.29], [-0.115, 0.3], [-0.06, 0.19]], 0.018), main(s));
  grip(g, s, s.accent, 0.03);
  add(g, cone(0.036, 0.12, 4), flat(brass), [0, -0.18, 0], [Math.PI, 0, 0]);
  if (s.tier === 3) for (let i = 0; i < 3; i++) add(g, box(0.09, 0.012, 0.024), flat(s.accent), [0.06, 0.28 + i * 0.13, 0], [0, 0, 0.7]);
  motes(g, s, [[-0.16, L - 0.04, 0.02], [0.2, L - 0.2, 0.02], [-0.15, 0.2, 0]]);
  return g;
};
const stampHammer: Builder = (s) => {
  const g = group(), L = len(s) + (s.tier === 3 ? 0.1 : 0), big = s.tier === 3 ? 1.08 : 1;
  add(g, cyl(0.03, 0.036, L, 6), flat(wood, 'plank'), [0, L / 2 - 0.12, 0]);
  grip(g, s, leather, 0.042);
  const h = group(g, [0, L - 0.1, 0], [0, 0, 0], big);
  add(h, box(0.27, 0.16, 0.18), main(s, 'plank'));
  add(h, box(0.07, 0.19, 0.2), trim(s), [0.17, 0, 0]);
  add(h, box(0.04, 0.22, 0.23), trim(s, 'speckle'), [0.215, 0, 0]);
  add(h, ball(0.07, 0), flat(brass), [-0.16, 0, 0]);
  add(h, box(0.06, 0.18, 0.19), flat(brass), [-0.06, 0, 0]);
  if (s.tier === 3) {
    add(h, box(0.12, 0.05, 0.2), trim(s), [0.02, 0.11, 0]);
    add(h, cone(0.04, 0.12, 4), trim(s), [0.02, 0.19, 0]);
  }
  motes(g, s, [[-0.28, L + 0.05, 0], [0.24, L + 0.12, 0]]);
  return g;
};
const shellMaul: Builder = (s) => {
  const g = group(), L = len(s);
  add(g, cyl(0.03, 0.038, L, 6), flat(wood, 'plank'), [0, L / 2 - 0.13, 0]);
  grip(g, s, leather, 0.042);
  const h = group(g, [0, L - 0.08, 0]);
  add(h, ball(0.17, 1), main(s, 'chitin'), [0, 0.02, 0], [0, 0, 0], [1.05, 1, 0.78]);
  for (const z of [1, -1]) {
    add(h, torus(0.1, 0.028, 10, 4, Math.PI * 1.7), trim(s), [0, 0.02, z * 0.115], [0, 0, 0.6]);
    add(h, torus(0.045, 0.022, 8, 4, Math.PI * 1.6), trim(s), [0.01, 0.01, z * 0.135], [0, 0, 2.6]);
  }
  add(h, cyl(0.07, 0.1, 0.12, 7, true), main(s, 'chitin'), [0.17, -0.06, 0], [0, 0, -1.9]);
  add(h, torus(0.098, 0.02, 9, 4), trim(s), [0.225, -0.08, 0], [0, Math.PI / 2, -0.33]);
  return g;
};
const bellClapper: Builder = (s) => {
  const g = group(), L = len(s);
  add(g, torus(0.055, 0.018, 8, 4), trim(s), [0, -0.18, 0]);
  grip(g, s, s.accent);
  add(g, cyl(0.036, 0.028, L - 0.2, 6), main(s), [0, L / 2 - 0.03, 0]);
  add(g, lathe([[0.001, 0], [0.04, 0.02], [0.07, 0.07], [0.13, 0.13], [0.14, 0.2], [0.11, 0.27], [0.04, 0.31], [0.001, 0.32]], 9), main(s, 'speckle'), [0, L - 0.2, 0]);
  add(g, torus(0.136, 0.022, 10, 4), trim(s), [0, L - 0.02, 0], [Math.PI / 2, 0, 0]);
  return g;
};
const anvil: Builder = (s) => {
  const g = group(), L = len(s);
  add(g, cyl(0.035, 0.04, L - 0.1, 6), flat(wood, 'plank'), [0, L / 2 - 0.15, 0]);
  grip(g, s, leather, 0.045);
  const haft = g.children.length;
  add(g, slab([[-0.19, 0.16], [0.12, 0.16], [0.3, 0.115], [0.14, 0.06], [0.06, 0.05], [0.045, -0.04], [0.13, -0.09], [0.13, -0.14], [-0.14, -0.14], [-0.14, -0.09], [-0.055, -0.04], [-0.07, 0.05], [-0.19, 0.07]], 0.15), main(s, 'speckle'), [0, L - 0.08, 0]);
  add(g, box(0.31, 0.035, 0.165), trim(s), [-0.035, L + 0.09, 0]);
  add(g, torus(0.05, 0.02, 8, 4), trim(s), [0, L - 0.22, 0], [Math.PI / 2, 0, 0]);
  // Lets the icon show the anvil without its haft.
  g.children.slice(0, haft).forEach((c) => (c.name = 'haft'));
  return g;
};
const signalLance: Builder = (s) => {
  const g = group(), L = len(s) + 0.1, long = s.tier >= 2;
  add(g, cyl(0.028, 0.032, L, 6), main(s, 'plank'), [0, L / 2 - 0.25, 0]);
  grip(g, s, dark, 0.038);
  const top = L - 0.25;
  if (!long) {
    // A signal arm: the red paddle with a white band.
    add(g, slab([[-0.02, -0.11], [0.19, -0.15], [0.19, 0.15], [-0.02, 0.11]], 0.035), trim(s), [0, top - 0.08, 0]);
    add(g, box(0.035, 0.25, 0.045), flat(0xe8e2d0), [0.12, top - 0.08, 0]);
    add(g, cone(0.05, 0.16, 5), flat(steel), [0, top + 0.1, 0]);
  } else {
    // Terminus pole: buffer-stop bar, striped, with a lamp head.
    add(g, box(0.34, 0.07, 0.07), trim(s), [0, top - 0.04, 0]);
    for (const x of [-0.16, 0.16]) add(g, cyl(0.05, 0.05, 0.1, 7), flat(0xc8402f), [x, top - 0.04, 0], [Math.PI / 2, 0, 0]);
    add(g, box(0.12, 0.13, 0.12), main(s, 'rust'), [0, top + 0.08, 0]);
    for (const z of [0.065, -0.065]) add(g, ball(0.045, 0), lit(0xffb648), [0, top + 0.08, z]);
    add(g, cone(0.09, 0.09, 4), trim(s), [0, top + 0.19, 0], [0, Math.PI / 4, 0]);
    for (let i = 0; i < 3; i++) add(g, cyl(0.035, 0.035, 0.06, 6), trim(s), [0, top - 0.16 - i * 0.13, 0]);
  }
  return g;
};
const boathook: Builder = (s) => {
  const g = group(), L = len(s) + 0.06;
  add(g, cyl(0.03, 0.034, L, 6), main(s, 'plank'), [0, L / 2 - 0.2, 0]);
  grip(g, s, leather, 0.04);
  const top = L - 0.2;
  add(g, cyl(0.042, 0.044, 0.1, 6), trim(s, 'rust'), [0, top, 0]);
  add(g, cone(0.04, 0.15, 5), trim(s), [0, top + 0.12, 0]);
  add(g, tube([[0, top, 0], [0.12, top + 0.07, 0], [0.19, top - 0.02, 0], [0.13, top - 0.11, 0]], 0.03, 10, 5), trim(s));
  return g;
};
const umbrella: Builder = (s) => {
  const g = group(), L = len(s) + 0.04;
  add(g, cyl(0.018, 0.018, L, 5), flat(dark), [0, L / 2 - 0.12, 0]);
  add(g, torus(0.055, 0.022, 8, 4, Math.PI), flat(wood), [0.055, -0.13, 0], [Math.PI, 0, 0]);
  grip(g, s, wood, 0.032);
  // Furled canopy with scalloped hem and ferrule spike.
  add(g, lathe([[0.001, 0.14], [0.13, 0.19], [0.1, 0.28], [0.075, 0.42], [0.02, L - 0.13], [0.001, L - 0.12]], 8), main(s, 'weave'));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(g, cone(0.022, 0.09, 4), trim(s), [Math.cos(a) * 0.125, 0.155, Math.sin(a) * 0.125], [Math.PI, 0, 0]); }
  add(g, torus(0.078, 0.014, 8, 4), trim(s), [0, 0.4, 0], [Math.PI / 2, 0, 0]);
  add(g, cone(0.03, 0.18, 5), flat(steel), [0, L - 0.04, 0]);
  return g;
};
const whip: Builder = (s) => {
  const g = group();
  grip(g, s, s.accent, 0.04);
  const curve = new THREE.CatmullRomCurve3([[0, 0.12, 0], [0.03, 0.34, 0], [0.19, 0.46, 0], [0.31, 0.33, 0], [0.24, 0.17, 0], [0.36, 0.05, 0]].map((p) => new THREE.Vector3(...(p as V3))));
  for (let i = 0; i <= 11; i++) {
    const t = i / 11, p = curve.getPoint(t), d = curve.getTangent(t), a = Math.atan2(d.y, d.x);
    const k = 1 - t * 0.45;
    add(g, ball(0.064, 0), main(s, 'chitin'), [p.x, p.y, 0], [0, 0, a], [1.1 * k, 0.9 * k, 0.9 * k]);
    for (const side of [1, -1]) add(g, cone(0.016 * k, 0.09 * k, 3), trim(s), [p.x - Math.sin(a) * 0.07 * k * side, p.y + Math.cos(a) * 0.07 * k * side, 0], [0, 0, a + (side > 0 ? 0.5 : Math.PI - 0.5)]);
  }
  for (const k of [-0.5, 0.5]) add(g, cone(0.012, 0.1, 3), trim(s), [0.4, 0.035 + k * 0.05, 0], [0, 0, -Math.PI / 2 + k]);
  return g;
};
/** Limbs along ±y, firing toward +x. */
const bow: Builder = (s) => {
  const g = group(), c = group(g, [-0.09, 0, 0]);
  // A wire coat hanger bent into a bow, hook and all.
  add(c, tube([[-0.11, -0.34, 0], [0, -0.23, 0], [0.09, -0.06, 0], [0.09, 0.06, 0], [0, 0.23, 0], [-0.11, 0.34, 0]], 0.025, 18, 5), main(s));
  add(c, tube([[-0.11, -0.34, 0], [-0.13, 0, 0], [-0.11, 0.34, 0]], 0.009, 6, 3), trim(s));
  add(c, torus(0.05, 0.017, 9, 4, Math.PI * 1.5), main(s), [0.16, 0.01, 0], [0, 0, -Math.PI / 2 - 0.6]);
  add(c, cyl(0.036, 0.036, 0.15, 6), flat(leather, 'weave'), [0.09, -0.01, 0]);
  for (const y of [-0.34, 0.34]) add(c, ball(0.035, 0), trim(s), [-0.11, y, 0]);
  return g;
};
/** Stock along +y (the way it shoots). */
const crossbow: Builder = (s) => {
  const g = group();
  add(g, box(0.085, 0.46, 0.08), main(s, 'plank'), [0, 0.1, 0]);
  add(g, box(0.1, 0.14, 0.07), main(s, 'plank'), [-0.045, -0.13, 0], [0, 0, 0.35]);
  add(g, tube([[-0.26, 0.19, 0], [-0.14, 0.31, 0], [0, 0.34, 0], [0.14, 0.31, 0], [0.26, 0.19, 0]], 0.03, 12, 5), trim(s, 'rust'));
  add(g, tube([[-0.26, 0.19, 0.02], [0, 0.07, 0.05], [0.26, 0.19, 0.02]], 0.009, 2, 3), flat(0xd8c9a0));
  // A parcel strapped on top.
  add(g, box(0.13, 0.13, 0.09), flat(0xc7a46a, 'paper'), [0, 0.19, 0.075]);
  add(g, box(0.02, 0.135, 0.095), flat(0xa5312b), [0, 0.19, 0.075]);
  add(g, box(0.135, 0.02, 0.095), flat(0xa5312b), [0, 0.19, 0.075]);
  add(g, cone(0.035, 0.1, 4), flat(steel), [0, 0.41, 0]);
  return g;
};
/** Mouth at the bottom, far end +y. */
const blowpipe: Builder = (s) => {
  const g = group();
  add(g, cyl(0.045, 0.05, 0.66, 7), main(s, 'plank'), [0, 0.14, 0]);
  for (const y of [-0.13, 0.08, 0.32]) add(g, torus(0.05, 0.015, 8, 4), trim(s), [0, y, 0], [Math.PI / 2, 0, 0]);
  add(g, cyl(0.055, 0.038, 0.08, 7), trim(s), [0, -0.21, 0]);
  add(g, ball(0.016, 0), flat(dark), [0, 0.04, 0.048]);
  add(g, slab([[0, 0], [0.13, 0.05], [0.18, 0.15], [0.05, 0.11]], 0.012), flat(0x6f8f46, 'moss'), [0.03, 0.32, 0]);
  grip(g, s, s.accent, 0.052);
  return g;
};

export const WEAPON_BUILDERS: Record<WeaponForm, Builder> = {
  'letter-knife': letterKnife, 'jaw-cleaver': jawCleaver, 'wing-saw': wingSaw, icicle, tongs, quill,
  'stamp-hammer': stampHammer, 'shell-maul': shellMaul, 'bell-clapper': bellClapper, anvil,
  'signal-lance': signalLance, boathook, umbrella, whip, bow, crossbow, blowpipe,
};
