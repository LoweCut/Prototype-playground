/** Geometry for foes: lofted limbs and custom shapes, skinned onto the rig so joints never gap, merged to one draw. */
import * as THREE from 'three';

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
const tmpColor = new THREE.Color();

/** Deterministic jitter so painted surfaces aren't flat. */
function noise(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

export class Builder {
  private pos: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private bone: number[] = [];
  private weight: number[] = [];
  private index: number[] = [];
  /** Colour variation, 0 for glows. */
  grain = 0.1;
  private names: ReadonlyMap<string, number>;
  constructor(names: ReadonlyMap<string, number>) { this.names = names; }

  get empty(): boolean { return this.index.length === 0; }

  private vertex(p: THREE.Vector3, color: string, skin: Skin, u: number, v: number): number {
    const i = this.pos.length / 3;
    this.pos.push(p.x, p.y, p.z);
    tmpColor.set(color);
    const k = 1 + (noise(p.x, p.y, p.z) - 0.5) * 2 * this.grain;
    this.col.push(tmpColor.r * k, tmpColor.g * k, tmpColor.b * k);
    this.uv.push(u / ATLAS, 1 - v / ATLAS);
    const a = typeof skin === 'string' ? skin : skin[0];
    const b = typeof skin === 'string' ? skin : skin[1];
    const w = typeof skin === 'string' ? 0 : skin[2];
    const ia = this.names.get(a), ib = this.names.get(b);
    if (ia === undefined || ib === undefined) throw new Error(`no bone ${a} ${b}`);
    this.bone.push(ia, ib, 0, 0);
    this.weight.push(1 - w, w, 0, 0);
    return i;
  }

  /** Point every face of a closed part outwards, whatever order it was built in. */
  private orient(from: number): void {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3();
    const read = (v: THREE.Vector3, i: number): THREE.Vector3 => v.fromArray(this.pos, this.index[i]! * 3);
    for (let i = from; i < this.index.length; i++) mid.add(read(a, i));
    mid.divideScalar(Math.max(1, this.index.length - from));
    let volume = 0;
    for (let i = from; i < this.index.length; i += 3) {
      read(a, i).sub(mid); read(b, i + 1).sub(mid); read(c, i + 2).sub(mid);
      volume += a.dot(b.cross(c));
    }
    if (volume < 0) for (let i = from; i < this.index.length; i += 3) {
      const t = this.index[i + 1]!;
      this.index[i + 1] = this.index[i + 2]!;
      this.index[i + 2] = t;
    }
  }

  /** A tube through `rings`, closed at both ends unless told otherwise. */
  loft(color: string, rings: readonly Ring[], o: { sides?: number; open?: boolean; rect?: Rect; twist?: number } = {}): this {
    const sides = o.sides ?? 7;
    const start = this.index.length;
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
    for (let n = 0; n < rows.length - 1; n++) {
      const a = rows[n]!, b = rows[n + 1]!;
      for (let i = 0; i < sides; i++) {
        const j = rect ? i + 1 : (i + 1) % sides;
        this.index.push(a[i]!, b[i]!, b[j]!, a[i]!, b[j]!, a[j]!);
      }
    }
    if (!o.open) for (const end of [0, rings.length - 1]) {
      const ring = rings[end]!, row = rows[end]!;
      q.set(...ring.p);
      const centre = this.vertex(q, ring.c ?? color, ring.s, WHITE.x + 4, WHITE.y + 4);
      for (let i = 0; i < sides; i++) {
        const j = rect ? i + 1 : (i + 1) % sides;
        if (end === 0) this.index.push(centre, row[i]!, row[j]!);
        else this.index.push(centre, row[j]!, row[i]!);
      }
    }
    this.orient(start);
    return this;
  }

  /** A faceted ball or ellipsoid. */
  ball(color: string, p: V3, r: V3, skin: Skin, o: { sides?: number; rows?: number; rect?: Rect; f?: (angle: number) => number } = {}): this {
    const rows = o.rows ?? 5;
    const rings: Ring[] = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * Math.PI;
      const s = Math.max(0.04, Math.sin(a));
      rings.push({ p: [p[0], p[1] - Math.cos(a) * r[1], p[2]], r: [r[0] * s, r[2] * s], s: skin, f: o.f });
    }
    return this.loft(color, rings, { sides: o.sides ?? 8, rect: o.rect });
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
        this.index.push(a, b, d, a, d, e);
      }
    }
    return this;
  }

  /** A single flat facet. */
  tri(color: string, a: V3, b: V3, c: V3, skin: Skin | readonly [Skin, Skin, Skin], rect?: Rect): this {
    const three = Array.isArray(skin) && typeof skin[2] !== 'number';
    const s = (i: number): Skin => (three ? (skin as readonly Skin[])[i]! : skin as Skin);
    const p = new THREE.Vector3();
    const uv = (i: number): [number, number] => rect ? [rect.x + rect.w * [0, 1, 0.5][i]!, rect.y + rect.h * [1, 1, 0][i]!] : [WHITE.x + 4, WHITE.y + 4];
    for (const [i, v] of [a, b, c].entries()) this.index.push(this.vertex(p.set(...v), color, s(i), ...uv(i)));
    return this;
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bone, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weight, 4));
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
}
