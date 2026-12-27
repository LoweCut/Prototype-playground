/** Shared anatomy: limbs that blend at the joint, hands, feet, face plates, tubes and cloth. */
import type { Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { SMOOTH } from '../shade';

export type Side = 'L' | 'R';
export const sign = (s: Side): number => (s === 'L' ? 1 : -1);
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const off = (p: V3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

export interface Limb {
  color: string;
  /** Radii: root, upper swell, joint, lower swell, end. */
  r: readonly [number, number, number, number, number];
  sides?: number;
  /** Forward offset of the middle joint ring and lower swell: hocks and hunched elbows. */
  bend?: readonly [number, number, number];
  lower?: string;
}
function limb(body: Body, from: string, mid: string, end: string, o: Limb): void {
  const a = body.at(from), b = body.at(mid), c = body.at(end);
  const [z1, z2, z3] = o.bend ?? [0, 0, 0];
  const low = o.lower ?? o.color;
  body.skin.loft(o.color, [
    { p: off(a, 0, o.r[0] * 0.5, 0), r: o.r[0] * 0.75, s: from },
    { p: off(lerp3(a, b, 0.35), 0, 0, z1), r: o.r[1], s: from },
    { p: off(lerp3(a, b, 0.85), 0, 0, z2), r: o.r[2] * 1.04, s: [from, mid, 0.15] },
    { p: off(b, 0, 0, z2), r: o.r[2], s: [from, mid, 0.5] },
    { p: off(lerp3(b, c, 0.15), 0, 0, z2), r: o.r[2] * 1.02, s: [from, mid, 0.85], c: low },
    { p: off(lerp3(b, c, 0.5), 0, 0, z3), r: o.r[3], s: mid, c: low },
    { p: c, r: o.r[4], s: [mid, end, 0.5], c: low },
  ], { sides: o.sides ?? 7 });
}
export const arm = (body: Body, side: Side, o: Limb): void => limb(body, `arm${side}`, `fore${side}`, `hand${side}`, o);
export const leg = (body: Body, side: Side, o: Limb): void => limb(body, `leg${side}`, `shin${side}`, `foot${side}`, o);

/** A mitten of a hand with a thumb and, if asked, claws. `s` is its size. */
export function hand(body: Body, side: Side, color: string, s: number, claw?: string): void {
  const bone = `hand${side}`, p = body.at(bone), x = sign(side);
  body.skin.loft(color, [
    { p: off(p, 0, s * 0.3, 0), r: s * 0.42, s: bone },
    { p: off(p, 0, -s * 0.35, s * 0.05), r: [s * 0.45, s * 0.62], s: bone },
    { p: off(p, 0, -s * 0.95, s * 0.1), r: [s * 0.38, s * 0.55], s: bone },
    { p: off(p, -x * s * 0.15, -s * 1.2, s * 0.12), r: [s * 0.2, s * 0.35], s: bone },
  ], { sides: 6 });
  body.skin.spike(color, off(p, 0, -s * 0.3, s * 0.4), off(p, -x * s * 0.3, -s * 0.95, s * 0.75), s * 0.22, bone);
  if (claw) for (const z of [-0.35, 0, 0.35]) body.skin.spike(claw, off(p, -x * s * 0.1, -s, z * s), off(p, -x * s * 0.45, -s * 1.75, z * s * 1.3 + s * 0.3), s * 0.13, bone, 4);
}

/** A boot or sandal under the ankle. */
export function foot(body: Body, side: Side, color: string, w: number, length: number, claw?: string): void {
  const bone = `foot${side}`, p = body.at(bone);
  const ground = p[1];
  body.skin.loft(color, [
    { p: off(p, 0, ground * 0.4, -w * 0.3), r: w * 0.6, s: bone },
    { p: [p[0], ground * 0.6, p[2] + length * 0.3], r: [w, Math.max(0.04, ground * 0.65)], s: bone },
    { p: [p[0], ground * 0.45, p[2] + length * 0.75], r: [w * 1.05, ground * 0.45], s: bone },
    { p: [p[0], ground * 0.25, p[2] + length], r: [w * 0.55, ground * 0.25], s: bone },
  ], { sides: 6 });
  if (claw) for (const x of [-0.5, 0.05, 0.6]) body.skin.spike(claw, [p[0] + x * w, ground * 0.3, p[2] + length * 0.85], [p[0] + x * w * 1.25, 0.01, p[2] + length * 1.25], w * 0.2, bone, 3);
}

/** A bowed face plate, painted from `rect`. `half(v)` shapes the outline, v from 1 at the top to -1. */
export function mask(body: Body, centre: V3, width: number, height: number, depth: number, rect: Rect, skin: Skin,
  o: { color?: string; half?: (v: number) => number; from?: number; to?: number; edge?: (row: number) => number; cols?: number; rows?: number } = {}): void {
  const cols = o.cols ?? 6, rows = o.rows ?? 6;
  const from = o.from ?? 0, to = o.to ?? 1;
  const half = o.half ?? ((v: number) => Math.sqrt(Math.max(0.15, 1 - v * v * 0.8)));
  const grid: V3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const v = 1 - (r / rows) * 2;
    const line: V3[] = [];
    for (let c = 0; c <= cols; c++) {
      let t = from + (to - from) * (c / cols);
      // A torn edge zigzags where a half meets its other.
      if (o.edge && ((c === cols && to < 1) || (c === 0 && from > 0))) t += o.edge(r);
      const u = t * 2 - 1;
      line.push([
        centre[0] + (u * half(v) * width) / 2,
        centre[1] + (v * height) / 2,
        centre[2] + depth * (1 - u * u * 0.75 - v * v * 0.25),
      ]);
    }
    grid.push(line);
  }
  const part: Rect = { x: rect.x + rect.w * from, y: rect.y, w: rect.w * (to - from), h: rect.h };
  body.skin.sheet(o.color ?? '#ffffff', grid, skin, part);
}

/** A tube along sprung bones `names`, whose joints sit at `points`. */
export function tube(body: Body, color: string, points: readonly V3[], radii: readonly (number | readonly [number, number])[], names: readonly string[],
  o: { sides?: number; colors?: readonly string[]; f?: (a: number) => number } = {}): void {
  const rings: Ring[] = [];
  points.forEach((p, i) => {
    const skin: Skin = i === 0 ? names[0]! : i >= names.length ? names[names.length - 1]! : [names[i - 1]!, names[i]!, 0.5];
    rings.push({ p, r: radii[i]!, s: skin, c: o.colors?.[i], f: o.f });
    const next = points[i + 1];
    if (next) rings.push({ p: lerp3(p, next, 0.5), r: mixR(radii[i]!, radii[i + 1]!), s: names[i]!, c: o.colors?.[i], f: o.f });
  });
  // Trailing shapes are soft all over, whatever their profile; four sides or fewer is a claw.
  const sides = o.sides ?? 7;
  body.skin.loft(color, rings, sides < 5 ? { sides } : { sides, along: SMOOTH, round: SMOOTH });
}
function mixR(a: number | readonly [number, number], b: number | readonly [number, number]): readonly [number, number] {
  const [ax, az] = typeof a === 'number' ? [a, a] : a;
  const [bx, bz] = typeof b === 'number' ? [b, b] : b;
  return [(ax + bx) / 2, (az + bz) / 2];
}

/** A band of rope, sash or collar round a point. */
export function band(body: Body, color: string, p: V3, rx: number, rz: number, h: number, skin: Skin, sides = 9): void {
  body.skin.loft(color, [
    { p: off(p, 0, -h / 2, 0), r: [rx * 0.94, rz * 0.94], s: skin },
    { p, r: [rx * 1.04, rz * 1.04], s: skin },
    { p: off(p, 0, h / 2, 0), r: [rx * 0.94, rz * 0.94], s: skin },
  ], { sides });
}

/** A collar or short skirt of points. */
export function ruff(body: Body, color: string, p: V3, inner: number, outer: number, drop: number, skin: Skin, points = 9): void {
  body.skin.loft(color, [
    { p: off(p, 0, drop * 0.7, 0), r: inner * 0.7, s: skin },
    { p, r: inner, s: skin },
    { p: off(p, 0, -drop * 0.55, 0), r: outer, s: skin, f: (a) => (Math.round((a * points) / Math.PI) % 2 ? 0.72 : 1.12), dy: (_, i) => (i % 2 ? drop * 0.3 : -drop * 0.45) },
  ], { sides: points * 2, open: true });
}

/** A brush stroke on an atlas: a curve from a to b through `bend`, `w` wide at the start and gone to a point. */
export function stroke(c: CanvasRenderingContext2D, color: string, a: readonly [number, number], bend: readonly [number, number], b: readonly [number, number], w: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(a[0] + nx, a[1] + ny);
  c.quadraticCurveTo(bend[0] + nx * 0.8, bend[1] + ny * 0.8, b[0], b[1]);
  c.quadraticCurveTo(bend[0] - nx * 0.8, bend[1] - ny * 0.8, a[0] - nx, a[1] - ny);
  c.fill();
}

/** A run of Greek key, `n` turns of size `s`, its top left at x, y. */
export function meander(c: CanvasRenderingContext2D, color: string, x: number, y: number, s: number, n: number): void {
  c.strokeStyle = color;
  c.lineWidth = s * 0.17;
  c.lineJoin = 'miter';
  c.beginPath();
  c.moveTo(x, y + s);
  for (let i = 0; i < n; i++) {
    const o = x + i * s * 1.2;
    for (const [px, py] of [[0, 1], [0, 0], [1, 0], [1, 0.72], [0.36, 0.72], [0.36, 0.36], [0.68, 0.36]] as const) c.lineTo(o + px * s, y + py * s);
    c.moveTo(o, y + s);
    c.lineTo(o + s * 1.2, y + s);
  }
  c.stroke();
}

/** A tapering rod through `points`: horns, rims, filigree, cracks. All on one bone. */
export function rod(body: Body, color: string, points: readonly V3[], radii: readonly number[], skin: Skin,
  o: { sides?: number; weapon?: boolean; glow?: boolean; colors?: readonly string[] } = {}): void {
  const to = o.glow ? (o.weapon ? body.weaponGlow : body.glow) : o.weapon ? body.weapon : body.skin;
  to.loft(color, points.map((p, i) => ({ p, r: radii[Math.min(i, radii.length - 1)]!, s: skin, c: o.colors?.[i] })), { sides: o.sides ?? 5 });
}

/** A round ring in the plane facing `axis`. */
export function hoop(body: Body, color: string, at: V3, radius: number, thick: number, axis: 'x' | 'y' | 'z', skin: Skin,
  o: { segments?: number; weapon?: boolean; glow?: boolean } = {}): void {
  const n = o.segments ?? 14;
  const p = (i: number): V3 => {
    const a = (i / n) * Math.PI * 2, u = Math.cos(a) * radius, v = Math.sin(a) * radius;
    return axis === 'x' ? off(at, 0, v, u) : axis === 'y' ? off(at, u, 0, v) : off(at, u, v, 0);
  };
  // Short straight lengths, so the ring never twists on itself.
  for (let i = 0; i < n; i++) rod(body, color, [p(i), p(i + 1)], [thick], skin, { sides: 4, weapon: o.weapon, glow: o.glow });
}
