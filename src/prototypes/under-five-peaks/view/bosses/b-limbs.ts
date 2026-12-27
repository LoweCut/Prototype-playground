/** Bits the Magistrate and the Loom share: two-bone reaching (hands to a haft, feet to the floor), falling grit, and copies of a part. */
import * as THREE from 'three';
import { Build, type Atlas } from '../kit';

const DOWN = new THREE.Vector3(0, -1, 0), S = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Vector3(), L = new THREE.Vector3();
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();

/** Point a limb (both bones hang -Y from their joints) so its end reaches `target`, given in the upper joint's parent space. `pole`: which way the middle joint bends. */
export function reach(upper: THREE.Object3D, lower: THREE.Object3D, target: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, weight = 1): void {
  S.copy(upper.position); D.copy(target).sub(S);
  const len = Math.min(a + b - 0.002, Math.max(Math.abs(a - b) + 0.02, D.length())); D.normalize();
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  const cos = Math.min(1, Math.max(-1, (a * a + len * len - b * b) / (2 * a * len)));
  E.copy(S).addScaledVector(D, a * cos).addScaledVector(P, a * Math.sqrt(1 - cos * cos));
  Q.setFromUnitVectors(DOWN, L.copy(E).sub(S).normalize()); upper.quaternion.slerp(Q, weight);
  L.copy(S).addScaledVector(D, len).sub(E).normalize().applyQuaternion(Q2.copy(upper.quaternion).invert());
  Q.setFromUnitVectors(DOWN, L); lower.quaternion.slerp(Q, weight);
}

/** A copy of a built part for a second showing: shares geometry and atlas. */
export function copy(node: THREE.Object3D, into: THREE.Object3D): THREE.Object3D { const c = node.clone(true); c.visible = false; into.add(c); return c; }

/** Little cubes that drop and bounce flat: sand running out of him. Positions are in the space of `root`. */
export class Grains {
  private readonly nodes: THREE.Mesh[] = []; private readonly age: number[] = []; private readonly v: THREE.Vector3[] = []; private next = 0; private due = 0; private seed = 1;
  constructor(root: THREE.Object3D, atlas: Atlas, count: number, size: number, color: string) {
    const g = new Build().box({ size: [size, size, size], color }).geometry();
    for (let i = 0; i < count; i++) { const m = new THREE.Mesh(g, atlas.material); m.visible = false; root.add(m); this.nodes.push(m); this.age.push(9); this.v.push(new THREE.Vector3()); }
  }
  private rand(): number { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  clear(): void { this.age.fill(9); for (const n of this.nodes) n.visible = false; }
  /** `rate` grains a second from around (x, y, z), spread `w` across, thrown `push` sideways. */
  update(dt: number, rate: number, x: number, y: number, z: number, w: number, push = 1): void {
    this.due += dt * rate;
    while (this.due >= 1) {
      this.due--; const i = this.next++ % this.nodes.length; this.age[i] = 0;
      this.nodes[i]!.position.set(x + (this.rand() - 0.5) * w, y + (this.rand() - 0.5) * w * 0.5, z + (this.rand() - 0.5) * 0.4); this.v[i]!.set((this.rand() - 0.5) * 2 * push,
        this.rand() * push, 0);
    }
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]!, a = (this.age[i]! += dt); n.visible = a < 1.1; if (!n.visible) continue;
      const v = this.v[i]!; v.y -= 18 * dt; n.position.addScaledVector(v, dt); if (n.position.y < 0.08) { n.position.y = 0.08; v.set(0, 0, 0); }
      n.rotation.set(a * 4 + i, i, 0);
    }
  }
}
