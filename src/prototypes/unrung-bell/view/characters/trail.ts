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
/** The widest the crescent gets, as a share of the weapon from hand to tip. */
const WIDE = 0.95;
/** Metres the inner edge hangs below the blade's path: a flat sweep seen from behind would otherwise be a hair. */
const DROP = 0.2;

export class Trail {
  readonly mesh: THREE.Mesh;
  private readonly count: number;
  private readonly position: Float32Array;
  private readonly colour: Float32Array;
  private readonly bases: THREE.Vector3[];
  private readonly tips: THREE.Vector3[];
  private readonly age: Float32Array;
  private readonly tint: THREE.Color;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  private live = 0;
  private wasActive = false;
  private readonly lastBase = new THREE.Vector3();
  private readonly lastTip = new THREE.Vector3();

  constructor(color: THREE.ColorRepresentation, segments = 24) {
    this.count = segments;
    this.tint = new THREE.Color(color);
    this.position = new Float32Array(segments * BANDS * 6);
    this.colour = new Float32Array(segments * BANDS * 8);
    this.age = new Float32Array(segments).fill(LIFE);
    this.bases = Array.from({ length: segments }, () => new THREE.Vector3());
    this.tips = Array.from({ length: segments }, () => new THREE.Vector3());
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
    for (let i = 0; i < this.live; i++) this.age[i]! += dt;
    while (this.live && this.age[this.live - 1]! >= LIFE) this.live--;
    if (active) {
      // A fast swing covers a lot in one frame: fill in along the arc so it curves.
      // Long trails can spend more rows on each frame, and curve better for it.
      const from = this.wasActive ? (this.count >= 40 ? 6 : 3) : 1;
      for (let s = 1; s <= from; s++) {
        const t = s / from;
        this.shift();
        const b = this.bases[0]!, e = this.tips[0]!;
        if (this.wasActive) {
          b.lerpVectors(this.lastBase, base, t);
          e.lerpVectors(this.lastTip, tip, t);
          // Push the in-between points back out to the weapon's length.
          const length = this.lastTip.distanceTo(this.lastBase) * (1 - t) + tip.distanceTo(base) * t;
          e.sub(b).setLength(length).add(b);
        } else { b.copy(base); e.copy(tip); }
        this.age[0] = dt * (1 - t);
      }
    }
    this.wasActive = active;
    this.lastBase.copy(base);
    this.lastTip.copy(tip);
    this.mesh.visible = this.live > 1;
    if (this.mesh.visible) this.write();
  }

  private shift(): void {
    const b = this.bases.pop()!, t = this.tips.pop()!;
    this.bases.unshift(b); this.tips.unshift(t);
    this.age.copyWithin(1, 0);
    this.live = Math.min(this.count, this.live + 1);
  }

  private write(): void {
    const { r, g, b } = this.tint;
    for (let i = 0; i < this.count; i++) {
      // Unused rows collapse onto the last live one.
      const k = Math.min(i, this.live - 1);
      const from = this.bases[k]!, to = this.tips[k]!;
      const fade = i >= this.live - 1 ? 0 : Math.max(0, 1 - this.age[k]! / LIFE);
      // Thins by age and by place, so the tail ends in a point however fast the swing was.
      const thick = WIDE * Math.pow(fade, 0.75) * Math.min(1, 0.4 + i * 0.3);
      const alpha = Math.min(1, fade * 2.2);
      for (let band = 0; band < BANDS; band++) for (let e = 0; e < 2; e++) {
        const v = i * BANDS * 2 + band * 2 + e;
        const along = 1 - EDGES[band]![e]! * thick;
        this.position[v * 3] = from.x + (to.x - from.x) * along;
        this.position[v * 3 + 1] = from.y + (to.y - from.y) * along - DROP * thick * Math.max(0, EDGES[band]![e]!);
        this.position[v * 3 + 2] = from.z + (to.z - from.z) * along;
        // The hot band is brighter than white, for the bloom to catch.
        const hot = band === 2 ? 1 : 0, deep = band === 0 ? 0.5 : 1;
        this.colour[v * 4] = hot ? 1.5 + r * 0.6 : r * deep;
        this.colour[v * 4 + 1] = hot ? 1.45 + g * 0.6 : g * deep;
        this.colour[v * 4 + 2] = hot ? 1.3 + b * 0.6 : b * deep;
        this.colour[v * 4 + 3] = alpha * (band === 0 ? (e ? 0.6 : 0.15) : band === 1 ? 0.82 : 1);
      }
    }
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.color!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
