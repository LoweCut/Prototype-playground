/**
 * The skeleton every upright character shares: joints as nested groups, with meshes hung on them.
 * Built facing +Z, feet at y = 0, arms hanging. Each joint's rotation is zero at rest.
 * Rotating an upper arm or thigh by negative x swings it forward; bend elbows with negative x and knees with positive x.
 * `L` is the character's own left, which is +X when it faces +Z.
 */
import * as THREE from 'three';

export const JOINTS = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'] as const;
export type Joint = (typeof JOINTS)[number];

export interface Proportions {
  /** Metres. */
  thigh: number; shin: number; ankle: number; hipWidth: number;
  hipsToSpine: number; spineToChest: number; chestToNeck: number; neckToHead: number;
  shoulderWidth: number; /** Shoulder height above the chest joint. */ shoulderUp: number; upperArm: number; foreArm: number;
}
/** About 1.6 m to the top of the skull: small body, long limbs. */
export const HUMAN: Proportions = { thigh: 0.42, shin: 0.4, ankle: 0.07, hipWidth: 0.2, hipsToSpine: 0.1, spineToChest: 0.16, chestToNeck: 0.24, neckToHead: 0.07, shoulderWidth: 0.34, shoulderUp: 0.17, upperArm: 0.28, foreArm: 0.27 };

export interface Rig { root: THREE.Group; joints: Record<Joint, THREE.Group>; size: Proportions; /** Height of the hips at rest. */ hipHeight: number; /** Hang the weapon here (in the right hand, pointing along +Z at rest). */ grip: THREE.Group }

export function createRig(size: Proportions = HUMAN): Rig {
  const joints = {} as Record<Joint, THREE.Group>;
  const add = (name: Joint, parent: Joint | null, x: number, y: number, z = 0): void => {
    const joint = new THREE.Group();
    joint.name = name;
    joint.position.set(x, y, z);
    joint.rotation.order = 'YXZ';
    joints[name] = joint;
    if (parent) joints[parent].add(joint);
  };
  const hipHeight = size.thigh + size.shin + size.ankle;
  add('root', null, 0, 0);
  add('hips', 'root', 0, hipHeight);
  add('spine', 'hips', 0, size.hipsToSpine);
  add('chest', 'spine', 0, size.spineToChest);
  add('neck', 'chest', 0, size.chestToNeck);
  add('head', 'neck', 0, size.neckToHead);
  for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
    add(`arm${side}`, 'chest', (sign * size.shoulderWidth) / 2, size.shoulderUp);
    add(`fore${side}`, `arm${side}`, 0, -size.upperArm);
    add(`hand${side}`, `fore${side}`, 0, -size.foreArm);
    add(`leg${side}`, 'hips', (sign * size.hipWidth) / 2, 0);
    add(`shin${side}`, `leg${side}`, 0, -size.thigh);
    add(`foot${side}`, `shin${side}`, 0, -size.shin);
  }
  const grip = new THREE.Group();
  grip.name = 'grip';
  joints.handR.add(grip);
  return { root: joints.root, joints, size, hipHeight, grip };
}
