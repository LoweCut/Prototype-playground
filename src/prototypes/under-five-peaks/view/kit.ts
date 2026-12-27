/**
 * The one look every model shares. Colours are plain gamma-space sRGB from hex to screen: no THREE.Color, no tone
 * mapping, no colour conversion anywhere. One shader multiplies texture × vertex colour × the tile light grid × facet shade.
 *
 *   const atlas = new Atlas(256);
 *   const fur = atlas.patch(16, 16, (p) => p.fill('#6b4e38').speckle('#5a402d', 0.2).rows(3, 4, { k: '#201610' }, ['k..k']));
 *   const b = new Build();
 *   b.box({ at: [0, 0.5, 0], size: [0.6, 0.7, 0.4], taper: 0.85, patch: fur, faces: { front: shirt } });
 *   const mesh = b.mesh(atlas);
 */
import * as THREE from 'three';

export type RGB = readonly [number, number, number];
export function rgb(hex: string): RGB { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
export function mixRgb(a: RGB, b: RGB, t: number): RGB { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
/** Small repeatable random. */
export function seeded(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const ease = (from: number, to: number, dt: number, tau: number): number => from + (to - from) * (1 - Math.exp(-dt / tau));

// ---------------------------------------------------------------- light, shared by every material (view/light.ts writes it)
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
export const MAX_POINTS = 6;
export const LIGHT = {
  /** RGB light per tile, linear filtered. */ uLight: { value: white as THREE.Texture },
  /** World rectangle it covers: x, y, w, h. */ uLightRect: { value: new THREE.Vector4(-1e4, -1e4, 2e4, 2e4) },
  /** Moving lamps: x, y, z, radius; and colour × strength. */
  uPoints: { value: Array.from({ length: MAX_POINTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uPointColors: { value: Array.from({ length: MAX_POINTS }, () => new THREE.Vector3()) },
  /** 1 = full light everywhere (icons, title, model review). */ uFlat: { value: 0 },
  uTime: { value: 0 },
};

// ---------------------------------------------------------------- pixel painting
export interface Patch { u0: number; v0: number; u1: number; v1: number; w: number; h: number }
export class Pixels {
  constructor(readonly ctx: CanvasRenderingContext2D, readonly x: number, readonly y: number, readonly w: number, readonly h: number, private readonly random: () => number) {}
  fill(c: string): this { return this.rect(0, 0, this.w, this.h, c); }
  rect(x: number, y: number, w: number, h: number, c: string): this { const x0 = Math.max(0, x), y0 = Math.max(0, y); this.ctx.fillStyle = c; this.ctx.fillRect(this.x + x0, this.y + y0, Math.min(this.w, x + w) - x0, Math.min(this.h, y + h) - y0); return this; }
  dot(x: number, y: number, c: string): this { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.rect(x, y, 1, 1, c) : this; }
  clear(x: number, y: number, w = 1, h = 1): this { this.ctx.clearRect(this.x + x, this.y + y, w, h); return this; }
  /** Scatter single pixels over a share of the patch. */
  speckle(c: string, share: number): this { for (let i = 0; i < this.w * this.h * share; i++) this.dot(Math.floor(this.random() * this.w), Math.floor(this.random() * this.h), c); return this; }
  /** Bands from top to bottom, dithered at the joins. */
  bands(...colors: string[]): this { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const f = ((y + 0.5) / this.h) * colors.length + (((x + y) & 1) ? 0.22 : -0.22); this.dot(x, y, colors[Math.max(0, Math.min(colors.length - 1, Math.floor(f)))]!); } return this; }
  /** Draw from characters: each maps to a colour, '.' and ' ' are skipped. */
  rows(x: number, y: number, key: Record<string, string>, rows: string[]): this { rows.forEach((row, j) => [...row].forEach((ch, i) => { const c = key[ch]; if (c) this.dot(x + i, y + j, c); })); return this; }
}
/** One canvas holding many small hand-pixelled patches. Patches are laid out in shelves with a 1px bleed. */
export class Atlas {
  readonly canvas: HTMLCanvasElement; readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D; private x = 5; private y = 0; private shelf = 6;
  /** Plain white: the default patch, so vertex colour alone shows. */ readonly plain: Patch;
  private readonly random: () => number; private mat: THREE.ShaderMaterial | null = null;
  constructor(readonly size = 256, seed = 7) {
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!; this.random = seeded(seed);
    this.ctx.fillStyle = '#fff'; this.ctx.fillRect(0, 0, 4, 4); this.plain = { u0: 2 / size, v0: 1 - 2 / size, u1: 2 / size, v1: 1 - 2 / size, w: 1, h: 1 };
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter; this.texture.generateMipmaps = false; this.texture.colorSpace = THREE.NoColorSpace;
  }
  patch(w: number, h: number, draw: (p: Pixels) => void): Patch {
    if (this.x + w + 2 > this.size) { this.x = 0; this.y += this.shelf; this.shelf = 0; }
    if (this.y + h + 2 > this.size) throw new Error(`Atlas full: ${this.size}`);
    const x = this.x + 1, y = this.y + 1, { ctx, canvas, size } = this;
    draw(new Pixels(ctx, x, y, w, h, this.random));
    ctx.drawImage(canvas, x, y, 1, h, x - 1, y, 1, h); ctx.drawImage(canvas, x + w - 1, y, 1, h, x + w, y, 1, h);
    ctx.drawImage(canvas, x - 1, y, w + 2, 1, x - 1, y - 1, w + 2, 1); ctx.drawImage(canvas, x - 1, y + h - 1, w + 2, 1, x - 1, y + h, w + 2, 1);
    this.x += w + 2; this.shelf = Math.max(this.shelf, h + 2); this.texture.needsUpdate = true;
    return { u0: x / size, v0: 1 - (y + h) / size, u1: (x + w) / size, v1: 1 - y / size, w, h };
  }
  get material(): THREE.ShaderMaterial { return (this.mat ??= lookMaterial(this.texture)); }
  dispose(): void { this.texture.dispose(); this.mat?.dispose(); }
}

// ---------------------------------------------------------------- the material
export const LOOK_VERTEX = /* glsl */ `
attribute vec4 tone; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt;
void main() {
  vUv = uv; vTone = tone;
  #ifdef USE_INSTANCING
    vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
    #ifdef USE_INSTANCING_COLOR
      vTone.rgb *= instanceColor;
    #endif
  #else
    vec4 at = modelMatrix * vec4(position, 1.0);
  #endif
  vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
}`;
/** Light arriving at world point `at` with facet normal `n`. Paste into other shaders that need to match. */
export const LIGHT_GLSL = /* glsl */ `
uniform sampler2D uLight; uniform vec4 uLightRect; uniform vec4 uPoints[${MAX_POINTS}]; uniform vec3 uPointColors[${MAX_POINTS}]; uniform float uFlat, uTime;
vec3 lightAt(vec3 at, vec3 n) {
  float facet = 0.74 + 0.2 * n.y + 0.12 * n.z + 0.08 * n.x;
  vec3 l = mix(texture2D(uLight, (at.xy - uLightRect.xy) / uLightRect.zw).rgb, vec3(1.0), uFlat) * facet;
  for (int i = 0; i < ${MAX_POINTS}; i++) {
    vec3 d = uPoints[i].xyz - at; float r = uPoints[i].w; if (r <= 0.0) continue;
    float f = max(0.0, 1.0 - dot(d, d) / (r * r)); l += uPointColors[i] * f * f * (0.55 + 0.45 * max(0.0, dot(normalize(d + vec3(0.0, 0.0, 0.5)), n)));
  }
  return min(l, vec3(1.35));
}
float bayer4(vec2 p) { vec2 a = mod(floor(p), 4.0), hi = floor(a / 2.0), lo = mod(a, 2.0); return (4.0 * (2.0 * lo.x + 3.0 * lo.y - 4.0 * lo.x * lo.y) + 2.0 * hi.x + 3.0 * hi.y - 4.0 * hi.x * hi.y + 0.5) / 16.0; }`;
/** `tone` is vertex colour in rgb and glow (0 lit by the world, 1 lights itself) in a. */
export function lookMaterial(map: THREE.Texture, options: { side?: THREE.Side } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: options.side ?? THREE.DoubleSide,
    uniforms: { map: { value: map }, uFlash: { value: 0 }, uFade: { value: 1 }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, ...LIGHT },
    vertexShader: LOOK_VERTEX,
    fragmentShader: /* glsl */ `
uniform sampler2D map; uniform float uFlash, uFade; uniform vec4 uTint; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt; ${LIGHT_GLSL}
void main() {
  vec4 t = texture2D(map, vUv); if (t.a < 0.5 || bayer4(gl_FragCoord.xy) > uFade) discard;
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  vec3 c = t.rgb * vTone.rgb; c = mix(c, uTint.rgb * (0.35 + dot(c, vec3(0.3, 0.6, 0.1))), uTint.a);
  c *= mix(lightAt(vAt, n), vec3(1.0), vTone.a);
  gl_FragColor = vec4(mix(c, vec3(1.0, 0.97, 0.9), uFlash), 1.0);
}`,
  });
}
/** Per-creature state for shared materials: set the numbers, every mesh under the root follows. */
export interface Fx { flash: number; fade: number; /** r, g, b, amount: gold for `bind`, ash for the dead */ tint: [number, number, number, number] }
export const newFx = (): Fx => ({ flash: 0, fade: 1, tint: [1, 1, 1, 0] });
/** Call after assembling a model, and again for any part added later. */
export function bindFx(root: THREE.Object3D, fx: Fx): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.onBeforeRender = (_r, _s, _c, _g, material) => {
      const m = material as THREE.ShaderMaterial; if (!m.uniforms?.uFlash) return;
      m.uniforms.uFlash.value = fx.flash; m.uniforms.uFade!.value = fx.fade; (m.uniforms.uTint!.value as THREE.Vector4).set(...fx.tint); m.uniformsNeedUpdate = true;
    };
  });
}

// ---------------------------------------------------------------- building low-poly shapes
export type V3 = readonly [number, number, number];
export interface Shape {
  at?: V3; /** Euler XYZ, radians, about `at`. */ rot?: V3;
  color?: string; /** 0-1 */ glow?: number; patch?: Patch;
}
export interface Box extends Shape {
  size: V3; /** Scale of the top against the bottom: both ways, or [x, z]. */ taper?: number | readonly [number, number];
  /** Shift of the top: [x, z]. */ lean?: readonly [number, number];
  /** Different patches or colours per face. front is +Z, left is +X (the creature's own left). */
  faces?: Partial<Record<'front' | 'back' | 'left' | 'right' | 'top' | 'bottom', Patch | string>>;
  /** 'base': `at` is the middle of the bottom face. Default is the centre. */ from?: 'base' | 'top';
}
export class Build {
  private readonly pos: number[] = []; private readonly uvs: number[] = []; private readonly tone: number[] = [];
  private readonly m = new THREE.Matrix4(); private readonly v = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler();
  private set(s: Shape): { c: RGB; g: number } { const at = s.at ?? [0, 0, 0], r = s.rot ?? [0, 0, 0]; this.m.compose(this.v.set(at[0], at[1], at[2]), this.q.setFromEuler(this.e.set(r[0], r[1], r[2])), new THREE.Vector3(1, 1, 1)); return { c: rgb(s.color ?? '#ffffff'), g: s.glow ?? 0 }; }
  private put(p: V3, u: number, v: number, c: RGB, g: number): void { this.v.set(p[0], p[1], p[2]).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z); this.uvs.push(u, v); this.tone.push(c[0], c[1], c[2], g); }
  /** a b c d counter-clockwise from bottom-left. */
  private face(a: V3, b: V3, c: V3, d: V3, patch: Patch | undefined, tint: RGB, g: number): void {
    const p = patch ?? WHITE;
    this.put(a, p.u0, p.v0, tint, g); this.put(b, p.u1, p.v0, tint, g); this.put(c, p.u1, p.v1, tint, g);
    this.put(a, p.u0, p.v0, tint, g); this.put(c, p.u1, p.v1, tint, g); this.put(d, p.u0, p.v1, tint, g);
  }
  box(o: Box): this {
    const { c, g } = this.set(o), [w, h, d] = o.size, t = o.taper ?? 1, tx = typeof t === 'number' ? t : t[0], tz = typeof t === 'number' ? t : t[1], [lx, lz] = o.lean ?? [0, 0];
    const y0 = o.from === 'base' ? 0 : o.from === 'top' ? -h : -h / 2, y1 = y0 + h, x = w / 2, z = d / 2;
    const p = (sx: number, top: boolean, sz: number): V3 => top ? [sx * x * tx + lx, y1, sz * z * tz + lz] : [sx * x, y0, sz * z];
    const f = (name: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom', a: V3, b: V3, cc: V3, dd: V3) => { const s = o.faces?.[name]; this.face(a, b, cc, dd, typeof s === 'object' ? s : typeof s === 'string' ? undefined : o.patch, typeof s === 'string' ? rgb(s) : c, g); };
    f('front', p(-1, false, 1), p(1, false, 1), p(1, true, 1), p(-1, true, 1)); f('back', p(1, false, -1), p(-1, false, -1), p(-1, true, -1), p(1, true, -1));
    f('left', p(1, false, 1), p(1, false, -1), p(1, true, -1), p(1, true, 1)); f('right', p(-1, false, -1), p(-1, false, 1), p(-1, true, 1), p(-1, true, -1));
    f('top', p(-1, true, 1), p(1, true, 1), p(1, true, -1), p(-1, true, -1)); f('bottom', p(-1, false, -1), p(1, false, -1), p(1, false, 1), p(-1, false, 1));
    return this;
  }
  /** Turned shape round Y. profile: [radius, y] from bottom to top. squash scales z. */
  lathe(o: Shape & { profile: readonly (readonly [number, number])[]; sides?: number; squash?: number; colors?: string[] }): this {
    const { c, g } = this.set(o), n = o.sides ?? 6, s = o.squash ?? 1, P = o.patch ?? WHITE;
    for (let j = 0; j + 1 < o.profile.length; j++) { const [r0, y0] = o.profile[j]!, [r1, y1] = o.profile[j + 1]!, tint = o.colors?.[j] ? rgb(o.colors[j]!) : c, v0 = P.v0 + ((P.v1 - P.v0) * j) / (o.profile.length - 1), v1 = P.v0 + ((P.v1 - P.v0) * (j + 1)) / (o.profile.length - 1);
      for (let i = 0; i < n; i++) { const a = ((i - 0.5) / n) * Math.PI * 2, b = ((i + 0.5) / n) * Math.PI * 2, q = (r: number, y: number, t: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r * s];
        this.face(q(r0, y0, a), q(r0, y0, b), q(r1, y1, b), q(r1, y1, a), { ...P, u0: P.u0 + ((P.u1 - P.u0) * i) / n, u1: P.u0 + ((P.u1 - P.u0) * (i + 1)) / n, v0, v1 }, tint, g); } }
    return this;
  }
  /** Bent rod through points: tails, horns, plumes, handles. radii per point, or one. */
  tube(o: Shape & { points: readonly V3[]; radii: number | readonly number[]; sides?: number; colors?: string[] }): this {
    const { c, g } = this.set(o), n = o.sides ?? 4, pts = o.points.map((p) => new THREE.Vector3(...p)), P = o.patch ?? WHITE, rings: V3[][] = [];
    pts.forEach((p, i) => { const dir = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p).normalize(), side = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(dir, side).normalize(), v = new THREE.Vector3().crossVectors(u, dir), r = typeof o.radii === 'number' ? o.radii : o.radii[i] ?? 0.01;
      rings.push(Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * Math.PI * 2; return [p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r] as V3; })); });
    for (let i = 0; i + 1 < rings.length; i++) { const tint = o.colors?.[i] ? rgb(o.colors[i]!) : c; for (let k = 0; k < n; k++) this.face(rings[i]![k]!, rings[i]![(k + 1) % n]!, rings[i + 1]![(k + 1) % n]!, rings[i + 1]![k]!, P, tint, g); }
    for (const [ring, p] of [[rings[0]!, pts[0]!], [rings.at(-1)!, pts.at(-1)!]] as const) for (let k = 0; k < n; k++) this.tri([p.x, p.y, p.z], ring[k]!, ring[(k + 1) % n]!, rgb(o.color ?? '#ffffff'), g);
    return this;
  }
  private tri(a: V3, b: V3, c: V3, tint: RGB, g: number): void { for (const p of [a, b, c]) this.put(p, WHITE.u0, WHITE.v0, tint, g); }
  /** Flat polygon, fan from the first point; or a textured quad if 4 points (from bottom-left, counter-clockwise) and a patch. */
  poly(o: Shape & { points: readonly V3[] }): this { const { c, g } = this.set(o), p = o.points; if (p.length === 4) this.face(p[0]!, p[1]!, p[2]!, p[3]!, o.patch, c, g); else for (let i = 1; i + 1 < p.length; i++) this.tri(p[0]!, p[i]!, p[i + 1]!, c, g); return this; }
  /** Upright picture on a card facing +Z; transparent pixels are cut out. Give it depth with a second card. */
  card(o: Shape & { size: readonly [number, number]; patch: Patch }): this { const [w, h] = o.size; return this.poly({ ...o, points: [[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]] }); }
  /** Copy everything so far, mirrored across x: build one side, then call it. */
  mirror(): this { const n = this.pos.length / 3; for (let i = 0; i < n; i++) { this.pos.push(-this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!); this.uvs.push(this.uvs[i * 2]!, this.uvs[i * 2 + 1]!); for (let k = 0; k < 4; k++) this.tone.push(this.tone[i * 4 + k]!); } return this; }
  get triangles(): number { return this.pos.length / 9; }
  geometry(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2)); g.setAttribute('tone', new THREE.Float32BufferAttribute(this.tone, 4)); g.computeBoundingSphere(); return g; }
  mesh(atlas: Atlas): THREE.Mesh { return new THREE.Mesh(this.geometry(), atlas.material); }
}
/** Texel 2,2 of any 256 atlas is white. Other sizes: (2 / size). Kept tiny so it works for 128-1024. */
const WHITE: Patch = { u0: 0.0035, v0: 1 - 0.0035, u1: 0.0035, v1: 1 - 0.0035, w: 1, h: 1 };

/** Free the geometry under a node. Materials and atlases are freed by whoever made them. */
export function disposeTree(root: THREE.Object3D): void { root.traverse((n) => { if (n instanceof THREE.Mesh) n.geometry.dispose(); }); root.removeFromParent(); }
