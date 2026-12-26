/** The bodies of shots: a light core inside an inverted dark hull, one pair of instanced meshes per shape. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class Solid {
  readonly core: THREE.InstancedMesh;
  readonly rim: THREE.InstancedMesh;
  private count = 0;

  constructor(core: THREE.BufferGeometry, rim: THREE.BufferGeometry, private max: number) {
    const coreMaterial = new THREE.MeshBasicMaterial({ fog: false, vertexColors: core.hasAttribute('color') });
    const rimMaterial = new THREE.MeshBasicMaterial({ fog: false, side: THREE.BackSide });
    this.core = new THREE.InstancedMesh(core, coreMaterial, max);
    this.rim = new THREE.InstancedMesh(rim, rimMaterial, max);
    this.rim.instanceMatrix = this.core.instanceMatrix;
    for (const mesh of [this.core, this.rim]) {
      mesh.frustumCulled = false;
      mesh.setColorAt(0, new THREE.Color());
      mesh.count = 0;
    }
    this.core.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  clear(): void {
    this.count = 0;
  }

  add(matrix: THREE.Matrix4, core: THREE.Color, rim: THREE.Color): void {
    if (this.count >= this.max) return;
    this.core.setMatrixAt(this.count, matrix);
    this.core.setColorAt(this.count, core);
    this.rim.setColorAt(this.count, rim);
    this.count++;
  }

  commit(): void {
    this.core.count = this.rim.count = this.count;
    this.core.visible = this.rim.visible = this.count > 0;
    if (!this.count) return;
    this.core.instanceMatrix.needsUpdate = true;
    this.core.instanceColor!.needsUpdate = true;
    this.rim.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.core, this.rim]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }
}

/** A pale ghost of the General mid-charge: snout, ears, torn cape and a long glaive, facing +Z. */
export function ghostGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, shade: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const colors = new Float32Array(g.attributes.position!.count * 3).fill(shade);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  };
  add(new THREE.CylinderGeometry(0.3, 0.17, 0.75, 5), 0.8, 0, 1.15, 0, 0.55);
  add(new THREE.IcosahedronGeometry(0.21, 0), 1, 0, 1.68, 0.34);
  add(new THREE.ConeGeometry(0.11, 0.32, 5), 0.9, 0, 1.63, 0.6, Math.PI / 2);
  for (const s of [-1, 1]) {
    add(new THREE.ConeGeometry(0.07, 0.26, 4), 0.9, s * 0.13, 1.92, 0.28, -0.3);
    add(new THREE.CylinderGeometry(0.09, 0.05, 0.95, 4), 0.55, s * 0.17, 0.46, s > 0 ? 0.2 : -0.35, s > 0 ? -0.55 : 0.8);
    add(new THREE.CylinderGeometry(0.075, 0.05, 0.7, 4), 0.7, s * 0.35, 1.15, 0.3, -1.1);
  }
  add(new THREE.ConeGeometry(0.55, 1.5, 4, 1, true), 0.4, 0, 1.05, -0.6, -1.15);
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 4), 0.55, 0.32, 1.05, 0.55, 1.4);
  add(new THREE.ConeGeometry(0.13, 0.65, 3), 1, 0.32, 1.3, 1.95, 1.4);
  const merged = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return merged;
}
