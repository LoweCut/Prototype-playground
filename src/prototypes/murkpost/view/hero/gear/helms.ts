/** Hats. Origin is the middle of the rim where it sits on the head; the rim is about 0.29 round. */
import type { HelmForm } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, box, cone, cyl, dome, group, lathe, shade, slab, torus, tube, type V3 } from '../kit';
import { brass, dark, flat, lit, main, motes, trim, type Builder } from './common';

const RING: V3 = [Math.PI / 2, 0, 0];

const postcap: Builder = (s) => {
  const g = group();
  add(g, cyl(0.27, 0.27, 0.09, 10), trim(s), [0, 0.035, 0]);
  add(g, cyl(0.31, 0.265, 0.13, 10), main(s, 'weave'), [-0.015, 0.14, 0], [0, 0, 0.08]);
  add(g, cyl(0.29, 0.31, 0.035, 10), main(s), [-0.022, 0.215, 0], [0, 0, 0.08]);
  add(g, cyl(0.17, 0.17, 0.02, 10), flat(dark), [0.21, 0.005, 0], [0, 0, -0.22], [0.85, 1, 1.25]);
  add(g, box(0.02, 0.085, 0.11), flat(brass), [0.29, 0.12, 0], [0, 0, 0.1]);
  add(g, ball(0.03, 0), flat(brass), [-0.03, 0.245, 0]);
  return g;
};
const acorn: Builder = (s) => {
  const g = group();
  add(g, dome(0.3, 10, 4), main(s, 'chitin'), [0, 0, 0], [0, 0, 0], [1, 0.8, 1]);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9 - row * 3; i++) {
    const a = (i / (9 - row * 3)) * Math.PI * 2 + row * 0.3, r = row ? 0.19 : 0.28;
    add(g, ball(0.05, 0), trim(s), [Math.cos(a) * r, row ? 0.18 : 0.08, Math.sin(a) * r], [0, -a, 0], [0.6, 1, 1]);
  }
  add(g, torus(0.29, 0.028, 12, 4), trim(s), [0, 0.015, 0], RING);
  add(g, tube([[0, 0.22, 0], [0.01, 0.33, 0], [0.09, 0.38, 0]], 0.03, 6, 5), flat(shade(s.main, 0.7)));
  return g;
};
const snail: Builder = (s) => {
  const g = group();
  add(g, dome(0.3, 10, 4), main(s, 'chitin'), [0, 0, 0], [0, 0, 0], [1, 0.75, 1]);
  add(g, torus(0.3, 0.035, 12, 4), trim(s), [0, 0.02, 0], RING);
  // The spiral rises at the back right.
  const c = group(g, [-0.07, 0.22, 0.03], [0, 0.55, 0]);
  add(c, ball(0.17, 1), main(s, 'chitin'), [0, 0.02, 0], [0, 0, 0], [1, 1, 0.75]);
  add(c, torus(0.11, 0.03, 10, 4, Math.PI * 1.7), trim(s), [0, 0.03, 0.12], [0, 0, 0.4]);
  add(c, torus(0.05, 0.024, 8, 4, Math.PI * 1.6), trim(s), [0.01, 0.02, 0.14], [0, 0, 2.4]);
  add(c, torus(0.11, 0.03, 10, 4, Math.PI * 1.7), trim(s), [0, 0.03, -0.12], [0, 0, 0.4]);
  for (const z of [-0.1, 0.12]) {
    add(g, cyl(0.014, 0.02, 0.14, 4), main(s), [0.24, 0.17, z], [0, 0, -0.6]);
    add(g, ball(0.032, 0), trim(s), [0.285, 0.24, z]);
  }
  return g;
};
const moss: Builder = (s) => {
  const g = group();
  const clumps: [number, number, number, number][] = [[0, 0.09, 0, 0.17], [0.15, 0.05, 0.1, 0.11], [-0.14, 0.06, 0.12, 0.12], [-0.13, 0.05, -0.12, 0.12], [0.13, 0.05, -0.13, 0.1], [0.2, 0.02, -0.02, 0.085], [0.01, 0.06, 0.18, 0.1], [-0.2, 0.01, 0, 0.1], [0, 0.04, -0.19, 0.09]];
  for (const [x, y, z, r] of clumps) add(g, ball(r, 0), main(s, 'moss'), [x, y, z], [x * 7, z * 5, 0]);
  for (let i = 0; i < 5; i++) add(g, cone(0.022, 0.17 + (i % 3) * 0.05, 4), flat(shade(s.main, 1.3)), [-0.1 + i * 0.05, 0.27, (i % 2) * 0.09 - 0.04], [(i % 2 ? 0.3 : -0.2), 0, (i - 2) * -0.25]);
  add(g, ball(0.045, 0), trim(s), [0.1, 0.26, 0.1]);
  add(g, ball(0.028, 0), trim(s), [-0.16, 0.2, 0.08]);
  return g;
};
const cookpot: Builder = (s) => {
  const g = group();
  add(g, cyl(0.25, 0.29, 0.24, 10), main(s, 'speckle'), [0, 0.12, 0]);
  add(g, cyl(0.19, 0.25, 0.04, 10), main(s), [0, 0.26, 0]);
  add(g, torus(0.29, 0.03, 12, 4), trim(s), [0, 0.02, 0], RING);
  if (s.tier) add(g, torus(0.262, 0.013, 12, 4), trim(s), [0, 0.19, 0], RING);
  for (const z of [-1, 1]) add(g, torus(0.07, 0.022, 8, 4, Math.PI), trim(s), [0, 0.11, z * 0.27], [z * Math.PI / 2, 0, 0]);
  add(g, ball(0.035, 0), flat(brass), [0, 0.3, 0]);
  return g;
};
const bottle: Builder = (s) => {
  const g = group();
  const glass = mat(s.main, 'plain', { opacity: 0.62, double: true });
  add(g, lathe([[0.285, -0.01], [0.285, 0.14], [0.24, 0.22], [0.11, 0.29], [0.075, 0.33], [0.075, 0.46]], 10), glass);
  add(g, torus(0.285, 0.022, 12, 4), main(s), [0, 0, 0], RING);
  add(g, torus(0.082, 0.02, 9, 4), main(s), [0, 0.44, 0], RING);
  add(g, cyl(0.07, 0.062, 0.09, 7), trim(s, 'speckle'), [0, 0.49, 0]);
  add(g, cyl(0.289, 0.289, 0.07, 10, true), flat(0xe4d8b4, 'paper'), [0, 0.09, 0]);
  add(g, box(0.02, 0.13, 0.025), flat(0xeaf6f0), [0.15, 0.19, 0.2], [0, 0, 0.5]);
  return g;
};
const gramophone: Builder = (s) => {
  const g = group();
  add(g, cyl(0.24, 0.28, 0.09, 10), flat(s.accent, 'plank'), [0, 0.04, 0]);
  add(g, dome(0.23, 10, 3), flat(s.accent), [0, 0.08, 0], [0, 0, 0], [1, 0.45, 1]);
  add(g, tube([[-0.05, 0.15, 0], [-0.13, 0.27, 0], [-0.1, 0.37, 0], [0.02, 0.4, 0]], 0.042, 10, 6), main(s));
  const horn = group(g, [0.01, 0.4, 0], [0, 0.45, -1.15]);
  add(horn, lathe([[0.04, 0], [0.065, 0.09], [0.12, 0.18], [0.23, 0.25]], 10), mat(s.main, 'plain', { double: true }));
  add(horn, torus(0.23, 0.022, 12, 4), trim(s), [0, 0.25, 0], RING);
  add(horn, cyl(0.001, 0.09, 0.02, 10), flat(dark), [0, 0.14, 0]);
  add(g, torus(0.28, 0.018, 12, 4), flat(brass), [0, 0.02, 0], RING);
  return g;
};
const visor: Builder = (s) => {
  const g = group();
  add(g, cyl(0.27, 0.29, 0.14, 8), main(s, 'brick'), [0, 0.06, 0]);
  add(g, dome(0.27, 8, 3), main(s, 'rust'), [0, 0.13, 0], [0, 0, 0], [1, 0.65, 1]);
  // The face plate is pushed up, its one slot glowing.
  const v = group(g, [0.2, 0.15, 0], [0, 0, 0.4]);
  add(v, box(0.13, 0.19, 0.4), flat(dark, 'rust'), [0.04, 0, 0]);
  add(v, box(0.02, 0.055, 0.31), lit(s.accent, 1), [0.112, 0, 0]);
  for (const z of [-0.26, 0.26]) add(g, cyl(0.045, 0.045, 0.05, 7), flat(brass), [0.13, 0.11, z], [Math.PI / 2, 0, 0]);
  add(g, cyl(0.055, 0.065, 0.13, 6), flat(dark), [-0.14, 0.31, 0]);
  add(g, ball(0.035, 0), lit(s.accent), [-0.14, 0.38, 0]);
  return g;
};
const vane: Builder = (s) => {
  const g = group();
  add(g, cone(0.3, 0.2, 8), main(s, 'rust'), [0, 0.09, 0]);
  add(g, torus(0.29, 0.02, 12, 4), trim(s), [0, 0.0, 0], RING);
  add(g, cyl(0.022, 0.022, 0.36, 5), flat(dark), [0, 0.33, 0]);
  for (const a of [0, Math.PI / 2]) add(g, box(0.34, 0.022, 0.022), flat(brass), [0, 0.32, 0], [0, a, 0]);
  for (const [x, z] of [[0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]] as const) add(g, ball(0.03, 0), trim(s), [x, 0.32, z]);
  const spin = group(g, [0, 0.5, 0], [0, -0.7, 0]);
  spin.name = 'spin';
  add(spin, box(0.44, 0.032, 0.024), trim(s));
  add(spin, slab([[0.19, -0.08], [0.33, 0], [0.19, 0.08]], 0.025), trim(s));
  add(spin, slab([[-0.3, -0.1], [-0.14, 0], [-0.3, 0.1], [-0.23, 0]], 0.025), trim(s));
  add(spin, ball(0.04, 0), flat(brass));
  motes(g, s, [[0.3, 0.45, 0.1], [-0.25, 0.6, 0.05]]);
  return g;
};

export const HELM_BUILDERS: Record<HelmForm, Builder> = {
  postcap, acorn, 'snail-dome': snail, cookpot, 'moss-tuft': moss, bottle, gramophone, 'kiln-visor': visor, weathervane: vane,
};
