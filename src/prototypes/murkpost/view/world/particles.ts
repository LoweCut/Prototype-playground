/** Weather that costs nothing on the CPU: points that fall, rise or drift in the vertex shader. */
import * as THREE from 'three';
import { lofi } from '../lofi';

export interface Weather {
  count: number; color: number;
  /** World size of a flake. */
  size: number;
  /** Box the points live in. */
  min: [number, number, number]; max: [number, number, number];
  /** Units per second; negative falls. */
  rise: number; sway: number; opacity: number;
}

const VERTEX = `
uniform float uTime, uSize, uRise, uSway;
uniform vec2 uLofi;
uniform vec3 uMin, uMax;
attribute float seed;
varying float vSeed;
void main() {
  vec3 span = uMax - uMin;
  vec3 p = position;
  p.y = mod(p.y - uMin.y + uTime * uRise * (0.6 + seed * 0.8), span.y) + uMin.y;
  p.x = mod(p.x - uMin.x + sin(uTime * (0.3 + seed * 0.5) + seed * 40.0) * uSway, span.x) + uMin.x;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, floor(uSize * (0.6 + seed * 0.8) * uLofi.y * projectionMatrix[1][1] * 0.5 / -mv.z + 0.5));
  vSeed = seed;
}`;

const FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
varying float vSeed;
void main() {
  gl_FragColor = vec4(uColor, uOpacity * (0.55 + 0.45 * vSeed));
}`;

export function weather(w: Weather, random: () => number) {
  const position = new Float32Array(w.count * 3), seed = new Float32Array(w.count);
  for (let i = 0; i < w.count; i++) {
    for (let a = 0; a < 3; a++) position[i * 3 + a] = w.min[a]! + random() * (w.max[a]! - w.min[a]!);
    seed[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSize: { value: w.size }, uRise: { value: w.rise }, uSway: { value: w.sway },
      uLofi: lofi.size, uMin: { value: new THREE.Vector3(...w.min) }, uMax: { value: new THREE.Vector3(...w.max) },
      uColor: { value: new THREE.Color(w.color) }, uOpacity: { value: w.opacity },
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  return { points, geometry, material, time: material.uniforms.uTime as { value: number } };
}
