/** Small shared bits for Cinderpaw and Old Kiln: mirrored pose tables and a rope or bar stretched between two points. */
import * as THREE from 'three';
import type { V3 } from '../kit';
import type { Beats, Pose } from './body';

const swap = (n: string): string => n.replace(/(L|R)(@?)$/, (_m, s: string, at: string) => (s === 'L' ? 'R' : 'L') + at);
/** The same pose done with the other hand. */
export function mirrored(p: Pose): Pose {
  const out: Record<string, V3> = {};
  for (const [name, v] of Object.entries(p)) out[swap(name)] = name.endsWith('@') ? [-v[0], v[1], v[2]] : [v[0], -v[1], -v[2]];
  return out;
}
export function mirrorBeats(b: Beats): Beats {
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, { up: mirrored(v.up), hit: mirrored(v.hit), left: v.left && mirrored(v.left), reach: v.reach }]));
}
/** A few poses added together: offsets and turns sum. */
export function add(...poses: readonly Pose[]): Pose {
  const out: Record<string, [number, number, number]> = {};
  for (const p of poses) for (const [n, v] of Object.entries(p)) { const o = (out[n] ??= [0, 0, 0]); o[0] += v[0]; o[1] += v[1]; o[2] += v[2]; }
  return out;
}
const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
/** Lay a mesh built one tile tall from its base between two points of its parent. */
export function stretch(node: THREE.Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  dir.set(bx - ax, by - ay, bz - az); const len = dir.length() || 0.01; node.position.set(ax, ay, az); node.scale.set(1, len, 1); node.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / len));
}
