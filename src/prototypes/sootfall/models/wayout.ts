/** The way down out of a beaten level: a brass drain grate over warm light, with its hatch thrown back. */
import * as THREE from 'three';
import type { Vec } from '../types';
import { PAL, build, dispose, ease, glow, matte, part } from './kit';

const flat = { turn: [-Math.PI / 2, 0, 0] as [number, number, number] };
const lying = { turn: [Math.PI / 2, 0, 0] as [number, number, number] };
const RISE = 2.4;
const MOTES = 7;

export class WayOut {
  readonly group = new THREE.Group();
  /** For the caller's point lights. */ readonly at: Vec;
  private readonly body = new THREE.Group();
  private readonly shaft: THREE.Mesh;
  private readonly ring: THREE.Mesh;
  private readonly motes: THREE.Mesh[] = [];
  private age = 0;
  private near = 0;

  constructor(at: Vec) {
    this.at = { ...at };
    const brass = [
      part(new THREE.TorusGeometry(0.85, 0.13, 5, 16), PAL.brass, { at: [0, 0.12, 0], ...lying }),
      // the hatch, leaning open on the far side
      part(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 14), PAL.brassDark, { at: [-0.72, 0.56, -0.72], turn: [1.05, Math.PI / 4, 0] }),
      part(new THREE.TorusGeometry(0.2, 0.05, 4, 8), PAL.brass, { at: [-0.66, 0.66, -0.66], turn: [-0.5, Math.PI / 4, 0] }),
    ];
    for (const x of [-0.4, 0, 0.4]) brass.push(part(new THREE.BoxGeometry(0.09, 0.07, x ? 1.4 : 1.65), PAL.brassDark, { at: [x, 0.14, 0], turn: [0, Math.PI / 4, 0] }, 0));
    const warm = [
      part(new THREE.CircleGeometry(0.8, 16), PAL.ember, { at: [0, 0.07, 0], ...flat }, 0),
      part(new THREE.CircleGeometry(0.45, 12), PAL.flame, { at: [0, 0.08, 0], ...flat }, 0),
    ];
    this.body.add(build(brass, matte()), build(warm, glow()));

    // A soft column, bright at the foot and gone by the top, so it can be spotted from across the square.
    const tube = new THREE.CylinderGeometry(0.62, 0.8, RISE, 14, 1, true).translate(0, RISE / 2, 0);
    const position = tube.getAttribute('position');
    const colours = new Float32Array(position.count * 3);
    const flame = new THREE.Color(PAL.flame);
    for (let i = 0; i < position.count; i++) flame.clone().multiplyScalar(1 - position.getY(i) / RISE).toArray(colours, i * 3);
    tube.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide };
    this.shaft = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, opacity: 0.3, ...additive }));

    const spark = build([part(new THREE.OctahedronGeometry(0.07), PAL.flame, {}, 0)], glow());
    for (let i = 0; i < MOTES; i++) {
      const mote = i ? spark.clone() : spark;
      this.motes.push(mote);
      this.body.add(mote);
    }

    this.ring = build([part(new THREE.RingGeometry(1.3, 1.45, 28), PAL.flame, flat, 0)], glow({ transparent: true, opacity: 0 }));
    this.ring.position.y = 0.05;
    this.group.add(this.body, this.shaft, this.ring);
    this.group.position.set(at.x, 0, at.z);
    this.body.scale.setScalar(0.01);
    this.shaft.visible = false;
  }

  update(near: boolean, dt: number, time: number, calm: boolean): void {
    this.age += dt;
    // Pops up with a little overshoot; with reduced motion it is simply there.
    const k = calm ? 1 : Math.min(1, this.age / 0.45);
    this.body.scale.setScalar(1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
    this.shaft.visible = true;
    this.shaft.scale.y = calm ? 1 : Math.max(0.01, k) * (1 + 0.06 * Math.sin(time * 2.6));
    this.near = ease(this.near, near ? 1 : 0, dt, 0.09);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = this.near * 0.8;
    this.ring.visible = this.near > 0.02;
    this.motes.forEach((mote, i) => {
      const t = ((calm ? 0 : time * 0.35) + i / MOTES) % 1;
      const a = i * 2.4 + (calm ? 0 : time * 0.6);
      mote.position.set(Math.sin(a) * 0.45, 0.15 + t * 1.9, Math.cos(a) * 0.45);
      mote.scale.setScalar(1 - t * 0.8);
    });
  }

  dispose(): void {
    dispose(this.group);
  }
}
