/** Shared paint and shapes for the placed things. Photo-crushed like the ground, one atlas and one material for all. */
import * as THREE from 'three';
import { Atlas, Build, LIGHT, LIGHT_GLSL, LOOK_VERTEX, type Patch, type Shape, type V3 } from '../kit';
import { bayer, clamp01, fbm, hash, noise } from './noise';
import { photo } from './textures';

export type Stuff = Parameters<typeof photo>[0];
export type Leaf = 'maple' | 'pine' | 'snowpine' | 'bamboo' | 'dry' | 'moss';
const LEAF: Record<Leaf, string[]> = {
  maple: ['#3d1d18', '#5f2a1f', '#84402a', '#a8653a', '#bd7f49'], pine: ['#161d17', '#26301f', '#3a472c', '#4f5d38', '#66734a'], snowpine: ['#1c252a', '#2e3b3e', '#4b5c60', '#a9b6c1', '#dce2e6'],
  bamboo: ['#28301d', '#3e4a2b', '#5a6a3b', '#7d8a55', '#98a068'], dry: ['#35261a', '#54402a', '#7a6040', '#9c8156', '#b59a6a'], moss: ['#1f2618', '#323b24', '#475232', '#5d6b46', '#74805a'],
};
/** `glow` above 1 means the shape sways: 1.5 a little, 2 a lot. */
export const sway = (amount: number): number => 1 + amount;

export class Props {
  readonly atlas = new Atlas(1024, 19); readonly material: THREE.ShaderMaterial; private readonly made = new Map<string, Patch>();
  constructor() {
    this.material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { map: { value: this.atlas.texture }, ...LIGHT },
      vertexShader: 'uniform float uTime; varying float vGlow;\n' + LOOK_VERTEX.replace('gl_Position', `float bend = max(0.0, tone.a - 1.0); vGlow = tone.a > 1.0 ? 0.0 : tone.a; float beat = floor(uTime * 8.0) / 8.0; at.x += bend * (sin(beat * 1.3 + at.x * 0.45 + at.y * 0.2) * 0.13 + sin(beat * 2.9 + at.y * 1.1) * 0.04); at.y += bend * sin(beat * 1.7 + at.x * 1.3) * 0.05; vAt = at.xyz; gl_Position`),
      fragmentShader: /* glsl */ `uniform sampler2D map; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt; varying float vGlow; ${LIGHT_GLSL}
void main() { vec4 t = texture2D(map, vUv); if (t.a < 0.5) discard; vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))); vec3 c = t.rgb * vTone.rgb; gl_FragColor = vec4(c * mix(lightAt(vAt, n), vec3(1.0), vGlow), 1.0); }`,
    });
  }
  private once(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, x: number, y: number) => void): Patch { let p = this.made.get(key); if (!p) this.made.set(key, p = this.atlas.patch(w, h, (q) => draw(q.ctx, q.x, q.y))); return p; }
  /** A piece of photo texture, sized in tiles so texels stay the same size on everything. */
  stuff(name: Stuff, w: number, h: number): Patch { const a = Math.max(3, Math.min(64, Math.ceil(w * 8) * 2)), b = Math.max(3, Math.min(64, Math.ceil(h * 8) * 2)); return this.once(`${name}${a}x${b}`, a, b, (c, x, y) => photo(name, c, x, y, a, b)); }
  /** Ragged clump of leaves, cut out. */
  leaves(kind: Leaf, w: number, h: number, seed: number): Patch {
    const cs = LEAF[kind]; return this.once(`${kind}${w}x${h}.${seed}`, w, h, (c, X, Y) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = ((x + 0.5) / w) * 2 - 1, ny = ((y + 0.5) / h) * 2 - 1, edge = 1 - Math.hypot(nx, kind === 'pine' || kind === 'snowpine' ? (ny > 0 ? ny * 1.5 : ny) : ny), clump = fbm(x / 5, y / 4, 64, 64, 3, seed * 7 + 1), bit = hash(x, y, seed);
      if (edge + (clump - 0.5) * 0.95 + (bit - 0.5) * 0.26 < 0.1) continue; let v = 0.62 - ny * 0.42 - nx * 0.12 + (clump - 0.5) * 1.5 + (bit - 0.5) * 0.3; if (kind === 'snowpine') v = clump + (bit - 0.5) * 0.2 - ny * 0.5 > 0.56 && ny < 0.45 ? 0.7 + bit * 0.3 : 0.1 + clamp01(v) * 0.42;
      c.fillStyle = cs[Math.max(0, Math.min(cs.length - 1, Math.floor(clamp01(v) * cs.length + bayer(x, y) * 0.7)))]!; c.fillRect(X + x, Y + y, 1, 1);
    } });
  }
  /** Hand-drawn picture, for the few things with writing or lattice on them. */
  art(key: string, w: number, h: number, dots: (x: number, y: number) => string | null): Patch { return this.once(key, w, h, (c, X, Y) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = dots(x, y); if (s) { c.fillStyle = s; c.fillRect(X + x, Y + y, 1, 1); } } }); }
  dispose(): void { this.atlas.dispose(); this.material.dispose(); }
}

/** A builder that knows its materials: sizes the texture to the face so nothing stretches. */
export class Kit {
  readonly b = new Build();
  constructor(readonly p: Props) {}
  box(name: Stuff, at: V3, size: V3, o: Omit<Shape, 'at' | 'patch'> & { taper?: number | readonly [number, number]; lean?: readonly [number, number]; from?: 'base' | 'top'; front?: Patch } = {}): this {
    const [w, h, d] = size, f = this.p.stuff(name, w, h), s = this.p.stuff(name, d, h), t = this.p.stuff(name, w, d); this.b.box({ from: 'base', taper: 0.95, ...o, at, size, faces: { front: o.front ?? f, back: f, left: s, right: s, top: t, bottom: t } }); return this;
  }
  turned(name: Stuff, at: V3, profile: readonly (readonly [number, number])[], o: Omit<Shape, 'at' | 'patch'> & { sides?: number; squash?: number; colors?: string[] } = {}): this { const r = Math.max(...profile.map((q) => q[0])), h = Math.abs(profile.at(-1)![1] - profile[0]![1]); this.b.lathe({ ...o, at, profile, patch: this.p.stuff(name, r * 6, h) }); return this; }
  rod(name: Stuff, points: readonly V3[], radii: number | readonly number[], o: Omit<Shape, 'patch'> & { sides?: number } = {}): this { this.b.tube({ sides: 5, ...o, points, radii, patch: this.p.stuff(name, 0.5, 1) }); return this; }
  /** Swaying clump of leaves: a dark card behind, a bright one in front, and a sloped one so the top shows. */
  clump(kind: Leaf, x: number, y: number, z: number, w: number, h: number, seed: number, wave = 0.6): this {
    const pw = Math.min(56, Math.round(w * 16)), ph = Math.min(48, Math.round(h * 16)), a = this.p.leaves(kind, pw, ph, seed % 3), c = this.p.leaves(kind, pw, ph, (seed + 1) % 3), t = (hash(seed, 1) - 0.5) * 0.3, g = sway(wave);
    this.b.card({ at: [x + 0.12, y - 0.06, z - 0.34], rot: [0, 0.2, t], size: [w * 0.96, h], patch: c, color: '#a8a8a8', glow: g }).card({ at: [x, y, z + 0.3], rot: [-0.18, -0.16, -t], size: [w, h], patch: a, glow: g }).card({ at: [x - 0.05, y + h * 0.18, z], rot: [-1.05, 0, t], size: [w * 0.9, h * 0.95], patch: c, color: '#e2e2e2', glow: g }); return this;
  }
  /** Upturned temple roof. `y` is the eave line; corners lift by `lift`. */
  roof(x: number, y: number, z: number, w: number, d: number, h: number, lift = 0.4, name: Stuff = 'rooftile'): this {
    const N = 6, eave = (t: number): number => y + Math.abs(t) ** 2.6 * lift, ridge = 0.62, b = this.b, patch = this.p.stuff(name, w / N, Math.hypot(h, d / 2)), dark = this.p.stuff('planks', w / N, 0.4);
    for (let i = 0; i < N; i++) { const a = (i / N) * 2 - 1, c = ((i + 1) / N) * 2 - 1, A = x + a * w / 2, C = x + c * w / 2, Ra = x + a * ridge * w / 2, Rc = x + c * ridge * w / 2, mid = (t: number) => y + h * 0.36 + Math.abs(t) ** 2.6 * lift * 0.4, Ma = x + a * w * 0.42, Mc = x + c * w * 0.42;
      for (const s of [1, -1]) { b.poly({ patch, points: [[A, eave(a), z + s * d / 2], [C, eave(c), z + s * d / 2], [Mc, mid(c), z + s * d * 0.27], [Ma, mid(a), z + s * d * 0.27]], color: s < 0 ? '#888888' : '#ffffff' }); b.poly({ patch, points: [[Ma, mid(a), z + s * d * 0.27], [Mc, mid(c), z + s * d * 0.27], [Rc, y + h, z], [Ra, y + h, z]], color: s < 0 ? '#777777' : '#e8e8e8' }); }
      b.poly({ patch: dark, points: [[A, eave(a) - 0.12, z + d / 2 + 0.01], [C, eave(c) - 0.12, z + d / 2 + 0.01], [C, eave(c) + 0.02, z + d / 2 + 0.03], [A, eave(a) + 0.02, z + d / 2 + 0.03]], color: '#c98a6a' }); b.poly({ patch: dark, points: [[A, eave(a) - 0.1, z + d / 2], [C, eave(c) - 0.1, z + d / 2], [C, eave(c) - 0.1, z - d / 2], [A, eave(a) - 0.1, z - d / 2]], color: '#6a5a50' }); }
    for (const s of [1, -1]) b.poly({ points: [[x + s * w / 2, y + lift, z + d / 2], [x + s * w / 2, y + lift, z - d / 2], [x + s * ridge * w / 2, y + h, z]], color: '#2c3b3e' });
    this.box('rooftile', [x, y + h - 0.05, z], [w * ridge + 0.1, 0.17, 0.2], { taper: 0.9 }); for (const s of [1, -1]) this.box('rooftile', [x + s * (w * ridge / 2 + 0.02), y + h - 0.02, z], [0.16, 0.34, 0.2], { rot: [0, 0, -s * 0.35] }); return this;
  }
  done(): THREE.BufferGeometry { return this.b.geometry(); }
}
export { noise };
