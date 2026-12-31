/** Draws the scene small, then blows it up through a 15-bit colour, ordered-dither pass. */
import * as THREE from 'three';
import { lofi } from './lofi';

const SHORT = 270, LONG = 480;

const VERTEX = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = `precision highp float;
uniform sampler2D uScene;
uniform vec2 uSize;
varying vec2 vUv;
float bayer2(vec2 p) { p = floor(p); return fract(p.x / 2.0 + p.y * p.y * 0.75); }
float bayer4(vec2 p) { return bayer2(p * 0.5) * 0.25 + bayer2(p); }
void main() {
  vec2 cell = floor(vUv * uSize);
  vec3 c = clamp(texture2D(uScene, (cell + 0.5) / uSize).rgb, 0.0, 1.0);
  // The target is linear: encode to sRGB once, here.
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // A gentle lift so ink-dark figures keep their shape on a phone in daylight.
  c = c * 0.965 + 0.035;
  vec2 d = vUv - 0.5;
  c *= 1.0 - 0.34 * smoothstep(0.18, 0.55, dot(d, d));
  c = floor(c * 31.0 + bayer4(cell) + 0.03125) / 31.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Renderer {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 80);
  private gl: THREE.WebGLRenderer;
  private target: THREE.WebGLRenderTarget;
  private post = new THREE.Scene();
  private postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.target = new THREE.WebGLRenderTarget(320, 240, {
      type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uScene: { value: this.target.texture }, uSize: { value: lofi.size.value } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
    }));
    this.post.add(this.quad);
    this.scene.background = new THREE.Color(0x2a3a40);
  }

  resize(cssW: number, cssH: number): void {
    const w = Math.max(1, cssW), h = Math.max(1, cssH);
    const scale = Math.min(SHORT / Math.min(w, h), LONG / Math.max(w, h));
    const rw = Math.max(1, Math.round(w * scale)), rh = Math.max(1, Math.round(h * scale));
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.gl.setSize(w, h, false);
    this.target.setSize(rw, rh);
    lofi.size.value.set(rw, rh);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render(): void {
    this.gl.setRenderTarget(this.target);
    this.gl.render(this.scene, this.camera);
    this.gl.setRenderTarget(null);
    this.gl.render(this.post, this.postCamera);
  }

  dispose(): void {
    this.target.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
