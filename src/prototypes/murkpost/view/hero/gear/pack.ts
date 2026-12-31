/** Things that only live in the satchel: ammunition, food and curses. Centred on the origin. */
import type { PackForm } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, cone, cyl, group, lathe, shade, box, slab, torus, tube } from '../kit';
import { brass, flat, lit, main, steel, trim, type Builder } from './common';

const arrows: Builder = (s) => {
  const g = group(), frost = s.tier > 0;
  for (let i = -2; i <= 2; i++) {
    const a = group(g, [i * 0.04, (i % 2) * 0.03, -Math.abs(i) * 0.02], [0, 0, -i * 0.11]);
    add(a, cyl(0.018, 0.018, 0.56, 5), main(s, 'plank'));
    add(a, cone(0.042, 0.12, 4), frost ? lit(0xdaf6ff, 0.5) : flat(steel), [0, 0.34, 0]);
    add(a, slab([[0, 0.02], [0.05, -0.06], [0.05, -0.11], [0, -0.06], [-0.05, -0.11], [-0.05, -0.06]], 0.012), trim(s), [0, -0.19, 0]);
  }
  add(g, cyl(0.085, 0.085, 0.06, 8), trim(s, 'weave'), [0, -0.03, -0.01], [0, 0, 0], [1.3, 1, 0.7]);
  return g;
};
const darts: Builder = (s) => {
  const g = group();
  for (let i = -1; i <= 1; i++) {
    const a = group(g, [i * 0.13, Math.abs(i) * -0.04, -Math.abs(i) * 0.02], [0, 0, -i * 0.35]);
    add(a, cyl(0.034, 0.034, 0.18, 6), main(s, 'moss'));
    add(a, cone(0.028, 0.17, 5), flat(0xd8e0c0), [0, 0.17, 0]);
    add(a, ball(0.03, 0), lit(0x9ee04a, 0.7), [0, 0.27, 0]);
    add(a, cone(0.075, 0.13, 4), trim(s), [0, -0.14, 0]);
  }
  return g;
};
const bun: Builder = (s) => {
  const g = group();
  add(g, ball(0.25, 1), main(s, 'speckle'), [0, 0, 0], [0, 0, 0], [1.1, 0.68, 1.05]);
  add(g, cyl(0.25, 0.22, 0.05, 10), flat(shade(s.main, 0.7)), [0, -0.12, 0]);
  for (const [x, y, z] of [[0.05, 0.17, 0.06], [-0.13, 0.13, 0.1], [0.16, 0.1, -0.02], [-0.02, 0.1, 0.22], [0.14, 0.04, 0.22], [-0.18, 0.05, 0.19], [0.24, 0.02, 0.1]] as const) add(g, ball(0.038, 0), trim(s), [x, y, z]);
  add(g, tube([[-0.18, 0.11, 0.08], [0, 0.19, 0.1], [0.18, 0.1, 0.1]], 0.022, 8, 4), flat(0xf0e0b8));
  return g;
};
const tea: Builder = (s) => {
  const g = group();
  add(g, cyl(0.14, 0.14, 0.42, 9), main(s), [0, -0.08, 0]);
  add(g, cyl(0.07, 0.14, 0.08, 9), main(s), [0, 0.17, 0]);
  add(g, cyl(0.095, 0.09, 0.11, 9), flat(steel), [0, 0.26, 0]);
  add(g, cyl(0.146, 0.146, 0.16, 9, true), trim(s, 'paper'), [0, -0.09, 0]);
  add(g, torus(0.11, 0.022, 10, 4, Math.PI), flat(brass), [0.13, -0.05, 0], [0, 0, -Math.PI / 2]);
  add(g, ball(0.04, 0), flat(0xe8e2d0), [0.02, 0.37, 0]);
  return g;
};
const berry: Builder = (s) => {
  const g = group();
  for (const [x, y, z, r] of [[-0.11, -0.06, 0, 0.14], [0.12, -0.08, -0.02, 0.13], [0.01, -0.11, 0.11, 0.12]] as const) {
    add(g, ball(r, 1), mat(s.main, 'snow', { glow: 0.15 }), [x, y, z]);
    add(g, ball(0.028, 0), trim(s), [x * 1.1, y - 0.02, z + r]);
  }
  add(g, tube([[-0.1, 0.05, 0], [-0.02, 0.17, 0], [0.04, 0.25, 0]], 0.022, 6, 4), flat(0x5a3a2a));
  add(g, tube([[0.11, 0.04, 0], [0.02, 0.17, 0]], 0.02, 2, 4), flat(0x5a3a2a));
  add(g, slab([[0, 0], [0.11, 0.09], [0.24, 0.05], [0.13, -0.03]], 0.016), flat(0x3f6a4a, 'moss'), [0.03, 0.18, 0]);
  return g;
};
const soot: Builder = (s) => {
  const g = group();
  add(g, ball(0.21, 0), main(s, 'speckle'), [0, -0.02, 0], [0.4, 0.3, 0]);
  for (const [x, y, z, r] of [[0.17, -0.1, 0.06, 0.11], [-0.18, -0.08, 0.04, 0.12], [-0.05, 0.16, 0, 0.11], [0.1, 0.1, 0.08, 0.09]] as const) add(g, ball(r, 0), trim(s, 'speckle'), [x, y, z], [x * 9, y * 9, 0]);
  for (const [x, y] of [[0.28, 0.14], [-0.27, 0.17], [0.05, 0.31]] as const) add(g, ball(0.03, 0), trim(s), [x, y, 0]);
  return g;
};
const chain: Builder = (s) => {
  const g = group();
  for (let i = 0; i < 5; i++) add(g, torus(0.1, 0.035, 9, 4), i === 4 ? trim(s, 'rust') : main(s, 'rust'), [-0.3 + i * 0.15, Math.sin(i * 1.4) * 0.03, 0], [i % 2 ? 1.25 : 0.1, 0, i % 2 ? 0 : 0.2], [1, 0.75, 1]);
  return g;
};
const sack: Builder = (s) => {
  const g = group();
  add(g, lathe([[0.001, -0.3], [0.24, -0.29], [0.3, -0.18], [0.26, 0], [0.13, 0.15], [0.075, 0.2], [0.13, 0.29], [0.1, 0.31]], 9), mat(s.main, 'weave', { double: true }));
  add(g, torus(0.085, 0.025, 9, 4), trim(s), [0, 0.19, 0], [Math.PI / 2, 0, 0]);
  add(g, box(0.17, 0.12, 0.02), flat(0xd8cfb0, 'paper'), [0.05, 0.3, 0], [0, 0, -0.4]);
  add(g, box(0.15, 0.11, 0.02), flat(0xc8c0a0, 'paper'), [0.02, -0.1, 0.285], [0, 0, 0.2]);
  for (const [x, y] of [[-0.22, -0.3], [0.2, -0.33], [0.29, -0.24]] as const) add(g, ball(0.032, 0), flat(0x6fa0b0), [x, y, 0.1], [0, 0, 0], [1, 1.5, 1]);
  add(g, box(0.02, 0.02, 0.02), flat(brass), [0, 0.19, 0.1]);
  return g;
};
export const PACK_BUILDERS: Record<PackForm, Builder> = { arrows, darts, bun, tea, berry, 'soot-lump': soot, chain, 'wet-sack': sack };
