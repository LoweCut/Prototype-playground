/** In-world damage numbers: a hand-pixelled digit atlas on billboarded instanced quads. */
import * as THREE from 'three';

const GLYPHS = [
  '01110 10001 10011 10101 11001 10001 01110', '00100 01100 00100 00100 00100 00100 01110',
  '01110 10001 00001 00110 01000 10000 11111', '11110 00001 00001 01110 00001 00001 11110',
  '00010 00110 01010 10010 11111 00010 00010', '11111 10000 11110 00001 00001 10001 01110',
  '00110 01000 10000 11110 10001 10001 01110', '11111 00001 00010 00100 01000 01000 01000',
  '01110 10001 10001 01110 10001 10001 01110', '01110 10001 10001 01111 00001 00010 01100',
  '00000 00100 00100 11111 00100 00100 00000',
];
const CELL_W = 7;
const CELL_H = 9;
const CAP = 40;
const PER = 5; // glyphs per number

interface Num { x: number; y: number; z: number; age: number; life: number; size: number; colour: number; text: number[]; len: number }

const mat = new THREE.Matrix4();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const right = new THREE.Vector3();
const col = new THREE.Color();

export class Numbers {
  readonly mesh: THREE.InstancedMesh;
  private list: Num[] = [];
  private glyph: THREE.InstancedBufferAttribute;
  private colour: THREE.InstancedBufferAttribute;
  private texture: THREE.CanvasTexture;
  private next = 0;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = CELL_W * GLYPHS.length;
    canvas.height = CELL_H;
    const c = canvas.getContext('2d')!;
    GLYPHS.forEach((g, i) => {
      const rows = g.split(' ');
      const cells = (draw: (x: number, y: number) => void) =>
        rows.forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') draw(i * CELL_W + x + 1, y + 1); }));
      c.fillStyle = '#000';
      cells((x, y) => c.fillRect(x - 1, y - 1, 3, 3));
      c.fillStyle = '#fff';
      cells((x, y) => c.fillRect(x, y, 1, 1));
    });
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    const geometry = new THREE.PlaneGeometry(1, 1);
    this.glyph = new THREE.InstancedBufferAttribute(new Float32Array(CAP * PER), 1);
    this.colour = new THREE.InstancedBufferAttribute(new Float32Array(CAP * PER * 3), 3);
    geometry.setAttribute('aGlyph', this.glyph).setAttribute('aCol', this.colour);
    const material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.texture } },
      vertexShader: `attribute float aGlyph; attribute vec3 aCol; varying vec2 vUv; varying vec3 vCol;
        void main() { vCol = aCol; vUv = vec2((uv.x + aGlyph) / ${GLYPHS.length}.0, uv.y);
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying vec3 vCol;
        void main() { vec4 t = texture2D(uMap, vUv); if (t.a < 0.5) discard;
          gl_FragColor = vec4(mix(vec3(0.008, 0.006, 0.012), vCol, t.r), 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthTest: false, depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, CAP * PER);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.count = 0;
    for (let i = 0; i < CAP; i++) this.list.push({ x: 0, y: 0, z: 0, age: 9, life: 0, size: 0, colour: 0, text: [0, 0, 0, 0, 0], len: 0 });
  }

  add(x: number, y: number, z: number, value: number, colour: number, size: number, plus = false): void {
    const n = this.list[this.next]!;
    this.next = (this.next + 1) % CAP;
    let v = Math.min(9999, Math.max(1, Math.round(value)));
    let len = 0;
    for (let t = v; t > 0; t = Math.floor(t / 10)) len++;
    if (plus) len++;
    n.len = len;
    for (let i = len - 1; i >= 0; i--, v = Math.floor(v / 10)) n.text[i] = v % 10;
    if (plus) n.text[0] = 10;
    n.x = x + (Math.random() - 0.5) * 0.5;
    n.y = y;
    n.z = z + (Math.random() - 0.5) * 0.5;
    n.age = 0;
    n.life = 0.7;
    n.size = size;
    n.colour = colour;
  }

  update(camera: THREE.Camera, dt: number): void {
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    let k = 0;
    for (const n of this.list) {
      if (n.age >= n.life) continue;
      n.age += dt;
      if (n.age >= n.life) continue;
      // biggest on the first frame, settles to reading size, then drifts and shrinks out
      const h = n.size * (1 + 0.6 * Math.exp(-n.age / 0.05)) * Math.min(1, (n.life - n.age) / 0.12);
      const rise = 0.9 * (1 - Math.exp(-n.age / 0.2));
      const w = h * (CELL_W / CELL_H);
      const advance = w * 0.86;
      col.set(n.colour);
      for (let i = 0; i < n.len; i++) {
        pos.set(n.x, n.y + rise, n.z).addScaledVector(right, (i - (n.len - 1) / 2) * advance);
        this.mesh.setMatrixAt(k, mat.compose(pos, camera.quaternion, scl.set(w, h, 1)));
        this.glyph.setX(k, n.text[i]!);
        this.colour.setXYZ(k, col.r, col.g, col.b);
        k++;
      }
    }
    this.mesh.count = k;
    this.mesh.visible = k > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.glyph.needsUpdate = true;
    this.colour.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
