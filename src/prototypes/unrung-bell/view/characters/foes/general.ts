/** The Threadbare General: a lean wolf captain under a torn banner, with a long glaive. */
import { atlas, Body } from './body';
import type { Rect, Skin, V3 } from './build';
import { arm, band, foot, hand, leg, mask, ruff, sign, tube } from './parts';
import { HARD } from '../shade';

const FUR = '#5e5565', DARK = '#302a3b', PALE = '#a39aa6', LACQ = '#3a3148', TRIM = '#8a6a86', CLOTH = '#6a5378', PAPER = '#efe7d4', WRAP = '#b7a98e', STEEL = '#c3c6d2';
const FACE: Rect = { x: 0, y: 0, w: 64, h: 48 }, BANNER: Rect = { x: 64, y: 0, w: 64, h: 96 };

export function general(): Body {
  const body = new Body(2.3, { thigh: 0.56, shin: 0.54, ankle: 0.11, hipWidth: 0.26, hipsToSpine: 0.13, spineToChest: 0.23, chestToNeck: 0.33, neckToHead: 0.11, shoulderWidth: 0.58, shoulderUp: 0.21, upperArm: 0.42, foreArm: 0.4 },
    { hold: 'glaive', weight: 0.55, hunch: 0.5, armSpread: 0.14 });
  body.shade = 0.7;
  const map = atlas('general', (c) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, 64, 48);
    c.fillStyle = '#241a2e';
    // Narrow, stern slits.
    for (const s of [-1, 1]) { c.save(); c.translate(32 + s * 14, 25); c.rotate(-s * 0.3); c.fillRect(-10, -4, 20, 8); c.restore(); }
    c.fillStyle = '#6d4a76';
    c.fillRect(30, 2, 4, 18); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(32 + s * (10 + i * 7) - 2, 36 + i * 2, 3, 12 - i * 2);
    // The banner: a broken bell in a ring, the company's mark.
    c.fillStyle = CLOTH; c.fillRect(64, 0, 64, 96);
    c.fillStyle = '#5a4468'; for (let y = 3; y < 96; y += 6) c.fillRect(64 + (y % 12), y, 50, 2);
    c.strokeStyle = '#e3d8c0'; c.lineWidth = 5; c.beginPath(); c.arc(96, 36, 23, 0.25, Math.PI * 2 - 0.25); c.stroke();
    c.fillStyle = '#e3d8c0';
    c.beginPath(); c.moveTo(86, 46); c.quadraticCurveTo(84, 22, 96, 21); c.quadraticCurveTo(108, 22, 106, 46); c.lineTo(100, 46); c.lineTo(95, 33); c.lineTo(99, 28); c.lineTo(94, 46); c.fill();
    c.fillRect(64, 74, 64, 5);
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  body.skin.loft(DARK, [
    { p: [0, hips[1] - 0.12, 0], r: [0.12, 0.11], s: 'hips' },
    { p: [0, hips[1] + 0.03, 0], r: [0.17, 0.14], s: 'hips' },
    { p: [0, spine[1] + 0.08, 0], r: [0.13, 0.11], s: 'spine' },
    { p: [0, chest[1] + 0.05, 0.01], r: [0.22, 0.17], s: ['spine', 'chest', 0.8], c: LACQ },
    { p: [0, chest[1] + 0.21, 0], r: [0.31, 0.19], s: 'chest', c: LACQ },
    { p: [0, neck[1] - 0.02, -0.01], r: [0.19, 0.13], s: 'chest', c: LACQ },
    { p: [0, neck[1] + 0.06, 0.03], r: 0.09, s: 'neck', c: FUR },
    { p: [0, head[1] + 0.07, 0.08], r: 0.095, s: ['neck', 'head', 0.7], c: FUR },
  ], { sides: 8 });
  // Lacquer scales laced across the chest.
  for (const [y, r] of [[chest[1] + 0.02, 0.23], [chest[1] + 0.13, 0.285]] as const) body.skin.loft(TRIM, [{ p: [0, y, 0.008], r: [r, r * 0.71], s: 'chest' }, { p: [0, y + 0.028, 0.008], r: [r * 1.02, r * 0.72], s: 'chest' }], { sides: 8, open: true });
  band(body, WRAP, [0, hips[1] + 0.09, 0], 0.175, 0.145, 0.11, 'hips', 8);
  ruff(body, PALE, [0, neck[1] + 0.02, 0.01], 0.15, 0.33, 0.17, 'chest', 9);
  const hy = head[1] + 0.14;
  body.skin.ball(FUR, [0, hy, 0.09], [0.155, 0.145, 0.16], 'head');
  body.skin.loft(FUR, [
    { p: [0, hy - 0.04, 0.17], r: [0.105, 0.085], s: 'head' },
    { p: [0, hy - 0.075, 0.34], r: [0.065, 0.055], s: 'head', c: PALE },
    { p: [0, hy - 0.082, 0.46], r: [0.038, 0.033], s: 'head', c: PALE },
  ], { sides: 6 });
  body.skin.ball(DARK, [0, hy - 0.065, 0.465], [0.033, 0.027, 0.027], 'head', { sides: 6, rows: 3 });
  body.skin.loft(DARK, [{ p: [0, hy - 0.12, 0.14], r: [0.08, 0.035], s: 'head' }, { p: [0, hy - 0.125, 0.4], r: [0.028, 0.016], s: 'head' }], { sides: 6 });
  for (const s of [-1, 1]) {
    body.skin.spike(DARK, [s * 0.09, hy + 0.08, 0.06], [s * 0.17, hy + 0.44, -0.05], [0.07, 0.04], 'head', 5);
    body.skin.spike(PALE, [s * 0.095, hy + 0.1, 0.095], [s * 0.15, hy + 0.32, 0.005], [0.03, 0.008], 'head', 3);
    body.skin.spike(PALE, [s * 0.11, hy - 0.05, 0.08], [s * 0.3, hy - 0.16, -0.04], [0.04, 0.06], 'head', 4);
  }
  // Half the mask is his own to lose: it breaks away in the second phase.
  const off = body.add('maskOff', 'head', [0, hy, 0.2]).name;
  const maskAt: V3 = [0, hy + 0.035, 0.195];
  const zig = (r: number): number => (r % 2 ? 0.045 : -0.035);
  const half = (v: number): number => (v > 0 ? 1 - v * v * 0.2 : 1 + v * 0.45);
  mask(body, maskAt, 0.3, 0.2, 0.065, FACE, 'head', { half, to: 0.5, edge: zig, cols: 4 });
  mask(body, maskAt, 0.3, 0.2, 0.065, FACE, off, { half, from: 0.5, edge: zig, cols: 4 });
  for (const s of [-1, 1]) body.glow.ball('#dff5c4', [s * 0.066, hy + 0.035, 0.259], [0.028, 0.009, 0.007], 'head', { sides: 6, rows: 2 });
  // Under the lost half: a wide eye and an old cut. Hidden until then, or it would show through the mask.
  const bared = body.add('bared', 'head', [0.07, hy + 0.035, 0.23]).name;
  body.hidden.push(bared);
  body.skin.ball('#1a1422', [0.07, hy + 0.032, 0.205], [0.06, 0.055, 0.035], bared, { sides: 8 });
  body.glow.ball('#f3f7e4', [0.07, hy + 0.035, 0.238], [0.032, 0.032, 0.014], bared, { sides: 8, rows: 4 });
  body.skin.loft('#c8a0a0', [{ p: [0.05, hy + 0.105, 0.232], r: 0.006, s: bared }, { p: [0.11, hy - 0.04, 0.215], r: 0.006, s: bared }], { sides: 4 });

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), wr = body.at(`hand${side}`), el = body.at(`fore${side}`), kn = body.at(`shin${side}`), an = body.at(`foot${side}`);
    arm(body, side, { color: FUR, lower: DARK, r: [0.095, 0.09, 0.055, 0.072, 0.042] });
    hand(body, side, DARK, 0.115, '#d8d0c4');
    body.skin.loft(LACQ, [{ p: [wr[0], el[1] - 0.04, 0], r: 0.07, s: `fore${side}` }, { p: [wr[0], (el[1] + wr[1]) / 2, 0], r: 0.085, s: `fore${side}` }, { p: [wr[0], wr[1] + 0.04, 0], r: 0.06, s: `fore${side}` }], { sides: 7, open: true });
    band(body, TRIM, [wr[0], wr[1] + 0.08, 0], 0.068, 0.068, 0.035, `fore${side}`, 7);
    leg(body, side, { color: DARK, lower: FUR, r: [0.125, 0.115, 0.066, 0.06, 0.042], bend: [0.04, 0.09, -0.11] });
    body.skin.loft(WRAP, [{ p: [an[0], kn[1] - 0.15, -0.015], r: 0.075, s: `shin${side}` }, { p: [an[0], an[1] + 0.1, -0.03], r: 0.052, s: `shin${side}` }], { sides: 7, open: true });
    foot(body, side, DARK, 0.078, 0.24, '#d8d0c4');
    // Hanging tassets at the hip.
    const t = body.chain(`tasset${side}`, 'hips', [[x * 0.19, hips[1] + 0.03, 0], [x * 0.25, hips[1] - 0.4, 0.0]], { stiff: 0.7, gravity: 3 })[0]!;
    body.skin.sheet((r) => (r === 2 ? TRIM : LACQ), [
      [[x * 0.16, hips[1] + 0.06, 0.12], [x * 0.21, hips[1] + 0.06, 0], [x * 0.16, hips[1] + 0.06, -0.12]],
      [[x * 0.23, hips[1] - 0.24, 0.14], [x * 0.29, hips[1] - 0.26, 0], [x * 0.23, hips[1] - 0.24, -0.14]],
      [[x * 0.26, hips[1] - 0.42, 0.13], [x * 0.33, hips[1] - 0.46, 0], [x * 0.26, hips[1] - 0.42, -0.13]],
    ], (r) => (r ? t : 'hips'));
  }
  // A torn waist cloth, front.
  const apron = body.chain('apron', 'hips', [[0, hips[1], 0.15], [0, hips[1] - 0.6, 0.18]], { stiff: 0.45, gravity: 3 })[0]!;
  body.skin.sheet(CLOTH, [
    [[-0.11, hips[1] + 0.05, 0.155], [-0.035, hips[1] + 0.05, 0.165], [0.035, hips[1] + 0.05, 0.165], [0.11, hips[1] + 0.05, 0.155]],
    [[-0.14, hips[1] - 0.6, 0.2], [-0.045, hips[1] - 0.42, 0.21], [0.045, hips[1] - 0.7, 0.21], [0.14, hips[1] - 0.5, 0.2]],
  ], (r) => (r ? apron : 'hips'));

  // One great shoulder, three lacquer plates.
  const sh = body.at('armL'), pauld: Skin = ['chest', 'armL', 0.55];
  for (let i = 0; i < 3; i++) {
    const y = sh[1] + 0.17 - i * 0.11, x = sh[0] + i * 0.07, r = 0.24 - i * 0.008;
    body.skin.loft(i % 2 ? TRIM : LACQ, [
      { p: [x + 0.035, y - 0.11, 0], r: [r, r * 1.1], s: pauld },
      { p: [x - 0.01, y - 0.02, 0], r: [r * 0.82, r * 0.9], s: pauld },
      { p: [x - 0.04, y + 0.045, 0], r: [r * 0.4, r * 0.45], s: pauld },
    ], { sides: 7, along: HARD });
  }
  body.skin.spike(PALE, [sh[0] + 0.02, sh[1] + 0.2, 0], [sh[0] + 0.28, sh[1] + 0.52, -0.05], 0.06, pauld, 4);
  const sr = body.at('armR');
  body.skin.ball(LACQ, [sr[0] + 0.01, sr[1] + 0.02, 0], [0.13, 0.11, 0.14], ['chest', 'armR', 0.55], { sides: 7 });

  // The banner cape, on two sprung chains so it can ripple. It hangs from a bone of its own, so it can be torn off.
  const cape = body.add('cape', 'chest', [0, neck[1] - 0.05, -0.17]).name;
  const drop = [neck[1] - 0.05, neck[1] - 0.55, neck[1] - 1.05, 0.28];
  const back = [-0.2, -0.33, -0.43, -0.5];
  const names = [1, -1].map((x) => body.chain(x > 0 ? 'capeL' : 'capeR', cape, drop.map((y, i) => [x * (0.3 + i * 0.12), y, back[i]!] as V3), { stiff: 0.1, gravity: 5, damp: 0.9, maxZ: -0.08 }));
  const cols = 6;
  const hemLift = [0.2, -0.12, 0.46, 0.0, 0.3, -0.16, 0.34];
  const grid: V3[][] = drop.map((y, r) => Array.from({ length: cols + 1 }, (_, c) => {
    const u = c / cols * 2 - 1;
    return [u * (0.36 + r * 0.16), y + (r === 3 ? hemLift[c]! : 0), back[r]! - (1 - u * u) * 0.05] as V3;
  }));
  // Seen from behind, so the mark is painted the right way round from there.
  body.skin.sheet('#ffffff', grid.map((row) => [...row].reverse()), (r, c) => {
    const i = Math.max(0, r - 1), share = c / cols;
    return r === 0 ? cape : [names[0]![i]!, names[1]![i]!, share];
  }, BANNER);
  body.skin.loft(WRAP, [{ p: [-0.3, neck[1] - 0.04, -0.17], r: 0.035, s: cape }, { p: [0, neck[1] - 0.02, -0.23], r: 0.04, s: cape }, { p: [0.3, neck[1] - 0.04, -0.17], r: 0.035, s: cape }], { sides: 6 });
  // What's left once it tears away.
  for (const [x, len] of [[-0.18, 0.34], [-0.04, 0.2], [0.12, 0.42]] as const) body.skin.tri(CLOTH, [x, neck[1] - 0.06, -0.15], [x + 0.12, neck[1] - 0.06, -0.15], [x + 0.03, neck[1] - len, -0.2], 'chest');

  const tail = [[0, hips[1], -0.1], [0, hips[1] - 0.18, -0.42], [0, hips[1] - 0.32, -0.74], [0, hips[1] - 0.3, -1.04], [0, hips[1] - 0.12, -1.22]] as const;
  const tn = body.chain('tail', 'hips', tail, { stiff: 0.3, gravity: 1.5, maxZ: -0.2 });
  tube(body, FUR, tail, [0.05, 0.1, 0.13, 0.1, 0.01], tn, { colors: [DARK, FUR, FUR, PALE, PALE] });

  const w = body.weapon;
  w.loft('#46353f', [{ p: [0, 0, -0.85], r: 0.03, s: 'root' }, { p: [0, 0, 1.3], r: 0.03, s: 'root' }], { sides: 6, along: HARD });
  w.loft(WRAP, [{ p: [0, 0, -0.14], r: 0.038, s: 'root' }, { p: [0, 0, 0.14], r: 0.038, s: 'root' }], { sides: 6 });
  w.spike(STEEL, [0, 0, -0.85], [0, 0, -1.05], 0.045, 'root', 4);
  w.loft(TRIM, [{ p: [0, 0, 1.2], r: 0.042, s: 'root' }, { p: [0, 0, 1.34], r: 0.07, s: 'root' }, { p: [0, 0, 1.4], r: 0.04, s: 'root' }], { sides: 8, along: HARD });
  w.loft(STEEL, [
    { p: [0, 0.01, 1.36], r: [0.02, 0.05], s: 'root' }, { p: [0, 0.03, 1.56], r: [0.022, 0.1], s: 'root' }, { p: [0, 0.06, 1.78], r: [0.018, 0.14], s: 'root' },
    { p: [0, 0.14, 1.95], r: [0.012, 0.11], s: 'root' }, { p: [0, 0.27, 2.08], r: [0.002, 0.004], s: 'root' },
  ], { sides: 4, along: HARD });
  w.spike(STEEL, [0, -0.06, 1.52], [0, -0.24, 1.4], [0.012, 0.045], 'root', 4);
  for (const x of [-0.03, 0.03]) w.spike(CLOTH, [x, -0.03, 1.27], [x * 4, -0.36, 1.12], [0.02, 0.045], 'root', 4);
  body.base.position.set(0, 0.02, 1.36);
  body.tip.position.set(0, 0.2, 2.04);
  return body.finish(map);
}
