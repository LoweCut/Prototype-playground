/** A low-resolution frame blown up with nearest sampling, then graded: dither, vignette and what Feel says the hero is going through. */
import * as THREE from 'three';
import type { Feel } from './feel';

/** Internal lines; tall portrait phones get more, up to TALL. */
const LINES = 360, TALL = 480;

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.2, 600);
  private target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
  private flatScene = new THREE.Scene();
  private flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private uniforms = {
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
    this.uniforms.map.value = this.target.texture;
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
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const tall = Math.min(1, Math.max(0, height / width - 1));
    const h = Math.min(Math.round(LINES + (TALL - LINES) * tall), Math.round(height * dpr));
    const w = Math.max(2, Math.round((h * width) / height));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.target.setSize(w, h);
    this.uniforms.uSize.value.set(w, h);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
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
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.flatScene, this.flatCamera);
  }

  dispose(): void {
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }
}

const FRAGMENT = `
uniform sampler2D map; uniform vec2 uSize, uCentre;
uniform float uTime, uLow, uParry, uHurt, uDeath, uSmear;
varying vec2 vUv;
vec3 toS(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
void main() {
  vec2 px = floor(vUv * uSize);
  vec2 uv = (px + 0.5) / uSize;
  float aspect = uSize.x / uSize.y;
  vec3 c = texture2D(map, uv).rgb;
  if (uSmear > 0.001) {
    vec2 d = (uv - uCentre) * uSmear * 0.07;
    float far = smoothstep(0.08, 0.45, length((uv - uCentre) * vec2(aspect, 1.0)));
    vec3 s = c + texture2D(map, uv - d * 0.33).rgb + texture2D(map, uv - d * 0.66).rgb + texture2D(map, uv - d).rgb;
    c = mix(c, s * 0.25, far);
  }
  c = toS(clamp(c, 0.0, 1.0));
  vec2 p = uv - 0.5;
  float edge = dot(p, p) * 2.0; // 0 in the middle, 1 in the corners
  float luma = dot(c, vec3(0.299, 0.587, 0.114));

  // Low health: colour drains and the dark leans in.
  c = mix(c, vec3(luma), uLow * 0.75);
  c *= 1.0 - smoothstep(0.15, 0.85, edge) * uLow * 0.6;

  // Parry: one short push of colour and warmth, strongest where it is not the middle.
  c = mix(vec3(luma), c, 1.0 + uParry * 0.25);
  c = (c - 0.5) * (1.0 + uParry * 0.06) + 0.5;
  c += vec3(0.045, 0.034, 0.008) * uParry * (0.45 + edge);

  c *= 1.0 - smoothstep(0.3, 1.1, edge) * 0.24; // vignette

  // Hurt: a vermilion bite at the edges, not a flash, and smooth enough not to read as spatter.
  float bite = smoothstep(0.45, 1.05, edge + (noise(uv * vec2(aspect, 1.0) * 14.0) - 0.5) * 0.08);
  c = mix(c, vec3(0.55, 0.16, 0.06), bite * uHurt * 0.75);

  // Death: ink soaks in from the edges until the page is nearly black.
  if (uDeath > 0.0) {
    vec2 q = uv * vec2(aspect, 1.0);
    float n = noise(q * 3.5) * 0.6 + noise(q * 11.0) * 0.28 + noise(q * 33.0) * 0.12;
    // The ink closes a frame round her and stops there: the fall is the thing to see.
    float reach = uDeath * 1.1 - (1.0 - edge) * 1.15 - n * 0.35;
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vec3(l) * 0.85, min(1.0, uDeath * 1.6));
    c = mix(c, vec3(0.32, 0.3, 0.36) * l, smoothstep(-0.16, -0.02, reach)); // the wet rim of the wash
    c = mix(c, vec3(0.055, 0.045, 0.078), smoothstep(-0.02, 0.05, reach));
    c *= 1.0 - 0.15 * smoothstep(0.6, 1.0, uDeath);
  }

  // Ordered 4x4 dither into a reduced palette.
  float b = bayer2(px * 0.5) * 0.25 + bayer2(px) + 0.03125;
  c = floor(clamp(c, 0.0, 1.0) * 31.0 + b) / 31.0;
  gl_FragColor = vec4(c, 1.0);
}`;
