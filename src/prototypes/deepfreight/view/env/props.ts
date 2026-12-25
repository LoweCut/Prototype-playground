/** Things that stand on islands. Each draws at the origin, about its real size in metres. `s` is a seed. */
import type { StagePalette } from '../../data/world';
import type { StageId } from '../../types';
import { CREAM, hash, NAVY } from '../kit';
import { BLINK, type Geo } from './geo';

type Prop = (g: Geo, p: StagePalette, s: number) => void;
const FREIGHT = ['#ac0029', '#008583', '#e69d00', '#5a755a', '#c54400'] as const;
const of = <T>(list: readonly T[], s: number, i = 0): T => list[Math.floor(hash(s, i + 90) * list.length)]!;
const TAU = Math.PI * 2;

const blobTree: Prop = (g, p, s) => {
  const h = 3 + hash(s, 1) * 1.8, lean = (hash(s, 2) - 0.5) * 1.2, leaf = p.leaves[hash(s, 3) < 0.6 ? 0 : 1];
  g.ink(hash(s, 4) < 0.5 ? p.cliff : p.wood).tube([[0, -0.4, 0], [lean * 0.3, h * 0.45, 0], [lean - 1, h, 0.2]], 0.5, 0.24).tube([[lean * 0.3, h * 0.42, 0], [lean + 1.1, h * 0.95, -0.2]], 0.32, 0.2);
  g.ink(leaf).swaying(0.12);
  g.at(lean - 1.1, h + 0.9, 0.2, s, () => g.blob(2.2, 1.6, 2, s)).at(lean + 1.4, h + 0.7, -0.4, s, () => g.blob(1.9, 1.35, 1.7, s + 3));
  if (hash(s, 5) < 0.4) g.ink(p.leaves[1]).at(lean + 0.2, h - 0.3, 1.2, 0, () => g.blob(1.3, 0.85, 1.1, s + 5));
  g.swaying(0);
};
export const pine: Prop = (g, p, s) => {
  const h = 5 + hash(s, 1) * 3;
  g.ink(p.wood).lathe([[0.42, -0.4], [0.3, h * 0.24]], 6);
  g.ink('#445c36').swaying(0.06);
  for (let k = 0; k < 4; k++) {
    const y = h * (0.2 + k * 0.19), r = 1.75 - k * 0.37;
    for (let i = 0; i < 7; i++) {
      // Each skirt is a ring of droopy points.
      const a = (i / 7) * TAU + k * 0.5, b = ((i + 1) / 7) * TAU + k * 0.5, m = (a + b) / 2, top = y + h * 0.3;
      g.tri([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(m) * r * 0.86, y + 0.32, Math.cos(m) * r * 0.86], [0, top, 0]);
      g.tri([Math.sin(m) * r * 0.86, y + 0.32, Math.cos(m) * r * 0.86], [Math.sin(b) * r, y, Math.cos(b) * r], [0, top, 0]);
    }
  }
  g.swaying(0);
};
const mushroom: Prop = (g, _p, s) => {
  for (let i = 0; i < 3; i++) {
    const a = hash(s, i) * TAU, r = i ? 0.8 : 0;
    g.at(Math.sin(a) * r, -0.05, Math.cos(a) * r, 0, () => {
      g.ink(CREAM).lathe([[0.16, 0], [0.13, 0.62]], 6);
      g.ink(hash(s, 9) < 0.5 ? '#008583' : '#ac0029').lathe([[0.62, 0.52], [0.52, 0.8], [0.25, 1]], 8);
    }, 1.3 - i * 0.35);
  }
};
const stump: Prop = (g, p, s) => {
  g.ink(p.wood).lathe([[0.85, -0.2], [0.5, 0.3], [0.45, 0.85]], 7, 0.25, s, false);
  g.ink('#a4663a').at(0, 0.8, 0, 0, () => g.lathe([[0.46, 0], [0.42, 0.06]], 7));
};
const tent: Prop = (g, _p, s) => {
  g.ink(of(['#e69d00', '#c54400', '#5a755a'], s));
  g.quad([-1.2, 0, 1.5], [0, 1.7, 1.3], [0, 1.7, -1.3], [-1.2, 0, -1.5]).quad([1.2, 0, 1.5], [0, 1.7, 1.3], [0, 1.7, -1.3], [1.2, 0, -1.5]).tri([-1.2, 0, -1.5], [1.2, 0, -1.5], [0, 1.7, -1.3]);
  g.ink(NAVY).tri([-0.95, 0, 1.3], [0.95, 0, 1.3], [0, 1.45, 1.1]);
  g.ink(CREAM).tri([-1.2, 0, 1.52], [-0.35, 0, 1.52], [0, 1.72, 1.32]);
  // A cold campfire: someone was here.
  g.ink('#432904').at(0.3, 0, 2.6, 0.5, () => g.box(0.7, 0.14, 0.16)).at(0.3, 0.08, 2.6, 1.8, () => g.box(0.7, 0.14, 0.16));
};
const parcel: Prop = (g, _p, s) => {
  const w = 0.6 + hash(s, 1) * 0.5;
  g.ink('#b48141').box(w * 1.3, w * 0.8, w).ink(CREAM).box(w * 0.22, w * 0.82, w * 1.03);
  g.at(w * 0.95, 0, 0.3, 0.7, () => g.ink('#d5aa73').box(w * 0.7, w * 0.5, w * 0.6).ink('#ac0029').box(w * 0.72, w * 0.52, w * 0.12));
};
/** A freight container, 5 m long, with a number on it. */
const container: Prop = (g, _p, s) => {
  const number = [4, 5, 6].map((i) => Math.floor(hash(s, i) * 10)).join('');
  g.at(0, -0.35, 0, 0, () => {
    g.ink(of(FREIGHT, s)).box(5, 2.2, 2.2);
    for (let i = -4; i <= 4; i++) if (Math.abs(i) > 2) g.at(i * 0.55, 0.15, 0, 0, () => g.box(0.14, 1.9, 2.36));
    g.ink(NAVY);
    for (const x of [-2.5, 2.5]) g.at(x, 0, 0, 0, () => g.box(0.16, 2.3, 2.34));
    g.ink(CREAM).at(0, 0.65, 1.12, 0, () => g.text(number, 1)).at(0, 0.65, -1.12, Math.PI, () => g.text(number, 1));
  }, 1, 0.05, (hash(s, 7) - 0.5) * 0.35);
};
const boulder: Prop = (g, p, s) => { g.ink(p.rock).lathe([[1, -0.3], [0.85, 0.5], [0.45, 1.15], [0, 1.35]], 7, 0.3, s); };
const sign: Prop = (g, _p, s) => {
  g.ink('#6a4420').box(0.14, 1.5, 0.14).at(0, 0.8, 0.08, 0, () => g.box(1.5, 0.75, 0.1), 1, 0, (hash(s, 1) - 0.5) * 0.3);
  g.ink(CREAM).at(0, 0.98, 0.15, 0, () => g.text(of(['14', 'SEA', 'A-1'], s), 0.4));
};

/** Glass bulbs on tall bent stalks. They lean the wrong way for the wind. */
const lampReed: Prop = (g, p, s) => {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + s, h = 2 + hash(s, i) * 2.4, x = Math.sin(a) * 0.5, z = Math.cos(a) * 0.5;
    g.swaying(0.16).ink(p.wood).tube([[x, -0.2, z], [x * 1.6, h * 0.7, z * 1.6], [x * 3, h, z * 3]], 0.09, 0.05, 4);
    g.ink('#9fe8d8', BLINK, 0.9).at(x * 3.1, h - 0.15, z * 3.1, 0, () => g.lathe([[0.02, -0.5], [0.24, -0.28], [0.2, 0.05], [0, 0.16]], 6));
  }
  g.swaying(0);
};
/** A mouth that opens for the post. */
const pitcher: Prop = (g, p, s) => {
  const body = hash(s, 1) < 0.5 ? '#6a4a72' : p.leaves[1];
  g.swaying(0.07).ink(body).lathe([[0.18, -0.2], [0.62, 0.5], [0.5, 1.3], [0.78, 1.75]], 8, 0.08, s, false);
  g.ink('#f6856a').lathe([[0.78, 1.75], [0.92, 1.66], [0.76, 1.6]], 8, 0, s, false).ink(NAVY).at(0, 1.5, 0, 0, () => g.lathe([[0.58, 0], [0, 0.02]], 8));
  g.ink(body).at(0, 1.75, -0.7, 0, () => g.lathe([[0.75, 0], [0.5, 0.16], [0, 0.2]], 8), 1, -0.9).swaying(0);
};
/** Hollow chalk pipes; the wind plays them. */
const flutes: Prop = (g, p, s) => {
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + s, h = 1.2 + hash(s, i) * 2.6;
    g.at(Math.sin(a) * 0.55, -0.2, Math.cos(a) * 0.55, a, () => g.ink(p.rock).lathe([[0.2, 0], [0.26, h]], 6, 0, 1, false).ink(NAVY).at(0, h - 0.14, 0, 0, () => g.lathe([[0.24, 0], [0, 0.01]], 6)), 1, 0.12);
  }
};
const windPine: Prop = (g, p, s) => {
  const h = 3.4 + hash(s, 1) * 1.6;
  g.ink(p.wood).tube([[0, -0.3, 0], [0.5, h * 0.5, 0], [1.6, h, 0]], 0.3, 0.12).swaying(0.12).ink(p.leaves[hash(s, 2) < 0.6 ? 0 : 1]);
  for (let i = 0; i < 4; i++) g.at(0.6 + i * 0.75, h * 0.62 + i * h * 0.13, (hash(s, i) - 0.5) * 0.8, 0, () => g.blob(1.6 - i * 0.2, 0.42, 1, s + i));
  g.swaying(0);
};
export const nest: Prop = (g, p, s) => {
  g.ink(p.wood).lathe([[0.9, -0.1], [1.5, 0.45], [1.15, 0.6], [0.7, 0.25]], 10, 0.2, s);
  for (let i = 0; i < 9; i++) g.at(0, 0.3, 0, i * 0.7 + s, () => g.at(0, 0, 1.25, 0.5, () => g.box(0.09, 0.09, 1.5), 1, (hash(s, i) - 0.5) * 0.6));
  g.ink(CREAM);
  for (let i = 0; i < 3; i++) g.at(Math.sin(i * 2.1) * 0.38, 0.55, Math.cos(i * 2.1) * 0.38, 0, () => g.blob(0.3, 0.42, 0.3, s + i, 0.04));
  // One of them is looking.
  g.ink('#050b15').at(Math.sin(2.1) * 0.38, 0.66, Math.cos(2.1) * 0.38 + 0.28, 0, () => g.blob(0.1, 0.13, 0.05, 1, 0));
};

const burnt: Prop = (g, p, s) => {
  const h = 3 + hash(s, 1) * 2.4;
  g.ink(p.wood).tube([[0, -0.3, 0], [0.2, h * 0.5, 0.1], [-0.2, h, 0]], 0.36, 0.08);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + s, y = h * (0.45 + i * 0.13);
    g.ink(p.wood).tube([[0, y, 0], [Math.sin(a) * 1.1, y + 0.7, Math.cos(a) * 1.1]], 0.12, 0.04, 4);
    if (i % 2) g.ink(p.leaves[0]).swaying(0.1).at(Math.sin(a) * 1.2, y + 0.8, Math.cos(a) * 1.2, 0, () => g.blob(0.8, 0.45, 0.8, s + i)).swaying(0);
  }
};
const columns: Prop = (g, p, s) => {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + s, r = i ? 1.05 : 0, h = 1 + hash(s, i) * 3 * (i ? 0.7 : 1.3);
    g.ink(i % 3 ? p.groundLight : p.rock).at(Math.sin(a) * r, -0.3, Math.cos(a) * r, a, () => g.lathe([[0.6, 0], [0.58, h]], 6));
  }
};
const crystal: Prop = (g, p, s) => {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + s, h = 1 + hash(s, i) * 1.8;
    g.ink(i % 2 ? p.accent : '#a7f0e8', 0, 0.75).at(Math.sin(a) * 0.35, -0.2, Math.cos(a) * 0.35, a, () => g.lathe([[0.16, 0], [0.32, h * 0.7], [0, h]], 5), 1, 0.35);
  }
};
/** Lungs. They came up with the engine room and kept going. */
const bellows: Prop = (g, p, s) => {
  g.ink(p.cliffBase).swaying(0.05);
  for (let k = 0; k < 4; k++) g.at(0, k * 0.55, 0, 0, () => g.lathe([[0.45, 0], [0.95 - k * 0.14, 0.27], [0.42, 0.55]], 8, 0.05, s, k === 3));
  g.ink('#ffb45e', 0, 0.9).at(0, 2.2, 0, 0, () => g.lathe([[0.3, 0], [0.2, 0.1]], 8)).swaying(0);
};
const pipework: Prop = (g, _p, s) => {
  g.ink('#8d7a74').tube([[-1.4, -0.4, 0], [-1.2, 1.7, 0], [0.4, 2.1, 0.2], [1.3, 1.2, 0.3], [1.5, -0.4, 0.4]], 0.34, 0.34, 7);
  g.ink('#c54400').at(-1.2, 0.8, 0, 0, () => g.lathe([[0.5, 0], [0.5, 0.25]], 8)).ink(NAVY).at(0.5, 2, 0.6, s, () => g.lathe([[0.4, 0], [0.4, 0.08]], 8), 1, 1.4);
};

const tendril: Prop = (g, p, s) => {
  const h = 4 + hash(s, 1) * 2;
  g.ink(p.wood).tube([[0, -0.3, 0], [0.5, h * 0.5, 0.2], [0, h, 0]], 0.42, 0.2);
  g.ink(p.leaves[0]).swaying(0.14).at(0, h + 0.1, 0, 0, () => g.blob(1.7, 0.6, 1.7, s));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + s, l = 1.4 + hash(s, i) * 1.8, x = Math.sin(a), z = Math.cos(a);
    g.ink(i % 3 ? p.leaves[0] : '#c98bd8').tri([x * 1.5 - z * 0.2, h + 0.1, z * 1.5 + x * 0.2], [x * 1.5 + z * 0.2, h + 0.1, z * 1.5 - x * 0.2], [x * 2, h - l, z * 2]);
  }
  g.swaying(0);
};
/** A flower that isn't one. */
const watcher: Prop = (g, p, s) => {
  const h = 1.5 + hash(s, 1) * 1.1;
  g.swaying(0.12).ink(p.wood).tube([[0, -0.2, 0], [0.2, h * 0.6, 0], [0, h, 0.1]], 0.12, 0.09, 4);
  g.at(0, h + 0.3, 0.1, s, () => {
    g.ink(p.leaves[0]);
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; g.tri([Math.sin(a - 0.4) * 0.4, Math.cos(a - 0.4) * 0.4, 0], [Math.sin(a + 0.4) * 0.4, Math.cos(a + 0.4) * 0.4, 0], [Math.sin(a) * 1.05, Math.cos(a) * 1.05, -0.1]); }
    g.ink(p.water[3], 0, 0.7).blob(0.46, 0.46, 0.3, 1, 0).ink('#050b15').at(0, 0, 0.26, 0, () => g.blob(0.12, 0.3, 0.08, 1, 0));
  });
  g.swaying(0);
};
const glowcap: Prop = (g, p, s) => {
  for (let i = 0; i < 3; i++) {
    const a = hash(s, i) * TAU, r = i * 0.55;
    g.at(Math.sin(a) * r, -0.05, Math.cos(a) * r, 0, () => {
      g.ink(p.rock).lathe([[0.12, 0], [0.1, 1]], 5).ink(p.leaves[0]).lathe([[0.6, 0.85], [0.4, 1.25], [0, 1.4]], 8);
      g.ink('#9fe8ff', 0, 0.9).at(0, 0.8, 0, 0, () => g.lathe([[0.5, 0], [0.56, 0.05]], 8));
    }, 1.5 - i * 0.4);
  }
};
/** Rock that has let go of the ground. */
const floater: Prop = (g, p, s) => {
  g.swaying(0.35).at(0, 3 + hash(s, 1) * 3, 0, s, () => g.ink(p.rock).lathe([[0, -1.4], [0.7, -0.4], [1, 0.1]], 6, 0.3, s, false).ink(p.groundLight).at(0, 0.1, 0, 0, () => g.lathe([[1, 0], [0.5, 0.2]], 6, 0.3, s))).swaying(0);
};

/** [how often, prop, footprint, only on shore] */
export const SCATTER: Record<StageId, readonly (readonly [number, Prop, number, boolean?])[]> = {
  shallows: [[7, blobTree, 2.4], [4, pine, 1.7], [3, mushroom, 1], [2, stump, 1], [1, tent, 2.2], [1.6, container, 2.8], [2.4, parcel, 1, true], [2, lampReed, 1.2, true], [1.4, pitcher, 0.9], [1, sign, 0.8, true], [1.6, boulder, 1.1]],
  stacks: [[5, windPine, 2.2], [3, flutes, 1.2, true], [2.6, boulder, 1.1], [1.2, nest, 1.6], [1.4, container, 2.8], [1.8, parcel, 1, true], [1.4, pitcher, 0.9], [1.5, stump, 1], [1.2, sign, 0.8, true], [0.8, tent, 2.2]],
  return: [],
  kiln: [[4, burnt, 1.8], [3.4, columns, 1.7], [2.4, crystal, 0.8, true], [2, bellows, 1.1], [2, pipework, 1.8], [1.6, container, 2.8], [1.6, parcel, 1, true], [1, sign, 0.8, true]],
  quiet: [[5, tendril, 2], [3, watcher, 1, true], [3, glowcap, 1.2], [2.4, floater, 1.2], [1.4, container, 2.8], [1.8, parcel, 1, true], [1.4, boulder, 1.1], [0.7, tent, 2.2]],
};
