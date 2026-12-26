/** A squat stone brute carrying a drum. */
import { atlas, Body } from './body';
import type { Rect, V3 } from './build';
import { arm, band, foot, leg, mask, sign } from './parts';
import { HARD } from '../shade';

const STONE = '#8b8794', DEEP = '#625e70', MOSS = '#667350', WOOD = '#6a4a36', SKIN = '#d3c7a6', ROPE = '#a8916a', INKY = '#2c2635';
const FACE: Rect = { x: 0, y: 0, w: 64, h: 48 }, HEAD: Rect = { x: 64, y: 0, w: 64, h: 64 };

export function drummer(): Body {
  const body = new Body(1.9, { thigh: 0.3, shin: 0.3, ankle: 0.11, hipWidth: 0.46, hipsToSpine: 0.12, spineToChest: 0.2, chestToNeck: 0.34, neckToHead: 0.03, shoulderWidth: 0.92, shoulderUp: 0.2, upperArm: 0.42, foreArm: 0.4 },
    { hold: 'blade', weight: 0.9, armSpread: 0.3 });
  body.shade = 0.85;
  const map = atlas('drummer', (c) => {
    // Sleeping stone face.
    c.fillStyle = '#b4b0bc'; c.fillRect(0, 0, 64, 48);
    c.fillStyle = '#8d8999'; for (let i = 0; i < 70; i++) c.fillRect((i * 37) % 63, (i * 23) % 47, 2, 2);
    c.fillStyle = INKY;
    for (const x of [17, 47]) { c.fillRect(x - 9, 19, 18, 3); c.fillRect(x - 6, 22, 12, 2); }
    c.fillRect(22, 37, 20, 3); c.fillRect(19, 35, 4, 3); c.fillRect(41, 35, 4, 3);
    c.fillStyle = '#d58f84'; c.fillRect(6, 28, 9, 5); c.fillRect(49, 28, 9, 5);
    // The drumhead: three commas chasing each other.
    c.fillStyle = SKIN; c.fillRect(64, 0, 64, 64);
    c.fillStyle = '#4c3355';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, x = 96 + Math.cos(a) * 9, y = 32 + Math.sin(a) * 9;
      c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
      c.lineWidth = 4; c.strokeStyle = '#4c3355'; c.beginPath(); c.arc(96, 32, 14, a, a + 1.5); c.stroke();
    }
    c.lineWidth = 2; c.beginPath(); c.arc(96, 32, 24, 0, Math.PI * 2); c.stroke();
  });
  const hips = body.at('hips'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  body.skin.loft(STONE, [
    { p: [0, hips[1] - 0.18, 0], r: [0.24, 0.2], s: 'hips', c: DEEP },
    { p: [0, hips[1], 0.02], r: [0.4, 0.33], s: 'hips', c: DEEP },
    { p: [0, hips[1] + 0.2, 0.05], r: [0.4, 0.34], s: 'spine' },
    { p: [0, chest[1] + 0.12, 0.01], r: [0.5, 0.32], s: 'chest' },
    { p: [0, chest[1] + 0.33, -0.03], r: [0.46, 0.27], s: 'chest' },
    { p: [0, neck[1] + 0.08, -0.04], r: [0.22, 0.17], s: 'chest' },
  ], { sides: 9 });
  band(body, ROPE, [0, hips[1] + 0.06, 0.03], 0.43, 0.36, 0.1, 'hips', 9);
  for (const x of [-0.22, 0, 0.22]) body.skin.sheet(x ? SKIN : '#b9ad90', [
    [[x - 0.085, hips[1] + 0.02, 0.385 - Math.abs(x) * 0.2], [x + 0.085, hips[1] + 0.02, 0.385 - Math.abs(x) * 0.2]],
    [[x - 0.06, hips[1] - 0.3 - (x ? 0 : 0.08), 0.42 - Math.abs(x) * 0.2], [x + 0.06, hips[1] - 0.3 - (x ? 0 : 0.08), 0.42 - Math.abs(x) * 0.2]],
  ], 'hips');
  // Low heavy head with a brow like a roof stone.
  const hy = head[1] + 0.13;
  body.skin.loft(STONE, [
    { p: [0, hy - 0.2, 0.12], r: [0.2, 0.18], s: ['chest', 'head', 0.6] },
    { p: [0, hy - 0.08, 0.14], r: [0.25, 0.23], s: 'head' },
    { p: [0, hy + 0.1, 0.13], r: [0.22, 0.2], s: 'head' },
    { p: [0, hy + 0.2, 0.11], r: [0.1, 0.1], s: 'head' },
  ], { sides: 8 });
  mask(body, [0, hy - 0.025, 0.33], 0.36, 0.25, 0.06, FACE, 'head', { half: (v) => 1 - v * v * 0.2 });
  body.skin.loft(DEEP, [{ p: [-0.25, hy + 0.1, 0.27], r: [0.04, 0.05], s: 'head' }, { p: [0, hy + 0.13, 0.4], r: [0.055, 0.07], s: 'head' }, { p: [0.25, hy + 0.1, 0.27], r: [0.04, 0.05], s: 'head' }], { sides: 6 });
  for (const s of [-1, 1]) {
    body.glow.ball('#d9efc0', [s * 0.085, hy - 0.004, 0.393], [0.04, 0.011, 0.012], 'head', { sides: 6, rows: 2 });
    // Long stone ear lobes.
    body.skin.loft(DEEP, [{ p: [s * 0.25, hy + 0.06, 0.12], r: [0.03, 0.06], s: 'head' }, { p: [s * 0.28, hy - 0.08, 0.13], r: [0.035, 0.06], s: 'head' }, { p: [s * 0.26, hy - 0.2, 0.15], r: [0.025, 0.035], s: 'head' }], { sides: 5 });
  }
  body.skin.ball(MOSS, [0.06, hy + 0.19, 0.1], [0.15, 0.07, 0.14], 'head', { sides: 7, rows: 3 });
  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), hd = body.at(`hand${side}`);
    body.skin.ball(STONE, [sh[0] - x * 0.03, sh[1] + 0.01, 0], [0.2, 0.19, 0.2], ['chest', `arm${side}`, 0.5], { sides: 7 });
    body.skin.ball(MOSS, [sh[0] - x * 0.02, sh[1] + 0.15, -0.02], [0.17, 0.07, 0.17], ['chest', `arm${side}`, 0.5], { sides: 7, rows: 3 });
    arm(body, side, { color: STONE, lower: DEEP, r: [0.13, 0.14, 0.11, 0.19, 0.13] });
    band(body, ROPE, [el[0], hd[1] + 0.09, 0], 0.155, 0.155, 0.08, `fore${side}`, 7);
    // Boulder fists.
    body.skin.ball(STONE, [hd[0], hd[1] - 0.07, 0.02], [0.15, 0.16, 0.17], `hand${side}`, { sides: 7 });
    for (const z of [-0.09, 0.01, 0.11]) body.skin.ball(DEEP, [hd[0] + x * 0.05, hd[1] - 0.19, z], [0.055, 0.055, 0.055], `hand${side}`, { sides: 5, rows: 3 });
    leg(body, side, { color: STONE, lower: DEEP, r: [0.17, 0.18, 0.13, 0.15, 0.12], bend: [0.02, 0.06, 0] });
    foot(body, side, DEEP, 0.15, 0.27);
  }
  // The drum: a round halo behind the head, so the outline is unlike anything else.
  const cy = chest[1] + 0.56, z0 = -0.27, z1 = -0.73, R = 0.62;
  const drum = body.chain('drum', 'chest', [[0, chest[1], -0.3], [0, cy + 0.1, -0.45]], { stiff: 1.4, gravity: 0, damp: 0.8 })[0]!;
  const ring = (z: number, r: number, c: string) => ({ p: [0, cy, z] as V3, r, s: drum, c });
  body.skin.loft(WOOD, [ring(z0, R * 0.86, WOOD), ring(z0 - 0.06, R * 0.95, WOOD), ring((z0 + z1) / 2, R * 1.03, WOOD), ring(z1 + 0.06, R * 0.95, WOOD), ring(z1, R * 0.86, WOOD)], { sides: 14, open: true, along: HARD });
  for (const [z, facing] of [[z0 + 0.012, 1], [z1 - 0.012, -1]] as const) {
    const grid: V3[][] = [];
    for (let r = 0; r <= 6; r++) {
      const v = 1 - r / 3;
      const w = Math.sqrt(Math.max(0.06, 1 - v * v));
      grid.push(Array.from({ length: 7 }, (_, c) => [(c / 3 - 1) * w * R * 0.9 * -facing, cy + v * R * 0.9, z] as V3));
    }
    body.skin.sheet('#ffffff', grid, drum, HEAD);
    body.skin.loft(ROPE, [ring(z + facing * 0.02, R * 0.9, ROPE), ring(z, R * 0.94, ROPE), ring(z - facing * 0.04, R * 0.93, ROPE)], { sides: 14, open: true });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      body.skin.ball(INKY, [Math.sin(a) * R * 0.92, cy + Math.cos(a) * R * 0.92, z], [0.035, 0.035, 0.035], drum, { sides: 5, rows: 2 });
    }
  }
  for (let i = 0; i < 14; i++) {
    const at = (j: number, z: number): V3 => { const a = (j / 14) * Math.PI * 2; return [Math.sin(a) * R * 1.01, cy + Math.cos(a) * R * 1.01, z]; };
    body.skin.loft(ROPE, [{ p: at(i, z0), r: 0.016, s: drum }, { p: at(i + 0.5, (z0 + z1) / 2), r: 0.02, s: drum }], { sides: 4 });
    body.skin.loft(ROPE, [{ p: at(i + 0.5, (z0 + z1) / 2), r: 0.02, s: drum }, { p: at(i + 1, z1), r: 0.016, s: drum }], { sides: 4 });
  }
  body.skin.ball(MOSS, [-0.2, cy + R * 0.97, (z0 + z1) / 2], [0.2, 0.08, 0.17], drum, { sides: 7, rows: 3 });

  // A beater as long as a child.
  const w = body.weapon;
  w.loft(WOOD, [{ p: [0, 0, -0.25], r: 0.05, s: 'root' }, { p: [0, 0, -0.2], r: 0.035, s: 'root' }, { p: [0, 0, 0.55], r: 0.045, s: 'root' }], { sides: 7, along: HARD });
  w.loft(WOOD, [{ p: [0, 0, 0.5], r: 0.06, s: 'root' }, { p: [0, 0, 0.62], r: 0.15, s: 'root' }, { p: [0, 0, 0.9], r: 0.17, s: 'root' }, { p: [0, 0, 1.0], r: 0.11, s: 'root' }], { sides: 8, along: HARD });
  for (const z of [0.64, 0.88]) w.loft(ROPE, [{ p: [0, 0, z - 0.035], r: 0.175, s: 'root' }, { p: [0, 0, z + 0.035], r: 0.18, s: 'root' }], { sides: 8, open: true });
  body.base.position.set(0, 0, 0.45);
  body.tip.position.set(0, 0, 0.95);
  return body.finish(map);
}
