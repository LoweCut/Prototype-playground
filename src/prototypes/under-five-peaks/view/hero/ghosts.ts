/** After-images: the whole dressed figure baked to one flat-coloured mesh and left behind, thinning out in dither. */
import * as THREE from 'three';
import { lookMaterial } from '../kit';

const MAX = 4600 * 3;
interface Ghost { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; pos: THREE.BufferAttribute; age: number }
export class Ghosts {
  readonly group = new THREE.Group(); private readonly all: Ghost[] = []; private next = 0; private readonly white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); private readonly v = new THREE.Vector3();
  constructor(count = 4, private readonly life = 0.26) {
    this.white.needsUpdate = true; const uv = new Float32Array(MAX * 2), tone = new Float32Array(MAX * 4).fill(1); for (let i = 3; i < tone.length; i += 4) tone[i] = 0.35;
    const uvs = new THREE.BufferAttribute(uv, 2), tones = new THREE.BufferAttribute(tone, 4);
    for (let i = 0; i < count; i++) { const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('uv', uvs); g.setAttribute('tone', tones); const mesh = new THREE.Mesh(g, lookMaterial(this.white)); mesh.visible = false; mesh.frustumCulled = false; this.group.add(mesh); this.all.push({ mesh, pos, age: 9 }); }
  }
  leave(root: THREE.Object3D, color: readonly [number, number, number]): void {
    const g = this.all[this.next]!; this.next = (this.next + 1) % this.all.length; let n = 0; const out = g.pos.array as Float32Array, v = this.v;
    root.traverseVisible((o) => { if (!(o instanceof THREE.Mesh)) return; const p = o.geometry.getAttribute('position') as THREE.BufferAttribute; if (n + p.count > MAX) return; for (let i = 0; i < p.count; i++, n++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); out[n * 3] = v.x; out[n * 3 + 1] = v.y; out[n * 3 + 2] = v.z - 0.2; } });
    g.pos.clearUpdateRanges(); g.pos.addUpdateRange(0, n * 3); g.pos.needsUpdate = true; g.mesh.geometry.setDrawRange(0, n); g.age = 0; g.mesh.visible = true; (g.mesh.material.uniforms.uTint!.value as THREE.Vector4).set(color[0], color[1], color[2], 1);
  }
  update(dt: number): void { for (const g of this.all) if (g.mesh.visible) { g.age += dt; const k = g.age / this.life; if (k >= 1) g.mesh.visible = false; else g.mesh.material.uniforms.uFade!.value = 0.62 * (1 - k); } }
  dispose(): void { for (const g of this.all) { g.mesh.geometry.dispose(); g.mesh.material.dispose(); } this.white.dispose(); this.group.removeFromParent(); }
}
