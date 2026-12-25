/**
 * The sender comes apart: a few thousand letters lift off the body, top first, and blow away down the wind.
 * One draw call and nothing moved on the CPU: each letter's whole flight is worked out from its age.
 */
import * as THREE from 'three';
import { INK, LIGHT_GLSL, lightUniforms } from '../kit';

const COUNT = 2600;
/** Seconds of stillness first, and until the last one is out of sight. */
const WAIT = 1.3, END = 17;

export class Flight {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private age = END;

  constructor() {
    const base = new THREE.PlaneGeometry(1, 0.68), g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('uv', base.getAttribute('uv'));
    // seed: angle round the body, how far out, how high, chance. more: when it leaves, and three more chances.
    const seed = new Float32Array(COUNT * 4), more = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      const h = Math.random();
      seed.set([Math.random() * 6.283, 0.35 + 0.65 * Math.sqrt(Math.random()), h, Math.random()], i * 4);
      more.set([WAIT + (1 - h) * 4.2 + Math.random() ** 2 * 2.6, Math.random(), Math.random(), Math.random()], i * 4);
    }
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    g.setAttribute('more', new THREE.InstancedBufferAttribute(more, 4));
    g.instanceCount = COUNT;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...lightUniforms, uAge: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(0, -1) } },
      side: THREE.DoubleSide,
      vertexShader: `
attribute vec4 seed; attribute vec4 more; uniform float uAge; uniform vec3 uFrom; uniform vec2 uWind;
varying vec2 vUv; varying vec2 vWorld; varying float vShade;
void main() {
  float t = uAge - more.x, life = 6.0 + more.y * 4.0;
  vUv = uv; vShade = more.w;
  if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vWorld = vec2(0.0); return; }
  vec2 out_ = vec2(sin(seed.x), cos(seed.x));
  // Narrower at the head, wider at the shoulders and the hands.
  float wide = seed.z > 0.72 ? 3.6 : seed.z > 0.35 ? 7.5 : 6.0;
  vec3 p = uFrom + vec3(out_.x * wide * seed.y, 0.6 + seed.z * 16.0, out_.y * wide * seed.y);
  // A lazy peel outward and up, then the wind takes it, harder and harder.
  float peel = 1.0 - exp(-t * 1.4), wind = t * t * (0.35 + more.z * 0.75);
  p.xz += out_ * peel * (1.5 + more.z * 4.0) + uWind * wind + vec2(sin(t * (1.3 + seed.w * 2.0) + seed.x * 5.0), cos(t * (1.1 + more.y) + seed.w * 9.0)) * peel * 1.4;
  p.y += t * (0.2 + seed.w * 1.8) + sin(t * 2.4 + more.w * 20.0) * 0.6 * peel;
  float yaw = seed.w * 6.283 + t * (more.y - 0.5) * 7.0, roll = more.w * 6.283 + t * (2.0 + more.z * 4.0);
  vec2 q = position.xy * (1.35 + more.w * 1.1) * min(1.0, t * 6.0 + 0.4) * min(1.0, (life - t) * 1.2) * smoothstep(3.0, 9.0, distance(p, cameraPosition));
  vec3 across = vec3(cos(yaw), 0.0, sin(yaw)), along = vec3(-sin(yaw) * cos(roll), sin(roll), cos(yaw) * cos(roll));
  p += across * q.x + along * q.y;
  vWorld = p.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: `
varying vec2 vUv; varying vec2 vWorld; varying float vShade; ${LIGHT_GLSL}
void main() {
  vec2 p = vUv - 0.5;
  vec3 c = vShade > 0.82 ? vec3(0.69, 0.47, 0.24) : vShade > 0.6 ? vec3(0.83, 0.72, 0.56) : vec3(1.0, 0.85, 0.65);
  if (abs(p.y - abs(p.x) * 0.75 + 0.03) < 0.05) c *= 0.5;
  if (length(p * vec2(1.0, 0.68)) < 0.11) c = vec3(0.43, 0.0, 0.022);
  if (abs(p.x) > 0.44 || abs(p.y) > 0.4) c = mix(c, vec3(${new THREE.Color(INK).toArray().map((n) => n.toFixed(4)).join(', ')}), 0.55);
  // Takes only some of the night, so it shows against it and warms with the dawn.
  gl_FragColor = vec4(c, tintLeft(vWorld) * 0.45);
}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** `tx, tz`: who to blow past, so it goes by on both sides of them. */
  start(x: number, y: number, z: number, tx: number, tz: number): void {
    const d = Math.hypot(tx - x, tz - z) || 1;
    (this.mesh.material.uniforms.uWind!.value as THREE.Vector2).set((tx - x) / d, (tz - z) / d);
    (this.mesh.material.uniforms.uFrom!.value as THREE.Vector3).set(x, y, z);
    this.age = 0;
  }
  stop(): void {
    this.age = END;
    this.mesh.visible = false;
  }
  update(dt: number): void {
    if (this.age >= END) { this.mesh.visible = false; return; }
    this.age += dt;
    this.mesh.material.uniforms.uAge!.value = this.age;
    this.mesh.visible = this.age > WAIT;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
