/** Water and lava: one mesh each, rewritten from what's on screen every frame because levels are always moving. */
import * as THREE from 'three';
import { LIQUID } from '../../ids';
import type { Frame } from '../../types';
import type { World } from '../../sim/grid';
import { LIGHT, LIGHT_GLSL } from '../kit';

const CAP = 1400;
class Pool {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly pos = new Float32Array(CAP * 18); private readonly depth = new Float32Array(CAP * 6); n = 0;
  constructor(lava: boolean) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('depth', new THREE.BufferAttribute(this.depth, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: !lava, depthWrite: lava, uniforms: { ...LIGHT },
      vertexShader: /* glsl */ `attribute float depth; varying vec3 vAt; varying float vDepth; uniform float uTime;
void main() { vec3 p = position; vDepth = depth; if (depth < 0.01) p.y += (sin(uTime * ${lava ? '0.9' : '1.9'} + p.x * 1.7 + p.z) + sin(uTime * 1.3 - p.x * 0.8)) * ${lava ? '0.05' : '0.035'}; vAt = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vAt; varying float vDepth; ${LIGHT_GLSL}
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 q = floor((vAt.xy + vec2(0.0, vAt.z)) * 16.0) / 16.0; float d = bayer4(gl_FragCoord.xy) - 0.5, t = floor(uTime * 8.0) / 8.0; vec3 up = normalize(cross(dFdx(vAt), dFdy(vAt))); float top = step(0.6, abs(up.y));
${lava ? `  float v = n2(q * vec2(1.3, 2.2) + vec2(t * 0.25, -t * 0.12)) * 0.65 + n2(q * 3.7 - vec2(t * 0.4, t * 0.1)) * 0.35; v += smoothstep(0.4, 0.0, vDepth) * 0.35 + top * 0.2 + d * 0.18 - min(vDepth, 4.0) * 0.05;
  vec3 c = v < 0.36 ? vec3(0.30, 0.09, 0.08) : v < 0.5 ? vec3(0.55, 0.17, 0.09) : v < 0.68 ? vec3(0.86, 0.36, 0.13) : v < 0.86 ? vec3(1.0, 0.56, 0.23) : vec3(1.0, 0.8, 0.46);
  gl_FragColor = vec4(c, 1.0);` : `  vec3 l = lightAt(vAt, vec3(0.0, 1.0, 0.0)); float line = smoothstep(0.16, 0.06, vDepth + d * 0.06) * (1.0 - top), wave = step(0.68, n2(q * vec2(1.2, 4.0) + vec2(t * 0.6, 0.0)) + d * 0.2) * top, ray = step(0.72, n2(vec2(q.x * 1.6 - q.y * 0.5 + t * 0.2, 3.0)) + d * 0.25) * smoothstep(3.0, 0.2, vDepth) * (1.0 - top);
  vec3 c = mix(vec3(0.24, 0.36, 0.38), vec3(0.07, 0.13, 0.17), clamp(vDepth * 0.3, 0.0, 1.0)) + ray * 0.07 + (line + wave) * vec3(0.4, 0.45, 0.44);
  gl_FragColor = vec4(c * l, clamp(0.58 + vDepth * 0.1 + line * 0.3, 0.0, 0.88));`}
}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = lava ? 1 : 8;
  }
  quad(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number, low: number, high: number): void {
    if (this.n >= CAP) return; const p = this.pos, i = this.n * 18, d = this.depth, j = this.n * 6; this.n++;
    p[i] = x0; p[i + 1] = y0; p[i + 2] = z0; p[i + 3] = x1; p[i + 4] = y1; p[i + 5] = z1; p[i + 6] = x2; p[i + 7] = y2; p[i + 8] = z2; p[i + 9] = x0; p[i + 10] = y0; p[i + 11] = z0; p[i + 12] = x2; p[i + 13] = y2; p[i + 14] = z2; p[i + 15] = x3; p[i + 16] = y3; p[i + 17] = z3;
    d[j] = d[j + 1] = d[j + 3] = low; d[j + 2] = d[j + 4] = d[j + 5] = high;
  }
  done(): void { const g = this.mesh.geometry; g.setDrawRange(0, this.n * 6); for (const [k, s] of [['position', 18], ['depth', 6]] as const) { const a = g.getAttribute(k) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * s); a.needsUpdate = this.n > 0; } this.mesh.visible = this.n > 0; this.n = 0; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export class Liquids {
  readonly group = new THREE.Group(); private readonly water = new Pool(false); private readonly lava = new Pool(true);
  constructor(private readonly world: World) { this.group.add(this.water.mesh, this.lava.mesh); }
  /** Smoothed height of the surface at a tile corner: neighbours agree, so there are no steps. */
  private level(x: number, y: number, kind: number): number {
    const { world } = this, of = (i: number): number => { if (!world.inside(i, y) || world.solid(i, y)) return -1; const n = y * world.w + i; return world.liquidKind[n] === kind || world.liquid[n] === 0 ? Math.min(1, world.liquid[n]! / 8) : -1; };
    const a = of(x - 1), b = of(x); return y + (a < 0 ? Math.max(0, b) : b < 0 ? a : a === 0 || b === 0 ? Math.max(a, b) * 0.35 : (a + b) / 2);
  }
  update(frame: Frame): void {
    const { world } = this, { x, y, halfW, halfH } = frame.camera, x0 = Math.max(0, Math.floor(x - halfW - 1)), x1 = Math.min(world.w - 1, Math.ceil(x + halfW + 1)), y0 = Math.max(0, Math.floor(y - halfH - 1)), y1 = Math.min(world.h - 1, Math.ceil(y + halfH + 1));
    for (let i = x0; i <= x1; i++) { let depth = 0; for (let j = Math.min(world.h - 1, y1 + 5); j >= y0; j--) {
      const n = j * world.w + i, full = world.liquid[n]!; if (full === 0) { depth = 0; continue; }
      const kind = world.liquidKind[n]!, pool = kind === LIQUID.lava ? this.lava : this.water, above = world.inside(i, j + 1) && world.liquid[n + world.w]! > 0, z = 0.8;
      if (above) { pool.quad(i, j, z, i + 1, j, z, i + 1, j + 1, z, i, j + 1, z, depth + 1, Math.max(0.02, depth)); depth += 1; continue; }
      const a = this.level(i, j, kind), b = this.level(i + 1, j, kind); pool.quad(i, j, z, i + 1, j, z, i + 1, b, z, i, a, z, full / 8, 0); pool.quad(i, a, z, i + 1, b, z, i + 1, b, -1, i, a, -1, 0, 0); depth = full / 8;
    } }
    this.water.done(); this.lava.done();
  }
  dispose(): void { this.water.dispose(); this.lava.dispose(); }
}
