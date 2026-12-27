/** Old Bell-Eater: a horned titan of cracked black stone, molten inside, with the bronze bell lodged in its chest. */
import { atlas, Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { arm, band, foot, hoop, leg, meander, rod, sign, stroke, tube } from './parts';
import { HARD } from '../shade';

const HIDE = '#4a2474', DEEP = '#2a1248', ROCK = '#6c38a0', MANE = '#1e0c30', HORN = '#f0cc86', HORN_TIP = '#4a1c28', BRONZE = '#d09038', BRONZE_DEEP = '#7c441c', GOLD = '#f6c450', CLAW = '#f4dcae', MOLTEN = '#ff6a18', HOT = '#ffc04a', INKED = '#14061e';
const FRONT: Rect = { x: 0, y: 0, w: 128, h: 56 }, CAST: Rect = { x: 0, y: 56, w: 112, h: 56 };

function paintSheet(c: CanvasRenderingContext2D): void {
  // The hide: broken obsidian facets, each edge a tapering cut of ink.
  c.save(); c.beginPath(); c.rect(0, 0, 128, 56); c.clip();
  c.fillStyle = HIDE; c.fillRect(0, 0, 128, 56);
  for (let i = 0; i < 26; i++) {
    const x = (i * 37) % 124, y = (i * 23) % 50;
    c.fillStyle = i % 3 ? '#5c2e8c' : '#361860';
    c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + 11, y - 1); c.lineTo(x + 15, y + 9); c.lineTo(x + 4, y + 11); c.fill();
    stroke(c, INKED, [x, y + 2], [x + 3, y + 9], [x + 15, y + 9], 3.2);
    stroke(c, '#8a50c0', [x, y + 1], [x + 6, y - 2], [x + 11, y - 1], 1.4);
  }
  for (const s of [-1, 1]) {
    const x = (v: number): number => 64 + s * v;
    stroke(c, INKED, [x(1), 30], [x(22), 38], [x(40), 18], 7);
    stroke(c, INKED, [x(6), 56], [x(18), 44], [x(30), 40], 4);
  }
  c.restore();

  // The bell: banded bronze, gold studs, a key pattern round the lip.
  c.save(); c.beginPath(); c.rect(0, 56, 112, 56); c.clip();
  c.fillStyle = BRONZE; c.fillRect(0, 56, 112, 56);
  for (const x of [14, 70]) { c.fillStyle = '#f2bc58'; c.fillRect(x, 56, 9, 56); c.fillStyle = BRONZE_DEEP; c.fillRect(x + 30, 56, 11, 56); }
  for (const y of [66, 98]) { c.fillStyle = INKED; c.fillRect(0, y, 112, 4); c.fillStyle = GOLD; c.fillRect(0, y + 1, 112, 2); }
  for (let x = 4; x < 112; x += 9) { c.fillStyle = INKED; c.beginPath(); c.arc(x, 62, 2.6, 0, Math.PI * 2); c.fill(); c.fillStyle = GOLD; c.beginPath(); c.arc(x - 0.5, 61.5, 1.6, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = BRONZE_DEEP; c.fillRect(0, 102, 112, 10);
  meander(c, GOLD, 0.6, 103.6, 6.4, 15);
  for (const [a, b, d] of [[[8, 70], [16, 80], [11, 96]], [[96, 72], [90, 84], [102, 95]], [[30, 74], [34, 80], [28, 88]]] as const) stroke(c, INKED, a, b, d, 2.4);
  c.restore();
}

export function belleater(): Body {
  const body = new Body(3.6, { thigh: 0.52, shin: 0.5, ankle: 0.18, hipWidth: 0.82, hipsToSpine: 0.24, spineToChest: 0.42, chestToNeck: 0.66, neckToHead: 0.04, shoulderWidth: 1.66, shoulderUp: 0.4, upperArm: 0.82, foreArm: 0.82 },
    { hold: 'empty', weight: 1, hunch: 0.7, armSpread: 0.3 });
  body.shade = 1.5;
  const map = atlas('belleater', paintSheet);
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const k = body.skin;
  // The hollow in the front, where the bell sits.
  const hollow = (deep: number) => (a: number): number => (Math.cos(a) > 0.5 ? 1 - deep * Math.min(1, (Math.cos(a) - 0.5) * 2.6) : 1);
  const trunk = (y: number, rx: number, rz: number, z: number, s: Skin, deep = 0): Ring => ({ p: [0, y, z], r: [rx, rz], s, f: hollow(deep) });
  k.loft('#ffffff', [
    trunk(neck[1] + 0.28, 0.5, 0.42, -0.22, 'chest'),
    trunk(chest[1] + 0.66, 0.92, 0.6, -0.13, 'chest', 0.1),
    trunk(chest[1] + 0.42, 1.02, 0.64, -0.06, 'chest', 0.7),
    trunk(chest[1] + 0.12, 0.84, 0.6, -0.02, 'chest', 0.82),
    trunk(spine[1] + 0.24, 0.58, 0.48, 0, ['spine', 'chest', 0.6], 0.68),
    trunk(spine[1] + 0.02, 0.48, 0.4, 0, 'spine', 0.15),
    trunk(hips[1] + 0.05, 0.62, 0.48, -0.02, 'hips'),
    trunk(hips[1] - 0.25, 0.4, 0.32, -0.04, 'hips'),
  ], { sides: 20, rect: FRONT, twist: -Math.PI });
  band(body, BRONZE_DEEP, [0, hips[1] + 0.09, -0.02], 0.645, 0.51, 0.17, 'hips', 20);
  band(body, GOLD, [0, hips[1] + 0.17, -0.02], 0.655, 0.52, 0.04, 'hips', 20);
  k.ball(GOLD, [0, hips[1] + 0.08, 0.5], [0.14, 0.14, 0.07], 'hips', { sides: 10, rows: 4 });
  // Torn hide hanging from the belt, in points.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    k.tri(i % 2 ? DEEP : '#6a1430', [Math.sin(a - 0.3) * 0.64, hips[1] + 0.03, Math.cos(a - 0.3) * 0.5], [Math.sin(a + 0.3) * 0.64, hips[1] + 0.03, Math.cos(a + 0.3) * 0.5], [s * 0.72, hips[1] - 0.34 - (i % 3) * 0.08, c * 0.6], 'hips');
  }
  // The hump, plated with shards, under a mane of black spikes.
  k.ball(HIDE, [0, neck[1] + 0.18, -0.34], [0.86, 0.62, 0.55], 'chest', { sides: 14, rows: 8 });
  for (const [x, y, z, len] of [
    [0, 0.72, -0.36, 0.5], [0.3, 0.68, -0.36, 0.46], [-0.31, 0.68, -0.34, 0.48], [0.58, 0.5, -0.42, 0.38], [-0.57, 0.5, -0.4, 0.36],
    [0, 0.62, -0.7, 0.52], [0.34, 0.46, -0.76, 0.4], [-0.33, 0.46, -0.76, 0.42], [0, 0.3, -0.86, 0.42], [0.22, 0.1, -0.86, 0.3], [-0.24, 0.12, -0.84, 0.3], [0, -0.06, -0.84, 0.28],
    [0.17, 0.76, -0.08, 0.34], [-0.19, 0.76, -0.1, 0.36],
  ] as const) {
    const base: V3 = [x, neck[1] + y - 0.14, z + 0.08];
    const mid: V3 = [x * 1.25, neck[1] + y + len * 0.45, z - len * 0.35];
    const tip: V3 = [x * 1.35, neck[1] + y + len * 0.55, z - len * 0.95];
    rod(body, MANE, [base, mid, tip], [0.13, 0.072, 0.003], 'chest', { colors: [MANE, MANE, '#8a40c0'], sides: 4 });
  }
  // Stone ridges clutching the bell from either side.
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const y = spine[1] + 0.32 + i * 0.31;
    const on: Skin = i === 0 ? ['spine', 'chest', 0.6] : 'chest';
    const wide = 0.66 + i * 0.11;
    rod(body, ROCK, [[s * wide, y + 0.1, 0.12], [s * (wide - 0.08), y + 0.06, 0.5], [s * (wide - 0.19), y, 0.73], [s * (0.44 + i * 0.015), y - 0.09 + i * 0.04, 0.78]], [0.115, 0.095, 0.062, 0.004], on, { sides: 5, colors: [ROCK, ROCK, ROCK, CLAW] });
  }
  // The bell.
  const top = chest[1] + 0.52, by = chest[1] - 0.04, bz = 0.37;
  const bell = body.chain('bell', 'chest', [[0, top, 0.34], [0, by - 0.4, 0.4]], { stiff: 1.2, gravity: 4, damp: 0.93 })[0]!;
  const ring = (dy: number, r: number): Ring => ({ p: [0, by + dy, bz], r: [r, r * 0.9], s: bell });
  k.loft('#ffffff', [ring(0.46, 0.09), ring(0.43, 0.25), ring(0.3, 0.35), ring(0, 0.385), ring(-0.22, 0.42), ring(-0.34, 0.49), ring(-0.42, 0.48)], { sides: 22, rect: CAST, twist: -Math.PI, along: HARD });
  k.loft(INKED, [ring(-0.41, 0.37), ring(-0.421, 0.05)], { sides: 14 });
  k.ball(GOLD, [0, by + 0.52, bz], [0.12, 0.1, 0.1], bell, { sides: 10 });
  hoop(body, GOLD, [0, by + 0.63, bz], 0.09, 0.028, 'z', bell);
  k.ball(BRONZE_DEEP, [0, by - 0.49, bz], [0.11, 0.11, 0.11], bell, { sides: 10 });
  for (const [dy, r] of [[0.3, 0.355], [-0.34, 0.49]] as const) band(body, GOLD, [0, by + dy, bz], r, r * 0.9, 0.045, bell, 22);
  // Chains that bind it to the ribs.
  for (const s of [-1, 1]) for (const [from, to] of [[[0.3, 0.3, 0.2], [0.8, 0.5, 0.2]], [[0.4, -0.22, 0.18], [0.72, -0.36, 0.3]]] as const) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      hoop(body, GOLD, [s * (from[0] + (to[0] - from[0]) * t), by + from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.08, bz + from[2] + (to[2] - from[2]) * t], 0.06, 0.018, i % 2 ? 'y' : 'z', t > 0.6 ? 'chest' : bell, { segments: 7 });
    }
  }
  // The maw: a ragged mouth burst through the bronze, fire behind its teeth.
  const face = (x: number, dy: number, out = 0): V3 => {
    const r = dy > 0.3 ? 0.33 : dy < -0.25 ? 0.46 : 0.39 + Math.max(0, -dy) * 0.14;
    return [x, by + dy, bz + Math.sqrt(Math.max(0, r * r - x * x)) * 0.9 + out];
  };
  const lip: (readonly [number, number])[] = [[-0.29, 0.05], [-0.19, 0.12], [-0.08, 0.07], [0.02, 0.13], [0.13, 0.08], [0.29, 0.09], [0.25, -0.1], [0.13, -0.22], [-0.02, -0.24], [-0.17, -0.2], [-0.27, -0.09]];
  for (let i = 0; i < lip.length; i++) {
    const a = lip[i]!, b = lip[(i + 1) % lip.length]!, mid = face(0, -0.06, 0.02);
    body.glow.tri(MOLTEN, face(a[0], a[1], 0.014), face(b[0], b[1], 0.014), mid, bell);
    body.glow.tri(HOT, face(a[0] * 0.55, a[1] * 0.55 - 0.03, 0.03), face(b[0] * 0.55, b[1] * 0.55 - 0.03, 0.03), [mid[0], mid[1], mid[2] + 0.012], bell);
    rod(body, BRONZE_DEEP, [face(a[0], a[1], 0.022), face(b[0], b[1], 0.022)], [0.026], bell, { sides: 4 });
    // Fangs, long at the corners.
    const long = i % 2 ? 0.55 : 0.36;
    k.spike(CLAW, face(a[0], a[1], 0.03), face(a[0] * (1 - long), a[1] - (a[1] + 0.06) * long, 0.1), 0.034, bell, 4);
  }
  // Cracks, lit from inside once the bell is broken.
  const crack = body.add('crack', bell, [0, by, bz]).name;
  for (const path of [[[0.02, 0.13], [-0.06, 0.24], [0.07, 0.31], [-0.02, 0.44]], [[0.29, 0.09], [0.24, 0.2], [0.3, 0.3]], [[-0.29, 0.05], [-0.25, 0.2], [-0.13, 0.28]], [[0.02, -0.24], [0.1, -0.31], [0.04, -0.42]], [[-0.17, -0.2], [-0.29, -0.3], [-0.25, -0.41]], [[0.25, -0.1], [0.34, -0.2], [0.31, -0.37]]] as const) {
    rod(body, HOT, path.map(([x, y]) => face(x, y, 0.035)), [0.03, 0.026, 0.02, 0.006], crack, { glow: true, sides: 4 });
  }
  body.hidden.push(crack);
  // Molten seams in the hide, brighter once he wakes properly.
  const seam = (pts: readonly V3[], s: Skin, r = 0.03): void => {
    rod(body, MOLTEN, pts, pts.map((_, i) => (i === 0 || i === pts.length - 1 ? r * 0.25 : r)), s, { glow: true, sides: 4 });
  };
  for (const s of [1, -1]) {
    seam([[s * 0.56, chest[1] + 0.72, 0.34], [s * 0.72, chest[1] + 0.56, 0.4], [s * 0.68, chest[1] + 0.42, 0.44], [s * 0.88, chest[1] + 0.26, 0.28], [s * 0.78, chest[1] - 0.04, 0.22]], 'chest');
    seam([[s * 0.72, chest[1] + 0.56, 0.4], [s * 0.93, chest[1] + 0.54, 0.24]], 'chest', 0.022);
    seam([[s * 0.16, neck[1] + 0.68, -0.66], [s * 0.44, neck[1] + 0.48, -0.82], [s * 0.36, neck[1] + 0.2, -0.89], [s * 0.6, chest[1] + 0.25, -0.66], [s * 0.5, spine[1] + 0.2, -0.5]], 'chest', 0.038);
    seam([[s * 0.44, neck[1] + 0.48, -0.82], [s * 0.72, neck[1] + 0.28, -0.66], [s * 0.84, neck[1] + 0.02, -0.46]], 'chest', 0.028);
    seam([[s * 0.16, hips[1] + 0.5, 0.42], [s * 0.3, hips[1] + 0.36, 0.45], [s * 0.22, hips[1] + 0.22, 0.49]], 'spine');
  }
  // A bull's head, thrust low between the shoulders.
  const hy = head[1] + 0.27, hz = 0.67;
  const on: Skin = 'head';
  k.loft(HIDE, [{ p: [0, neck[1] + 0.02, 0.02], r: [0.42, 0.36], s: 'chest' }, { p: [0, hy, hz - 0.18], r: [0.29, 0.27], s: ['neck', 'head', 0.7] }], { sides: 12 });
  k.ball(HIDE, [0, hy + 0.03, hz], [0.31, 0.27, 0.27], on, { sides: 14, rows: 7 });
  k.loft(ROCK, [{ p: [0, hy - 0.01, hz + 0.12], r: [0.2, 0.16], s: on }, { p: [0, hy - 0.12, hz + 0.34], r: [0.16, 0.11], s: on }, { p: [0, hy - 0.16, hz + 0.45], r: [0.18, 0.11], s: on }, { p: [0, hy - 0.17, hz + 0.49], r: [0.11, 0.06], s: on }], { sides: 10 });
  k.loft(DEEP, [{ p: [0, hy - 0.2, hz + 0.08], r: [0.19, 0.08], s: on }, { p: [0, hy - 0.29, hz + 0.34], r: [0.12, 0.05], s: on }], { sides: 8 });
  body.glow.loft(MOLTEN, [{ p: [0, hy - 0.225, hz + 0.3], r: [0.1, 0.016], s: on }, { p: [0, hy - 0.235, hz + 0.42], r: [0.08, 0.012], s: on }], { sides: 6 });
  // A heavy brow, shelving the eyes.
  for (const s of [-1, 1]) {
    rod(body, DEEP, [[0, hy + 0.08, hz + 0.27], [s * 0.13, hy + 0.13, hz + 0.27], [s * 0.3, hy + 0.2, hz + 0.14]], [0.06, 0.075, 0.02], on);
    body.glow.tri(HOT, [s * 0.05, hy + 0.035, hz + 0.29], [s * 0.21, hy + 0.11, hz + 0.245], [s * 0.17, hy + 0.025, hz + 0.265], on);
    body.glow.tri('#fff0b0', [s * 0.09, hy + 0.043, hz + 0.295], [s * 0.175, hy + 0.083, hz + 0.27], [s * 0.155, hy + 0.04, hz + 0.278], on);
    body.glow.ball(MOLTEN, [s * 0.075, hy - 0.13, hz + 0.49], [0.028, 0.02, 0.018], on, { sides: 6, rows: 3 });
    for (const x of [0.06, 0.13]) k.spike(CLAW, [s * x, hy - 0.2, hz + 0.4 - x], [s * x * 1.1, hy - 0.29, hz + 0.42 - x], 0.024, on, 4);
    // Ears, flat and torn, under the horns.
    k.spike(DEEP, [s * 0.26, hy + 0.02, hz - 0.04], [s * 0.52, hy - 0.09, hz - 0.1], [0.07, 0.04], on, 4);
    // The horns: out past the shoulders, then up and forward.
    const horn: V3[] = [
      [s * 0.2, hy + 0.17, hz - 0.02], [s * 0.5, hy + 0.23, hz - 0.08], [s * 0.86, hy + 0.23, hz - 0.08], [s * 1.18, hy + 0.34, hz - 0.02],
      [s * 1.38, hy + 0.58, hz + 0.08], [s * 1.42, hy + 0.86, hz + 0.2], [s * 1.34, hy + 1.1, hz + 0.34], [s * 1.18, hy + 1.28, hz + 0.46],
    ];
    rod(body, HORN, horn, [0.15, 0.16, 0.145, 0.125, 0.1, 0.072, 0.042, 0.004], on, { sides: 10, colors: [HORN, HORN, HORN, HORN, HORN, '#b4703c', HORN_TIP, HORN_TIP] });
    for (const [i, r] of [[1, 0.172], [3, 0.135]] as const) {
      const a = horn[i]!, b = horn[i + 1]!;
      rod(body, GOLD, [a, [a[0] + (b[0] - a[0]) * 0.22, a[1] + (b[1] - a[1]) * 0.22, a[2] + (b[2] - a[2]) * 0.22]], [r, r * 0.97], on, { sides: 10 });
    }
  }
  seam([[0, hy + 0.27, hz + 0.08], [0.04, hy + 0.2, hz + 0.21], [-0.02, hy + 0.14, hz + 0.27], [0, hy + 0.08, hz + 0.33]], on, 0.02);
  hoop(body, GOLD, [0, hy - 0.25, hz + 0.49], 0.11, 0.024, 'z', on, { segments: 16 });
  for (let i = -2; i <= 2; i++) rod(body, MANE, [[i * 0.1, hy + 0.22, hz - 0.02], [i * 0.15, hy + 0.4, hz - 0.16], [i * 0.19, hy + 0.42, hz - 0.4]], [0.08, 0.05, 0.003], on, { sides: 4 });
  for (let i = -2; i <= 2; i++) k.spike(MANE, [i * 0.07, hy - 0.24, hz + 0.24], [i * 0.11, hy - 0.52 + Math.abs(i) * 0.07, hz + 0.3], 0.055, on, 4);

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    const fore = `fore${side}`, h = `hand${side}`;
    const shoulder: Skin = ['chest', `arm${side}`, 0.55];
    k.ball(HIDE, [sh[0] - x * 0.08, sh[1] + 0.03, -0.03], [0.47, 0.45, 0.45], shoulder, { sides: 14, rows: 8 });
    for (const [dx, dz, len] of [[0.1, -0.12, 0.44], [-0.1, -0.26, 0.34], [0.28, 0.06, 0.32]] as const) {
      k.spike(MANE, [sh[0] + x * dx, sh[1] + 0.3, dz], [sh[0] + x * (dx + 0.24), sh[1] + 0.34 + len, dz - 0.2], 0.14, shoulder, 4, '#8a40c0');
    }
    seam([[sh[0] - x * 0.1, sh[1] + 0.4, 0.22], [sh[0] + x * 0.12, sh[1] + 0.24, 0.36], [sh[0] + x * 0.07, sh[1] + 0.06, 0.42], [sh[0] + x * 0.26, sh[1] - 0.12, 0.32]], shoulder, 0.034);
    arm(body, side, { color: HIDE, lower: DEEP, r: [0.3, 0.27, 0.19, 0.37, 0.23], sides: 12 });
    k.spike(MANE, [el[0], el[1] + 0.06, -0.15], [el[0] + x * 0.18, el[1] + 0.26, -0.66], 0.14, fore, 4, '#8a40c0');
    // Plates of obsidian along the forearm.
    for (let i = 0; i < 3; i++) k.spike(ROCK, [el[0] + x * 0.24, el[1] - 0.12 - i * 0.18, -0.12], [el[0] + x * 0.54, el[1] - 0.04 - i * 0.18, -0.3], [0.1, 0.06], fore, 4, CLAW);
    seam([[el[0] + x * 0.3, el[1] - 0.1, 0.17], [wr[0] + x * 0.38, el[1] - 0.32, 0.08], [wr[0] + x * 0.3, el[1] - 0.48, 0.19], [wr[0] + x * 0.22, wr[1] + 0.22, 0.13]], fore, 0.032);
    // Broken shackles.
    band(body, BRONZE, [wr[0], wr[1] + 0.12, 0], 0.285, 0.285, 0.15, fore, 14);
    for (const dy of [0.19, 0.05]) band(body, GOLD, [wr[0], wr[1] + dy, 0], 0.293, 0.293, 0.025, fore, 14);
    for (let i = 0; i < 3; i++) hoop(body, BRONZE, [wr[0] + x * 0.31, wr[1] + 0.06 - i * 0.11, -0.04], 0.07, 0.022, i % 2 ? 'z' : 'x', fore, { segments: 8 });
    // Fists like boulders, knuckled and clawed.
    k.loft(DEEP, [
      { p: [wr[0], wr[1] + 0.08, 0], r: 0.21, s: h }, { p: [wr[0], wr[1] - 0.12, 0.04], r: [0.3, 0.37], s: h },
      { p: [wr[0], wr[1] - 0.32, 0.08], r: [0.29, 0.36], s: h }, { p: [wr[0], wr[1] - 0.42, 0.1], r: [0.14, 0.22], s: h },
    ], { sides: 10 });
    for (const z of [-0.2, -0.02, 0.16, 0.34]) {
      k.ball(ROCK, [wr[0] + x * 0.22, wr[1] - 0.26, z], [0.1, 0.1, 0.085], h, { sides: 8, rows: 4 });
      tube(body, CLAW, [[wr[0] + x * 0.1, wr[1] - 0.34, z], [wr[0] + x * 0.07, wr[1] - 0.52, z + 0.11], [wr[0] - x * 0.06, wr[1] - 0.63, z + 0.22]], [0.075, 0.05, 0.004], [h, h], { sides: 4 });
    }
    seam([[wr[0] + x * 0.3, wr[1] - 0.04, -0.08], [wr[0] + x * 0.315, wr[1] - 0.14, 0.08], [wr[0] + x * 0.3, wr[1] - 0.1, 0.22]], h, 0.028);
    leg(body, side, { color: DEEP, r: [0.34, 0.33, 0.23, 0.25, 0.17], sides: 12, bend: [0.04, 0.1, -0.03] });
    const kn = body.at(`shin${side}`), an = body.at(`foot${side}`);
    k.spike(ROCK, [kn[0], kn[1], 0.22], [kn[0] + x * 0.08, kn[1] + 0.16, 0.5], [0.12, 0.09], `shin${side}`, 4, CLAW);
    seam([[kn[0] + x * 0.22, kn[1] - 0.1, 0.16], [an[0] + x * 0.24, kn[1] - 0.24, 0.1], [an[0] + x * 0.18, an[1] + 0.14, 0.14]], `shin${side}`, 0.024);
    band(body, BRONZE, [an[0], an[1] + 0.06, 0], 0.22, 0.22, 0.09, `shin${side}`, 14);
    foot(body, side, MANE, 0.24, 0.46, CLAW);
  }
  const tail: V3[] = [[0, hips[1] + 0.08, -0.45], [0, hips[1] - 0.14, -0.8], [0, hips[1] - 0.42, -1.02], [0, hips[1] - 0.62, -1.24]];
  const tn = body.chain('tail', 'hips', tail, { stiff: 0.6, gravity: 2 });
  tube(body, HIDE, tail, [0.17, 0.1, 0.07, 0.05], tn);
  for (const [x, y, z] of [[0, -0.16, -0.3], [0.12, -0.05, -0.24], [-0.12, -0.06, -0.24], [0, 0.1, -0.28]] as const) {
    k.spike(MANE, tail[3]!, [x, tail[3]![1] + y, tail[3]![2] + z], 0.1, tn[2]!, 4, MOLTEN);
  }
  // Claws are the weapon: trail and glint from the right fist.
  body.bone('handR').add(body.tip, body.base);
  body.base.position.set(0.02, 0.22, -0.1);
  body.tip.position.set(-0.06, -0.57, 0.3);
  body.extra = ({ phase, time, dt, state, reduced }) => {
    const broken = phase > 1;
    const blend = 1 - Math.exp(-4 * dt);
    const c = body.bone(crack);
    c.scale.setScalar(c.scale.x + ((broken ? 1 : 0.001) - c.scale.x) * blend);
    // The broken bell never quite stops ringing.
    if (broken && !reduced && state !== 'held' && state !== 'dying') body.bone(bell).rotateZ(Math.sin(time * 34) * 0.03);
    const pulse = broken ? 1.55 + (reduced ? 0 : Math.sin(time * 5) * 0.35) : 1 + (reduced ? 0 : Math.sin(time * 1.6) * 0.12);
    (body.group.userData.glowMaterial as { color?: { setScalar(v: number): void } } | undefined)?.color?.setScalar(pulse);
  };
  return body.finish(map);
}
