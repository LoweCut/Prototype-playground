/** Landmarks you can use. Each is drawn at the origin facing +Z, water at y = 0. */
import { CREAM, hash, NAVY } from '../kit';
import { BLINK, type Geo, STRIP } from './geo';
import { hullSection, lantern } from './land';

const TAU = Math.PI * 2;
const RED = '#ac0029', YELLOW = '#e69d00', PLANK = '#6a4420', DARK = '#432904', POST = '#241812';

/** Jetty along -Z with a shop at the end: the origin is where boats tie up. */
export function dock(g: Geo): void {
  const deck = 1.1;
  for (let i = 0; i < 13; i++) g.ink(i % 3 ? PLANK : '#7a5230').at((hash(3, i) - 0.5) * 0.12, deck - 0.12, -0.6 - i * 0.62, 0, () => g.box(2.7, 0.14, 0.54), 1, 0, (hash(5, i) - 0.5) * 0.03);
  g.ink(DARK).at(0.95, deck - 0.34, -4.2, 0, () => g.box(0.2, 0.22, 7.8)).at(-0.95, deck - 0.34, -4.2, 0, () => g.box(0.2, 0.22, 7.8));
  g.ink(POST);
  for (const [x, z, h] of POSTS) g.at(x, -1.6, z, 0.3, () => g.lathe([[0.24, 0], [0.2, h + 1.6]], 6));
  // Platform
  g.ink(DARK).at(0, deck - 0.3, -10.3, 0, () => g.box(6.6, 0.32, 5.4));
  g.ink(POST);
  for (const x of [-3, 3]) for (const z of [-7.9, -12.6]) g.at(x, -1.5, z, 0, () => g.box(0.34, deck + 1.3, 0.34));

  g.at(0, deck, -10.6, 0, () => {
    // Shop: cream boards, red below, yellow roof
    g.ink(CREAM).box(4.6, 2.7, 3.2).ink(RED).at(0, 0, 0, 0, () => g.box(4.72, 0.85, 3.32));
    for (const x of [-2.3, 2.3]) g.at(x, 0, 1.6, 0, () => g.box(0.24, 2.75, 0.24));
    g.ink('#ffb84a', 0, 0.95).at(-0.35, 1.05, 1.62, 0, () => g.box(2.3, 1.3, 0.04)).at(-2.32, 1.3, 0, 0, () => g.box(0.05, 0.8, 1)).at(2.32, 1.3, 0, 0, () => g.box(0.05, 0.8, 1));
    g.ink(DARK).at(-0.35, 0.95, 1.85, 0, () => g.box(2.7, 0.12, 0.6)).at(1.6, 0, 1.63, 0, () => g.box(0.85, 1.95, 0.05));
    g.ink(YELLOW).quad([-2.8, 2.5, 2.2], [2.8, 2.5, 2.2], [2.5, 4.3, 0], [-2.5, 4.3, 0]).quad([-2.8, 2.5, -2.2], [2.8, 2.5, -2.2], [2.5, 4.3, 0], [-2.5, 4.3, 0]);
    g.ink(CREAM).tri([-2.4, 2.6, 1.7], [-2.4, 2.6, -1.7], [-2.3, 4.2, 0]).tri([2.4, 2.6, 1.7], [2.4, 2.6, -1.7], [2.3, 4.2, 0]);
    // Awning stripes
    for (let i = 0; i < 6; i++) g.ink(i % 2 ? CREAM : RED).at(-1.6 + i * 0.5, 2.42, 1.62, 0, () => g.quad([-0.25, 0, 0], [0.25, 0, 0], [0.25, -0.32, 0.75], [-0.25, -0.32, 0.75]).tri([-0.25, -0.32, 0.75], [0.25, -0.32, 0.75], [0, -0.58, 0.75]));
    g.ink('#7d4b36').at(1.5, 3.2, -0.9, 0, () => g.box(0.6, 1.7, 0.6)).ink(NAVY).at(1.5, 4.9, -0.9, 0, () => g.box(0.75, 0.15, 0.75));
    // Fish-shaped sign on the ridge
    g.ink(RED).at(-0.6, 4.75, 0.05, 0, () => g.blob(1.1, 0.5, 0.12, 2, 0.05).tri([0.9, 0, 0], [1.75, 0.55, 0], [1.75, -0.55, 0])).ink(CREAM).at(-1.2, 4.87, 0.2, 0, () => g.blob(0.13, 0.13, 0.05, 1, 0));
    keeper(g);
  });

  lantern(g, 1.35, 0, -0.9, 3.1, 0, true);
  lantern(g, -1.35, 0, -6.2, 3.3, 0, true);
  g.ink(DARK).at(3, deck, -8.2, 0, () => g.box(0.14, 5.6, 0.14));
  g.swaying(0.14).ink(RED).tri([3.05, 6.6, -8.2], [3.05, 5.4, -8.2], [5.1, 6, -8.4]).swaying(0);
  // Crates, a barrel, a coil of rope
  g.at(-2.4, deck, -8.3, 0.3, () => g.ink('#b48141').box(0.95, 0.8, 0.8).ink(CREAM).box(0.18, 0.82, 0.84)).at(-2.3, deck + 0.8, -8.35, 0.8, () => g.ink('#d5aa73').box(0.6, 0.5, 0.6));
  g.ink('#008583').at(2.1, deck, -8.4, 0, () => g.lathe([[0.36, 0], [0.45, 0.45], [0.36, 0.95]], 8)).ink('#d5aa73').at(-0.8, deck, -1.1, 0, () => g.lathe([[0.36, 0], [0.4, 0.12], [0.3, 0.2]], 8));
}
/** x, z and height of the jetty's posts; the foam needs them too. */
export const POSTS: readonly (readonly [number, number, number])[] = [[1.35, -0.9, 1.2], [-1.35, -0.9, 1.7], [1.35, -3.6, 1.5], [-1.35, -3.6, 1.35], [1.35, -6.2, 1.5], [-1.35, -6.2, 1.2]];

/** The shopkeeper: a very large vole with very small glasses. */
function keeper(g: Geo): void {
  g.swaying(0.035).at(-0.35, 1, 1.75, 0, () => {
    g.ink('#6a4420').blob(0.62, 0.62, 0.42, 4, 0.05).at(0, 0.72, 0.1, 0, () => g.blob(0.6, 0.5, 0.45, 5, 0.05));
    for (const x of [-0.42, 0.42]) g.at(x, 1.1, 0, 0, () => g.blob(0.2, 0.2, 0.08, 2, 0));
    g.ink('#d5aa73').at(0, 0.6, 0.46, 0, () => g.blob(0.26, 0.17, 0.16, 6, 0));
    for (const x of [-0.24, 0.24]) g.ink(CREAM).at(x, 0.82, 0.5, 0, () => g.blob(0.15, 0.15, 0.05, 1, 0)).ink(NAVY).at(x, 0.8, 0.55, 0, () => g.blob(0.08, 0.1, 0.04, 1, 0));
    g.ink(NAVY).at(0, 0.7, 0.62, 0, () => g.box(0.12, 0.07, 0.04));
  }).swaying(0);
}

/** A half-collapsed canopy still tugging at its lines. */
function canopy(g: Geo, x: number, y: number, z: number, size: number, colors: readonly [string, string]): void {
  const n = 10;
  g.swaying(0.3).at(x, y, z, 0.4, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2;
      const p = (q: number, r: number, h: number): [number, number, number] => [Math.sin(q) * r, h, Math.cos(q) * r];
      g.ink(colors[i % 2]!).quad(p(a, 1.9, 0), p(b, 1.9, 0), p(b, 1.45, 0.85), p(a, 1.45, 0.85)).tri(p(a, 1.45, 0.85), p(b, 1.45, 0.85), [0, 1.3, 0]).tri(p(a, 1.9, 0), p(b, 1.9, 0), p(m, 1.75, -0.35));
    }
  }, size, 0.25, 0.3).swaying(0.1);
  g.ink(CREAM);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.5, tx = x + Math.sin(a) * 1.7 * size, tz = z + Math.cos(a) * 1.7 * size;
    g.quad([-0.03, 1.2, 0], [0.03, 1.2, 0], [tx + 0.03, y, tz], [tx - 0.03, y, tz]);
  }
  g.swaying(0);
}

export function pod(g: Geo, open: boolean): void {
  g.at(0, 0, 0, 0, () => {
    g.ink(CREAM).lathe([[0.7, -0.7], [1.05, -0.3], [1.05, 0.45]], 9, 0.06, 2).ink('#c54400').lathe([[1.12, -0.05], [1.12, 0.2]], 9);
    g.ink(NAVY).at(0, 0.12, 1.02, 0, () => g.text(open ? '00' : '14', 0.42));
    if (open) {
      g.ink(NAVY).at(0, 0.4, 0, 0, () => g.lathe([[0.9, 0], [0, -0.2]], 9));
      g.ink('#c54400').at(0, 0.5, -1, 0, () => g.lathe([[1.05, 0], [0.9, 0.35], [0.3, 0.7]], 9, 0.05, 2), 1, -1.9);
      return;
    }
    g.ink('#c54400').lathe([[1.05, 0.45], [0.85, 0.85], [0.3, 1.2]], 9, 0.08, 2).ink(POST).at(0, 1.1, 0, 0, () => g.box(0.1, 0.55, 0.1)).ink('#fff2c4', BLINK, 1).at(0, 1.6, 0, 0, () => g.lathe([[0.2, 0], [0.24, 0.2], [0.12, 0.4]], 6));
  }, 1.15, 0.08, 0.14);
  if (!open) canopy(g, -1.4, 3.6, -0.7, 1, [CREAM, '#c54400']);
}
export function bigpod(g: Geo, open: boolean): void {
  g.at(0, -0.7, 0, 0, () => {
    g.ink('#008583').box(4.4, 2.1, 2.3);
    for (const x of [-2, -1.6, 1.6, 2]) g.at(x, 0.1, 0, 0, () => g.box(0.16, 1.9, 2.46));
    g.ink(NAVY).box(4.6, 0.2, 2.5);
    g.ink(CREAM).at(0, 1, 1.17, 0, () => g.text('707', 0.85)).at(0, 1, -1.17, Math.PI, () => g.text('707', 0.85));
    g.ink('#f6856a');
    for (const x of [-2.2, 2.2]) for (const z of [-1.2, 1.2]) g.at(x, 0.35, z, 0, () => g.blob(0.5, 0.45, 0.45, x + z, 0.05));
    if (open) {
      g.ink(NAVY).at(0, 2.11, 0, 0, () => g.box(4, 0.03, 1.9)).ink('#006a68').at(0, 2.1, -1.1, 0, () => g.box(4.3, 0.12, 2.1), 1, -1.25);
      return;
    }
    g.ink('#006a68').at(0, 2.1, 0, 0, () => g.box(4.4, 0.16, 2.3));
    for (const x of [-1.8, 1.8]) g.ink('#fff2c4', BLINK, 1).at(x, 2.25, 0.8, 0, () => g.box(0.3, 0.36, 0.3));
  }, 1, 0.05, 0.1);
  if (!open) { canopy(g, -2, 4.4, -0.8, 1.15, [CREAM, '#e69d00']); canopy(g, 1.9, 5.3, -0.4, 1, ['#e69d00', CREAM]); }
}
/** A broken-off section with its mast still up. */
export function sunk(g: Geo, open: boolean): void {
  g.at(0, -0.5, 0, 0.5, () => hullSection(g, 2.6, 2.3, 4.2));
  g.at(0.6, -0.6, -0.4, 0, () => {
    g.ink('#3a3438').lathe([[0.18, 0], [0.09, 7]], 5).at(0, 4.7, 0, 0.3, () => g.box(2.6, 0.12, 0.12)).at(0, 3.7, 0, 0.3, () => g.box(1.7, 0.1, 0.1));
    if (open) return;
    g.swaying(0.12).ink(RED).tri([0.05, 6.9, 0], [0.05, 6, 0], [1.6, 6.4, 0.1]).swaying(0).ink('#fff2c4', BLINK, 1).at(0, 7, 0, 0, () => g.lathe([[0.17, 0], [0.2, 0.2], [0, 0.4]], 6));
  }, 1, 0.12, -0.24);
}
/** A stone hand holding a pearl out to you. Take it and the fingers close. */
export function shrine(g: Geo, open: boolean): void {
  const stone = '#b8aeb4', dark = '#8a7f8c';
  g.ink(dark).lathe([[2.6, -1.2], [2.2, 0.4], [1.3, 0.9]], 9, 0.14, 3).ink(stone).lathe([[0.95, 0.6], [0.7, 2.2], [1.25, 3.1], [1.1, 3.5]], 8, 0.06, 5);
  const curl = open ? 1 : 0.25;
  for (let i = 0; i < 5; i++) {
    // Four fingers behind, and a thumb.
    const a = i === 4 ? 1.35 : Math.PI + (i - 1.5) * 0.52, x = Math.sin(a), z = Math.cos(a), long = i === 4 ? 0.75 : 1 + (i % 3 ? 0.15 : 0);
    const reach = (r: number, y: number) => [x * r, y, z * r] as const;
    g.ink(i === 4 ? dark : stone).tube([reach(0.95, 3.1), reach(1.65, 3.7), reach(1.75 - curl * 0.5, 3.7 + 1.2 * long), reach(1.35 - curl * 1.2, 3.7 + 1.95 * long)], 0.36, 0.17, 6);
  }
  for (let i = 0; i < 5; i++) g.ink(CREAM).at(Math.sin(i * 1.3) * 1.75, 0.62, Math.cos(i * 1.3) * 1.75, 0, () => g.lathe([[0.1, 0], [0.1, 0.35 + hash(2, i) * 0.4]], 5)).ink('#ffd866', 0, open ? 0 : 1).at(Math.sin(i * 1.3) * 1.75, 1.05 + hash(2, i) * 0.3, Math.cos(i * 1.3) * 1.75, 0, () => g.lathe([[0.07, 0], [0, 0.22]], 4));
  if (!open) g.ink('#f4e8ff', 0, 1).at(0, 4.35, 0.15, 0, () => g.blob(0.82, 0.82, 0.82, 1, 0)).ink('#ffffff', 0, 1).at(-0.25, 4.75, 0.72, 0, () => g.blob(0.16, 0.16, 0.08, 1, 0));
}

export const RING = { radius: 10.5, height: 7, parts: 28 };
/** One length of the orbital ring, along X, outward +Y, with a light strip on each face. */
export function ringPart(g: Geo): void {
  const w = ((TAU * RING.radius) / RING.parts) * 0.98;
  g.at(0, -1, 0, 0, () => {
    // Dark plates on a pale core, so the outline holds up in fog.
    g.ink('#4d5870').box(w * 0.94, 2, 1.7, 1.12).ink(CREAM).at(0, 1.7, 0, 0, () => g.box(w * 0.5, 0.7, 2.1)).ink(NAVY).at(0, 0.1, 0, 0, () => g.box(w * 0.14, 1.95, 1.84));
    g.ink('#ffd866', STRIP).at(0, 0.62, 0, 0, () => g.box(w * 0.74, 0.6, 1.9)).at(0, -0.06, 0, 0, () => g.box(w * 0.7, 0.1, 0.8));
  });
}
/** Its footings: two broken clamps in the water. */
export function ringFeet(g: Geo): void {
  for (const s of [-1, 1]) g.at(s * 7.9, 0, 0, 0, () => {
    g.ink('#8d8a92').box(3.4, 1.5, 3.6, 0.75).ink(NAVY).at(0, 1.4, 0, 0, () => g.box(2.2, 0.3, 2.5)).ink('#c54400').at(s * 1.2, 1, 1.4, 0, () => g.box(0.5, 1.6, 0.5));
    g.ink('#6a5552').tube([[s * 1.3, 0.3, 1.2], [s * 2.6, 0.8, 1.8], [s * 3.8, -0.6, 2.4]], 0.2);
    lantern(g, s * 1.2, 0, -1.4, 2.8);
  });
}
