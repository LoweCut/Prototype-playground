/**
 * Every flat effect in two draw calls: one instanced quad with a painted atlas and a few shapes drawn in the
 * shader, which stay crisp at any size. Light shapes carry an ink rim so they read on snow and fog alike.
 */
import * as THREE from 'three';

/** Painted cells, then shapes the shader draws. */
export const TILE = { puff: 0, star: 1, burst: 2, note: 3, petal: 4, feather: 5, flame: 6, seal: 7, splat: 8, slash: 9, scrap: 10, diamond: 11, foot: 12, ring: 16, disc: 17, streak: 18, warn: 19 } as const;
/** How a quad sits: facing the camera, stretched along a world vector, flat on the ground, or upright. */
export const MODE = { face: 0, stretch: 1, ground: 2, upright: 3 } as const;

const STRIDE = 14; // pos 3, axis 3, size 2, rot, tile+mode, rgba 4

export function paintAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const cell = (index: number, draw: () => void): void => {
    c.save();
    c.translate((index % 4) * 64 + 32, Math.floor(index / 4) * 64 + 32);
    draw();
    c.restore();
  };
  /** Ink first, then white on top: the rim is what's left showing. */
  const shape = (path: () => void, rim = 5): void => {
    c.beginPath();
    path();
    if (rim) {
      c.strokeStyle = '#000';
      c.lineWidth = rim;
      c.stroke();
    }
    c.fillStyle = '#fff';
    c.fill();
  };
  const star = (points: number, outer: number, inner: number, long = 1): void => {
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points, r = i % 2 ? inner : i % 4 === 0 ? outer : outer * long;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  };
  const circle = (x: number, y: number, r: number): void => {
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, Math.PI * 2);
  };
  cell(TILE.puff, () => shape(() => { for (const [x, y, r] of [[-10, 4, 15], [8, 7, 16], [2, -9, 17], [14, -5, 10], [-14, -8, 9]] as const) circle(x, y, r); }, 0));
  cell(TILE.star, () => shape(() => star(4, 30, 8), 3));
  cell(TILE.burst, () => shape(() => star(8, 30, 8, 0.6), 3));
  cell(TILE.note, () => {
    // A slip of paper with a bell note inked on it.
    c.rotate(-0.12);
    shape(() => c.rect(-15, -28, 30, 56), 6);
    c.fillStyle = c.strokeStyle = '#000';
    c.beginPath();
    c.ellipse(-4, 12, 7, 5.5, -0.4, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(2, 12);
    c.lineTo(2, -16);
    c.quadraticCurveTo(12, -12, 9, -2);
    c.stroke();
  });
  cell(TILE.petal, () => shape(() => { c.moveTo(0, -24); c.quadraticCurveTo(20, -4, 0, 24); c.quadraticCurveTo(-20, -4, 0, -24); }, 4));
  cell(TILE.feather, () => {
    shape(() => { c.moveTo(-29, 0); c.quadraticCurveTo(0, -18, 29, -2); c.quadraticCurveTo(2, 14, -29, 0); }, 5);
    c.strokeStyle = '#000';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-29, 0);
    c.lineTo(24, -2);
    c.stroke();
  });
  cell(TILE.flame, () => shape(() => { c.moveTo(2, -30); c.quadraticCurveTo(6, -10, 17, 4); c.quadraticCurveTo(24, 28, 0, 30); c.quadraticCurveTo(-24, 28, -16, 4); c.quadraticCurveTo(-6, -2, -9, -14); c.quadraticCurveTo(2, -10, 2, -30); }, 4));
  cell(TILE.seal, () => {
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    c.beginPath(); circle(0, 0, 29); c.stroke();
    c.beginPath(); circle(0, 0, 21); c.stroke();
    c.beginPath(); c.rect(-10, -10, 20, 20); c.stroke();
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * Math.PI) / 4);
      c.fillStyle = '#fff';
      c.fillRect(-2 - (i % 2), -28, 4 + (i % 2) * 2, 7);
      c.restore();
    }
  });
  cell(TILE.splat, () => shape(() => { circle(0, 0, 13); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 14 + ((i * 7) % 13); circle(Math.cos(a) * r, Math.sin(a) * r, 2 + ((i * 5) % 6)); } }, 0));
  cell(TILE.slash, () => shape(() => { c.moveTo(-28, 14); c.quadraticCurveTo(0, -40, 30, 8); c.quadraticCurveTo(0, -18, -28, 14); }, 4));
  cell(TILE.scrap, () => shape(() => { c.moveTo(-20, -14); c.lineTo(18, -22); c.lineTo(22, 16); c.lineTo(-14, 22); c.closePath(); }, 5));
  cell(TILE.diamond, () => shape(() => { c.moveTo(0, -28); c.lineTo(18, 0); c.lineTo(0, 28); c.lineTo(-18, 0); c.closePath(); }, 8));
  cell(TILE.foot, () => shape(() => { c.ellipse(0, 6, 11, 18, 0, 0, Math.PI * 2); for (const x of [-10, 0, 10]) circle(x, -18, 5); }, 0));
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** A frame's worth of quads: `clear()`, any number of `add`s, then `commit()`. */
export class Layer {
  readonly mesh: THREE.Mesh;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private geometry = new THREE.InstancedBufferGeometry();
  private material: THREE.ShaderMaterial;
  private count = 0;

  /** `pull`: metres a sprite is drawn towards the camera, so a burst isn't buried in the body it struck. */
  constructor(private capacity: number, atlas: THREE.Texture, fog: boolean, order: number, pull = 0) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    let at = 0;
    for (const [name, size] of [['iPos', 3], ['iAxis', 3], ['iShape', 4], ['iColor', 4]] as const) {
      this.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, size, at));
      at += size;
    }
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, ink: { value: new THREE.Color('#17141f') } }]),
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      fog, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    });
    this.material.uniforms.map!.value = atlas;
    this.material.uniforms.pull = { value: pull };
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.geometry.instanceCount = 0;
  }

  clear(): void {
    this.count = 0;
  }

  /** `rot` doubles as a ring's thickness (negative: no ink rim). The axis is only read when stretched. */
  add(x: number, y: number, z: number, w: number, h: number, rot: number, tile: number, mode: number, color: THREE.Color, alpha: number, ax = 0, ay = 0, az = 0): void {
    if (this.count >= this.capacity || alpha <= 0.01) return;
    const d = this.data, i = this.count++ * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = z;
    d[i + 3] = ax; d[i + 4] = ay; d[i + 5] = az;
    d[i + 6] = w; d[i + 7] = h; d[i + 8] = rot; d[i + 9] = tile + mode * 32;
    d[i + 10] = color.r; d[i + 11] = color.g; d[i + 12] = color.b; d[i + 13] = Math.min(1, alpha);
  }

  commit(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * STRIDE);
    this.buffer.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

const VERTEX = `
uniform float pull;
attribute vec3 iPos, iAxis; attribute vec4 iShape, iColor;
varying vec2 vUv; varying vec4 vColor; varying float vTile, vParam;
#include <fog_pars_vertex>
void main() {
  float mode = floor(iShape.w / 32.0 + 0.01);
  vTile = iShape.w - mode * 32.0;
  vUv = position.xy + 0.5;
  vColor = iColor;
  vParam = iShape.z;
  float ring = step(15.5, vTile);
  float a = ring > 0.5 ? 0.0 : iShape.z;
  vec2 q = position.xy * iShape.xy;
  vec2 r = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  vec4 mvPosition;
  if (mode < 0.5) {
    mvPosition = viewMatrix * vec4(iPos, 1.0);
    mvPosition.xy += r;
  } else if (mode < 1.5) {
    mvPosition = viewMatrix * vec4(iPos, 1.0);
    vec2 d = (viewMatrix * vec4(iAxis, 0.0)).xy;
    float l = length(d);
    vec2 along = l > 0.0001 ? d / l : vec2(1.0, 0.0);
    mvPosition.xy += along * position.x * max(l, iShape.y) + vec2(-along.y, along.x) * position.y * iShape.y;
  } else if (mode < 2.5) {
    mvPosition = viewMatrix * vec4(iPos + vec3(r.x, 0.0, -r.y), 1.0);
  } else {
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    mvPosition = viewMatrix * vec4(iPos + right * r.x + vec3(0.0, r.y, 0.0), 1.0);
  }
  // Along the line of sight, so it stays where it was on screen but wins the depth test.
  if (mode < 1.5 && pull > 0.0) {
    float far = length(mvPosition.xyz);
    mvPosition.xyz *= max(far - pull, far * 0.6) / far;
  }
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = `
uniform sampler2D map; uniform vec3 ink;
varying vec2 vUv; varying vec4 vColor; varying float vTile, vParam;
#include <fog_pars_fragment>
void main() {
  float tile = floor(vTile + 0.5), alpha = vColor.a, light = 1.0;
  vec2 p = vUv * 2.0 - 1.0;
  if (tile < 15.5) {
    vec2 cell = vec2(mod(tile, 4.0), floor(tile / 4.0));
    vec4 t = texture2D(map, vec2((cell.x + vUv.x) / 4.0, 1.0 - (cell.y + 1.0 - vUv.y) / 4.0));
    if (t.a < 0.45) discard;
    light = smoothstep(0.25, 0.75, t.r);
  } else if (tile < 16.5) {
    float d = length(p), w = abs(vParam);
    if (d > 1.0 || d < 1.0 - w) discard;
    if (vParam > 0.0 && d > 1.0 - w * 0.34) light = 0.0;
  } else if (tile < 17.5) {
    if (length(p) > 1.0) discard;
  } else if (tile < 18.5) {
    // A hair of light: thin tail, fat head, ink down both sides.
    float wide = vUv.x * (1.0 - smoothstep(0.9, 1.0, vUv.x) * 0.6);
    if (abs(p.y) > wide) discard;
    if (vParam >= 0.0 && abs(p.y) > wide * 0.55) light = 0.0;
    alpha *= smoothstep(0.0, 0.5, vUv.x);
  } else {
    float d = length(p), dash = step(0.35, fract(atan(p.y, p.x) * 2.546 + vParam));
    if (d > 1.0) discard;
    if (d > 0.93) light = 0.0;
    else if (d < 0.84) alpha *= 0.16 + 0.1 * step(0.8, d);
    else alpha *= 0.35 + 0.65 * dash;
  }
  gl_FragColor = vec4(mix(ink, vColor.rgb, light), alpha);
  #include <fog_fragment>
}`;
