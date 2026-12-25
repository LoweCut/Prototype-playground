/** What hangs far off: a colossal shape in the fog per place, moons, stars, birds, and whatever is in the air. */
import * as THREE from 'three';
import type { StageId } from '../../types';
import { hash } from '../kit';
import { Geo } from './geo';
import { BAYER } from './material';

const FAR = 330, TAU = Math.PI * 2;
type Paint = (g: Geo) => void;
/** Put a shape on the horizon at a bearing in degrees. */
const far = (g: Geo, bearing: number, y: number, draw: () => void, size = 1, roll = 0): void => {
  const a = (bearing / 180) * Math.PI;
  g.at(Math.sin(a) * FAR, y, Math.cos(a) * FAR, a + Math.PI, draw, size, 0, roll);
};
const disc = (g: Geo, r: number, sides = 20): void => { for (let i = 0; i < sides; i++) g.tri([0, 0, 0], [Math.sin((i / sides) * TAU) * r, Math.cos((i / sides) * TAU) * r, 0], [Math.sin(((i + 1) / sides) * TAU) * r, Math.cos(((i + 1) / sides) * TAU) * r, 0]); };
const arc = (g: Geo, r: number, wide: number, from: number, to: number, squash = 1, sides = 30): void => {
  for (let i = 0; i < sides; i++) {
    const a = from + ((to - from) * i) / sides, b = from + ((to - from) * (i + 1)) / sides;
    const p = (q: number, k: number): [number, number, number] => [Math.sin(q) * k, Math.cos(q) * k * squash, 0];
    g.quad(p(a, r), p(b, r), p(b, r - wide), p(a, r - wide));
  }
};

const PAINT: Record<StageId, Paint> = {
  shallows: (g) => {
    // The hauler's bow, stood on end by whatever is under it, and a ringed world behind.
    far(g, 25, -6, () => {
      g.ink('#9fc4bb').quad([-34, 0, 0], [30, 0, 0], [44, 34, 0], [-4, 58, 0]).ink('#8db5ae').quad([-34, 0, 0], [-4, 58, 0], [-14, 54, -1], [-46, 0, -1]);
      g.ink('#7fa9a4').at(6, 58, 0, 0, () => g.box(3, 18, 1), 1, 0, -0.5).at(16, 45, 0, 0, () => g.box(2, 24, 1), 1, 0, -0.4);
      g.ink('#c9dfd6').at(8, 20, 1, 0, () => g.text('ANSEL', 10), 1, 0, -0.38);
    });
    far(g, -28, 48, () => { g.ink('#f3dcc6'); disc(g, 13); g.ink('#e6c6b0'); arc(g, 23, 2.6, 0, TAU, 0.24); });
    for (let i = 0; i < 9; i++) far(g, 60 + i * 34 + hash(4, i) * 14, 24 + hash(5, i) * 34, () => g.ink('#e4d3c6').box(1.5 + hash(6, i) * 4, 1 + hash(7, i) * 2.4, 1), 1, hash(8, i) * 3);
    far(g, 150, -4, () => g.ink('#b5d0c6').lathe([[46, 0], [30, 16], [8, 24]], 9, 0.3, 4)); far(g, 235, -4, () => g.ink('#b5d0c6').lathe([[60, 0], [34, 12], [12, 28], [0, 30]], 9, 0.3, 7));
  },
  stacks: (g) => {
    // Pillars, and on the widest one something has folded its wings.
    far(g, 20, -6, () => {
      g.ink('#b3bfba').lathe([[24, 0], [15, 20], [19, 34]], 9, 0.12, 3);
      g.at(0, 34, 6, 0, () => {
        g.ink('#8f9ea0').blob(13, 15, 8, 3, 0.12).at(5, 17, 0, 0, () => g.blob(6, 5.5, 5, 6, 0.1)).tri([9, 20, 2], [9, 14, 2], [21, 14.5, 2]);
        g.ink('#7d8f94').tri([-12, 12, 6], [2, 8, 8], [-15, -20, 6]).tri([-5, 14, 7], [9, 6, 8], [-2, -18, 7]);
        g.ink('#ffeed5', 0, 0.9).at(6.5, 18, 7, 0, () => disc(g, 1.1, 8));
      }, 0.8);
    });
    for (let i = 0; i < 9; i++) far(g, 65 + i * 31 + hash(3, i) * 16, -6, () => g.ink(i % 2 ? '#c6cec9' : '#b9c4c0').lathe([[13 + hash(4, i) * 8, 0], [6 + hash(5, i) * 5, 16], [9 + hash(6, i) * 5, 28 + hash(7, i) * 30]], 8, 0.14, i));
    far(g, -22, 50, () => { g.ink('#e3e4da'); disc(g, 9); }); far(g, -9, 60, () => { g.ink('#d6dad4'); disc(g, 3.4, 12); });
    far(g, 175, 46, () => { g.ink('#e3e4da'); disc(g, 6); });
  },
  kiln: (g) => {
    // An engine bell the size of a town, still lit, under its own smoke. A low sun behind.
    far(g, 22, -8, () => {
      g.ink('#f2a878'); g.at(-58, 30, -8, 0, () => disc(g, 24));
      g.ink('#8a5650').lathe([[44, 0], [40, 14], [23, 38], [13, 47], [17, 54], [17, 66]], 14);
      g.ink('#ffb45e', 0, 0.9).lathe([[45, 6], [44, 10]], 14, 0, 1, false).ink('#ff9a4a', 0, 0.75).at(0, 0, 46, 0, () => g.quad([-3, 8, 0], [3, 8, 0], [1.4, 30, -22], [-1.4, 30, -22]).quad([14, 8, -2], [18, 8, -4], [9, 28, -26], [7, 28, -24]));
      g.ink('#b98274');
      for (let i = 0; i < 9; i++) g.at(-8 + i * 13, 68 + hash(2, i) * 10 + i * 1.5, -6, 0, () => g.blob(15 + i, 9, 6, i, 0.25));
    });
    for (let i = 0; i < 8; i++) far(g, 72 + i * 33 + hash(3, i) * 12, -5, () => {
      g.ink('#b0756a').lathe([[34 + hash(4, i) * 26, 0], [8 + hash(5, i) * 6, 20 + hash(6, i) * 22]], 8, 0.2, i);
      if (i % 2) g.ink('#ffb45e', 0, 0.8).at(0, 19 + hash(6, i) * 22, 2, 0, () => g.lathe([[7, 0], [5, 1.6]], 8));
    });
  },
  quiet: (g) => {
    // A ring too big to have been built, going into the sea and presumably out the other side.
    far(g, 18, 6, () => {
      g.ink('#8f7fc0'); arc(g, 82, 7, -1.62, 1.62, 0.66, 44);
      g.ink('#dcd0ff', 0, 0.8); for (let i = 0; i < 15; i++) if (i % 4 !== 1) { const a = -1.4 + i * 0.2; g.at(Math.sin(a) * 78.5, Math.cos(a) * 78.5 * 0.66, 0.6, 0, () => disc(g, 0.9, 6)); }
      g.ink('#b9a8e8'); g.at(0, 27, -3, 0, () => disc(g, 21, 26)); g.ink('#8f7fc0'); g.at(7, 32, -2, 0, () => disc(g, 5, 12)); g.at(-8, 21, -2, 0, () => disc(g, 7, 12)); g.at(3, 14, -2, 0, () => disc(g, 2.6, 10));
    });
    for (let i = 0; i < 8; i++) far(g, 70 + i * 33 + hash(3, i) * 14, 6 + hash(4, i) * 26, () => g.ink(i % 2 ? '#9a8cc8' : '#a99cd4').lathe([[0, -14], [7 + hash(5, i) * 8, -3], [9 + hash(6, i) * 10, 2], [0, 8]], 7, 0.3, i));
    far(g, 190, 44, () => { g.ink('#c8b8f0'); disc(g, 8); });
  },
};

/** Air: motes that wrap round the camera in a box, so there is always the same small number of them. */
const AIR = { none: 0, ash: 1, motes: 2, rain: 3 } as const;

export class Sky {
  readonly group = new THREE.Group();
  private farMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'attribute vec3 color; attribute vec3 aFx; varying vec3 vColor; varying float vY, vGlow; void main() { vColor = color; vGlow = aFx.z; vY = position.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vColor; varying float vY, vGlow; ${BAYER}
void main() {
  // The foot of everything is lost in fog, in chunky steps.
  float clear = smoothstep(-4.0, 34.0, vY + (bayer4(gl_FragCoord.xy) - 0.5) * 9.0); clear = max(floor(clear * 6.0 + 0.5) / 6.0, vGlow);
  gl_FragColor = vec4(mix(vec3(1.0), vColor, clear * 0.92), 1.0 - vGlow);
}`,
  });
  private far = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.BufferGeometry(), this.farMaterial);
  private stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private air: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private stage: StageId = 'shallows';
  private rain = 0;

  constructor() {
    this.far.renderOrder = -10;
    const star: number[] = [], seed: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = hash(1, i) * TAU, e = Math.asin(hash(2, i) ** 1.4 * 0.95 + 0.03);
      star.push(Math.sin(a) * Math.cos(e) * FAR * 1.1, Math.sin(e) * FAR * 1.1, Math.cos(a) * Math.cos(e) * FAR * 1.1);
      seed.push(hash(3, i));
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(star, 3)).setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    this.stars = new THREE.Points(sg, new THREE.ShaderMaterial({
      depthWrite: false, uniforms: { uDark: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'attribute float aSeed; uniform float uDark, uTime; varying float vOn; void main() { vOn = step(aSeed, uDark) * step(0.12, fract(aSeed * 17.0 + uTime * 0.11)); gl_PointSize = aSeed * 43.0 - floor(aSeed * 43.0) > 0.8 ? 2.0 : 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vOn; void main() { if (vOn < 0.5) discard; gl_FragColor = vec4(1.0, 0.86, 0.68, 0.0); }',
    }));
    this.stars.renderOrder = -11;
    const N = 240, spot = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) spot[i] = hash(9, i);
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(spot, 3));
    this.air = new THREE.Points(ag, new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uKind: { value: 0 }, uMuch: { value: 1 }, uEye: { value: new THREE.Vector3() }, uHigh: { value: 300 } },
      vertexShader: `uniform float uTime, uKind, uMuch, uHigh; uniform vec3 uEye; varying float vHot, vSize;
void main() {
  vec3 box = vec3(46.0, 20.0, 46.0), v = uKind > 2.5 ? vec3(-3.0, -26.0, 1.0) : uKind > 1.5 ? vec3(0.25, 0.7, 0.1) : vec3(1.6, -1.5, 0.8);
  vec3 p = position * box + v * uTime; p.xz += (uKind > 2.5 ? 0.0 : 0.8) * vec2(sin(uTime * 0.7 + position.y * 40.0), cos(uTime * 0.6 + position.x * 40.0));
  vec3 mid = vec3(uEye.x, 10.0, uEye.z);
  p = mod(p - mid + box * 0.5, box) + mid - box * 0.5;
  vHot = fract(position.x * 91.0);
  vec4 q = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q;
  float size = uKind > 2.5 ? 0.9 : uKind > 1.5 ? 0.1 : 0.16;
  gl_PointSize = clamp(size * uHigh / max(-q.z, 1.0), 1.0, uKind > 2.5 ? 22.0 : 3.0);
  vSize = gl_PointSize;
  if (fract(position.z * 57.0) > uMuch || (uKind > 2.5 && q.z > -9.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
      fragmentShader: `uniform float uKind; varying float vHot, vSize;
void main() {
  if (uKind > 2.5) { if (abs(gl_PointCoord.x - 0.5) * vSize > 0.6) discard; gl_FragColor = vec4(1.0, 0.98, 0.94, 0.75); }
  else if (uKind > 1.5) gl_FragColor = vec4(vHot > 0.7 ? vec3(1.0, 0.45, 0.75) : vec3(0.72, 0.62, 1.0), 0.0);
  else gl_FragColor = vHot > 0.75 ? vec4(1.0, 0.42, 0.09, 0.0) : vec4(vec3(0.1, 0.05, 0.05), 1.0);
}`,
    }));
    this.air.frustumCulled = this.stars.frustumCulled = this.far.frustumCulled = false;
    this.group.add(this.stars, this.far, this.air);
  }

  build(stage: StageId): void {
    this.stage = stage;
    const g = new Geo();
    PAINT[stage](g);
    this.far.geometry.dispose();
    this.far.geometry = g.build();
  }

  /** Returns how hard it's raining, 0-1. */
  update(dark: number, dt: number, time: number, camera: THREE.Camera): number {
    // Follow the camera, so nothing out there ever gets nearer.
    this.far.position.set(camera.position.x, 0, camera.position.z);
    this.stars.position.copy(this.far.position);
    this.stars.material.uniforms.uDark!.value = this.stage === 'quiet' ? 0.75 + dark * 0.25 : this.stage === 'stacks' ? dark * 0.4 : dark;
    this.stars.material.uniforms.uTime!.value = time;
    const showers = this.stage === 'stacks' && Math.sin(time * 0.045) > 0.35 ? 1 : 0;
    this.rain += (showers - this.rain) * Math.min(1, dt * 0.5);
    const kind = this.stage === 'kiln' ? AIR.ash : this.stage === 'quiet' ? AIR.motes : this.rain > 0.03 ? AIR.rain : AIR.none, u = this.air.material.uniforms;
    this.air.visible = kind !== AIR.none;
    u.uKind!.value = kind; u.uTime!.value = time; u.uMuch!.value = kind === AIR.rain ? this.rain : 0.6;
    (u.uEye!.value as THREE.Vector3).copy(camera.position);
    return this.rain;
  }
  dispose(): void {
    for (const o of [this.far, this.stars, this.air]) { o.geometry.dispose(); o.material.dispose(); }
  }
}
