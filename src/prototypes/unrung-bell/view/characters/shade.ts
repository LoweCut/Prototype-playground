/**
 * Smooth curves and crisp corners without extra geometry: Blender's Mark Sharp, Smooth by Angle and Weighted
 * Normal, for shapes built in code. Every edge has a limit in degrees; faces meeting at more than that are
 * split there. Angle alone can't decide it: a six-sided limb turns 60° at each edge and still has to look round.
 */
import * as THREE from 'three';

/** Edges round a limb, however few its sides. Only a fold as tight as a blade's stays sharp. */
export const ROUND = 80;
/** Along a soft shape: shoulders and muzzles flow, hems and flat ends stay crisp. */
export const SOFT = 60;
/** Along metal, lacquer and wood: every step and chamfer reads. */
export const HARD = 30;
/** Between the flats of a blade, claw or fold of cloth. */
export const FACET = 40;
/** Never sharp. */
export const SMOOTH = 181;

interface Face { v: number[]; limit: number[]; normal: THREE.Vector3; area: number }
export interface Corner { v: number; group: number; normal: THREE.Vector3 }

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();

/** One connected part. Add points and faces, then `shade` it. */
export class Shell {
  readonly points: number[] = [];
  private faces: Face[] = [];

  point(p: THREE.Vector3Like): number {
    this.points.push(p.x, p.y, p.z);
    return this.points.length / 3 - 1;
  }
  private read(out: THREE.Vector3, i: number): THREE.Vector3 { return out.fromArray(this.points, i * 3); }

  /** A triangle or quad. `limit[k]` is for the edge from corner k to the next. */
  face(v: number[], limit: number[]): void { this.faces.push({ v, limit, normal: new THREE.Vector3(), area: 0 }); }

  /** Point every face of a closed part outwards, whatever order it was built in. */
  orient(): void {
    const mid = new THREE.Vector3();
    let count = 0, volume = 0;
    for (const f of this.faces) for (const i of f.v) { mid.add(this.read(a, i)); count++; }
    mid.divideScalar(Math.max(1, count));
    for (const f of this.faces) for (let k = 1; k < f.v.length - 1; k++) {
      this.read(a, f.v[0]!).sub(mid); this.read(b, f.v[k]!).sub(mid); this.read(c, f.v[k + 1]!).sub(mid);
      volume += a.dot(b.cross(c));
    }
    // Reversed from the first corner on, so quads keep the same diagonal.
    if (volume < 0) for (const f of this.faces) { f.v = [f.v[0]!, ...f.v.slice(1).reverse()]; f.limit.reverse(); }
  }

  /**
   * The corners of each face, in the order the faces were added. Corners with the same `v` and `group` can share
   * a vertex. `weighted` lets big faces win, so flats beside a chamfer stay flat; soft shapes go by angle alone.
   * `hull` is one normal per point with nothing split, for growing an outline that never tears open.
   */
  shade(weighted: boolean): { faces: Corner[][]; hull: THREE.Vector3[] } {
    // Points built twice (texture seams, poles) count as one.
    const seen = new Map<string, number>(), weld: number[] = [];
    for (let i = 0; i < this.points.length / 3; i++) {
      const key = [0, 1, 2].map((k) => Math.round(this.points[i * 3 + k]! * 1e5)).join();
      const first = seen.get(key) ?? i;
      seen.set(key, first);
      weld.push(first);
    }
    const start: number[] = [], up: number[] = [];
    const edges = new Map<string, { face: number; from: number; to: number; limit: number }[]>();
    this.faces.forEach((f, n) => {
      const count = f.v.length;
      this.read(a, f.v[0]!); this.read(b, f.v[1]!); this.read(c, f.v[2]!); this.read(d, f.v[count - 1]!);
      f.normal.subVectors(c, a).cross(count === 4 ? d.sub(b) : b.subVectors(b, a).negate());
      f.area = f.normal.length() / 2;
      f.normal.normalize();
      start.push(up.length);
      for (let k = 0; k < count; k++) {
        up.push(up.length);
        const p = weld[f.v[k]!]!, q = weld[f.v[(k + 1) % count]!]!;
        if (p === q) continue;
        const key = p < q ? `${p},${q}` : `${q},${p}`;
        const at = start[n]!, from = at + k, to = at + ((k + 1) % count);
        const list = edges.get(key) ?? [];
        list.push({ face: n, from: p < q ? from : to, to: p < q ? to : from, limit: f.limit[k]! });
        edges.set(key, list);
      }
    });
    // Join corners across every edge that isn't sharp.
    const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
    for (const pair of edges.values()) {
      if (pair.length !== 2) continue;
      const [x, y] = pair as [typeof pair[0], typeof pair[0]];
      const turn = THREE.MathUtils.radToDeg(this.faces[x.face]!.normal.angleTo(this.faces[y.face]!.normal));
      if (turn > Math.min(x.limit, y.limit)) continue;
      up[root(x.from)] = root(y.from);
      up[root(x.to)] = root(y.to);
    }
    const sum = up.map(() => new THREE.Vector3());
    const whole = new Map<number, THREE.Vector3>();
    this.faces.forEach((f, n) => f.v.forEach((v, k) => {
      const count = f.v.length;
      this.read(a, v);
      this.read(b, f.v[(k + 1) % count]!).sub(a);
      this.read(c, f.v[(k + count - 1) % count]!).sub(a);
      const angle = b.lengthSq() && c.lengthSq() ? b.angleTo(c) : 0;
      sum[root(start[n]! + k)]!.addScaledVector(f.normal, angle * (weighted ? f.area : 1));
      const all = whole.get(weld[v]!) ?? new THREE.Vector3();
      whole.set(weld[v]!, all.addScaledVector(f.normal, angle));
    }));
    for (const n of [...sum, ...whole.values()]) n.normalize();
    return {
      faces: this.faces.map((f, n) => f.v.map((v, k) => {
        const group = root(start[n]! + k), normal = sum[group]!;
        return { v, group, normal: normal.lengthSq() ? normal : f.normal };
      })),
      hull: weld.map((i) => whole.get(i) ?? new THREE.Vector3(0, 1, 0)),
    };
  }
}
