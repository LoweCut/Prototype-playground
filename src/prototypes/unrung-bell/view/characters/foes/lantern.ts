/** A drifting acolyte with a paper lantern for a head. */
import { atlas, Body } from './body';
import type { Rect, Ring, V3 } from './build';
import { arm, band, sign } from './parts';
import { HARD } from '../shade';

const ROBE = '#545a78', ROBE2 = '#3a3f5c', TRIM = '#c9c0a8', SKIN = '#b7a7a0', LACQUER = '#2a1c22', TASSEL = '#8a4a6a', WOOD = '#3d2c2a', ROPE = '#8d7a5c';
const PAPER: Rect = { x: 0, y: 0, w: 112, h: 56 };

export function lantern(): Body {
  const body = new Body(1.75, { thigh: 0.36, shin: 0.34, ankle: 0.06, hipWidth: 0.14, hipsToSpine: 0.1, spineToChest: 0.16, chestToNeck: 0.2, neckToHead: 0.1, shoulderWidth: 0.34, shoulderUp: 0.13, upperArm: 0.27, foreArm: 0.26 },
    { hold: 'blade', weight: 0.15, float: 0.16, armSpread: 0.28 });
  body.shade = 0.35;
  const map = atlas('lantern', (c) => {
    // Plain paper with its ribs, and as little face as will still look back.
    c.fillStyle = '#f4dcb8'; c.fillRect(0, 0, 112, 56);
    c.fillStyle = '#c99d74'; for (let y = 6; y < 56; y += 9) c.fillRect(0, y, 112, 1);
    c.fillStyle = '#261a24';
    for (const x of [47, 62]) c.fillRect(x, 24, 4, 6);
    c.fillRect(52, 36, 8, 2); c.fillRect(59, 34, 2, 2);
    c.fillStyle = '#e8ab92'; c.fillRect(38, 33, 6, 3); c.fillRect(69, 33, 6, 3);
  });
  const hips = body.at('hips'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const skirt = body.chain('skirt', 'hips', [[0, hips[1], 0], [0, 0.15, 0]], { stiff: 0.45, gravity: 2, damp: 0.9 })[0]!;
  // A bell of a robe with a torn hem and nothing under it.
  const hem = (a: number, i: number): number => (i % 2 ? 0.02 : -0.13) - Math.max(0, -Math.cos(a)) * 0.04;
  body.skin.loft(ROBE, [
    { p: [0, 0.2, -0.04], r: [0.33, 0.31], s: skirt, c: ROBE2, dy: hem },
    { p: [0, 0.36, -0.02], r: [0.27, 0.25], s: skirt },
    { p: [0, hips[1] - 0.12, 0], r: [0.17, 0.15], s: [skirt, 'hips', 0.6] },
    { p: [0, hips[1] + 0.1, 0], r: [0.105, 0.095], s: 'spine' },
    { p: [0, chest[1] + 0.08, 0], r: [0.17, 0.12], s: 'chest' },
    { p: [0, chest[1] + 0.17, 0], r: [0.19, 0.115], s: 'chest' },
    { p: [0, neck[1] + 0.02, 0], r: [0.06, 0.055], s: 'chest' },
  ], { sides: 12, open: true });
  body.skin.loft(SKIN, [{ p: [0, neck[1] - 0.04, 0], r: 0.045, s: 'chest' }, { p: [0, head[1] + 0.03, 0], r: 0.035, s: ['neck', 'head', 0.6] }]);
  band(body, TRIM, [0, hips[1] + 0.09, 0], 0.115, 0.105, 0.075, 'spine', 12);
  // Crossed collar.
  for (const s of [-1, 1]) body.skin.sheet(TRIM, [
    [[s * 0.11, neck[1] - 0.01, 0.075], [s * 0.05, neck[1] + 0.02, 0.085]],
    [[-s * 0.06, chest[1] - 0.04, 0.125 + s * 0.006], [-s * 0.11, chest[1] - 0.02, 0.12 + s * 0.006]],
  ], 'chest');
  for (const x of [-0.04, 0.05]) body.skin.sheet(TRIM, [
    [[x - 0.025, hips[1] + 0.07, 0.12], [x + 0.025, hips[1] + 0.07, 0.12]],
    [[x - 0.035 + x, hips[1] - 0.24, 0.23], [x + 0.035 + x, hips[1] - 0.24, 0.23]],
  ], (r) => (r ? skirt : 'spine'));
  for (const side of ['L', 'R'] as const) {
    const x = sign(side);
    arm(body, side, { color: ROBE, r: [0.07, 0.065, 0.055, 0.07, 0.085] });
    const el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    const bag = body.chain(`sleeve${side}`, `fore${side}`, [[el[0], el[1] - 0.08, 0], [el[0], el[1] - 0.52, -0.02]], { stiff: 0.25, gravity: 5, hang: 0.85 })[0]!;
    // A long sleeve that swallows the hand.
    body.skin.loft(ROBE2, [
      { p: [wr[0], el[1] - 0.02, 0], r: [0.05, 0.06], s: `fore${side}` },
      { p: [wr[0] + x * 0.01, wr[1] + 0.03, 0], r: [0.085, 0.11], s: `fore${side}` },
      { p: [wr[0] + x * 0.01, wr[1] - 0.11, 0.01], r: [0.09, 0.12], s: `hand${side}` },
      { p: [wr[0] + x * 0.01, wr[1] - 0.15, 0.01], r: [0.092, 0.122], s: `hand${side}`, c: TRIM },
    ]);
    body.skin.loft(ROBE2, [
      { p: [wr[0], wr[1] + 0.06, -0.04], r: [0.045, 0.08], s: `fore${side}` },
      { p: [wr[0] + x * 0.02, wr[1] - 0.22, -0.05], r: [0.045, 0.12], s: bag },
      { p: [wr[0] + x * 0.02, wr[1] - 0.36, -0.05], r: [0.012, 0.05], s: bag, c: TRIM },
    ]);
  }
  // The head: a tall barrel of a paper lantern, capped in black lacquer and lit from inside.
  const cy = head[1] + 0.22;
  const barrel = [0.18, 0.225, 0.245, 0.25, 0.245, 0.225, 0.18];
  const rings: Ring[] = [];
  barrel.forEach((r, i) => rings.push({ p: [0, cy + 0.26 - (i / 6) * 0.52, 0], r, s: 'head', c: i === 0 || i === 6 ? '#c99a76' : i === 1 || i === 5 ? '#ecd9c4' : '#ffffff' }));
  body.glow.loft('#ffffff', rings, { sides: 16, rect: PAPER, twist: -Math.PI });
  // Ribs that stand proud of the paper, so the outline is scalloped even in fog.
  for (let i = 1; i < 6; i++) body.glow.loft('#bd8d66', [
    { p: [0, cy + 0.26 - (i / 6) * 0.52 + 0.007, 0], r: barrel[i]! * 1.035, s: 'head' },
    { p: [0, cy + 0.26 - (i / 6) * 0.52 - 0.007, 0], r: barrel[i]! * 1.035, s: 'head' },
  ], { sides: 16, open: true });
  for (const [y, up] of [[cy + 0.295, 1], [cy - 0.295, -1]] as const) {
    body.skin.loft(LACQUER, [{ p: [0, y - 0.04, 0], r: 0.2, s: 'head' }, { p: [0, y + 0.04, 0], r: 0.2, s: 'head' }], { sides: 12, along: HARD });
    band(body, ROPE, [0, y - up * 0.035, 0], 0.202, 0.202, 0.014, 'head', 12);
  }
  // The wire it was once hung by.
  const loop: V3[] = [[-0.12, cy + 0.33, 0], [-0.09, cy + 0.43, 0], [0, cy + 0.47, 0], [0.09, cy + 0.43, 0], [0.12, cy + 0.33, 0]];
  for (let i = 0; i < loop.length - 1; i++) body.skin.loft(LACQUER, [{ p: loop[i]!, r: 0.012, s: 'head' }, { p: loop[i + 1]!, r: 0.012, s: 'head' }], { sides: 4, along: HARD });
  const knot: V3 = [0, cy - 0.33, 0.18];
  const t = body.chain('tassel', 'head', [knot, [0, cy - 0.52, 0.21]], { stiff: 0.05, gravity: 9, hang: 1 })[0]!;
  body.skin.loft(ROPE, [{ p: knot, r: 0.01, s: t }, { p: [0, cy - 0.4, 0.195], r: 0.01, s: t }], { sides: 4 });
  body.skin.ball(TASSEL, [0, cy - 0.41, 0.197], [0.028, 0.028, 0.028], t, { sides: 6, rows: 3 });
  body.skin.loft(TASSEL, [{ p: [0, cy - 0.42, 0.197], r: 0.022, s: t }, { p: [0, cy - 0.55, 0.21], r: 0.042, s: t }], { sides: 7 });

  // A long ember ladle.
  const w = body.weapon;
  w.loft(WOOD, [{ p: [0, 0, -0.45], r: 0.018, s: 'root' }, { p: [0, 0, 0.66], r: 0.022, s: 'root' }], { sides: 6, along: HARD });
  w.loft(ROPE, [{ p: [0, 0, -0.08], r: 0.027, s: 'root' }, { p: [0, 0, 0.08], r: 0.027, s: 'root' }], { sides: 6 });
  w.loft('#6b625c', [{ p: [0, -0.04, 0.72], r: 0.035, s: 'root' }, { p: [0, 0.035, 0.72], r: 0.085, s: 'root' }, { p: [0, 0.06, 0.72], r: 0.09, s: 'root' }], { sides: 8, open: true, along: HARD });
  body.weaponGlow.ball('#ff8a3c', [0, 0.055, 0.72], [0.062, 0.055, 0.062], 'root', { sides: 7, rows: 3 });
  body.base.position.set(0, 0, 0.35);
  body.tip.position.set(0, 0.06, 0.74);
  return body.finish(map);
}
