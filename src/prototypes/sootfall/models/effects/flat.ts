/**
 * Every flat, hard-edged shape (decals, swing crescents, stars) is one quad whose fragment shader
 * cuts the silhouette, so the whole lot costs one draw call and edges stay crisp at any size.
 */
import * as THREE from 'three';

export const Shape = {
  disc: 0, ring: 1, sector: 2, line: 3, shadow: 4, cracks: 5, crescent: 6, spear: 7, star: 8, web: 9, spin: 10, ripple: 11,
} as const;

const VERT = /* glsl */ `
attribute vec3 aCol;
attribute vec4 aPar;
attribute vec2 aExt;
varying vec3 vCol;
varying vec4 vPar;
varying vec2 vExt;
varying vec2 vP;
varying vec2 vS;
void main() {
  vCol = aCol; vPar = aPar; vExt = aExt;
  vP = position.xz;
  // world size of the half-quad, so outlines keep a constant width in units
  vS = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
varying vec3 vCol;
varying vec4 vPar; // shape, p1, p2, alpha
varying vec2 vExt; // p3, seed
varying vec2 vP;
varying vec2 vS;
float hash(float n) { return fract(sin(n * 91.73 + 3.1) * 43758.5453); }
void main() {
  int shape = int(vPar.x + 0.5);
  float p1 = vPar.y, p2 = vPar.z, p3 = vExt.x, seed = vExt.y;
  float alpha = vPar.w;
  vec3 col = vCol;
  float r = length(vP);
  float a = atan(vP.x, vP.y);
  float edge = 0.11 / max(vS.x, 0.05); // ~2 pixels at game scale
  if (shape == 0) {
    if (r > 1.0) discard;
  } else if (shape == 1) {
    if (r > 1.0 || r < p1) discard;
  } else if (shape == 2) {
    // telegraph sector: p1 half angle (PI = circle), p2 progress
    if (r > 1.0 || abs(a) > p1) discard;
    float side = p1 < 3.1 ? (p1 - abs(a)) * r : 9.0;
    bool rim = r > 1.0 - edge * 1.3 || side < edge * 1.1;
    bool front = p2 > 0.02 && r < p2 && r > p2 - edge;
    if (rim) { alpha = min(1.0, alpha * 1.25); col = mix(vCol, vec3(1.0, 0.36, 0.04), smoothstep(0.7, 1.0, p2)); }
    else if (front) { col = mix(vCol, vec3(1.0, 0.45, 0.08), 0.8); alpha *= 0.95; }
    else alpha *= r < p2 ? 0.62 : 0.22;
  } else if (shape == 3) {
    float t = vP.y * 0.5 + 0.5;
    float sx = (1.0 - abs(vP.x)) * vS.x;
    float sz = (1.0 - abs(vP.y)) * vS.y;
    bool rim = min(sx, sz) < 0.11;
    bool front = p2 > 0.02 && t < p2 && (p2 - t) * vS.y * 2.0 < 0.12;
    if (rim) { alpha = min(1.0, alpha * 1.25); col = mix(vCol, vec3(1.0, 0.36, 0.04), smoothstep(0.7, 1.0, p2)); }
    else if (front) { col = mix(vCol, vec3(1.0, 0.45, 0.08), 0.8); }
    else alpha *= t < p2 ? 0.62 : 0.22;
  } else if (shape == 4) {
    if (r > 1.0) discard;
    if (r > 0.72) alpha *= 0.55;
  } else if (shape == 5) {
    if (r > 1.0) discard;
    float n = 9.0;
    float k = floor((a + 3.14159) / 6.28318 * n);
    float centre = (k + 0.5) / n * 6.28318 - 3.14159 + (hash(k + seed) - 0.5) * 0.4;
    float jag = (hash(floor(r * 7.0) + k * 13.0 + seed) - 0.5) * 0.1;
    float d = abs(a - centre + jag / max(r, 0.2)) * r;
    float len = 0.55 + 0.45 * hash(k * 5.0 + seed);
    bool ring = abs(r - 0.42 - (hash(floor(a * 6.0) + seed) - 0.5) * 0.08) < 0.035;
    if (!((d < 0.05 * (1.0 - r / len) + 0.008 && r < len && r > 0.12) || ring)) discard;
  } else if (shape == 6) {
    // crescent: p1 half angle, p2 erosion 0..1, p3 side
    if (abs(a) > p1) discard;
    float s = (p1 - p3 * a) / (2.0 * p1);
    float thick = p1 > 3.0 ? 0.3 : 0.5;
    float inner = 1.0 - thick * pow(s, 1.3) - 0.03;
    if (r > 1.0 || r < inner || s < p2) discard;
    float band = (r - inner) / (1.0 - inner);
    col = mix(vCol * vCol * 0.9, vCol, step(0.35, band));
    col = mix(col, vec3(1.0, 0.9, 0.68), step(0.74, band) * step(0.3, s));
  } else if (shape == 7) {
    // lance: p2 erosion from the tail
    float t = vP.y * 0.5 + 0.5;
    float w = t < 0.78 ? t / 0.78 : (1.0 - t) / 0.22;
    if (abs(vP.x) > w || t < p2) discard;
    if (abs(vP.x) < w * 0.4 && t > 0.35) col = vec3(1.0, 0.9, 0.68);
  } else if (shape == 8) {
    // star: p1 number of points, p2 inner radius
    float k = abs(fract(a * p1 / 6.28318 + seed) - 0.5) * 2.0;
    float lim = mix(p2, 1.0, pow(k, 2.2));
    if (r > lim) discard;
    if (r < p2 * 0.9) col = vec3(1.0, 0.95, 0.82);
  } else if (shape == 9) {
    if (r > 1.0) discard;
    float spoke = abs(fract(a / 6.28318 * 8.0 + 0.5) - 0.5) / 8.0 * 6.28318 * r;
    float ring = abs(fract(r * 3.0 + 0.15 * abs(sin(a * 4.0))) - 0.5) / 3.0;
    if (spoke > 0.035 && ring > 0.03) alpha *= 0.18;
  } else if (shape == 10) {
    // whirl: two comet tails, p1 rotation, p2 erosion, p3 side
    if (r > 1.0 || r < 0.34) discard;
    float s = fract((a * p3 + p1) / 3.14159);
    if (s < p2 || r < 1.0 - 0.55 * s) discard;
    col = mix(vCol * 0.75, vCol, step(0.5, s));
    if (r > 0.86 && s > 0.55) col = vec3(1.0, 0.9, 0.68);
  } else {
    if (r > 1.0) discard;
    float w = fract(r * 3.0 - p1);
    alpha *= (w < 0.2 || r > 1.0 - edge) ? 1.0 : 0.45;
  }
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

const mat = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const col = new THREE.Color();
const tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

export class Flats {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private colour: THREE.InstancedBufferAttribute;
  private par: THREE.InstancedBufferAttribute;
  private ext: THREE.InstancedBufferAttribute;

  constructor(private cap: number, order: number) {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    // rotateX(-90) maps plane +y to -z; flip so the shader's vP.y runs along +z
    const p = geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, -p.getZ(i));
    geometry.index!.array.reverse();
    const attr = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size).setUsage(THREE.DynamicDrawUsage);
    this.colour = attr(3);
    this.par = attr(4);
    this.ext = attr(2);
    geometry.setAttribute('aCol', this.colour).setAttribute('aPar', this.par).setAttribute('aExt', this.ext);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.count = 0;
  }

  begin(): void { this.n = 0; }

  private write(shape: number, colour: number, alpha: number, p1: number, p2: number, p3: number, seed: number): void {
    const i = this.n++;
    this.mesh.setMatrixAt(i, mat);
    col.set(colour);
    this.colour.setXYZ(i, col.r, col.g, col.b);
    this.par.setXYZW(i, shape, p1, p2, alpha);
    this.ext.setXY(i, p3, seed);
  }

  /** Lies flat at height y, local +z along `facing`. */
  add(shape: number, colour: number, alpha: number, x: number, y: number, z: number, sx: number, sz: number, facing = 0, p1 = 0, p2 = 0, p3 = 1, seed = 0): void {
    if (this.n >= this.cap || alpha <= 0.01) return;
    mat.compose(pos.set(x, y, z), quat.setFromAxisAngle(up, facing), scl.set(sx, 1, sz));
    this.write(shape, colour, alpha, p1, p2, p3, seed);
  }

  /** Faces the camera. */
  face(shape: number, colour: number, alpha: number, camera: THREE.Camera, x: number, y: number, z: number, size: number, p1 = 0, p2 = 0, seed = 0): void {
    if (this.n >= this.cap || alpha <= 0.01) return;
    mat.compose(pos.set(x, y, z), quat.copy(camera.quaternion).multiply(tip), scl.set(size, 1, size));
    this.write(shape, colour, alpha, p1, p2, 1, seed);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.colour.needsUpdate = true;
    this.par.needsUpdate = true;
    this.ext.needsUpdate = true;
  }
}
