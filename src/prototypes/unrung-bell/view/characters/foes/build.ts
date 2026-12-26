/** Geometry for foes: lofted limbs and custom shapes, skinned onto the rig so joints never gap, merged to one draw. */
import * as THREE from 'three';
import { FACET, ROUND, Shell, SMOOTH, SOFT } from '../shade';

export type V3 = readonly [number, number, number];
/** One bone, or a blend: [first, second, share of the second]. */
export type Skin = string | readonly [string, string, number];

export interface Ring {
  p: V3;
  /** Half width (x) and half depth (z). One number is a circle. */
  r: number | readonly [number, number];
  s: Skin;
  c?: string;
  /** Radius multiplier round the ring; angle 0 is the front. */
  f?: (angle: number) => number;
  /** Extra height per point round the ring, for ragged hems and ruffs. */
  dy?: (angle: number, i: number) => number;
}
export interface Rect { x: number; y: number; w: number; h: number }
export const ATLAS = 128;
/** A white corner of every atlas: parts that are only vertex colour sample it. */
export const WHITE: Rect = { x: 120, y: 120, w: 8, h: 8 };

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** Deterministic jitter so painted surfaces aren't flat. */
function noise(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

interface Vertex { color: THREE.Color; u: number; v: number; bones: [number, number]; share: number }

export class Builder {
  private pos: number[] = [];
  private normal: number[] = [];
  private hull: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private bone: number[] = [];
  private weight: number[] = [];
  private index: number[] = [];
  /** The part being built: its shape, and what else each of its points carries. */
  private shell = new Shell();
  private extra: Vertex[] = [];
  /** Colour variation, 0 for glows. */
  grain = 0.1;
  private names: ReadonlyMap<string, number>;
  constructor(names: ReadonlyMap<string, number>) { this.names = names; }

  get empty(): boolean { return this.index.length === 0; }

  private vertex(p: THREE.Vector3, color: string, skin: Skin, u: number, v: number): number {
    const k = 1 + (noise(p.x, p.y, p.z) - 0.5) * 2 * this.grain;
    const a = typeof skin === 'string' ? skin : skin[0];
    const b = typeof skin === 'string' ? skin : skin[1];
    const ia = this.names.get(a), ib = this.names.get(b);
    if (ia === undefined || ib === undefined) throw new Error(`no bone ${a} ${b}`);
    this.extra.push({ color: new THREE.Color(color).multiplyScalar(k), u: u / ATLAS, v: 1 - v / ATLAS, bones: [ia, ib], share: typeof skin === 'string' ? 0 : skin[2] });
    return this.shell.point(p);
  }

  /** Shade the part and add it to the mesh. A point is only split where a sharp edge runs through it. */
  private finish(weighted: boolean): this {
    const { faces, hull } = this.shell.shade(weighted);
    const made = new Map<string, number>();
    for (const face of faces) {
      const at = face.map(({ v, group, normal }) => {
        const key = `${v},${group}`;
        let i = made.get(key);
        if (i === undefined) {
          i = this.pos.length / 3;
          made.set(key, i);
          const e = this.extra[v]!, h = hull[v]!;
          this.pos.push(...this.shell.points.slice(v * 3, v * 3 + 3));
          this.normal.push(normal.x, normal.y, normal.z);
          this.hull.push(h.x, h.y, h.z);
          this.col.push(e.color.r, e.color.g, e.color.b);
          this.uv.push(e.u, e.v);
          this.bone.push(...e.bones, 0, 0);
          this.weight.push(1 - e.share, e.share, 0, 0);
        }
        return i;
      });
      for (let k = 1; k < at.length - 1; k++) this.index.push(at[0]!, at[k]!, at[k + 1]!);
    }
    this.shell = new Shell();
    this.extra = [];
    return this;
  }

  /**
   * `row` renumbered to start, and run, the way `before` does. A ring's own axes jump where a tube bends from
   * upright to level, and joining it as it stands would wring the tube like a cloth.
   */
  private untwist(before: readonly number[], row: readonly number[], from: V3, to: V3): number[] {
    const n = row.length, at = this.shell.points;
    let best = [...row], least = Infinity;
    for (const way of [1, -1]) for (let shift = 0; shift < n; shift++) {
      const tried = row.map((_, i) => row[(((shift + i * way) % n) + n) % n]!);
      let far = 0;
      tried.forEach((v, i) => { for (let k = 0; k < 3; k++) far += ((at[v * 3 + k]! - to[k]!) - (at[before[i]! * 3 + k]! - from[k]!)) ** 2; });
      if (far < least - 1e-7) { least = far; best = tried; }
    }
    return best;
  }

  /**
   * A tube through `rings`, closed at both ends unless told otherwise. `along` is the sharpest turn from ring to
   * ring that still shades smooth (HARD for metal, lacquer and wood); `round` is the same round the ring.
   */
  loft(color: string, rings: readonly Ring[], o: { sides?: number; open?: boolean; rect?: Rect; twist?: number; along?: number; round?: number } = {}): this {
    const sides = o.sides ?? 7;
    const along = o.along ?? SOFT;
    // Four sides or fewer is a blade or a claw, and a ring with a profile has folds of its own.
    const round = o.round ?? (sides < 5 || rings.some((r) => r.f) ? FACET : ROUND);
    const rect = o.rect;
    const rows: number[][] = [];
    const t = new THREE.Vector3(), side = new THREE.Vector3(), front = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
    rings.forEach((ring, n) => {
      const before = rings[Math.max(0, n - 1)]!.p, after = rings[Math.min(rings.length - 1, n + 1)]!.p;
      t.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
      if (Math.abs(t.z) < 0.85) front.copy(Z).addScaledVector(t, -t.z).normalize();
      else front.copy(Y).addScaledVector(t, -t.y).normalize();
      side.crossVectors(Y, front);
      if (Math.abs(t.z) >= 0.85 || side.lengthSq() < 0.1) side.copy(X).addScaledVector(t, -t.x);
      else side.crossVectors(t, front);
      side.normalize();
      if (side.x < 0) side.negate();
      const [rx, rz] = typeof ring.r === 'number' ? [ring.r, ring.r] : ring.r;
      const row: number[] = [];
      for (let i = 0; i <= (rect ? sides : sides - 1); i++) {
        const angle = (i / sides) * Math.PI * 2 + (o.twist ?? 0);
        const m = ring.f ? ring.f(angle) : 1;
        p.set(...ring.p).addScaledVector(side, Math.sin(angle) * rx * m).addScaledVector(front, Math.cos(angle) * rz * m);
        if (ring.dy) p.y += ring.dy(angle, i % sides);
        const u = rect ? rect.x + rect.w * (i / sides) : WHITE.x + 4;
        const v = rect ? rect.y + rect.h * (n / (rings.length - 1)) : WHITE.y + 4;
        row.push(this.vertex(p, ring.c ?? color, ring.s, u, v));
      }
      rows.push(row);
    });
    if (!rect) for (let n = 1; n < rows.length; n++) rows[n] = this.untwist(rows[n - 1]!, rows[n]!, rings[n - 1]!.p, rings[n]!.p);
    for (let n = 0; n < rows.length - 1; n++) {
      const a = rows[n]!, b = rows[n + 1]!;
      for (let i = 0; i < sides; i++) {
        const j = rect ? i + 1 : (i + 1) % sides;
        this.shell.face([a[i]!, b[i]!, b[j]!, a[j]!], [round, along, round, along]);
      }
    }
    if (!o.open) for (const end of [0, rings.length - 1]) {
      const ring = rings[end]!, row = rows[end]!;
      q.set(...ring.p);
      const centre = this.vertex(q, ring.c ?? color, ring.s, WHITE.x + 4, WHITE.y + 4);
      for (let i = 0; i < sides; i++) {
        const j = rect ? i + 1 : (i + 1) % sides;
        if (end === 0) this.shell.face([centre, row[i]!, row[j]!], [SMOOTH, along, SMOOTH]);
        else this.shell.face([centre, row[j]!, row[i]!], [SMOOTH, along, SMOOTH]);
      }
    }
    this.shell.orient();
    return this.finish(along < SOFT);
  }

  /** A ball or ellipsoid, smooth all over. */
  ball(color: string, p: V3, r: V3, skin: Skin, o: { sides?: number; rows?: number; rect?: Rect; f?: (angle: number) => number } = {}): this {
    const rows = o.rows ?? 5;
    const rings: Ring[] = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * Math.PI;
      const s = Math.max(0.04, Math.sin(a));
      rings.push({ p: [p[0], p[1] - Math.cos(a) * r[1], p[2]], r: [r[0] * s, r[2] * s], s: skin, f: o.f });
    }
    return this.loft(color, rings, { sides: o.sides ?? 8, rect: o.rect, along: SMOOTH, round: SMOOTH });
  }

  /** A tapered spike from base to tip: ears, claws, horns, tufts. */
  spike(color: string, base: V3, tip: V3, r: number | readonly [number, number], skin: Skin, sides = 4, tipColor?: string): this {
    const [rx, rz] = typeof r === 'number' ? [r, r] : r;
    const mid: V3 = [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2, (base[2] + tip[2]) / 2];
    return this.loft(color, [{ p: base, r: [rx, rz], s: skin }, { p: mid, r: [rx * 0.65, rz * 0.65], s: skin }, { p: tip, r: 0.004, s: skin, c: tipColor }], { sides });
  }

  /** A flat or bowed sheet from a grid of points (rows of equal length), seen from both sides. */
  sheet(color: string | ((row: number, col: number) => string), grid: readonly (readonly V3[])[], skin: Skin | ((row: number, col: number) => Skin), rect?: Rect): this {
    const rows: number[][] = [];
    const p = new THREE.Vector3();
    grid.forEach((line, r) => {
      rows.push(line.map((point, c) => {
        p.set(...point);
        const u = rect ? rect.x + rect.w * (c / (line.length - 1)) : WHITE.x + 4;
        const v = rect ? rect.y + rect.h * (r / (grid.length - 1)) : WHITE.y + 4;
        return this.vertex(p, typeof color === 'string' ? color : color(r, c), typeof skin === 'function' ? skin(r, c) : skin, u, v);
      }));
    });
    for (let r = 0; r < rows.length - 1; r++) {
      for (let c = 0; c < rows[r]!.length - 1; c++) {
        const a = rows[r]![c]!, b = rows[r + 1]![c]!, d = rows[r + 1]![c + 1]!, e = rows[r]![c + 1]!;
        this.shell.face([a, b, d, e], [FACET, FACET, FACET, FACET]);
      }
    }
    return this.finish(false);
  }

  /** A single flat facet. */
  tri(color: string, a: V3, b: V3, c: V3, skin: Skin | readonly [Skin, Skin, Skin], rect?: Rect): this {
    const three = Array.isArray(skin) && typeof skin[2] !== 'number';
    const s = (i: number): Skin => (three ? (skin as readonly Skin[])[i]! : skin as Skin);
    const p = new THREE.Vector3();
    const uv = (i: number): [number, number] => rect ? [rect.x + rect.w * [0, 1, 0.5][i]!, rect.y + rect.h * [1, 1, 0][i]!] : [WHITE.x + 4, WHITE.y + 4];
    this.shell.face([a, b, c].map((v, i) => this.vertex(p.set(...v), color, s(i), ...uv(i))), [0, 0, 0]);
    return this.finish(false);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('hull', new THREE.Float32BufferAttribute(this.hull, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bone, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weight, 4));
    g.setIndex(this.index);
    return g;
  }
}
