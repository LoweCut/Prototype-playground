/**
 * The Wretch: a starved violet shade behind a bronze tragedy mask. Silhouette: hunched, mask thrust forward,
 * a mane and back of spikes. Also home to the small drawing and modelling helpers the other lesser foes share.
 */
import { atlas, Body } from './body';
import type { Builder, Rect, Ring, Skin, V3 } from './build';
import { foot, hand, lerp3, mask, sign } from './parts';
import { HARD, SOFT } from '../shade';

type Ctx = CanvasRenderingContext2D;

/** A pen stroke: fat at the start, gone at the end. */
export function stroke(c: Ctx, x: number, y: number, dx: number, dy: number, w: number): void {
  const l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
  c.beginPath();
  c.moveTo(x + nx, y + ny);
  c.quadraticCurveTo(x + dx * 0.5 + nx * 0.8, y + dy * 0.5 + ny * 0.8, x + dx, y + dy);
  c.lineTo(x - nx, y - ny);
  c.fill();
}

/** Clusters of parallel tapering strokes over a rectangle, the same every time. */
export function hatch(c: Ctx, r: Rect, color: string, clusters: number, length: number, angle: number, seed = 1): void {
  c.save();
  c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
  c.fillStyle = color;
  let s = seed * 7919;
  const rnd = (): number => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < clusters; i++) {
    const x = r.x + rnd() * r.w, y = r.y + rnd() * r.h, a = angle + (rnd() - 0.5) * 0.4, n = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const L = length * (1 - k * 0.2);
      stroke(c, x + Math.sin(a) * k * 2, y - Math.cos(a) * k * 2, Math.cos(a) * L, Math.sin(a) * L, 1.5);
    }
  }
  c.restore();
}

/** A run of Greek key, `r.h` to a key, between two rules. */
export function meander(c: Ctx, r: Rect, ground: string, ink: string): void {
  c.fillStyle = ground; c.fillRect(r.x, r.y, r.w, r.h);
  c.strokeStyle = ink; c.lineWidth = r.h * 0.12;
  const u = r.h / 8;
  const key = [[0, 6.5], [7, 6.5], [7, 1.5], [1.5, 1.5], [1.5, 4.5], [4.5, 4.5], [4.5, 3]] as const;
  for (let x = r.x; x < r.x + r.w - 1; x += r.h) {
    c.beginPath();
    for (const [px, py] of key) c.lineTo(x + px * u, r.y + py * u);
    c.stroke();
  }
  c.fillStyle = ink;
  c.fillRect(r.x, r.y, r.w, u * 0.6); c.fillRect(r.x, r.y + r.h - u * 0.6, r.w, u * 0.6);
}

/** A curved tapering tube through points: locks of hair, flames, horns, bones. */
export function tongue(b: Builder, color: string, pts: readonly V3[], radii: readonly (number | readonly [number, number])[], skin: Skin, o: { sides?: number; colors?: readonly string[]; along?: number } = {}): void {
  b.loft(color, pts.map((p, i): Ring => ({ p, r: radii[i]!, s: skin, c: o.colors?.[i] })), { sides: o.sides ?? 4, along: o.along ?? SOFT });
}

export interface InkLimb {
  color: string; lower?: string;
  /** Radii: root, upper swell, joint, lower swell, end. */
  r: readonly [number, number, number, number, number];
  bend?: readonly [number, number, number];
  rect: Rect; sides?: number;
}
/** A limb like the shared one, but wearing a painted sheet. */
export function inkLimb(body: Body, from: string, mid: string, end: string, o: InkLimb): void {
  const a = body.at(from), b = body.at(mid), c = body.at(end);
  const [z1, z2, z3] = o.bend ?? [0, 0, 0];
  const low = o.lower ?? o.color;
  const z = (p: V3, k: number): V3 => [p[0], p[1], p[2] + k];
  body.skin.loft(o.color, [
    { p: [a[0], a[1] + o.r[0] * 0.5, a[2]], r: o.r[0] * 0.75, s: from },
    { p: z(lerp3(a, b, 0.35), z1), r: o.r[1], s: from },
    { p: z(lerp3(a, b, 0.85), z2), r: o.r[2] * 1.04, s: [from, mid, 0.15] },
    { p: z(b, z2), r: o.r[2], s: [from, mid, 0.5] },
    { p: z(lerp3(b, c, 0.15), z2), r: o.r[2] * 1.02, s: [from, mid, 0.85], c: low },
    { p: z(lerp3(b, c, 0.5), z3), r: o.r[3], s: mid, c: low },
    { p: c, r: o.r[4], s: [mid, end, 0.5], c: low },
  ], { sides: o.sides ?? 7, rect: o.rect, twist: Math.PI });
}

/** Iron links from `from` to `to`, each turned a quarter from the last. */
export function links(b: Builder, color: string, from: V3, to: V3, count: number, width: number, skin: Skin): void {
  const half = (Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / count) * 0.68;
  for (let i = 0; i < count; i++) {
    const p = lerp3(from, to, (i + 0.5) / count);
    const ring: Ring[] = [];
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI * 2, u = Math.sin(a) * width, v = Math.cos(a) * half;
      ring.push({ p: i % 2 ? [p[0], p[1] + v, p[2] + u] : [p[0] + u, p[1] + v, p[2]], r: width * 0.3, s: skin });
    }
    b.loft(color, ring, { sides: 3, open: true });
  }
}

const SKIN = '#9a5ce0', DEEP = '#6a38b0', RIB = '#c79af5', HAIR = '#33206e', HAIRTIP = '#b04ae0', CLOTH = '#402178', BRONZE = '#e0983a', GOLD = '#f2c25a', IRON = '#6c5e8c', EYE = '#d8ff4a', CLAW = '#e8b45a';
const INK = '#160a26';
const FACE: Rect = { x: 0, y: 0, w: 64, h: 64 }, HIDE: Rect = { x: 64, y: 0, w: 56, h: 64 }, RAG: Rect = { x: 0, y: 64, w: 64, h: 40 }, KEY: Rect = { x: 0, y: 108, w: 112, h: 10 };

export function howler(): Body {
  const body = new Body(1.8, { thigh: 0.46, shin: 0.44, ankle: 0.09, hipWidth: 0.22, hipsToSpine: 0.1, spineToChest: 0.18, chestToNeck: 0.23, neckToHead: 0.09, shoulderWidth: 0.38, shoulderUp: 0.15, upperArm: 0.32, foreArm: 0.31 },
    { hold: 'blade', weight: 0.35, hunch: 1, armSpread: 0.12 });
  body.shade = 0.45;
  body.inkWidth = 0.016;
  const map = atlas('howler', (c) => {
    // The mask: beaten bronze, brows drawn up in grief, mouth dragged down.
    hatch(c, { x: 0, y: 34, w: 20, h: 26 }, '#6a3818', 9, 10, 1.1, 3);
    hatch(c, { x: 44, y: 34, w: 20, h: 26 }, '#6a3818', 9, 10, 2.0, 4);
    c.fillStyle = INK;
    for (const s of [-1, 1]) {
      const X = (x: number): number => 32 + s * x;
      // Brow ridge, rising toward the middle.
      c.beginPath(); c.moveTo(X(2), 12); c.quadraticCurveTo(X(15), 13, X(30), 28); c.quadraticCurveTo(X(16), 20, X(3), 19); c.fill();
      // Eye socket.
      c.beginPath(); c.moveTo(X(4), 24); c.quadraticCurveTo(X(16), 18, X(25), 33); c.quadraticCurveTo(X(12), 36, X(4), 24); c.fill();
      stroke(c, X(7), 36, s * 3, 12, 2.6);
      stroke(c, X(13), 37, s * 5, 8, 2);
      stroke(c, X(2), 34, s * 4, 8, 3);
    }
    c.beginPath(); c.moveTo(14, 57); c.quadraticCurveTo(32, 32, 50, 57); c.quadraticCurveTo(40, 51, 32, 51); c.quadraticCurveTo(24, 51, 14, 57); c.fill();
    meander(c, { x: 8, y: 1, w: 48, h: 8 }, '#ffe2a8', '#4a2410');
    // Hide: long muscle strokes.
    hatch(c, HIDE, '#3a1466', 46, 11, 1.35, 7);
    hatch(c, HIDE, '#e6ccff', 14, 7, 1.35, 11);
    c.fillStyle = INK;
    for (let i = 0; i < 9; i++) stroke(c, 64 + i * 7, i % 2 ? 0 : 64, (i % 3) - 1, i % 2 ? 22 : -18, 2.4);
    // Rags: folds falling from the belt.
    c.fillStyle = INK;
    for (let i = 0; i < 12; i++) stroke(c, 2 + i * 5.6, 64, ((i * 7) % 5) - 2, 18 + ((i * 13) % 19), 3.2);
    hatch(c, { x: 0, y: 88, w: 64, h: 16 }, INK, 18, 9, 1.57, 9);
    meander(c, KEY, '#fff', '#3a1c08');
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  // Starved: a wrist-thin waist under a flaring cage of ribs.
  body.skin.loft(SKIN, [
    { p: [0, hips[1] - 0.09, -0.01], r: [0.085, 0.075], s: 'hips' },
    { p: [0, hips[1] + 0.02, 0], r: [0.125, 0.09], s: 'hips' },
    { p: [0, spine[1] + 0.05, -0.01], r: [0.058, 0.055], s: 'spine', c: DEEP },
    { p: [0, chest[1] - 0.01, 0.01], r: [0.15, 0.13], s: ['spine', 'chest', 0.8], c: DEEP },
    { p: [0, chest[1] + 0.12, -0.01], r: [0.225, 0.14], s: 'chest' },
    { p: [0, neck[1] - 0.02, -0.02], r: [0.15, 0.1], s: 'chest' },
    { p: [0, neck[1] + 0.05, 0.03], r: 0.052, s: 'neck' },
    { p: [0, head[1] + 0.05, 0.06], r: 0.055, s: ['neck', 'head', 0.7] },
  ], { sides: 10, rect: HIDE, twist: Math.PI });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = chest[1] - 0.005 + i * 0.047, rx = 0.168 + i * 0.026, rz = 0.138 + i * 0.002;
      const at = (a: number, drop: number): V3 => [s * Math.sin(a) * rx, y - drop, Math.cos(a) * rz + 0.008 - i * 0.008];
      tongue(body.skin, RIB, [at(0.14, 0.035), at(0.7, 0.005), at(1.3, -0.012), at(1.95, -0.02)], [0.006, 0.014, 0.012, 0.003], 'chest');
    }
    // Shoulder blades grown into hooks.
    tongue(body.skin, DEEP, [[s * 0.13, neck[1] - 0.07, -0.07], [s * 0.24, neck[1] + 0.07, -0.19], [s * 0.3, neck[1] + 0.27, -0.24]], [0.05, 0.026, 0.002], 'chest', { colors: [DEEP, RIB, RIB] });
    tongue(body.skin, DEEP, [[s * 0.17, neck[1] - 0.12, -0.05], [s * 0.33, neck[1] - 0.07, -0.17], [s * 0.44, neck[1] + 0.06, -0.22]], [0.035, 0.018, 0.002], 'chest', { colors: [DEEP, RIB, RIB] });
  }
  // The knuckled spine, longest where the hunch is highest.
  const knuckles: [number, number, number, string][] = [[spine[1] + 0.02, 0.07, 0.09, 'spine'], [chest[1] - 0.02, 0.12, 0.17, 'chest'], [chest[1] + 0.08, 0.13, 0.24, 'chest'], [neck[1] - 0.04, 0.11, 0.2, 'chest']];
  for (const [y, z, L, bone] of knuckles) tongue(body.skin, DEEP, [[0, y, -z + 0.03], [0, y + L * 0.35, -z - L * 0.5], [0, y + L * 0.9, -z - L * 0.75]], [[0.022, 0.04], [0.012, 0.022], 0.002], bone, { colors: [DEEP, SKIN, RIB] });
  // Skull and the mask held well out in front of it.
  const hy = head[1] + 0.11;
  body.skin.ball(HAIR, [0, hy + 0.01, 0.06], [0.11, 0.13, 0.11], 'head');
  const W = 0.27, H = 0.36, D = 0.07, MZ = 0.145;
  const half = (v: number): number => (v > 0.55 ? 1 - (v - 0.55) * 0.45 : v > -0.2 ? 1 : 1 - (-0.2 - v) * 0.85);
  mask(body, [0, hy, MZ], W, H, D, FACE, 'head', { color: BRONZE, half, cols: 8, rows: 8 });
  /** A point just proud of the mask, at mask coordinates -1 to 1. */
  const on = (u: number, v: number, lift = 0.012): V3 => [(u * half(v) * W) / 2, hy + (v * H) / 2, MZ + D * (1 - u * u * 0.75 - v * v * 0.25) + lift];
  for (const s of [-1, 1]) {
    body.glow.tri(EYE, on(s * 0.16, 0.2), on(s * 0.45, 0.3), on(s * 0.66, -0.01), 'head');
    body.glow.tri(EYE, on(s * 0.16, 0.2), on(s * 0.66, -0.01), on(s * 0.38, 0.03), 'head');
    // Horned ears of the mask and a gold rim down the jaw.
    tongue(body.skin, BRONZE, [on(s * 0.82, 0.6, 0), [s * 0.17, hy + 0.2, 0.15], [s * 0.19, hy + 0.33, 0.07]], [0.028, 0.017, 0.002], 'head', { colors: [BRONZE, GOLD, GOLD] });
    tongue(body.skin, GOLD, [on(s * 0.95, 0.55, 0), on(s, 0, 0), on(s * 0.95, -0.4, 0), on(0.05 * s, -1, 0)], [0.01, 0.013, 0.012, 0.006], 'head', { along: HARD });
  }
  body.glow.tri(EYE, on(-0.42, -0.72), on(-0.14, -0.42), on(0, -0.6), 'head');
  body.glow.tri(EYE, on(-0.14, -0.42), on(0.14, -0.42), on(0, -0.6), 'head');
  body.glow.tri(EYE, on(0.14, -0.42), on(0.42, -0.72), on(0, -0.6), 'head');
  tongue(body.skin, GOLD, [on(0, 0.28, 0), on(0, -0.18, 0.03), on(0, -0.25, 0)], [0.01, 0.02, 0.004], 'head');
  // A mane of ink, licking up and back like a black flame: root x, root y, tip x, tip y, tip z, width.
  const locks: [number, number, number, number, number, number][] = [
    [0, 0.12, 0.02, 0.5, -0.22, 0.07], [-0.07, 0.1, -0.21, 0.4, -0.16, 0.062], [0.07, 0.1, 0.2, 0.43, -0.2, 0.062],
    [-0.1, 0.04, -0.35, 0.22, -0.24, 0.058], [0.1, 0.04, 0.34, 0.19, -0.26, 0.058], [-0.04, 0.08, -0.09, 0.26, -0.48, 0.07],
    [0.05, 0.03, 0.11, 0.09, -0.5, 0.062], [-0.09, -0.04, -0.27, -0.05, -0.34, 0.05], [0.09, -0.04, 0.26, -0.09, -0.36, 0.05],
  ];
  locks.forEach(([x, y, tx, ty, tz, w], i) => {
    const root: V3 = [x, hy + y, 0.05], tip: V3 = [tx, hy + ty, tz];
    const mid: V3 = [x + (tx - x) * 0.4, hy + y + (ty - y) * 0.3 + 0.08, 0.05 + (tz - 0.05) * 0.45];
    const flick: V3 = [x + (tx - x) * 0.78, hy + y + (ty - y) * 0.66 + 0.04, 0.05 + (tz - 0.05) * 0.85];
    tongue(body.skin, HAIR, [root, mid, flick, tip], [[w, w * 0.6], [w * 0.8, w * 0.4], [w * 0.4, w * 0.2], 0.002], 'head', { colors: [HAIR, HAIR, i % 2 ? HAIR : '#5a2ea8', HAIRTIP] });
  });
  for (const side of ['L', 'R'] as const) {
    const x = sign(side);
    inkLimb(body, `arm${side}`, `fore${side}`, `hand${side}`, { color: SKIN, lower: DEEP, r: [0.06, 0.05, 0.028, 0.048, 0.027], rect: HIDE });
    hand(body, side, DEEP, 0.1, CLAW);
    const el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    tongue(body.skin, DEEP, [[el[0], el[1] + 0.03, -0.01], [el[0] + x * 0.03, el[1] + 0.05, -0.11], [el[0] + x * 0.05, el[1] + 0.14, -0.17]], [0.03, 0.016, 0.002], `fore${side}`, { colors: [DEEP, RIB, RIB] });
    // A shackle and what is left of its chain.
    body.skin.loft(IRON, [{ p: [wr[0], wr[1] + 0.1, 0], r: 0.05, s: `fore${side}` }, { p: [wr[0], wr[1] + 0.025, 0], r: 0.047, s: `fore${side}` }], { sides: 8, along: HARD });
    const top: V3 = [wr[0] + x * 0.055, wr[1] + 0.06, -0.01], end: V3 = [wr[0] + x * 0.07, wr[1] - 0.26, -0.02];
    const hang = body.chain(`chain${side}`, `fore${side}`, [top, end], { stiff: 0.12, gravity: 8, hang: 1 })[0]!;
    links(body.skin, IRON, top, end, 5, 0.022, hang);
    // Backward-bent legs: knee forward, hock high.
    inkLimb(body, `leg${side}`, `shin${side}`, `foot${side}`, { color: SKIN, lower: DEEP, r: [0.078, 0.065, 0.034, 0.048, 0.027], bend: [0.05, 0.095, -0.1], rect: HIDE });
    const knee = body.at(`shin${side}`)[1];
    tongue(body.skin, DEEP, [[x * 0.11, knee, 0.11], [x * 0.11, knee + 0.08, 0.19], [x * 0.11, knee + 0.17, 0.2]], [0.025, 0.014, 0.002], `shin${side}`);
    foot(body, side, DEEP, 0.05, 0.19, CLAW);
  }
  // Torn loincloth: a long tongue of rag before and behind.
  const top = hips[1] + 0.035;
  for (const z of [1, -1]) {
    const bone = body.chain(z > 0 ? 'clothF' : 'clothB', 'hips', [[0, hips[1] - 0.02, z * 0.11], [0, hips[1] - 0.45, z * 0.15]], { stiff: 0.5, gravity: 3, maxZ: z > 0 ? undefined : -0.05 })[0]!;
    body.skin.sheet(CLOTH, [
      [[-0.13, top, z * 0.085], [-0.07, top, z * 0.11], [0, top, z * 0.12], [0.07, top, z * 0.11], [0.13, top, z * 0.085]],
      [[-0.15, top - 0.22, z * 0.13], [-0.075, top - 0.26, z * 0.155], [0, top - 0.27, z * 0.15], [0.075, top - 0.24, z * 0.155], [0.15, top - 0.18, z * 0.13]],
      [[-0.18, top - 0.45, z * 0.15], [-0.07, top - 0.34, z * 0.17], [-0.01, top - 0.62, z * 0.17], [0.05, top - 0.36, z * 0.17], [0.14, top - 0.5, z * 0.15]],
    ], (r) => (r ? bone : 'hips'), RAG);
  }
  body.skin.loft(GOLD, [
    { p: [0, hips[1] - 0.005, 0], r: [0.137, 0.11], s: 'hips' }, { p: [0, hips[1] + 0.075, 0], r: [0.112, 0.092], s: 'spine' },
  ], { sides: 12, open: true, rect: KEY, twist: Math.PI });

  // A harpe: bronze crescent with a barb on its back.
  const w = body.weapon;
  w.loft('#5a2c5c', [{ p: [0, 0, -0.14], r: 0.026, s: 'root' }, { p: [0, 0, 0.2], r: 0.022, s: 'root' }], { sides: 6, along: HARD });
  for (const z of [-0.14, 0.17]) w.loft(GOLD, [{ p: [0, 0, z - 0.025], r: 0.022, s: 'root' }, { p: [0, 0, z], r: 0.045, s: 'root' }, { p: [0, 0, z + 0.025], r: 0.026, s: 'root' }], { sides: 8, along: HARD });
  w.loft(BRONZE, [
    { p: [0, 0.005, 0.18], r: [0.016, 0.028], s: 'root' }, { p: [0, -0.008, 0.4], r: [0.016, 0.045], s: 'root' }, { p: [0, 0.008, 0.59], r: [0.015, 0.06], s: 'root' },
    { p: [0, 0.095, 0.74], r: [0.014, 0.078], s: 'root' }, { p: [0, 0.23, 0.76], r: [0.01, 0.052], s: 'root' }, { p: [0, 0.34, 0.66], r: [0.002, 0.004], s: 'root' },
  ], { sides: 4, along: HARD });
  tongue(w, GOLD, [[0, 0.1, 0.72], [0, 0.11, 0.87], [0, 0.2, 0.93]], [[0.012, 0.04], [0.008, 0.02], 0.002], 'root', { along: HARD });
  // The honed edge catches its own light.
  tongue(body.weaponGlow, '#f4ffb0', [[0, -0.02, 0.2], [0, -0.055, 0.4], [0, -0.052, 0.6], [0, 0.04, 0.8], [0, 0.23, 0.815], [0, 0.34, 0.665]], [0.004, 0.01, 0.012, 0.012, 0.01, 0.002], 'root');
  body.base.position.set(0, 0, 0.22);
  body.tip.position.set(0, 0.1, 0.77);
  return body.finish(map);
}
