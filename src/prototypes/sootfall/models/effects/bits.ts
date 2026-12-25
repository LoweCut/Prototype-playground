/** Pooled flying bits (sparks, chunks, puffs, motes) and the debris they leave on the floor. */
import * as THREE from 'three';
import type { Batch } from './batch';

export const enum Kind { chunk, streak, puff, mote, flame }
export interface Bit {
  live: boolean; kind: Kind; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; colour: number; gravity: number; drag: number;
  settle: boolean; spin: number;
}

const CAP = 520;
const DEBRIS = 250;
const mat = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const col = new THREE.Color();

export class Bits {
  readonly debris: THREE.InstancedMesh;
  private pool: Bit[] = [];
  private cursor = 0;
  private settled = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material) {
    for (let i = 0; i < CAP; i++) {
      this.pool.push({ live: false, kind: Kind.chunk, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 0.1, colour: 0, gravity: 0, drag: 0, settle: false, spin: 0 });
    }
    this.debris = new THREE.InstancedMesh(geometry, material, DEBRIS);
    this.debris.setColorAt(0, col.set(0));
    this.debris.frustumCulled = false;
    this.debris.count = 0;
  }

  /** When full the oldest is recycled, so the newest burst always shows. */
  spawn(kind: Kind, colour: number, x: number, y: number, z: number, vx: number, vy: number, vz: number,
    size: number, life: number, gravity = 0, drag = 2, settle = false): Bit {
    let b = this.pool[this.cursor]!;
    for (let i = 0; i < 24 && b.live; i++) b = this.pool[(this.cursor = (this.cursor + 1) % CAP)]!;
    this.cursor = (this.cursor + 1) % CAP;
    b.live = true; b.kind = kind; b.colour = colour;
    b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz;
    b.size = size; b.life = life; b.age = 0; b.gravity = gravity; b.drag = drag; b.settle = settle;
    b.spin = Math.random() * 6.3;
    return b;
  }

  clear(): void {
    for (const b of this.pool) b.live = false;
    this.settled = 0;
    this.debris.count = 0;
  }

  private rest(b: Bit): void {
    const i = this.settled++ % DEBRIS;
    quat.setFromEuler(euler.set((Math.random() - 0.5) * 0.8, b.spin, (Math.random() - 0.5) * 0.8));
    // flattened and darkened so nobody takes it for a pickup or a live thing
    this.debris.setMatrixAt(i, mat.compose(pos.set(b.x, 0.02 + Math.random() * 0.02, b.z), quat, scl.set(b.size, b.size * 0.45, b.size)));
    this.debris.setColorAt(i, col.set(b.colour).multiplyScalar(0.34));
    this.debris.count = Math.min(DEBRIS, this.settled);
    this.debris.instanceMatrix.needsUpdate = true;
    this.debris.instanceColor!.needsUpdate = true;
  }

  update(dt: number, target: THREE.Vector3, chunks: Batch, glows: Batch, streaks: Batch): void {
    for (const b of this.pool) {
      if (!b.live) continue;
      b.age += dt;
      if (b.age >= b.life) { b.live = false; continue; }
      if (b.kind === Kind.mote && b.age > 0.18) {
        const dx = target.x - b.x, dy = target.y - b.y, dz = target.z - b.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < 0.3) { b.live = false; continue; }
        const pull = (1 - Math.exp(-dt / 0.09));
        const speed = 4 + b.age * 14;
        b.vx += ((dx / d) * speed - b.vx) * pull;
        b.vy += ((dy / d) * speed - b.vy) * pull;
        b.vz += ((dz / d) * speed - b.vz) * pull;
      } else {
        const k = Math.exp(-b.drag * dt);
        b.vx *= k; b.vz *= k; b.vy = b.vy * (b.gravity ? 1 : k) - b.gravity * dt;
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.gravity > 0 && b.y < 0.05) {
        if (b.settle) { b.live = false; this.rest(b); continue; }
        b.y = 0.05; b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6;
      }
      const left = 1 - b.age / b.life;
      if (b.kind === Kind.streak) {
        const flat = Math.hypot(b.vx, b.vz);
        const len = Math.max(b.size, Math.hypot(flat, b.vy) * 0.055) * (0.35 + 0.65 * left);
        const w = b.size * 0.55 * left + 0.02;
        streaks.add(b.colour, b.x, b.y, b.z, w, w, len, Math.atan2(b.vx, b.vz), -Math.atan2(b.vy, flat));
      } else if (b.kind === Kind.puff) {
        // puffs spread, then thin away
        const s = b.size * (1.1 + 0.4 * Math.min(1, b.age / 0.15)) * Math.min(1, left * 1.7);
        chunks.add(b.colour, b.x, b.y, b.z, s, s * 0.85, s, b.spin, b.spin * 0.7);
      } else if (b.kind === Kind.mote) {
        const s = b.size * (0.8 + 0.2 * Math.sin(b.age * 30 + b.spin));
        glows.add(b.colour, b.x, b.y, b.z, s, s * 1.5, s, b.spin + b.age * 6);
      } else if (b.kind === Kind.flame) {
        const s = b.size * left;
        glows.add(b.colour, b.x, b.y, b.z, s, s * 1.6, s, b.spin);
      } else {
        const s = b.size * (b.settle ? 1 : Math.min(1, left * 2));
        const t = b.age * 9 + b.spin;
        (b.settle ? chunks : glows).add(b.colour, b.x, b.y, b.z, s, s * 0.7, s, b.spin, t, t * 0.6);
      }
    }
  }
}
