/** The water: three flat tones of streaks, cream foam wherever something stands in it, and the ring's boundary. */
import * as THREE from 'three';
import type { StagePalette } from '../../data/world';
import type { Circle } from '../../types';
import { LIGHT_GLSL, lightUniforms } from '../kit';
import { sea, WAVE_GLSL } from '../waves';
import { BAYER, LAMPLIT } from './material';

const CELL = 2.5, SIZE = 512, REACH = 8;

/** Fine squares near the middle, then ever longer ones out to the horizon. */
function grid(): THREE.BufferGeometry {
  const line = [0];
  for (let i = 1; i <= 17; i++) line.push(i * CELL);
  for (const d of [50, 62, 80, 105, 140, 200, 300, 415]) line.push(d);
  const axis = [...line.slice(1).reverse().map((v) => -v), ...line], n = axis.length;
  const pos: number[] = [], index: number[] = [];
  for (const z of axis) for (const x of axis) pos.push(x, 0, z);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i;
    index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

export class Sea {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private shore = new THREE.DataTexture(new Uint8Array(SIZE * SIZE), SIZE, SIZE, THREE.RedFormat);
  /** x, z, radius, charge */
  readonly ring = new THREE.Vector4(0, 0, 0, 0);
  private blend = new THREE.Color();

  constructor() {
    this.shore.magFilter = this.shore.minFilter = THREE.LinearFilter;
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uRough: { value: 1 }, uNear: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
      uExtent: { value: 1 }, uEdge: { value: 100 }, uMirror: { value: 0 }, uFence: { value: 0 }, uGlint: { value: new THREE.Vector3() }, uGlintColor: { value: new THREE.Color() }, uEye: { value: new THREE.Vector3() },
    }]);
    this.mesh = new THREE.Mesh(grid(), new THREE.ShaderMaterial({
      fog: true,
      uniforms: { ...uniforms, ...lightUniforms, uShore: { value: this.shore }, uRing: { value: this.ring } },
      vertexShader: `
#include <fog_pars_vertex>
uniform float uTime, uRough; uniform vec3 uEye; varying vec3 vPos;
${WAVE_GLSL}
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  float d = distance(p.xz, uEye.xz);
  p.y = waterHeight(p.xz, uTime, uRough) * (1.0 - smoothstep(70.0, 130.0, d));
  vPos = p.xyz;
  vec4 mvPosition = viewMatrix * p;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: `
#include <fog_pars_fragment>
uniform float uTime, uExtent, uEdge, uMirror, uFence; uniform vec3 uGlint, uGlintColor; uniform vec3 uNear, uMid, uFar, uFoam, uEye; uniform vec4 uRing; uniform sampler2D uShore;
varying vec3 vPos;
${LIGHT_GLSL}
${BAYER}
${LAMPLIT}
float rnd(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 43.7); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vPos.xz; float d = distance(p, uEye.xz), t = uTime;
  vec3 c = mix(mix(uNear, uMid, smoothstep(16.0, 52.0, d)), uFar, smoothstep(46.0, 105.0, d));

  // Swirly streaks, bent by a slow warp and cut into three tones. They thin out with distance.
  vec2 warp = vec2(noise(p * 0.16 + t * 0.05), noise(p * 0.16 + 40.0 - t * 0.04)) * 5.0;
  float streak = noise(vec2(p.x * 0.42 + warp.x, p.y * 1.5 + warp.y * 2.2) + vec2(t * 0.12, t * 0.2)) * 0.62 + noise(vec2(p.x * 1.1 - warp.y, p.y * 3.4 + warp.x) - t * 0.16) * 0.38;
  float tone = step(0.57, streak) - step(streak, 0.37);
  c *= 1.0 + tone * mix(0.11, 0.035, smoothstep(15.0, 70.0, d)) * (1.0 - uMirror * 0.4);
  // Crests catch a little more light.
  c *= 1.0 + 0.07 * step(0.2, vPos.y + (streak - 0.5) * 0.25);

  // Past the edge of the chart the water goes dark.
  float beyond = smoothstep(uEdge - 2.0, uEdge + 18.0, length(p)) * (1.0 - smoothstep(35.0, 80.0, d));
  c = mix(c, c * 0.32, step(bayer4(gl_FragCoord.xy), beyond) * 0.9);

  float alpha = lamplit(p);
  vec2 px = max(fwidth(p), vec2(0.001));
  float fogged = smoothstep(fogNear, fogFar, vFogDepth);

  // Glints: one pixel or two, in loose drifts.
  vec2 cell = floor(p / vec2(3.2, 2.2)), q = (fract(p / vec2(3.2, 2.2)) - vec2(rnd(cell + 3.0), rnd(cell + 9.0))) * vec2(3.2, 2.2);
  float drift = noise(p * 0.045 + 7.0), wink = fract(rnd(cell) * 7.0 + t * 0.21);
  float glint = step(abs(q.x), px.x * 1.1) * step(abs(q.y), px.y * 0.6) * step(0.52, drift) * step(wink, mix(0.4, 0.1, smoothstep(30.0, 100.0, d))) * step(26.0 + rnd(cell + 1.0) * 14.0, d) * step(d, 120.0);
  c = mix(c, uFoam, glint * (1.0 - uMirror));

  // A low light lays a broken road of itself across the water, toward whoever's looking.
  if (uGlint.z > 0.01) {
    float toward = dot(normalize(p - uEye.xz), uGlint.xy), road = smoothstep(0.955 - 0.03 * uGlint.z, 1.0, toward) * smoothstep(12.0, 45.0, d);
    float dash = step(0.93 - road * 0.42, noise(vec2(p.x * 0.5 + warp.x * 0.3, p.y * 2.2) + vec2(t * 0.25, t * 0.4)) * 0.7 + noise(p * 1.7 - t * 0.5) * 0.3) * step(0.02, road);
    float lit = dash * uGlint.z;
    c = mix(c, uGlintColor, lit);
    alpha *= 1.0 - lit;
    fogged *= 1.0 - lit * 0.5;
  }

  // The edge of the last arena: the border of an airmail envelope, painted on the sea.
  if (uFence > 0.5) {
    float out_ = length(p) - uEdge, turn = atan(p.x, p.y) * uEdge / 2.6 + out_ * 0.45;
    float band = step(abs(out_), max(0.75, length(px) * 1.2)) * step(fract(turn * 2.0), 0.62);
    vec3 stripe = mod(floor(turn * 2.0), 2.0) < 1.0 ? vec3(0.62, 0.02, 0.07) : vec3(0.85, 0.7, 0.5);
    c = mix(c, stripe, band);
    alpha = mix(alpha, 0.35, band);
    fogged *= 1.0 - band * 0.5;
  }

  // Mirror water: the sky's stars, in the wrong place. They slip with the swell.
  if (uMirror > 0.5) {
    vec3 ray = normalize(vPos - uEye);
    vec2 sky = vec2(atan(ray.x, ray.z) * 26.0, -ray.y / length(ray.xz) * 26.0) + vec2(noise(p * 0.5 + t * 0.3), noise(p * 0.5 - t * 0.25)) * 0.35;
    vec2 at = floor(sky), off = fract(sky) - vec2(0.2 + 0.6 * rnd(at), 0.2 + 0.6 * rnd(at + 5.0)), sp = max(fwidth(sky), vec2(0.001));
    float seen = rnd(at + 11.0), size = seen > 0.93 ? 1.5 : 0.7;
    float star = step(0.6, seen) * step(abs(off.x) / sp.x + abs(off.y) / sp.y, size) * (1.0 - step(0.9, fract(seen * 9.0 + t * 0.1)));
    c = mix(c, seen > 0.88 ? vec3(1.0, 0.72, 0.9) : uFoam, star);
    alpha *= 1.0 - star;
  }

  // Foam: a thick band with a torn edge, and a thin line that laps outward.
  float shore = texture2D(uShore, p / uExtent + 0.5).r * ${REACH.toFixed(1)};
  if (shore < 5.0) {
    float torn = noise(p * 2.3 + t * 0.15) * 0.55 + noise(p * 6.5) * 0.45;
    c = mix(c, uMid, step(shore + torn * 1.6, 2.7) * 0.4 * (1.0 - uMirror * 0.6));
    float width = 0.34 + 0.16 * sin(t * 0.8 + noise(p * 0.12) * 9.0);
    float band = step(shore, width + torn * 0.75);
    float lap = fract(t * 0.13 + noise(p * 0.07) * 2.0), reach = 0.9 + lap * 2.1;
    band = max(band, step(abs(shore - reach), 0.16 * (1.0 - lap)) * step(0.42 + lap * 0.25, torn));
    c = mix(c, uFoam, band);
  }

  // The Lift's circle: dashes on the water, filling to a solid line as it charges.
  if (uRing.z > 0.5) {
    vec2 r = p - uRing.xy; float off = abs(length(r) - uRing.z), turn = atan(r.x, r.y) / 6.28318 + 0.5, wide = max(0.3, length(px) * 0.8);
    float dash = step(fract(turn * 56.0 + t * 0.4), 0.55), done = step(turn, uRing.w);
    float line = step(off, wide * mix(0.8, 1.7, done)) * max(dash, done);
    c = mix(c, done > 0.5 ? vec3(1.0, 0.84, 0.42) : uFoam, line);
    alpha *= 1.0 - line; fogged *= 1.0 - line * 0.6;
  }

  c = mix(c, fogColor, fogged);
  gl_FragColor = vec4(c, alpha == 0.0 ? 0.0 : mix(alpha, 1.0, fogged * 0.8));
}`,
    }));
    this.mesh.frustumCulled = false;
  }

  /** Distance to the nearest solid thing, baked once per world. */
  bake(circles: readonly Circle[], radius: number, palette: StagePalette, mirror: boolean): void {
    const u = this.mesh.material.uniforms, extent = (radius + 25) * 2, scale = SIZE / extent;
    const data = this.shore.image.data as Uint8Array;
    data.fill(255);
    for (const c of circles) {
      const reach = (c.r + REACH) * scale, cx = (c.x / extent + 0.5) * SIZE - 0.5, cz = (c.z / extent + 0.5) * SIZE - 0.5;
      const x0 = Math.max(0, Math.floor(cx - reach)), x1 = Math.min(SIZE - 1, Math.ceil(cx + reach)), z1 = Math.min(SIZE - 1, Math.ceil(cz + reach));
      for (let z = Math.max(0, Math.floor(cz - reach)); z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const d = (Math.hypot(x - cx, z - cz) / scale - c.r) * (255 / REACH), i = z * SIZE + x;
        if (d < data[i]!) data[i] = Math.max(0, d);
      }
    }
    this.shore.needsUpdate = true;
    u.uFence!.value = 0; u.uGlint!.value.set(0, 0, 0);
    u.uExtent!.value = extent; u.uEdge!.value = radius; u.uMirror!.value = mirror ? 1 : 0;
    (['uNear', 'uMid', 'uFar', 'uFoam'] as const).forEach((name, i) => (u[name]!.value as THREE.Color).set(palette.water[i]!));
  }

  /** The last arena only: the fence, and the water turning from `night` to `dawn` colours as `k` goes 0-1. */
  arena(night: readonly string[], dawn: readonly string[], k: number, sunAt: number, clockAt: number): void {
    const u = this.mesh.material.uniforms;
    u.uFence!.value = 1;
    (['uNear', 'uMid', 'uFar', 'uFoam'] as const).forEach((name, i) => (u[name]!.value as THREE.Color).set(night[i]!).lerp(this.blend.set(dawn[i]!), k));
    const sun = k > 0.35, at = sun ? sunAt : clockAt;
    (u.uGlint!.value as THREE.Vector3).set(Math.sin(at), Math.cos(at), sun ? THREE.MathUtils.smoothstep(k, 0.35, 1) : 0.45 * (1 - k / 0.35));
    (u.uGlintColor!.value as THREE.Color).set(sun ? '#ffd45e' : '#d98a9a');
  }

  update(time: number, camera: THREE.Camera): void {
    const u = this.mesh.material.uniforms;
    u.uTime!.value = time; u.uRough!.value = sea.rough;
    (u.uEye!.value as THREE.Vector3).copy(camera.position);
    // Centre the fine squares ahead of the camera, on whole cells so the swell doesn't swim.
    const e = camera.matrixWorld.elements, l = Math.hypot(e[8]!, e[10]!) || 1;
    this.mesh.position.set(Math.round((camera.position.x - (e[8]! / l) * 24) / CELL) * CELL, 0, Math.round((camera.position.z - (e[10]! / l) * 24) / CELL) * CELL);
    this.mesh.updateMatrixWorld();
  }

  dispose(): void {
    this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.shore.dispose();
  }
}
