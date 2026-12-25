/** Everything flat on the water: fish shadows, ripples, bubbles, vent glow. One draw call. */
import * as THREE from 'three';
import { LIGHT_GLSL, lightUniforms } from '../kit';
import { sea, WAVE_GLSL } from '../waves';
import { BAYER, LAMPLIT } from './material';

export type DecalKind = 0 | 1 | 2 | 3 | 4;
export const FISH: DecalKind = 0, RING: DecalKind = 1, BUBBLE: DecalKind = 2, EYE: DecalKind = 3, BOIL: DecalKind = 4;
const MAX = 420;

export class Decals {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private place = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private ink = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private count = 0;

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPlace', this.place).setAttribute('iLook', this.look).setAttribute('iInk', this.ink);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -60,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...lightUniforms, uTime: { value: 0 }, uRough: { value: 1 } },
      vertexShader: `
#include <fog_pars_vertex>
attribute vec4 iPlace, iLook, iInk; uniform float uTime, uRough; varying vec2 vUv; varying vec2 vAt; varying vec4 vLook, vInk;
${WAVE_GLSL}
void main() {
  // iPlace: x, z, size, turn. iLook: kind, solidity, phase, glow.
  float s = sin(iPlace.w), c = cos(iPlace.w);
  vec2 q = position.xz * iPlace.z; vUv = position.xz; vLook = iLook; vInk = iInk;
  vec3 p = vec3(iPlace.x + q.x * c + q.y * s, 0.0, iPlace.y - q.x * s + q.y * c);
  p.y = waterHeight(p.xz, uTime, uRough) + 0.07; vAt = p.xz;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: `
#include <fog_pars_fragment>
uniform float uTime; varying vec2 vUv; varying vec2 vAt; varying vec4 vLook, vInk;
${LIGHT_GLSL}
${BAYER}
${LAMPLIT}
void main() {
  vec2 p = vUv; float r = length(p), kind = vLook.x, on = 0.0;
  if (kind < 0.5) {
    // Head toward +Y, tail lashing.
    p.x += sin(p.y * 2.6 + vLook.z) * 0.13 * (1.0 - p.y);
    float body = length(vec2(p.x * 3.1, (p.y - 0.18) * 1.35)), tail = step(-0.95, p.y) * step(p.y, -0.42) * step(abs(p.x), (-0.36 - p.y) * 0.62);
    on = max(step(body, 1.0), tail);
  } else if (kind < 1.5) {
    float a = atan(p.x, p.y);
    on = step(abs(r - 0.9), 0.045 + 0.05 * sin(a * 3.0 + vLook.z)) * step(0.2, sin(a * 5.0 + vLook.z) * 0.5 + 0.6);
  } else if (kind < 2.5) {
    on = step(r, 0.95) * max(step(0.55, r), step(length(p - vec2(-0.2, 0.25)), 0.24));
  } else if (kind < 3.5) {
    // An eye, open by its phase; the pupil is a slot.
    float lid = (1.0 - p.x * p.x) * 0.55 * vLook.z;
    on = step(abs(p.y), lid) * (1.0 - step(length(vec2(p.x * 3.4, p.y * 1.2)), 0.42));
  } else {
    float a = atan(p.x, p.y), wob = sin(a * 7.0 + uTime * 1.6) * 0.05 + sin(a * 3.0 - uTime) * 0.06;
    on = step(abs(r - 0.82 + wob), 0.07) + step(r + wob, vLook.z * 0.75) * step(0.35, fract(r * 4.0 - uTime * 0.8));
  }
  if (on < 0.5 || vLook.y < bayer4(gl_FragCoord.xy)) discard;
  float haze = smoothstep(fogNear, fogFar, vFogDepth) * (1.0 - vLook.w * 0.7);
  gl_FragColor = vec4(mix(vInk.rgb, fogColor, haze), vLook.w > 0.5 ? 0.0 : mix(lamplit(vAt), 1.0, haze));
}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  begin(): void { this.count = 0; }
  /** `solid` fades by dither, `phase` animates, `glow` ignores the night. */
  add(kind: DecalKind, x: number, z: number, size: number, turn: number, color: THREE.Color, solid: number, phase = 0, glow = 0): void {
    if (this.count >= MAX || solid <= 0) return;
    const i = this.count++;
    this.place.setXYZW(i, x, z, size, turn);
    this.look.setXYZW(i, kind, solid, phase, glow);
    this.ink.setXYZW(i, color.r, color.g, color.b, 1);
  }
  end(time: number): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.place.needsUpdate = this.look.needsUpdate = this.ink.needsUpdate = true;
    this.mesh.material.uniforms.uTime!.value = time;
    this.mesh.material.uniforms.uRough!.value = sea.rough;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
