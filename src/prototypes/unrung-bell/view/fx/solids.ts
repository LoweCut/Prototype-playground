/** The bodies of shots: a bright core inside an inverted dark hull, one pair of instanced meshes per shape. */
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

const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat)!;
  for (const g of new Set([...parts, ...flat])) g.dispose();
  return merged;
};

/** A lance head with four swept barbs, facing +Z. */
export function lanceGeometry(wide: number, long: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.OctahedronGeometry(1, 0).scale(wide, wide, long * 1.15)];
  for (let i = 0; i < 4; i++) parts.push(new THREE.OctahedronGeometry(1, 0).scale(wide * 0.3, wide * 0.9, long * 0.55).translate(0, wide * 0.9, -long * 0.6).rotateZ((i * Math.PI) / 2));
  return merge(parts);
}

/** A bronze blade of a feather: a long point forward, a short tail. */
export function bladeGeometry(size: number): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(1, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getZ(i) > 0 ? 2.5 : 1.3));
  g.scale(0.6 * size, 0.2 * size * size, size);
  g.computeVertexNormals();
  return g;
}

/** A spirit of the General mid-charge: crested helm, torn cloak and a long glaive, facing +Z. */
export function ghostGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, shade: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const colors = new Float32Array(g.attributes.position!.count * 3).fill(shade);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  };
  // Broad chest, narrow waist.
  add(new THREE.CylinderGeometry(0.38, 0.14, 0.75, 6), 0.8, 0, 1.18, 0, 0.5);
  add(new THREE.IcosahedronGeometry(0.19, 0), 1, 0, 1.7, 0.33);
  add(new THREE.ConeGeometry(0.2, 0.26, 6), 0.65, 0, 1.84, 0.33);
  // The tall crest, raked back.
  for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.06, 0.42 - i * 0.05, 4), 1.3, 0, 2.08 - i * 0.07, 0.36 - i * 0.14, -0.4 - i * 0.3);
  for (const s of [-1, 1]) {
    add(new THREE.ConeGeometry(0.14, 0.4, 4), 1, s * 0.38, 1.52, 0.18, -0.5, 0, -s * 1.1);
    add(new THREE.CylinderGeometry(0.11, 0.04, 0.95, 4), 0.55, s * 0.17, 0.46, s > 0 ? 0.2 : -0.35, s > 0 ? -0.55 : 0.8);
    add(new THREE.CylinderGeometry(0.09, 0.05, 0.7, 4), 0.7, s * 0.37, 1.15, 0.3, -1.1);
    add(new THREE.ConeGeometry(0.22, 1.3, 3, 1, true), 0.4, s * 0.2, 0.95, -0.7, -1.2 - s * 0.12);
  }
  add(new THREE.ConeGeometry(0.42, 1.5, 4, 1, true), 0.35, 0, 1.05, -0.55, -1.15);
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 4), 0.55, 0.32, 1.05, 0.55, 1.4);
  add(new THREE.OctahedronGeometry(1, 0).scale(0.05, 0.42, 0.14), 1.4, 0.32, 1.31, 2.05, 1.4);
  return merge(parts);
}
