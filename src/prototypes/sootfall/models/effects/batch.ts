/** Refilled-every-frame instance batches: one draw call per shape, no allocation per frame. */
import * as THREE from 'three';

const mat = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const col = new THREE.Color();

/** Solid chunks (lit or unlit). */
export class Batch {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  /** Size multiplier for whatever is added while it's set. */
  grow = 1;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly cap: number) {
    this.mesh = new THREE.InstancedMesh(geometry, material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, col.set(0));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin(): void { this.n = 0; }

  /** Euler order YXZ: yaw first, so "pitch" tips the local +z axis. */
  add(colour: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, yaw = 0, pitch = 0, roll = 0): void {
    if (this.n >= this.cap) return;
    quat.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'));
    this.mesh.setMatrixAt(this.n, mat.compose(pos.set(x, y, z), quat, scl.set(sx, sy, sz).multiplyScalar(this.grow)));
    this.mesh.setColorAt(this.n, col.set(colour));
    this.n++;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
