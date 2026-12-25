/** What lies on the water: warnings, slicks, rings and the wake. Drawn on the swell and pulled a little toward the camera so waves don't swallow it. */
import * as THREE from 'three';
import type { Boat, Zone } from '../../types';
import { INK } from '../kit';
import { WAVE_GLSL, sea } from '../waves';
import { Quads } from './batch';

export const DECAL = { ring: 0, warn: 1, line: 2, laser: 3, oil: 4, fire: 5, implode: 6, vent: 7, bloom: 8, inhale: 9, shade: 10, disc: 11 } as const;
export type Decal = keyof typeof DECAL;
/** Room round the shape for its dark outline. */
const PAD = 1.12;
const COVERS = 12;

const glsl = (hex: string): string => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};
const SURFACE = `
uniform float uTime, uRough;
${WAVE_GLSL}
vec4 onWater(vec2 p, float lift, float pull) {
  vec4 v = viewMatrix * vec4(p.x, waterHeight(p, uTime, uRough) + lift, p.y, 1.0);
  vec4 near = projectionMatrix * vec4(v.xyz * (1.0 - pull / max(length(v.xyz), 2.0)), 1.0);
  vec4 clip = projectionMatrix * v;
  clip.z = near.z / near.w * clip.w;
  return clip;
}`;
const NOISE = `
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y);
}`;
export const waterUniforms = { uTime: { value: 0 }, uRough: { value: 1 } };

export class Decals extends Quads {
  private covers: THREE.Vector4[];
  /** `glowing`: ignores the night (danger). Otherwise foam and shade, which take the light of the water under them. */
  constructor(glowing: boolean, max: number) {
    const covers = Array.from({ length: COVERS }, () => new THREE.Vector4());
    super(new THREE.ShaderMaterial({
      uniforms: { ...waterUniforms, uCover: { value: covers } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: glowing ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor,
      vertexShader: `
attribute vec4 iPlace; attribute vec4 iWhat; attribute vec4 iColor;
varying vec2 vP; varying vec2 vWorld; varying vec4 vWhat; varying vec4 vColor; varying vec2 vHalf; varying float vFar;
${SURFACE}
void main() {
  vP = position.xy * 2.0 * iPlace.zw; vHalf = iPlace.zw / ${PAD.toFixed(2)}; vWhat = iWhat; vColor = iColor;
  float c = cos(iWhat.x), s = sin(iWhat.x);
  vWorld = iPlace.xy + vec2(vP.x * c + vP.y * s, -vP.x * s + vP.y * c);
  gl_Position = onWater(vWorld, 0.06, 0.35);
  vFar = smoothstep(40.0, 150.0, gl_Position.w);
}`,
      fragmentShader: `
varying vec2 vP; varying vec2 vWorld; varying vec4 vWhat; varying vec4 vColor; varying vec2 vHalf; varying float vFar;
uniform vec4 uCover[${COVERS}];
${NOISE}
const vec3 INK = ${glsl(INK)}, CREAM = ${glsl('#ffeed5')}, RED = ${glsl('#ff2a50')}, PINK = ${glsl('#ff617b')}, YELLOW = ${glsl('#ffd45a')}, ORANGE = ${glsl('#ff8a2a')}, MINT = ${glsl('#8ff0c8')}, TEAL = ${glsl('#27b3a4')}, PURPLE = ${glsl('#5b4a8c')};
/* True behind rock, seen from the middle of the zone. */
bool sheltered(vec2 from, vec2 p) {
  vec2 d = p - from; float len2 = max(dot(d, d), 0.01);
  for (int i = 0; i < ${COVERS}; i++) {
    vec4 c = uCover[i];
    if (c.z <= 0.0) continue;
    float t = clamp(dot(c.xy - from, d) / len2, 0.0, 1.0);
    if (distance(from + d * t, c.xy) < c.z) return true;
  }
  return false;
}
void main() {
  float kind = vWhat.y, k = vWhat.z, age = vWhat.w, r = vHalf.x;
  float len = length(vP), d = len / r, turn = atan(vP.y, vP.x) / 6.28318;
  float px = max(fwidth(len), 0.02);
  vec3 c = vColor.rgb; float a = 0.0;
  if (kind < 0.5) { // ring: a torn band that spreads and thins
    float w = min(r * 0.2, 1.1) * (1.0 - k) + px * 1.2;
    float edge = r * k + (noise(vP * 1.3) - 0.5) * w * 1.6;
    a = step(abs(len - edge), w * 0.5) * step(1.3 - vColor.a * 1.3 + max(0.0, k * 1.3 - 0.45), noise(vP * 2.3) + 0.001);
  } else if (kind < 1.5) { // warn: fills from the middle and lands as it meets the rim
    float rim = max(px * 2.2, r * 0.07);
    float ticks = floor(k * 6.0 + k * k * 12.0);
    float dash = step(0.5, fract(turn * 12.0 + ticks * 0.25));
    float hatch = step(0.5, fract((vWorld.x + vWorld.y) * 0.8));
    if (len > r + rim * 0.7) a = 0.0;
    else if (len > r) { c = INK; a = 0.85; }
    else if (len > r - rim) { c = mix(RED, CREAM, dash); a = 1.0; }
    else if (len < k * r) { c = len > k * r - rim * 0.8 ? CREAM : mix(RED, PINK, hatch); a = 1.0; }
    else { hatch = step(0.68, fract((vWorld.x + vWorld.y) * 0.8)); c = mix(INK, PINK, hatch); a = mix(0.3, 1.0, hatch); }
  } else if (kind < 3.5) { // line and laser: x across, y along
    float along = vP.y + vHalf.y, side = abs(vP.x), total = vHalf.y * 2.0;
    float p2 = max(fwidth(vP.x), 0.02);
    float rim = max(p2 * 1.6, r * 0.12);
    if (along < 0.0 || along > total) a = 0.0;
    else if (kind < 2.5) {
      bool filled = along < k * total;
      if (side > r + rim) a = 0.0;
      else if (side > r) { c = INK; a = 0.8; }
      else if (side > r - rim) { c = filled ? CREAM : RED; a = 1.0; }
      else if (abs(along - k * total) < 0.25) { c = CREAM; a = 1.0; }
      else { float chevron = step(0.55, fract((along - side * 0.9 - age * 3.0) / 1.9)); c = chevron > 0.5 ? PINK : (filled ? RED : INK); a = chevron > 0.5 || filled ? 1.0 : 0.3; }
    } else {
      float wobble = r * (0.86 + 0.14 * noise(vec2(along * 1.5 - age * 14.0, 3.0)));
      a = side < wobble ? 1.0 : side < wobble + rim ? 0.8 : 0.0;
      c = side < wobble * 0.45 ? CREAM : side < wobble * 0.75 ? PINK : side < wobble ? RED : INK;
    }
  } else if (kind < 4.5) { // oil: dark, with a slow rainbow and a pale lip
    float edge = 0.86 + 0.14 * noise(vec2(cos(turn * 6.283), sin(turn * 6.283)) * 1.6 + vWorld * 0.1);
    float swirl = noise(vP * 0.8 + vec2(age * 0.12, noise(vP * 0.6) * 2.0));
    c = mix(INK, PURPLE, step(0.52, swirl)); c = mix(c, TEAL, step(0.66, swirl) * 0.7);
    if (d > edge - px * 2.4 / r) c = mix(PURPLE, CREAM, 0.45);
    a = step(d, edge * min(1.0, age * 5.0 + 0.3)) * 0.88 * vColor.a;
  } else if (kind < 5.5) { // fire: hot cells under a danger rim
    float n = noise(vP * 1.7 - vec2(0.0, age * 2.6)) * 0.65 + noise(vP * 3.4 + vec2(age * 1.8, 0.0)) * 0.35;
    float heat = n + (1.0 - d) * 0.5;
    c = heat > 0.86 ? CREAM : heat > 0.7 ? YELLOW : heat > 0.5 ? ORANGE : RED;
    if (d > 0.93) c = step(0.4, fract(turn * 14.0 + floor(age * 4.0) * 0.25)) > 0.5 ? RED : INK;
    a = d < 1.0 && (d > 0.93 || heat > 0.36) ? step(rnd(floor(vP * 5.0)), vColor.a) : 0.0;
  } else if (kind < 6.5) { // implode: rings fall inward onto a growing hole
    float rim = max(px * 2.2, r * 0.06);
    float inward = fract((d + k * k * 2.4) * 3.0);
    if (len > r + rim) a = 0.0;
    else if (len > r) { c = INK; a = 0.85; }
    else if (len > r - rim) { c = mix(RED, CREAM, step(0.5, fract(turn * 12.0 - floor(k * 14.0) * 0.25))); a = 1.0; }
    else if (d < k * 0.94) { c = INK; a = 0.82; if (len > k * 0.94 * r - rim) { c = PINK; a = 1.0; } }
    else { c = inward > 0.66 ? PINK : INK; a = inward > 0.66 ? 1.0 : 0.3; }
  } else if (kind < 7.5) { // vent: pushes, doesn't bite, so it's amber and steam
    float spiral = step(0.55, fract(turn * 5.0 + d * 1.2 - age * 0.8));
    c = mix(ORANGE, CREAM, spiral); a = d > 1.0 ? 0.0 : d > 0.9 ? 1.0 : step(1.0 - k, noise(vP * 2.0 + age));
  } else if (kind < 8.5) { // bloom: a flower that heals
    float petal = 0.72 + 0.26 * abs(sin(turn * 18.85 + age * 0.4));
    float beat = 0.5 + 0.5 * sin(age * 2.6);
    c = d < 0.2 ? YELLOW : d < petal - 0.13 ? mix(TEAL, MINT, step(0.45, fract(d * 4.0 - age * 0.5))) : CREAM;
    a = step(d, petal * min(1.0, age * 4.0 + 0.2)) * (d < petal - 0.13 && d >= 0.2 ? step(0.42 - 0.1 * beat, fract(d * 4.0 - age * 0.5)) : 1.0) * step(rnd(floor(vP * 5.0)), vColor.a);
  } else if (kind < 9.5) { // inhale: streaks run to the middle; behind rock it's calm
    bool safe = sheltered(vColor.xy, vWorld);
    float lane = floor(turn * 48.0), run = fract(d * 1.8 + age * 1.5 + rnd(vec2(lane, 1.0)));
    if (d > 1.0) a = 0.0;
    else if (d > 1.0 - max(px * 2.0 / r, 0.012)) { c = RED; a = 0.9; }
    else if (safe) { c = MINT; a = step(0.62, fract((vWorld.x - vWorld.y) * 0.55)); }
    else { float streak = step(run, 0.4) * step(abs(fract(turn * 48.0) - 0.5), 0.26); c = streak > 0.5 ? PINK : INK; a = streak > 0.5 ? 1.0 : 0.18 + 0.12 * k; }
  } else if (kind < 10.5) { // shade: something under the water
    float n = noise(vP * 0.7 + age * 0.3) * 0.25;
    vec2 e = vP / vHalf; float s = length(e) + n;
    a = (s < 0.65 ? 1.0 : s < 0.85 ? 0.6 : s < 1.05 ? 0.25 : 0.0) * vColor.a;
  } else { // disc: a soft flash or a churned patch, thinning through a dither
    float torn = noise(vP * 1.8 + 7.0);
    a = step(d, 1.0) * step(k * 1.1 - 0.05 + d * 0.25, torn + 0.25) * vColor.a;
  }
  if (a < 0.01) discard;
  ${glowing ? '' : 'c = mix(c, vec3(1.0), vFar);'}
  gl_FragColor = vec4(c, a);
}`,
    }), { iPlace: 4, iWhat: 4, iColor: 4 }, max, new THREE.PlaneGeometry(1, 1, 8, 16));
    this.covers = covers;
    this.mesh.renderOrder = glowing ? 5 : 4;
  }

  /** `k` is progress 0-1 and `age` seconds. Half sizes in metres. */
  add(kind: Decal, x: number, z: number, halfW: number, halfL: number, turn: number, k: number, age: number, color: THREE.Color, alpha = 1): void {
    this.push(x, z, halfW * PAD, halfL * PAD, turn, DECAL[kind], k, age, color.r, color.g, color.b, alpha);
  }
  zone(z: Zone, white: THREE.Color, scratch: THREE.Color, shelter: readonly { x: number; z: number; r: number }[]): void {
    const k = Math.min(1, z.t / Math.max(z.dur, 0.01));
    if (z.kind === 'line' || z.kind === 'laser') {
      const dx = z.x2 - z.x, dz = z.z2 - z.z, half = Math.hypot(dx, dz) / 2;
      this.add(z.kind, (z.x + z.x2) / 2, (z.z + z.z2) / 2, Math.max(z.r, 0.26), half, Math.atan2(dx, dz), k, z.t, white);
      return;
    }
    if (z.kind === 'inhale') {
      this.covers.forEach((c, i) => { const s = shelter[i]; c.set(s?.x ?? 0, s?.z ?? 0, s?.r ?? 0, 0); });
      scratch.setRGB(z.x, z.z, 0); // the shader needs to know where it's being pulled to
      this.add('inhale', z.x, z.z, z.r, z.r, 0, k, z.t, scratch);
      return;
    }
    const fading = z.kind === 'warn' || z.kind === 'implode' || z.kind === 'vent' ? 1 : Math.min(1, (z.dur - z.t) / 0.8);
    this.add(z.kind, z.x, z.z, z.r, z.r, 0, k, z.t, white, Math.max(0, fading));
  }
}

const POINTS = 72, LIFE = 4.2, STEP = 0.45;
/** A V of foam behind the boat, and the churned water between. It stays a few seconds, so you can read the turn you just made. */
export class Wake {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private points: { x: number; z: number; nx: number; nz: number; age: number; power: number; id: number }[] = [];
  private position = new THREE.BufferAttribute(new Float32Array(POINTS * 6 * 3), 3);
  private foam = new THREE.BufferAttribute(new Float32Array(POINTS * 6 * 4), 4);
  private laid = 0;
  readonly color = new THREE.Color('#ffeed5');
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.position);
    g.setAttribute('foam', this.foam);
    const index: number[] = [];
    for (let i = 0; i < POINTS - 1; i++) for (let s = 0; s < 3; s++) {
      const a = i * 6 + s * 2, b = a + 6;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...waterUniforms, uColor: { value: this.color } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 foam; varying vec4 vFoam; varying float vFar; ${SURFACE}
void main() { vFoam = foam; gl_Position = onWater(position.xz, 0.03, 0.5); vFar = smoothstep(40.0, 150.0, gl_Position.w); }`,
      // foam: across -1..1, distance laid, age 0..1, strength
      fragmentShader: `varying vec4 vFoam; varying float vFar; uniform vec3 uColor; ${NOISE}
void main() {
  float n = noise(vec2(vFoam.x * 1.4, vFoam.y * 1.7)) * 0.6 + noise(vec2(vFoam.x * 3.0, vFoam.y * 4.1)) * 0.4;
  if (n + (1.0 - abs(vFoam.x)) * 0.35 < 1.12 - vFoam.w * (1.0 - vFoam.z) * 0.72) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), vFar), 0.9);
}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  clear(): void { this.points.length = 0; }

  update(boat: Boat, dt: number): void {
    const p = this.points, sx = Math.sin(boat.heading), sz = Math.cos(boat.heading);
    for (const w of p) w.age += dt;
    while (p.length && p[p.length - 1]!.age > LIFE) p.pop();
    const x = boat.x - sx * 1.1, z = boat.z - sz * 1.1;
    const speed = Math.hypot(boat.vx, boat.vz), power = Math.min(1, Math.max(0, (speed - 0.8) / 7)) * (boat.boosting ? 1.25 : 1);
    const head = p[0];
    // A dock or a new place moves the boat; don't draw a line there.
    if (head && Math.hypot(head.x - x, head.z - z) > 8) this.clear();
    const last = p[1];
    if (!p.length || !last || Math.hypot(last.x - x, last.z - z) > STEP) {
      p.unshift({ x, z, nx: sz, nz: -sx, age: 0, power, id: this.laid += STEP });
      if (p.length > POINTS) p.length = POINTS;
    } else Object.assign(p[0]!, { x, z, nx: sz, nz: -sx, age: 0, power });

    const at = this.position.array as Float32Array, f = this.foam.array as Float32Array;
    p.forEach((w, i) => {
      const k = w.age / LIFE, out = 0.75 + w.age * 1.7 * (0.4 + w.power * 0.6), wide = 0.26 + w.age * 0.1;
      const edges = [-out - wide, -out + wide, -0.5, 0.5, out - wide, out + wide];
      edges.forEach((e, j) => {
        const v = i * 6 + j;
        at[v * 3] = w.x + w.nx * e; at[v * 3 + 1] = 0; at[v * 3 + 2] = w.z + w.nz * e;
        f[v * 4] = j % 2 ? 1 : -1; f[v * 4 + 1] = w.id + (j > 3 ? 50 : 0); f[v * 4 + 2] = j === 2 || j === 3 ? Math.min(1, 0.12 + k * 3) : k; f[v * 4 + 3] = w.power;
      });
    });
    this.mesh.geometry.setDrawRange(0, Math.max(0, p.length - 1) * 18);
    this.mesh.visible = p.length > 1;
    this.position.needsUpdate = this.foam.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
export function syncWater(time: number): void {
  waterUniforms.uTime.value = time;
  waterUniforms.uRough.value = sea.rough;
}
