/** The Threadbare General: a fallen champion in worn bronze, under a great crest and a torn crimson cloak. */
import { atlas, Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { arm, band, foot, hand, hoop, leg, meander, rod, sign, stroke } from './parts';
import { HARD } from '../shade';

const BRONZE = '#b8752e', BRONZE_DEEP = '#8a4a24', GOLD = '#f6c450', CRIMSON = '#8e1428', WINE = '#4c0c1e', LEATHER = '#54201c', SKIN = '#3d8078', INKED = '#180a16', GHOST = '#9dffb8', BURN = '#ffb040';
const CUIRASS: Rect = { x: 0, y: 0, w: 64, h: 48 }, HELM: Rect = { x: 64, y: 0, w: 64, h: 32 }, CAPE: Rect = { x: 0, y: 48, w: 80, h: 80 }, CREST: Rect = { x: 80, y: 48, w: 40, h: 40 }, STRAP: Rect = { x: 80, y: 90, w: 16, h: 36 };

function paintSheet(c: CanvasRenderingContext2D): void {
  // Muscled bronze, seen from the front: hot planes above, ink under every swell.
  c.fillStyle = BRONZE; c.fillRect(0, 0, 64, 48);
  for (const s of [-1, 1]) {
    const x = (v: number): number => 32 + s * v;
    c.fillStyle = '#f0b852'; c.beginPath(); c.moveTo(x(1.5), 8); c.quadraticCurveTo(x(12), 5, x(17), 9); c.quadraticCurveTo(x(14), 16, x(2), 16); c.fill();
    stroke(c, INKED, [x(0.5), 18], [x(12), 22], [x(19), 10], 4.2);
    stroke(c, BRONZE_DEEP, [x(2), 7], [x(9), 2], [x(19), 6], 2.2);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#e9ac48'; c.fillRect(32 + s * 5 - 3.4, 22 + i * 6, 6.8, 3);
      stroke(c, INKED, [x(1), 26 + i * 6], [x(6), 29 + i * 6], [x(10), 24 + i * 6], 1.8);
      stroke(c, BRONZE_DEEP, [x(20), 19 + i * 5], [x(15), 20 + i * 5], [x(12), 25 + i * 5], 2.6);
    }
    stroke(c, INKED, [x(24), 8], [x(17), 24], [x(21), 44], 4);
  }
  stroke(c, INKED, [32, 6], [33, 24], [32, 42], 2.2);
  // The company's mark: a broken bell on the breast.
  c.fillStyle = GOLD; c.beginPath(); c.arc(32, 9, 4.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = INKED; c.beginPath(); c.moveTo(29, 11.5); c.quadraticCurveTo(29, 5.5, 32, 5.5); c.quadraticCurveTo(35, 5.5, 35, 11.5); c.lineTo(33, 11.5); c.lineTo(31.4, 8.5); c.lineTo(32.4, 7.5); c.lineTo(31, 11.5); c.fill();
  c.fillStyle = GOLD; c.fillRect(0, 0, 64, 2.6);
  c.fillStyle = INKED; c.fillRect(0, 2.6, 64, 0.8);
  c.fillStyle = WINE; c.fillRect(0, 42, 64, 6);
  meander(c, GOLD, 0.6, 43, 4, 13);

  // Helm: bronze with the dark T of the face, cheeks trimmed in gold.
  c.fillStyle = BRONZE; c.fillRect(64, 0, 64, 32);
  c.fillStyle = '#efb64e'; c.fillRect(82, 3, 28, 6);
  stroke(c, BRONZE_DEEP, [96, 1], [82, 4], [70, 22], 5);
  stroke(c, BRONZE_DEEP, [96, 1], [110, 4], [122, 22], 5);
  c.fillStyle = INKED;
  c.beginPath(); c.moveTo(81, 13); c.quadraticCurveTo(88, 15, 96, 18.5); c.quadraticCurveTo(104, 15, 111, 13); c.lineTo(108, 21); c.lineTo(99.5, 22.5); c.lineTo(100.5, 32); c.lineTo(91.5, 32); c.lineTo(92.5, 22.5); c.lineTo(84, 21); c.closePath(); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.stroke();
  for (const s of [-1, 1]) {
    stroke(c, INKED, [96 + s * 1, 11], [96 + s * 10, 8], [96 + s * 21, 12], 2.4);
    stroke(c, INKED, [96 + s * 22, 14], [96 + s * 14, 26], [96 + s * 17, 32], 2);
    stroke(c, GOLD, [96 + s * 30, 30], [96 + s * 20, 26], [96 + s * 10, 30], 1.6);
  }
  c.fillStyle = GOLD; c.fillRect(64, 30, 26, 2); c.fillRect(102, 30, 26, 2);

  // The cloak: deep crimson, long ink folds, a gold key pattern run along the bottom and sides.
  c.save(); c.beginPath(); c.rect(0, 48, 80, 80); c.clip();
  c.fillStyle = '#7c1024'; c.fillRect(0, 48, 80, 80);
  for (const [x, lean, w] of [[14, -5, 8], [28, -2, 6], [46, 2, 9], [62, 4, 7], [72, 7, 5]] as const) {
    stroke(c, '#a31a30', [x + 5, 126], [x + 5 - lean, 90], [x + 3, 56], w * 0.7);
    stroke(c, '#38071a', [x - 1, 128], [x - 3 + lean, 94], [x, 50], w);
  }
  c.fillStyle = INKED; c.fillRect(0, 95, 80, 14);
  c.fillStyle = GOLD; c.fillRect(0, 95, 80, 1.5); c.fillRect(0, 107.5, 80, 1.5);
  meander(c, GOLD, 1, 98, 7.4, 9);
  for (const x of [1.5, 76]) { c.fillStyle = GOLD; c.fillRect(x, 48, 2.5, 80); c.fillStyle = INKED; c.fillRect(x + (x < 10 ? 2.5 : -1.2), 48, 1.2, 80); }
  // Moth and blade holes.
  for (const [x, y, r] of [[22, 116, 2.6], [57, 82, 1.8], [64, 119, 3], [12, 74, 1.2]] as const) { c.fillStyle = INKED; c.beginPath(); c.ellipse(x, y, r * 0.6, r * 1.5, 0.4, 0, Math.PI * 2); c.fill(); }
  c.restore();

  // Horsehair: dark roots, bright ends, inked strand by strand.
  c.fillStyle = CRIMSON; c.fillRect(80, 48, 40, 40);
  c.fillStyle = '#b32234'; c.fillRect(80, 76, 40, 12);
  c.fillStyle = WINE; c.fillRect(80, 48, 40, 7);
  for (let i = 0; i < 17; i++) stroke(c, i % 3 ? '#38071a' : INKED, [81 + i * 2.4, 48], [84 + i * 2.4, 66], [81 + i * 2.4 + (i % 4), 80 + (i % 5) * 2], 1.5);

  // A skirt strap: leather, edged and studded in gold.
  c.fillStyle = LEATHER; c.fillRect(80, 90, 16, 36);
  c.fillStyle = GOLD; c.fillRect(80, 90, 2, 36); c.fillRect(94, 90, 2, 36); c.fillRect(80, 113, 16, 3);
  stroke(c, INKED, [88, 92], [89, 102], [88, 112], 3);
  c.beginPath(); c.fillStyle = GOLD; c.arc(88, 120, 3.4, 0, Math.PI * 2); c.fill();
}

export function general(): Body {
  const body = new Body(2.3, { thigh: 0.56, shin: 0.54, ankle: 0.11, hipWidth: 0.26, hipsToSpine: 0.13, spineToChest: 0.23, chestToNeck: 0.33, neckToHead: 0.11, shoulderWidth: 0.58, shoulderUp: 0.21, upperArm: 0.42, foreArm: 0.4 },
    { hold: 'glaive', weight: 0.55, hunch: 0.5, armSpread: 0.14 });
  body.shade = 0.7;
  const map = atlas('general', paintSheet);
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const k = body.skin;

  // Cuirass, built from the collar down so the painting hangs the right way up.
  const torso = (y: number, rx: number, rz: number, s: Skin, z = 0): Ring => ({ p: [0, y, z], r: [rx, rz], s });
  k.loft('#ffffff', [
    torso(neck[1] + 0.02, 0.13, 0.1, 'chest', -0.01),
    torso(neck[1] - 0.05, 0.29, 0.17, 'chest', -0.01),
    torso(chest[1] + 0.17, 0.3, 0.205, 'chest', 0.01),
    torso(chest[1] + 0.06, 0.245, 0.18, 'chest', 0.015),
    torso(spine[1] + 0.1, 0.168, 0.128, ['spine', 'chest', 0.5]),
    torso(spine[1] - 0.02, 0.172, 0.135, 'spine'),
    torso(hips[1] + 0.05, 0.2, 0.165, 'hips'),
  ], { sides: 16, rect: CUIRASS, twist: -Math.PI, open: true });
  k.loft(LEATHER, [torso(hips[1] - 0.16, 0.16, 0.125, 'hips'), torso(hips[1] + 0.08, 0.175, 0.14, 'hips')], { sides: 10 });
  k.loft(SKIN, [torso(neck[1] - 0.02, 0.1, 0.09, 'neck'), { p: [0, head[1] + 0.08, 0.05], r: 0.07, s: ['neck', 'head', 0.7] }], { sides: 8 });
  band(body, GOLD, [0, neck[1] + 0.02, -0.005], 0.135, 0.108, 0.04, 'chest', 14);
  band(body, INKED, [0, hips[1] + 0.085, 0], 0.203, 0.17, 0.075, 'hips', 16);
  band(body, GOLD, [0, hips[1] + 0.11, 0], 0.207, 0.174, 0.018, 'hips', 16);
  k.ball(GOLD, [0, hips[1] + 0.085, 0.178], [0.055, 0.055, 0.025], 'hips', { sides: 10, rows: 4 });

  // Helm.
  const hy = head[1] + 0.14, hz = 0.05;
  const dome = (dy: number, rx: number, rz: number, z = 0): Ring => ({ p: [0, hy + dy, hz + z], r: [rx, rz], s: 'head' });
  k.loft('#ffffff', [
    dome(0.175, 0.03, 0.035, -0.015), dome(0.145, 0.105, 0.12, -0.01), dome(0.085, 0.145, 0.165), dome(0.015, 0.15, 0.17), dome(-0.055, 0.143, 0.16), dome(-0.125, 0.13, 0.14, -0.005), dome(-0.15, 0.14, 0.15, -0.01),
  ], { sides: 18, rect: HELM, twist: -Math.PI });
  // Brow ridge, nose bar and the pointed cheeks below the rim.
  for (const s of [-1, 1]) {
    rod(body, GOLD, [[0, hy + 0.043, hz + 0.182], [s * 0.075, hy + 0.078, hz + 0.158], [s * 0.138, hy + 0.082, hz + 0.08]], [0.017, 0.015, 0.006], 'head');
    const cheek = s > 0 ? body.add('maskOff', 'head', [0, hy, 0.2]).name : 'head';
    k.sheet((r) => (r === 2 ? GOLD : BRONZE), [
      [[s * 0.13, hy - 0.1, hz + 0.02], [s * 0.045, hy - 0.12, hz + 0.155]],
      [[s * 0.115, hy - 0.175, hz + 0.045], [s * 0.045, hy - 0.18, hz + 0.16]],
      [[s * 0.075, hy - 0.215, hz + 0.09], [s * 0.04, hy - 0.265, hz + 0.155]],
    ], cheek);
    // Temple wings; the left one is torn off with the cheek in the second phase.
    k.sheet((r) => (r === 1 ? GOLD : BRONZE), [
      [[s * 0.155, hy + 0.05, hz + 0.08], [s * 0.158, hy + 0.06, hz - 0.03]],
      [[s * 0.19, hy + 0.11, hz + 0.01], [s * 0.165, hy + 0.01, hz - 0.09]],
      [[s * 0.2, hy + 0.19, hz - 0.13], [s * 0.18, hy + 0.09, hz - 0.14]],
    ], cheek);
    if (s > 0) rod(body, GOLD, [[0.03, hy + 0.01, hz + 0.19], [0.135, hy + 0.04, hz + 0.135]], [0.012, 0.008], cheek);
    // The eyes: two slanted slivers in the dark.
    body.glow.tri(GHOST, [s * 0.022, hy + 0.006, hz + 0.186], [s * 0.1, hy + 0.048, hz + 0.155], [s * 0.075, hy + 0.004, hz + 0.17], 'head');
    body.glow.tri('#e8fff0', [s * 0.035, hy + 0.01, hz + 0.188], [s * 0.083, hy + 0.033, hz + 0.17], [s * 0.066, hy + 0.012, hz + 0.178], 'head');
  }
  rod(body, BRONZE, [[0, hy + 0.09, hz + 0.175], [0, hy, hz + 0.196], [0, hy - 0.055, hz + 0.182]], [0.016, 0.015, 0.003], 'head');
  // Neck guard.
  k.sheet((r) => (r ? GOLD : BRONZE_DEEP), [
    [[-0.13, hy - 0.11, hz - 0.03], [-0.08, hy - 0.11, hz - 0.12], [0, hy - 0.11, hz - 0.15], [0.08, hy - 0.11, hz - 0.12], [0.13, hy - 0.11, hz - 0.03]],
    [[-0.19, hy - 0.19, hz - 0.05], [-0.12, hy - 0.2, hz - 0.18], [0, hy - 0.22, hz - 0.22], [0.12, hy - 0.2, hz - 0.18], [0.19, hy - 0.19, hz - 0.05]],
  ], 'head');

  // The crest: a great sweep of horsehair from brow to back, ragged along the outer edge.
  const root: (readonly [number, number])[] = [[0.11, 0.16], [0.16, 0.11], [0.185, 0.03], [0.19, -0.05], [0.16, -0.12], [0.1, -0.165], [0.02, -0.185], [-0.07, -0.19], [-0.16, -0.2]];
  const edge: (readonly [number, number])[] = [[0.2, 0.3], [0.37, 0.24], [0.43, 0.08], [0.53, -0.07], [0.4, -0.23], [0.39, -0.39], [0.14, -0.41], [0.03, -0.53], [-0.43, -0.46]];
  const crest = (side: number): V3[][] => [0, 0.55, 1].map((t) => root.map(([y, z], i) => {
    const [ey, ez] = edge[i]!;
    return [side * [0.065, 0.11, 0.06][t === 0 ? 0 : t === 1 ? 2 : 1]!, hy + y + (ey - y) * t, hz + z + (ez - z) * t] as V3;
  }));
  const left = crest(1), right = crest(-1);
  for (const side of [left, right]) k.sheet('#ffffff', side, 'head', CREST);
  // Closed over the top, so it is a full plume from the front too.
  k.sheet(CRIMSON, [left[2]!, left[2]!.map((p, i) => [0, p[1] + (i % 2 ? 0.055 : 0.01), p[2]] as V3), right[2]!], 'head');
  rod(body, GOLD, root.map(([y, z]) => [0, hy + y - 0.006, hz + z] as V3), [0.026, 0.038, 0.042, 0.042, 0.04, 0.036, 0.03, 0.022, 0.008], 'head', { sides: 6 });

  // Shown once the guard is gone: the helm split, and the eye burning through it.
  const bared = body.add('bared', 'head', [0.06, hy + 0.025, hz + 0.19]).name;
  body.hidden.push(bared);
  const flame = body.add('burn', bared, [0.065, hy + 0.025, hz + 0.19]).name;
  body.glow.tri(BURN, [0.02, hy, hz + 0.197], [0.2, hy + 0.14, hz + 0.13], [0.09, hy - 0.025, hz + 0.19], flame);
  body.glow.tri('#ff7a20', [0.07, hy + 0.04, hz + 0.19], [0.13, hy + 0.2, hz + 0.13], [0.12, hy + 0.04, hz + 0.175], flame);
  body.glow.tri('#fff2c0', [0.038, hy + 0.007, hz + 0.2], [0.098, hy + 0.047, hz + 0.182], [0.075, hy + 0.004, hz + 0.195], flame);
  for (const [a, b, r] of [[[0.09, 0.05, 0.172], [0.17, 0.15, 0.09], 0.02], [[0.11, 0.035, 0.162], [0.19, 0.06, 0.05], 0.014]] as const) rod(body, '#ff7a20', [[a[0], hy + a[1], hz + a[2]], [b[0], hy + b[1], hz + b[2]]], [r, 0.002], flame, { glow: true, sides: 4 });
  for (const path of [[[0.09, 0.05], [0.055, 0.1], [0.085, 0.125], [0.035, 0.165]], [[0.06, -0.01], [0.085, -0.07], [0.06, -0.09], [0.08, -0.14]], [[-0.07, 0.09], [-0.1, 0.12], [-0.08, 0.14]]] as const) {
    const on = ([x, y]: readonly [number, number]): V3 => {
      const rz = y > 0.14 ? 0.11 : y > 0.08 ? 0.162 : 0.17;
      return [x, hy + y, hz + rz * Math.sqrt(Math.max(0.1, 1 - (x / 0.155) ** 2)) + 0.008];
    };
    rod(body, BURN, path.map(on), [0.008, 0.007, 0.006, 0.002], bared, { glow: true, sides: 4 });
  }

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), wr = body.at(`hand${side}`), el = body.at(`fore${side}`), kn = body.at(`shin${side}`), an = body.at(`foot${side}`);
    const fore = `fore${side}`, shin = `shin${side}`;
    arm(body, side, { color: SKIN, r: [0.095, 0.098, 0.058, 0.074, 0.044], sides: 10 });
    hand(body, side, SKIN, 0.125);
    k.loft(BRONZE, [{ p: [wr[0], el[1] - 0.06, 0], r: 0.084, s: fore }, { p: [wr[0], el[1] - 0.15, 0], r: 0.088, s: fore }, { p: [wr[0], wr[1] + 0.05, 0], r: 0.058, s: fore }], { sides: 10 });
    band(body, GOLD, [wr[0], el[1] - 0.06, 0], 0.09, 0.09, 0.028, fore, 10);
    band(body, GOLD, [wr[0], wr[1] + 0.06, 0], 0.064, 0.064, 0.028, fore, 10);
    k.spike(BRONZE_DEEP, [wr[0] + x * 0.04, el[1] - 0.06, -0.04], [wr[0] + x * 0.12, el[1] + 0.1, -0.14], [0.04, 0.03], fore, 5, GOLD);

    leg(body, side, { color: SKIN, r: [0.125, 0.118, 0.07, 0.072, 0.044], sides: 10 });
    k.loft(BRONZE, [
      { p: [an[0], kn[1] + 0.1, 0.035], r: [0.04, 0.045], s: shin }, { p: [an[0], kn[1] - 0.01, 0.02], r: [0.084, 0.09], s: shin }, { p: [an[0], kn[1] - 0.17, -0.005], r: [0.09, 0.094], s: shin },
      { p: [an[0], an[1] + 0.13, 0], r: [0.058, 0.062], s: shin }, { p: [an[0], an[1] + 0.03, 0], r: [0.074, 0.078], s: shin },
    ], { sides: 10 });
    rod(body, GOLD, [[an[0], kn[1] + 0.09, 0.075], [an[0], kn[1] - 0.02, 0.118], [an[0], kn[1] - 0.18, 0.096], [an[0], an[1] + 0.1, 0.064]], [0.014, 0.02, 0.014, 0.004], shin);
    k.spike(GOLD, [an[0], kn[1] - 0.02, 0.08], [an[0] + x * 0.05, kn[1] + 0.13, 0.14], [0.04, 0.03], shin, 5);
    band(body, GOLD, [an[0], an[1] + 0.04, 0], 0.078, 0.082, 0.025, shin, 10);
    foot(body, side, LEATHER, 0.082, 0.25);
    band(body, GOLD, [an[0], an[1] * 0.75, 0.095], 0.088, 0.02, 0.025, `foot${side}`, 8);
  }

  // Pteruges: studded leather strips. The front ones ride the apron spring, the sides their own.
  const apron = body.chain('apron', 'hips', [[0, hips[1], 0.15], [0, hips[1] - 0.6, 0.18]], { stiff: 0.45, gravity: 3 })[0]!;
  const tassets = (['L', 'R'] as const).map((side) => body.chain(`tasset${side}`, 'hips', [[sign(side) * 0.19, hips[1] + 0.03, 0], [sign(side) * 0.25, hips[1] - 0.4, 0]], { stiff: 0.7, gravity: 3 })[0]!);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.PI / 14, w = 0.23;
    const front = Math.cos(a) > 0.45, mid = Math.abs(Math.sin(a)) > 0.7;
    const bone = front ? apron : mid ? tassets[Math.sin(a) > 0 ? 0 : 1]! : 'hips';
    const at = (d: number, y: number, r: number): V3 => [Math.sin(a + d) * r, hips[1] + y, Math.cos(a + d) * r * 0.82];
    const len = 0.34 + (i % 3) * 0.025;
    k.sheet('#ffffff', [
      [at(-w, 0.05, 0.195), at(0, 0.05, 0.2), at(w, 0.05, 0.195)],
      [at(-w * 0.95, -0.17, 0.245), at(0, -0.17, 0.258), at(w * 0.95, -0.17, 0.245)],
      [at(-w * 0.8, -len + 0.04, 0.27), at(0, -len - 0.02, 0.285), at(w * 0.8, -len + 0.04, 0.27)],
    ], (r) => (r ? bone : 'hips'), STRAP);
  }
  // A torn sash trailing behind.
  const tail = [[0, hips[1] + 0.06, -0.16], [0.02, hips[1] - 0.2, -0.36], [0.05, hips[1] - 0.44, -0.54], [0.1, hips[1] - 0.64, -0.72], [0.15, hips[1] - 0.72, -0.9]] as const;
  const tn = body.chain('tail', 'hips', tail, { stiff: 0.3, gravity: 1.5, maxZ: -0.2 });
  k.sheet((r, c) => (r > 2 && c !== 1 ? WINE : CRIMSON), tail.map((p, i) => {
    const w = [0.06, 0.09, 0.1, 0.1, 0.09][i]!;
    return [[p[0] - w, p[1], p[2]], [p[0], p[1] + (i === 4 ? 0.1 : -0.01), p[2]], [p[0] + w * 0.8, p[1] - (i === 4 ? 0.1 : 0), p[2]]] as V3[];
  }), (r) => (r === 0 ? 'hips' : tn[r - 1]!));

  // One great shoulder: a domed guard with two lames under it and a swept horn.
  const sh = body.at('armL'), pauld: Skin = ['chest', 'armL', 0.55];
  const guard = (x: number, y: number, rx: number, rz: number): Ring => ({ p: [sh[0] + x, sh[1] + y, 0], r: [rx, rz], s: pauld });
  for (let i = 2; i >= 0; i--) {
    const x = 0.035 + i * 0.055, y = 0.05 - i * 0.085, r = 0.215 - i * 0.02;
    k.loft(i === 1 ? BRONZE_DEEP : BRONZE, [guard(x + 0.03, y - 0.095, r, r * 1.08), guard(x, y - 0.01, r * 0.9, r * 0.98), guard(x - 0.025, y + 0.07, r * 0.66, r * 0.72), guard(x - 0.045, y + 0.115, r * 0.22, r * 0.25)], { sides: 14 });
    band(body, i ? GOLD : INKED, [sh[0] + x + 0.028, sh[1] + y - 0.088, 0], r * 1.02, r * 1.1, 0.028, pauld, 14);
    if (!i) band(body, GOLD, [sh[0] + x + 0.022, sh[1] + y - 0.055, 0], r * 0.985, r * 1.06, 0.022, pauld, 14);
  }
  rod(body, GOLD, [[sh[0] - 0.04, sh[1] + 0.15, 0], [sh[0] + 0.14, sh[1] + 0.25, -0.02], [sh[0] + 0.3, sh[1] + 0.36, -0.06], [sh[0] + 0.34, sh[1] + 0.52, -0.1]], [0.07, 0.055, 0.032, 0.003], pauld, { sides: 7 });
  for (const z of [-0.18, 0.18]) k.ball(GOLD, [sh[0] + 0.1, sh[1] + 0.06, z], [0.028, 0.028, 0.028], pauld, { sides: 6, rows: 3 });
  const sr = body.at('armR');
  k.ball(LEATHER, [sr[0] + 0.01, sr[1] + 0.03, 0], [0.13, 0.11, 0.14], ['chest', 'armR', 0.55], { sides: 10 });
  band(body, GOLD, [sr[0] - 0.01, sr[1] + 0.02, 0], 0.133, 0.145, 0.025, ['chest', 'armR', 0.55], 12);

  // The cloak, on two sprung chains so it can ripple. It hangs from a bone of its own, so it can be torn off.
  const cape = body.add('cape', 'chest', [0, neck[1] - 0.05, -0.17]).name;
  const drop = [neck[1] - 0.05, neck[1] - 0.55, neck[1] - 1.05, 0.28];
  const back = [-0.2, -0.33, -0.43, -0.5];
  const names = [1, -1].map((x) => body.chain(x > 0 ? 'capeL' : 'capeR', cape, drop.map((y, i) => [x * (0.3 + i * 0.12), y, back[i]!] as V3), { stiff: 0.1, gravity: 5, damp: 0.9, maxZ: -0.08 }));
  const cols = 12;
  // Rags and points along the hem, one long tail to a side.
  const hem = [0.02, 0.24, -0.08, 0.2, 0.08, 0.34, 0.0, 0.16, -0.14, 0.4, 0.1, 0.22, -0.02];
  const rows: { y: number; z: number; w: number; bone: number }[] = [
    { y: drop[0]!, z: back[0]!, w: 0.34, bone: -1 }, { y: drop[1]!, z: back[1]!, w: 0.5, bone: 0 }, { y: drop[2]!, z: back[2]!, w: 0.66, bone: 1 },
    { y: (drop[2]! + drop[3]!) / 2 + 0.04, z: -0.485, w: 0.76, bone: 2 }, { y: drop[3]!, z: back[3]!, w: 0.82, bone: 2 },
  ];
  const grid: V3[][] = rows.map(({ y, z, w }, r) => Array.from({ length: cols + 1 }, (_, c) => {
    const u = c / cols * 2 - 1;
    const fold = r ? (c % 2 ? -0.035 : 0.015) * (r / 4) : 0;
    return [u * w, y + (r === 4 ? hem[c]! : 0), z - (1 - u * u) * 0.07 + fold] as V3;
  }));
  // Seen from behind, so the painting reads the right way from there.
  k.sheet('#ffffff', grid.map((row) => [...row].reverse()), (r, c) => {
    const i = rows[r]!.bone, share = c / cols;
    return i < 0 ? cape : [names[0]![i]!, names[1]![i]!, share];
  }, CAPE);
  rod(body, GOLD, [[-0.29, neck[1] - 0.01, -0.14], [0, neck[1] - 0.035, -0.235], [0.29, neck[1] - 0.01, -0.14]], [0.022, 0.028, 0.022], cape);
  for (const x of [-0.24, 0.24]) {
    k.ball(GOLD, [x, neck[1] - 0.025, 0.12], [0.052, 0.052, 0.028], cape, { sides: 10, rows: 4 });
    k.ball(CRIMSON, [x, neck[1] - 0.025, 0.142], [0.022, 0.022, 0.016], cape, { sides: 8, rows: 3 });
    rod(body, CRIMSON, [[x, neck[1] - 0.02, 0.11], [x * 1.15, neck[1] + 0.045, 0], [x * 1.1, neck[1] - 0.02, -0.16]], [0.04, 0.05, 0.04], cape);
  }
  // What's left once it tears away.
  for (const [x, len] of [[-0.2, 0.4], [-0.05, 0.24], [0.12, 0.52]] as const) k.tri(CRIMSON, [x, neck[1] - 0.05, -0.19], [x + 0.13, neck[1] - 0.05, -0.19], [x + 0.03, neck[1] - len, -0.25], 'chest');

  // A long glaive-spear with a leaf blade that sweeps upward.
  const w = body.weapon;
  w.loft('#5a2a1c', [{ p: [0, 0, -0.85], r: 0.028, s: 'root' }, { p: [0, 0, 1.3], r: 0.028, s: 'root' }], { sides: 8, along: HARD });
  for (const [a, b] of [[-0.16, 0.16], [0.62, 0.82]] as const) w.loft(INKED, [{ p: [0, 0, a], r: 0.036, s: 'root' }, { p: [0, 0, b], r: 0.036, s: 'root' }], { sides: 8 });
  for (const z of [-0.84, -0.17, 0.16, 0.6, 0.83]) w.loft(GOLD, [{ p: [0, 0, z], r: 0.042, s: 'root' }, { p: [0, 0, z + 0.035], r: 0.042, s: 'root' }], { sides: 8, along: HARD });
  w.spike(BRONZE, [0, 0, -0.84], [0, 0, -1.08], 0.045, 'root', 4);
  w.loft(GOLD, [{ p: [0, 0, 1.18], r: 0.038, s: 'root' }, { p: [0, 0, 1.3], r: 0.07, s: 'root' }, { p: [0, 0.01, 1.4], r: 0.036, s: 'root' }], { sides: 8, along: HARD });
  for (const y of [-1, 1]) rod(body, GOLD, [[0, y * 0.03, 1.33], [0, y * 0.15, 1.37], [0, y * 0.19, 1.5]], [0.035, 0.022, 0.002], 'root', { weapon: true, sides: 4 });
  w.loft('#f4d084', [
    { p: [0, 0.01, 1.37], r: [0.022, 0.035], s: 'root' }, { p: [0, 0.025, 1.52], r: [0.026, 0.115], s: 'root' }, { p: [0, 0.06, 1.69], r: [0.024, 0.155], s: 'root' },
    { p: [0, 0.12, 1.87], r: [0.016, 0.1], s: 'root' }, { p: [0, 0.23, 2.09], r: [0.002, 0.004], s: 'root' },
  ], { sides: 4, along: HARD });
  rod(body, BRONZE_DEEP, [[0, 0.015, 1.4], [0, 0.065, 1.7], [0, 0.2, 2.02]], [0.03, 0.029, 0.004], 'root', { weapon: true, sides: 4 });
  for (const s of [-1, 1]) rod(body, GHOST, [[0, 0.01 + s * 0.036, 1.38], [0, 0.025 + s * 0.116, 1.52], [0, 0.06 + s * 0.156, 1.69], [0, 0.12 + s * 0.101, 1.87], [0, 0.23, 2.09]], [0.004, 0.009, 0.01, 0.008, 0.002], 'root', { weapon: true, glow: true, sides: 4 });
  hoop(body, GOLD, [0, 0, 1.17], 0.045, 0.012, 'z', 'root', { weapon: true, segments: 8 });
  for (const [x, y] of [[-0.03, -0.3], [0.035, -0.24], [0, -0.36]] as const) w.spike(CRIMSON, [x * 0.5, -0.03, 1.19], [x * 4, y, 1.02], [0.022, 0.05], 'root', 4);
  body.base.position.set(0, 0.02, 1.36);
  body.tip.position.set(0, 0.2, 2.04);
  body.extra = ({ phase, time, reduced }) => {
    if (phase > 1 && !reduced) body.bone(flame).scale.set(1 + Math.sin(time * 17) * 0.07, 1 + Math.sin(time * 11) * 0.16, 1);
  };
  return body.finish(map);
}
