/** The Faceless Abbot: a very tall fox monk with a blank paper face and sleeves to the floor. */
import { atlas, Body } from './body';
import type { Rect, V3 } from './build';
import { arm, band, hand, mask, sign, tube } from './parts';
import { HARD } from '../shade';

const ROBE = '#44315a', DEEP = '#2c203d', CLAY = '#96674f', PAPER = '#ece6da', FUR = '#b8a9a6', TIP = '#efe9e0', BEAD = '#5b3b36', WOOD = '#3c2b2e', IRON = '#726a70';
const FACE: Rect = { x: 0, y: 0, w: 64, h: 96 }, KESA: Rect = { x: 64, y: 0, w: 48, h: 96 };

export function abbot(): Body {
  const body = new Body(3.0, { thigh: 0.68, shin: 0.66, ankle: 0.12, hipWidth: 0.24, hipsToSpine: 0.16, spineToChest: 0.3, chestToNeck: 0.45, neckToHead: 0.17, shoulderWidth: 0.62, shoulderUp: 0.27, upperArm: 0.56, foreArm: 0.54 },
    { hold: 'glaive', weight: 0.4, float: 0.22, armSpread: 0.22 });
  body.shade = 0.75;
  const map = atlas('abbot', (c) => {
    // Paper, nothing on it but its own creases.
    c.fillStyle = PAPER; c.fillRect(0, 0, 64, 96);
    c.fillStyle = '#ded6c8'; for (let i = 0; i < 90; i++) c.fillRect((i * 41) % 62, (i * 29) % 94, 2, 1);
    c.strokeStyle = '#cfc6ba'; c.lineWidth = 1; c.beginPath(); c.moveTo(31, 0); c.lineTo(34, 40); c.lineTo(30, 96); c.moveTo(0, 62); c.lineTo(22, 70); c.stroke();
    c.fillStyle = '#7b4a74'; c.fillRect(28, 10, 8, 8); c.fillStyle = PAPER; c.fillRect(30, 12, 4, 4);
    // Patchwork over-robe.
    c.fillStyle = CLAY; c.fillRect(64, 0, 48, 96);
    c.fillStyle = '#84573f'; for (let y = 0; y < 96; y += 24) for (let x = 64; x < 112; x += 16) if ((x + y) % 32) c.fillRect(x, y, 16, 24);
    c.fillStyle = '#d5bfa0'; for (let x = 64; x <= 112; x += 16) c.fillRect(x - 1, 0, 2, 96); for (let y = 0; y <= 96; y += 24) c.fillRect(64, y - 1, 48, 2);
  });
  const hips = body.at('hips'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const skirt = body.chain('skirt', 'hips', [[0, hips[1], 0], [0, 0.2, 0]], { stiff: 0.6, gravity: 1.5, damp: 0.9 })[0]!;
  const hem = (a: number, i: number): number => (i % 2 ? 0 : -0.14) - Math.max(0, -Math.cos(a)) * 0.04;
  body.skin.loft(ROBE, [
    { p: [0, 0.18, -0.05], r: [0.66, 0.62], s: skirt, c: DEEP, dy: hem },
    { p: [0, 0.5, -0.03], r: [0.47, 0.44], s: skirt },
    { p: [0, hips[1] - 0.45, 0], r: [0.3, 0.27], s: [skirt, 'hips', 0.4] },
    { p: [0, hips[1] + 0.1, 0], r: [0.19, 0.16], s: 'spine' },
    { p: [0, chest[1] + 0.12, 0], r: [0.29, 0.19], s: 'chest' },
    { p: [0, chest[1] + 0.33, -0.01], r: [0.37, 0.2], s: 'chest' },
    { p: [0, neck[1] + 0.03, -0.02], r: [0.12, 0.11], s: 'chest', c: DEEP },
  ], { sides: 14, open: true });
  // The over-robe, off one shoulder.
  body.skin.sheet('#ffffff', [
    [[0.08, neck[1] - 0.05, 0.19], [0.22, neck[1] - 0.05, 0.19], [0.34, neck[1] - 0.12, 0.13]],
    [[-0.13, chest[1] + 0.13, 0.22], [0.07, chest[1] + 0.07, 0.23], [0.26, chest[1] + 0.02, 0.19]],
    [[-0.22, hips[1] + 0.02, 0.19], [-0.02, hips[1] - 0.04, 0.22], [0.16, hips[1] - 0.06, 0.2]],
    [[-0.3, hips[1] - 0.7, 0.4], [-0.06, hips[1] - 0.76, 0.46], [0.18, hips[1] - 0.72, 0.42]],
  ], (r) => ['chest', 'chest', 'hips', skirt][r]!, KESA);
  band(body, CLAY, [0, hips[1] + 0.12, 0], 0.21, 0.18, 0.12, 'spine', 14);
  body.skin.loft(FUR, [{ p: [0, neck[1] - 0.05, 0], r: 0.09, s: 'chest' }, { p: [0, head[1] + 0.05, 0.03], r: 0.075, s: ['neck', 'head', 0.6] }]);
  // A tall standing collar behind the head.
  body.skin.sheet((r) => (r ? DEEP : CLAY), [
    [[-0.4, neck[1] + 0.3, -0.12], [-0.22, neck[1] + 0.2, -0.24], [0, neck[1] + 0.27, -0.27], [0.22, neck[1] + 0.2, -0.24], [0.4, neck[1] + 0.3, -0.12]],
    [[-0.24, neck[1] - 0.06, -0.08], [-0.13, neck[1] - 0.05, -0.17], [0, neck[1] - 0.05, -0.2], [0.13, neck[1] - 0.05, -0.17], [0.24, neck[1] - 0.06, -0.08]],
  ], 'chest');
  // A loop of great wooden beads.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, x = Math.sin(a) * 0.3, front = (1 - Math.cos(a)) / 2;
    const y = neck[1] + 0.03 - front * 0.62, z = -0.1 + Math.min(1, front * 1.9) * 0.36 - front * front * 0.03;
    body.skin.ball(BEAD, [x * (1 - front * 0.25), y, z], [0.053, 0.053, 0.053], 'chest', { sides: 6, rows: 3 });
  }
  body.skin.ball('#a9835a', [0, neck[1] - 0.66, 0.245], [0.075, 0.085, 0.06], 'chest', { sides: 7, rows: 4 });
  body.skin.spike(TIP, [0, neck[1] - 0.73, 0.245], [0, neck[1] - 1.0, 0.27], 0.035, 'chest', 5);

  // Head: a long fox skull behind a sheet of paper.
  const hy = head[1] + 0.17;
  body.skin.ball(FUR, [0, hy, 0.02], [0.17, 0.2, 0.15], 'head');
  for (const s of [-1, 1]) {
    body.skin.spike(FUR, [s * 0.11, hy + 0.11, 0.02], [s * 0.3, hy + 0.55, -0.04], [0.1, 0.045], 'head', 5, DEEP);
    body.skin.spike(CLAY, [s * 0.12, hy + 0.15, 0.06], [s * 0.26, hy + 0.42, 0.012], [0.045, 0.008], 'head', 3);
    body.skin.spike(TIP, [s * 0.12, hy - 0.07, 0.06], [s * 0.38, hy - 0.14, -0.06], [0.06, 0.09], 'head', 4);
  }
  // Behind the paper: a hollow, and whatever is in it.
  body.skin.ball('#140d1c', [0, hy, 0.1], [0.13, 0.19, 0.08], 'head', { sides: 9 });
  const eye = body.add('within', 'head', [0, hy, 0.18]).name;
  body.glow.ball('#d9b8ff', [0, hy, 0.19], [0.06, 0.095, 0.02], eye, { sides: 8, rows: 4 });
  for (const s of [-1, 1]) body.glow.ball('#f4e9ff', [s * 0.065, hy + 0.06, 0.2], [0.02, 0.028, 0.012], eye, { sides: 6, rows: 3 });
  body.hidden.push(eye);
  const half = (v: number): number => Math.sqrt(Math.max(0.1, 1 - v * v * 0.75)) * (v < 0 ? 1 + v * 0.2 : 1);
  const zig = (r: number): number => (r % 2 ? 0.07 : -0.06) * (r % 9 ? 1 : 0);
  const faceAt: V3 = [0, hy - 0.01, 0.175];
  const fl = body.add('faceL', 'head', [0.14, hy, 0.18]).name, fr = body.add('faceR', 'head', [-0.14, hy, 0.18]).name;
  mask(body, faceAt, 0.38, 0.54, 0.07, FACE, fr, { half, to: 0.5, edge: zig, cols: 4, rows: 9 });
  mask(body, faceAt, 0.38, 0.54, 0.07, FACE, fl, { half, from: 0.5, edge: zig, cols: 4, rows: 9 });

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), el = body.at(`fore${side}`), wr = body.at(`hand${side}`), sh = body.at(`arm${side}`);
    arm(body, side, { color: ROBE, r: [0.11, 0.1, 0.085, 0.1, 0.12] });
    body.skin.ball(ROBE, [sh[0] - x * 0.02, sh[1] - 0.02, 0], [0.13, 0.11, 0.13], ['chest', `arm${side}`, 0.5], { sides: 8 });
    hand(body, side, FUR, 0.13, DEEP);
    // The sleeve: a long bag that drags on the floor.
    const bag = body.chain(`sleeve${side}`, `fore${side}`, [[el[0], el[1], -0.02], [el[0] + x * 0.04, el[1] - 0.6, -0.08], [el[0] + x * 0.1, el[1] - 1.42, -0.16]], { stiff: 0.2, gravity: 6, floor: -0.12, damp: 0.88, hang: 0.9 });
    body.skin.loft(ROBE, [
      { p: [wr[0], el[1] + 0.08, 0], r: [0.1, 0.11], s: `fore${side}` },
      { p: [wr[0] + x * 0.01, wr[1] + 0.14, 0], r: [0.15, 0.2], s: `fore${side}` },
      { p: [wr[0] + x * 0.04, el[1] - 0.65, -0.08], r: [0.11, 0.31], s: bag[0]! },
      { p: [wr[0] + x * 0.08, el[1] - 1.14, -0.14], r: [0.09, 0.31], s: bag[1]!, c: DEEP },
      { p: [wr[0] + x * 0.09, el[1] - 1.34, -0.16], r: [0.08, 0.28], s: bag[1]!, c: CLAY },
      { p: [wr[0] + x * 0.1, el[1] - 1.44, -0.18], r: [0.02, 0.12], s: bag[1]!, c: PAPER },
    ], { sides: 8 });
    band(body, PAPER, [wr[0] + x * 0.012, wr[1] + 0.13, 0], 0.152, 0.205, 0.035, `fore${side}`, 8);
  }
  // Three tails fanned behind: the thing you see through fog.
  [-1, 0, 1].forEach((s) => {
    const up = s ? 0 : 0.5;
    const pts: V3[] = [
      [s * 0.08, hips[1], -0.16], [s * 0.42, hips[1] - 0.16, -0.54], [s * 0.86, hips[1] + 0.08 + up * 0.5, -0.74],
      [s * 1.08, hips[1] + 0.6 + up, -0.7], [s * 0.96 + 0.06, hips[1] + 1.02 + up * 1.2, -0.56], [s * 0.7 + 0.22, hips[1] + 1.08 + up * 1.3, -0.46],
    ];
    const n = body.chain(`tail${s + 1}`, 'hips', pts, { stiff: 0.45, gravity: 0.4, damp: 0.88, maxZ: -0.15 });
    tube(body, FUR, pts, [0.1, 0.11, 0.15, 0.17, 0.11, 0.006], n, { colors: [DEEP, '#574655', '#7d6a78', FUR, TIP, TIP], sides: 8, f: (a) => (Math.round((a * 4) / Math.PI) % 2 ? 0.86 : 1.08) });
  });

  // The censer staff: ringed head, and the censer swinging from it.
  const w = body.weapon;
  w.loft(WOOD, [{ p: [0, 0, -1.3], r: 0.035, s: 'root' }, { p: [0, 0, 1.35], r: 0.04, s: 'root' }], { sides: 6, along: HARD });
  w.spike(IRON, [0, 0, -1.3], [0, 0, -1.48], 0.05, 'root', 4);
  w.loft(IRON, [{ p: [0, 0, 1.3], r: 0.06, s: 'root' }, { p: [0, 0, 1.4], r: 0.05, s: 'root' }], { sides: 8, along: HARD });
  for (let i = 0; i < 16; i++) {
    const at = (j: number): V3 => { const a = (j / 16) * Math.PI * 2; return [0, Math.sin(a) * 0.2, 1.6 + Math.cos(a) * 0.2]; };
    w.loft(IRON, [{ p: at(i), r: 0.022, s: 'root' }, { p: at(i + 1), r: 0.022, s: 'root' }], { sides: 4, along: HARD });
  }
  w.spike(IRON, [0, 0, 1.78], [0, 0, 1.98], 0.04, 'root', 4);
  const hr = body.at('handR');
  const c0: V3 = [hr[0], hr[1], hr[2] + 1.6];
  const censer = body.chain('censer', 'handR', [c0, [c0[0], c0[1] - 0.28, c0[2]], [c0[0], c0[1] - 0.56, c0[2]]], { stiff: 0.05, gravity: 10, damp: 0.92, floor: 0.16, hang: 1 });
  const [c1, c2] = censer as [string, string];
  body.skin.loft(IRON, [{ p: c0, r: 0.012, s: c1 }, { p: [c0[0], c0[1] - 0.28, c0[2]], r: 0.012, s: [c1, c2, 0.5] }, { p: [c0[0], c0[1] - 0.42, c0[2]], r: 0.012, s: c2 }], { sides: 4, along: HARD });
  body.skin.loft(IRON, [
    { p: [c0[0], c0[1] - 0.4, c0[2]], r: 0.03, s: c2 }, { p: [c0[0], c0[1] - 0.46, c0[2]], r: 0.14, s: c2 }, { p: [c0[0], c0[1] - 0.5, c0[2]], r: 0.11, s: c2 },
    { p: [c0[0], c0[1] - 0.53, c0[2]], r: 0.14, s: c2 }, { p: [c0[0], c0[1] - 0.63, c0[2]], r: 0.17, s: c2 }, { p: [c0[0], c0[1] - 0.71, c0[2]], r: 0.07, s: c2 },
  ], { sides: 8, along: HARD });
  body.glow.loft('#ff9a50', [{ p: [c0[0], c0[1] - 0.464, c0[2]], r: 0.118, s: c2 }, { p: [c0[0], c0[1] - 0.525, c0[2]], r: 0.118, s: c2 }], { sides: 8, open: true });
  body.base.position.set(0, 0, 0.6);
  body.tip.position.set(0, 0, 1.75);
  body.extra = ({ phase, dt, time }) => {
    const open = phase > 1 ? 1 : 0;
    const k = 1 - Math.exp(-3 * dt);
    for (const s of [1, -1]) {
      const face = body.bone(s > 0 ? 'faceL' : 'faceR');
      face.rotation.y += (s * open * 0.85 - face.rotation.y) * k;
      face.rotation.z += (-s * open * 0.16 - face.rotation.z) * k;
    }
    const inner = body.bone('within');
    const size = open ? 1 + Math.sin(time * 6) * 0.06 : 0.001;
    inner.scale.setScalar(inner.scale.x + (size - inner.scale.x) * k);
  };
  return body.finish(map);
}
