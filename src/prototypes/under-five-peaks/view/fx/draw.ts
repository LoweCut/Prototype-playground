/**
 * How every effect gets to the screen: two kinds of batch, each one draw call.
 *   Sheet  a triangle list rebuilt each frame: flat, hard-edged shapes and hand-pixelled sprites. Fading is a dither, never a blend.
 *   Cubes  instanced boxes: chips, dust, arrows, coals.
 */
import * as THREE from 'three';
import { type Atlas, LIGHT, LIGHT_GLSL, lookMaterial, type Patch, type RGB } from '../kit';

const VERTEX = /* glsl */ `
attribute vec4 tone; attribute float fade; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt; varying float vFade;
void main() { vUv = uv; vTone = tone; vFade = fade; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FRAGMENT = /* glsl */ `
uniform sampler2D map; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt; varying float vFade; ${LIGHT_GLSL}
void main() {
  vec4 t = texture2D(map, vUv); if (t.a < 0.5 || bayer4(gl_FragCoord.xy) > vFade) discard;
  gl_FragColor = vec4(t.rgb * vTone.rgb * mix(lightAt(vAt, vec3(0.0, 0.0, 1.0)), vec3(1.0), vTone.a), 1.0);
}`;

export class Sheet {
  readonly mesh: THREE.Mesh;
  /** Depth of what's drawn next. */ z = 0;
  private r = 1; private g = 1; private b = 1; private glow = 1; private fade = 1;
  private n = 0;
  private readonly pos: Float32Array; private readonly uv: Float32Array; private readonly tone: Float32Array; private readonly dim: Float32Array;
  private readonly attributes: THREE.BufferAttribute[]; private readonly material: THREE.ShaderMaterial;
  constructor(texture: THREE.Texture, private readonly white: Patch, private readonly max: number, over: boolean) {
    this.pos = new Float32Array(max * 3); this.uv = new Float32Array(max * 2); this.tone = new Float32Array(max * 4); this.dim = new Float32Array(max);
    const geometry = new THREE.BufferGeometry(), a = (name: string, data: Float32Array, size: number) => { const at = new THREE.BufferAttribute(data, size).setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, at); return at; };
    this.attributes = [a('position', this.pos, 3), a('uv', this.uv, 2), a('tone', this.tone, 4), a('fade', this.dim, 1)];
    this.material = new THREE.ShaderMaterial({ uniforms: { map: { value: texture }, ...LIGHT }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, depthTest: !over, depthWrite: !over });
    this.mesh = new THREE.Mesh(geometry, this.material); this.mesh.frustumCulled = false; if (over) this.mesh.renderOrder = 60;
  }
  begin(): void { this.n = 0; }
  end(): void {
    this.mesh.geometry.setDrawRange(0, this.n); this.mesh.visible = this.n > 0;
    if (this.n) for (const a of this.attributes) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
  get used(): number { return this.n; }
  /** glow 1 lights itself, 0 is lit by the world. fade 1-0 thins out as a dither. */
  ink(c: RGB, glow = 1, fade = 1): this { this.r = c[0]; this.g = c[1]; this.b = c[2]; this.glow = glow; this.fade = fade; return this; }
  private v(x: number, y: number, z: number, u: number, w: number): void {
    const i = this.n++; this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.uv[i * 2] = u; this.uv[i * 2 + 1] = w;
    this.tone[i * 4] = this.r; this.tone[i * 4 + 1] = this.g; this.tone[i * 4 + 2] = this.b; this.tone[i * 4 + 3] = this.glow; this.dim[i] = this.fade;
  }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    if (this.n + 3 > this.max) return; const { u0: u, v0: w } = this.white, z = this.z;
    this.v(ax, ay, z, u, w); this.v(bx, by, z, u, w); this.v(cx, cy, z, u, w);
  }
  quad(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): void { this.tri(ax, ay, bx, by, cx, cy); this.tri(ax, ay, cx, cy, dx, dy); }
  /** A stroke that can taper. */
  line(x1: number, y1: number, x2: number, y2: number, w0: number, w1 = w0): void {
    const d = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / d / 2, ny = (x2 - x1) / d / 2;
    this.quad(x1 - nx * w0, y1 - ny * w0, x2 - nx * w1, y2 - ny * w1, x2 + nx * w1, y2 + ny * w1, x1 + nx * w0, y1 + ny * w0);
  }
  rect(x: number, y: number, w: number, h: number, angle = 0): void {
    const c = Math.cos(angle), s = Math.sin(angle), ax = (c * w) / 2, ay = (s * w) / 2, bx = (-s * h) / 2, by = (c * h) / 2;
    this.quad(x - ax - bx, y - ay - by, x + ax - bx, y + ay - by, x + ax + bx, y + ay + by, x - ax + bx, y - ay + by);
  }
  disc(x: number, y: number, r: number, sides = 10, rot = 0, squash = 1): void {
    for (let i = 0; i < sides; i++) { const a = rot + (i / sides) * Math.PI * 2, b = rot + ((i + 1) / sides) * Math.PI * 2; this.tri(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * squash, x + Math.cos(b) * r, y + Math.sin(b) * r * squash); }
  }
  /** `part` < 1 leaves gaps between the segments: a dashed ring. */
  ring(x: number, y: number, r: number, w: number, sides = 20, part = 1, rot = 0, squash = 1): void {
    const q = Math.max(0, r - w);
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2, b = rot + ((i + part) / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a) * squash, cb = Math.cos(b), sb = Math.sin(b) * squash;
      this.quad(x + ca * q, y + sa * q, x + ca * r, y + sa * r, x + cb * r, y + sb * r, x + cb * q, y + sb * q);
    }
  }
  /** Crescent from angle a0 (thin tail) to a1 (fat head). Outer edge at r, `w` wide at its fattest; `gap` breaks it into pieces. */
  arc(x: number, y: number, r: number, w: number, a0: number, a1: number, sides = 9, gap = 0, squash = 1): void {
    const width = (k: number) => w * Math.pow(Math.max(0, k), 0.7) * (k > 0.88 ? (1 - k) / 0.12 : 1);
    for (let i = 0; i < sides; i++) {
      const k0 = i / sides, k1 = (i + 1 - gap) / sides, a = a0 + (a1 - a0) * k0, b = a0 + (a1 - a0) * k1, p = r - width(k0), q = r - width(k1), ca = Math.cos(a), sa = Math.sin(a) * squash, cb = Math.cos(b), sb = Math.sin(b) * squash;
      this.quad(x + ca * p, y + sa * p, x + ca * r, y + sa * r, x + cb * r, y + sb * r, x + cb * q, y + sb * q);
    }
  }
  /** Spiky burst. `long` stretches the spikes that lie along `angle`. */
  star(x: number, y: number, r: number, inner: number, points: number, angle: number, long = 1): void {
    const n = points * 2; let px = 0, py = 0;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, along = Math.max(0, Math.cos(a)), q = i & 1 ? r * inner : r * (1 + (long - 1) * along * along * along) * (i % 4 ? 0.72 : 1), X = x + Math.cos(a + angle) * q, Y = y + Math.sin(a + angle) * q;
      if (i) this.tri(x, y, px, py, X, Y); px = X; py = Y;
    }
  }
  /** Lightning. The same seed gives the same bolt. */
  zig(x1: number, y1: number, x2: number, y2: number, w: number, wild: number, seed: number, bends = 5): void {
    const nx = -(y2 - y1), ny = x2 - x1, d = Math.hypot(nx, ny) || 1; let px = x1, py = y1;
    for (let i = 1; i <= bends; i++) { const k = i / bends, off = i === bends ? 0 : (hash(seed + i * 7) - 0.5) * 2 * wild, X = x1 + (x2 - x1) * k + (nx / d) * off, Y = y1 + (y2 - y1) * k + (ny / d) * off; this.line(px, py, X, Y, w * (1 - 0.6 * (k - 1 / bends)), w * (1 - 0.6 * k)); px = X; py = Y; }
  }
  sprite(p: Patch, x: number, y: number, w: number, h: number, angle = 0, flip = false): void {
    if (this.n + 6 > this.max) return;
    const c = Math.cos(angle), s = Math.sin(angle), ax = (c * w) / 2, ay = (s * w) / 2, bx = (-s * h) / 2, by = (c * h) / 2, z = this.z, u0 = flip ? p.u1 : p.u0, u1 = flip ? p.u0 : p.u1;
    this.v(x - ax - bx, y - ay - by, z, u0, p.v0); this.v(x + ax - bx, y + ay - by, z, u1, p.v0); this.v(x + ax + bx, y + ay + by, z, u1, p.v1);
    this.v(x - ax - bx, y - ay - by, z, u0, p.v0); this.v(x + ax + bx, y + ay + by, z, u1, p.v1); this.v(x - ax + bx, y - ay + by, z, u0, p.v1);
  }
  /** Upright picture turning about Y. */
  card(p: Patch, x: number, y: number, z: number, w: number, h: number, yaw: number): void {
    if (this.n + 6 > this.max) return; const c = (Math.cos(yaw) * w) / 2, s = (Math.sin(yaw) * w) / 2, y0 = y - h / 2, y1 = y + h / 2;
    this.v(x - c, y0, z + s, p.u0, p.v0); this.v(x + c, y0, z - s, p.u1, p.v0); this.v(x + c, y1, z - s, p.u1, p.v1);
    this.v(x - c, y0, z + s, p.u0, p.v0); this.v(x + c, y1, z - s, p.u1, p.v1); this.v(x - c, y1, z + s, p.u0, p.v1);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); }
}

export class Cubes {
  readonly mesh: THREE.InstancedMesh; n = 0;
  private readonly tone: THREE.InstancedBufferAttribute; private readonly material: THREE.ShaderMaterial;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'ZYX'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  private fx = 0; private fy = 0; private fz = 0; private fa = 0; private froll = 0; private fc = 1; private fs = 0; private fscale = 1;
  constructor(atlas: Atlas, private readonly max: number) {
    const box = new THREE.BoxGeometry(1, 1, 1), uv = box.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, atlas.plain.u0, atlas.plain.v0);
    box.deleteAttribute('normal'); this.tone = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); box.setAttribute('tone', this.tone);
    this.material = lookMaterial(atlas.texture, { side: THREE.FrontSide }); this.mesh = new THREE.InstancedMesh(box, this.material, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  begin(): void { this.n = 0; }
  end(): void {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (!this.n) return;
    for (const a of [this.tone, this.mesh.instanceMatrix]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
  /** rz turns in the picture plane, then ry, rx. */
  put(x: number, y: number, z: number, w: number, h: number, d: number, rx: number, ry: number, rz: number, c: RGB, glow = 0, shade = 1): void {
    if (this.n >= this.max) return;
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(w, h, d)); this.mesh.setMatrixAt(this.n, this.m); this.tone.setXYZW(this.n, c[0] * shade, c[1] * shade, c[2] * shade, glow); this.n++;
  }
  /** Small models: set a frame, then add boxes in its own space. +X is forward along `angle`; roll turns about that. */
  at(x: number, y: number, z: number, angle: number, roll = 0, scale = 1): this { this.fx = x; this.fy = y; this.fz = z; this.fa = angle; this.froll = roll; this.fc = Math.cos(angle); this.fs = Math.sin(angle); this.fscale = scale; return this; }
  part(ox: number, oy: number, oz: number, w: number, h: number, d: number, c: RGB, glow = 0): this {
    const k = this.fscale, cr = Math.cos(this.froll), sr = Math.sin(this.froll), y = (oy * cr - oz * sr) * k, z = (oy * sr + oz * cr) * k, x = ox * k;
    this.put(this.fx + x * this.fc - y * this.fs, this.fy + x * this.fs + y * this.fc, this.fz + z, w * k, h * k, d * k, this.froll, 0, this.fa, c, glow); return this;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); this.mesh.dispose(); }
}

/** Repeatable 0-1 noise from a number: shapes that flicker without a random call per frame. */
export function hash(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
