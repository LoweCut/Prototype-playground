/**
 * Every flat effect in two draw calls: one instanced quad with a painted atlas and a few shapes drawn in the
 * shader. The atlas is read as three inks: black is the outline, mid grey takes the particle's colour and
 * white burns hot, so one sprite has a white core, a saturated body and an ink edge.
 */
import * as THREE from 'three';

/** Painted cells, then shapes the shader draws. */
export const TILE = { puff: 0, star: 1, burst: 2, rune: 3, leaf: 4, comet: 5, flame: 6, seal: 7, splat: 8, slash: 9, shard: 10, diamond: 11, foot: 12, wedge: 13, rays: 14, crack: 15, ring: 16, disc: 17, streak: 18, warn: 19, jag: 20 } as const;
/** How a quad sits: facing the camera, stretched along a world vector, flat on the ground, or upright. */
export const MODE = { face: 0, stretch: 1, ground: 2, upright: 3 } as const;

const STRIDE = 14; // pos 3, axis 3, size 2, rot, tile+mode, rgba 4
const INK = '#000', BODY = '#808080', SHADE = '#585858', HOT = '#fff';
type Pts = readonly (readonly [number, number])[];

export function paintAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  c.miterLimit = 3;
  const cell = (index: number, draw: () => void): void => {
    c.save();
    c.translate((index % 4) * 256 + 128, Math.floor(index / 4) * 256 + 128);
    c.scale(4, 4); // drawn in 64 units a cell
    draw();
    c.restore();
  };
  /** Ink first, then the colour on top: the rim is what's left showing. */
  const shape = (path: () => void, rim = 5, fill: string = BODY): void => {
    c.beginPath();
    path();
    if (rim) {
      c.strokeStyle = INK;
      c.lineWidth = rim;
      c.stroke();
    }
    c.fillStyle = fill;
    c.fill();
  };
  const poly = (points: Pts): void => {
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  /** Points round a circle, alternating tips (from `radii`, in turn) and waists. */
  const spikes = (radii: readonly number[], waist: number, turn = 0): void => {
    const n = radii.length * 2;
    for (let i = 0; i < n; i++) {
      const a = turn + (i * Math.PI * 2) / n, r = i % 2 ? waist : radii[i / 2]!;
      if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  };
  const circle = (x: number, y: number, r: number): void => {
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, Math.PI * 2);
  };

  // Dust and smoke: a lobed cloud with a bold edge and a hard shadow under it.
  cell(TILE.puff, () => {
    const lobes = () => { for (const [x, y, r] of [[-12, 5, 14], [9, 8, 15], [1, -9, 16], [15, -5, 11], [-15, -8, 9]] as const) circle(x, y, r); };
    shape(lobes, 6);
    c.save();
    c.beginPath(); lobes(); c.clip();
    shape(() => { c.rect(-32, -32, 64, 64); c.moveTo(20, -8); c.ellipse(-5, -8, 27, 22, 0, 0, Math.PI * 2, true); }, 0, SHADE);
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.arc(1, -7, 10, 3.6, 5.6); c.stroke();
    c.beginPath(); c.arc(10, 7, 8, -0.4, 1.4); c.stroke();
  });
  cell(TILE.star, () => {
    shape(() => spikes([31, 31, 31, 31], 7), 3);
    shape(() => spikes([13, 13, 13, 13], 4.5, Math.PI / 4), 0);
    shape(() => spikes([23, 23, 23, 23], 4), 0, HOT);
  });
  cell(TILE.burst, () => {
    shape(() => spikes([31, 20, 27, 17, 30, 22, 26, 16, 29], 10, 0.2), 3);
    shape(() => spikes([20, 14, 18, 12, 19, 15, 17, 11, 19], 8, 0.2), 0, HOT);
  });
  // A bronze tile cut with a key pattern.
  cell(TILE.rune, () => {
    shape(() => poly([[-13, -27], [13, -27], [18, -18], [15, 27], [-15, 27], [-18, -18]]), 5);
    c.strokeStyle = HOT; c.lineWidth = 3.5;
    c.beginPath();
    for (const [i, [x, y]] of ([[-9, 14], [-9, -12], [9, -12], [9, 6], [-1, 6], [-1, -3], [3, -3]] as const).entries()) if (i) c.lineTo(x, y); else c.moveTo(x, y);
    c.stroke();
  });
  // A laurel leaf.
  cell(TILE.leaf, () => {
    shape(() => { c.moveTo(0, -28); c.quadraticCurveTo(19, -6, 0, 28); c.quadraticCurveTo(-19, -6, 0, -28); }, 4);
    shape(() => { c.moveTo(0, -24); c.quadraticCurveTo(13, -6, 0, 20); c.lineTo(0, -24); }, 0, HOT);
    c.strokeStyle = INK; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 26); c.stroke();
  });
  // Flying fire, head towards +x.
  cell(TILE.comet, () => {
    shape(() => { c.moveTo(31, 0); c.bezierCurveTo(30, -17, 8, -20, -4, -13); c.lineTo(-23, -18); c.lineTo(-10, -6); c.lineTo(-31, 0); c.lineTo(-11, 5); c.lineTo(-21, 17); c.lineTo(-1, 13); c.bezierCurveTo(12, 20, 30, 16, 31, 0); }, 3.5);
    shape(() => { c.moveTo(27, 0); c.bezierCurveTo(26, -11, 10, -12, 3, -6); c.lineTo(-14, -1); c.lineTo(3, 5); c.bezierCurveTo(12, 13, 27, 10, 27, 0); }, 0, HOT);
  });
  cell(TILE.flame, () => {
    shape(() => { c.moveTo(3, -31); c.quadraticCurveTo(3, -12, 13, -3); c.lineTo(19, -15); c.quadraticCurveTo(29, 14, 14, 25); c.quadraticCurveTo(0, 34, -14, 25); c.quadraticCurveTo(-27, 13, -17, -8); c.lineTo(-11, 3); c.quadraticCurveTo(-13, -17, 3, -31); }, 4);
    shape(() => { c.moveTo(2, -10); c.quadraticCurveTo(3, 4, 10, 10); c.quadraticCurveTo(15, 25, 0, 27); c.quadraticCurveTo(-15, 25, -9, 10); c.quadraticCurveTo(-1, 3, 2, -10); }, 0, HOT);
  });
  // The hold: two rings, a key fret between them and eight points.
  cell(TILE.seal, () => {
    const band = (r: number, width: number) => {
      c.strokeStyle = INK; c.lineWidth = width + 2; c.beginPath(); circle(0, 0, r); c.stroke();
      c.strokeStyle = BODY; c.lineWidth = width; c.stroke();
    };
    band(29, 2.6);
    band(17, 2);
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * Math.PI) / 4);
      c.strokeStyle = i % 2 ? BODY : HOT; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(-7, -20); c.lineTo(-7, -26); c.lineTo(4, -26); c.lineTo(4, -22.5); c.lineTo(-1.5, -22.5); c.stroke();
      shape(() => poly([[-3, -15], [0, -7], [3, -15]]), 1.5, i % 2 ? BODY : HOT);
      c.restore();
    }
  });
  // Ink thrown at the ground.
  cell(TILE.splat, () => shape(() => {
    spikes([28, 18, 31, 15, 24, 29, 17, 26, 20, 30, 16], 10, 0.4);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 20 + ((i * 7) % 11); circle(Math.cos(a) * r, Math.sin(a) * r, 1 + ((i * 5) % 4)); }
  }, 0));
  // A crescent cut: hot along the leading edge.
  cell(TILE.slash, () => {
    shape(() => { c.moveTo(-31, 17); c.bezierCurveTo(-22, -27, 20, -34, 31, 12); c.bezierCurveTo(14, -12, -12, -12, -31, 17); }, 3.5);
    shape(() => { c.moveTo(-26, 7); c.bezierCurveTo(-14, -24, 17, -28, 28, 5); c.bezierCurveTo(12, -19, -10, -18, -26, 7); }, 0, HOT);
    c.strokeStyle = INK; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-20, 0); c.quadraticCurveTo(-4, -13, 16, -8); c.stroke();
  });
  // A splinter of stone or bronze with one lit facet.
  cell(TILE.shard, () => {
    shape(() => poly([[-22, -12], [6, -26], [24, 14], [-10, 24]]), 6);
    shape(() => poly([[-22, -12], [6, -26], [-2, 2]]), 0, HOT);
    shape(() => poly([[-2, 2], [24, 14], [-10, 24]]), 0, SHADE);
  });
  cell(TILE.diamond, () => {
    shape(() => poly([[0, -29], [17, 0], [0, 29], [-17, 0]]), 6);
    shape(() => poly([[0, -23], [0, 0], [-13, 0]]), 0, HOT);
    shape(() => poly([[0, 0], [13, 0], [0, 23]]), 0, SHADE);
  });
  cell(TILE.foot, () => shape(() => { c.ellipse(0, 6, 11, 18, 0, 0, Math.PI * 2); for (const x of [-10, 0, 10]) circle(x, -18, 5); }, 0));
  // An impact wedge pointing along +x.
  cell(TILE.wedge, () => {
    shape(() => poly([[-31, 0], [7, -13], [31, 0], [7, 13]]), 2.5);
    shape(() => poly([[-18, 0], [8, -6], [27, 0], [8, 6]]), 0, HOT);
  });
  // The parry: needles of light all round one white heart.
  cell(TILE.rays, () => {
    for (let i = 0; i < 16; i++) {
      c.save();
      c.rotate((i * Math.PI) / 8);
      const long = i % 4 === 0 ? 31 : i % 2 ? 22 : 27;
      shape(() => poly([[5, -2.8], [long, 0], [5, 2.8]]), 2);
      c.restore();
    }
    shape(() => spikes([13, 10, 13, 10, 13, 10, 13, 10], 6), 2, HOT);
  });
  // Fissures running out from a blow.
  cell(TILE.crack, () => {
    for (let i = 0; i < 9; i++) {
      c.save();
      c.rotate(i * 0.698 + ((i * 5) % 3) * 0.14);
      const long = 18 + ((i * 7) % 13), kink = i % 2 ? 4 : -4;
      shape(() => poly([[2, -3], [long * 0.5, kink - 1.4], [long, 0], [long * 0.5, kink + 1.4], [2, 3]]), 0);
      c.restore();
    }
    shape(() => circle(0, 0, 4), 0);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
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
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, ink: { value: new THREE.Color('#0b0610') } }]),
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
  float a = vTile > 15.5 ? 0.0 : iShape.z;
  vec2 q = position.xy * iShape.xy;
  vec2 r = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  vec4 mvPosition;
  if (mode < 0.5) {
    mvPosition = viewMatrix * vec4(iPos, 1.0);
    // With the camera pulled in close, a burst shrinks rather than filling the screen over a wind-up.
    mvPosition.xy += r * clamp(-mvPosition.z / 5.0, 0.3, 1.0);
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
  float tile = floor(vTile + 0.5), alpha = vColor.a;
  // 0 is ink, 0.5 the colour, 1 white-hot (bright enough to bloom).
  float v = 0.5;
  vec2 p = vUv * 2.0 - 1.0;
  if (tile < 15.5) {
    vec2 cell = vec2(mod(tile, 4.0), floor(tile / 4.0));
    vec4 t = texture2D(map, vec2((cell.x + vUv.x) / 4.0, 1.0 - (cell.y + 1.0 - vUv.y) / 4.0));
    alpha *= smoothstep(0.25, 0.65, t.a);
    v = t.r;
  } else if (tile < 16.5) {
    float d = length(p), w = abs(vParam), aa = max(fwidth(d), 1e-4);
    alpha *= (1.0 - smoothstep(1.0 - aa, 1.0, d)) * smoothstep(1.0 - w - aa, 1.0 - w + aa, d);
    // Positive thickness: an ink edge outside and a white line inside it.
    if (vParam > 0.0) {
      float k = (1.0 - d) / w;
      v = k < 0.28 ? 0.0 : k > 0.42 && k < 0.72 ? 1.0 : 0.5;
    }
  } else if (tile < 17.5) {
    float d = length(p);
    if (d > 1.0) discard;
    v = d < 0.7 ? 1.0 : 0.5;
  } else if (tile < 18.5) {
    // A dart of light: thin tail, fat head, white spine, ink down both sides.
    float wide = min(1.0, vUv.x * (1.0 - smoothstep(0.82, 1.0, vUv.x)) * 1.5);
    float y = abs(p.y) / max(wide, 1e-3);
    if (y > 1.0) discard;
    v = y < 0.25 ? 1.0 : vParam >= 0.0 && y > 0.6 ? 0.0 : 0.5;
    alpha *= smoothstep(0.0, 0.35, vUv.x);
  } else if (tile < 19.5) {
    // Where something will land: a hard rim at the true radius with teeth pointing in.
    float d = length(p);
    if (d > 1.0) discard;
    float tooth = abs(fract(atan(p.y, p.x) * 2.546 + vParam) - 0.5) * 2.0;
    if (d > 0.93) v = 0.0;
    else if (d < 0.68 + 0.18 * tooth) alpha *= 0.14 + 0.1 * step(0.62, d);
  } else {
    // A jagged ring: the tips of the outer teeth are the true front.
    float d = length(p), w = abs(vParam);
    float turn = atan(p.y, p.x) * 0.15915494;
    float outer = 1.0 - w * 0.3 * abs(fract(turn * 26.0) - 0.5) * 2.0;
    float inner = 1.0 - w * (0.45 + 0.55 * abs(fract(turn * 17.0 + 0.3) - 0.5) * 2.0);
    if (d > outer || d < inner) discard;
    v = outer - d < w * 0.2 ? 0.0 : outer - d < w * 0.42 ? 1.0 : 0.5;
  }
  if (alpha < 0.02) discard;
  vec3 hot = mix(vColor.rgb, vec3(1.0), 0.68) * 1.2;
  vec3 c = v < 0.5 ? mix(ink, vColor.rgb, v * 2.0) : mix(vColor.rgb, hot, v * 2.0 - 1.0);
  gl_FragColor = vec4(c, alpha);
  #include <fog_fragment>
}`;
