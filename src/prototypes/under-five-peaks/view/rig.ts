/**
 * The humanoid skeleton: rigid parts on pivots, posed in code. The hero, hair clones, people and two-legged foes use it.
 * Rest pose: standing, facing +Z, feet at y = 0, arms hanging. The creature's own LEFT is +X.
 * Units are tiles. The hero stands 2.45 tall without headgear: big head, long arms, short legs.
 *
 * Every joint's own origin is its pivot, and its part hangs DOWN (-Y) for limbs, UP (+Y) for hips, chest and head.
 * Positive x rotation swings a limb backwards (-Z) ... i.e. raise an arm forwards with rotation.x = -PI/2.
 */
import * as THREE from 'three';
import type { ArmourId, GourdId, PickId, WeaponId } from '../ids';

export type JointName =
  | 'hips' | 'chest' | 'head'
  | 'armL' | 'foreL' | 'handL' | 'armR' | 'foreR' | 'handR'
  | 'legL' | 'shinL' | 'footL' | 'legR' | 'shinR' | 'footR';

/** Sizes of the bare body's parts (width x, height y, depth z). Body meshes stay inside them; armour wraps just outside. */
export const DIM = {
  hipsY: 0.78,
  hips: [0.5, 0.2, 0.36],        // from the hips pivot up
  chestY: 0.18,                  // chest pivot above the hips pivot
  chest: [0.62, 0.66, 0.42],     // from the chest pivot up; slightly narrower at the waist
  headY: 0.64, headZ: 0.06,      // head pivot on the chest: the neck is almost absent, the head juts forward
  head: [0.74, 0.76, 0.68],      // from the head pivot up. The muzzle adds 0.16 forward, low on the face
  shoulderX: 0.38, shoulderY: 0.56,
  arm: [0.2, 0.42, 0.2], fore: [0.2, 0.42, 0.2], hand: [0.24, 0.22, 0.24],
  hipX: 0.16,
  leg: [0.24, 0.38, 0.26], shin: [0.2, 0.32, 0.22], foot: [0.26, 0.12, 0.42],   // foot reaches forward
  ears: 0.12,                    // stick out sideways at mid-head
} as const;

/** A joint that swings loosely after the body: tails, plumes, skirts, capes, tassels. The pivot is at its origin. */
export interface Dangle {
  node: THREE.Object3D;
  /** Rest rotation. */ rest: THREE.Euler;
  /** How far it lags (0.2 stiff plume, 1 loose cloth) and how quickly it settles (seconds). */ loose: number; settle: number;
  /** Extra x-rotation at full run speed: capes lift. */ lift?: number;
}
export interface Skeleton {
  root: THREE.Group; joints: Record<JointName, THREE.Group>;
  /** In the right hand: +Y runs towards the weapon's tip, +Z is the edge. */ grip: THREE.Group;
  /** On the back, for the stowed weapon or a pack. */ back: THREE.Group;
  /** Left hip: the gourd. */ belt: THREE.Group;
  /** Chain of tail segments from the base; each hangs along -Z. */ tail: THREE.Group[];
}
export function skeleton(withTail = true): Skeleton {
  const D = DIM, g = (parent: THREE.Object3D, x: number, y: number, z: number, name: string) => { const n = new THREE.Group(); n.position.set(x, y, z); n.name = name; parent.add(n); return n; };
  const root = new THREE.Group(), hips = g(root, 0, D.hipsY, 0, 'hips'), chest = g(hips, 0, D.chestY, 0, 'chest'), head = g(chest, 0, D.headY, D.headZ, 'head');
  const limb = (s: 1 | -1, S: 'L' | 'R') => {
    const arm = g(chest, s * D.shoulderX, D.shoulderY, 0, `arm${S}`), fore = g(arm, 0, -D.arm[1], 0, `fore${S}`), hand = g(fore, 0, -D.fore[1], 0, `hand${S}`);
    const leg = g(hips, s * D.hipX, 0, 0, `leg${S}`), shin = g(leg, 0, -D.leg[1], 0, `shin${S}`), foot = g(shin, 0, -D.shin[1], 0, `foot${S}`);
    return { arm, fore, hand, leg, shin, foot };
  };
  const L = limb(1, 'L'), R = limb(-1, 'R');
  const grip = g(R.hand, 0, -0.12, 0.02, 'grip'), back = g(chest, 0, 0.35, -0.3, 'back'), belt = g(hips, 0.3, 0.05, -0.02, 'belt');
  grip.rotation.x = Math.PI / 2;   // arm hanging: the weapon points forward
  const tail: THREE.Group[] = [];
  if (withTail) { let at: THREE.Object3D = hips; for (let i = 0; i < 5; i++) { const n = g(at, 0, i ? 0 : 0.06, i ? -0.26 : -0.16, `tail${i}`); tail.push(n); at = n; } }
  return { root, joints: { hips, chest, head, armL: L.arm, foreL: L.fore, handL: L.hand, armR: R.arm, foreR: R.fore, handR: R.hand, legL: L.leg, shinL: L.shin, footL: L.foot, legR: R.leg, shinR: R.shin, footR: R.foot }, grip, back, belt, tail };
}

/** What `view/armour/` returns for one piece: objects to hang on joints (built round that joint's origin), and what they cover. */
export interface ArmourModel {
  on: Partial<Record<JointName | 'back', THREE.Object3D>>;
  dangles: Dangle[];
  /** Bare-body bits to hide so nothing pokes through. */ hides: ('hair' | 'ears' | 'scarf' | 'skirt' | 'tail')[];
  dispose(): void;
}
/** What `view/weapons/` returns. The grip point is the origin; +Y towards the tip. Staves extend below too. */
export interface WeaponModel { group: THREE.Group; /** origin to tip */ length: number; dangles: Dangle[]; /** 0-3 focus and seconds, for glows and growth */ update?(focus: number, time: number, charge: number): void; dispose(): void }

/** Function names the modules export (see NOTES.md for who owns which):
 *  view/armour/index.ts   buildArmour(id: ArmourId): ArmourModel
 *  view/weapons/index.ts  buildWeapon(id: WeaponId): WeaponModel;  buildPick(id: PickId): WeaponModel;  buildGourd(id: GourdId): THREE.Group
 *  view/hero/index.ts     class HeroBody (ViewPart); class Doll { constructor(look) setLook(look) pose(...) } — a posable hero for the bag screen, clones and icons
 */
export type Builders = { armour: (id: ArmourId) => ArmourModel; weapon: (id: WeaponId) => WeaponModel; pick: (id: PickId) => WeaponModel; gourd: (id: GourdId) => THREE.Group };
