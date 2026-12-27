/** Extras for the three side-arena bosses: posing a limb after the animator, loose chain, broken shell. */
import * as THREE from 'three';
import type { Body, Pose } from './body';
import type { Builder, Skin, V3 } from './build';

const u = new THREE.Vector3(), pole = new THREE.Vector3(), elbow = new THREE.Vector3(), fore = new THREE.Vector3(), across = new THREE.Vector3(), inv = new THREE.Quaternion(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
const m = new THREE.Matrix4(), qu = new THREE.Quaternion(), ql = new THREE.Quaternion(), target = new THREE.Vector3();

function frame(side: THREE.Vector3, down: THREE.Vector3, out: THREE.Quaternion): void {
  y.copy(down).negate();
  z.crossVectors(side, y).normalize();
  x.crossVectors(y, z);
  out.setFromRotationMatrix(m.makeBasis(x, y, z));
}

/**
 * Re-aim an arm the animator has already placed, `weight` of the way, so its hand reaches `world` with the elbow
 * towards `towards` (a direction in the chest's space). World matrices must be current.
 */
export function reach(upper: THREE.Object3D, lower: THREE.Object3D, a: number, b: number, world: THREE.Vector3, towards: V3, weight: number): void {
  if (weight <= 0.001) return;
  target.copy(world);
  upper.parent!.worldToLocal(target).sub(upper.position);
  const d = THREE.MathUtils.clamp(target.length(), Math.abs(a - b) + 1e-4, (a + b) * 0.996);
  u.copy(target).normalize();
  pole.set(...towards).addScaledVector(u, -u.dot(pole));
  if (pole.lengthSq() < 1e-6) pole.set(0, 0, -1);
  pole.normalize();
  const cos = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  elbow.copy(u).multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos));
  fore.copy(u).multiplyScalar(d).addScaledVector(elbow, -a).normalize();
  across.crossVectors(u, pole).normalize();
  frame(across, elbow, qu);
  frame(across, fore, ql);
  lower.quaternion.slerp(ql.premultiply(inv.copy(qu).invert()), weight);
  upper.quaternion.slerp(qu, weight);
  upper.updateWorldMatrix(false, true);
}

/** The same turn seen in a mirror across the body's middle. */
export const mirror = (q: THREE.Quaternion, out: THREE.Quaternion): THREE.Quaternion => out.set(q.x, -q.y, -q.z, q.w);

/** One oval chain link lying along Z, flat in XZ or (turned) in YZ. */
export function link(b: Builder, color: string, at: V3, half: number, wide: number, thick: number, turned: boolean, skin: Skin): void {
  const n = 8, rings = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, w = Math.sin(a) * wide, l = Math.cos(a) * half;
    rings.push({ p: [at[0] + (turned ? 0 : w), at[1] + (turned ? w : 0), at[2] + l] as V3, r: thick, s: skin });
  }
  b.loft(color, rings, { sides: 4, open: true });
}

/** A curved, ragged piece of shell round an upright axis: angles from the front, `rows` of [height, radius x, radius z]. */
export function patch(body: Body, color: string, cx: number, cz: number, rows: readonly (readonly [number, number, number])[], a0: number, a1: number, skin: Skin, ragged = 0, cols = 4): void {
  body.skin.sheet(color, rows.map(([h, rx, rz], r) => Array.from({ length: cols + 1 }, (_, c) => {
    const edge = c === 0 || c === cols;
    const jag = edge ? ragged * ((r + c) % 2 ? 1 : -1) : 0;
    const a = a0 + (a1 - a0) * (c / cols) + jag;
    const dy = (r === 0 || r === rows.length - 1) && c % 2 ? ragged * 0.12 : 0;
    return [cx + Math.sin(a) * rx, h + (r === 0 ? dy : -dy), cz + Math.cos(a) * rz] as V3;
  })), skin);
}

/** How long the blow that is being drawn back still has, guessed from how fast it is filling. */
export class Beat {
  /** 'w' wind-up, 'a' active, 'r' recovering, '' no strike. */
  phase: '' | 'w' | 'a' | 'r' = '';
  anim = '';
  /** Seconds in this phase. */
  t = 0;
  /** Seconds until the blow lands, while winding up. */
  left = 9;
  private k = 0;
  private rate = 1;
  step(p: Pose): void {
    const next = !p.anim ? '' : p.windup >= 0 ? 'w' : p.active ? 'a' : 'r';
    if (next !== this.phase || (next && p.anim !== this.anim)) { this.phase = next; this.anim = p.anim ?? ''; this.t = 0; this.k = 0; this.left = 9; }
    this.t += p.dt;
    if (next !== 'w') return;
    if (p.windup > this.k && p.dt > 1e-4) this.rate = (p.windup - this.k) / p.dt;
    this.k = p.windup;
    this.left = (1 - p.windup) / Math.max(0.2, this.rate);
  }
}

/** Brightness of everything that glows on a body. */
export function glow(body: Body, k: number): void {
  (body.group.userData.glowMaterial as THREE.MeshBasicMaterial | undefined)?.color.setScalar(k);
}

const hand = new THREE.Vector3(), headAt = new THREE.Vector3(), way = new THREE.Vector3(), flat = new THREE.Vector3(), turn = new THREE.Quaternion(), parent = new THREE.Quaternion(), own = new THREE.Quaternion();
/** Bend the wrist so a long weapon stops at the ground instead of going through it. World matrices must be current. */
export function ground(body: Body, length: number, clear: number): void {
  const wrist = body.rig.joints.handR, grip = body.rig.grip;
  grip.getWorldPosition(hand);
  grip.localToWorld(headAt.set(0, 0, length));
  const floor = body.group.position.y + clear * body.group.scale.y;
  if (headAt.y >= floor) return;
  way.subVectors(headAt, hand);
  const long = way.length();
  way.divideScalar(long);
  const up = THREE.MathUtils.clamp((floor - hand.y) / long, -1, 1);
  flat.set(way.x, 0, way.z);
  if (flat.lengthSq() < 1e-6) flat.set(0, 0, 1);
  flat.normalize().multiplyScalar(Math.sqrt(1 - up * up)).setY(up);
  turn.setFromUnitVectors(way, flat);
  wrist.parent!.getWorldQuaternion(parent);
  wrist.getWorldQuaternion(own);
  wrist.quaternion.copy(parent.invert()).multiply(turn).multiply(own);
  wrist.updateWorldMatrix(false, true);
}
