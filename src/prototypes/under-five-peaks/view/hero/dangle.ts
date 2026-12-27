/**
 * Loose bits: tails, scarves, capes, tassels, plumes. Each node's far end is a sprung weight in world space, pulled
 * back to where the body says it should be and slowed by the air, so it trails, overshoots and settles by itself.
 *   const d = new Dangles(); d.add(model.dangles, model.group); ... pose, then d.update(dt, time, runSpeed01)
 */
import * as THREE from 'three';
import type { Dangle } from '../rig';

interface Loose {
  d: Dangle; seed: number;
  /** Towards the far end, in the node's own space, and how far. */ axis: THREE.Vector3; reach: number;
  /** The same way with every joint at rest, seen from the owner: where gravity would have it. */ hang: THREE.Vector3;
  tip: THREE.Vector3; vel: THREE.Vector3; fresh: boolean;
}
const box = new THREE.Box3(), part = new THREE.Box3(), m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), rest = new THREE.Quaternion(), e = new THREE.Euler();
const goal = new THREE.Vector3(), dir = new THREE.Vector3(), base = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();

export class Dangles {
  private readonly all: Loose[] = [];
  /** `still`: the model's root. Joints between it and the loose bits count as unturned, as built. */
  add(dangles: readonly Dangle[], still: THREE.Object3D): void {
    for (const d of dangles) {
      box.makeEmpty(); measure(d.node, m4.identity());
      const axis = new THREE.Vector3(); if (box.isEmpty()) axis.set(0, -0.3, 0); else box.getCenter(axis);
      if (axis.length() < 0.06) axis.set(0, -0.15, 0); const reach = Math.max(0.15, axis.length() * 1.6); axis.normalize();
      const hang = axis.clone(); hang.applyEuler(d.rest); for (let n = d.node.parent; n && n !== still; n = n.parent) { const up = dangles.find((o) => o.node === n); if (up) hang.applyEuler(up.rest); }
      this.all.push({ d, seed: this.all.length * 1.7, axis, reach, hang, tip: new THREE.Vector3(), vel: new THREE.Vector3(), fresh: true });
    }
  }
  remove(dangles: readonly Dangle[]): void { for (let i = this.all.length - 1; i >= 0; i--) if (dangles.includes(this.all[i]!.d)) this.all.splice(i, 1); }
  /** After a teleport: start from rest instead of whipping across the map. */
  reset(): void { for (const l of this.all) l.fresh = true; }
  /** Call with the skeleton posed and `matrixWorld` up to date. Order matters for chains: parents were added first. `upright` is the creature's root. */
  update(dt: number, time: number, speed: number, upright: THREE.Object3D): void {
    if (dt <= 0) return; const steps = dt > 0.02 ? 2 : 1, h = Math.min(dt, 0.05) / steps;
    for (const l of this.all) {
      const { node } = l.d, parent = node.parent; if (!parent) continue; const give = Math.min(1, Math.abs(l.d.loose)), w = parent.matrixWorld;
      e.copy(l.d.rest); if (l.d.lift) e.x += l.d.lift * speed; e.z += Math.sin(time * 1.7 + l.seed) * 0.05 * give; rest.setFromEuler(e);
      base.copy(node.position).applyMatrix4(w);
      dir.copy(l.axis).applyQuaternion(rest).transformDirection(w);
      a.copy(l.hang).transformDirection(upright.matrixWorld); dir.lerp(a, give * 0.55).normalize();   // loose cloth hangs from the world, not from the body
      goal.copy(base).addScaledVector(dir, l.reach);
      if (l.fresh || l.tip.distanceToSquared(base) > 16) { l.tip.copy(goal); l.vel.set(0, 0, 0); l.fresh = false; }
      const om = 4.2 / Math.max(0.08, l.d.settle), drag = 1.2 + give * 7;
      for (let i = 0; i < steps; i++) {
        l.vel.addScaledVector(a.copy(goal).sub(l.tip), om * om * h); l.vel.multiplyScalar(1 / (1 + (drag + om * 0.45) * h)); l.tip.addScaledVector(l.vel, h);
      }
      // the string has a length
      b.copy(l.tip).sub(base); const len = b.length(); if (len > l.reach * 1.6 || len < l.reach * 0.4) l.tip.copy(base).addScaledVector(b.normalize(), len > l.reach ? l.reach * 1.6 : l.reach * 0.4);
      inv.copy(w).invert(); a.copy(l.tip).applyMatrix4(inv).sub(node.position).normalize(); b.copy(dir).multiplyScalar(l.reach).add(base).applyMatrix4(inv).sub(node.position).normalize();
      if (!Number.isFinite(a.x)) { l.fresh = true; continue; }
      a.lerp(b, 1 - (0.35 + 0.65 * give)).normalize();
      b.copy(l.axis).applyQuaternion(rest); q.setFromUnitVectors(b, a); const most = 0.35 + give * 1.5, angle = 2 * Math.acos(Math.min(1, Math.abs(q.w))); if (angle > most) q.slerp(IDENTITY, 1 - most / angle);
      node.quaternion.copy(q).multiply(rest); node.updateMatrixWorld(true);
    }
  }
}
const IDENTITY = new THREE.Quaternion();
/** Bounds of the meshes under a node, in its own space. */
function measure(n: THREE.Object3D, at: THREE.Matrix4): void {
  if (n instanceof THREE.Mesh) { n.geometry.computeBoundingBox(); part.copy(n.geometry.boundingBox!).applyMatrix4(at); box.union(part); }
  for (const c of n.children) { c.updateMatrix(); measure(c, at.clone().multiply(c.matrix)); }
}
