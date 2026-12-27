/** The scene, then ink lines found in its depth, then bloom, then the grade: vignette and what Feel says the hero is going through. */
import * as THREE from 'three';
import type { Feel } from './feel';
import { line, placeLamps } from './ink';
import { sight } from './world/kit';

/** Most lines drawn, before slow machines ask for fewer. */
const LINES = matchMedia('(pointer: coarse)').matches ? 900 : 1200;
/** Steps down in resolution when frames run long. */
const SCALES = [1, 0.8, 0.64, 0.5];

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.2, 600);
  private target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  private glowA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private glowB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private css = { w: 1, h: 1 };
  private scale = 0;
  private slow = 0;
  private last = 0;
  private flatScene = new THREE.Scene();
  private flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private blur: THREE.ShaderMaterial;
  private uniforms = {
    uDepth: { value: null as THREE.Texture | null }, uGlow: { value: null as THREE.Texture | null }, uLine: line, uNear: { value: 0.2 }, uFar: { value: 600 },
    map: { value: null as THREE.Texture | null },
    uSize: { value: new THREE.Vector2(4, 4) },
    uTime: { value: 0 },
    uLow: { value: 0 }, uParry: { value: 0 }, uHurt: { value: 0 }, uDeath: { value: 0 }, uSmear: { value: 0 },
    uCentre: { value: new THREE.Vector2(0.5, 0.5) },
  };
  private centre = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.uniforms.map.value = this.target.texture;
    this.uniforms.uDepth.value = this.target.depthTexture;
    this.uniforms.uGlow.value = this.glowA.texture;
    this.uniforms.uNear.value = this.camera.near;
    this.uniforms.uFar.value = this.camera.far;
    this.blur = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, uStep: { value: new THREE.Vector2() }, uCut: { value: 0 } },
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform vec2 uStep; uniform float uCut; varying vec2 vUv;
        vec3 at(float o) { vec3 c = min(texture2D(map, vUv + uStep * o).rgb, vec3(4.0)); float m = max(c.r, max(c.g, c.b)); return c * (uCut > 0.0 ? smoothstep(uCut, uCut + 0.5, m) : 1.0); }
        void main() { gl_FragColor = vec4(at(0.0) * 0.227 + (at(1.38) + at(-1.38)) * 0.316 + (at(3.23) + at(-3.23)) * 0.07, 1.0); }`,
    });
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAGMENT,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.quad.frustumCulled = false;
    this.flatScene.add(this.quad);
  }

  /** CSS pixels. */
  resize(cssWidth: number, cssHeight: number): void {
    const width = Math.max(1, cssWidth), height = Math.max(1, cssHeight);
    this.css = { w: width, h: height };
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    const h = Math.max(2, Math.round(Math.min(LINES, height * dpr) * SCALES[this.scale]!));
    const w = Math.max(2, Math.round((h * width) / height));
    this.target.setSize(w, h);
    for (const t of [this.glowA, this.glowB]) t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    this.uniforms.uSize.value.set(w, h);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Two seconds of long frames in a row: draw fewer pixels. Never back up, so it can't flicker between two sizes. */
  private pace(): void {
    const now = performance.now(), took = now - this.last;
    this.last = now;
    if (took > 400) return; // a pause, not a slow frame
    this.slow = took > 24 ? this.slow + took : Math.max(0, this.slow - took * 2);
    if (this.slow < 2000 || this.scale >= SCALES.length - 1) return;
    this.slow = 0;
    this.scale++;
    this.resize(this.css.w, this.css.h);
  }

  render(time: number, feel: Feel): void {
    const u = this.uniforms;
    u.uTime.value = feel.reduced ? 0 : time;
    u.uLow.value = feel.low;
    u.uParry.value = feel.flash;
    u.uHurt.value = feel.red;
    u.uDeath.value = feel.death;
    u.uSmear.value = feel.smear;
    if (feel.smear > 0) {
      // Smear away from the blow, if it's in front of us; from the middle if not.
      this.centre.copy(feel.impactAt).project(this.camera);
      if (this.centre.z < 1 && Math.abs(this.centre.x) < 1 && Math.abs(this.centre.y) < 1) u.uCentre.value.set(this.centre.x * 0.5 + 0.5, this.centre.y * 0.5 + 0.5);
      else u.uCentre.value.set(0.5, 0.5);
    }
    this.pace();
    this.camera.updateMatrixWorld();
    placeLamps(this.camera, sight.value);
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    // Bloom: only what glows, at a quarter of the size, so lit floors stay crisp.
    const { width, height } = this.glowA, main = this.quad.material, blur = this.blur.uniforms;
    this.quad.material = this.blur;
    const pass = (from: THREE.Texture, into: THREE.WebGLRenderTarget, x: number, y: number, cut: number): void => {
      blur.map!.value = from;
      blur.uStep!.value.set(x / width, y / height);
      blur.uCut!.value = cut;
      this.renderer.setRenderTarget(into);
      this.renderer.render(this.flatScene, this.flatCamera);
    };
    pass(this.target.texture, this.glowB, 1, 0, 0.85);
    pass(this.glowB.texture, this.glowA, 0, 1, 0);
    pass(this.glowA.texture, this.glowB, 2.4, 0, 0);
    pass(this.glowB.texture, this.glowA, 0, 2.4, 0);
    this.quad.material = main;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.flatScene, this.flatCamera);
  }

  dispose(): void {
    this.target.depthTexture?.dispose();
    for (const t of [this.target, this.glowA, this.glowB]) t.dispose();
    this.blur.dispose();
    this.quad.material.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }
}

const FRAGMENT = `
uniform sampler2D map, uDepth, uGlow; uniform vec2 uSize, uCentre; uniform vec3 uLine; uniform float uNear, uFar;
uniform float uTime, uLow, uParry, uHurt, uDeath, uSmear;
varying vec2 vUv;
vec3 toS(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** One over the distance: straight across any flat surface, so its second difference finds edges and folds only. */
float nearness(vec2 uv) { return (1.0 - texture2D(uDepth, uv).r * (uFar - uNear) / uFar) / uNear; }
float inkLine(vec2 uv) {
  vec2 t = max(1.0, uSize.y / 760.0) / uSize;
  float c = nearness(uv);
  float dist = 1.0 / max(c, 1e-4);
  // Far off, steps and kerbs are thinner than a pixel and would break into dots: ask more of an edge, then drop it.
  if (dist > 60.0) return 0.0;
  float l = nearness(uv - vec2(t.x, 0.0)), r = nearness(uv + vec2(t.x, 0.0)), d = nearness(uv - vec2(0.0, t.y)), u = nearness(uv + vec2(0.0, t.y));
  float bend = max(l + r - 2.0 * c, u + d - 2.0 * c) / c; // more than nothing behind something nearer
  float fold = max(2.0 * c - l - r, 2.0 * c - u - d) / c;
  float more = max(0.0, dist - 12.0) * 0.0012;
  float edge = smoothstep(0.012 + more, 0.05 + more * 2.0, bend) * (1.0 - smoothstep(28.0, 60.0, dist));
  float crease = 0.6 * smoothstep(0.022, 0.06, fold) * (1.0 - smoothstep(12.0, 30.0, dist));
  return clamp(edge + crease, 0.0, 1.0);
}
/** Ragged brush strokes reaching in from the frame: 0 in the middle, growing outwards. Seamless round the circle. */
float brush(vec2 p) {
  vec2 around = normalize(p + 1e-5);
  float big = noise(around * 7.0 + 3.0), fine = noise(around * 23.0 + 11.0);
  return dot(p, p) * 2.0 + (big * big * 0.5 + fine * 0.18 - 0.26) * smoothstep(0.1, 0.5, length(p));
}
void main() {
  vec2 uv = vUv;
  float aspect = uSize.x / uSize.y;
  vec3 c = texture2D(map, uv).rgb;
  if (uSmear > 0.001) {
    vec2 d = (uv - uCentre) * uSmear * 0.07;
    float far = smoothstep(0.08, 0.45, length((uv - uCentre) * vec2(aspect, 1.0)));
    vec3 s = c + texture2D(map, uv - d * 0.33).rgb + texture2D(map, uv - d * 0.66).rgb + texture2D(map, uv - d).rgb;
    c = mix(c, s * 0.25, far);
  }
  c = mix(c, uLine, inkLine(uv) * 0.92);
  c += texture2D(uGlow, uv).rgb * 0.55;
  c = c / (1.0 + max(vec3(0.0), c - 0.8) * 0.5); // hot colours keep their hue
  c = toS(clamp(c, 0.0, 1.0));
  vec2 p = uv - 0.5;
  float edge = dot(p, p) * 2.0; // 0 in the middle, 1 in the corners
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  // The grade: richer mids and blacks that reach black.
  c = clamp(mix(vec3(luma), c, 1.12), 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  float ragged = brush(p);
  vec3 ink = vec3(0.035, 0.015, 0.05);

  // Low health: colour drains and black strokes creep in from the corners, breathing with the beat.
  c = mix(c, vec3(luma), uLow * 0.6);
  c = mix(c, ink, smoothstep(0.0, 0.012, ragged - (1.1 - uLow * 0.55)) * min(1.0, uLow * 1.6) * 0.92);

  // Parry: one short push of colour and warmth, strongest where it is not the middle.
  c = mix(vec3(luma), c, 1.0 + uParry * 0.25);
  c = (c - 0.5) * (1.0 + uParry * 0.06) + 0.5;
  c += vec3(0.045, 0.034, 0.008) * uParry * (0.45 + edge);

  c *= 1.0 - smoothstep(0.25, 1.1, edge) * 0.5; // vignette

  // Hurt: crimson strokes bite in with a hard edge, ink behind them, and pull back.
  if (uHurt > 0.001) {
    float bite = ragged - (1.05 - uHurt * 0.42);
    c = mix(c, vec3(0.62, 0.04, 0.09), smoothstep(0.0, 0.012, bite) * min(1.0, uHurt * 1.5) * 0.88);
    c = mix(c, ink, smoothstep(0.1, 0.112, bite) * min(1.0, uHurt * 1.5));
  }

  // Death: ink closes in as a ragged frame and stops there: the fall is the thing to see.
  if (uDeath > 0.0) {
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vec3(l * 0.9, l * 0.72, l * 0.85), min(1.0, uDeath * 1.6));
    vec2 q = uv * vec2(aspect, 1.0);
    float reach = ragged + noise(q * 9.0) * 0.14 - (1.5 - uDeath * 1.2);
    c = mix(c, vec3(0.45, 0.02, 0.08), smoothstep(0.0, 0.012, reach));
    c = mix(c, ink, smoothstep(0.055, 0.067, reach));
    c *= 1.0 - 0.15 * smoothstep(0.6, 1.0, uDeath);
  }

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
