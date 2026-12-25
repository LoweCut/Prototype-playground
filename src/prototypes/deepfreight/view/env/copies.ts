import * as THREE from 'three';

/** A mesh drawn many times, with the land shader's per-copy solidity and glow. */
export class Copies {
  readonly mesh: THREE.InstancedMesh;
  private inst: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly max: number) {
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    geometry.setAttribute('aInst', this.inst);
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  begin(): void { this.mesh.count = 0; }
  add(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, sx: number, sy = sx, sz = sx, solid = 1, lit = 0): void {
    if (this.mesh.count >= this.max || solid <= 0) return;
    const i = this.mesh.count++;
    this.mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, yaw, roll)), this.s.set(sx, sy, sz)));
    this.inst.setXY(i, solid, lit);
  }
  end(): void {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = this.inst.needsUpdate = true;
  }
}
