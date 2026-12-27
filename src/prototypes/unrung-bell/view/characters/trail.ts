/**
 * A comic slash behind a swung weapon: a crisp crescent, hot along its edge and coloured inside, thinning to a
 * point at the tail and gone in a sixth of a second.
 */
import * as THREE from 'three';

const LIFE = 0.14;
/** Bands across, each with its own two edges so the steps between them stay hard: deep, colour, hot, rim. */
const BANDS = 4;
/** Where each band starts and ends, as a share of the crescent's width in from the weapon's tip (negative is past it). */
const EDGES: [number, number][] = [[1, 0.56], [0.56, 0.16], [0.16, -0.01], [-0.01, -0.07]];
/** Metres the inner edge hangs below the blade's path: a flat sweep seen from behind would otherwise be a hair. */
const DROP = 0.14;
/** A weapon as the view showed it on one frame. */
class Sample {
  readonly base = new THREE.Vector3();
  readonly dir = new THREE.Vector3();
  length = 0;
  age = 0;
  /** The oldest sample of its swing: nothing joins it to what came before. */
  first = false;

  set(base: THREE.Vector3, tip: THREE.Vector3, age: number, first: boolean): void {
    this.base.copy(base);
    this.dir.subVectors(tip, base);
    this.length = this.dir.length();
    this.dir.divideScalar(this.length || 1);
    this.age = age;
    this.first = first;
  }
}

/**
 * The crescent is rebuilt each frame as one smooth curve through the few poses that were actually seen, and its
 * width is laid across the curve rather than along the weapon, so it can't pinch to nothing (and read as loose
 * scraps) where the weapon points the way it is moving.
 */
export class Trail {
  readonly mesh: THREE.Mesh;
  private readonly count: number;
  private readonly position: Float32Array;
  private readonly colour: Float32Array;
  /** Newest first. */
  private readonly samples: Sample[];
  private readonly tips: THREE.Vector3[];
  private readonly shafts: THREE.Vector3[];
  private readonly widths: Float32Array;
  private readonly ages: Float32Array;
  private readonly tint: THREE.Color;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  private live = 0;
  private wasActive = false;
  private readonly lastBase = new THREE.Vector3();
  private readonly lastTip = new THREE.Vector3();
  private seen = false;

  constructor(color: THREE.ColorRepresentation, segments = 48) {
    // Fewer rows than this and a long reach shows its corners, whatever the caller budgets.
    segments = Math.max(48, segments);
    this.count = segments;
    this.tint = new THREE.Color(color);
    this.position = new Float32Array(segments * BANDS * 6);
    this.colour = new Float32Array(segments * BANDS * 8);
    this.samples = Array.from({ length: 32 }, () => new Sample());
    this.tips = Array.from({ length: segments }, () => new THREE.Vector3());
    this.shafts = Array.from({ length: segments }, () => new THREE.Vector3());
    this.widths = new Float32Array(segments);
    this.ages = new Float32Array(segments);
    const index: number[] = [];
    const row = BANDS * 2;
    for (let i = 0; i < segments - 1; i++) for (let j = 0; j < BANDS; j++) {
      const a = i * row + j * 2, b = a + row;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colour, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  setColor(color: THREE.ColorRepresentation): void { this.tint.set(color); }

  /** `base` and `tip` are in the space the mesh sits in (usually the world). */
  update(base: THREE.Vector3, tip: THREE.Vector3, active: boolean, dt: number): void {
    for (let i = 0; i < this.live; i++) this.samples[i]!.age += dt;
    while (this.live && this.samples[this.live - 1]!.age >= LIFE) this.live--;
    if (active) {
      // The pose just before the swing was seen starts the stroke: on a slow frame it is half the arc.
      if (!this.wasActive) {
        const near = this.seen && this.lastTip.distanceToSquared(tip) < 36;
        this.push().set(near ? this.lastBase : base, near ? this.lastTip : tip, dt, true);
      }
      // A held frame (hit-stop) shows the same pose again: move the head, don't pile samples up.
      const head = this.samples[0]!;
      const held = this.live > 1 && !head.first && dt < 1e-4;
      (held ? head : this.push()).set(base, tip, 0, false);
    }
    this.wasActive = active;
    this.seen = true;
    this.lastBase.copy(base);
    this.lastTip.copy(tip);
    this.mesh.visible = this.live > 1;
    if (this.mesh.visible) this.write();
  }

  private push(): Sample {
    const s = this.samples.pop()!;
    this.samples.unshift(s);
    this.live = Math.min(this.samples.length, this.live + 1);
    return s;
  }

  /** One past the oldest sample of the swing that starts (newest) at `from`. */
  private stroke(from: number): number {
    let i = from;
    while (i < this.live - 1 && !this.samples[i]!.first) i++;
    return i + 1;
  }

  private span(a: number): number {
    const p = this.samples[a]!, q = this.samples[a + 1]!;
    _a.copy(p.base).addScaledVector(p.dir, p.length);
    return _a.distanceTo(_b.copy(q.base).addScaledVector(q.dir, q.length));
  }

  private write(): void {
    let total = 0;
    for (let from = 0; from < this.live;) {
      const to = this.stroke(from);
      for (let i = from; i < to - 1; i++) total += this.span(i);
      from = to;
    }
    let row = 0;
    for (let from = 0; from < this.live && total > 0.01;) {
      const to = this.stroke(from);
      let length = 0;
      for (let i = from; i < to - 1; i++) length += this.span(i);
      const rows = Math.min(this.count - row, Math.max(6, Math.floor((this.count * length) / total)));
      if (to - from > 1 && length > 0.01 && rows >= 3) {
        this.curve(from, to, length, row, rows);
        this.ribbon(row, rows);
        row += rows;
      }
      from = to;
    }
    // Only the rows filled this frame.
    this.geometry.setDrawRange(0, Math.max(0, row - 1) * BANDS * 6);
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.color!.needsUpdate = true;
  }

  /** Rows evenly spaced along the path of the tip, newest first. */
  private curve(from: number, to: number, length: number, row: number, rows: number): void {
    let at = from, done = 0, span = this.span(from);
    for (let r = 0; r < rows; r++) {
      const s = (length * r) / (rows - 1);
      while (at < to - 2 && s > done + span) { done += span; span = this.span(++at); }
      const t = Math.min(1, Math.max(0, (s - done) / (span || 1)));
      const p0 = this.samples[Math.max(from, at - 1)]!, p1 = this.samples[at]!, p2 = this.samples[at + 1]!, p3 = this.samples[Math.min(to - 1, at + 2)]!;
      // Direction and hand are curved apart, so the tip keeps to an arc instead of cutting the chord.
      const shaft = spline(this.shafts[row + r]!, p0.dir, p1.dir, p2.dir, p3.dir, t).normalize();
      const long = p1.length + (p2.length - p1.length) * t;
      spline(this.tips[row + r]!, p0.base, p1.base, p2.base, p3.base, t).addScaledVector(shaft, long);
      this.ages[row + r] = p1.age + (p2.age - p1.age) * t;
      // As wide as the weapon when it's short; a long chain cuts a band, not a fan.
      this.widths[row + r] = Math.min(long, 0.5 + long * 0.09);
    }
  }

  private ribbon(row: number, rows: number): void {
    const { r, g, b } = this.tint;
    _in.set(0, -1, 0);
    for (let k = 0; k < rows; k++) {
      const i = row + k, tip = this.tips[i]!;
      // Inward: back down the weapon, square to the way the tip is going.
      _a.subVectors(this.tips[row + Math.max(0, k - 1)]!, this.tips[row + Math.min(rows - 1, k + 1)]!).normalize();
      _b.copy(this.shafts[i]!).negate().addScaledVector(_a, this.shafts[i]!.dot(_a));
      const square = _b.length();
      // Where the weapon lies along its own path, carry the last good side over.
      if (square < 0.6) _b.addScaledVector(_in, 0.6 - square);
      _in.copy(_b.addScaledVector(_a, -_b.dot(_a)).normalize());
      const u = k / (rows - 1);
      const fade = Math.max(0, 1 - this.ages[i]! / LIFE);
      const end = k === 0 || k === rows - 1;
      // A point at both ends, fat just behind the blade.
      const thick = end ? 0 : this.widths[i]! * Math.sqrt(fade) * (1 - u ** 1.4) * Math.min(1, 0.45 + u * 7);
      const alpha = end ? 0 : Math.min(1, fade * 2.2);
      for (let band = 0; band < BANDS; band++) for (let e = 0; e < 2; e++) {
        const v = i * BANDS * 2 + band * 2 + e;
        const across = EDGES[band]![e]! * thick;
        this.position[v * 3] = tip.x + _in.x * across;
        this.position[v * 3 + 1] = tip.y + _in.y * across - DROP * (thick / (this.widths[i]! || 1)) * Math.max(0, EDGES[band]![e]!);
        this.position[v * 3 + 2] = tip.z + _in.z * across;
        // The hot band is brighter than white, for the bloom to catch.
        const hot = band === 2 ? 1 : 0, deep = band === 0 ? 0.5 : 1;
        this.colour[v * 4] = hot ? 1.5 + r * 0.6 : r * deep;
        this.colour[v * 4 + 1] = hot ? 1.45 + g * 0.6 : g * deep;
        this.colour[v * 4 + 2] = hot ? 1.3 + b * 0.6 : b * deep;
        this.colour[v * 4 + 3] = alpha * (band === 0 ? (e ? 0.6 : 0.15) : band === 1 ? 0.82 : 1);
      }
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _in = new THREE.Vector3();

/** Catmull-Rom between `b` and `c`. */
function spline(out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number): THREE.Vector3 {
  const t2 = t * t, t3 = t2 * t;
  const wa = -t3 + 2 * t2 - t, wb = 3 * t3 - 5 * t2 + 2, wc = -3 * t3 + 4 * t2 + t, wd = t3 - t2;
  return out.set(
    (a.x * wa + b.x * wb + c.x * wc + d.x * wd) / 2,
    (a.y * wa + b.y * wb + c.y * wc + d.y * wd) / 2,
    (a.z * wa + b.z * wb + c.z * wc + d.z * wd) / 2,
  );
}
