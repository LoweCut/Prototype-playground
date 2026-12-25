/** What hangs far off: a colossal shape in the fog per place, moons, stars, birds, and whatever is in the air. */
import * as THREE from 'three';
import type { StageId } from '../../types';
import { glow, hash, NAVY } from '../kit';
import { CLOCK_AT, SUN_AT } from './arena';
import { Geo } from './geo';
import { BAYER } from './material';

const FAR = 330, TAU = Math.PI * 2;
/** The clock-moon: height of its middle and radius, at FAR. */
const CLOCK_Y = 36, CLOCK_R = 21;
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
  return: (g) => {
    // The moon here is a clock, very low and very big, with the franking still across it. Its hands are separate.
    far(g, (CLOCK_AT * 180) / Math.PI, CLOCK_Y, () => {
      g.ink('#c2687a', 0, 0.45); disc(g, CLOCK_R * 1.22, 36);
      g.ink('#3a1c3c', 0, 0.3).at(0, 0, 0.4, 0, () => disc(g, CLOCK_R * 1.1, 36));
      g.ink('#ffe4c0', 0, 0.8).at(0, 0, 0.8, 0, () => disc(g, CLOCK_R, 36));
      g.ink('#7a3450', 0, 0.6).at(0, 0, 1.2, 0, () => {
        for (let i = 0; i < 12; i++) g.at(0, 0, 0, 0, () => g.at(0, CLOCK_R * (i % 3 ? 0.84 : 0.78), 0, 0, () => g.box(i % 3 ? 0.9 : 1.8, CLOCK_R * (i % 3 ? 0.09 : 0.15), 0.2)), 1, 0, (-i / 12) * TAU);
      });
      // Cancelled: a postmark's ring and its wavy bars.
      g.ink('#a8405c', 0, 0.7).at(17, -8, 1.6, 0, () => {
        arc(g, 12, 1.1, 0, TAU, 1, 30); arc(g, 8.5, 0.6, 0, TAU, 1, 24); g.text('14', 4);
        for (let j = -2; j <= 2; j++) for (let k = 0; k < 14; k++) {
          const x = 13 + k * 2.6, y = j * 3.4 + Math.sin(k * 0.9) * 1.3, to = j * 3.4 + Math.sin((k + 1) * 0.9) * 1.3;
          g.quad([x, y, 0], [x + 2.6, to, 0], [x + 2.6, to + 1.1, 0], [x, y + 1.1, 0]);
        }
      }, 1, 0, 0.14);
    });
    // A wall of mailbags as far round as you can see, broken where the sun will come up.
    for (let row = 0; row < 3; row++) for (let i = 0; i < 46; i++) {
      const bearing = i * (360 / 46) + row * 3.6 + hash(row, i) * 4, off = Math.abs((((bearing - (SUN_AT * 180) / Math.PI) % 360) + 540) % 360 - 180);
      if (off < 13 + row * 4 || hash(row + 7, i) < 0.12) continue;
      const clock = Math.abs((((bearing - (CLOCK_AT * 180) / Math.PI) % 360) + 540) % 360 - 180);
      const size = (7 + hash(row + 1, i) * 7) * (1 - row * 0.14) * (off < 34 ? 0.55 : 1) * (clock < 16 ? 0.5 : 1), y = -5 + row * size * 1.25;
      far(g, bearing, y, () => {
        const paint = ['#8a5a80', '#a46a78', '#6e4a78', '#b88470'][Math.floor(hash(row + 3, i) * 4)]!;
        g.ink(paint).lathe([[size * 0.75, -2], [size, size * 0.45], [size * 0.8, size], [size * 0.3, size * 1.4], [size * 0.18, size * 1.55], [size * 0.42, size * 1.85]], 8, 0.22, row * 50 + i);
        g.ink('#d98a7a').lathe([[size * 0.27, size * 1.4], [size * 0.24, size * 1.55]], 8, 0, 1, false);
        // Someone is still sorting in there.
        if (hash(row + 5, i) < 0.28) g.ink('#ffc46a', 0, 0.85).at(hash(row + 6, i) * size - size / 2, size * 0.55, size * 1.02, 0, () => g.quad([-1.2, 0, 0], [1.2, 0, 0], [1.2, 1.6, 0], [-1.2, 1.6, 0]));
      }, 1, (hash(row + 9, i) - 0.5) * 0.35);
    }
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
const AIR = { none: 0, ash: 1, motes: 2, rain: 3, letters: 4 } as const;

/**
 * The last arena's sky. It starts as the fog's own colour at the horizon (white, for the hour to tint) and
 * deepens upward in dithered steps; at dawn a sun comes up through the gap in the mailbags.
 */
const domeMaterial = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { uDawn: { value: 0 }, uTime: { value: 0 }, uSun: { value: new THREE.Vector2(Math.sin(SUN_AT), Math.cos(SUN_AT)) } },
  vertexShader: 'varying vec3 vRay; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vRay = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform float uDawn, uTime; uniform vec2 uSun; varying vec3 vRay; ${BAYER}
void main() {
  vec3 ray = normalize(vRay);
  float grain = bayer4(gl_FragCoord.xy) - 0.5, up = max(ray.y, 0.0);
  float h = floor(clamp(up / 0.3, 0.0, 1.0) * 14.0 + grain + 0.5) / 14.0;
  // Factors on the horizon's colour: rose over it, then the deep above.
  vec3 rose = mix(vec3(0.72, 0.6, 0.95), vec3(0.93, 0.55, 0.62), uDawn), top = mix(vec3(0.14, 0.14, 0.38), vec3(0.2, 0.3, 0.9), uDawn);
  vec3 c = mix(mix(vec3(1.0), rose, smoothstep(0.02, 0.3, h)), top, smoothstep(0.25, 1.0, h));
  float alpha = 1.0;
  vec2 flat_ = ray.xz / max(length(ray.xz), 0.001);
  float side = acos(clamp(dot(flat_, uSun), -1.0, 1.0));
  if (uDawn > 0.01) {
    float rise = smoothstep(0.0, 1.0, uDawn), sunUp = -0.055 + rise * 0.082;
    float d = length(vec2(side, up - sunUp));
    // Glow, then slow rays, then the disc; painted over the tint so it stays gold.
    float halo = smoothstep(0.5, 0.03, length(vec2(side * 0.5, (up - sunUp) * 1.7))) * rise;
    float ang = atan(up - sunUp, ray.x * uSun.y - ray.z * uSun.x);
    float beam = step(0.35, sin(ang * 17.0 + uTime * 0.12) * sin(ang * 7.0 - uTime * 0.08)) * smoothstep(0.55, 0.06, d) * 0.3 * rise;
    float lit = clamp(floor((halo * 0.8 + beam) * 9.0 + grain + 0.5) / 9.0, 0.0, 1.0);
    vec3 gold = mix(vec3(1.0, 0.3, 0.08), vec3(1.0, 0.66, 0.16), smoothstep(0.0, 0.7, halo));
    if (lit > 0.0) { c = mix(c * vec3(1.0, 0.7, 0.36), gold, lit); alpha = 1.0 - lit; }
    if (d < 0.05) { c = vec3(1.0, 0.86, 0.45); alpha = 0.0; }
  }
  gl_FragColor = vec4(c, alpha);
}`,
});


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
  private dome = new THREE.Mesh(new THREE.SphereGeometry(FAR * 1.15, 24, 12), domeMaterial());
  /** The clock's hands, which run the night out when the sender dies. */
  private hands = new THREE.Group();
  private hourHand: THREE.Mesh;
  private minuteHand: THREE.Mesh;
  private rain = 0;

  constructor() {
    this.far.renderOrder = -10;
    this.dome.renderOrder = -12;
    const ink = glow(NAVY), hand = (long: number, wide: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).translate(0, long * 0.38, z), ink);
      m.renderOrder = -9;
      this.hands.add(m);
      return m;
    };
    ink.depthWrite = false;
    this.hourHand = hand(CLOCK_R * 0.62, 2.6, 2);
    this.minuteHand = hand(CLOCK_R * 0.95, 1.6, 2.4);
    const pin = new THREE.Mesh(new THREE.CircleGeometry(2.2, 10), glow('#ac0029'));
    pin.position.z = 3;
    pin.renderOrder = -8;
    this.hands.add(pin);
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
      vertexShader: `uniform float uTime, uKind, uMuch, uHigh; uniform vec3 uEye; varying float vHot, vSize, vTurn;
void main() {
  vec3 box = vec3(46.0, 20.0, 46.0), v = uKind > 3.5 ? vec3(0.7, 0.12, 0.35) : uKind > 2.5 ? vec3(-3.0, -26.0, 1.0) : uKind > 1.5 ? vec3(0.25, 0.7, 0.1) : vec3(1.6, -1.5, 0.8);
  vec3 p = position * box + v * uTime; p.xz += (uKind > 3.5 ? 1.6 : uKind > 2.5 ? 0.0 : 0.8) * vec2(sin(uTime * 0.7 + position.y * 40.0), cos(uTime * 0.6 + position.x * 40.0));
  vec3 mid = vec3(uEye.x, 10.0, uEye.z);
  p = mod(p - mid + box * 0.5, box) + mid - box * 0.5;
  vHot = fract(position.x * 91.0);
  vec4 q = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q;
  float size = uKind > 3.5 ? 0.55 : uKind > 2.5 ? 0.9 : uKind > 1.5 ? 0.1 : 0.16;
  gl_PointSize = clamp(size * uHigh / max(-q.z, 1.0), 1.0, uKind > 3.5 ? 13.0 : uKind > 2.5 ? 22.0 : 3.0);
  vTurn = uTime * (0.3 + vHot * 0.5) + position.x * 40.0;
  vSize = gl_PointSize;
  if (fract(position.z * 57.0) > uMuch || (uKind > 2.5 && q.z > -9.0) || (uKind > 3.5 && q.z > -14.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
      fragmentShader: `uniform float uKind; varying float vHot, vSize, vTurn;
void main() {
  if (uKind > 3.5) {
    // An envelope, turning over as it goes: a flap, a seal.
    vec2 q = gl_PointCoord - 0.5; float a = vTurn, s = sin(a), c = cos(a);
    q = mat2(c, -s, s, c) * q; q.y /= 0.35 + 0.65 * abs(cos(a * 1.7));
    if (abs(q.x) > 0.42 || abs(q.y) > 0.27) discard;
    float flap = step(abs(q.y + 0.27 - (0.42 - abs(q.x)) * 0.75), 0.55 / vSize), seal = step(length(q - vec2(0.0, 0.05)), 0.09);
    gl_FragColor = vec4(seal > 0.5 ? vec3(0.4, 0.01, 0.03) : mix(vec3(1.0, 0.82, 0.6), vec3(0.3, 0.12, 0.14), flap), 0.45);
  }
  else if (uKind > 2.5) { if (abs(gl_PointCoord.x - 0.5) * vSize > 0.6) discard; gl_FragColor = vec4(1.0, 0.98, 0.94, 0.75); }
  else if (uKind > 1.5) gl_FragColor = vec4(vHot > 0.7 ? vec3(1.0, 0.45, 0.75) : vec3(0.72, 0.62, 1.0), 0.0);
  else gl_FragColor = vHot > 0.75 ? vec4(1.0, 0.42, 0.09, 0.0) : vec4(vec3(0.1, 0.05, 0.05), 1.0);
}`,
    }));
    this.air.frustumCulled = this.stars.frustumCulled = this.far.frustumCulled = this.dome.frustumCulled = false;
    this.dome.visible = this.hands.visible = false;
    this.group.add(this.dome, this.stars, this.far, this.hands, this.air);
  }

  build(stage: StageId): void {
    this.stage = stage;
    const g = new Geo();
    PAINT[stage](g);
    this.far.geometry.dispose();
    this.far.geometry = g.build();
    this.dome.visible = this.hands.visible = stage === 'return';
  }

  /** Returns how hard it's raining, 0-1. */
  update(dark: number, dt: number, time: number, camera: THREE.Camera, dawn = 0, hour = 0): number {
    // Follow the camera, so nothing out there ever gets nearer.
    this.far.position.set(camera.position.x, 0, camera.position.z);
    this.stars.position.copy(this.far.position);
    this.dome.position.copy(this.far.position);
    if (this.stage === 'return') {
      this.dome.material.uniforms.uDawn!.value = dawn; this.dome.material.uniforms.uTime!.value = time;
      this.hands.position.set(camera.position.x + Math.sin(CLOCK_AT) * FAR, CLOCK_Y, camera.position.z + Math.cos(CLOCK_AT) * FAR);
      this.hands.rotation.y = CLOCK_AT + Math.PI;
      this.hourHand.rotation.z = -((hour % 12) / 12) * TAU;
      this.minuteHand.rotation.z = -(hour % 1) * TAU;
    }
    this.stars.material.uniforms.uDark!.value = this.stage === 'quiet' ? 0.75 + dark * 0.25 : this.stage === 'stacks' ? dark * 0.4 : dark;
    this.stars.material.uniforms.uTime!.value = time;
    const showers = this.stage === 'stacks' && Math.sin(time * 0.045) > 0.35 ? 1 : 0;
    this.rain += (showers - this.rain) * Math.min(1, dt * 0.5);
    const kind = this.stage === 'return' ? AIR.letters : this.stage === 'kiln' ? AIR.ash : this.stage === 'quiet' ? AIR.motes : this.rain > 0.03 ? AIR.rain : AIR.none, u = this.air.material.uniforms;
    this.air.visible = kind !== AIR.none;
    u.uKind!.value = kind; u.uTime!.value = time; u.uMuch!.value = kind === AIR.rain ? this.rain : kind === AIR.letters ? 0.3 : 0.6;
    (u.uEye!.value as THREE.Vector3).copy(camera.position);
    return this.rain;
  }
  dispose(): void {
    for (const o of [this.far, this.stars, this.air, this.dome, ...(this.hands.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[])]) { o.geometry.dispose(); o.material.dispose(); }
  }
}
