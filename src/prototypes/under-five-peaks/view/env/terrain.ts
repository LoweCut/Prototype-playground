/**
 * The ground: 16×16-tile chunks, each one mesh with only the faces that can be seen. Tiles run from z = -1 to 1, back walls
 * sit at -1. Corners are nudged the same way for every tile that shares them, and exposed front edges are bevelled.
 */
import * as THREE from 'three';
import { T, W } from '../../ids';
import type { Frame } from '../../types';
import type { World } from '../../sim/grid';
import { LIGHT, LIGHT_GLSL } from '../kit';
import { hash, noise } from './noise';
import { TEXELS, TileTextures, type Block, type StripName } from './textures';

export const CHUNK = 16;
const BEVEL = 0.72, PULL = 0.13, BUDGET = 3;

/** Same light as every model; texel alpha is self-light (see textures.ts). `tone` darkens. */
export function groundMaterial(map: THREE.Texture, options: { polygonOffset?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: map }, ...LIGHT }, polygonOffset: options.polygonOffset ?? false, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `attribute vec4 tone; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt; uniform float uTime;
void main() { vUv = uv; vTone = tone; vec3 p = position; float sway = 1.0 - tone.a; p.x += sway * 0.12 * floor(sin(floor(uTime * 8.0) / 8.0 * 1.7 + p.x * 0.6) * 3.0 + 0.5) / 3.0; vAt = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `uniform sampler2D map; varying vec2 vUv; varying vec4 vTone; varying vec3 vAt; ${LIGHT_GLSL}
void main() {
  vec4 t = texture2D(map, vUv); if (t.a < 0.4) discard;
  float a = t.a * 255.0, glow = 0.0; vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  vec3 l = lightAt(vAt, n);
  if (a > 251.5 && a < 254.5) { vec2 g = floor(vAt.xy * 3.0); float s = fract(sin(dot(g, vec2(12.99, 78.23))) * 43758.5); glow = step(0.985, sin(uTime * 1.6 + s * 40.0)) * min(1.0, l.g * 3.0); }
  else if (a < 251.5) glow = (251.0 - a) / 123.0 * (0.85 + 0.15 * sin(uTime * 1.3 + vAt.x * 0.8 + vAt.y));
  vec3 c = t.rgb * vTone.rgb * l; gl_FragColor = vec4(mix(c, t.rgb * (1.0 + 0.5 * step(251.5, a)), glow), 1.0);
}`,
  });
}

/** Growing scratch arrays shared by every mesh this module writes. */
class Scratch {
  pos = new Float32Array(9000 * 3); uv = new Float32Array(9000 * 2); tone = new Uint8Array(9000 * 4); n = 0;
  private grow(): void { const g = <A extends Float32Array | Uint8Array>(a: A): A => { const b = new (a.constructor as new (n: number) => A)(a.length * 2); b.set(a); return b; }; this.pos = g(this.pos); this.uv = g(this.uv); this.tone = g(this.tone); }
  v(x: number, y: number, z: number, u: number, v: number, t: number, sway: number): void { const n = this.n++, p = n * 3, q = n * 2, r = n * 4, b = t > 1 ? 255 : t < 0 ? 0 : t * 255; this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.uv[q] = u; this.uv[q + 1] = v; this.tone[r] = this.tone[r + 1] = this.tone[r + 2] = b; this.tone[r + 3] = 255 - sway * 255; }
  room(n: number): void { if ((this.n + n) * 3 > this.pos.length) this.grow(); }
}
const S = new Scratch();
const [AW, AH] = [1024, 768];
type P3 = readonly [number, number, number];

/** a b c d from bottom-left, counter-clockwise. uv in texels. Tone per corner. */
function quad(a: P3, b: P3, c: P3, d: P3, u0: number, v0: number, u1: number, v1: number, ta: number, tb = ta, tc = tb, td = ta, swayTop = 0, swayLow = 0): void {
  S.room(6); const e = 0.04; u0 = (u0 + e) / AW; u1 = (u1 - e) / AW; v0 = (v0 + e) / AH; v1 = (v1 - e) / AH;
  // split along the brighter diagonal so shading doesn't crease
  if (ta + tc >= tb + td) { S.v(...a, u0, v0, ta, swayLow); S.v(...b, u1, v0, tb, swayLow); S.v(...c, u1, v1, tc, swayTop); S.v(...a, u0, v0, ta, swayLow); S.v(...c, u1, v1, tc, swayTop); S.v(...d, u0, v1, td, swayTop); }
  else { S.v(...a, u0, v0, ta, swayLow); S.v(...b, u1, v0, tb, swayLow); S.v(...d, u0, v1, td, swayTop); S.v(...b, u1, v0, tb, swayLow); S.v(...c, u1, v1, tc, swayTop); S.v(...d, u0, v1, td, swayTop); }
}
/** Moves the scratch into a geometry, growing its buffers only when they're too small. */
export function flush(g: THREE.BufferGeometry): void {
  const n = S.n, at = g.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!at || at.count < n) { const cap = Math.ceil(n * 1.25) + 60; if (at) g.dispose(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cap * 2), 2)); g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(cap * 4), 4, true)); }
  for (const [name, from, k] of [['position', S.pos, 3], ['uv', S.uv, 2], ['tone', S.tone, 4]] as const) { const a = g.getAttribute(name) as THREE.BufferAttribute; (a.array as Float32Array).set((from as Float32Array).subarray(0, n * k)); a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; }
  g.setDrawRange(0, n); S.n = 0;
}

const BUILT = new Uint8Array(32); for (const t of [T.planks, T.bamboo, T.brick, T.rooftile, T.temple]) BUILT[t] = 1;
const SOFT = new Uint8Array(32); for (const t of [T.air, T.web, T.platform]) SOFT[t] = 1;
const mod = (a: number, n: number): number => ((a % n) + n) % n;

interface Chunk { mesh: THREE.Mesh<THREE.BufferGeometry>; cx: number; cy: number; stale: boolean; seen: number }

export class Terrain {
  readonly group = new THREE.Group();
  readonly textures = new TileTextures();
  private readonly material = groundMaterial(this.textures.texture); private readonly crackMaterial = groundMaterial(this.textures.texture, { polygonOffset: true });
  private readonly chunks = new Map<number, Chunk>(); private readonly cracks: THREE.Mesh<THREE.BufferGeometry>; private readonly cw: number; private frameNo = 0; private crackCount = -1;
  /** Milliseconds for the last chunk built, for tuning. */ cost = 0; built = 0;
  constructor(private readonly world: World) {
    this.cw = Math.ceil(world.w / CHUNK) + 2; world.dirty.length = 0;
    this.cracks = new THREE.Mesh(new THREE.BufferGeometry(), this.crackMaterial); this.cracks.frustumCulled = false; this.cracks.renderOrder = 2; this.group.add(this.cracks);
  }

  /** True if anything changed. What's near the hero is rebuilt at once, the rest a little each frame. */
  update(frame: Frame): boolean {
    const { world } = this, { camera, state } = frame, changed = world.dirty.length > 0; this.frameNo++;
    for (const i of world.dirty) { const x = i % world.w, y = (i / world.w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = this.chunks.get(this.key((x + dx) >> 4, (y + dy) >> 4)); if (c) c.stale = true; } }
    world.dirty.length = 0;
    const hx = Math.floor(state.hero.x), hy = Math.floor(state.hero.y), began = performance.now();
    const x0 = Math.floor((camera.x - camera.halfW - 1.5) / CHUNK), x1 = Math.floor((camera.x + camera.halfW + 1.5) / CHUNK), y0 = Math.floor((camera.y - camera.halfH - 2) / CHUNK), y1 = Math.floor((camera.y + camera.halfH + 2) / CHUNK);
    for (let pass = 0; pass < 2; pass++) for (let cy = y0 - pass; cy <= y1 + pass; cy++) for (let cx = x0 - pass; cx <= x1 + pass; cx++) {
      if (cx < -1 || cy < -1 || cx >= this.cw || (cy + 0) * CHUNK > world.h) continue;
      const key = this.key(cx, cy); let c = this.chunks.get(key); const missing = !c;
      if (!c) { if (pass && performance.now() - began > BUDGET) continue; c = this.make(cx, cy, key); }
      c.seen = this.frameNo; if (!c.stale) continue;
      const near = Math.abs(cx * CHUNK + 8 - hx) < 17 && Math.abs(cy * CHUNK + 8 - hy) < 17;
      if (!(pass === 0 && (missing || near)) && performance.now() - began > BUDGET) continue;
      const t = performance.now(); this.rebuild(c); this.cost += (performance.now() - t - this.cost) * 0.2; this.built++;
    }
    if (this.chunks.size > 48) for (const [k, c] of this.chunks) if (this.frameNo - c.seen > 240) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); this.chunks.delete(k); }
    this.drawCracks(frame); return changed;
  }
  private key(cx: number, cy: number): number { return (cy + 1) * this.cw + cx + 1; }
  private make(cx: number, cy: number, key: number): Chunk { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material); mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx * CHUNK + 8, cy * CHUNK + 8, 0), 12.5); const c = { mesh, cx, cy, stale: true, seen: this.frameNo }; this.chunks.set(key, c); this.group.add(mesh); return c; }

  // ---------------------------------------------------------------- corners
  private full(x: number, y: number): boolean { return SOFT[this.world.tile(x, y)] === 0; }
  /** Where a tile corner really is: dx, dy, and the pull of its bevelled front edge. Shared by all four tiles that meet there. */
  private readonly corner = { x: 0, y: 0, fx: 0, fy: 0, open: 0 };
  private at(x: number, y: number): typeof this.corner {
    const { world, corner: o } = this, a = world.tile(x - 1, y - 1), b = world.tile(x, y - 1), c = world.tile(x - 1, y), d = world.tile(x, y);
    const calm = BUILT[a] || BUILT[b] || BUILT[c] || BUILT[d] ? 0.2 : 1, bl = SOFT[a] ? 0 : 1, br = SOFT[b] ? 0 : 1, tl = SOFT[c] ? 0 : 1, tr = SOFT[d] ? 0 : 1, n = bl + br + tl + tr;
    o.x = x + (hash(x, y, 1) - 0.5) * 0.13 * calm; o.y = y + (hash(x, y, 2) - 0.5) * 0.12 * calm; o.fx = o.x; o.fy = o.y; o.open = 4 - n;
    if (n > 0 && n < 4) { const px = br + tr - bl - tl, py = tl + tr - bl - br, p = PULL * (calm < 1 ? 0.6 : 0.8 + hash(x, y, 3) * 0.5); o.fx += Math.sign(px) * p; o.fy += Math.sign(py) * p; }
    return o;
  }

  // ---------------------------------------------------------------- one chunk
  private readonly grid = new Float32Array((CHUNK + 1) * (CHUNK + 1) * 5);
  private rebuild(c: Chunk): void {
    c.stale = false; S.n = 0; const { world, grid, textures } = this, X0 = c.cx * CHUNK, Y0 = c.cy * CHUNK, N = CHUNK + 1;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = this.at(X0 + i, Y0 + j), k = (j * N + i) * 5; grid[k] = o.x; grid[k + 1] = o.y; grid[k + 2] = o.fx; grid[k + 3] = o.fy; grid[k + 4] = o.open; }
    const G = (i: number, k: number) => grid[i * 5 + k]!;
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const x = X0 + i, y = Y0 + j, t = world.tile(x, y), A = j * N + i, B = A + 1, D = A + N, C = D + 1;
      if (y >= world.h) continue;
      const u = (b: Block) => b.x + mod(x, b.w) * TEXELS, v = (b: Block) => b.y + mod(y, b.h) * TEXELS;
      if (SOFT[t]) {
        const wall = world.wall(x, y), b = textures.wall[wall];
        if (b) { const lum = 0.86 + 0.28 * noise(x * 0.23, y * 0.23, 256, 256, 5), dim = (q: number) => lum * (1 - G(q, 4) * 0) * (0.66 + 0.085 * G(q, 4)); quad([G(A, 0), G(A, 1), -1], [G(B, 0), G(B, 1), -1], [G(C, 0), G(C, 1), -1], [G(D, 0), G(D, 1), -1], u(b), v(b), u(b) + 16, v(b) + 16, dim(A), dim(B), dim(C), dim(D)); this.wallTrim(x, y, wall); }
        if (t === T.platform) this.platform(x, y, u, v); else if (t === T.web) this.web(x, y);
        continue;
      }
      const b = textures.tile[t]!, top = textures.top[t]!, up = !this.full(x, y + 1), down = !this.full(x, y - 1), left = !this.full(x - 1, y), right = !this.full(x + 1, y);
      const lum = BUILT[t] ? 0.92 : 0.74 + 0.36 * noise(x * 0.17, y * 0.2, 256, 256, 3), edge = (q: number) => lum * (G(q, 4) > 0 ? 1 : 0.86), u0 = u(b), v0 = v(b);
      quad([G(A, 2), G(A, 3), 1], [G(B, 2), G(B, 3), 1], [G(C, 2), G(C, 3), 1], [G(D, 2), G(D, 3), 1], u0, v0, u0 + 16, v0 + 16, edge(A), edge(B), edge(C), edge(D));
      if (up) { const w = top.x + mod(x, top.w) * 16, z = top.y; quad([G(D, 0), G(D, 1), BEVEL], [G(C, 0), G(C, 1), BEVEL], [G(C, 0), G(C, 1), -1], [G(D, 0), G(D, 1), -1], w, z, w + 16, z + 28, lum * 1.05, lum * 1.05, lum * 0.8, lum * 0.8); quad([G(D, 2), G(D, 3), 1], [G(C, 2), G(C, 3), 1], [G(C, 0), G(C, 1), BEVEL], [G(D, 0), G(D, 1), BEVEL], w, z + 28, w + 16, z + 32, 1); }
      if (down) { quad([G(A, 0), G(A, 1), -1], [G(B, 0), G(B, 1), -1], [G(B, 2), G(B, 3), 1], [G(A, 2), G(A, 3), 1], u0, v0, u0 + 16, v0 + 16, lum * 0.55, lum * 0.55, lum * 0.7, lum * 0.7); }
      if (right) { quad([G(B, 0), G(B, 1), BEVEL], [G(B, 0), G(B, 1), -1], [G(C, 0), G(C, 1), -1], [G(C, 0), G(C, 1), BEVEL], u0, v0, u0 + 16, v0 + 16, lum * 0.8, lum * 0.6); quad([G(B, 2), G(B, 3), 1], [G(B, 0), G(B, 1), BEVEL], [G(C, 0), G(C, 1), BEVEL], [G(C, 2), G(C, 3), 1], u0 + 12, v0, u0 + 16, v0 + 16, lum); }
      if (left) { quad([G(A, 0), G(A, 1), -1], [G(A, 0), G(A, 1), BEVEL], [G(D, 0), G(D, 1), BEVEL], [G(D, 0), G(D, 1), -1], u0, v0, u0 + 16, v0 + 16, lum * 0.6, lum * 0.8); quad([G(A, 0), G(A, 1), BEVEL], [G(A, 2), G(A, 3), 1], [G(D, 2), G(D, 3), 1], [G(D, 0), G(D, 1), BEVEL], u0, v0, u0 + 4, v0 + 16, lum); }
      if (up) this.cap(x, y, t, G(D, 2), G(D, 3), G(C, 2), G(C, 3)); if (down && !up) this.under(x, y, t);
    }
    flush(c.mesh.geometry); c.mesh.visible = c.mesh.geometry.drawRange.count > 0;
  }

  /** A strip hung from (or stood on) an edge. */
  private strip(name: StripName, x: number, ax: number, ay: number, bx: number, by: number, z: number, tall: number, stand: boolean, tone = 1, shift = 0): void {
    const b = this.textures.strip(name), u = b.x + mod(x + shift, 4) * 16, h = stand ? 0 : -tall;
    if (stand) quad([ax, ay, z], [bx, by, z], [bx, by + tall, z], [ax, ay + tall, z], u, b.y, u + 16, b.y + 16, tone, tone, tone, tone, 1, 0); else quad([ax, ay + h, z], [bx, by + h, z], [bx, by, z], [ax, ay, z], u, b.y, u + 16, b.y + 16, tone);
  }
  /** What grows or lies on an exposed top. */
  private cap(x: number, y: number, t: number, ax: number, ay: number, bx: number, by: number): void {
    const { world } = this, biome = world.biome(x, y), r = hash(x, y, 11), open = !this.world.wall(x, y + 1), free = world.tile(x, y + 1) === T.air && world.thing(x, y + 1) === null, lift = 0.05;
    const over = t === T.grass ? 'grass' : t === T.snow || (biome === 'snow' && open && !BUILT[t]) ? 'snow' : t === T.sand ? 'sand' : biome === 'silk' && r < 0.4 && !BUILT[t] ? 'silk' : (t === T.stone || t === T.temple || t === T.dirt) && (biome === 'roots' || biome === 'grove') ? 'moss' : biome === 'kiln' && !BUILT[t] ? 'ash' : null;
    if (over) this.strip(over, x, ax, ay + lift, bx, by + lift, 1.04, 1, false, 1, over === 'moss' ? y : 0);
    if (t === T.snow) quad([ax, ay - 0.02, 1.02], [bx, by - 0.02, 1.02], [bx, by + 0.12, 0.6], [ax, ay + 0.12, 0.6], this.textures.top[T.snow]!.x + mod(x, 4) * 16, this.textures.top[T.snow]!.y, this.textures.top[T.snow]!.x + mod(x, 4) * 16 + 16, this.textures.top[T.snow]!.y + 6, 1);
    if (!free) return;
    const grow: StripName | null = t === T.grass ? 'tufts' : t === T.sand || (biome === 'loess' && r < 0.5) ? 'dry' : t === T.snow ? 'icy' : (biome === 'silk' && r < 0.7) || t === T.glowcap ? 'caps' : null;
    if (grow && !BUILT[t]) { this.strip(grow, x, ax, y + 0.98, bx, y + 0.98, -0.75, 0.85, true, 0.72, y); if (grow !== 'caps' || r < 0.2) this.strip(grow, x, ax, ay, bx, by, 1.02, 0.55, true, 1, y + 1); }
    // loose stones, more of them further down
    if (!BUILT[t] && r > 0.86) { const s = 0.16 + hash(x, y, 12) * 0.24, cx = x + 0.2 + hash(x, y, 13) * 0.6, z = r > 0.93 ? -0.6 : 0.62; this.lump(t === T.grass ? T.stone : t, cx, y + 0.97, z, s, s * 0.8, 1); }
  }
  /** What hangs from a ceiling. */
  private under(x: number, y: number, t: number): void {
    if (BUILT[t]) return; const { world } = this, biome = world.biome(x, y), r = hash(x, y, 21), name: StripName | null = t === T.dirt || t === T.grass || t === T.clay ? 'roots' : biome === 'silk' ? 'threads' : t === T.ice || (biome === 'snow' && world.wall(x, y - 1) === W.none) ? 'icicle' : t === T.stone && biome === 'roots' ? 'moss' : null;
    if (name && r < 0.75) this.strip(name, x, x, y + 0.04, x + 1, y + 0.04, r < 0.35 ? 0.5 : -0.5, 1, false, 0.9, y);
    if (r > 0.8 && t !== T.dirt && t !== T.sand && t !== T.snow && SOFT[world.tile(x, y - 2)]) { const s = 0.2 + hash(x, y, 22) * 0.18; this.lump(t, x + 0.5, y + 0.06, r > 0.9 ? 0.3 : -0.5, s, -(0.5 + hash(x, y, 23) * 0.9), 0.15); }
  }
  /** Four-sided stone or stalactite: base at y, height may be negative. */
  private lump(t: number, x: number, y: number, z: number, r: number, h: number, tip: number): void {
    const b = this.textures.tile[t]!, u = b.x + mod(Math.floor(x * 7), b.w) * 16, v = b.y + 16, k = r * tip * 0.7, e = (hash(Math.floor(x * 9), Math.floor(y), 5) - 0.5) * r, px = Math.round(r * 32), py = Math.min(16, Math.round(Math.abs(h) * 16));
    const lo = (sx: number, sz: number): P3 => [x + sx * r, y, z + sz * r * 0.8], hi = (sx: number, sz: number): P3 => [x + e + sx * k, y + h, z + sz * k];
    for (const [ax, az, bx, bz, tone] of [[-1, 1, 1, 1, 0.95], [1, 1, 1, -1, 0.65], [-1, -1, -1, 1, 0.75]] as const) quad(lo(ax, az), lo(bx, bz), hi(bx, bz), hi(ax, az), u, v, u + px, v + py, tone, tone, tone * 0.95, tone * 0.95);
    quad(hi(-1, 1), hi(1, 1), hi(1, -1), hi(-1, -1), u, v, u + px, v + 4, 1);
  }
  private platform(x: number, y: number, u: (b: Block) => number, v: (b: Block) => number): void {
    const b = this.textures.tile[T.planks]!, a = u(b), c = v(b), y1 = y + 1 + (hash(x, y, 31) - 0.5) * 0.04, y2 = y + 1 + (hash(x + 1, y, 31) - 0.5) * 0.04, d = 0.24;
    quad([x, y1 - d, 0.85], [x + 1, y2 - d, 0.85], [x + 1, y2, 0.85], [x, y1, 0.85], a, c + 8, a + 16, c + 12, 1); quad([x, y1, 0.85], [x + 1, y2, 0.85], [x + 1, y2, -0.95], [x, y1, -0.95], a, c, a + 16, c + 16, 1, 1, 0.75, 0.75); quad([x, y1 - d, -0.95], [x + 1, y2 - d, -0.95], [x + 1, y2 - d, 0.85], [x, y1 - d, 0.85], a, c, a + 16, c + 16, 0.5);
    for (const s of [0, 1]) if (this.full(x + (s ? 1 : -1), y)) { const w = s ? x + 1 : x, q = s ? -0.55 : 0.55; quad([w, y + 0.2, 0.3], [w + q * 0.25, y + 0.2, 0.3], [w + q, y1 - d, 0.3], [w + q * 0.75, y1 - d, 0.3], a, c + 1, a + 16, c + 4, 0.7); }
  }
  private web(x: number, y: number): void {
    const b = this.textures.strip('web'), u = b.x + mod(x + y, 4) * 16; quad([x, y, 0.55], [x + 1, y, 0.35], [x + 1, y + 1, 0.55], [x, y + 1, 0.4], u, b.y, u + 16, b.y + 16, 1); const w = b.x + mod(x + y * 3 + 1, 4) * 16; quad([x, y, -0.6], [x + 1, y, -0.4], [x + 1, y + 1, -0.6], [x, y + 1, -0.4], w, b.y, w + 16, b.y + 16, 0.6);
  }
  /** Posts and rails on built walls, so a plank hut has bones. */
  private wallTrim(x: number, y: number, wall: number): void {
    if (wall !== W.planks && wall !== W.temple) return; const b = this.textures.tile[wall === W.planks ? T.planks : T.temple]!, u = b.x + mod(y, 4) * 16, v = b.y;
    if (mod(x, 4) === 0) quad([x - 0.13, y, -0.86], [x + 0.13, y, -0.86], [x + 0.13, y + 1, -0.86], [x - 0.13, y + 1, -0.86], u, v + 1, u + 4, v + 16, wall === W.planks ? 0.62 : 0.55);
  }

  private drawCracks(frame: Frame): void {
    const { world } = this, cam = frame.camera; if (world.cracks.size === 0 && this.crackCount === 0) return; S.n = 0; let n = 0;
    for (const [i, done] of world.cracks) {
      const x = i % world.w, y = (i / world.w) | 0; if (done <= 0 || Math.abs(x - cam.x) > cam.halfW + 2 || Math.abs(y - cam.y) > cam.halfH + 2 || SOFT[world.tiles[i]!]) continue; n++;
      const b = this.textures.strip((['crack0', 'crack1', 'crack2', 'crack3'] as const)[Math.min(3, Math.floor(done * 4))]!), u = b.x + mod(x * 3 + y, 4) * 16, k = (j: number, l: number): P3 => { const o = this.at(x + j, y + l); return [o.fx, o.fy, 1.015]; };
      quad(k(0, 0), k(1, 0), k(1, 1), k(0, 1), u, b.y, u + 16, b.y + 16, 1); if (!this.full(x, y + 1)) quad([x, y + 1.02, 0.7], [x + 1, y + 1.02, 0.7], [x + 1, y + 1.02, -0.9], [x, y + 1.02, -0.9], u, b.y, u + 16, b.y + 16, 1);
    }
    this.crackCount = n; if (n) flush(this.cracks.geometry); this.cracks.visible = n > 0;
  }
  dispose(): void { for (const c of this.chunks.values()) c.mesh.geometry.dispose(); this.cracks.geometry.dispose(); this.material.dispose(); this.crackMaterial.dispose(); this.textures.dispose(); }
}
