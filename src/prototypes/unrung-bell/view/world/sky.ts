/** Sky dome, the one enormous thing in each sky, light, fog and water, all cross-faded as the hero climbs. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ink } from '../ink';
import { REGIONS } from './areas';
import { clock, type Kit } from './kit';

/** The last shore once the bell has rung: gold pours in from the world above. */
const DAWN = { top: 0x5a2458, horizon: 0xf0a050, disc: 0xfff2cc, sun: 0xffe0a8, shade: 0x7a4058, rim: 0xffe9a8, power: 1.3 };
/** Where one mood hands over to the next, along z (the path only ever goes up z). */
const BORDERS = [163, 276, 402], SOFT = 16;

export function weights(z: number, out: number[]): void {
  const step = (edge: number): number => { const k = Math.min(1, Math.max(0, (z - edge + SOFT) / (SOFT * 2))); return k * k * (3 - 2 * k); };
  const a = step(BORDERS[0]!), b = step(BORDERS[1]!), c = step(BORDERS[2]!);
  out[0] = 1 - a; out[1] = a - b; out[2] = b - c; out[3] = c;
}

/** Half the width, in metres, of the square round the hero that real shadows cover. */
const SHADE = 20;

const DOME_VERT = 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }';
const DISC = `
  vec3 sky(vec3 d) {
    float up = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.02, 0.55, up), 0.8));
    float a = acos(clamp(dot(d, uAt), -1.0, 1.0));
    c = mix(c, uDisc, 0.22 * (1.0 - smoothstep(uSize, uSize * 2.6, a)));
    return mix(c, uDisc * 1.25, 1.0 - smoothstep(uSize - 0.002, uSize + 0.002, a));
  }`;

export class Sky {
  readonly group = new THREE.Group();
  private sun = new THREE.DirectionalLight();
  private fog = new THREE.Fog(0xffffff, 10, 60);
  private uniforms = { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uDisc: { value: new THREE.Color() }, uAt: { value: new THREE.Vector3() }, uSize: { value: 0.1 } };
  private shapes: { root: THREE.Group; material: THREE.MeshBasicMaterial; area: number }[] = [];
  private water: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; area: number }[] = [];
  private w = [1, 0, 0, 0];
  private a = new THREE.Color();
  private dir = new THREE.Vector3();
  /** Current fog far, for culling. */
  far = 60;

  constructor(kit: Kit, scene: THREE.Scene) {
    scene.fog = this.fog;
    this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -SHADE; cam.right = cam.top = SHADE; cam.near = 1; cam.far = 90;
    this.sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.group.add(this.sun, this.sun.target);
    const dome = new THREE.Mesh(
      kit.own(new THREE.SphereGeometry(100, 20, 12)),
      kit.own(new THREE.ShaderMaterial({
        uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: DOME_VERT,
        fragmentShader: `uniform vec3 uTop, uHorizon, uDisc, uAt; uniform float uSize; varying vec3 vDir; ${DISC}
          void main() { gl_FragColor = vec4(sky(normalize(vDir)), 1.0);
          #include <colorspace_fragment>
          }`,
      })),
    );
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    this.group.add(dome);
    REGIONS.forEach((r, i) => this.shape(kit, i, r.landmark()));
    this.waters(kit);
  }

  private shape(kit: Kit, area: number, parts: THREE.BufferGeometry[]): void {
    const plain = parts.map((p) => { const g = p.index ? p.toNonIndexed() : p.clone(); p.dispose(); g.deleteAttribute('uv'); return g; });
    const merged = kit.own(mergeGeometries(plain));
    for (const g of plain) g.dispose();
    // Vertex colours: the foot dissolves into the fog colour (white here means "shape colour").
    const p = merged.getAttribute('position');
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const k = Math.min(1, Math.max(0, p.getY(i) / 90));
      colors.fill(k, i * 3, i * 3 + 3);
    }
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = kit.own(new THREE.MeshBasicMaterial({ fog: false, transparent: true, side: THREE.DoubleSide }));
    const horizon = this.uniforms.uHorizon;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHorizon = horizon;
      shader.vertexShader = `varying float vUp;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = color.r;')}`;
      shader.fragmentShader = `uniform vec3 uHorizon; varying float vUp;\n${shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uHorizon, diffuse, 0.25 + 0.75 * vUp);')}`;
    };
    material.vertexColors = true;
    const mesh = new THREE.Mesh(merged, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -9;
    const root = new THREE.Group();
    root.add(mesh);
    this.group.add(root);
    this.shapes.push({ root, material, area });
  }

  /** One plane per region that has a river: flat ink-dark water with bright bands drifting on it. */
  private waters(kit: Kit): void {
    REGIONS.forEach(({ mood }, area) => {
      const river = mood.river;
      if (!river) return;
      const material = kit.own(new THREE.ShaderMaterial({
        uniforms: { uHorizon: this.uniforms.uHorizon, uDeep: { value: new THREE.Color(river.deep) }, uBright: { value: new THREE.Color(river.bright) }, uBurn: { value: river.burn }, uClock: clock, uNear: { value: 0 }, uFar: { value: 1 }, uShow: { value: 1 } }, transparent: true,
        vertexShader: 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform vec3 uHorizon, uDeep, uBright; uniform float uBurn, uClock, uNear, uFar, uShow; varying vec3 vWorld;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            float dist = length(vWorld - cameraPosition);
            vec2 p = vWorld.xz * vec2(0.16, 0.1) + vec2(uClock * 0.05, uClock * 0.11);
            float warp = noise(p * 1.7 + uClock * 0.06);
            float n = noise(p + warp * 1.6) * 0.65 + noise(p * 2.7 - warp) * 0.35;
            float ridge = 1.0 - abs(n * 2.0 - 1.0);           // veins where the noise crosses its middle
            float soft = 1.0 / (1.0 + dist * 0.03);           // far veins thin out instead of shimmering
            float vein = smoothstep(0.86, 0.9, ridge), pool = smoothstep(0.62, 0.66, ridge), core = smoothstep(0.95, 0.975, ridge);
            vec3 c = uDeep * (0.75 + 0.5 * step(0.5, n));
            c = mix(c, mix(uDeep, uBright, 0.45), pool * (0.4 + 0.6 * soft));
            c = mix(c, uBright * uBurn, vein * (0.25 + 0.75 * soft));
            c += uBright * uBurn * 0.5 * core * soft;
            c = mix(c, uHorizon, smoothstep(uNear, uFar, dist));
            gl_FragColor = vec4(c, uShow);
            #include <colorspace_fragment>
          }`,
      }));
      const mesh = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2)), material);
      mesh.position.y = river.y;
      mesh.frustumCulled = false;
      this.water.push({ mesh, area });
      this.group.add(mesh);
    });
  }

  update(hero: { x: number; y: number; z: number }, dawn = 0): void {
    const w = this.w;
    weights(hero.z, w);
    const u = this.uniforms;
    u.uTop.value.setRGB(0, 0, 0); u.uHorizon.value.setRGB(0, 0, 0); u.uDisc.value.setRGB(0, 0, 0);
    this.sun.color.setRGB(0, 0, 0); ink.uInkShade.value.setRGB(0, 0, 0); ink.uInkRim.value.setRGB(0, 0, 0);
    let near = 0, far = 0, power = 0, size = 0;
    const at = u.uAt.value.set(0, 0, 0), from = this.dir.set(0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const k = w[i]!;
      if (!k) continue;
      const m = REGIONS[i]!.mood;
      const mix = (into: THREE.Color, hex: number): void => { this.a.set(hex); into.r += this.a.r * k; into.g += this.a.g * k; into.b += this.a.b * k; };
      mix(u.uTop.value, m.top); mix(u.uHorizon.value, m.horizon); mix(u.uDisc.value, m.disc);
      mix(this.sun.color, m.sun); mix(ink.uInkShade.value, m.shade); mix(ink.uInkRim.value, m.rim);
      near += m.near * k; far += m.far * k; power += m.power * k; size += m.size * k;
      at.x += m.at[0] * k; at.y += m.at[1] * k; at.z += m.at[2] * k;
      from.x += m.from[0] * k; from.y += m.from[1] * k; from.z += m.from[2] * k;
    }
    at.normalize();
    u.uSize.value = size;
    if (dawn > 0) {
      const k = dawn * dawn * (3 - 2 * dawn);
      const warm = (into: THREE.Color, hex: number): void => void into.lerp(this.a.set(hex), k);
      warm(u.uTop.value, DAWN.top); warm(u.uHorizon.value, DAWN.horizon); warm(u.uDisc.value, DAWN.disc);
      warm(this.sun.color, DAWN.sun); warm(ink.uInkShade.value, DAWN.shade); warm(ink.uInkRim.value, DAWN.rim);
      power += (DAWN.power - power) * k;
    }
    this.fog.color.copy(u.uHorizon.value);
    this.fog.near = near;
    this.fog.far = this.far = far;
    this.sun.intensity = power;
    // The light travels with her in steps, so shadow edges don't crawl.
    const step = 2;
    this.sun.target.position.set(Math.round(hero.x / step) * step, Math.round(hero.y / step) * step, Math.round(hero.z / step) * step);
    this.sun.position.copy(from).normalize().multiplyScalar(45).add(this.sun.target.position);
    for (const s of this.shapes) {
      const k = w[s.area]!;
      s.root.visible = k > 0.01;
      s.material.opacity = k;
      s.material.color.set(REGIONS[s.area]!.mood.shape);
      s.root.position.set(hero.x, hero.y, hero.z);
    }
    for (const { mesh, area } of this.water) {
      const river = REGIONS[area]!.mood.river!, u = mesh.material.uniforms;
      // Only where its region shows, and the last one comes up out of the dusk past the third arena.
      const show = area === 3 ? THREE.MathUtils.smoothstep(hero.z, 382, 400) : w[area]!;
      mesh.visible = show > 0.001;
      u.uShow!.value = show;
      u.uNear!.value = near;
      u.uFar!.value = far * 1.25;
      mesh.position.set(hero.x, river.y, hero.z);
    }
  }
}
