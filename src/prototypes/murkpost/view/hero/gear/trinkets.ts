/** Trinkets and lamps, drawn facing +z. Origin is the hanging point; everything dangles below it. */
import type { LampForm, TrinketForm } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, box, cone, cyl, dome, group, lathe, shade, slab, torus, tube, type V3 } from '../kit';
import { brass, dark, flat, lit, main, motes, steel, trim, wood, type Builder } from './common';

const RING: V3 = [Math.PI / 2, 0, 0];
const hang = () => {
  const g = group();
  add(g, torus(0.022, 0.008, 7, 3), flat(brass), [0, -0.015, 0]);
  return g;
};

const bell: Builder = (s) => {
  const g = hang();
  add(g, lathe([[0.001, -0.035], [0.042, -0.05], [0.055, -0.1], [0.085, -0.14]], 9), mat(s.main, 'plain', { double: true }));
  add(g, torus(0.083, 0.012, 10, 3), trim(s), [0, -0.14, 0], RING);
  add(g, ball(0.028, 0), trim(s), [0, -0.155, 0]);
  return g;
};
const key: Builder = (s) => {
  const g = hang();
  add(g, torus(0.048, 0.02, 10, 4), main(s), [0, -0.075, 0]);
  add(g, cyl(0.02, 0.02, 0.14, 5), main(s), [0, -0.19, 0]);
  add(g, box(0.055, 0.03, 0.025), main(s), [0.035, -0.245, 0]);
  add(g, box(0.035, 0.03, 0.025), main(s), [0.028, -0.2, 0]);
  add(g, box(0.06, 0.075, 0.012), flat(s.accent, 'paper'), [-0.055, -0.16, 0.012], [0, 0, -0.5]);
  return g;
};
const jar: Builder = (s) => {
  const g = hang();
  add(g, cyl(0.07, 0.07, 0.14, 8, true), mat(s.main, 'plain', { opacity: 0.5, double: true }), [0, -0.13, 0]);
  add(g, cyl(0.068, 0.068, 0.015, 8), main(s), [0, -0.205, 0]);
  add(g, torus(0.07, 0.012, 9, 3), main(s), [0, -0.063, 0], RING);
  add(g, cyl(0.055, 0.06, 0.04, 8), flat(brass), [0, -0.048, 0]);
  add(g, ball(0.033, 0), lit(s.accent, 1), [0.005, -0.135, 0]);
  add(g, ball(0.016, 0), lit(s.accent, 1), [-0.025, -0.175, 0.02]);
  return g;
};
const dice: Builder = (s) => {
  const g = hang();
  const d = group(g, [0, -0.11, 0], [0.45, 0.6, 0.35]);
  add(d, box(0.11, 0.11, 0.11), main(s));
  for (const [x, y] of [[-0.025, 0.025], [0, 0], [0.025, -0.025]] as const) add(d, box(0.024, 0.024, 0.01), trim(s), [x, y, 0.057]);
  for (const [z, y] of [[-0.022, 0.022], [0.022, -0.022]] as const) add(d, box(0.01, 0.024, 0.024), trim(s), [0.057, y, z]);
  add(d, box(0.024, 0.01, 0.024), trim(s), [0, 0.057, 0]);
  return g;
};
const tooth: Builder = (s) => {
  const g = hang();
  add(g, ball(0.062, 0), main(s), [0, -0.1, 0], [0, 0.3, 0], [1.1, 1, 0.85]);
  for (const x of [-0.033, 0.033]) add(g, cone(0.03, 0.1, 5), main(s), [x, -0.185, 0], [0, 0, Math.PI + x * 5]);
  add(g, torus(0.035, 0.013, 8, 3), trim(s), [0, -0.048, 0], RING);
  return g;
};
const compass: Builder = (s) => {
  const g = hang();
  add(g, cyl(0.09, 0.09, 0.045, 10), main(s), [0, -0.125, 0], RING);
  add(g, cyl(0.07, 0.07, 0.01, 10), flat(0xe8e0c8, 'paper'), [0, -0.125, 0.025], RING);
  add(g, slab([[-0.018, 0], [0, 0.064], [0.018, 0]], 0.012), trim(s), [0, -0.125, 0.036], [0, 0, -0.7]);
  add(g, slab([[-0.018, 0], [0, -0.064], [0.018, 0]], 0.012), flat(dark), [0, -0.125, 0.036], [0, 0, -0.7]);
  add(g, ball(0.02, 0), flat(brass), [0, -0.035, 0]);
  return g;
};
const spool: Builder = (s) => {
  const g = hang();
  add(g, cyl(0.055, 0.055, 0.1, 9), main(s, 'weave'), [0, -0.12, 0]);
  for (const y of [-0.063, -0.177]) add(g, cyl(0.075, 0.075, 0.022, 9), trim(s, 'plank'), [0, y, 0]);
  add(g, tube([[0.05, -0.13, 0.02], [0.09, -0.19, 0.03], [0.06, -0.25, 0.02], [0.1, -0.29, 0]], 0.01, 8, 3), main(s));
  return g;
};
const whistle: Builder = (s) => {
  const g = hang();
  add(g, cyl(0.055, 0.055, 0.07, 9), main(s), [-0.025, -0.11, 0], RING);
  add(g, box(0.11, 0.045, 0.065), main(s), [0.045, -0.083, 0]);
  add(g, box(0.03, 0.01, 0.045), flat(dark), [0.035, -0.058, 0]);
  add(g, torus(0.04, 0.012, 8, 3), trim(s, 'weave'), [-0.035, -0.055, 0]);
  add(g, ball(0.022, 0), trim(s), [-0.025, -0.11, 0.04]);
  return g;
};
const coin: Builder = (s) => {
  const g = hang();
  // Flattened on a rail: an uneven oval.
  const c = group(g, [0, -0.115, 0], [0, 0, 0.35]);
  c.scale.set(1.2, 0.85, 1);
  add(c, cyl(0.09, 0.09, 0.02, 11), main(s, 'speckle'), [0, 0, 0], RING);
  add(c, torus(0.065, 0.01, 11, 3), trim(s), [0, 0, 0.012]);
  add(c, box(0.08, 0.016, 0.01), trim(s), [0, 0.012, 0.016]);
  add(c, box(0.08, 0.016, 0.01), trim(s), [0, -0.02, 0.016]);
  return g;
};
const feather: Builder = (s) => {
  const g = hang();
  add(g, slab([[0, -0.05], [0.055, -0.1], [0.065, -0.18], [0.03, -0.17], [0.055, -0.24], [0.01, -0.31], [-0.04, -0.24], [-0.02, -0.22], [-0.06, -0.15], [-0.04, -0.09]], 0.016), main(s));
  add(g, tube([[0, -0.03, 0.012], [0.005, -0.18, 0.012], [0.015, -0.34, 0.012]], 0.008, 5, 3), trim(s));
  motes(g, s, [[0.1, -0.1, 0]]);
  return g;
};
const stamp: Builder = (s) => {
  const g = hang();
  // Perforated edge.
  const pts: [number, number][] = [], W = 0.085, H = 0.1;
  const side = (ax: number, ay: number, bx: number, by: number) => {
    for (let i = 0; i < 8; i++) { const t = i / 8, k = i % 2 ? 0.86 : 1; pts.push([(ax + (bx - ax) * t) * k, (ay + (by - ay) * t) * k]); }
  };
  side(-W, -H, W, -H); side(W, -H, W, H); side(W, H, -W, H); side(-W, H, -W, -H);
  add(g, slab(pts, 0.018), trim(s, 'paper'), [0, -0.14, 0]);
  add(g, box(0.11, 0.135, 0.012), main(s), [0, -0.14, 0.012]);
  add(g, slab([[-0.04, -0.035], [0.04, -0.035], [0.005, 0.045], [-0.012, 0.01]], 0.01), trim(s), [0, -0.14, 0.022]);
  add(g, ball(0.015, 0), lit(0xffd060), [0.025, -0.11, 0.022]);
  motes(g, s, [[0.12, -0.05, 0], [-0.12, -0.2, 0]]);
  return g;
};
export const TRINKET_BUILDERS: Record<TrinketForm, Builder> = {
  bell, key, jar, dice, tooth, compass, spool, whistle, coin, feather, stamp,
};

const flame = (g: ReturnType<typeof group>, y: number, color: number, k = 1) => {
  add(g, cone(0.038 * k, 0.1 * k, 5), lit(color, 1), [0, y + 0.03 * k, 0]);
  add(g, ball(0.035 * k, 0), lit(0xffd880, 1), [0, y - 0.015 * k, 0]);
};
const grub: Builder = (s) => {
  const g = hang();
  add(g, cyl(0.03, 0.095, 0.05, 8), main(s), [0, -0.06, 0]);
  add(g, cyl(0.095, 0.095, 0.15, 8, true), mat(0xd8e8c8, 'plain', { opacity: 0.25, double: true }), [0, -0.16, 0]);
  // A fat curled grub, lit from inside.
  for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.85; add(g, ball(0.048 - i * 0.004, 0), lit(i % 2 ? s.accent : shade(s.accent, 0.85), 0.85), [Math.cos(a) * 0.038, -0.165 + Math.sin(a) * 0.038, 0]); }
  add(g, ball(0.012, 0), flat(dark), [0.055, -0.19, 0.035]);
  add(g, cyl(0.1, 0.085, 0.035, 8), main(s), [0, -0.25, 0]);
  for (const x of [-0.092, 0.092]) add(g, box(0.016, 0.16, 0.016), main(s), [x, -0.16, 0]);
  return g;
};
const hurricane: Builder = (s) => {
  const g = hang();
  add(g, torus(0.075, 0.01, 10, 3, Math.PI), flat(steel), [0, -0.09, 0]);
  add(g, cone(0.08, 0.06, 8), main(s), [0, -0.085, 0]);
  add(g, lathe([[0.045, -0.25], [0.075, -0.18], [0.045, -0.11]], 9), lit(s.accent, 0.9));
  add(g, cyl(0.075, 0.09, 0.055, 9), main(s, 'rust'), [0, -0.275, 0]);
  for (const x of [-0.08, 0.08]) add(g, tube([[x * 0.8, -0.1, 0], [x * 1.15, -0.18, 0], [x, -0.26, 0]], 0.01, 6, 3), main(s));
  add(g, torus(0.07, 0.009, 10, 3), main(s), [0, -0.18, 0], RING);
  return g;
};
const match: Builder = (s) => {
  const g = hang();
  const m = group(g, [0, -0.2, 0], [0, 0, -0.18]);
  add(m, box(0.045, 0.36, 0.045), main(s, 'plank'), [0, -0.02, 0]);
  add(m, ball(0.047, 0), flat(0xa5312b), [0, 0.17, 0], [0, 0, 0], [1, 1.25, 1]);
  flame(m, 0.25, s.accent, 1.3);
  add(m, torus(0.035, 0.014, 8, 3), flat(brass), [0, 0.0, 0], RING);
  return g;
};
const candle: Builder = (s) => {
  const g = hang();
  add(g, cyl(0.095, 0.095, 0.17, 8, true), mat(0xb8d8d0, 'plain', { opacity: 0.25, double: true }), [0, -0.19, 0]);
  // A stumpy wax sentry with a cap and a stick.
  add(g, cyl(0.045, 0.06, 0.12, 7), main(s), [0, -0.21, 0]);
  add(g, ball(0.02, 0), main(s), [0.045, -0.2, 0.025], [0, 0, 0], [1, 1.8, 1]);
  add(g, cyl(0.035, 0.052, 0.03, 7), flat(0x2f4a5a), [0, -0.14, 0]);
  add(g, box(0.014, 0.14, 0.014), flat(wood), [-0.065, -0.19, 0.02], [0, 0, 0.1]);
  flame(g, -0.09, s.accent, 0.85);
  add(g, cyl(0.1, 0.085, 0.035, 8), flat(brass), [0, -0.29, 0]);
  add(g, dome(0.06, 8, 2), flat(brass), [0, -0.045, 0], [0, 0, 0], [1, 0.6, 1]);
  motes(g, s, [[0.12, -0.05, 0], [-0.13, -0.12, 0]]);
  return g;
};
export const LAMP_BUILDERS: Record<LampForm, Builder> = { 'grub-lamp': grub, hurricane, match, 'candle-jar': candle };
