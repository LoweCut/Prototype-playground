/** Brasshand: the one-eyed forger, a furnace in his back and one arm made over into a brass gauntlet. */
import { atlas, Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { arm, band, foot, hand, hoop, leg, meander, rod, stroke } from './parts';
import { glow, ground } from './parts-bosses';
import { HARD } from '../shade';

const HIDE = '#c05a34', HIDE_DEEP = '#7a2a20', BRASS = '#d8901e', BRASS_DEEP = '#8c4a16', IRON = '#2c2236', IRON_LIT = '#564866', LEATHER = '#4a2016', INKED = '#160a0c', BEARD = '#241018', FIRE = '#ff7a14', HOT = '#ffb838', WHITE_HOT = '#fff0d0';
const CHEST: Rect = { x: 0, y: 0, w: 96, h: 56 }, APRON: Rect = { x: 0, y: 56, w: 56, h: 64 };

function paintSheet(c: CanvasRenderingContext2D): void {
  // A bare barrel of a chest, soot in every fold, old burns across it.
  c.save(); c.beginPath(); c.rect(0, 0, 96, 56); c.clip();
  c.fillStyle = HIDE; c.fillRect(0, 0, 96, 56);
  for (const s of [-1, 1]) {
    const x = (v: number): number => 48 + s * v;
    c.fillStyle = '#e07a44'; c.beginPath(); c.moveTo(x(2), 11); c.quadraticCurveTo(x(14), 7, x(24), 13); c.quadraticCurveTo(x(18), 22, x(3), 22); c.fill();
    stroke(c, INKED, [x(0.5), 25], [x(16), 30], [x(28), 14], 5);
    for (let i = 0; i < 3; i++) stroke(c, HIDE_DEEP, [x(2), 31 + i * 8], [x(9), 35 + i * 8], [x(16), 29 + i * 8], 3);
    stroke(c, INKED, [x(30), 6], [x(22), 30], [x(28), 54], 5);
  }
  stroke(c, INKED, [48, 8], [49, 30], [48, 52], 3);
  for (const [a, b, d] of [[[14, 12], [22, 18], [26, 30]], [[72, 34], [78, 40], [88, 42]]] as const) stroke(c, '#ff9a60', a, b, d, 2.5);
  c.restore();
  // Scorched leather, double stitched, with the maker's mark: a hammer in a key border.
  c.save(); c.beginPath(); c.rect(0, 56, 56, 64); c.clip();
  c.fillStyle = LEATHER; c.fillRect(0, 56, 56, 64);
  for (const x of [10, 27, 44]) { stroke(c, '#2a100c', [x, 58], [x - 4, 86], [x + 2, 120], 6); stroke(c, '#743422', [x + 7, 60], [x + 4, 84], [x + 6, 106], 3); }
  c.strokeStyle = BRASS; c.lineWidth = 1.2; c.setLineDash([3, 2]); c.strokeRect(3, 59, 50, 58); c.setLineDash([]);
  c.fillStyle = BRASS; c.beginPath(); c.arc(28, 76, 9, 0, 7); c.fill();
  c.fillStyle = INKED; c.fillRect(22, 71, 12, 5); c.fillRect(26.5, 74, 3, 10);
  c.fillStyle = INKED; c.fillRect(0, 100, 56, 13);
  meander(c, BRASS, 1.5, 102, 7.4, 6);
  c.restore();
}

/** From the grip to the middle of the hammer head. */
const HEAD = 1.3;
/** How much bigger than a smith's the head of it is. */
const S = 1.22;

export function smith(): Body {
  const body = new Body(3.2, { thigh: 0.56, shin: 0.54, ankle: 0.18, hipWidth: 0.66, hipsToSpine: 0.2, spineToChest: 0.4, chestToNeck: 0.56, neckToHead: 0.04, shoulderWidth: 1.4, shoulderUp: 0.36, upperArm: 0.68, foreArm: 0.66 },
    { hold: 'blade', weight: 1, hunch: 0.55, armSpread: 0.28 });
  body.shade = 1.25;
  const map = atlas('smith', paintSheet);
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const k = body.skin;

  const torso = (y: number, rx: number, rz: number, s: Skin, z = 0): Ring => ({ p: [0, y, z], r: [rx, rz], s });
  k.loft('#ffffff', [
    torso(neck[1] + 0.2, 0.3, 0.26, 'chest', -0.12),
    torso(neck[1] - 0.02, 0.72, 0.46, 'chest', -0.08),
    torso(chest[1] + 0.26, 0.78, 0.55, 'chest'),
    torso(chest[1] - 0.04, 0.6, 0.49, 'chest', 0.04),
    torso(spine[1] + 0.04, 0.49, 0.44, ['spine', 'chest', 0.4], 0.05),
    torso(hips[1] + 0.08, 0.5, 0.42, 'hips', 0.02),
    torso(hips[1] - 0.22, 0.34, 0.28, 'hips'),
  ], { sides: 18, rect: CHEST, twist: -Math.PI });
  band(body, INKED, [0, hips[1] + 0.1, 0.02], 0.53, 0.45, 0.17, 'hips', 18);
  for (const y of [0.17, 0.03]) band(body, BRASS, [0, hips[1] + y, 0.02], 0.538, 0.458, 0.035, 'hips', 18);
  // One strap across the chest to carry the furnace.
  rod(body, LEATHER, [[0.34, neck[1] + 0.12, 0.2], [0.14, chest[1] + 0.22, 0.6], [-0.2, chest[1] - 0.14, 0.55], [-0.46, spine[1] + 0.02, 0.3]], [0.075, 0.085, 0.085, 0.07], 'chest', { sides: 6 });
  k.ball(BRASS, [0.02, chest[1] + 0.08, 0.63], [0.12, 0.12, 0.06], 'chest', { sides: 10, rows: 4 });

  // The head: low, bald, brow like an anvil, and one eye.
  const hy = head[1] + 0.19, hz = 0.4;
  k.loft(HIDE, [{ p: [0, neck[1] - 0.02, 0.08], r: [0.28, 0.26], s: 'chest' }, { p: [0, hy - 0.1, hz - 0.1], r: [0.22, 0.2], s: ['neck', 'head', 0.6] }], { sides: 10 });
  k.ball(HIDE, [0, hy + 0.04, hz], [0.25, 0.27, 0.25], 'head', { sides: 14, rows: 8 });
  k.ball(HIDE_DEEP, [0, hy - 0.11, hz + 0.08], [0.2, 0.14, 0.18], 'head', { sides: 10, rows: 5 });
  rod(body, HIDE_DEEP, [[-0.25, hy + 0.08, hz + 0.12], [-0.11, hy + 0.17, hz + 0.24], [0, hy + 0.14, hz + 0.27], [0.11, hy + 0.17, hz + 0.24], [0.25, hy + 0.08, hz + 0.12]], [0.035, 0.07, 0.065, 0.07, 0.035], 'head', { sides: 6 });
  k.ball(INKED, [0, hy + 0.04, hz + 0.19], [0.15, 0.14, 0.07], 'head', { sides: 12, rows: 6 });
  hoop(body, BRASS, [0, hy + 0.04, hz + 0.262], 0.135, 0.028, 'z', 'head', { segments: 14 });
  body.glow.ball(FIRE, [0, hy + 0.04, hz + 0.25], [0.12, 0.11, 0.038], 'head', { sides: 12, rows: 6 });
  body.glow.ball(HOT, [0, hy + 0.04, hz + 0.28], [0.072, 0.068, 0.022], 'head', { sides: 10, rows: 4 });
  body.glow.ball(INKED, [0, hy + 0.04, hz + 0.304], [0.018, 0.05, 0.006], 'head', { sides: 6, rows: 3 });
  for (const s of [-1, 1]) {
    k.spike(HIDE, [s * 0.22, hy + 0.03, hz - 0.02], [s * 0.45, hy + 0.14, hz - 0.14], [0.07, 0.04], 'head', 4);
    hoop(body, BRASS, [s * 0.33, hy - 0.03, hz - 0.08], 0.055, 0.016, 'z', 'head', { segments: 8 });
    k.spike(WHITE_HOT, [s * 0.09, hy - 0.16, hz + 0.21], [s * 0.12, hy - 0.04, hz + 0.27], 0.028, 'head', 4);
  }
  // A plated brow band, then the braided beard in rings.
  band(body, IRON_LIT, [0, hy + 0.2, hz - 0.02], 0.2, 0.2, 0.06, 'head', 14);
  rod(body, BRASS, [[0, hy + 0.22, hz + 0.17], [0, hy + 0.36, hz + 0.02], [0, hy + 0.31, hz - 0.18]], [0.035, 0.04, 0.008], 'head', { sides: 4 });
  for (const s of [-1, 0, 1]) {
    const top: V3 = [s * 0.13, hy - 0.2, hz + 0.18 - Math.abs(s) * 0.05];
    const len = s ? 0.42 : 0.62;
    const names = body.chain(`beard${s + 1}`, 'head', [top, [s * 0.19, top[1] - len * 0.5, top[2] + 0.13], [s * 0.21, top[1] - len, top[2] + 0.16]], { stiff: 0.9, gravity: 2 });
    rod(body, BEARD, [top, [s * 0.18, top[1] - len * 0.45, top[2] + 0.12]], [0.09, 0.062], names[0]!, { sides: 6 });
    rod(body, BEARD, [[s * 0.18, top[1] - len * 0.45, top[2] + 0.12], [s * 0.21, top[1] - len, top[2] + 0.16]], [0.062, 0.006], names[1]!, { sides: 6 });
    band(body, BRASS, [s * 0.185, top[1] - len * 0.52, top[2] + 0.125], 0.072, 0.072, 0.06, names[1]!, 8);
  }

  // The bare hammer arm.
  {
    const sh = body.at('armR'), el = body.at('foreR'), wr = body.at('handR');
    k.ball(HIDE, [sh[0] + 0.05, sh[1], 0], [0.31, 0.29, 0.31], ['chest', 'armR', 0.55], { sides: 12, rows: 7 });
    arm(body, 'R', { color: HIDE, r: [0.25, 0.25, 0.16, 0.22, 0.13], sides: 12 });
    k.loft(LEATHER, [{ p: [wr[0], el[1] - 0.14, 0], r: 0.228, s: 'foreR' }, { p: [wr[0], wr[1] + 0.06, 0], r: 0.155, s: 'foreR' }], { sides: 12, open: true, along: HARD });
    for (const [y, r] of [[el[1] - 0.14, 0.235], [wr[1] + 0.09, 0.168]] as const) band(body, BRASS, [wr[0], y, 0], r, r, 0.05, 'foreR', 12);
    for (const dy of [0.05, 0.11]) band(body, BRASS_DEEP, [(sh[0] + el[0]) / 2, el[1] + 0.2 + dy, 0], 0.24, 0.24, 0.035, 'armR', 12);
    hand(body, 'R', HIDE, 0.27);
  }
  // The gauntlet: a pauldron like a bell, a piston, a forearm like a siege tube and a fist to match.
  {
    const sh = body.at('armL'), el = body.at('foreL'), wr = body.at('handL');
    const pauld: Skin = ['chest', 'armL', 0.6];
    const guard = (x: number, y: number, r: number): Ring => ({ p: [sh[0] + x, sh[1] + y, 0], r: [r, r * 1.05], s: pauld });
    k.loft(BRASS, [guard(0.24, -0.2, 0.46), guard(0.18, -0.04, 0.45), guard(0.1, 0.2, 0.34), guard(0.03, 0.33, 0.14)], { sides: 16, along: HARD });
    band(body, IRON, [sh[0] + 0.24, sh[1] - 0.19, 0], 0.47, 0.49, 0.07, pauld, 16);
    band(body, BRASS_DEEP, [sh[0] + 0.16, sh[1] + 0.03, 0], 0.445, 0.465, 0.05, pauld, 16);
    for (const [dx, dy, dz] of [[0.34, 0.3, 0.14], [0.42, 0.16, -0.12], [0.18, 0.4, -0.18]] as const) k.spike(IRON_LIT, [sh[0] + dx * 0.55, sh[1] + dy * 0.6, dz * 0.6], [sh[0] + dx * 1.5, sh[1] + dy * 1.7, dz * 1.7], 0.09, pauld, 5, BRASS);
    arm(body, 'L', { color: IRON, r: [0.24, 0.2, 0.17, 0.2, 0.18], sides: 8 });
    k.ball(BRASS_DEEP, el, [0.25, 0.25, 0.25], ['armL', 'foreL', 0.5], { sides: 10, rows: 6 });
    k.spike(IRON_LIT, [el[0] + 0.08, el[1], -0.16], [el[0] + 0.24, el[1] + 0.12, -0.66], 0.13, ['armL', 'foreL', 0.5], 5, BRASS);
    const tube = (y: number, r: number): Ring => ({ p: [wr[0] + 0.03, y, 0], r, s: 'foreL' });
    k.loft(BRASS, [tube(el[1] - 0.04, 0.24), tube(el[1] - 0.16, 0.32), tube(el[1] - 0.45, 0.39), tube(wr[1] + 0.08, 0.42), tube(wr[1] - 0.02, 0.3)], { sides: 12, along: HARD });
    for (const [y, r] of [[el[1] - 0.16, 0.335], [wr[1] + 0.1, 0.435]] as const) band(body, BRASS_DEEP, [wr[0] + 0.03, y, 0], r, r, 0.08, 'foreL', 12);
    // Vent slots with the heat showing through.
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + i * 0.55, r = 0.385;
      rod(body, FIRE, [[wr[0] + 0.03 + Math.sin(a) * r, el[1] - 0.24, Math.cos(a) * r], [wr[0] + 0.03 + Math.sin(a) * (r + 0.03), el[1] - 0.48, Math.cos(a) * (r + 0.03)]], [0.028], 'foreL', { glow: true, sides: 4 });
    }
    rod(body, IRON_LIT, [[sh[0] + 0.14, sh[1] - 0.18, -0.24], [wr[0] + 0.1, el[1] - 0.2, -0.38]], [0.055], 'armL', { sides: 6 });
    k.ball(BRASS, [wr[0] + 0.1, el[1] - 0.2, -0.38], [0.075, 0.075, 0.075], 'foreL', { sides: 6, rows: 4 });
    // The fist.
    const h = 'handL';
    const fist = (y: number, rx: number, rz: number, z = 0): Ring => ({ p: [wr[0] + 0.03, wr[1] + y, z], r: [rx, rz], s: h });
    k.loft(BRASS, [fist(0.06, 0.24, 0.28), fist(-0.12, 0.33, 0.42, 0.04), fist(-0.4, 0.34, 0.43, 0.08), fist(-0.52, 0.22, 0.32, 0.1)], { sides: 10, along: HARD });
    band(body, IRON, [wr[0] + 0.03, wr[1] - 0.14, 0.045], 0.34, 0.43, 0.07, h, 14);
    for (const z of [-0.24, -0.03, 0.18, 0.39]) {
      k.loft(IRON_LIT, [{ p: [wr[0] + 0.3, wr[1] - 0.36, z], r: 0.095, s: h }, { p: [wr[0] + 0.4, wr[1] - 0.39, z], r: 0.075, s: h }], { sides: 6, along: HARD });
      k.spike(WHITE_HOT, [wr[0] + 0.39, wr[1] - 0.39, z], [wr[0] + 0.53, wr[1] - 0.43, z], 0.05, h, 4, BRASS);
      rod(body, BRASS_DEEP, [[wr[0] + 0.22, wr[1] - 0.5, z], [wr[0] - 0.02, wr[1] - 0.66, z + 0.04], [wr[0] - 0.24, wr[1] - 0.52, z + 0.05]], [0.095, 0.085, 0.065], h, { sides: 6 });
    }
    rod(body, BRASS, [[wr[0] - 0.14, wr[1] - 0.12, 0.34], [wr[0] - 0.32, wr[1] - 0.3, 0.44], [wr[0] - 0.34, wr[1] - 0.5, 0.36]], [0.12, 0.1, 0.06], h, { sides: 6 });
    body.glow.ball(HOT, [wr[0] + 0.355, wr[1] - 0.12, 0.05], [0.04, 0.09, 0.09], h, { sides: 8, rows: 5 });
    hoop(body, IRON, [wr[0] + 0.375, wr[1] - 0.12, 0.05], 0.11, 0.028, 'x', h, { segments: 10 });
  }

  for (const side of ['L', 'R'] as const) {
    const x = side === 'L' ? 1 : -1;
    leg(body, side, { color: LEATHER, r: [0.3, 0.29, 0.2, 0.22, 0.15], sides: 10 });
    const kn = body.at(`shin${side}`), an = body.at(`foot${side}`), shin = `shin${side}`;
    k.loft(IRON, [{ p: [an[0], kn[1] - 0.1, 0.02], r: 0.23, s: shin }, { p: [an[0], an[1] + 0.02, 0], r: 0.24, s: shin }], { sides: 10, open: true, along: HARD });
    for (const y of [kn[1] - 0.1, an[1] + 0.1]) band(body, BRASS, [an[0], y, 0.015], 0.243, 0.243, 0.05, shin, 10);
    k.ball(BRASS, [kn[0] + x * 0.02, kn[1] + 0.02, 0.2], [0.13, 0.14, 0.09], shin, { sides: 8, rows: 4 });
    foot(body, side, IRON_LIT, 0.23, 0.52);
  }

  // The apron, on a spring, with his tools hung from the belt.
  const az = 0.5;
  const names = body.chain('apron', 'hips', [[0, hips[1] + 0.02, az], [0, hips[1] - 0.38, az + 0.08], [0, hips[1] - 0.8, az + 0.08]], { stiff: 0.7, gravity: 4 });
  const row = (y: number, w: number, z: number, curl: number): V3[] => [-1, -0.5, 0, 0.5, 1].map((u) => [u * w, y, z - u * u * curl] as V3);
  k.sheet('#ffffff', [row(hips[1] + 0.05, 0.36, az - 0.02, 0.14), row(hips[1] - 0.38, 0.42, az + 0.09, 0.14), row(hips[1] - 0.84, 0.46, az + 0.1, 0.13)], (r) => (r === 0 ? 'hips' : names[r - 1]!), APRON);
  // Tongs on one hip, chisels on the other.
  const tongs = body.chain('tongs', 'hips', [[0.55, hips[1] + 0.02, 0.2], [0.6, hips[1] - 0.6, 0.26]], { stiff: 0.3, gravity: 5 })[0]!;
  for (const s of [-1, 1]) rod(body, IRON_LIT, [[0.56, hips[1] + 0.06, 0.2 + s * 0.08], [0.6, hips[1] - 0.22, 0.22 - s * 0.03], [0.62, hips[1] - 0.6, 0.24 + s * 0.07], [0.62, hips[1] - 0.72, 0.24 + s * 0.02]], [0.028, 0.032, 0.028, 0.02], tongs, { sides: 5 });
  k.ball(BRASS, [0.605, hips[1] - 0.22, 0.22], [0.05, 0.05, 0.05], tongs, { sides: 6, rows: 4 });
  for (const [z, len] of [[0.12, 0.34], [0.24, 0.42], [0.35, 0.28]] as const) {
    rod(body, BRASS_DEEP, [[-0.53, hips[1] + 0.12, z], [-0.55, hips[1] - 0.06, z]], [0.04], 'hips', { sides: 6 });
    k.spike(IRON_LIT, [-0.55, hips[1] - 0.06, z], [-0.57, hips[1] - len, z + 0.02], 0.035, 'hips', 4, WHITE_HOT);
  }

  // The furnace on his back: an iron belly with a barred mouth and two stacks over the shoulders.
  const fy = chest[1] + 0.16, fz = -0.66;
  k.loft(IRON_LIT, [
    { p: [0, fy - 0.52, fz + 0.06], r: [0.3, 0.2], s: 'chest' }, { p: [0, fy - 0.36, fz], r: [0.52, 0.34], s: 'chest' }, { p: [0, fy + 0.16, fz], r: [0.56, 0.36], s: 'chest' },
    { p: [0, fy + 0.44, fz + 0.04], r: [0.4, 0.28], s: 'chest' }, { p: [0, fy + 0.56, fz + 0.1], r: [0.16, 0.14], s: 'chest' },
  ], { sides: 14, along: HARD });
  for (const [dy, rx, rz] of [[-0.34, 0.535, 0.355], [0.22, 0.56, 0.365]] as const) band(body, BRASS, [0, fy + dy, fz], rx, rz, 0.07, 'chest', 16);
  const mz = fz - 0.37;
  const mouth = (s: number, z: number): V3[] => Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [Math.sin(a) * 0.32 * s, fy - 0.06 + Math.cos(a) * 0.24 * s, z] as V3;
  });
  for (const [s, c, z] of [[1, FIRE, mz], [0.6, HOT, mz - 0.012], [0.26, WHITE_HOT, mz - 0.02]] as const) {
    const ring = mouth(s, z);
    for (let i = 0; i < 10; i++) body.glow.tri(c, [0, fy - 0.08, z - 0.004], ring[i]!, ring[i + 1]!, 'chest');
  }
  rod(body, BRASS, mouth(1.08, mz - 0.01), [0.05], 'chest', { sides: 6 });
  for (const x of [-0.17, 0, 0.17]) rod(body, IRON, [[x, fy - 0.29, mz - 0.04], [x, fy - 0.06, mz - 0.075], [x, fy + 0.17, mz - 0.04]], [0.032], 'chest', { sides: 5 });
  for (const s of [-1, 1]) {
    const base: V3 = [s * 0.36, fy + 0.26, fz], top: V3 = [s * 0.56, neck[1] + 0.72, fz - 0.1];
    rod(body, IRON_LIT, [base, [s * 0.5, fy + 0.6, fz - 0.08], top], [0.12, 0.11, 0.11], 'chest', { sides: 8 });
    k.loft(BRASS, [{ p: top, r: 0.12, s: 'chest' }, { p: [top[0] + s * 0.02, top[1] + 0.12, top[2]], r: 0.17, s: 'chest' }], { sides: 8, open: true, along: HARD });
    for (const [y, r, c] of [[0.09, 0.13, FIRE], [0.11, 0.07, HOT]] as const) body.glow.loft(c, [{ p: [top[0] + s * 0.015, top[1] + y, top[2]], r, s: 'chest' }, { p: [top[0] + s * 0.02, top[1] + y + 0.012, top[2]], r: r * 0.4, s: 'chest' }], { sides: 8 });
  }

  // Seams that open along him once he is running too hot.
  const made = new Map<string, string>();
  const seam = (bone: string, parent: string, pts: readonly V3[], r = 0.042): void => {
    let own = made.get(bone);
    if (!own) {
      own = body.add(bone, parent, body.at(parent)).name;
      made.set(bone, own);
    }
    rod(body, HOT, pts, pts.map((_, i) => (i === 0 || i === pts.length - 1 ? r * 0.3 : r)), own, { glow: true, sides: 4 });
  };
  for (const s of [1, -1]) {
    seam('seamChest', 'chest', [[s * 0.5, neck[1] - 0.02, 0.37], [s * 0.38, chest[1] + 0.36, 0.53], [s * 0.5, chest[1] + 0.2, 0.47], [s * 0.34, chest[1] - 0.1, 0.5]]);
    seam('seamChest', 'chest', [[s * 0.38, chest[1] + 0.36, 0.53], [s * 0.2, chest[1] + 0.34, 0.57]], 0.032);
    seam('seamChest', 'chest', [[s * 0.68, chest[1] + 0.36, 0.2], [s * 0.76, chest[1] + 0.16, 0.14], [s * 0.6, chest[1] - 0.02, 0.24]]);
  }
  seam('seamHead', 'head', [[0.06, hy + 0.14, hz + 0.28], [0.13, hy + 0.2, hz + 0.19], [0.1, hy + 0.28, hz + 0.06]], 0.03);
  seam('seamHead', 'head', [[-0.07, hy - 0.04, hz + 0.24], [-0.17, hy - 0.08, hz + 0.18], [-0.2, hy - 0.17, hz + 0.12]], 0.03);
  {
    const sh = body.at('armR'), el = body.at('foreR');
    seam('seamArm', 'armR', [[sh[0] - 0.1, sh[1] - 0.14, 0.27], [sh[0] - 0.02, sh[1] - 0.34, 0.26], [el[0] - 0.08, el[1] + 0.2, 0.23], [el[0], el[1] + 0.04, 0.17]]);
  }
  body.hidden.push('seamChest', 'seamHead', 'seamArm');

  // The great hammer.
  const w = body.weapon;
  w.loft('#6a3420', [{ p: [0, 0, -0.5], r: 0.065, s: 'root' }, { p: [0, 0, HEAD - 0.1], r: 0.065, s: 'root' }], { sides: 8, along: HARD });
  for (const [a, b] of [[-0.2, 0.18], [0.5, 0.64]] as const) w.loft(INKED, [{ p: [0, 0, a], r: 0.08, s: 'root' }, { p: [0, 0, b], r: 0.08, s: 'root' }], { sides: 8 });
  for (const [z, r] of [[-0.5, 0.11], [0.2, 0.09], [HEAD - 0.36, 0.1]] as const) w.loft(BRASS, [{ p: [0, 0, z], r, s: 'root' }, { p: [0, 0, z + 0.08], r, s: 'root' }], { sides: 8, along: HARD });
  // The head lies across the haft, striking face down (-y), a horn behind.
  const face = (y: number, x: number, z: number): Ring => ({ p: [0, y * S, HEAD], r: [x * S, z * S], s: 'root' });
  const block = [face(-0.62, 0.23, 0.23), face(-0.56, 0.29, 0.29), face(-0.34, 0.29, 0.29), face(-0.28, 0.22, 0.22), face(0.16, 0.22, 0.22), face(0.22, 0.27, 0.27), face(0.32, 0.27, 0.27)];
  w.loft(IRON_LIT, block, { sides: 8, twist: Math.PI / 8, along: HARD, round: HARD });
  for (const [y, r] of [[-0.45, 0.305], [0.01, 0.235]] as const) w.loft(BRASS, [face(y - 0.06, r, r), face(y + 0.06, r, r)], { sides: 8, twist: Math.PI / 8, along: HARD, round: HARD, open: true });
  rod(body, IRON, [[0, 0.36, HEAD], [0, 0.64, HEAD], [0, 0.88, HEAD - 0.12]], [0.17, 0.1, 0.004], 'root', { weapon: true, sides: 6 });
  w.spike(BRASS, [0, 0, HEAD + 0.3], [0, 0, HEAD + 0.62], 0.08, 'root', 4);
  for (const s of [-1, 1]) {
    body.weaponGlow.ball(FIRE, [s * 0.27, -0.17, HEAD], [0.025, 0.11, 0.11], 'root', { sides: 8, rows: 4 });
    hoop(body, BRASS, [s * 0.278, -0.17, HEAD], 0.135, 0.032, 'x', 'root', { weapon: true, segments: 10 });
  }
  // White heat over the striking end: skinned on a bone of its own so that it can be lit all at once.
  const grip = body.at('handR');
  const g = (y: number, x = 0, z = 0): V3 => [grip[0] + x, grip[1] + y, grip[2] + HEAD + z];
  const hot = body.add('hot', 'handR', g(-0.45)).name;
  body.hidden.push(hot);
  const sleeve = (y: number, r: number): Ring => ({ p: g(y * S), r: r * S, s: hot });
  body.glow.loft(HOT, [sleeve(-0.66, 0.21), sleeve(-0.64, 0.255), sleeve(-0.57, 0.305), sleeve(-0.52, 0.312)], { sides: 8, twist: Math.PI / 8, along: HARD, round: HARD });
  body.glow.loft(WHITE_HOT, [sleeve(-0.675, 0.13), sleeve(-0.663, 0.17)], { sides: 8, twist: Math.PI / 8 });
  body.glow.loft(HOT, [sleeve(-0.38, 0.312), sleeve(-0.33, 0.305), sleeve(-0.3, 0.25)], { sides: 8, twist: Math.PI / 8, along: HARD, round: HARD, open: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const p = (y: number, r: number): V3 => g(y * S, Math.sin(a) * r * S, Math.cos(a) * r * S);
    rod(body, i % 2 ? WHITE_HOT : FIRE, [p(-0.54, 0.318), p(-0.45, 0.33), p(-0.36, 0.318)], [0.02, 0.032, 0.02], hot, { glow: true, sides: 4 });
    body.glow.spike(FIRE, p(-0.62, 0.27), p(-0.86 - (i % 3) * 0.08, 0.38), 0.035, hot, 4, HOT);
  }
  body.base.position.set(0, -0.1, 0.6);
  body.tip.position.set(0, -0.4, HEAD + 0.15);

  const seams = ['seamChest', 'seamHead', 'seamArm', hot].map((n) => body.bone(n));
  const hotBone = body.bone(hot);
  body.extra = ({ state, phase, time, stateTime, reduced }) => {
    if (state === 'held') return;
    const broken = phase > 1 && (state !== 'shift' || stateTime > 1);
    for (const bone of seams) bone.scale.setScalar(broken ? 1 : 0.001);
    if (broken && !reduced && state !== 'held') hotBone.scale.setScalar(1 + Math.sin(time * 21) * 0.025);
    const flicker = reduced || state === 'held' ? 0 : Math.sin(time * 11) * 0.07 + Math.sin(time * 6.1) * 0.06;
    glow(body, (broken ? 1.5 : 1.05) + flicker);
    body.group.updateWorldMatrix(true, true);
    ground(body, HEAD, 0.55);
  };
  return body.finish(map);
}
