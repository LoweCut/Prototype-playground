/** The Marble Huntress: a cracked statue mended with gold, antlered and laurelled, her bow two crescent blades. */
import * as THREE from 'three';
import { atlas, Body } from './body';
import type { Builder, Rect, Ring, Skin, V3 } from './build';
import { arm, band, foot, hand, leg, mask, meander, rod, sign, stroke } from './parts';
import { Beat, glow, mirror, patch, reach } from './parts-bosses';
import { HARD, SMOOTH } from '../shade';

const MARBLE = '#dce4ff', MARBLE_DEEP = '#a4b0f0', GOLD = '#ee9612', GOLD_LIT = '#ffc83c', AMBER = '#ff9e14', TEAL = '#0e8c80', TEAL_DEEP = '#08504e', INKED = '#140c26';
const Z = new THREE.Vector3(0, 0, 1);
const PAIRED = new Set(['overhead', 'slam', 'leap', 'rise', 'sweep', 'spin', 'grab', 'roar']);
const BOW_ELBOW: V3 = [0.5, -1, 0], DRAW_ELBOW: V3 = [-1, 0.3, -0.6];
const FACE: Rect = { x: 0, y: 0, w: 40, h: 48 }, CLOAK: Rect = { x: 40, y: 0, w: 72, h: 64 }, PLEAT: Rect = { x: 0, y: 64, w: 64, h: 40 };

function paintSheet(c: CanvasRenderingContext2D): void {
  // The face: calm carved planes, gold leaf on the lids and a crack mended from brow to jaw.
  c.fillStyle = MARBLE; c.fillRect(0, 0, 40, 48);
  for (const s of [-1, 1]) {
    const x = (v: number): number => 20 + s * v;
    stroke(c, INKED, [x(3), 17], [x(9), 13], [x(17), 16], 2.6);
    c.fillStyle = INKED; c.beginPath(); c.moveTo(x(3), 22); c.quadraticCurveTo(x(9), 17, x(15), 20); c.quadraticCurveTo(x(9), 25, x(3), 22); c.fill();
    stroke(c, TEAL, [x(9), 25], [x(11), 32], [x(10), 38], 2);
    stroke(c, MARBLE_DEEP, [x(18), 24], [x(14), 36], [x(5), 46], 5);
  }
  stroke(c, MARBLE_DEEP, [21, 17], [23, 28], [20, 31], 2.4);
  c.fillStyle = TEAL_DEEP; c.beginPath(); c.moveTo(15, 37); c.quadraticCurveTo(20, 34.5, 25, 37); c.quadraticCurveTo(20, 41, 15, 37); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 1.3; c.beginPath(); c.moveTo(28, 0); c.lineTo(25, 9); c.lineTo(29, 14); c.lineTo(27, 20); c.moveTo(13, 26); c.lineTo(9, 33); c.lineTo(12, 38); c.lineTo(8, 48); c.stroke();
  // The cloak: teal, deep folds, a gold key along the hem.
  c.save(); c.beginPath(); c.rect(40, 0, 72, 64); c.clip();
  c.fillStyle = TEAL; c.fillRect(40, 0, 72, 64);
  for (const [x, lean] of [[50, -4], [64, -2], [78, 1], [92, 3], [104, 5]] as const) {
    stroke(c, TEAL_DEEP, [x, 66], [x - 2 + lean, 34], [x + 2, 0], 8);
    stroke(c, '#20b49c', [x + 7, 60], [x + 6 - lean, 32], [x + 6, 4], 4);
  }
  c.fillStyle = INKED; c.fillRect(40, 47, 72, 13);
  c.fillStyle = GOLD; c.fillRect(40, 47, 72, 1.5); c.fillRect(40, 59, 72, 1.5);
  meander(c, GOLD_LIT, 41, 49.5, 7, 9);
  c.restore();
  // Pleats cut in stone.
  c.save(); c.beginPath(); c.rect(0, 64, 64, 40); c.clip();
  c.fillStyle = MARBLE; c.fillRect(0, 64, 64, 40);
  for (let x = 3; x < 64; x += 8) { stroke(c, MARBLE_DEEP, [x, 64], [x - 2, 84], [x + 1, 106], 4); stroke(c, INKED, [x + 3, 68], [x + 1, 86], [x + 3, 100], 1.2); }
  c.fillStyle = INKED; c.fillRect(0, 93, 64, 11);
  meander(c, GOLD_LIT, 0.5, 94.6, 6.4, 9);
  c.restore();
}

/** A blade cut in a crescent through `pts`: thin across x, widest at the middle, its edge in gold. */
function crescent(b: Builder, pts: readonly V3[], wide: readonly number[], skin: Skin): void {
  b.loft(MARBLE, pts.map((p, i) => ({ p, r: [0.018, wide[i]!] as const, s: skin })), { sides: 4, along: HARD });
  b.loft(GOLD_LIT, pts.map((p, i) => ({ p, r: [0.03, wide[i]! * 0.34] as const, s: skin })), { sides: 4, along: HARD });
}

export function huntress(): Body {
  const body = new Body(2.2, { thigh: 0.55, shin: 0.54, ankle: 0.1, hipWidth: 0.21, hipsToSpine: 0.11, spineToChest: 0.19, chestToNeck: 0.3, neckToHead: 0.09, shoulderWidth: 0.42, shoulderUp: 0.19, upperArm: 0.36, foreArm: 0.34 },
    { hold: 'blade', weight: 0.15, hunch: 0.05, armSpread: 0.12 });
  body.shade = 0.6;
  const map = atlas('huntress', paintSheet);
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const k = body.skin;
  /** A piece of the shell that comes away later, on a bone of its own. */
  const shells: THREE.Object3D[] = [];
  const shell = (parent: string, at: V3): string => {
    const bone = body.add(`shell${shells.length}`, parent, at);
    shells.push(bone);
    return bone.name;
  };

  // Gold core, seen only where the marble has gone.
  const core = (y: number, rx: number, rz: number, s: Skin): Ring => ({ p: [0, y, 0], r: [rx, rz], s });
  k.loft(GOLD, [
    core(neck[1] + 0.01, 0.06, 0.05, 'chest'), core(neck[1] - 0.06, 0.168, 0.092, 'chest'), core(chest[1] + 0.14, 0.168, 0.112, 'chest'), core(chest[1] + 0.02, 0.128, 0.093, 'chest'),
    core(spine[1] + 0.03, 0.099, 0.08, ['spine', 'chest', 0.4]), core(hips[1] + 0.06, 0.14, 0.104, 'hips'), core(hips[1] - 0.1, 0.11, 0.085, 'hips'),
  ], { sides: 14 });
  // The marble over it, in pieces: the left breast and flank are the ones that fall.
  const rows: (readonly [number, number, number])[] = [
    [neck[1] - 0.055, 0.182, 0.105], [chest[1] + 0.14, 0.183, 0.128], [chest[1] + 0.02, 0.141, 0.107], [spine[1] + 0.03, 0.111, 0.093],
  ];
  const T = Math.PI * 2;
  patch(body, MARBLE, 0, 0, rows, -T * 0.34, 0.12, 'chest', 0.05, 6);
  patch(body, MARBLE, 0, 0, rows, T * 0.36, T * 0.66, 'chest', 0, 5);
  patch(body, MARBLE, 0, 0, [rows[0]!, rows[1]!], 0.12, T * 0.2, shell('chest', [0.1, chest[1] + 0.19, 0.11]), 0.07);
  patch(body, MARBLE, 0, 0, [rows[1]!, rows[2]!, rows[3]!], 0.12, T * 0.21, shell('chest', [0.09, chest[1] + 0.05, 0.1]), 0.07);
  patch(body, MARBLE, 0, 0, rows, T * 0.205, T * 0.36, shell('chest', [0.16, chest[1] + 0.1, -0.02]), 0.08);
  k.loft(MARBLE, [core(neck[1] + 0.012, 0.062, 0.052, 'chest'), core(neck[1] - 0.06, 0.183, 0.102, 'chest')], { sides: 14, open: true });
  k.loft(MARBLE, [core(neck[1] - 0.02, 0.058, 0.055, 'neck'), { p: [0, head[1] + 0.07, 0.015], r: 0.046, s: ['neck', 'head', 0.7] }], { sides: 8 });
  // Gold mends across what stays.
  const seam = (pts: readonly V3[], s: Skin, r = 0.0085): void => rod(body, GOLD_LIT, pts, pts.map((_, i) => (i === 0 || i === pts.length - 1 ? r * 0.3 : r)), s, { sides: 4 });
  seam([[-0.16, neck[1] - 0.08, 0.075], [-0.09, chest[1] + 0.16, 0.12], [-0.12, chest[1] + 0.09, 0.105], [-0.03, chest[1] + 0.01, 0.11], [-0.06, spine[1] + 0.05, 0.085]], 'chest');
  seam([[-0.09, chest[1] + 0.16, 0.12], [0.0, chest[1] + 0.2, 0.128], [0.05, neck[1] - 0.05, 0.11]], 'chest', 0.007);
  seam([[0.03, neck[1] - 0.06, -0.11], [-0.05, chest[1] + 0.06, -0.125], [0.02, spine[1] + 0.04, -0.1]], 'chest');
  // Gorget, breast band and the belt with her crescent.
  band(body, GOLD, [0, neck[1] + 0.012, 0], 0.074, 0.064, 0.03, 'chest', 12);
  band(body, TEAL_DEEP, [0, chest[1] + 0.03, 0], 0.15, 0.115, 0.05, 'chest', 14);
  band(body, GOLD, [0, chest[1] + 0.055, 0], 0.152, 0.117, 0.012, 'chest', 14);
  band(body, TEAL_DEEP, [0, hips[1] + 0.07, 0], 0.148, 0.113, 0.07, 'hips', 16);
  band(body, GOLD, [0, hips[1] + 0.1, 0], 0.151, 0.116, 0.016, 'hips', 16);
  rod(body, GOLD_LIT, [[-0.06, hips[1] + 0.11, 0.118], [-0.04, hips[1] + 0.05, 0.128], [0, hips[1] + 0.035, 0.132], [0.04, hips[1] + 0.05, 0.128], [0.06, hips[1] + 0.11, 0.118]], [0.003, 0.016, 0.02, 0.016, 0.003], 'hips');

  // Head: hair carved in long ropes, a face in two halves, and the crown.
  const hy = head[1] + 0.12, hz = 0.02;
  k.ball(GOLD, [0, hy, hz - 0.005], [0.096, 0.122, 0.096], 'head', { sides: 12, rows: 7 });
  const half = (v: number): number => Math.sqrt(Math.max(0.12, 1 - v * v * (v < 0 ? 0.88 : 0.6)));
  mask(body, [0, hy - 0.015, hz + 0.045], 0.176, 0.23, 0.066, FACE, 'head', { half, from: 0, to: 0.54 });
  const cheek = shell('head', [0.05, hy, hz + 0.11]);
  mask(body, [0, hy - 0.015, hz + 0.047], 0.176, 0.23, 0.066, FACE, cheek, { half, from: 0.54, to: 1, edge: (r) => (r % 2 ? 0.07 : -0.04) });
  for (const s of [-1, 1]) body.glow.tri(AMBER, [s * 0.018, hy - 0.002, hz + 0.114], [s * 0.066, hy + 0.012, hz + 0.104], [s * 0.04, hy - 0.016, hz + 0.111], s > 0 ? cheek : 'head');
  // Behind the broken half an eye of pure fire.
  body.glow.tri(AMBER, [0.018, hy, hz + 0.094], [0.076, hy + 0.028, hz + 0.074], [0.05, hy - 0.022, hz + 0.086], 'head');
  k.ball(MARBLE, [0, hy + 0.035, hz - 0.035], [0.112, 0.11, 0.108], 'head', { sides: 14, rows: 8 });
  for (const s of [-1, 1]) rod(body, MARBLE_DEEP, [[s * 0.02, hy + 0.13, hz + 0.06], [s * 0.09, hy + 0.08, hz + 0.055], [s * 0.108, hy - 0.01, hz + 0.02], [s * 0.095, hy - 0.09, hz - 0.04]], [0.022, 0.028, 0.022, 0.004], 'head');
  const hair: V3[] = [[0, hy + 0.02, hz - 0.12], [0, hy - 0.14, hz - 0.21], [0, hy - 0.34, hz - 0.25], [0, hy - 0.56, hz - 0.31]];
  const hn = body.chain('hair', 'head', hair, { stiff: 0.35, gravity: 2.5, maxZ: -0.1 });
  for (const s of [-1, 0, 1]) k.loft(s ? MARBLE_DEEP : MARBLE, hair.map((p, i) => ({ p: [p[0] + s * 0.04 * (1 + i * 0.3), p[1] - Math.abs(s) * 0.02, p[2] + Math.abs(s) * 0.02] as V3, r: [0.052, 0.04, 0.032, 0.004][i]!, s: hn[Math.min(i, 2)]! })), { sides: 6, along: SMOOTH });
  band(body, GOLD, [0, hy - 0.11, hz - 0.19], 0.055, 0.055, 0.03, hn[0]!, 8);
  // Laurel: gold leaves swept back from the brow.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = s * (0.2 + i * 0.42), r = 0.115;
    const at: V3 = [Math.sin(a) * r, hy + 0.078 - i * 0.004, hz - 0.012 + Math.cos(a) * r];
    const tip: V3 = [Math.sin(a + s * 0.45) * (r + 0.035), at[1] + 0.07 - (i % 2) * 0.035, hz - 0.012 + Math.cos(a + s * 0.45) * (r + 0.035)];
    k.loft(i % 2 ? GOLD : GOLD_LIT, [{ p: at, r: 0.006, s: 'head' }, { p: [(at[0] + tip[0]) / 2, (at[1] + tip[1]) / 2 + 0.006, (at[2] + tip[2]) / 2], r: [0.022, 0.014], s: 'head' }, { p: tip, r: 0.002, s: 'head' }], { sides: 4 });
  }
  body.glow.ball(AMBER, [0, hy + 0.098, hz + 0.108], [0.018, 0.022, 0.012], 'head', { sides: 6, rows: 3 });
  // Antlers: the shape that is hers from across the field.
  for (const s of [-1, 1]) {
    const beam: V3[] = [[s * 0.07, hy + 0.1, hz - 0.02], [s * 0.19, hy + 0.21, hz - 0.06], [s * 0.34, hy + 0.28, hz - 0.08], [s * 0.43, hy + 0.42, hz - 0.06], [s * 0.43, hy + 0.58, hz - 0.02]];
    rod(body, MARBLE, beam, [0.034, 0.029, 0.024, 0.018, 0.002], 'head', { sides: 6, colors: [MARBLE, MARBLE, GOLD, GOLD_LIT, GOLD_LIT] });
    for (const [i, tip, r] of [[1, [s * 0.16, hy + 0.42, hz + 0.03], 0.022], [2, [s * 0.5, hy + 0.3, hz - 0.01], 0.018], [3, [s * 0.31, hy + 0.56, hz - 0.03], 0.015]] as const) {
      const a = beam[i]!;
      rod(body, MARBLE, [a, [(a[0] + tip[0]) / 2 + s * 0.02, (a[1] + tip[1]) / 2 - 0.02, (a[2] + tip[2]) / 2], tip as V3], [r, r * 0.75, 0.002], 'head', { sides: 5, colors: [MARBLE, GOLD, GOLD_LIT] });
    }
  }

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), wr = body.at(`hand${side}`), th = body.at(`leg${side}`), kn = body.at(`shin${side}`), an = body.at(`foot${side}`);
    const fore = `fore${side}`, shin = `shin${side}`, left = side === 'L';
    // The broken arm is gold under its shell.
    arm(body, side, { color: left ? GOLD : MARBLE, lower: MARBLE, r: [0.052, 0.05, 0.034, 0.042, 0.028], sides: 9 });
    k.ball(left ? GOLD : MARBLE, [sh[0] - x * 0.01, sh[1], 0], [0.066, 0.062, 0.062], ['chest', `arm${side}`, 0.55], { sides: 10, rows: 5 });
    if (left) {
      const top = shell('armL', [sh[0], sh[1] - 0.06, 0]), low = shell('armL', [sh[0], el[1] + 0.1, 0]);
      k.loft(MARBLE, [{ p: [sh[0] + 0.005, sh[1] + 0.075, 0], r: 0.02, s: top }, { p: [sh[0] + 0.01, sh[1] + 0.03, 0], r: 0.075, s: top }, { p: [sh[0], sh[1] - 0.13, 0], r: 0.06, s: top }], { sides: 9, open: true });
      k.loft(MARBLE, [{ p: [sh[0], sh[1] - 0.135, 0], r: 0.06, s: low }, { p: [sh[0], el[1] + 0.05, 0], r: 0.046, s: low }], { sides: 9, open: true });
    } else seam([[sh[0] - 0.052, sh[1] - 0.04, 0.03], [sh[0] - 0.02, sh[1] - 0.14, 0.052], [sh[0] - 0.045, sh[1] - 0.22, 0.03]], 'armR', 0.0065);
    hand(body, side, MARBLE, 0.082);
    k.loft(GOLD, [{ p: [wr[0], el[1] - 0.09, 0], r: 0.046, s: fore }, { p: [wr[0], wr[1] + 0.03, 0], r: 0.034, s: fore }], { sides: 10, open: true, along: HARD });
    for (const [y, r] of [[el[1] - 0.09, 0.049], [wr[1] + 0.035, 0.038]] as const) band(body, GOLD_LIT, [wr[0], y, 0], r, r, 0.018, fore, 10);

    leg(body, side, { color: left ? MARBLE : GOLD, lower: MARBLE, r: [0.086, 0.08, 0.048, 0.056, 0.032], sides: 10 });
    if (!left) {
      const plate = shell('legR', [th[0], th[1] - 0.28, 0]);
      k.loft(MARBLE, [{ p: [th[0], th[1] - 0.06, 0], r: 0.095, s: plate }, { p: [th[0], th[1] - 0.24, 0], r: 0.084, s: plate }, { p: [th[0], kn[1] + 0.09, 0], r: 0.058, s: plate }], { sides: 10, open: true });
    } else seam([[th[0] + 0.03, th[1] - 0.16, 0.078], [th[0] - 0.01, th[1] - 0.3, 0.075], [th[0] + 0.025, kn[1] + 0.07, 0.05]], 'legL', 0.0065);
    // Greaves and sandals.
    k.loft(GOLD, [
      { p: [an[0], kn[1] + 0.06, 0.02], r: 0.04, s: shin }, { p: [an[0], kn[1] - 0.08, 0], r: 0.062, s: shin }, { p: [an[0], an[1] + 0.09, 0], r: 0.038, s: shin }, { p: [an[0], an[1] + 0.02, 0], r: 0.044, s: shin },
    ], { sides: 10, along: HARD });
    k.spike(GOLD_LIT, [an[0], kn[1] - 0.01, 0.05], [an[0] + x * 0.035, kn[1] + 0.13, 0.085], [0.028, 0.018], shin, 4);
    band(body, TEAL_DEEP, [an[0], kn[1] - 0.16, 0], 0.061, 0.061, 0.025, shin, 10);
    foot(body, side, MARBLE, 0.052, 0.17);
    band(body, GOLD, [an[0], an[1] * 0.7, 0.07], 0.058, 0.016, 0.02, `foot${side}`, 8);
  }

  // A short pleated chiton, on springs front, back and sides.
  const flaps = ([[0, 0.12], [0.15, 0], [0, -0.12], [-0.15, 0]] as const).map(([x, z], i) => body.chain(`skirt${i}`, 'hips', [[x, hips[1] + 0.02, z], [x * 1.6, hips[1] - 0.34, z * 1.6]], { stiff: 0.7, gravity: 3 })[0]!);
  const n = 16;
  const ringAt = (y: number, rx: number, rz: number, ragged: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2, f = i % 2 ? 1.07 : 0.96;
    return [Math.sin(a) * rx * f, y + (i % 2 ? ragged : 0), Math.cos(a) * rz * f] as V3;
  });
  const flapOf = (c: number): string => flaps[Math.round((c / n) * 4) % 4]!;
  k.sheet('#ffffff', [ringAt(hips[1] + 0.06, 0.145, 0.11, 0), ringAt(hips[1] - 0.12, 0.2, 0.165, 0), ringAt(hips[1] - 0.29, 0.245, 0.21, 0.05)], (r, c) => (r === 0 ? 'hips' : r === 1 ? ['hips', flapOf(c), 0.6] : flapOf(c)), PLEAT);

  // The short teal cloak, off the right shoulder's clasp and across the back.
  const top = neck[1] - 0.035;
  const drop = [top, top - 0.32, top - 0.62, top - 0.86];
  const back = [-0.11, -0.2, -0.26, -0.3];
  const capes = [1, -1].map((x) => body.chain(x > 0 ? 'capeL' : 'capeR', 'chest', drop.map((y, i) => [x * (0.15 + i * 0.07), y, back[i]!] as V3), { stiff: 0.12, gravity: 4, damp: 0.9, maxZ: -0.1 }));
  const grid: V3[][] = drop.map((y, r) => Array.from({ length: 9 }, (_, c) => {
    const u = (c / 8) * 2 - 1;
    const hem = r === 3 ? [0.0, 0.1, -0.03, 0.08, 0.02, 0.13, -0.05, 0.09, -0.02][c]! : 0;
    return [u * [0.17, 0.25, 0.33, 0.39][r]!, y + hem, back[r]! - (1 - u * u) * 0.045 + (r ? (c % 2 ? -0.025 : 0.01) : 0)] as V3;
  }));
  k.sheet('#ffffff', grid.map((row) => [...row].reverse()), (r, c) => (r === 0 ? 'chest' : [capes[0]![r - 1]!, capes[1]![r - 1]!, c / 8]), CLOAK);
  rod(body, GOLD, [[-0.15, top + 0.015, -0.09], [0, top - 0.005, -0.15], [0.15, top + 0.015, -0.09]], [0.014, 0.018, 0.014], 'chest');
  for (const x of [-0.13, 0.13]) {
    k.ball(GOLD_LIT, [x, top + 0.012, 0.075], [0.032, 0.032, 0.018], 'chest', { sides: 10, rows: 4 });
    rod(body, TEAL, [[x, top + 0.01, 0.065], [x * 1.12, top + 0.05, 0], [x * 1.12, top + 0.01, -0.09]], [0.022, 0.028, 0.022], 'chest');
  }
  // A quiver low on the back, its arrows lit.
  rod(body, TEAL_DEEP, [[0.13, hips[1] + 0.04, -0.19], [-0.16, chest[1] + 0.2, -0.3]], [0.05, 0.062], 'chest', { sides: 8 });
  for (const [dx, dy] of [[0, 0], [-0.05, -0.03], [0.02, 0.05]] as const) {
    rod(body, GOLD, [[-0.15 + dx, chest[1] + 0.19 + dy, -0.3], [-0.25 + dx, chest[1] + 0.34 + dy, -0.33]], [0.01], 'chest', { sides: 4 });
    k.spike(TEAL, [-0.23 + dx, chest[1] + 0.31 + dy, -0.325], [-0.31 + dx, chest[1] + 0.43 + dy, -0.34], [0.035, 0.012], 'chest', 4, GOLD_LIT);
  }

  // The twin blades. The right is the weapon; the left is its mirror, on a bone in the other hand.
  const curve: (readonly [number, number])[] = [[0.08, 0], [0.23, -0.065], [0.45, -0.075], [0.65, -0.01], [0.8, 0.12], [0.87, 0.26]];
  const wide = [0.035, 0.085, 0.1, 0.085, 0.052, 0.003];
  const blade = (b: Builder, o: V3, s: Skin, ring: boolean): void => {
    crescent(b, curve.map(([z, y]) => [o[0], o[1] + y, o[2] + z] as V3), wide, s);
    b.loft(TEAL_DEEP, [{ p: [o[0], o[1], o[2] - 0.11], r: 0.026, s }, { p: [o[0], o[1], o[2] + 0.1], r: 0.026, s }], { sides: 8, along: HARD });
    b.spike(GOLD_LIT, [o[0], o[1], o[2] - 0.1], [o[0], o[1] + 0.1, o[2] - 0.24], 0.032, s, 4);
    if (ring) b.ball(GOLD, [o[0], o[1], o[2] + 0.1], [0.045, 0.06, 0.035], s, { sides: 8, rows: 4 });
  };
  blade(body.weapon, [0, 0, 0], 'root', true);
  const handL = body.at('handL');
  const off = body.add('offBlade', 'handL', handL).name;
  blade(k, handL, off, true);
  body.base.position.set(0, -0.04, 0.2);
  body.tip.position.set(0, 0.2, 0.85);

  // The bow: the same two crescents, set end to end.
  const bow = body.add('bow', 'handL', handL).name;
  body.hidden.push(bow);
  const at = (y: number, z: number): V3 => [handL[0], handL[1] + y, handL[2] + z];
  const limbCurve: (readonly [number, number])[] = [[0.06, 0.03], [0.26, 0.09], [0.5, 0.05], [0.72, -0.08], [0.86, -0.22], [0.93, -0.36]];
  for (const s of [1, -1]) {
    crescent(k, limbCurve.map(([y, z]) => at(s * y, z)), wide, bow);
    k.spike(GOLD_LIT, at(s * 0.3, 0.14), at(s * 0.45, 0.3), 0.03, bow, 4);
  }
  k.loft(TEAL_DEEP, [{ p: at(-0.11, 0.035), r: 0.032, s: bow }, { p: at(0.11, 0.035), r: 0.032, s: bow }], { sides: 8, along: HARD });
  const nock = body.add('nock', bow, at(0, -0.34)).name;
  for (const s of [1, -1]) body.glow.loft(GOLD_LIT, [{ p: at(s * 0.92, -0.355), r: 0.007, s: bow }, { p: at(0, -0.34), r: 0.007, s: nock }], { sides: 4 });
  const arrow = body.add('arrow', nock, at(0, -0.34)).name;
  body.hidden.push(arrow);
  body.glow.loft(AMBER, [{ p: at(0, -0.36), r: 0.014, s: arrow }, { p: at(0, 0.66), r: 0.014, s: arrow }], { sides: 5 });
  body.glow.spike(GOLD_LIT, at(0, 0.64), at(0, 0.9), 0.055, arrow, 4);
  for (const [dx, dy] of [[0.07, 0], [-0.07, 0], [0, 0.07]] as const) body.glow.tri(AMBER, at(0, -0.34), at(0, -0.14), at(dx, -0.4 + dy * 1.4), arrow);

  const beat = new Beat();
  const b = (name: string): THREE.Object3D => body.bone(name);
  const offB = b(off), bowB = b(bow), nockB = b(nock), arrowB = b(arrow);
  const rest = shells.map((s) => s.position.clone());
  const j = body.rig.joints, size = body.rig.size;
  const forward = new THREE.Vector3(), shoulder = new THREE.Vector3(), goal = new THREE.Vector3(), draw = new THREE.Vector3(), cheekAt = new THREE.Vector3();
  const q = new THREE.Quaternion(), gq = new THREE.Quaternion(), mq = new THREE.Quaternion();
  let mode = 0, twin = 0, fallen = 0, life = 0;
  body.extra = (pose) => {
    const { dt, state, phase, time, stateTime, reduced } = pose;
    if (time < life - 1) mode = twin = fallen = 0;
    life = time;
    if (state === 'held') return;
    beat.step(pose);
    glow(body, (phase > 1 ? 1.45 : 1.1) + (reduced ? 0 : Math.sin(time * 3.1) * 0.08));

    // A third of the shell lets go and drops.
    if (phase > 1 && (state !== 'shift' || stateTime > 0.9)) {
      fallen += dt;
      for (let i = 0; i < shells.length; i++) {
        const s = shells[i]!, t = fallen, out = i % 2 ? 0.7 : 1.1;
        s.position.copy(rest[i]!);
        s.position.x += t * out * (i === 4 ? -0.6 : 0.6);
        s.position.z += t * (i === 3 ? 1 : 0.5);
        s.position.y -= t * t * 4 - t * 0.9;
        s.rotation.set(t * (3 + i), t * 2, t * (i % 2 ? -4 : 4));
        s.scale.setScalar(Math.max(0.001, Math.min(1, (0.75 - t) * 4)));
      }
    } else if (fallen) {
      fallen = 0;
      for (let i = 0; i < shells.length; i++) { const s = shells[i]!; s.position.copy(rest[i]!); s.rotation.set(0, 0, 0); s.scale.setScalar(1); }
    }

    const shooting = beat.anim === 'shoot' || beat.anim === 'cast' || beat.anim === 'throw';
    const wants = beat.phase && shooting && !(beat.phase === 'r' && beat.t > 0.35) ? 1 : 0;
    mode += (wants - mode) * (1 - Math.exp(-18 * dt));
    const paired = beat.phase && PAIRED.has(beat.anim) ? 1 : 0;
    twin += (paired - twin) * (1 - Math.exp(-12 * dt));

    // Both blades move as one for the big strokes.
    if (twin > 0.01) {
      j.armL.quaternion.slerp(mirror(j.armR.quaternion, mq), twin);
      j.foreL.quaternion.slerp(mirror(j.foreR.quaternion, mq), twin);
      j.handL.quaternion.slerp(mirror(j.handR.quaternion, mq), twin);
    }
    // The off blade is carried as the mirror of the other, however the arm that holds it hangs.
    body.group.updateWorldMatrix(true, true);
    j.chest.getWorldQuaternion(gq);
    j.handR.getWorldQuaternion(q).premultiply(mq.copy(gq).invert());
    mirror(q, mq).premultiply(gq);
    offB.quaternion.copy(j.handL.getWorldQuaternion(q).invert()).multiply(mq);
    offB.scale.setScalar(Math.max(0.001, 1 - mode));
    bowB.scale.setScalar(Math.max(0.001, mode));
    body.rig.grip.visible = mode < 0.5;
    body.tip.position.set(0, 0.2, 0.85);
    arrowB.scale.setScalar(0.001);
    nockB.position.set(0, 0, -0.34);
    if (mode < 0.02) return;

    body.group.updateWorldMatrix(true, true);
    body.group.getWorldQuaternion(gq);
    const s = body.group.scale.y;
    forward.set(0, beat.anim === 'cast' ? 0.34 : 0, 1).normalize().applyQuaternion(gq);
    // Bow arm straight out; string hand drawn back to the jaw.
    j.armL.getWorldPosition(shoulder);
    goal.copy(forward).multiplyScalar((size.upperArm + size.foreArm) * 0.96 * s).add(shoulder);
    reach(j.armL, j.foreL, size.upperArm, size.foreArm, goal, BOW_ELBOW, mode);
    body.group.updateWorldMatrix(true, true);
    j.handL.getWorldPosition(goal);
    // While the volley flies she draws again for each.
    const pull = beat.phase === 'w' ? Math.min(1, pose.windup / 0.55) : beat.phase === 'a' ? (beat.t * 2.6) % 1 : 0;
    draw.copy(goal).addScaledVector(forward, -0.34 * s);
    j.head.getWorldPosition(cheekAt);
    cheekAt.y -= 0.02 * s;
    cheekAt.addScaledVector(forward, 0.06 * s);
    draw.lerp(cheekAt, pull);
    reach(j.armR, j.foreR, size.upperArm, size.foreArm, draw, DRAW_ELBOW, mode);
    // Upright whatever the hand is doing.
    j.handL.getWorldQuaternion(q).invert();
    bowB.quaternion.setFromUnitVectors(Z, goal.copy(forward).applyQuaternion(mq.copy(gq).invert())).premultiply(gq).premultiply(q);
    body.group.updateWorldMatrix(true, true);
    if (mode > 0.5 && (beat.phase === 'w' || beat.phase === 'a')) {
      j.handR.getWorldPosition(draw);
      nockB.position.copy(bowB.worldToLocal(draw));
      arrowB.scale.setScalar(pull > 0.08 ? 1 : 0.001);
      // Lie the arrow from the string through the grip.
      arrowB.quaternion.setFromUnitVectors(Z, goal.copy(nockB.position).negate().normalize());
      // The tell glints on the arrowhead, not on the blade that isn't there.
      body.group.updateWorldMatrix(true, true);
      body.rig.grip.worldToLocal(body.tip.position.copy(arrowB.localToWorld(goal.set(0, 0, 1.2))));
    }
  };
  return body.finish(map);
}
