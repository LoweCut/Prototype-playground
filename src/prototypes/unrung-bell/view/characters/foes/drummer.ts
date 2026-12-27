/**
 * The Drumbearer: a heap of maroon stone and bronze with a war drum strapped to its back.
 * Silhouette: a tiny helmed head sunk between boulders, everything narrowing to the feet, the great disc behind.
 */
import { atlas, Body } from './body';
import type { Builder, Rect, Skin, V3 } from './build';
import { band, foot, sign } from './parts';
import { hatch, inkLimb, links, meander, stroke, tongue } from './howler';
import { FACET, HARD } from '../shade';

const STONE = '#a83258', DEEP = '#76224a', DARK = '#4a163a', GOLD = '#f0ac30', BRONZE = '#c67a2c', PALE = '#ffd874', WOOD = '#7c2a3c', CLOTH = '#46195a', HIDE = '#e8a85c', RUNE = '#ffab1e', INK = '#22081a';
const ROCK: Rect = { x: 0, y: 0, w: 64, h: 64 }, SKIN: Rect = { x: 64, y: 0, w: 64, h: 64 }, METAL: Rect = { x: 0, y: 64, w: 64, h: 40 }, KEY: Rect = { x: 0, y: 108, w: 112, h: 10 };

/** A broken boulder: flat facets, no two the same width. */
function rock(b: Builder, color: string, p: V3, r: V3, skin: Skin, turn = 0): void {
  const rows: [number, number][] = [[-1, 0.3], [-0.6, 0.86], [0.05, 1], [0.62, 0.8], [1, 0.22]];
  b.loft(color, rows.map(([y, w], n) => ({ p: [p[0], p[1] + y * r[1], p[2]] as V3, r: [r[0] * w, r[2] * w] as const, s: skin, f: (a: number) => 1 + Math.sin(a * 3 + n * 1.9 + turn) * 0.11 })),
    { sides: 7, rect: ROCK, along: FACET, round: FACET });
}

export function drummer(): Body {
  const body = new Body(1.9, { thigh: 0.3, shin: 0.3, ankle: 0.11, hipWidth: 0.46, hipsToSpine: 0.12, spineToChest: 0.2, chestToNeck: 0.34, neckToHead: 0.03, shoulderWidth: 0.92, shoulderUp: 0.2, upperArm: 0.42, foreArm: 0.4 },
    { hold: 'blade', weight: 0.9, armSpread: 0.3 });
  body.shade = 0.85;
  body.inkWidth = 0.018;
  const map = atlas('drummer', (c) => {
    // Cracked stone: forked black splits, each with a lit lip, and worn hatching between.
    c.save();
    c.beginPath(); c.rect(ROCK.x, ROCK.y, ROCK.w, ROCK.h); c.clip();
    for (const [x, y, dx, dy] of [[4, 6, 17, 19], [42, 0, -8, 24], [64, 30, -22, 9], [10, 46, 20, -6], [34, 64, 6, -22], [0, 26, 14, 4], [50, 44, 10, 16]] as const) {
      c.fillStyle = '#ffd0c0';
      stroke(c, x + 1.6, y + 1.2, dx, dy, 3);
      c.fillStyle = INK;
      stroke(c, x, y, dx, dy, 4);
      stroke(c, x + dx * 0.45, y + dy * 0.45, dy * 0.5, -dx * 0.35, 2.4);
    }
    c.restore();
    hatch(c, ROCK, '#3a0c24', 30, 7, 1.0, 13);
    // Drumhead: a ring of flames round a coil, in oxblood and ink on tawny hide.
    c.fillStyle = '#fff'; c.fillRect(SKIN.x, 0, 64, 64);
    c.save(); c.translate(96, 32);
    c.fillStyle = '#7a1c30';
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.beginPath(); c.moveTo(-5, -15); c.quadraticCurveTo(-4, -24, 6, -29); c.quadraticCurveTo(1, -21, 5, -15); c.fill();
    }
    c.strokeStyle = INK; c.lineCap = 'round';
    c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 14.5, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 3.4; c.beginPath();
    for (let i = 0; i <= 60; i++) { const a = i * 0.21, r = 1 + i * 0.18; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.stroke();
    c.restore();
    hatch(c, SKIN, '#8a4a20', 18, 6, 0.8, 17);
    // Beaten bronze.
    hatch(c, METAL, '#4a1c08', 40, 9, 0.9, 19);
    c.fillStyle = INK;
    for (let i = 0; i < 8; i++) stroke(c, 4 + i * 8, 104, 2, -(8 + ((i * 7) % 12)), 3);
    meander(c, KEY, '#fff', '#3a1204');
  });
  const hips = body.at('hips'), chest = body.at('chest'), neck = body.at('neck');
  // A narrow waist under a chest like a cliff.
  body.skin.loft(STONE, [
    { p: [0, hips[1] - 0.17, 0], r: [0.19, 0.16], s: 'hips', c: DARK },
    { p: [0, hips[1], 0.02], r: [0.29, 0.23], s: 'hips', c: DEEP },
    { p: [0, hips[1] + 0.19, 0.03], r: [0.26, 0.22], s: 'spine', c: DEEP },
    { p: [0, chest[1] + 0.1, 0.01], r: [0.5, 0.33], s: 'chest' },
    { p: [0, chest[1] + 0.31, -0.04], r: [0.54, 0.28], s: 'chest' },
    { p: [0, neck[1] + 0.09, -0.08], r: [0.24, 0.17], s: 'chest', c: DEEP },
  ], { sides: 9, rect: ROCK, twist: Math.PI });
  for (const s of [-1, 1]) rock(body.skin, STONE, [s * 0.2, chest[1] + 0.17, 0.19], [0.23, 0.17, 0.16], 'chest', s);
  // The rune set in the breastbone, and the light coming up through the cracks round it.
  const ry = chest[1] + 0.12, rz = 0.372;
  body.skin.loft(GOLD, [{ p: [0, ry, 0.3], r: 0.14, s: 'chest' }, { p: [0, ry, rz - 0.008], r: 0.115, s: 'chest' }], { sides: 8, along: HARD });
  body.skin.loft(INK, [{ p: [0, ry, 0.33], r: 0.092, s: 'chest' }, { p: [0, ry, rz - 0.004], r: 0.088, s: 'chest' }], { sides: 8, along: HARD });
  const g = (x: number, y: number, z = rz): V3 => [x, ry + y, z];
  body.glow.tri(RUNE, g(0, 0.082), g(-0.022, 0.012), g(0.022, 0.012), 'chest');
  body.glow.tri(RUNE, g(0, -0.082), g(0.022, -0.012), g(-0.022, -0.012), 'chest');
  for (const s of [-1, 1]) {
    body.glow.tri(RUNE, g(s * 0.078, 0), g(s * 0.014, 0.02), g(s * 0.014, -0.02), 'chest');
    body.glow.tri(RUNE, g(s * 0.115, 0.04, 0.345), g(s * 0.19, 0.085, 0.365), g(s * 0.2, 0.06, 0.365), 'chest');
    body.glow.tri(RUNE, g(s * 0.19, 0.085, 0.365), g(s * 0.29, 0.07, 0.34), g(s * 0.2, 0.06, 0.365), 'chest');
    body.glow.tri(RUNE, g(s * 0.1, -0.09, 0.335), g(s * 0.14, -0.17, 0.3), g(s * 0.115, -0.085, 0.33), 'chest');
  }
  // Belt, buckle and a war kilt torn into blades.
  body.skin.loft(GOLD, [{ p: [0, hips[1] - 0.01, 0.02], r: [0.31, 0.25], s: 'hips' }, { p: [0, hips[1] + 0.11, 0.025], r: [0.285, 0.235], s: 'hips' }], { sides: 12, open: true, rect: KEY, twist: Math.PI });
  rock(body.skin, BRONZE, [0, hips[1] + 0.04, 0.275], [0.075, 0.085, 0.04], 'hips');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), low = i % 2 ? 0.34 : 0.46;
    tongue(body.skin, i ? CLOTH : BRONZE, [[x * 0.28, hips[1], z * 0.22 + 0.02], [x * 0.32, hips[1] - low * 0.55, z * 0.27 + 0.02], [x * 0.34, hips[1] - low, z * 0.29 + 0.02]],
      [[0.1, 0.03], [0.085, 0.024], 0.002], 'hips', { colors: [CLOTH, CLOTH, i % 2 ? CLOTH : GOLD] });
  }
  // A small helmed head, sunk low and thrust forward.
  const hy = neck[1] + 0.07, hz = 0.24;
  body.skin.ball(DARK, [0, hy - 0.02, hz - 0.03], [0.12, 0.13, 0.12], 'head');
  body.skin.loft(BRONZE, [
    { p: [0, hy - 0.015, hz], r: [0.128, 0.13], s: 'head' }, { p: [0, hy + 0.07, hz], r: [0.135, 0.138], s: 'head' },
    { p: [0, hy + 0.135, hz - 0.005], r: [0.095, 0.1], s: 'head' }, { p: [0, hy + 0.165, hz - 0.01], r: [0.02, 0.02], s: 'head' },
  ], { sides: 10, rect: METAL, twist: Math.PI });
  body.skin.loft(INK, [{ p: [0, hy - 0.13, hz + 0.02], r: [0.07, 0.085], s: 'head' }, { p: [0, hy - 0.01, hz + 0.02], r: [0.11, 0.11], s: 'head' }], { sides: 8 });
  tongue(body.skin, GOLD, [[-0.135, hy, hz + 0.05], [-0.07, hy + 0.035, hz + 0.135], [0, hy + 0.01, hz + 0.16], [0.07, hy + 0.035, hz + 0.135], [0.135, hy, hz + 0.05]], [0.008, 0.022, 0.028, 0.022, 0.008], 'head', { along: HARD });
  tongue(body.skin, GOLD, [[0, hy + 0.03, hz + 0.15], [0, hy - 0.04, hz + 0.155], [0, hy - 0.085, hz + 0.135]], [0.018, 0.015, 0.002], 'head', { along: HARD });
  // A crest like an axe blade.
  tongue(body.skin, GOLD, [[0, hy + 0.11, hz + 0.1], [0, hy + 0.24, hz + 0.04], [0, hy + 0.25, hz - 0.08], [0, hy + 0.12, hz - 0.19]], [[0.012, 0.022], [0.014, 0.06], [0.012, 0.055], 0.002], 'head', { along: HARD });
  for (const s of [-1, 1]) {
    // Cheek guards swept to points, and slits of furnace light.
    tongue(body.skin, BRONZE, [[s * 0.1, hy, hz + 0.08], [s * 0.085, hy - 0.08, hz + 0.12], [s * 0.035, hy - 0.16, hz + 0.135]], [[0.028, 0.02], [0.03, 0.018], 0.002], 'head', { along: HARD });
    body.glow.tri(RUNE, [s * 0.022, hy - 0.033, hz + 0.138], [s * 0.095, hy - 0.004, hz + 0.105], [s * 0.078, hy - 0.04, hz + 0.118], 'head');
    tongue(body.skin, GOLD, [[s * 0.115, hy + 0.07, hz + 0.02], [s * 0.21, hy + 0.12, hz + 0.04], [s * 0.23, hy + 0.23, hz + 0.08]], [0.032, 0.022, 0.002], 'head', { along: HARD });
  }
  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), hd = body.at(`hand${side}`);
    const yoke: Skin = ['chest', `arm${side}`, 0.5];
    rock(body.skin, STONE, [sh[0] + x * 0.01, sh[1] + 0.08, -0.01], [0.27, 0.24, 0.26], yoke, x * 2);
    rock(body.skin, DEEP, [sh[0] + x * 0.12, sh[1] + 0.25, -0.06], [0.14, 0.12, 0.14], yoke, x);
    // A bronze lip and two horns of rock on each shoulder.
    tongue(body.skin, GOLD, [[sh[0] - x * 0.19, sh[1] + 0.1, 0.2], [sh[0] + x * 0.03, sh[1] + 0.06, 0.29], [sh[0] + x * 0.22, sh[1] + 0.03, 0.17], [sh[0] + x * 0.3, sh[1] + 0.02, -0.02]], [0.01, 0.028, 0.028, 0.008], yoke, { along: HARD });
    tongue(body.skin, DARK, [[sh[0] + x * 0.14, sh[1] + 0.28, -0.04], [sh[0] + x * 0.27, sh[1] + 0.42, -0.08], [sh[0] + x * 0.3, sh[1] + 0.58, -0.08]], [0.075, 0.042, 0.002], yoke, { sides: 5, colors: [DARK, DEEP, PALE] });
    tongue(body.skin, DARK, [[sh[0] + x * 0.22, sh[1] + 0.16, -0.02], [sh[0] + x * 0.37, sh[1] + 0.23, -0.03], [sh[0] + x * 0.48, sh[1] + 0.36, -0.03]], [0.06, 0.034, 0.002], yoke, { sides: 5, colors: [DARK, DEEP, PALE] });
    inkLimb(body, `arm${side}`, `fore${side}`, `hand${side}`, { color: STONE, lower: DEEP, r: [0.11, 0.115, 0.09, 0.22, 0.13], rect: ROCK, sides: 7 });
    // Bracer in gold key.
    body.skin.loft(GOLD, [{ p: [el[0], hd[1] + 0.16, 0], r: 0.18, s: `fore${side}` }, { p: [el[0], hd[1] + 0.035, 0], r: 0.145, s: `fore${side}` }], { sides: 9, rect: KEY, twist: Math.PI });
    // Fists like split anvils, with gold knuckle studs.
    rock(body.skin, DEEP, [hd[0], hd[1] - 0.085, 0.03], [0.155, 0.15, 0.175], `hand${side}`, x);
    for (const z of [-0.07, 0.04, 0.15]) tongue(body.skin, GOLD, [[hd[0] + x * 0.1, hd[1] - 0.13, z], [hd[0] + x * 0.2, hd[1] - 0.17, z + 0.01]], [0.038, 0.002], `hand${side}`, { sides: 5 });
    inkLimb(body, `leg${side}`, `shin${side}`, `foot${side}`, { color: DEEP, lower: DARK, r: [0.135, 0.14, 0.095, 0.13, 0.095], bend: [0.02, 0.06, 0], rect: ROCK });
    const kn = body.at(`shin${side}`);
    rock(body.skin, BRONZE, [kn[0], kn[1] + 0.01, 0.13], [0.08, 0.09, 0.055], `shin${side}`);
    foot(body, side, DARK, 0.125, 0.27, GOLD);
    // Leather straps over the shoulders that bear the drum.
    tongue(body.skin, DARK, [[x * 0.34, chest[1] + 0.47, 0.1], [x * 0.25, chest[1] + 0.3, 0.335], [x * 0.21, chest[1] + 0.08, 0.36], [x * 0.26, chest[1] - 0.07, 0.27]], [[0.038, 0.014], [0.036, 0.014], [0.034, 0.014], [0.028, 0.012]], 'chest');
    links(body.skin, BRONZE, [sh[0] - x * 0.1, sh[1] - 0.06, 0.29], [sh[0] + x * 0.12, sh[1] - 0.24, 0.2], 4, 0.028, yoke);
  }
  // The war drum: a great disc behind the head, so the outline is unlike anything else.
  const cy = chest[1] + 0.56, z0 = -0.27, z1 = -0.73, R = 0.62;
  const drum = body.chain('drum', 'chest', [[0, chest[1], -0.3], [0, cy + 0.1, -0.45]], { stiff: 1.4, gravity: 0, damp: 0.8 })[0]!;
  const ring = (z: number, r: number, c: string) => ({ p: [0, cy, z] as V3, r, s: drum, c });
  body.skin.loft(WOOD, [ring(z0, R * 0.86, WOOD), ring(z0 - 0.06, R * 0.95, WOOD), ring((z0 + z1) / 2, R * 1.03, WOOD), ring(z1 + 0.06, R * 0.95, WOOD), ring(z1, R * 0.86, WOOD)], { sides: 16, open: true, along: HARD, rect: ROCK });
  body.skin.loft(GOLD, [ring(z0 - 0.13, R * 1.06, GOLD), ring(z1 + 0.13, R * 1.06, GOLD)], { sides: 16, open: true, rect: KEY });
  for (const [z, facing] of [[z0 + 0.012, 1], [z1 - 0.012, -1]] as const) {
    const grid: V3[][] = [];
    for (let r = 0; r <= 8; r++) {
      const v = 1 - r / 4;
      const w = Math.sqrt(Math.max(0.04, 1 - v * v));
      grid.push(Array.from({ length: 9 }, (_, c) => [(c / 4 - 1) * w * R * 0.92 * facing, cy + v * R * 0.92, z] as V3));
    }
    body.skin.sheet(HIDE, grid, drum, SKIN);
    body.skin.loft(GOLD, [ring(z + facing * 0.03, R * 0.9, GOLD), ring(z, R * 0.97, GOLD), ring(z - facing * 0.05, R * 0.95, BRONZE)], { sides: 16, open: true, along: HARD });
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a);
      tongue(body.skin, BRONZE, [[x * R * 0.95, cy + y * R * 0.95, z - facing * 0.02], [x * R * 1.2, cy + y * R * 1.2, z - facing * 0.03]], [0.06, 0.002], drum, { sides: 4, colors: [BRONZE, PALE] });
    }
  }

  // A maul: a bronze-bound block of the same stone on a haft as long as a child.
  const w = body.weapon;
  w.loft(CLOTH, [{ p: [0, 0, -0.25], r: 0.036, s: 'root' }, { p: [0, 0, 0.55], r: 0.046, s: 'root' }], { sides: 7, along: HARD });
  tongue(w, GOLD, [[0, 0, -0.23], [0, 0, -0.29], [0, 0, -0.37]], [0.035, 0.068, 0.002], 'root', { sides: 6, along: HARD });
  w.loft(GOLD, [{ p: [0, 0, 0.42], r: 0.05, s: 'root' }, { p: [0, 0, 0.55], r: 0.085, s: 'root' }], { sides: 8, along: HARD });
  w.loft(DEEP, [{ p: [0, 0, 0.53], r: 0.09, s: 'root' }, { p: [0, 0, 0.62], r: 0.175, s: 'root' }, { p: [0, 0, 0.9], r: 0.19, s: 'root' }, { p: [0, 0, 0.99], r: 0.12, s: 'root' }], { sides: 8, along: HARD, rect: ROCK });
  for (const z of [0.64, 0.88]) w.loft(GOLD, [{ p: [0, 0, z - 0.035], r: 0.195, s: 'root' }, { p: [0, 0, z + 0.035], r: 0.2, s: 'root' }], { sides: 8, open: true, along: HARD });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.sin(a), y = Math.cos(a);
    tongue(w, BRONZE, [[x * 0.17, y * 0.17, 0.76], [x * 0.3, y * 0.3, 0.78]], [0.055, 0.002], 'root', { colors: [BRONZE, PALE] });
  }
  tongue(w, GOLD, [[0, 0, 0.98], [0, 0, 1.08]], [0.07, 0.002], 'root', { sides: 6, colors: [GOLD, PALE] });
  body.base.position.set(0, 0, 0.45);
  body.tip.position.set(0, 0, 0.95);
  band(body, GOLD, [0, neck[1] + 0.02, 0.1], 0.2, 0.17, 0.05, 'chest', 12);
  return body.finish(map);
}
