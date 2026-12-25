/** Where a creature meets the water: a torn ring of foam, or the dithered shadow of something hovering. One draw call for all. */
import * as THREE from 'three';
import { LIGHT_GLSL, lightUniforms } from '../kit';
import { sea, WAVE_GLSL } from '../waves';

const MAX = 48, SIDES = 28;
function ring(): THREE.BufferGeometry {
  const v: number[] = [], index: number[] = [];
  for (let i = 0; i <= SIDES; i++) for (const r of [0, 0.75, 1, 1.35]) v.push(Math.sin((i / SIDES) * Math.PI * 2) * r, r, Math.cos((i / SIDES) * Math.PI * 2) * r);
  for (let i = 0; i < SIDES; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(index);
  return g;
}
export class Marks {
  readonly mesh: THREE.Mesh;
  /** x, z, radius, +strength for foam or -strength for shadow; then stretch and heading. */
  private place = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private shape = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  private geometry = new THREE.InstancedBufferGeometry();
  private material: THREE.ShaderMaterial;
  private count = 0;

  constructor() {
    const base = ring();
    this.geometry.setAttribute('position', base.getAttribute('position'));
    this.geometry.setIndex(base.getIndex());
    this.geometry.setAttribute('aPlace', this.place);
    this.geometry.setAttribute('aShape', this.shape);
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...lightUniforms, uTime: { value: 0 }, uRough: { value: 1 } },
      fog: true, side: THREE.DoubleSide,
      vertexShader: `
#include <fog_pars_vertex>
attribute vec4 aPlace; attribute vec2 aShape; uniform float uTime, uRough; varying vec2 vAt, vWorld; varying float vKind;
${WAVE_GLSL}
void main() {
  vAt = position.xz; vKind = aPlace.w;
  vec2 q = position.xz * vec2(1.0, aShape.x) * aPlace.z;
  float s = sin(aShape.y), c = cos(aShape.y);
  vWorld = aPlace.xy + vec2(q.x * c + q.y * s, q.y * c - q.x * s);
  vec4 mvPosition = viewMatrix * vec4(vWorld.x, waterHeight(vWorld, uTime, uRough) + 0.07, vWorld.y, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: `
#include <fog_pars_fragment>
varying vec2 vAt, vWorld; varying float vKind; uniform float uTime;
${LIGHT_GLSL}
void main() {
  float r = length(vAt), a = atan(vAt.x, vAt.y), t = floor(uTime * 6.0) / 6.0;
  vec3 color;
  if (vKind > 0.0) {
    float edge = sin(a * 7.0 + t * 1.1) * 0.05 + sin(a * 13.0 - t * 1.7) * 0.04 + sin(a * 23.0) * 0.02;
    float slosh = sin(t * 2.0) * 0.04;
    float tear = step(0.25, fract(a * 1.75 + sin(t) * 0.1));
    bool foam = r > 0.84 + edge && r < 1.02 + edge + slosh || (r > 1.14 + edge * 1.4 + slosh && r < 1.2 + edge * 1.4 + slosh && tear > 0.5);
    if (!foam || vKind < 0.5) discard;
    color = vec3(1.0, 0.855, 0.665);
  } else {
    vec2 q = mod(floor(gl_FragCoord.xy), 2.0);
    if (r > 1.0 || (r > 0.7 && mod(q.x + q.y, 2.0) > 0.5)) discard;
    color = vec3(0.006, 0.045, 0.06);
  }
  gl_FragColor = vec4(color, 1.0);
  #include <fog_fragment>
  gl_FragColor.a = tintLeft(vWorld);
}`,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
  }
  begin(time: number): void {
    this.count = 0;
    this.material.uniforms.uTime!.value = time;
    this.material.uniforms.uRough!.value = sea.rough;
  }
  foam(x: number, z: number, r: number, strength: number, stretch = 1, heading = 0): void { this.push(x, z, r, strength, stretch, heading); }
  shadow(x: number, z: number, r: number, strength: number): void { this.push(x, z, r * clampFade(strength), -1, 1, 0); }
  private push(x: number, z: number, r: number, kind: number, stretch: number, heading: number): void {
    if (this.count >= MAX) return;
    this.place.setXYZW(this.count, x, z, r, kind);
    this.shape.setXY(this.count++, stretch, heading);
  }
  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.place.needsUpdate = this.shape.needsUpdate = true;
  }
  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
const clampFade = (v: number): number => Math.max(0.01, Math.min(1, v));
