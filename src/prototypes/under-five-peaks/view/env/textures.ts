/**
 * Every ground, wall and block texture, made at start-up. Each is painted as a height field at twice the size, lit from
 * the upper left like a photograph, shrunk to 16 texels a tile and crushed to a handful of dull colours with dither.
 * A texture covers 8×4 or 4×4 tiles and repeats, so rock runs on from tile to tile instead of stamping one square.
 * Texel alpha: 255 solid, 0 cut out, 128-250 lights itself (lower = brighter), 251-254 twinkles now and then (ore).
 */
import * as THREE from 'three';
import { T, W } from '../../ids';
import { rgb, type RGB } from '../kit';
import { bayer, cells, clamp01, fbm, noise, smooth, vein } from './noise';

export const TEXELS = 16;
const SIZE_W = 1024, SIZE_H = 768, S = 2;

/** Where a texture sits in the atlas, in texels, and its size in tiles. */
export interface Block { x: number; y: number; w: number; h: number }
interface Photo {
  w?: number; h?: number;
  /** Dark to light. */ ramp: string[];
  height: (x: number, y: number) => number;
  /** How hard the light rakes across it. */ bump?: number;
  /** How much height itself brightens. */ lift?: number;
  base?: number; grain?: number;
  /** Something else lying in or on it: rust, moss, ore. mask 0-1. */
  over?: { ramp: string[]; mask: (x: number, y: number) => number; lift?: number };
  /** 0-1 self light. */ glow?: (x: number, y: number) => number;
  /** Ore: the brightest bits of `over` glint. */ twinkle?: boolean;
}

const EARTH = ['#211814', '#33261f', '#46372c', '#5e4a3a', '#6e5946', '#847058'];
const ROCK = ['#16191b', '#262a2b', '#393e3e', '#4e5451', '#656a63', '#7e8178'];
const LOESS = ['#38261a', '#573a26', '#7a5434', '#946b41', '#a9834f', '#c09c68'];
const SANDST = ['#33201a', '#54301f', '#73452d', '#8f6040', '#a97d54', '#c4a077'];
const SILK = ['#17121b', '#271e2c', '#3a2d40', '#4e3e55', '#625069', '#7f6c84'];
const BASALT = ['#0c0b0f', '#17161b', '#242228', '#323036', '#444148', '#5b565a'];
const TEMPLE = ['#1d1f1f', '#30332f', '#474a42', '#605f52', '#7a7766', '#969079'];
const SNOW = ['#66748a', '#8290a4', '#9fadbd', '#b9c4cf', '#ced5dc', '#e0e4e6'];
const SAND = ['#5e4931', '#7d6442', '#9a8058', '#b1976c', '#c3ac82', '#d3c09a'];
const WOOD = ['#1e1512', '#33241b', '#4a3526', '#614735', '#785b43', '#907256'];
const MOSS = ['#1f2618', '#323b24', '#475232', '#5d6b46', '#74805a'];
const RUST = ['#3a1f17', '#5a2f20', '#7e4a30', '#9a6240'];

/** Broken rock: big slabs split by dark cracks, rough on top. */
const slabs = (x: number, y: number, w: number, h: number, sx: number, sy: number, seed: number): number => {
  const j = fbm(x * 2, y * 2, w * 2, h * 2, 3, seed + 5) - 0.5, c = cells(x * sx + j * 0.8, y * sy + j * 0.8, w * sx, h * sy, seed);
  return smooth(0.02, 0.16, c.d2 - c.d1) * (0.45 + c.id * 0.35) + fbm(x * 3, y * 3, w * 3, h * 3, 4, seed + 9) * 0.4;
};
const pebbles = (x: number, y: number, w: number, h: number, k: number, seed: number, share: number): number => { const c = cells(x * k, y * k, w * k, h * k, seed); return c.id < share ? smooth(0.42, 0.12, c.d1) : 0; };
/** Lumps of ore sitting in rock. */
const nuggets = (seed: number, share = 0.62, k = 2) => (x: number, y: number): number => {
  const j = noise(x * 5, y * 5, 20, 20, seed) * 0.35, c = cells(x * k + j, y * k + j, 4 * k, 4 * k, seed, 0.6); return c.id < share ? smooth(0.44, 0.2, c.d1 + j * 0.25) : 0;
};
const strata = (x: number, y: number, w: number, h: number, n: number, seed: number): number => { const b = y * n + (fbm(x * 0.5, y, w / 2, h, 3, seed) - 0.5) * 2.2; return noise(0, b, 1, h * n, seed + 3); };
const mossy = (w: number, h: number, seed: number, much: number) => (x: number, y: number): number => smooth(1 - much, 1.05 - much, fbm(x, y, w, h, 4, seed) + 0.12 * noise(x * 8, y * 8, w * 8, h * 8, seed));

const P: Record<string, Photo> = {
  dirt: { w: 8, ramp: EARTH, bump: 2.4, lift: 0.5, height: (x, y) => fbm(x * 2, y * 2, 16, 8, 5, 1) * 0.75 + pebbles(x, y, 8, 4, 2, 7, 0.3) * 0.42 + pebbles(x, y, 8, 4, 5, 12, 0.35) * 0.14 - vein(x, y, 8, 4, 77, 0.03) * 0.12, over: { ramp: ['#40392f', '#5d574b', '#7b7466'], mask: (x, y) => pebbles(x, y, 8, 4, 2, 7, 0.16) > 0.55 ? 1 : 0 } },
  grasstop: { ramp: MOSS, bump: 1.8, lift: 0.9, height: (x, y) => fbm(x * 4, y * 4, 16, 16, 4, 21), over: { ramp: ['#6b3f27', '#8a532f', '#a8653a'], mask: (x, y) => pebbles(x, y, 4, 4, 5, 25, 0.22) > 0.4 ? 1 : 0 } },
  snow: { w: 8, ramp: SNOW, bump: 1.3, lift: 0.3, base: 0.66, grain: 0.1, height: (x, y) => fbm(x, y * 2, 8, 8, 4, 31) * 1.1 + strata(x, y, 8, 4, 2, 34) * 0.12, over: { ramp: ['#4d5563', '#677080', '#828b99'], mask: (x, y) => pebbles(x, y, 8, 4, 2, 38, 0.1) } },
  snowtop: { ramp: SNOW, bump: 0.9, base: 0.8, lift: 0.3, height: (x, y) => fbm(x, y, 4, 4, 4, 36) },
  stone: { w: 8, ramp: ROCK, bump: 1.8, lift: 0.6, height: (x, y) => slabs(x, y, 8, 4, 0.75, 1.25, 44) - vein(x, y, 8, 4, 48, 0.02) * 0.16, over: { ramp: MOSS, mask: mossy(8, 4, 52, 0.35) } },
  clay: { ramp: ['#2c1712', '#4a261d', '#67382b', '#80493a', '#96604c'], bump: 1.4, lift: 0.5, height: (x, y) => fbm(x, y * 3, 4, 12, 4, 61) + strata(x, y, 4, 4, 3, 63) * 0.3 - vein(x, y * 2, 4, 8, 66, 0.03) * 0.2 },
  sand: { w: 8, ramp: SAND, bump: 1.2, base: 0.58, grain: 0.16, height: (x, y) => fbm(x, y * 3, 8, 12, 4, 71) + Math.sin((y * 3 + fbm(x, y, 8, 4, 2, 73) * 3) * Math.PI * 2) * 0.09 },
  loess: { w: 8, ramp: LOESS, bump: 1.8, lift: 0.45, height: (x, y) => strata(x, y, 8, 4, 2, 81) * 0.5 + fbm(x * 3, y, 24, 4, 4, 84) * 0.55 - vein(x * 1.5, y * 0.5, 12, 2, 87, 0.025) * 0.3, over: { ramp: ['#857355', '#a89876', '#cfc0a0'], mask: (x, y) => pebbles(x, y, 8, 4, 2, 89, 0.08) } },
  sandstone: { w: 8, ramp: SANDST, bump: 2, lift: 0.55, height: (x, y) => strata(x, y, 8, 4, 4, 91) * 0.7 + fbm(x * 2, y * 4, 16, 16, 4, 95) * 0.35 - vein(x, y, 8, 4, 97, 0.02) * 0.25 },
  silkstone: { w: 8, ramp: SILK, bump: 1.8, lift: 0.5, height: (x, y) => slabs(x, y, 8, 4, 0.75, 0.75, 104) * 0.8 + fbm(x * 6, y, 48, 4, 3, 107) * 0.25, over: { ramp: ['#7b6e80', '#9d919c', '#bdb2b4'], mask: (x, y) => vein(x * 1.5 + y, y - x * 0.5 + 40, 256, 256, 111, 0.012) > 0.35 ? 1 : 0 } },
  basalt: { w: 8, ramp: BASALT, bump: 2, lift: 0.55, height: (x, y) => { const c = cells(x * 1.5 + noise(x, y * 2, 8, 8, 2) * 0.2, y * 0.5, 12, 2, 121, 0.55); return smooth(0.02, 0.13, c.d2 - c.d1) * (0.4 + c.id * 0.4) + fbm(x * 3, y * 3, 24, 12, 4, 124) * 0.35; }, over: { ramp: ['#1c1114', '#30191b', '#492322', '#5e2f2a'], mask: mossy(8, 4, 128, 0.32) } },
  temple: { ramp: TEMPLE, bump: 2, lift: 0.4, height: (x, y) => masonry(x, y, 1, 1, 141) + fbm(x * 3, y * 3, 12, 12, 4, 144) * 0.4, over: { ramp: ['#38211c', '#57302a', '#6f3d34', '#85503f'], mask: (x, y) => smooth(0.57, 0.68, fbm(x, y, 4, 4, 4, 148)) * (((x % 1) + 1) % 1 > 0.08 ? 1 : 0) } },
  brick: { ramp: ['#1f1b1b', '#38302e', '#514441', '#6b5a53', '#836f64'], bump: 1.8, lift: 0.5, height: (x, y) => masonry(x, y, 1, 2, 151) + fbm(x * 4, y * 4, 16, 16, 3, 153) * 0.3 },
  bedrock: { ramp: ['#060608', '#0d0d11', '#15151a', '#1f1e24'], bump: 1.6, height: (x, y) => slabs(x, y, 4, 4, 1, 1, 163) },
  bone: { ramp: ['#4c3f30', '#6f6048', '#958565', '#b8a983', '#cfc0a0'], bump: 2, lift: 0.6, height: (x, y) => { const c = cells(x * 2, y * 2 + noise(x * 2, y, 8, 4, 172), 8, 8, 171); return smooth(0, 0.2, c.d2 - c.d1) * 0.8 - (c.d1 < 0.14 && c.id > 0.45 ? 0.6 : 0) + fbm(x * 5, y * 5, 20, 20, 2, 174) * 0.2; } },
  ice: { ramp: ['#3f5a70', '#587890', '#7898aa', '#9db8c4', '#c6d8dc'], bump: 1, base: 0.5, height: (x, y) => fbm(x + y, y, 4, 4, 3, 181) + (vein(x, y, 4, 4, 183, 0.03) > 0.4 ? 0.35 : 0) },
  planks: { ramp: WOOD, bump: 1.8, lift: 0.4, height: (x, y) => { const b = Math.floor(y * 2), end = (((x + (b * 1.7)) % 2) + 2) % 2, gap = Math.min(1, (((y * 2) % 1 + 1) % 1) * 7, end * 12); return gap * 0.5 + noise(b, 3, 8, 8, 190) * 0.25 + fbm(x, y * 8, 4, 32, 4, 192 + b % 8) * 0.55 - (Math.abs(end - 0.14) < 0.05 && Math.abs(((y * 2 % 1) + 1) % 1 - 0.55) < 0.12 ? 0.4 : 0); } },
  bamboo: { ramp: ['#29281a', '#454429', '#63633a', '#7d8a55', '#98a06a', '#b0b584'], bump: 1, lift: 1, base: 0.42, height: (x, y) => { const p = ((x * 4 % 1) + 1) % 1, i = Math.floor(x * 4), n = (((y + noise(i, 1, 16, 8, 201) * 2) % 1) + 1) % 1; return Math.sin(p * Math.PI) * 0.7 + (n < 0.07 ? 0.25 : n < 0.14 ? -0.35 : 0) + noise(i, 5, 16, 8, 204) * 0.2 + fbm(x * 8, y * 2, 32, 8, 2, 206) * 0.2; } },
  rooftile: { ramp: ['#101a20', '#1d2b30', '#2d4043', '#405654', '#587069'], bump: 1.4, lift: 0.9, height: (x, y) => { const p = ((x * 3 % 1) + 1) % 1, r = ((y * 2 % 1) + 1) % 1; return Math.sin(p * Math.PI) * 0.6 + r * -0.35 + (r > 0.9 ? -0.3 : 0) + fbm(x * 3, y * 3, 12, 12, 3, 213) * 0.4; } },
  bronze: { ramp: ROCK, bump: 2, lift: 0.5, height: (x, y) => slabs(x, y, 4, 4, 0.75, 1.25, 44) * 0.7 + nuggets(221)(x, y) * 0.6, over: { ramp: ['#24433d', '#3f7d6e', '#a06a3c', '#d79a5e'], mask: (x, y) => nuggets(221)(x, y) > 0.3 ? 1 : 0, lift: 0.15 }, twinkle: true },
  sunore: { ramp: SANDST, bump: 2, lift: 0.5, height: (x, y) => strata(x, y, 4, 4, 4, 91) * 0.5 + fbm(x * 2, y * 2, 8, 8, 3, 7) * 0.3 + nuggets(231)(x, y) * 0.7, over: { ramp: ['#7a5220', '#a97a2c', '#d9a441', '#f2d27c'], mask: (x, y) => nuggets(231)(x, y) > 0.3 ? 1 : 0, lift: 0.2 }, twinkle: true },
  jade: { ramp: SILK, bump: 2, lift: 0.5, height: (x, y) => slabs(x, y, 4, 4, 0.75, 0.75, 104) * 0.7 + nuggets(241)(x, y) * 0.7, over: { ramp: ['#1e4a3c', '#357a60', '#5fae88', '#a8dcb8'], mask: (x, y) => nuggets(241)(x, y) > 0.28 ? 1 : 0, lift: 0.15 }, twinkle: true },
  ember: { ramp: BASALT, bump: 2, lift: 0.5, height: (x, y) => slabs(x, y, 4, 4, 1, 1, 251), over: { ramp: ['#7c2d28', '#b8431f', '#ff8a3c', '#ffc878'], mask: (x, y) => { const c = cells(x + (fbm(x * 2, y * 2, 8, 8, 3, 256) - 0.5) * 0.8, y + (fbm(x * 2, y * 2, 8, 8, 3, 256) - 0.5) * 0.8, 4, 4, 251); return smooth(0.14, 0.05, c.d2 - c.d1); }, lift: 0.3 }, glow: () => 0.8 },
  glowcap: { ramp: SILK, bump: 2, lift: 0.5, height: (x, y) => slabs(x, y, 4, 4, 0.75, 0.75, 104) * 0.6 + nuggets(261, 0.42, 3)(x, y) * 0.8, over: { ramp: ['#4c4a86', '#6f6fb4', '#8fb8a8', '#c8e8b8'], mask: (x, y) => nuggets(261, 0.42, 3)(x, y) > 0.25 ? 1 : 0, lift: 0.2 }, glow: () => 0.65 },
  // cut faces seen from above and the undersides use the same textures; these are the back walls
  wdirt: { w: 8, ramp: ['#120e0d', '#1b1513', '#271f1b', '#332923', '#40352c'], bump: 1.5, height: (x, y) => fbm(x, y, 8, 4, 5, 301) + pebbles(x, y, 8, 4, 1, 303, 0.4) * 0.35 - vein(x * 0.5, y, 4, 4, 305, 0.02) * 0.2 },
  wstone: { w: 8, ramp: ['#0f1112', '#181b1c', '#232728', '#2f3432', '#3d423e'], bump: 1.4, height: (x, y) => slabs(x, y, 8, 4, 0.5, 0.5, 311) },
  wloess: { w: 8, ramp: ['#1a120d', '#291c13', '#3b291b', '#4e3825', '#624a31'], bump: 1.4, height: (x, y) => strata(x, y, 8, 4, 2, 321) * 0.7 + fbm(x * 2, y, 16, 4, 4, 323) * 0.5 },
  wsilk: { w: 8, ramp: ['#0e0b11', '#17121b', '#221a27', '#2e2434', '#3d3143'], bump: 1.4, height: (x, y) => slabs(x, y, 8, 4, 0.5, 0.25, 331) * 0.7 + fbm(x * 4, y * 0.5, 32, 2, 3, 334) * 0.35 },
  wbasalt: { w: 8, ramp: ['#09080b', '#110f13', '#1a171b', '#241f23', '#302829'], bump: 1.5, height: (x, y) => { const c = cells(x, y * 0.25, 8, 1, 341, 0.5); return smooth(0.02, 0.1, c.d2 - c.d1) * 0.6 + fbm(x * 2, y * 2, 16, 8, 4, 343) * 0.4; } },
  wtemple: { ramp: ['#141514', '#1f211e', '#2d2e29', '#3b3b33', '#4b493e'], bump: 1.5, height: (x, y) => masonry(x, y, 0.5, 1, 351) + fbm(x * 2, y * 2, 8, 8, 4, 353) * 0.5, over: { ramp: ['#2e1614', '#45201c', '#582a24'], mask: (x, y) => smooth(0.6, 0.66, fbm(x, y, 4, 4, 4, 355)) } },
  wplanks: { ramp: ['#130e0c', '#1f1612', '#2d2019', '#3b2b21', '#4a382b'], bump: 1.6, height: (x, y) => { const b = Math.floor(x * 2); return Math.min(1, (((x * 2) % 1 + 1) % 1) * 6) * 0.5 + noise(b, 9, 8, 8, 360) * 0.3 + fbm(x * 8, y, 32, 4, 4, 362 + b % 8) * 0.5; } },
  wbamboo: { ramp: ['#17160f', '#25241a', '#353324', '#474531', '#5a573f'], bump: 0.9, lift: 0.8, height: (x, y) => { const p = ((x * 4 % 1) + 1) % 1; return Math.sin(p * Math.PI) * 0.6 + (((y * 1 + Math.floor(x * 4) * 0.37) % 1 + 1) % 1 < 0.08 ? 0.25 : 0) + fbm(x * 8, y * 2, 32, 8, 2, 371) * 0.4; } },
  wbrick: { ramp: ['#141213', '#201c1c', '#2d2726', '#3a3230', '#48403b'], bump: 1.6, height: (x, y) => masonry(x, y, 1, 2, 381) + fbm(x * 3, y * 3, 12, 12, 3, 383) * 0.4 },
};
/** Coursed blocks with dark joints, corners knocked off. */
function masonry(x: number, y: number, nx: number, ny: number, seed: number): number {
  const row = Math.floor(y * ny), bx = x * nx + (row & 1) * 0.5, col = Math.floor(bx), fx = bx - col, fy = y * ny - row, w = (fbm(x * 4, y * 4, 16, 16, 2, seed) - 0.5) * 0.09;
  const edge = Math.min(fx / nx, (1 - fx) / nx, fy / ny, (1 - fy) / ny) + w; return smooth(0.02, 0.1, edge) * (0.5 + noise(((col % 4) + 4) % 4, ((row % 8) + 8) % 8, 16, 16, seed + 4) * 0.3);
}

/** Cut-out strips, 4 tiles long and 1 high (y up): what hangs over an edge, what stands on it, cracks and webs. */
type Strip = (x: number, y: number, put: (c: string, glow?: number) => void) => void;
const lip = (x: number, seed: number, a: number, b: number): number => a + fbm(x / 4, 0, 16, 1, 3, seed) * b;   // how far it hangs, texels
const shade = (cs: string[], v: number, x: number, y: number): string => cs[Math.max(0, Math.min(cs.length - 1, Math.floor(clamp01(v) * cs.length + bayer(x, y))))]!;
const tuft = (cs: string[], seed: number, tall: number, share: number): Strip => (x, y, put) => {
  for (let i = -3; i <= 3; i++) { const at = (((x + i) % 64) + 64) % 64, r = noise(at * 0.99 + 0.5, 7, 64, 16, seed); if (r > share * 0.62) continue; const h = tall * (0.35 + r), lean = (noise(at + 0.3, 3, 64, 8, seed + 2) - 0.5) * 6; if (y > h) continue; if (Math.abs(lean * (y / tall) ** 1.6 + i) < 0.55) put(shade(cs, 0.2 + (y / h) * 0.75, x, y)); }
};
const hang = (cs: string[], seed: number, a: number, b: number, cut = 0): Strip => (x, y, put) => { const l = lip(x, seed, a, b), d = 16 - y; if (d <= l && (cut === 0 || noise(x / 3, 5, 24, 8, seed + 8) > cut)) put(shade(cs, 0.95 - (d / l) * 0.75 + (noise(x / 2, y / 2, 32, 8, seed) - 0.5) * 0.4, x, y)); };
const strands = (cs: string[], seed: number, share: number, long: number): Strip => (x, y, put) => { for (let i = -2; i <= 2; i++) { const at = (((x + i) % 64) + 64) % 64, r = noise(at + 0.5, 2, 64, 8, seed); if (r > share) continue; const len = long * (0.4 + noise(at + 0.5, 6, 64, 8, seed + 5)), d = 15 - y; if (d < len && Math.round(Math.sin(d * 0.5 + at) * (d / 7)) === i) put(shade(cs, 0.8 - d / len * 0.7, x, y)); } };
const crack = (n: number): Strip => (x, y, put) => {
  const k = Math.floor(x / 16), px = (x % 16) - 7.5, py = y - 7.5, a = Math.atan2(py, px) + Math.hypot(px, py) * 0.13 * (k % 2 ? 1 : -1), d = Math.hypot(px, py), arms = 3 + n * 2, w = Math.abs(((a / (Math.PI * 2)) * arms + noise(px / 3 + 9, py / 3 + 9, 32, 32, k + 5) * 0.9 + k * 0.3) % 1 + 1) % 1;
  if (d < 3 + n * 2.6 && Math.abs(w - 0.5) * d * 6.28 / arms < 0.62) put(n > 1 && d < n * 1.4 ? '#050507' : '#120f10'); else if (n > 0 && d < 2 + n * 2.2 && Math.abs(w - 0.62) * d * 6.28 / arms < 0.5) put('#8d8578');
};
const S_: Record<string, Strip> = {
  grass: (x, y, put) => { hang(['#2b3320', '#3f4a2c', '#5d6b46', '#747f55'], 401, 3, 9)(x, y, put); if (16 - y < 4 && noise(x / 2, y / 2, 32, 8, 404) > 0.72) put('#a8653a'); },
  snow: hang(['#8794a8', '#aab6c4', '#ccd4dc', '#dfe3e6'], 411, 4, 9), sand: hang(['#8a704a', '#ab9168', '#c3ac82'], 416, 1, 5, 0.3),
  moss: hang(['#232b1b', '#38432a', '#4c5937', '#667349'], 421, 1, 10, 0.42), ash: hang(['#3a373b', '#57525a', '#777078'], 426, 1, 5, 0.35),
  silk: (x, y, put) => { const d = 16 - y, l = 4 + 9 * Math.abs(Math.sin(x * Math.PI / 16 + 0.6)) + noise(x / 4, 1, 16, 8, 431) * 3; if (d <= l && (((x + y) % 3 !== 0) || d > l - 1.2 || d < 2)) put(shade(['#5a4c5f', '#85778a', '#ada1a8'], 0.9 - d / 16, x, y)); },
  tufts: tuft(['#2b3320', '#46522f', '#68764a', '#8b9462'], 441, 11, 0.55), dry: tuft(['#4c3a24', '#76603a', '#a58a58'], 446, 13, 0.24), icy: tuft(['#4e5a64', '#7d8a95', '#b8c2ca'], 451, 9, 0.18),
  caps: (x, y, put) => { const k = Math.floor(x / 8), r = noise(k + 0.5, 1.5, 8, 8, 456); if (r > 0.6) return; const px = x % 8 - 3.5, h = 3 + r * 11; if (y < h && Math.abs(px) < 0.6) put('#776a7a'); else if (y >= h && y < h + 3 && Math.abs(px) < 3.2 - (y - h)) put((x + y) % 3 ? '#7f86c0' : '#b9dcae', 0.6); },
  roots: strands(['#1b1411', '#3a2b21', '#5e4a3a'], 461, 0.3, 16), threads: strands(['#4c4252', '#85798a', '#b3a8ae'], 466, 0.28, 18), icicle: (x, y, put) => { const k = Math.floor(x / 4), l = noise(k + 0.5, 3.5, 16, 8, 471) * 15, d = 16 - y, w = 1.9 * (1 - d / l); if (l > 5 && d < l && Math.abs(x % 4 - 1.5) <= w) put((x % 4) < 2 ? '#c6d8dc' : '#7898aa'); },
  crack0: crack(0), crack1: crack(1), crack2: crack(2), crack3: crack(3),
  web: (x, y, put) => { const px = x % 16 - 15 * (Math.floor(x / 16) & 1), py = 15 - y, d = Math.hypot(px, py), a = Math.atan2(py, Math.abs(px)); if (Math.abs((a * 5 / 1.571 + 0.5) % 1 - 0.5) * d * 0.33 < 0.42 || Math.abs((d + Math.cos(a * 20) * 0.7) % 4.2 - 2) < 0.45) put(d % 5 < 2.5 ? '#aba0aa' : '#7d7080'); },
};

export type StripName = 'grass' | 'snow' | 'sand' | 'moss' | 'ash' | 'silk' | 'tufts' | 'dry' | 'icy' | 'caps' | 'roots' | 'threads' | 'icicle' | 'crack0' | 'crack1' | 'crack2' | 'crack3' | 'web';
const TILE_TEXTURE: Record<number, string> = {
  [T.dirt]: 'dirt', [T.grass]: 'dirt', [T.snow]: 'snow', [T.stone]: 'stone', [T.clay]: 'clay', [T.sand]: 'sand', [T.loess]: 'loess', [T.sandstone]: 'sandstone', [T.silkstone]: 'silkstone', [T.basalt]: 'basalt', [T.temple]: 'temple',
  [T.bronze]: 'bronze', [T.sunore]: 'sunore', [T.jade]: 'jade', [T.ember]: 'ember', [T.planks]: 'planks', [T.bamboo]: 'bamboo', [T.brick]: 'brick', [T.rooftile]: 'rooftile', [T.platform]: 'planks', [T.ice]: 'ice', [T.bone]: 'bone', [T.glowcap]: 'glowcap', [T.bedrock]: 'bedrock',
};
const WALL_TEXTURE: Record<number, string> = { [W.dirt]: 'wdirt', [W.stone]: 'wstone', [W.loess]: 'wloess', [W.silk]: 'wsilk', [W.basalt]: 'wbasalt', [W.temple]: 'wtemple', [W.planks]: 'wplanks', [W.bamboo]: 'wbamboo', [W.brick]: 'wbrick' };

/** Colours a photo texture directly: also used for the things' materials. Calls put(x, y, rgb 0-255, alpha) for each texel, y up. */
function develop(p: Photo, put: (x: number, y: number, c: RGB, a: number) => void): void {
  const w = (p.w ?? 4) * TEXELS, h = (p.h ?? 4) * TEXELS, W2 = w * S, H2 = h * S, H = new Float32Array(W2 * H2), k = 1 / (TEXELS * S);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) H[y * W2 + x] = p.height((x + 0.5) * k, (y + 0.5) * k);
  // level the exposure: every texture uses its whole ramp
  let mean = 0; for (const v of H) mean += v; mean /= H.length; let dev = 0; for (const v of H) dev += Math.abs(v - mean); dev = dev / H.length || 1;
  const ramp = p.ramp.map(rgb), over = p.over?.ramp.map(rgb), bump = (p.bump ?? 1.5) * 0.85, lift = (p.lift ?? 0.6) * 0.17, base = p.base ?? 0.47, grain = p.grain ?? 0.2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const X = x * S + i, Y = y * S + j, a = H[Y * W2 + X]!; v += (a - H[((Y + 1) % H2) * W2 + (X + W2 - 1) % W2]!) * bump + ((a - mean) / dev) * lift; }
    v = clamp01(base + v / (S * S) * 1.0 + (noise(x * 1.7, y * 1.7, 4096, 4096, 9) - 0.5) * grain);
    const tx = (x + 0.5) / TEXELS, ty = (y + 0.5) / TEXELS, m = p.over ? p.over.mask(tx, ty) : 0, on = m > 0.5 + bayer(x, y) * 0.5, R = on ? over! : ramp;
    if (on) v += p.over!.lift ?? 0;
    const n = Math.max(0, Math.min(R.length - 1, Math.floor(v * R.length + bayer(x, y) * 0.8)));
    put(x, y, R[n]!, on && p.glow ? Math.round(251 - 123 * p.glow(tx, ty) * (0.5 + 0.5 * n / (R.length - 1))) : on && p.twinkle && n >= R.length - 2 ? 252 : 255);
  }
}
/** A photo texture on a canvas context, for the things' atlas (y down there). */
export function photo(name: 'planks' | 'stone' | 'temple' | 'bark' | 'pinebark' | 'rooftile' | 'bone' | 'brick' | 'glaze' | 'cloth' | 'iron' | 'verdigris' | 'straw', ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const p = P[name] ?? EXTRA[name]!, data = ctx.createImageData(w, h), pw = (p.w ?? 4) * TEXELS, ph = (p.h ?? 4) * TEXELS, all = photos.get(name) ?? new Uint8ClampedArray(pw * ph * 3);
  if (!photos.has(name)) { develop(p, (i, j, c) => { for (let k = 0; k < 3; k++) all[(j * pw + i) * 3 + k] = c[k]! * 255; }); photos.set(name, all); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = (((h - 1 - j) % ph) * pw + (i % pw)) * 3, d = (j * w + i) * 4; data.data[d] = all[s]!; data.data[d + 1] = all[s + 1]!; data.data[d + 2] = all[s + 2]!; data.data[d + 3] = 255; }
  ctx.putImageData(data, x, y);
}
const photos = new Map<string, Uint8ClampedArray>();
const EXTRA: Record<string, Photo> = {
  bark: { w: 2, h: 2, ramp: ['#17110e', '#2a1f19', '#3e3027', '#544438', '#6b594a'], bump: 2, height: (x, y) => fbm(x * 4, y, 8, 2, 4, 501) },
  pinebark: { w: 2, h: 2, ramp: ['#1a100d', '#2f1c16', '#4a2e23', '#654434', '#80604a'], bump: 2.2, height: (x, y) => slabs(x, y, 2, 2, 4, 2, 505) },
  glaze: { w: 2, h: 2, ramp: ['#241612', '#432519', '#663a22', '#875330', '#a87446'], bump: 1.2, height: (x, y) => fbm(x, y * 2, 2, 4, 4, 511) + noise(x * 2, y * 4, 4, 8, 514) * 0.3 },
  cloth: { w: 2, h: 2, ramp: ['#8f8f8f', '#a9a9a9', '#c6c6c6', '#e2e2e2', '#f4f4f4'], bump: 1.2, base: 0.6, height: (x, y) => fbm(x * 3, y, 6, 2, 4, 521) },
  iron: { w: 2, h: 2, ramp: ['#101114', '#1d1f23', '#2e3135', '#454848', '#66665f'], bump: 1.4, height: (x, y) => fbm(x * 2, y * 2, 4, 4, 5, 531), over: { ramp: RUST, mask: (x, y) => smooth(0.52, 0.64, fbm(x * 2, y * 2, 4, 4, 3, 534)) } },
  verdigris: { w: 2, h: 2, ramp: ['#1a2723', '#2b423a', '#3f6156', '#578070', '#7fa08a'], bump: 1.4, height: (x, y) => fbm(x * 2, y, 4, 2, 5, 541), over: { ramp: ['#3d2a1a', '#61452a', '#8a663b'], mask: (x, y) => smooth(0.5, 0.6, fbm(x * 2, y * 2, 4, 4, 3, 544)) } },
  straw: { w: 2, h: 2, ramp: ['#2f2618', '#54452b', '#7d6840', '#a18a58', '#bfa873'], bump: 1.6, height: (x, y) => fbm(x * 2, y * 10, 4, 20, 3, 551) },
};

export class TileTextures {
  readonly texture: THREE.DataTexture;
  private readonly blocks = new Map<string, Block>(); private readonly strips = new Map<string, Block>();
  readonly tile: (Block | undefined)[] = []; readonly wall: (Block | undefined)[] = []; readonly top: (Block | undefined)[] = [];
  constructor() {
    const data = new Uint8Array(SIZE_W * SIZE_H * 4); let x = 0, y = 0;
    const place = (w: number, h: number): Block => { if (x + w * TEXELS > SIZE_W) { x = 0; y += 64; } const b = { x, y, w, h }; x += w * TEXELS; return b; };
    const set = (px: number, py: number, c: RGB, a: number) => { const i = (py * SIZE_W + px) * 4; data[i] = c[0] * 255; data[i + 1] = c[1] * 255; data[i + 2] = c[2] * 255; data[i + 3] = a; };
    for (const [name, p] of Object.entries(P)) { const b = place(p.w ?? 4, p.h ?? 4); this.blocks.set(name, b); develop(p, (i, j, c, a) => set(b.x + i, b.y + j, c, a)); }
    x = 0; y += 64;
    for (const [name, draw] of Object.entries(S_)) {
      if (x + 64 > SIZE_W) { x = 0; y += 17; } const b = { x, y, w: 4, h: 1 }; x += 64; this.strips.set(name, b);
      for (let j = 0; j < 16; j++) for (let i = 0; i < 64; i++) draw(i, j, (c, glow = 0) => set(b.x + i, b.y + j, rgb(c), glow ? Math.round(251 - 123 * glow) : 255));
    }
    for (const [id, name] of Object.entries(TILE_TEXTURE)) { this.tile[+id] = this.blocks.get(name); this.top[+id] = this.blocks.get(+id === T.grass ? 'grasstop' : +id === T.snow ? 'snowtop' : name); }
    for (const [id, name] of Object.entries(WALL_TEXTURE)) this.wall[+id] = this.blocks.get(name);
    this.texture = new THREE.DataTexture(data, SIZE_W, SIZE_H); this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter; this.texture.generateMipmaps = false; this.texture.colorSpace = THREE.NoColorSpace; this.texture.needsUpdate = true;
  }
  strip(name: StripName): Block { return this.strips.get(name)!; }
  readonly size = [SIZE_W, SIZE_H] as const;
  dispose(): void { this.texture.dispose(); photos.clear(); }
}
