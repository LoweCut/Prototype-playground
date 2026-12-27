/** The Faceless Oracle: very tall and veiled, a blank gold face under a crown of rays, sleeves to the floor. */
import { atlas, Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { arm, band, hand, hoop, mask, meander, rod, sign, stroke } from './parts';
import { HARD } from '../shade';

const IVORY = '#f4e6c0', VIOLET = '#6a2c9e', DEEP = '#2e1256', GOLD = '#f4c04a', AMBER = '#c8862a', SKIN = '#a88ad8', INKED = '#190a24', STAFF = '#4a1c50', FIRE = '#d79bff';
const ROBE: Rect = { x: 0, y: 0, w: 72, h: 96 }, FACE: Rect = { x: 72, y: 0, w: 56, h: 80 }, SLEEVE: Rect = { x: 0, y: 96, w: 72, h: 32 }, VEIL: Rect = { x: 72, y: 80, w: 48, h: 40 };

function paintSheet(c: CanvasRenderingContext2D): void {
  // The robe from the front: violet sides, an ivory fall down the middle, a gold stole and key hem.
  c.save(); c.beginPath(); c.rect(0, 0, 72, 96); c.clip();
  c.fillStyle = VIOLET; c.fillRect(0, 0, 72, 96);
  c.fillStyle = IVORY; c.beginPath(); c.moveTo(28, 0); c.lineTo(44, 0); c.lineTo(52, 96); c.lineTo(20, 96); c.fill();
  for (const s of [-1, 1]) {
    const x = (v: number): number => 36 + s * v;
    stroke(c, GOLD, [x(8), 0], [x(10), 46], [x(17), 96], 3.4);
    stroke(c, INKED, [x(13), 26], [x(15), 62], [x(22), 96], 5);
    stroke(c, DEEP, [x(21), 20], [x(24), 60], [x(30), 96], 7);
    stroke(c, '#8c48c4', [x(17), 34], [x(20), 66], [x(25), 92], 3);
    stroke(c, INKED, [x(32), 8], [x(31), 56], [x(36), 96], 6);
    stroke(c, '#c9a86a', [x(5), 40], [x(5), 68], [x(11), 92], 2.6);
  }
  // The stole, with a sprig of laurel climbing it.
  c.fillStyle = DEEP; c.fillRect(32, 8, 8, 76);
  c.fillStyle = GOLD; c.fillRect(31, 8, 1.4, 76); c.fillRect(39.6, 8, 1.4, 76);
  for (let y = 16; y < 80; y += 7) for (const s of [-1, 1]) stroke(c, GOLD, [36, y + 5], [36 + s * 3.4, y + 3], [36 + s * 2.6, y - 2], 2.4);
  c.fillStyle = INKED; c.fillRect(0, 82, 72, 11);
  c.fillStyle = GOLD; c.fillRect(0, 82, 72, 1.4); c.fillRect(0, 91.6, 72, 1.4);
  meander(c, GOLD, 0.4, 84.4, 6, 10);
  c.restore();

  // The blank face: burnished gold, nothing on it but one crack of ink.
  c.save(); c.beginPath(); c.rect(72, 0, 56, 80); c.clip();
  c.fillStyle = GOLD; c.fillRect(72, 0, 56, 80);
  c.fillStyle = '#ffdc7c'; c.beginPath(); c.ellipse(91, 24, 9, 18, 0.25, 0, Math.PI * 2); c.fill();
  stroke(c, AMBER, [122, 4], [110, 40], [116, 78], 12);
  stroke(c, AMBER, [78, 46], [82, 66], [96, 77], 6);
  for (const [a, b, d, w] of [[[104, 0], [101, 14], [106, 26], 3.2], [[106, 26], [99, 34], [101, 46], 2.6], [[101, 46], [107, 56], [102, 70], 2], [[101, 46], [95, 49], [91, 56], 1.4], [[106, 26], [111, 29], [115, 27], 1.2]] as const) stroke(c, INKED, a, b, d, w);
  c.restore();

  // Sleeves: ivory, deepening to violet, banded in gold at the mouth.
  c.fillStyle = IVORY; c.fillRect(0, 96, 72, 32);
  c.fillStyle = VIOLET; c.fillRect(0, 112, 72, 16);
  for (let x = 4; x < 72; x += 12) { stroke(c, '#c9a86a', [x, 96], [x + 3, 106], [x + 1, 113], 3); stroke(c, DEEP, [x + 6, 128], [x + 4, 118], [x + 7, 108], 4); }
  c.fillStyle = GOLD; c.fillRect(0, 111, 72, 2); c.fillRect(0, 123, 72, 2);
  meander(c, GOLD, 0.6, 115, 6, 10);

  // Veil: ivory with fine folds and a gold edge.
  c.fillStyle = IVORY; c.fillRect(72, 80, 48, 40);
  for (let x = 76; x < 120; x += 9) stroke(c, '#b48cc8', [x, 80], [x + 2, 100], [x - 2, 118], 3.4);
  c.fillStyle = VIOLET; c.fillRect(72, 112, 48, 8);
  c.fillStyle = GOLD; c.fillRect(72, 111, 48, 2); c.fillRect(72, 117, 48, 1.4);
}

export function abbot(): Body {
  const body = new Body(3.0, { thigh: 0.68, shin: 0.66, ankle: 0.12, hipWidth: 0.24, hipsToSpine: 0.16, spineToChest: 0.3, chestToNeck: 0.45, neckToHead: 0.17, shoulderWidth: 0.62, shoulderUp: 0.27, upperArm: 0.56, foreArm: 0.54 },
    { hold: 'glaive', weight: 0.4, float: 0.22, armSpread: 0.22 });
  body.shade = 0.75;
  const map = atlas('abbot', paintSheet);
  const hips = body.at('hips'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const k = body.skin;
  const skirt = body.chain('skirt', 'hips', [[0, hips[1], 0], [0, 0.2, 0]], { stiff: 0.6, gravity: 1.5, damp: 0.9 })[0]!;
  const hem = (_: number, i: number): number => [0.05, -0.15, 0.0, -0.09][i % 4]!;
  const robe = (y: number, rx: number, rz: number, s: Skin, z = 0): Ring => ({ p: [0, y, z], r: [rx, rz], s });
  // Narrow at the waist, flaring to the floor; built from the top so the painting hangs right way up.
  k.loft('#ffffff', [
    robe(neck[1] + 0.02, 0.11, 0.1, 'chest', -0.02),
    robe(chest[1] + 0.34, 0.33, 0.17, 'chest', -0.01),
    robe(chest[1] + 0.12, 0.23, 0.17, 'chest'),
    robe(hips[1] + 0.14, 0.13, 0.12, 'spine'),
    robe(hips[1] - 0.14, 0.23, 0.2, [skirt, 'hips', 0.5]),
    robe(hips[1] - 0.6, 0.25, 0.23, skirt),
    robe(0.52, 0.34, 0.33, skirt, -0.03),
    { ...robe(0.18, 0.56, 0.54, skirt, -0.06), dy: hem },
  ], { sides: 16, rect: ROBE, twist: -Math.PI, open: true });
  k.loft(DEEP, [robe(0.2, 0.3, 0.28, skirt), robe(hips[1] - 0.2, 0.18, 0.16, skirt)], { sides: 8, open: true });
  band(body, GOLD, [0, hips[1] + 0.17, 0], 0.145, 0.132, 0.09, 'spine', 16);
  band(body, INKED, [0, hips[1] + 0.17, 0], 0.15, 0.137, 0.035, 'spine', 16);
  for (const s of [-1, 1]) {
    // Gold cords falling from the girdle.
    rod(body, GOLD, [[s * 0.07, hips[1] + 0.14, 0.14], [s * 0.15, hips[1] - 0.25, 0.25], [s * 0.19, hips[1] - 0.62, 0.3]], [0.018, 0.014, 0.012], skirt);
    k.spike(GOLD, [s * 0.19, hips[1] - 0.6, 0.3], [s * 0.2, hips[1] - 0.82, 0.33], 0.045, skirt, 5);
  }
  // A pointed mantle over the shoulders, its tips swept out and up.
  const mantle = (pts: V3[][], color: (r: number) => string): void => { k.sheet(color, pts, 'chest'); };
  const ny = neck[1];
  mantle([
    [[-0.12, ny + 0.03, 0.08], [0, ny, 0.11], [0.12, ny + 0.03, 0.08]],
    [[-0.3, ny - 0.14, 0.2], [0, ny - 0.22, 0.23], [0.3, ny - 0.14, 0.2]],
    [[-0.34, ny - 0.2, 0.2], [0, ny - 0.42, 0.24], [0.34, ny - 0.2, 0.2]],
  ], (r) => (r === 1 ? GOLD : VIOLET));
  for (const s of [-1, 1]) {
    k.sheet((r) => (r === 1 ? GOLD : VIOLET), [
      [[s * 0.1, ny + 0.04, 0.09], [s * 0.1, ny + 0.06, -0.12]],
      [[s * 0.42, ny - 0.04, 0.17], [s * 0.42, ny - 0.03, -0.2]],
      [[s * 0.66, ny + 0.1, 0.02], [s * 0.6, ny + 0.02, -0.14]],
    ], 'chest');
    rod(body, GOLD, [[s * 0.3, ny - 0.14, 0.205], [s * 0.45, ny - 0.04, 0.18], [s * 0.67, ny + 0.11, 0.02], [s * 0.76, ny + 0.24, -0.02]], [0.022, 0.024, 0.018, 0.002], 'chest');
  }
  k.ball(GOLD, [0, ny - 0.22, 0.235], [0.065, 0.075, 0.03], 'chest', { sides: 12, rows: 4 });
  body.glow.ball(FIRE, [0, ny - 0.22, 0.262], [0.028, 0.038, 0.012], 'chest', { sides: 8, rows: 3 });
  k.loft(SKIN, [{ p: [0, ny - 0.05, 0], r: 0.085, s: 'chest' }, { p: [0, head[1] + 0.05, 0.03], r: 0.065, s: ['neck', 'head', 0.6] }], { sides: 10 });

  // Head and veil.
  const hy = head[1] + 0.17;
  k.ball(DEEP, [0, hy + 0.01, 0.0], [0.16, 0.22, 0.14], 'head', { sides: 12, rows: 7 });
  const veil: { y: number; w: number; z: number; open: number; s: Skin }[] = [
    { y: hy + 0.3, w: 0.04, z: 0.02, open: 0.5, s: 'head' },
    { y: hy + 0.23, w: 0.17, z: 0.0, open: 0.75, s: 'head' },
    { y: hy + 0.04, w: 0.23, z: -0.01, open: 1.05, s: 'head' },
    { y: hy - 0.2, w: 0.25, z: -0.03, open: 1.15, s: ['neck', 'head', 0.5] },
    { y: ny + 0.02, w: 0.36, z: -0.07, open: 1.3, s: 'chest' },
    { y: chest[1] + 0.05, w: 0.38, z: -0.16, open: 1.9, s: 'chest' },
    { y: hips[1] - 0.1, w: 0.3, z: -0.22, open: 2.2, s: 'hips' },
  ];
  k.sheet('#ffffff', veil.map((v) => Array.from({ length: 13 }, (_, i) => {
    const a = v.open + (i / 12) * (Math.PI * 2 - v.open * 2);
    const fold = 1 + (i % 2 ? 0.07 : -0.02);
    return [Math.sin(a) * v.w * fold, v.y - (v === veil[6] && i % 2 ? 0.2 : 0), v.z + Math.cos(a) * v.w * 0.82 * fold] as V3;
  })), (r) => veil[r]!.s, VEIL);
  for (const s of [-1, 1]) rod(body, GOLD, veil.slice(0, 5).map((v) => [s * Math.sin(v.open) * v.w, v.y, v.z + Math.cos(v.open) * v.w * 0.82] as V3), [0.008, 0.015, 0.015, 0.015, 0.012], 'head');

  // The crown: a gold disc's rim behind the head, bristling with rays.
  const halo = body.add('halo', 'head', [0, hy + 0.07, -0.2]).name;
  const at = (a: number, r: number, z = -0.2): V3 => [Math.sin(a) * r, hy + 0.07 + Math.cos(a) * r, z];
  hoop(body, GOLD, [0, hy + 0.07, -0.2], 0.36, 0.028, 'z', halo, { segments: 28 });
  hoop(body, FIRE, [0, hy + 0.07, -0.19], 0.3, 0.011, 'z', halo, { segments: 24, glow: true });
  for (let i = -7; i <= 7; i++) {
    const a = (i / 18) * Math.PI * 2, long = i % 2 === 0;
    const len = long ? 0.46 - Math.abs(i) * 0.02 : 0.2;
    k.spike(long ? GOLD : AMBER, at(a, 0.36), at(a, 0.38 + len), long ? [0.05, 0.02] : [0.032, 0.015], halo, 4, long ? '#fff0b0' : undefined);
    if (long) body.glow.ball(FIRE, at(a, 0.36, -0.17), [0.02, 0.02, 0.012], halo, { sides: 6, rows: 3 });
  }

  // Behind the face: light.
  k.ball(INKED, [0, hy, 0.1], [0.12, 0.19, 0.075], 'head', { sides: 12 });
  const inner = body.add('within', 'head', [0, hy, 0.18]).name;
  body.glow.ball('#c97bff', [0, hy, 0.18], [0.08, 0.14, 0.025], inner, { sides: 10, rows: 6 });
  body.glow.ball('#fbf0ff', [0, hy, 0.2], [0.035, 0.085, 0.018], inner, { sides: 8, rows: 4 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    body.glow.spike('#e6c4ff', [Math.sin(a) * 0.045, hy + Math.cos(a) * 0.09, 0.2], [Math.sin(a) * 0.19, hy + Math.cos(a) * 0.3, 0.24], 0.018, inner, 4);
  }
  body.hidden.push(inner);
  const half = (v: number): number => Math.sqrt(Math.max(0.06, 1 - v * v * 0.85)) * (v < 0 ? 1 + v * 0.22 : 1);
  const zig = (r: number): number => [0, 0.05, -0.02, 0.07, -0.01, -0.06, -0.02, -0.07, 0.01, 0.05, 0.01, 0.03, 0][r]! * 0.6;
  const faceAt: V3 = [0, hy - 0.005, 0.158];
  const fl = body.add('faceL', 'head', [0.13, hy, 0.17]).name, fr = body.add('faceR', 'head', [-0.13, hy, 0.17]).name;
  mask(body, faceAt, 0.29, 0.46, 0.085, FACE, fr, { half, to: 0.5, edge: zig, cols: 6, rows: 12 });
  mask(body, faceAt, 0.29, 0.46, 0.085, FACE, fl, { half, from: 0.5, edge: zig, cols: 6, rows: 12 });

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), el = body.at(`fore${side}`), wr = body.at(`hand${side}`), sh = body.at(`arm${side}`);
    arm(body, side, { color: IVORY, r: [0.085, 0.075, 0.062, 0.062, 0.05], sides: 10 });
    k.ball(VIOLET, [sh[0] - x * 0.02, sh[1] - 0.02, 0], [0.11, 0.1, 0.11], ['chest', `arm${side}`, 0.5], { sides: 10 });
    hand(body, side, SKIN, 0.12, GOLD);
    // The sleeve: a long fall of cloth that drags on the floor.
    const bag = body.chain(`sleeve${side}`, `fore${side}`, [[el[0], el[1], -0.02], [el[0] + x * 0.04, el[1] - 0.6, -0.08], [el[0] + x * 0.1, el[1] - 1.42, -0.16]], { stiff: 0.2, gravity: 6, floor: -0.12, damp: 0.88, hang: 0.9 });
    k.loft('#ffffff', [
      { p: [wr[0], el[1] + 0.08, 0], r: [0.08, 0.09], s: `fore${side}` },
      { p: [wr[0] + x * 0.01, wr[1] + 0.14, 0], r: [0.12, 0.17], s: `fore${side}` },
      { p: [wr[0] + x * 0.04, el[1] - 0.65, -0.08], r: [0.08, 0.27], s: bag[0]! },
      { p: [wr[0] + x * 0.08, el[1] - 1.14, -0.14], r: [0.08, 0.34], s: bag[1]! },
      { p: [wr[0] + x * 0.1, el[1] - 1.42, -0.17], r: [0.075, 0.38], s: bag[1]!, dy: (_, i) => (i % 2 ? -0.14 : 0.03) },
    ], { sides: 12, rect: SLEEVE, open: true });
    band(body, GOLD, [wr[0] + x * 0.012, wr[1] + 0.13, 0], 0.124, 0.175, 0.04, `fore${side}`, 12);
    band(body, GOLD, [wr[0], el[1] + 0.02, 0], 0.092, 0.102, 0.04, `fore${side}`, 10);
  }
  // Three long streamers of the veil, drifting behind.
  [-1, 0, 1].forEach((s) => {
    const up = s ? 0 : 0.3;
    const pts: V3[] = [
      [s * 0.1, hips[1] + 0.5, -0.2], [s * 0.32, hips[1] + 0.2, -0.5], [s * 0.55, hips[1] - 0.2 + up, -0.72],
      [s * 0.78, hips[1] - 0.42 + up, -0.94], [s * 0.95 + 0.06, hips[1] - 0.34 + up, -1.16], [s * 1.02 + 0.12, hips[1] - 0.1 + up, -1.3],
    ];
    const n = body.chain(`tail${s + 1}`, 'hips', pts, { stiff: 0.45, gravity: 0.4, damp: 0.88, maxZ: -0.15 });
    const widths = [0.05, 0.08, 0.1, 0.09, 0.06, 0.004];
    k.sheet((r, c) => (c === 1 ? (r > 2 ? VIOLET : IVORY) : GOLD), pts.map((p, i) => {
      const w = widths[i]!;
      // Twisted, so it never vanishes edge-on.
      const t = i % 2 ? 0.7 : 1.1;
      return [-1, -0.6, 0.6, 1].map((u) => [p[0] + u * w * 0.8, p[1] + u * w * t * (s || 1), p[2]] as V3);
    }), (r) => (r === 0 ? 'chest' : n[r - 1]!));
  });
  // Beads that circle her without touching.
  const orbit = body.add('orbit', 'chest', [0, chest[1] + 0.02, 0]).name;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p: V3 = [Math.sin(a) * 0.74, chest[1] + 0.02 + Math.cos(a) * 0.16, Math.cos(a) * 0.64];
    if (i % 3) k.ball(GOLD, p, [0.045, 0.045, 0.045], orbit, { sides: 8, rows: 4 });
    else {
      body.glow.ball(FIRE, p, [0.05, 0.05, 0.05], orbit, { sides: 8, rows: 4 });
      hoop(body, GOLD, p, 0.072, 0.011, 'y', orbit, { segments: 10 });
    }
  }

  // The censer staff: a crescent and rays at the head, the brazier swinging on its chains.
  const w = body.weapon;
  w.loft(STAFF, [{ p: [0, 0, -1.3], r: 0.032, s: 'root' }, { p: [0, 0, 1.35], r: 0.038, s: 'root' }], { sides: 8, along: HARD });
  w.spike(GOLD, [0, 0, -1.3], [0, 0, -1.55], 0.048, 'root', 4);
  for (const z of [-1.3, -0.3, 0.3, 0.9, 1.28]) w.loft(GOLD, [{ p: [0, 0, z], r: 0.055, s: 'root' }, { p: [0, 0, z + 0.07], r: 0.055, s: 'root' }], { sides: 8, along: HARD });
  hoop(body, GOLD, [0, 0, 1.6], 0.2, 0.026, 'x', 'root', { weapon: true, segments: 18 });
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.5, y = Math.sin(a), z = Math.cos(a);
    w.spike(GOLD, [0, y * 0.2, 1.6 + z * 0.2], [0, y * (i ? 0.33 : 0.42), 1.6 + z * (i ? 0.33 : 0.42)], [0.014, 0.035], 'root', 4);
  }
  body.weaponGlow.ball(FIRE, [0, 0, 1.6], [0.05, 0.075, 0.075], 'root', { sides: 8, rows: 4 });
  const hr = body.at('handR');
  const c0: V3 = [hr[0], hr[1], hr[2] + 1.6];
  const censer = body.chain('censer', 'handR', [c0, [c0[0], c0[1] - 0.28, c0[2]], [c0[0], c0[1] - 0.56, c0[2]]], { stiff: 0.05, gravity: 10, damp: 0.92, floor: 0.16, hang: 1 });
  const [c1, c2] = censer as [string, string];
  const low = (dy: number, x = 0, z = 0): V3 => [c0[0] + x, c0[1] + dy, c0[2] + z];
  rod(body, AMBER, [low(0), low(-0.2)], [0.016], c1, { sides: 4 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rod(body, AMBER, [low(-0.2), low(-0.46, Math.sin(a) * 0.17, Math.cos(a) * 0.17)], [0.012], c2, { sides: 4 });
  }
  k.loft(GOLD, [
    { p: low(-0.46), r: 0.19, s: c2 }, { p: low(-0.5), r: 0.17, s: c2 }, { p: low(-0.6), r: 0.14, s: c2 },
    { p: low(-0.66), r: 0.05, s: c2 }, { p: low(-0.7), r: 0.085, s: c2 }, { p: low(-0.73), r: 0.02, s: c2 },
  ], { sides: 12, along: HARD });
  band(body, INKED, low(-0.535), 0.162, 0.162, 0.022, c2, 12);
  body.glow.ball('#b860ff', low(-0.45), [0.15, 0.06, 0.15], c2, { sides: 10, rows: 4 });
  for (const [x, z, h] of [[0, 0, 0.3], [0.08, 0.02, 0.17], [-0.07, -0.04, 0.2], [0.01, 0.08, 0.14]] as const) body.glow.spike(FIRE, low(-0.44, x, z), low(-0.44 + h, x * 1.3, z * 1.3), 0.05, c2, 5, '#fbeaff');
  body.base.position.set(0, 0, 0.6);
  body.tip.position.set(0, 0, 1.75);
  body.extra = ({ phase, dt, time, reduced }) => {
    const open = phase > 1 ? 1 : 0;
    const blend = 1 - Math.exp(-3 * dt);
    for (const s of [1, -1]) {
      const face = body.bone(s > 0 ? 'faceL' : 'faceR');
      face.rotation.y += (s * open * 0.85 - face.rotation.y) * blend;
      face.rotation.z += (-s * open * 0.16 - face.rotation.z) * blend;
    }
    const within = body.bone(inner);
    const size = open ? 1 + (reduced ? 0 : Math.sin(time * 6) * 0.06) : 0.001;
    within.scale.setScalar(within.scale.x + (size - within.scale.x) * blend);
    if (reduced) return;
    body.bone(orbit).rotation.y = time * (open ? 1.1 : 0.45);
    body.bone(halo).rotation.z = Math.sin(time * 0.5) * 0.09;
  };
  return body.finish(map);
}
