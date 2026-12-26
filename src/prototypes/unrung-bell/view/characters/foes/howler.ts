/** A thin upright wolf in a paper mask, with a hooked blade. */
import { atlas, Body } from './body';
import type { Rect } from './build';
import { arm, foot, hand, leg, mask, ruff, sign, tube } from './parts';
import { HARD } from '../shade';

const FUR = '#665a68', DARK = '#3b3342', PALE = '#9c8f94', PAPER = '#efe7d4', WRAP = '#b2a58c', CLOTH = '#4d4558', CLAW = '#d8d0c4';
const FACE: Rect = { x: 0, y: 0, w: 64, h: 64 };

export function howler(): Body {
  const body = new Body(1.8, { thigh: 0.46, shin: 0.44, ankle: 0.09, hipWidth: 0.22, hipsToSpine: 0.1, spineToChest: 0.18, chestToNeck: 0.23, neckToHead: 0.09, shoulderWidth: 0.38, shoulderUp: 0.15, upperArm: 0.32, foreArm: 0.31 },
    { hold: 'blade', weight: 0.35, hunch: 1, armSpread: 0.12 });
  body.shade = 0.45;
  const map = atlas('howler', (c) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#d9cdb4'; for (let i = 0; i < 40; i++) c.fillRect((i * 29) % 62, (i * 17) % 62, 2, 1);
    c.fillStyle = '#2a1d2f';
    // Two smiling-shut eye holes and a painted brow dot: friendly, and wrong.
    for (const x of [17, 47]) { c.beginPath(); c.ellipse(x, 28, 10, 7, x < 32 ? 0.35 : -0.35, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#7b4a74';
    c.beginPath(); c.arc(32, 9, 4, 0, Math.PI * 2); c.fill();
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(32 + s * (16 + i * 4) - 1, 40 + i * 4, 3, 9 - i * 2);
    c.fillRect(30, 50, 4, 14);
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  // Narrow waist, deep chest, shoulders thrown forward.
  body.skin.loft(FUR, [
    { p: [0, hips[1] - 0.09, -0.01], r: [0.1, 0.09], s: 'hips' },
    { p: [0, hips[1] + 0.02, 0], r: [0.14, 0.11], s: 'hips' },
    { p: [0, spine[1] + 0.05, 0], r: [0.09, 0.08], s: 'spine' },
    { p: [0, chest[1] + 0.02, 0.01], r: [0.17, 0.14], s: ['spine', 'chest', 0.8] },
    { p: [0, chest[1] + 0.14, -0.01], r: [0.22, 0.15], s: 'chest' },
    { p: [0, neck[1] - 0.02, -0.01], r: [0.13, 0.11], s: 'chest' },
    { p: [0, neck[1] + 0.05, 0.03], r: 0.065, s: 'neck' },
    { p: [0, head[1] + 0.05, 0.06], r: 0.07, s: ['neck', 'head', 0.7] },
  ], { sides: 8 });
  ruff(body, PALE, [0, neck[1] - 0.01, 0.01], 0.11, 0.25, 0.14, 'chest', 8);
  // Head: skull, muzzle under the mask, tall ears.
  const hy = head[1] + 0.11;
  body.skin.ball(FUR, [0, hy, 0.07], [0.13, 0.125, 0.13], 'head');
  body.skin.loft(PALE, [
    { p: [0, hy - 0.05, 0.12], r: [0.085, 0.065], s: 'head' },
    { p: [0, hy - 0.07, 0.25], r: [0.05, 0.042], s: 'head' },
    { p: [0, hy - 0.075, 0.335], r: [0.028, 0.026], s: 'head' },
  ], { sides: 6 });
  body.skin.ball(DARK, [0, hy - 0.062, 0.34], [0.026, 0.022, 0.022], 'head', { sides: 6, rows: 3 });
  for (const s of [-1, 1]) {
    body.skin.spike(FUR, [s * 0.075, hy + 0.07, 0.04], [s * 0.17, hy + 0.36, -0.03], [0.062, 0.035], 'head', 5, DARK);
    body.skin.spike(PALE, [s * 0.08, hy + 0.09, 0.063], [s * 0.15, hy + 0.27, 0.012], [0.028, 0.008], 'head', 3);
    body.skin.spike(PALE, [s * 0.1, hy - 0.03, 0.06], [s * 0.24, hy - 0.1, 0.0], [0.03, 0.045], 'head', 4);
  }
  mask(body, [0, hy + 0.035, 0.165], 0.25, 0.2, 0.05, FACE, 'head', { half: (v) => (v > 0 ? 1 - v * v * 0.25 : 1 + v * 0.55) });
  for (const s of [-1, 1]) {
    body.glow.ball('#dff5c4', [s * 0.056, hy + 0.045, 0.213], [0.021, 0.015, 0.008], 'head', { sides: 7, rows: 3 });
    // Ties holding the mask on.
    body.skin.loft(DARK, [{ p: [s * 0.12, hy + 0.05, 0.16], r: 0.008, s: 'head' }, { p: [s * 0.14, hy + 0.06, 0.04], r: 0.008, s: 'head' }], { sides: 4 });
  }
  for (const side of ['L', 'R'] as const) {
    const x = sign(side);
    arm(body, side, { color: FUR, lower: DARK, r: [0.068, 0.062, 0.038, 0.052, 0.03] });
    hand(body, side, DARK, 0.085, CLAW);
    // Elbow tuft and a wrist wrap.
    const el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    body.skin.spike(PALE, [el[0], el[1] + 0.02, -0.02], [el[0] + x * 0.02, el[1] + 0.02, -0.12], 0.03, `fore${side}`);
    body.skin.loft(WRAP, [{ p: [wr[0], wr[1] + 0.12, 0], r: 0.047, s: `fore${side}` }, { p: [wr[0], wr[1] + 0.02, 0], r: 0.036, s: `fore${side}` }], { open: true });
    // Dog legs: knee forward, hock back.
    leg(body, side, { color: FUR, lower: DARK, r: [0.09, 0.085, 0.05, 0.045, 0.032], bend: [0.05, 0.085, -0.1] });
    foot(body, side, DARK, 0.055, 0.17, CLAW);
  }
  // Ragged hakama rags front and back.
  for (const z of [1, -1]) {
    const bone = body.chain(z > 0 ? 'clothF' : 'clothB', 'hips', [[0, hips[1] - 0.02, z * 0.12], [0, hips[1] - 0.4, z * 0.15]], { stiff: 0.5, gravity: 3, maxZ: z > 0 ? undefined : -0.05 })[0]!;
    const top = hips[1] + 0.04;
    body.skin.sheet(CLOTH, [
      [[-0.14, top, z * 0.085], [-0.07, top, z * 0.12], [0, top, z * 0.125], [0.07, top, z * 0.12], [0.14, top, z * 0.085]],
      [[-0.18, top - 0.27, z * 0.14], [-0.09, top - 0.36, z * 0.165], [0, top - 0.24, z * 0.16], [0.09, top - 0.48, z * 0.165], [0.18, top - 0.3, z * 0.14]],
    ], (r) => (r ? bone : 'hips'));
  }
  body.skin.loft(WRAP, [{ p: [0, hips[1] + 0.02, 0], r: [0.15, 0.12], s: 'hips' }, { p: [0, hips[1] + 0.09, 0], r: [0.12, 0.1], s: 'spine' }], { sides: 9, open: true });
  // A big brush of a tail, curled up at the end.
  const tail = [[0, hips[1] - 0.01, -0.09], [0, hips[1] - 0.14, -0.34], [0, hips[1] - 0.2, -0.6], [0, hips[1] - 0.08, -0.82], [0, hips[1] + 0.12, -0.92]] as const;
  const names = body.chain('tail', 'hips', tail, { stiff: 0.3, gravity: 1.5, maxZ: -0.2 });
  tube(body, FUR, tail, [0.04, 0.095, 0.13, 0.09, 0.01], names, { colors: [FUR, FUR, FUR, PALE, PALE] });

  // Hooked blade, held along +Z.
  const w = body.weapon;
  w.loft('#4a3b33', [{ p: [0, 0, -0.14], r: 0.028, s: 'root' }, { p: [0, 0, 0.2], r: 0.022, s: 'root' }], { sides: 6, along: HARD });
  w.loft(WRAP, [{ p: [0, 0, -0.06], r: 0.031, s: 'root' }, { p: [0, 0, 0.08], r: 0.031, s: 'root' }], { sides: 6 });
  w.loft('#b9bcc8', [
    { p: [0, 0, 0.18], r: [0.016, 0.03], s: 'root' }, { p: [0, -0.015, 0.4], r: [0.014, 0.05], s: 'root' }, { p: [0, 0.0, 0.6], r: [0.012, 0.062], s: 'root' },
    { p: [0, 0.09, 0.75], r: [0.012, 0.075], s: 'root' }, { p: [0, 0.23, 0.76], r: [0.008, 0.05], s: 'root' }, { p: [0, 0.31, 0.64], r: [0.002, 0.004], s: 'root' },
  ], { sides: 4, along: HARD });
  body.base.position.set(0, 0, 0.22);
  body.tip.position.set(0, 0.1, 0.77);
  return body.finish(map);
}
