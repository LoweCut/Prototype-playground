import * as THREE from 'three';
import { PAL, ease } from './models/kit';
import type { Look } from './models/biomes';
import type { Hero, Vec } from './types';

/** Where the camera sits from its target. 45° round, so up-screen is (-x, -z). */
const OFFSET = new THREE.Vector3(11.4, 16.2, 11.4);
const FOV = 32;
const MIN_WIDTH = 11; // world units that must fit across, which pulls the camera back on phones
const SHORT_SIDE = 270; // roughly how many chunky pixels span the short side of the screen

/**
 * Draws the scene at very low resolution, then a second pass adds dark edges between near and far
 * things, squeezes the colours and dithers. The browser scales the small canvas up with hard pixels.
 */
export class View {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 4, 140);
  readonly target = new THREE.Vector3();
  private readonly fog = new THREE.Fog(PAL.dusk, 30, 62);
  private readonly low: THREE.WebGLRenderTarget;
  private readonly post: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly lamps: THREE.PointLight[] = [];
  private readonly wick = new THREE.PointLight(PAL.ember, 9, 7, 1.6);
  private readonly sky = new THREE.HemisphereLight();
  private readonly moon = new THREE.DirectionalLight();
  private readonly ray = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  private readonly spot = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly byDistance: Vec[] = [];
  private far = 1;
  private zoom = 1;
  private shake = 0;
  private kick = { x: 0, z: 0 };
  private clock = 0;
  private width = 1;
  private height = 1;

  constructor(readonly renderer: THREE.WebGLRenderer) {
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass converts by itself
    this.scene.fog = this.fog;
    this.moon.position.set(-6, 12, 5);
    this.scene.add(this.sky, this.moon, this.wick);
    // A fixed number of lights: changing it would recompile every shader mid-fight.
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(PAL.flame, 0, 15, 1.3);
      this.lamps.push(light);
      this.scene.add(light);
    }

    this.low = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    });
    this.post = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColour: { value: this.low.texture },
        tDepth: { value: this.low.depthTexture },
        uTexel: { value: new THREE.Vector2() },
        uClip: { value: new THREE.Vector2(this.camera.near, this.camera.far) },
        uHurt: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tColour, tDepth;
        uniform vec2 uTexel, uClip;
        uniform float uHurt;
        float eye(vec2 uv) {
          float d = texture2D(tDepth, uv).x;
          return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x));
        }
        float bayer(vec2 p) {
          vec2 a = mod(p, 4.0);
          vec2 hi = floor(a / 2.0), lo = mod(a, 2.0);
          float m = 4.0 * (2.0 * lo.x + 3.0 * lo.y - 4.0 * lo.x * lo.y) + (2.0 * hi.x + 3.0 * hi.y - 4.0 * hi.x * hi.y);
          return (m + 0.5) / 16.0;
        }
        void main() {
          vec3 c = texture2D(tColour, vUv).rgb;
          float here = eye(vUv);
          float near = min(min(eye(vUv + vec2(uTexel.x, 0.0)), eye(vUv - vec2(uTexel.x, 0.0))),
                           min(eye(vUv + vec2(0.0, uTexel.y)), eye(vUv - vec2(0.0, uTexel.y))));
          c *= 1.0 - 0.6 * smoothstep(0.35, 1.1, here - near) * (1.0 - smoothstep(34.0, 56.0, here));
          vec2 q = vUv - 0.5;
          float edge = smoothstep(0.32, 0.85, length(q) * 1.15);
          c *= 1.0 - 0.45 * edge;
          c = mix(c, vec3(0.3, 0.07, 0.05), smoothstep(0.42, 0.95, length(q) * 1.15) * uHurt);
          c = clamp(c, 0.0, 1.0);
          c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
          c = floor(c * 26.0 + bayer(gl_FragCoord.xy)) / 26.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    this.quad.frustumCulled = false;
  }

  /** Take on the air of a place. */
  mood({ sky, light }: Look): void {
    this.scene.background = new THREE.Color(sky);
    this.fog.color.set(sky);
    this.sky.color.set(light.above);
    this.sky.groundColor.set(light.below);
    this.sky.intensity = light.amount;
    this.moon.color.set(light.moon);
    this.moon.intensity = light.moonAmount;
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.width = width;
    this.height = height;
    const pixel = Math.max(1.9, Math.min(width, height) / SHORT_SIDE);
    const w = Math.round(width / pixel);
    const h = Math.round(height / pixel);
    this.renderer.setSize(w, h, false);
    this.low.setSize(w, h);
    (this.post.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
    this.camera.aspect = w / h;
    const across = 2 * OFFSET.length() * Math.tan(((FOV / 2) * Math.PI) / 180) * this.camera.aspect;
    this.far = Math.min(1.45, Math.max(1, MIN_WIDTH / across));
    this.camera.updateProjectionMatrix();
  }

  /** strength 0–1. The camera is shoved along dir, then trembles for big ones. */
  impact(strength: number, dir?: Vec): void {
    this.shake = Math.max(this.shake, strength);
    if (dir) {
      this.kick.x = dir.x * 0.35 * strength;
      this.kick.z = dir.z * 0.35 * strength;
    }
  }

  snap(at: Vec): void {
    this.target.set(at.x, 0.6, at.z);
  }

  /** Ease towards what matters: a little ahead of the hero, leaning to nearby threats. */
  follow(goal: Vec, zoom: number, dt: number): void {
    this.target.x = ease(this.target.x, goal.x, dt, 0.16);
    this.target.z = ease(this.target.z, goal.z, dt, 0.16);
    this.zoom = ease(this.zoom, zoom, dt, 0.6);
  }

  /** The ground point under a spot on the canvas, ignoring shake so aiming stays steady. */
  pick(x: number, y: number): Vec | null {
    this.place(false);
    this.ray.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera);
    const hit = this.ray.ray.intersectPlane(this.ground, this.spot);
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  light(hero: Hero, lit: readonly Vec[], dt: number, calm: boolean): void {
    const flicker = calm ? 1 : 0.93 + 0.07 * Math.sin(this.clock * 11) * Math.sin(this.clock * 7.3);
    this.wick.position.set(hero.at.x, 3, hero.at.z + 0.6); // above tall hats, or it bleaches them
    this.wick.intensity = hero.state === 'dead' ? ease(this.wick.intensity, 0, dt, 0.4) : (8 + hero.glow * 0.08) * flicker;
    // Sorting a handful of lamps is cheap; the array is reused.
    this.byDistance.length = 0;
    for (const lamp of lit) this.byDistance.push(lamp);
    const far = (v: Vec) => (v.x - hero.at.x) ** 2 + (v.z - hero.at.z) ** 2;
    this.byDistance.sort((a, b) => far(a) - far(b));
    this.lamps.forEach((light, i) => {
      const lamp = this.byDistance[i];
      if (lamp && (light.position.x !== lamp.x || light.position.z !== lamp.z)) {
        light.position.set(lamp.x, 3.2, lamp.z);
        light.intensity = 0;
      }
      light.intensity = ease(light.intensity, lamp ? 46 * flicker : 0, dt, 0.3);
    });
  }

  render(dt: number, hurt: number, shakeOn: boolean): void {
    this.clock += dt;
    this.shake = Math.max(0, this.shake - dt / 0.3);
    const settle = Math.exp(-dt / 0.06);
    this.kick.x *= settle;
    this.kick.z *= settle;
    this.place(shakeOn);
    this.post.uniforms.uHurt!.value = hurt;
    this.renderer.setRenderTarget(this.low);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quad, this.flat);
  }

  dispose(): void {
    this.low.depthTexture?.dispose();
    this.low.dispose();
    this.post.dispose();
    this.quad.geometry.dispose();
  }

  private place(shaken: boolean): void {
    const away = this.far * this.zoom;
    this.offset.copy(OFFSET).multiplyScalar(away);
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
    if (shaken) {
      const size = 0.28 * this.shake * this.shake;
      this.camera.position.x += this.kick.x + size * Math.sin(this.clock * 143);
      this.camera.position.z += this.kick.z - size * Math.sin(this.clock * 143);
      this.camera.position.y += size * Math.cos(this.clock * 178);
    }
    this.camera.updateMatrixWorld();
    const reach = this.offset.length();
    this.fog.near = reach + 4;
    this.fog.far = reach + 34;
  }
}
