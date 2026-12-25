/** Everything here is refilled every frame: `begin()`, any number of `add()`s, `end()`. One draw call per batch. */
import * as THREE from 'three';
import type { FishId, ItemId } from '../../types';
import { INK, LIGHT_GLSL, flatOwn, glow, lightUniforms, pixelTexture } from '../kit';
import { fishSprite, itemSprite } from '../sprites';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), spin = new THREE.Quaternion();
const at = new THREE.Vector3(), size = new THREE.Vector3(), dir = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

/** Chunky solids. */
export class Solids {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private max: number) {
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.frustumCulled = false;
  }
  begin(): void { this.n = 0; }
  /** Centred at x, y, z with its length along dx, dy, dz (any length; zero means +Z). */
  add(x: number, y: number, z: number, dx: number, dy: number, dz: number, w: number, h: number, l: number, roll: number, color: THREE.Color): void {
    if (this.n >= this.max || w <= 0 || l <= 0) return;
    const len = Math.hypot(dx, dy, dz);
    q.setFromUnitVectors(Z, len > 1e-4 ? dir.set(dx / len, dy / len, dz / len) : Z);
    if (roll) q.multiply(spin.setFromAxisAngle(Z, roll));
    this.mesh.setMatrixAt(this.n, m4.compose(at.set(x, y, z), q, size.set(w, h, l)));
    this.mesh.setColorAt(this.n++, color);
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
/** An envelope lying flat, 1 wide (x) and 0.7 long (z): cream paper on a red backing that shows as a rim, ink flap, wax seal on both faces. */
function envelope(): THREE.BufferGeometry {
  const at: number[] = [], color: number[] = [], c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), r = new THREE.Quaternion();
  const part = (hex: string, from: THREE.BufferGeometry, x: number, y: number, z: number, yaw = 0) => {
    const g = from.index ? from.toNonIndexed() : from;
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), r.setFromAxisAngle(up, yaw), new THREE.Vector3(1, 1, 1)));
    c.set(hex);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); color.push(c.r, c.g, c.b); }
    g.dispose(); from.dispose();
  };
  part('#ff2a50', new THREE.BoxGeometry(1.2, 0.05, 0.9), 0, 0, 0);
  part('#ffeed5', new THREE.BoxGeometry(1, 0.11, 0.7), 0, 0, 0);
  for (const y of [-0.06, 0.06]) {
    for (const side of [-1, 1]) part(INK, new THREE.BoxGeometry(0.6, 0.012, 0.045), side * 0.25, y, -0.16, side * 0.66);
    part('#ac0029', new THREE.CylinderGeometry(0.17, 0.17, 0.05, 7), 0, y, 0.03);
    part('#ff617b', new THREE.CylinderGeometry(0.07, 0.07, 0.07, 5), 0, y, 0.03);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}
const gem = () => new THREE.IcosahedronGeometry(0.5, 0);
const box = () => new THREE.BoxGeometry(1, 1, 1);
export const makeSolids = () => ({
  /** Light: ignores the night. */
  spark: new Solids(gem(), glow('#ffffff'), 420),
  bar: new Solids(box(), glow('#ffffff'), 260),
  /** Inside-out shells that put a rim round whatever sits in them. */
  rimGem: new Solids(gem(), glow('#ffffff', { side: THREE.BackSide }), 90),
  rimBox: new Solids(box(), glow('#ffffff', { side: THREE.BackSide }), 60),
  /** The sender's post: one draw for a whole curtain of it. */
  letter: new Solids(envelope(), glow('#ffffff', { vertexColors: true }), 140),
  /** Stuff: tinted by the hour. */
  chunk: new Solids(gem(), flatOwn('#ffffff'), 420),
  plank: new Solids(box(), flatOwn('#ffffff'), 260),
});
export type SolidName = keyof ReturnType<typeof makeSolids>;

/** A quad per instance, with named per-instance attributes. */
class Quads {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  protected n = 0;
  private attributes: THREE.InstancedBufferAttribute[];
  constructor(material: THREE.ShaderMaterial, names: Record<string, number>, protected max: number, base: THREE.BufferGeometry = new THREE.PlaneGeometry(1, 1)) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('uv', base.getAttribute('uv'));
    this.attributes = Object.entries(names).map(([name, items]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * items), items);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }
  begin(): void { this.n = 0; }
  /** Values in the order the attributes were named. */
  protected push(...values: number[]): void {
    if (this.n >= this.max) return;
    let v = 0;
    for (const a of this.attributes) for (let i = 0; i < a.itemSize; i++) a.array[this.n * a.itemSize + i] = values[v++]!;
    this.n++;
  }
  end(): void {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of this.attributes) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = this.n > 0;
    }
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
export { Quads };

const CELL_W = 96, CELL_H = 64, COLS = 5, ROWS = 10;
/** Upright pixel sprites in the world: scrip, cargo, items. Drawn into one sheet the first time each is needed. */
export class Sprites extends Quads {
  private sheet = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private cells = new Map<string, number>();
  constructor() {
    super(new THREE.ShaderMaterial({
      uniforms: { ...lightUniforms, map: { value: null } }, side: THREE.DoubleSide,
      vertexShader: `
attribute vec3 iPos; attribute vec4 iSize; attribute float iCell;
varying vec2 vUv; varying vec2 vWorld;
void main() {
  float c = cos(iSize.z), s = sin(iSize.z);
  vec2 p = mat2(c, s, -s, c) * (position.xy * iSize.xy);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1] + 1.0, viewMatrix[2][1]));
  vec3 w = iPos + right * p.x + up * p.y;
  vWorld = w.xz;
  vUv = (vec2(mod(iCell, ${COLS}.0), ${ROWS - 1}.0 - floor(iCell / ${COLS}.0)) + uv) / vec2(${COLS}.0, ${ROWS}.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
      fragmentShader: `
uniform sampler2D map; varying vec2 vUv; varying vec2 vWorld; ${LIGHT_GLSL}
void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb, tintLeft(vWorld)); }`,
    }), { iPos: 3, iSize: 4, iCell: 1 }, 80);
    this.sheet.width = CELL_W * COLS;
    this.sheet.height = CELL_H * ROWS;
    this.c = this.sheet.getContext('2d')!;
    this.c.imageSmoothingEnabled = false;
    this.texture = pixelTexture(this.sheet);
    this.mesh.material.uniforms.map!.value = this.texture;
  }
  private cell(key: string, draw: () => HTMLCanvasElement): number {
    let i = this.cells.get(key);
    if (i === undefined) {
      i = this.cells.size % (COLS * ROWS);
      this.cells.set(key, i);
      const s = draw(), x = (i % COLS) * CELL_W, y = Math.floor(i / COLS) * CELL_H;
      this.c.clearRect(x, y, CELL_W, CELL_H);
      this.c.drawImage(s, x + Math.round((CELL_W - s.width) / 2), y + Math.round((CELL_H - s.height) / 2));
      this.texture.needsUpdate = true;
    }
    return i;
  }
  /** `scale` 1 is 1.5 m wide. `flip` is -1 to 1, for paper turning over. */
  add(what: 'scrip' | FishId | ItemId, kind: 'scrip' | 'cargo' | 'item', x: number, y: number, z: number, scale: number, roll = 0, flip = 1): void {
    const cell = this.cell(what, () => (kind === 'scrip' ? drawScrip() : kind === 'cargo' ? fishSprite(what as FishId) : itemSprite(what as ItemId)));
    this.push(x, y, z, 1.5 * scale * flip, scale, roll, 0, cell);
  }
  override dispose(): void {
    super.dispose();
    this.texture.dispose();
  }
}
/** Company money: a cream slip with a teal stamp and a torn corner. */
function drawScrip(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 48; canvas.height = 32;
  const c = canvas.getContext('2d')!;
  const r = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  r(INK, 0, 2, 48, 28); r(INK, 2, 0, 44, 32);
  r('#ffeed5', 3, 3, 42, 26); r('#e2c79a', 3, 25, 42, 4);
  r(INK, 40, 0, 8, 5); c.clearRect(43, 0, 5, 3);
  r('#d5aa73', 7, 8, 15, 3); r('#d5aa73', 7, 14, 11, 3); r('#d5aa73', 7, 20, 13, 2);
  r('#008583', 26, 7, 14, 16); r('#ffeed5', 28, 9, 10, 12); r('#008583', 31, 11, 4, 8); r('#008583', 29, 13, 8, 4);
  return canvas;
}

const GLYPHS: readonly (readonly number[])[] = [
  [14, 27, 27, 27, 27, 27, 14], [6, 14, 6, 6, 6, 6, 15], [14, 27, 3, 6, 12, 24, 31], [30, 3, 3, 14, 3, 3, 30], [7, 11, 27, 27, 31, 3, 3],
  [31, 24, 30, 3, 3, 27, 14], [14, 24, 30, 27, 27, 27, 14], [31, 3, 6, 6, 12, 12, 12], [14, 27, 27, 14, 27, 27, 14], [14, 27, 27, 15, 3, 3, 14],
  [0, 0, 0, 31, 31, 0, 0], [6, 6, 6, 6, 0, 6, 6],
];
export const MINUS = 10, BANG = 11;
const GW = 7, GH = 9;
/** Damage numbers. Sized in whole pixels of the low-res frame, so every digit stays crisp. */
export class Digits extends Quads {
  private texture: THREE.CanvasTexture;
  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = GW * GLYPHS.length; canvas.height = GH;
    const c = canvas.getContext('2d')!;
    GLYPHS.forEach((rows, g) => {
      for (const ink of [true, false]) rows.forEach((bits, y) => {
        for (let x = 0; x < 5; x++) if (bits & (16 >> x)) {
          c.fillStyle = ink ? '#f00' : '#fff';
          if (ink) c.fillRect(g * GW + x, y, 3, 3);
          else c.fillRect(g * GW + x + 1, y + 1, 1, 1);
        }
      });
    });
    const texture = pixelTexture(canvas);
    const frame = { value: new THREE.Vector2(200, 400) };
    super(new THREE.ShaderMaterial({
      uniforms: { map: { value: texture }, uFrame: frame, uInk: { value: new THREE.Color(INK) } },
      // Solid, but in the see-through pass so jellies can't cover it.
      transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
      vertexShader: `
attribute vec3 iPos; attribute vec4 iPlace; attribute vec3 iColor; uniform vec2 uFrame; varying vec2 vUv; varying vec3 vColor;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(iPos, 1.0);
  vec2 px = floor((p.xy / p.w * 0.5 + 0.5) * uFrame) + iPlace.xy + (uv - vec2(0.0, 0.5)) * vec2(${GW}.0, ${GH}.0) * iPlace.z;
  vUv = vec2((iPlace.w + uv.x) / ${GLYPHS.length}.0, uv.y); vColor = iColor;
  gl_Position = p.w < 0.5 ? vec4(2.0) : vec4(px / uFrame * 2.0 - 1.0, 0.0, 1.0);
}`,
      fragmentShader: `
uniform sampler2D map; uniform vec3 uInk; varying vec2 vUv; varying vec3 vColor;
void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(mix(uInk, vColor, step(0.5, c.g)), 0.0); }`,
    }), { iPos: 3, iPlace: 4, iColor: 3 }, 96);
    this.texture = texture;
    this.mesh.renderOrder = 20;
    this.mesh.onBeforeRender = (renderer) => {
      const t = renderer.getRenderTarget();
      if (t) frame.value.set(t.width, t.height);
    };
  }
  /** `glyphs` left to right, centred on the point. `px` is whole pixels per dot. */
  add(x: number, y: number, z: number, glyphs: readonly number[], px: number, color: THREE.Color): void {
    const step = (GW - 1) * px;
    glyphs.forEach((g, i) => this.push(x, y, z, Math.round((i - glyphs.length / 2) * step), 0, px, g, color.r, color.g, color.b));
  }
  override dispose(): void {
    super.dispose();
    this.texture.dispose();
  }
}
