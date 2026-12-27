/**
 * The Chain Warden: a drowned jailer in a closed bronze helm behind a door of a shield.
 * Silhouette: one tall curved slab with a barred window, a crest above it, a short spear beside it.
 */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { atlas, Body } from './body';
import type { Rect, Ring, V3 } from './build';
import { band, foot, hand, sign } from './parts';
import { hatch, inkLimb, links, meander, stroke, tongue } from './howler';
import { FACET, HARD } from '../shade';

const BRONZE = '#c87c28', GOLD = '#f4b440', DEEP = '#7a3c22', TEAL = '#1fae96', SEA = '#10586a', NAVY = '#1c3a72', NIGHT = '#141c46', SKIN = '#3f9c92', IRON = '#70567a', SHELL = '#d8ffe4', EYE = '#7dffb0';
const INK = '#0a1424';
const PLATE: Rect = { x: 0, y: 0, w: 64, h: 104 }, METAL: Rect = { x: 64, y: 0, w: 60, h: 40 }, CLOTH: Rect = { x: 64, y: 40, w: 56, h: 40 }, HIDE: Rect = { x: 64, y: 80, w: 56, h: 26 }, KEY: Rect = { x: 0, y: 108, w: 112, h: 10 };

/** The shield's own shape: half width and depth of the curve at height v, -1 at the foot to 1 at the top. */
const half = (v: number): number => (v > 0.62 ? 0.33 * Math.sqrt(Math.max(0.04, 1 - ((v - 0.62) / 0.4) ** 2)) : 0.33 - Math.max(0, -v - 0.55) * 0.1);
const SH = 0.68;

export function warden(): Body {
  const body = new Body(1.9, { thigh: 0.46, shin: 0.43, ankle: 0.09, hipWidth: 0.26, hipsToSpine: 0.11, spineToChest: 0.19, chestToNeck: 0.29, neckToHead: 0.07, shoulderWidth: 0.54, shoulderUp: 0.19, upperArm: 0.31, foreArm: 0.29 },
    { hold: 'blade', weight: 0.65, armSpread: 0.14 });
  body.shade = 0.65;
  body.inkWidth = 0.017;
  const map = atlas('warden', (c) => {
    // The shield face: a key border, riveted straps and the long streaks of years under water.
    c.save();
    c.beginPath(); c.rect(PLATE.x, PLATE.y, PLATE.w, PLATE.h); c.clip();
    hatch(c, PLATE, '#5a2408', 60, 13, 1.45, 3);
    hatch(c, { x: 0, y: 70, w: 64, h: 34 }, '#3a1606', 30, 10, 0.9, 13);
    c.fillStyle = '#35c4a0';
    for (const [x, len, w] of [[9, 40, 6], [19, 24, 4], [47, 56, 7], [56, 30, 4], [33, 16, 4]] as const) stroke(c, x, 0, 1, len, w);
    for (const [x, len, w] of [[12, -34, 6], [28, -20, 5], [52, -26, 6]] as const) stroke(c, x, 104, -1, len, w);
    c.fillStyle = INK;
    // Ribs running into the boss.
    for (const s of [-1, 1]) {
      stroke(c, 32, 64, s * 30, 32, 5);
      stroke(c, 32, 64, s * 30, -8, 4);
      stroke(c, 32, 64, s * 8, 40, 4);
    }
    c.strokeStyle = INK; c.lineWidth = 3;
    c.strokeRect(9, 9, 46, 88);
    meander(c, { x: 10, y: 80, w: 44, h: 9 }, '#ffd87a', '#3a1a04');
    c.restore();
    hatch(c, METAL, '#4a1c06', 30, 9, 0.9, 5);
    c.fillStyle = INK;
    for (let i = 0; i < 8; i++) stroke(c, 68 + i * 7.5, 40, -2, -(9 + ((i * 7) % 11)), 3);
    for (let i = 0; i < 9; i++) stroke(c, 66 + i * 6.4, 80, ((i * 5) % 5) - 2, -(20 + ((i * 13) % 20)), 5);
    hatch(c, { x: 64, y: 40, w: 56, h: 22 }, '#061830', 16, 9, 1.45, 11);
    c.fillStyle = INK;
    hatch(c, HIDE, '#0c3440', 24, 9, 1.25, 7);
    meander(c, KEY, '#fff', '#3a1a04');
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  // Cuirass: a swollen bronze chest over a dark waist.
  body.skin.loft(BRONZE, [
    { p: [0, hips[1] - 0.12, 0], r: [0.15, 0.12], s: 'hips', c: NIGHT },
    { p: [0, hips[1] + 0.02, 0], r: [0.19, 0.14], s: 'hips', c: NIGHT },
    { p: [0, spine[1] + 0.05, 0], r: [0.15, 0.125], s: 'spine', c: DEEP },
    { p: [0, chest[1] + 0.02, 0.015], r: [0.25, 0.18], s: ['spine', 'chest', 0.8] },
    { p: [0, chest[1] + 0.17, 0.01], r: [0.3, 0.19], s: 'chest' },
    { p: [0, neck[1] - 0.04, -0.01], r: [0.2, 0.13], s: 'chest' },
    { p: [0, neck[1] + 0.04, 0], r: [0.09, 0.08], s: 'chest', c: NIGHT },
  ], { sides: 12, rect: METAL, twist: Math.PI });
  body.skin.loft(SKIN, [{ p: [0, neck[1], 0], r: 0.07, s: 'neck' }, { p: [0, head[1] + 0.08, 0.01], r: 0.065, s: ['neck', 'head', 0.7] }], { sides: 8 });
  // Chains wound crosswise, as a jailer wears his charges' irons.
  for (const s of [-1, 1]) {
    links(body.skin, IRON, [s * 0.24, neck[1] - 0.02, 0.12], [s * 0.02, chest[1] + 0.06, 0.215], 4, 0.03, 'chest');
    links(body.skin, IRON, [s * 0.02, chest[1] + 0.06, 0.215], [-s * 0.16, spine[1] + 0.04, 0.16], 4, 0.03, 'chest');
  }
  body.skin.ball(GOLD, [0, chest[1] + 0.06, 0.215], [0.06, 0.07, 0.035], 'chest');
  // Belt, and strips of the kilt under it.
  body.skin.loft(GOLD, [{ p: [0, hips[1] - 0.02, 0], r: [0.205, 0.16], s: 'hips' }, { p: [0, hips[1] + 0.08, 0], r: [0.175, 0.14], s: 'hips' }], { sides: 12, open: true, rect: KEY, twist: Math.PI });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), low = i % 2 ? 0.34 : 0.42;
    tongue(body.skin, NAVY, [[x * 0.19, hips[1], z * 0.14], [x * 0.235, hips[1] - low * 0.6, z * 0.185], [x * 0.25, hips[1] - low, z * 0.2]],
      [[0.07, 0.022], [0.068, 0.018], 0.004], 'hips', { colors: [NAVY, NAVY, i % 2 ? TEAL : GOLD] });
  }
  // A drowned man's cloak, torn to weed.
  const cape = body.chain('cape', 'chest', [[0, neck[1] - 0.04, -0.17], [0, chest[1] - 0.22, -0.3], [0, 0.42, -0.34]], { stiff: 0.35, gravity: 3, maxZ: -0.05 });
  body.skin.sheet(SEA, [
    [[-0.27, neck[1] - 0.02, -0.11], [-0.14, neck[1] - 0.02, -0.18], [0, neck[1] - 0.02, -0.2], [0.14, neck[1] - 0.02, -0.18], [0.27, neck[1] - 0.02, -0.11]],
    [[-0.31, chest[1] - 0.22, -0.24], [-0.16, chest[1] - 0.2, -0.3], [0, chest[1] - 0.22, -0.28], [0.16, chest[1] - 0.2, -0.3], [0.31, chest[1] - 0.22, -0.24]],
    [[-0.36, 0.3, -0.3], [-0.18, 0.66, -0.36], [-0.03, 0.22, -0.34], [0.15, 0.6, -0.37], [0.32, 0.36, -0.3]],
  ], (r) => cape[Math.min(r, cape.length - 1)]!, CLOTH);
  // Bright weed down its edges, so his back still reads in the dark halls.
  for (const s of [-1, 1]) tongue(body.skin, TEAL, [[s * 0.27, neck[1] - 0.02, -0.115], [s * 0.315, chest[1] - 0.22, -0.245], [s * 0.34, 0.36, -0.3]], [0.022, 0.026, 0.004], cape[1]!);

  // ---- the closed helm
  const hy = head[1] + 0.12;
  const helm: Ring[] = [
    { p: [0, hy - 0.13, 0.015], r: [0.105, 0.115], s: 'head' }, { p: [0, hy - 0.06, 0.012], r: [0.112, 0.13], s: 'head' }, { p: [0, hy + 0.04, 0], r: [0.135, 0.15], s: 'head' },
    { p: [0, hy + 0.11, -0.005], r: [0.11, 0.125], s: 'head' }, { p: [0, hy + 0.155, -0.01], r: [0.03, 0.04], s: 'head' },
  ];
  body.skin.loft(BRONZE, helm, { sides: 12, rect: METAL, twist: Math.PI });
  // A T of darkness where a face should be, two cold lamps deep in it.
  const plate = (color: string, pts: readonly V3[]): void => { body.skin.tri(color, pts[0]!, pts[1]!, pts[2]!, 'head'); body.skin.tri(color, pts[0]!, pts[2]!, pts[3]!, 'head'); };
  for (const s of [-1, 1]) {
    plate(INK, [[0, hy + 0.035, 0.158], [s * 0.098, hy + 0.05, 0.118], [s * 0.092, hy - 0.005, 0.12], [0, hy - 0.008, 0.158]]);
    plate(INK, [[0, hy - 0.008, 0.158], [s * 0.032, hy - 0.01, 0.152], [s * 0.018, hy - 0.135, 0.132], [0, hy - 0.135, 0.134]]);
    body.glow.tri(EYE, [s * 0.03, hy + 0.012, 0.165], [s * 0.085, hy + 0.034, 0.138], [s * 0.07, hy + 0.004, 0.147], 'head');
    // Brow that sweeps back into a horn, and the cheek pieces drawn to points.
    tongue(body.skin, GOLD, [[0, hy + 0.05, 0.165], [s * 0.085, hy + 0.072, 0.13], [s * 0.145, hy + 0.065, 0.03], [s * 0.19, hy + 0.14, -0.08]], [0.014, 0.022, 0.018, 0.002], 'head', { along: HARD });
    tongue(body.skin, BRONZE, [[s * 0.1, hy - 0.02, 0.09], [s * 0.075, hy - 0.11, 0.135], [s * 0.028, hy - 0.19, 0.125]], [[0.026, 0.018], [0.024, 0.016], 0.002], 'head', { along: HARD });
  }
  tongue(body.skin, GOLD, [[0, hy + 0.11, 0.115], [0, hy + 0.05, 0.172], [0, hy - 0.04, 0.165]], [0.012, 0.017, 0.004], 'head', { along: HARD });
  // A crest of dark teal weed on a gold stem, high enough to clear the shield.
  tongue(body.skin, GOLD, [[0, hy + 0.14, 0.07], [0, hy + 0.21, 0.02], [0, hy + 0.19, -0.1]], [0.02, 0.025, 0.012], 'head', { along: HARD });
  tongue(body.skin, SEA, [[0, hy + 0.2, 0.12], [0, hy + 0.32, 0.03], [0, hy + 0.3, -0.13], [0, hy + 0.14, -0.24], [0, hy - 0.05, -0.27]],
    [[0.012, 0.03], [0.028, 0.085], [0.028, 0.08], [0.02, 0.045], 0.002], 'head', { sides: 6, colors: [TEAL, TEAL, SEA, SEA, NAVY] });

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), hd = body.at(`hand${side}`);
    // Scalloped pauldrons, three lames deep.
    body.skin.ball(BRONZE, [sh[0] + x * 0.04, sh[1] + 0.03, 0], [0.135, 0.11, 0.135], ['chest', `arm${side}`, 0.65], { sides: 10, rect: METAL });
    tongue(body.skin, GOLD, [[sh[0] + x * 0.02, sh[1] - 0.01, 0.135], [sh[0] + x * 0.16, sh[1] - 0.035, 0.07], [sh[0] + x * 0.18, sh[1] - 0.035, -0.06], [sh[0] + x * 0.05, sh[1] - 0.01, -0.135]], [0.012, 0.02, 0.02, 0.012], `arm${side}`, { along: HARD });
    tongue(body.skin, TEAL, [[sh[0] + x * 0.09, sh[1] + 0.1, -0.02], [sh[0] + x * 0.22, sh[1] + 0.17, -0.05], [sh[0] + x * 0.27, sh[1] + 0.27, -0.08]], [0.045, 0.022, 0.002], `arm${side}`, { colors: [BRONZE, TEAL, SHELL] });
    inkLimb(body, `arm${side}`, `fore${side}`, `hand${side}`, { color: SKIN, lower: SEA, r: [0.08, 0.08, 0.05, 0.068, 0.04], rect: HIDE });
    body.skin.loft(GOLD, [{ p: [el[0], hd[1] + 0.17, 0], r: 0.072, s: `fore${side}` }, { p: [el[0], hd[1] + 0.03, 0], r: 0.053, s: `fore${side}` }], { sides: 8, rect: KEY, twist: Math.PI });
    hand(body, side, SEA, 0.115);
    inkLimb(body, `leg${side}`, `shin${side}`, `foot${side}`, { color: SKIN, lower: SEA, r: [0.105, 0.1, 0.064, 0.078, 0.048], rect: HIDE });
    const kn = body.at(`shin${side}`), an = body.at(`foot${side}`);
    // Greaves with a winged knee.
    body.skin.loft(BRONZE, [
      { p: [kn[0], an[1] + 0.04, 0.005], r: 0.056, s: `shin${side}` }, { p: [kn[0], an[1] + 0.24, 0.012], r: 0.085, s: `shin${side}` },
      { p: [kn[0], kn[1] - 0.04, 0.02], r: 0.074, s: `shin${side}` }, { p: [kn[0], kn[1] + 0.05, 0.03], r: 0.05, s: `shin${side}` },
    ], { sides: 9, rect: METAL, twist: Math.PI });
    tongue(body.skin, GOLD, [[kn[0], kn[1] - 0.05, 0.1], [kn[0], kn[1] + 0.05, 0.115], [kn[0] + x * 0.03, kn[1] + 0.14, 0.09]], [0.032, 0.024, 0.002], `shin${side}`, { along: HARD });
    foot(body, side, NIGHT, 0.07, 0.19);
  }
  // Irons hanging from the belt.
  for (const [x, z, drop] of [[0.2, -0.06, 0.5], [-0.22, 0.02, 0.4]] as const) {
    const top: V3 = [x, hips[1], z], end: V3 = [x * 1.12, hips[1] - drop, z];
    const bone = body.chain(`iron${x > 0 ? 'L' : 'R'}`, 'hips', [top, end], { stiff: 0.15, gravity: 8, hang: 1 })[0]!;
    links(body.skin, IRON, top, end, 6, 0.028, bone);
    body.skin.ball(IRON, [end[0], end[1] - 0.05, end[2]], [0.05, 0.055, 0.05], bone, { sides: 6, rows: 4 });
  }

  // ---- the shield, built about its grip and placed each frame
  const hold = body.add('shield', 'root', [0, 0, 0]).name;
  const face = (u: number, v: number, lift = 0): V3 => [u * half(v), v * SH, 0.13 - u * u * 0.13 + lift];
  const sheet = (color: string, lift: number, rect?: Rect): void => {
    const grid: V3[][] = [];
    for (let r = 0; r <= 10; r++) {
      const v = 1 - r / 5;
      grid.push(Array.from({ length: 7 }, (_, col) => face(col / 3 - 1, v, lift)));
    }
    body.skin.sheet(color, grid, hold, rect);
  };
  sheet(BRONZE, 0, PLATE);
  sheet(NAVY, -0.045);
  const rim: V3[] = [];
  for (let r = 0; r <= 10; r++) rim.push(face(-1, -1 + r / 5));
  for (const u of [-0.55, 0, 0.55]) rim.push(face(u, 1.0));
  for (let r = 10; r >= 0; r--) rim.push(face(1, -1 + r / 5));
  for (const u of [0.5, 0, -0.5, -1]) rim.push(face(u, -1));
  tongue(body.skin, GOLD, rim, rim.map(() => 0.031), hold, { sides: 5 });
  // The barred window: a cell door's, with eyes of light behind it.
  const win = (u: number, v: number, lift: number): V3 => face(u, v, lift);
  const quad = (color: string, a: V3, b: V3, c: V3, d: V3): void => { body.skin.tri(color, a, b, c, hold); body.skin.tri(color, a, c, d, hold); };
  for (const [u0, u1] of [[-0.58, 0], [0, 0.58]] as const) {
    quad(INK, win(u0, 0.24, 0.012), win(u1, 0.24, 0.012), win(u1, 0.66, 0.012), win(u0, 0.66, 0.012));
    quad(INK, win(u0, 0.66, 0.012), win(u1, 0.66, 0.012), win(u1 * 0.6, 0.76, 0.012), win(u0 * 0.6, 0.76, 0.012));
  }
  for (const u of [-0.34, 0, 0.34]) tongue(body.skin, GOLD, [win(u, 0.2, 0.035), win(u, 0.5, 0.042), win(u, 0.8, 0.03)], [0.019, 0.019, 0.019], hold, { sides: 5 });
  for (const v of [0.22, 0.76]) tongue(body.skin, GOLD, [win(-0.62, v, 0.028), win(0, v, 0.04), win(0.62, v, 0.028)], [0.025, 0.025, 0.025], hold, { sides: 5 });
  // A verdigris boss with a spike, crusted round with barnacles.
  const by = -0.26 / SH;
  body.skin.loft(GOLD, [{ p: [0, by * SH, 0.11], r: 0.17, s: hold }, { p: [0, by * SH, 0.165], r: 0.155, s: hold }], { sides: 12, along: HARD });
  body.skin.ball(TEAL, [0, by * SH, 0.165], [0.115, 0.115, 0.07], hold, { sides: 12, rows: 6 });
  tongue(body.skin, SHELL, [[0, by * SH, 0.21], [0, by * SH, 0.34]], [0.038, 0.002], hold, { sides: 6 });
  for (const [u, v, r] of [[-0.66, -0.7, 0.05], [-0.42, -0.8, 0.033], [-0.74, -0.52, 0.028], [0.7, 0.04, 0.04], [0.76, -0.12, 0.026], [0.55, -0.82, 0.03], [-0.6, 0.85, 0.03]] as const) {
    const p = face(u, v);
    body.skin.loft(TEAL, [{ p: [p[0], p[1], p[2] - 0.01], r, s: hold }, { p: [p[0], p[1], p[2] + r * 0.9], r: r * 0.55, s: hold, c: SHELL }, { p: [p[0], p[1], p[2] + r * 0.6], r: r * 0.25, s: hold, c: INK }], { sides: 6, open: true, along: FACET });
  }
  for (const s of [-1, 1]) body.glow.tri(EYE, face(s * 0.09, 0.53, 0.02), face(s * 0.27, 0.57, 0.02), face(s * 0.22, 0.49, 0.02), hold);
  // A length of chain swinging from its lower corner.
  const tail = body.chain('shieldChain', hold, [face(0.8, -0.86), [face(0.8, -0.86)[0], -SH - 0.22, 0.1]], { stiff: 0.1, gravity: 8, hang: 1 })[0]!;
  links(body.skin, IRON, face(0.8, -0.86), [face(0.8, -0.86)[0], -SH - 0.22, 0.1], 4, 0.028, tail);

  // ---- a short spear
  const w = body.weapon;
  w.loft('#6a2c4a', [{ p: [0, 0, -0.45], r: 0.023, s: 'root' }, { p: [0, 0, 0.66], r: 0.023, s: 'root' }], { sides: 6, along: HARD });
  for (const z of [-0.42, -0.08, 0.14, 0.62]) w.loft(GOLD, [{ p: [0, 0, z - 0.035], r: 0.03, s: 'root' }, { p: [0, 0, z], r: 0.04, s: 'root' }, { p: [0, 0, z + 0.035], r: 0.03, s: 'root' }], { sides: 8, along: HARD });
  tongue(w, BRONZE, [[0, 0, -0.45], [0, 0, -0.62]], [0.035, 0.002], 'root', { along: HARD });
  w.loft(BRONZE, [
    { p: [0, 0, 0.66], r: [0.02, 0.025], s: 'root' }, { p: [0, 0, 0.76], r: [0.024, 0.105], s: 'root' }, { p: [0, 0, 0.9], r: [0.018, 0.062], s: 'root' }, { p: [0, 0, 1.08], r: [0.002, 0.003], s: 'root' },
  ], { sides: 4, along: HARD });
  // Barbs like a fish hook's, turned back.
  for (const s of [-1, 1]) tongue(w, GOLD, [[0, s * 0.03, 0.72], [0, s * 0.13, 0.69], [0, s * 0.16, 0.56]], [[0.012, 0.028], [0.01, 0.02], 0.002], 'root', { along: HARD });
  tongue(body.weaponGlow, '#8dffd0', [[0.026, 0, 0.7], [0.022, 0, 0.88], [0.004, 0, 1.06]], [0.006, 0.012, 0.001], 'root');
  tongue(body.weaponGlow, '#8dffd0', [[-0.026, 0, 0.7], [-0.022, 0, 0.88], [-0.004, 0, 1.06]], [0.006, 0.012, 0.001], 'root');
  body.base.position.set(0, 0, 0.4);
  body.tip.position.set(0, 0, 1.06);
  band(body, GOLD, [0, neck[1] - 0.005, 0], 0.12, 0.105, 0.05, 'chest', 12);

  const shield = body.bone(hold);
  const { armL, foreL, handL } = body.rig.joints;
  const q = new Quaternion(), qf = new Quaternion(), at = new Vector3(), held = new Vector3(), scale = new Vector3(), m = new Matrix4(), inv = new Matrix4(), e = new Euler();
  /** How far up the shield is, 0 hanging at his side to 1 in front. */
  let up = 1;
  const place = (): void => {
    // The arm that carries it: elbow in, forearm across behind the middle of the door.
    armL.quaternion.slerp(q.setFromEuler(e.set(-0.55, 0.25, 0.3, 'YXZ')), up);
    foreL.quaternion.slerp(q.setFromEuler(e.set(-1.35, 0, -0.35, 'YXZ')), up);
    body.group.updateWorldMatrix(true, true);
    inv.copy(body.group.matrixWorld).invert();
    // Where it hangs when let go: along the forearm, face turned outward.
    m.multiplyMatrices(inv, handL.matrixWorld).decompose(at, qf, scale);
    qf.multiply(q.setFromEuler(e.set(0.12, Math.PI / 2, 0, 'YXZ')));
    at.x += 0.09;
    at.y = MathUtils.clamp(at.y + 0.1, SH - 0.06, SH + 0.2);
    held.set(0.16, body.rig.joints.hips.position.y + 0.1, 0.4);
    shield.position.copy(at).lerp(held, up);
    shield.quaternion.copy(qf).slerp(q.setFromEuler(e.set(-0.04, 0.12, -0.02, 'YXZ')), up);
  };
  body.extra = ({ dt, state, stateTime }) => {
    if (state === 'held') return;
    const loose = state === 'dying' || state === 'toppled' || state === 'reeling';
    const want = body.shielded ?? (state === 'idle' || state === 'move' || state === 'notice' || state === 'strike');
    up += ((want && !loose ? 1 : 0) - up) * (1 - Math.exp(-dt * (loose ? 14 : 9)));
    place();
    // Dead, it goes flat on the floor beside him.
    if (state === 'dying') {
      const fall = MathUtils.clamp(stateTime * 2.2, 0, 1);
      shield.position.lerp(at.set(0.62, 0.14, 0.1), fall * fall);
      shield.quaternion.slerp(q.setFromEuler(e.set(-Math.PI / 2, 0.3, 0, 'YXZ')), fall * fall);
    }
  };
  body.finish(map);
  body.group.updateWorldMatrix(true, true);
  place();
  return body;
}
