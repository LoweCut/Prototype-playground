/**
 * The picture: the scene is drawn small (about 270 lines), graded, crushed to 32 levels a channel, and blown up by a whole
 * number of device pixels. The camera moves in whole small pixels so still things don't shimmer.
 */
import * as THREE from 'three';
import { VIEW_HALF_H } from '../data/tune';
import type { Frame, Vec } from '../types';

const FOV = 28, PITCH = 6 * Math.PI / 180, LINES = 14.5, MIN_HALF_W = 8.2;   // LINES: small pixels per tile we aim for

export class Screen {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 140);
  /** What the camera sees, without shake: hand this to `Frame.camera`. */
  readonly view = { x: 0, y: 0, halfW: 16, halfH: VIEW_HALF_H };
  /** 0-1 red edge: set to 1 when hurt and it fades. */ hurt = 0;
  /** 0-1 dark pulse round the edge while health is low. */ low = 0;
  /** 0-1 fade to black: death, travel, start. */ fade = 0;
  /** Small pixels, and small pixels per tile. */ cols = 480; rows = 270; perTile = 15;
  /** Shared with the icons and the bag's doll: one WebGL context for everything. */ readonly renderer: THREE.WebGLRenderer; private readonly target: THREE.WebGLRenderTarget;
  private readonly post = new THREE.Scene(); private readonly postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private readonly grade: THREE.ShaderMaterial; private readonly quad: THREE.Mesh;
  private width = 1; private height = 1; private readonly ray = new THREE.Raycaster(); private readonly ndc = new THREE.Vector2();
  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.setPixelRatio(1); this.renderer.info.autoReset = false; this.scene.background = new THREE.Color(0, 0, 0);
    canvas.style.imageRendering = 'pixelated'; canvas.style.display = 'block'; canvas.style.transformOrigin = '0 0';
    this.target = new THREE.WebGLRenderTarget(480, 270, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
    this.grade = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { tScene: { value: this.target.texture }, uSize: { value: new THREE.Vector2() }, uHurt: { value: 0 }, uLow: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `uniform sampler2D tScene; uniform vec2 uSize; uniform float uHurt, uLow, uFade, uTime; varying vec2 vUv;
float bayer(vec2 p) { vec2 a = mod(floor(p), 4.0), hi = floor(a / 2.0), lo = mod(a, 2.0); return (4.0 * (2.0 * lo.x + 3.0 * lo.y - 4.0 * lo.x * lo.y) + 2.0 * hi.x + 3.0 * hi.y - 4.0 * hi.x * hi.y + 0.5) / 16.0; }
void main() {
  vec3 c = texture2D(tScene, vUv).rgb; float d = bayer(gl_FragCoord.xy);
  // shadows lean blue, lights lean warm, and nothing is quite as colourful as it was
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 0.9); c += mix(vec3(-0.004, 0.0, 0.014), vec3(0.018, 0.006, -0.014), smoothstep(0.05, 0.75, l)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
  vec2 q = (vUv - 0.5) * 2.0; float edge = dot(q * q, vec2(0.55, 0.5)); c *= 1.0 - 0.42 * smoothstep(0.35, 1.15, edge + (d - 0.5) * 0.16);
  float beat = 0.6 + 0.4 * sin(uTime * 5.0), rim = smoothstep(0.35, 1.1, edge + (d - 0.5) * 0.4);
  c = mix(c, vec3(0.42, 0.06, 0.05), rim * max(uHurt * 0.8, uLow * 0.45 * beat)); c *= 1.0 - uFade;
  gl_FragColor = vec4(floor(clamp(c, 0.0, 1.0) * 31.0 + d) / 31.0, 1.0);
}`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.grade); this.quad.frustumCulled = false; this.post.add(this.quad);
  }

  /** CSS size of the stage. Wide screens keep the height, tall ones keep at least 16 tiles across. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, width); this.height = Math.max(1, height);
    const dpr = window.devicePixelRatio || 1, dw = this.width * dpr, dh = this.height * dpr, halfH = Math.min(19, Math.max(VIEW_HALF_H, MIN_HALF_W * dh / dw)), scale = Math.max(1, Math.round(dh / (halfH * 2 * LINES)));
    this.cols = Math.ceil(dw / scale); this.rows = Math.ceil(dh / scale); this.renderer.setSize(this.cols, this.rows, false); this.target.setSize(this.cols, this.rows);
    this.canvas.style.width = `${(this.cols * scale) / dpr}px`; this.canvas.style.height = `${(this.rows * scale) / dpr}px`;
    this.baseH = halfH; this.view.halfH = halfH * this.zoom; this.view.halfW = this.view.halfH * this.cols / this.rows; this.perTile = this.rows / (this.view.halfH * 2); this.camera.aspect = this.cols / this.rows; this.camera.updateProjectionMatrix(); this.grade.uniforms.uSize!.value.set(this.cols, this.rows); this.place(this.view.x, this.view.y);
  }
  /** 1 is normal; more shows more, for bosses. `view` grows with it. */
  private zoom = 1; private baseH = VIEW_HALF_H;
  setZoom(zoom: number): void {
    if (Math.abs(zoom - this.zoom) < 0.002) return;
    this.zoom = zoom; this.view.halfH = this.baseH * zoom; this.view.halfW = this.view.halfH * this.cols / this.rows; this.perTile = this.rows / (this.view.halfH * 2);
  }
  /** Centre the picture on (x, y) at z = 0. The shake moves the camera but not `view`, `pick` or the backdrop. */
  place(x: number, y: number, shakeX = 0, shakeY = 0): void {
    this.view.x = x; this.view.y = y; this.aim(x + shakeX, y + shakeY);
  }
  private aim(x: number, y: number): void {
    const p = this.perTile, d = this.view.halfH / Math.tan(FOV * Math.PI / 360), sx = Math.round(x * p) / p, up = p * Math.cos(PITCH), sy = Math.round(y * up) / up;
    this.camera.position.set(sx, sy + d * Math.sin(PITCH), d * Math.cos(PITCH)); this.camera.rotation.set(-PITCH, 0, 0); this.camera.updateMatrixWorld();
  }
  private readonly spot = new THREE.Vector3();
  /** CSS pixel over a world point at z = 0, without shake: the inverse of `pick`. */
  project(x: number, y: number): Vec {
    const c = this.camera, keep = c.position.clone(); this.aim(this.view.x, this.view.y); this.spot.set(x, y, 0).project(c); c.position.copy(keep); c.updateMatrixWorld();
    return { x: (this.spot.x + 1) / 2 * this.width, y: (1 - this.spot.y) / 2 * this.height };
  }
  /** World point at z = 0 under a CSS pixel of the stage. */
  pick(px: number, py: number): Vec {
    const c = this.camera, keep = c.position.clone(); this.aim(this.view.x, this.view.y); this.ray.setFromCamera(this.ndc.set((px / this.width) * 2 - 1, 1 - (py / this.height) * 2), c);
    const { origin: o, direction: r } = this.ray.ray, t = -o.z / r.z, hit = { x: o.x + r.x * t, y: o.y + r.y * t }; c.position.copy(keep); c.updateMatrixWorld(); return hit;
  }
  render(frame: Pick<Frame, 'time' | 'realDt'>): void {
    this.hurt = Math.max(0, this.hurt - frame.realDt * 2.4); const u = this.grade.uniforms; u.uHurt!.value = this.hurt; u.uLow!.value = this.low; u.uFade!.value = this.fade; u.uTime!.value = frame.time;
    this.renderer.info.reset(); this.renderer.setRenderTarget(this.target); this.renderer.render(this.scene, this.camera); this.renderer.setRenderTarget(null); this.renderer.render(this.post, this.postCamera);
  }
  /** Draw calls and triangles of the last frame, for tuning. */
  get cost(): { calls: number; triangles: number } { return this.renderer.info.render; }
  dispose(): void { this.target.dispose(); this.grade.dispose(); this.quad.geometry.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
