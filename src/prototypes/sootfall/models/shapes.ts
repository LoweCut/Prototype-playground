/** Shapes, gaits and the rig contract shared by every creature. Leaf file: imports only the kit. */
import * as THREE from 'three';
import type { Foe } from '../types';
import { part } from './kit';
import { fold } from './smooth';

export type V3 = [number, number, number];
export type Parts = () => THREE.BufferGeometry[];

/** A tapered prism from a to b: legs, antennae, stalks, thread. */
export function limb(a: V3, b: V3, r0: number, r1: number, colour: number, sides = 4): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), sides, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return part(g, colour, {}, 0.15);
}

/** A faceted blob, optionally lumpy. Lumps depend on position only, so seams stay closed. */
export function blob(at: V3, size: V3, colour: number, detail = 0, lumps = 0, shade = 0.3): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  if (lumps > 0) {
    fold(g, 180);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + lumps * Math.sin(x * 9.1 + y * 5.3) * Math.sin(z * 7.7 + y * 3.1);
      p.setXYZ(i, x * k, y * k, z * k);
    }
  }
  return part(g, colour, { at, scale: size }, shade);
}

export function box(at: V3, size: V3, colour: number, turn: V3 = [0, 0, 0]): THREE.BufferGeometry {
  return part(new THREE.BoxGeometry(...size), colour, { at, turn }, 0.15);
}

export function cone(at: V3, r: number, h: number, colour: number, turn: V3 = [0, 0, 0], sides = 4): THREE.BufferGeometry {
  return part(new THREE.ConeGeometry(r, h, sides), colour, { at, turn }, 0.1);
}

export function tube(at: V3, top: number, bottom: number, h: number, colour: number, turn: V3 = [0, 0, 0], sides = 8): THREE.BufferGeometry {
  return part(new THREE.CylinderGeometry(top, bottom, h, sides), colour, { at, turn }, 0.25);
}

/** Flat triangles (wings, blades, leaves) with the attributes merging needs. */
export function flat(points: V3[], colour: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(points.length * 2), 2));
  g.computeVertexNormals();
  return part(g, colour, {}, 0);
}

// ---------- Rigs ----------

export interface Tools {
  /** Lit mesh from cached parts, using this foe's flashing material. `outline` = elites trace it. */
  lit(key: string, parts: Parts, outline?: boolean): THREE.Mesh;
  /** Unlit mesh (eyes, flames) with its own material so it can be brightened. */
  lamp(key: string, parts: Parts): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  group(parent: THREE.Object3D, at?: V3): THREE.Group;
}

export interface Pose {
  foe: Foe;
  state: Foe['state'];
  move: string;
  /** 0–1 through the current state. */ k: number;
  /** Anticipation: rises through windup, lets go as the blow starts. */ wind: number;
  /** Strike: snaps up in attack, eases back through recover. */ hit: number;
  time: number;
  /** Gait phase, advanced by distance covered. */ walk: number;
  /** 0–1 how much it's walking. */ gait: number;
  calm: boolean;
}

export interface Rig {
  /** Top of the model, for the shield, crest and flip pivot. */ height: number;
  /** Half width, for the shield and ash mound. */ radius: number;
  /** Radians to roll over when dying. */ flip?: number;
  /** Must set every transform it animates: nothing is reset between frames. */
  pose(p: Pose): void;
}
export type RigBuilder = (body: THREE.Group, t: Tools) => Rig;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const out = (x: number) => 1 - (1 - clamp01(x)) ** 3;

/** Legs on one side, merged so a whole side swings as one. */
export function legs(side: 1 | -1, zs: number[], hip: V3, knee: V3, foot: V3, r: number, colour: number): THREE.BufferGeometry[] {
  return zs.flatMap((z, i) => {
    const splay = (i - (zs.length - 1) / 2) * 0.09;
    const h: V3 = [side * hip[0], hip[1], z + hip[2]];
    const n: V3 = [side * knee[0], knee[1], z + knee[2] + splay];
    const f: V3 = [side * foot[0], foot[1], z + foot[2] + splay * 2];
    return [limb(h, n, r, r * 0.9, colour), limb(n, f, r * 0.9, r * 0.6, colour)];
  });
}

/** All legs as one mesh: a fast rocking skitter. */
export function scuttle(feet: THREE.Object3D, p: Pose): void {
  feet.rotation.set(0, Math.sin(p.walk * 1.4) * 0.16 * p.gait, Math.cos(p.walk * 1.4) * 0.07 * p.gait);
  feet.position.y = Math.abs(Math.sin(p.walk * 1.4)) * 0.04 * p.gait;
}

/** Two leg sets stepping in turn. */
export function step(l: THREE.Object3D, r: THREE.Object3D, p: Pose, lift = 0.07): void {
  const s = Math.sin(p.walk);
  const c = Math.cos(p.walk);
  l.position.set(0, Math.max(0, c) * lift * p.gait, s * lift * p.gait);
  r.position.set(0, Math.max(0, -c) * lift * p.gait, -s * lift * p.gait);
}

/** Everything the wrapper, fx and audio need to show one kind of creature. */
export interface Look {
  rig: RigBuilder;
  /** Shell and innards colours, so debris says what died. */ shell: [number, number];
}
