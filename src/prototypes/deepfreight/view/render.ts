/** Low-resolution frame, then a nearest-neighbour blow-up that multiplies in the hour's tint. */
import * as THREE from 'three';

export class PixelRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.3, 420);
  /** The sky, the fog and the light, all at once. Lerp it over the day. */
  readonly tint = new THREE.Color('#ffeed5');
  /** What lamplight tints things. */
  readonly lampTint = new THREE.Color('#ffe2ae');
  /** 0-1: edges darken and wobble. */
  readonly dread = { value: 0 };
  private target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
  private quad: THREE.Mesh;
  private flatScene = new THREE.Scene();
  private flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene.background = new THREE.Color('#ffffff');
    this.scene.fog = new THREE.Fog('#ffffff', 40, 150);
    // Nearly unlit: facets differ by a few percent. Silhouettes do the work.
    const sun = new THREE.DirectionalLight('#ffffff', 0.42);
    sun.position.set(0.5, 1, 0.35);
    this.scene.add(new THREE.AmbientLight('#ffffff', 2.8), sun);
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, uTint: { value: this.tint }, uLamp: { value: this.lampTint }, uDread: this.dread, uTime: { value: 0 }, uSize: { value: new THREE.Vector2() } },
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
uniform sampler2D map; uniform vec3 uTint, uLamp; uniform float uDread, uTime; uniform vec2 uSize; varying vec2 vUv;
vec3 toS(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 px = floor(vUv * uSize), p = vUv - 0.5;
  float edge = dot(p, p) * 2.0;
  vec2 uv = vUv + uDread * edge * 0.012 * vec2(sin(vUv.y * 23.0 + uTime * 1.7), cos(vUv.x * 19.0 + uTime * 1.3));
  vec4 c = texture2D(map, clamp(uv, 0.0, 1.0));
  vec3 lit = toS(clamp(c.rgb, 0.0, 1.0));
  vec3 glowing = mix(toS(uLamp), vec3(1.0), step(c.a, 0.02));
  lit *= mix(glowing, toS(uTint), clamp(c.a, 0.0, 1.0));
  // Dread closes in from the corners through an ordered dither, not a smooth vignette.
  float bayer = fract(dot(mod(px, 4.0), vec2(0.5, 0.3125)) + 0.03125);
  float shade = smoothstep(0.25, 1.05, edge * (0.55 + uDread * 1.1)) * uDread;
  lit = mix(lit, vec3(0.06, 0.05, 0.12), step(bayer, shade) * 0.75);
  gl_FragColor = vec4(lit, 1.0);
}`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.flatScene.add(this.quad);
  }

  /** CSS pixels. */
  resize(width: number, height: number): void {
    const h = Math.max(300, Math.min(480, Math.round(height / 2.25)));
    const w = Math.max(2, Math.round((h * width) / Math.max(height, 1)));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.target.setSize(w, h);
    (this.material.uniforms.uSize!.value as THREE.Vector2).set(w, h);
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  render(time: number): void {
    this.material.uniforms.uTime!.value = time;
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.flatScene, this.flatCamera);
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }
}
