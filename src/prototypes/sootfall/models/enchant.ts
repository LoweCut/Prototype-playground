/**
 * The glow of tempered gear. Colours flow along whatever wears them in hard steps, the strongest
 * family taking the most room. Weapons get a tinted body and a soft halo, armour only a rim, and
 * both shed a few motes. Everything is made once; changing an item only rewrites uniforms.
 */
import * as THREE from 'three';
import { enchantsOn } from '../sim/enchant';
import type { Item } from '../types';
import { matte, type FlashMaterial } from './kit';

/** A number that changes whenever an item's tempers do. Cheap enough to ask every frame. */
export function tempersOf(item: Item): number {
  let h = 7;
  for (const slot of item.slots) {
    h = (h * 31 + slot.tier) | 0;
    const id = slot.chosen ?? '';
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return h;
}

/** One item's glow, as the shaders want it. */
export class Aura {
  /** 0 = not enchanted; tier 1 starts well above nothing and tier 6+ is full. */
  strength = 0;
  readonly uniforms = {
    uAuraCol: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
    /** Where the first and second colours end, out of 1. */
    uAuraCut: { value: new THREE.Vector2(1, 1) },
    uAuraPower: { value: 0 },
    uAuraPulse: { value: 1 },
    uAuraTime: { value: 0 },
  };

  set(item: Item): void {
    const found = enchantsOn(item).slice(0, 3);
    const total = found.reduce((sum, e) => sum + e.tier, 0);
    this.strength = total ? Math.min(1, 0.25 + (total - 1) * 0.15) : 0;
    this.uniforms.uAuraPower.value = this.strength;
    // The strongest gets a head start; the weakest still gets enough room to be seen.
    const shares = found.map((e, i) => Math.max(0.22, (e.tier + (i ? 0 : 1)) / (total + 1)));
    const sum = shares.reduce((a, b) => a + b, 0) || 1;
    const first = (shares[0] ?? 1) / sum;
    this.uniforms.uAuraCut.value.set(found.length > 1 ? first : 1, found.length > 2 ? first + shares[1]! / sum : 1);
    this.uniforms.uAuraCol.value.forEach((c, i) => c.setHex((found[i] ?? found[0])?.colour ?? 0));
  }

  /** Still and steady when `calm`. */
  tick(time: number, calm: boolean): void {
    this.uniforms.uAuraTime.value = calm ? 0 : Math.floor(time * 12) / 12;
    this.uniforms.uAuraPulse.value = calm ? 1 : 1 + 0.2 * Math.sin(time * 3.4);
  }

  /** One of the colours, in proportion to its share. */
  pick(r: number): THREE.Color {
    const { x, y } = this.uniforms.uAuraCut.value;
    return this.uniforms.uAuraCol.value[r < x ? 0 : r < y ? 1 : 2]!;
  }
}

const FLOW = /* glsl */ `
uniform vec3 uAuraCol[3];
uniform vec2 uAuraCut;
uniform float uAuraPower, uAuraPulse, uAuraTime;
varying vec3 vAuraAt;
vec3 auraColour(float scale) {
  float k = fract((vAuraAt.y + vAuraAt.x * 0.6) * scale - uAuraTime * 0.55);
  k = (floor(k * 10.0) + 0.5) / 10.0;
  return k < uAuraCut.x ? uAuraCol[0] : k < uAuraCut.y ? uAuraCol[1] : uAuraCol[2];
}
`;

/** Add a tint to a matte() material, under the hit flash so that still wins. */
function hook(material: FlashMaterial, aura: Aura, key: string, tint: string,
  { vertex = '', main = '', fragment = '', flash }: { vertex?: string; main?: string; fragment?: string; flash?: { value: number } }): void {
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, aura.uniforms);
    if (flash) shader.uniforms.uFlash = flash;
    shader.vertexShader = `varying vec3 vAuraAt;\n${vertex}${shader.vertexShader}`.replace(
      '#include <begin_vertex>', `#include <begin_vertex>\nvAuraAt = position;\n${main}`);
    shader.fragmentShader = `${FLOW}${fragment}${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>', `${tint}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key;
}

/**
 * The armour's rim on the hero's own material. Needs a `gear` attribute, 1 on armour vertices,
 * so the soot itself stays dark.
 */
export function glowingArmour(material: FlashMaterial, aura: Aura): void {
  hook(material, aura, 'sootling-aura', /* glsl */ `
if (uAuraPower > 0.0) {
  float side = smoothstep(0.15, 0.6, 1.0 - abs(normal.z));
  float amount = (0.22 + 0.7 * side) * (0.45 + 0.5 * uAuraPower) * uAuraPulse * vGear * (1.0 - uFlash);
  outgoingLight = mix(outgoingLight, auraColour(1.5), min(amount, 0.85));
}`, { vertex: 'attribute float gear;\nvarying float vGear;\n', main: 'vGear = gear;', fragment: 'varying float vGear;\n' });
}

/** Push every vertex out along the average of its faces, for a halo with no cracks. */
function swollen(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = source.getAttribute('position');
  const nor = source.getAttribute('normal');
  const keys: string[] = [];
  const sum = new Map<string, THREE.Vector3>();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    keys.push(key);
    let v = sum.get(key);
    if (!v) sum.set(key, (v = new THREE.Vector3()));
    v.add(n.fromBufferAttribute(nor, i));
  }
  const grow = new Float32Array(pos.count * 3);
  keys.forEach((key, i) => n.copy(sum.get(key)!).normalize().toArray(grow, i * 3));
  return new THREE.BufferGeometry().setAttribute('position', pos.clone()).setAttribute('aGrow', new THREE.BufferAttribute(grow, 3));
}

/** A weapon's material and halo. One per hand-held item, so each takes its own colours. */
export class WeaponGlow {
  readonly aura = new Aura();
  /** Build the weapon with this. */
  readonly body: FlashMaterial = matte({ smooth: true });
  /** The meshes wearing it, for motes to start from. */
  readonly meshes: THREE.Mesh[] = [];
  private readonly halos: THREE.Mesh[] = [];
  private readonly width = { value: 0 };
  private readonly halo: THREE.ShaderMaterial;

  constructor(flash: { value: number }) {
    this.body.userData.flash = flash;
    hook(this.body, this.aura, 'weapon-aura', /* glsl */ `
if (uAuraPower > 0.0) {
  float side = pow(1.0 - clamp(abs(normal.z), 0.0, 1.0), 1.3);
  float amount = (0.12 + 0.55 * side) * (0.4 + 0.6 * uAuraPower) * uAuraPulse * (1.0 - uFlash);
  outgoingLight = mix(outgoingLight, auraColour(1.1), min(amount, 0.85));
}`, { flash });
    // Back faces only, so it shows round the edge. Plain blending: overlaps can't bleach it.
    this.halo = new THREE.ShaderMaterial({
      uniforms: { ...this.aura.uniforms, uWidth: this.width, uFlash: flash },
      side: THREE.BackSide,
      transparent: true,
      vertexShader: /* glsl */ `
        attribute vec3 aGrow;
        uniform float uWidth;
        varying vec3 vAuraAt;
        void main() {
          vAuraAt = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aGrow * uWidth, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${FLOW}
        uniform float uFlash;
        void main() {
          gl_FragColor = vec4(mix(auraColour(1.1), vec3(1.0, 0.89, 0.71), uFlash), min(1.0, (0.35 + 0.5 * uAuraPower) * uAuraPulse));
          #include <colorspace_fragment>
        }`,
    });
  }

  /** Give freshly made weapon objects their halos. */
  dress(...weapons: (THREE.Object3D | null)[]): void {
    for (const weapon of weapons) {
      weapon?.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.material === this.body) this.meshes.push(mesh);
      });
    }
    for (const mesh of this.meshes) {
      const halo = new THREE.Mesh(swollen(mesh.geometry), this.halo);
      this.halos.push(halo);
      mesh.add(halo);
    }
    this.show();
  }

  /** Take the halos off before the weapon is thrown away. */
  strip(): void {
    for (const halo of this.halos) {
      halo.removeFromParent();
      halo.geometry.dispose();
    }
    this.halos.length = this.meshes.length = 0;
  }

  set(item: Item): void {
    this.aura.set(item);
    this.show();
  }

  tick(time: number, calm: boolean): void {
    this.aura.tick(time, calm);
    this.width.value = (0.035 + 0.07 * this.aura.strength) * this.aura.uniforms.uAuraPulse.value;
  }

  private show(): void {
    for (const halo of this.halos) halo.visible = this.aura.strength > 0;
  }

  dispose(): void {
    this.strip();
    this.body.dispose();
    this.halo.dispose();
  }
}

const MOTES = 14;

/** Flecks drifting off enchanted gear. They live in world space, so they trail behind a runner. */
export class Motes {
  readonly points: THREE.Points;
  private readonly position = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly colour = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly left = new Float32Array(MOTES);
  private readonly drift = new Float32Array(MOTES * 2);
  private readonly at = new THREE.Vector3();
  private next = 0;
  private due = [0, 0];

  constructor() {
    const geometry = new THREE.BufferGeometry().setAttribute('position', this.position).setAttribute('color', this.colour);
    this.points = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }));
    this.points.frustumCulled = false;
    // Stays at the origin whatever it's parented to, so positions are world positions.
    this.points.matrixWorldAutoUpdate = false;
    this.clear();
  }

  clear(): void {
    this.left.fill(0);
    for (let i = 0; i < MOTES; i++) this.position.setY(i, -100);
    this.position.needsUpdate = true;
  }

  /** Call once per `stream` per frame; `from` writes a world position on the gear. */
  shed(stream: 0 | 1, dt: number, rate: number, aura: Aura, from: (into: THREE.Vector3) => boolean): void {
    this.due[stream]! += dt * rate;
    if (this.due[stream]! < 1) return;
    this.due[stream] = 0;
    if (!from(this.at)) return;
    const i = this.next;
    this.next = (i + 1) % MOTES;
    const c = aura.pick(Math.random());
    this.position.setXYZ(i, this.at.x, this.at.y, this.at.z);
    this.colour.setXYZ(i, c.r, c.g, c.b);
    this.drift[i * 2] = (Math.random() - 0.5) * 0.5;
    this.drift[i * 2 + 1] = (Math.random() - 0.5) * 0.5;
    this.left[i] = 0.5 + Math.random() * 0.4;
    this.colour.needsUpdate = true;
  }

  update(dt: number): void {
    let live = false;
    for (let i = 0; i < MOTES; i++) {
      if (this.left[i]! <= 0) continue;
      live = true;
      this.left[i]! -= dt;
      if (this.left[i]! <= 0) { this.position.setY(i, -100); continue; }
      this.position.setXYZ(i, this.position.getX(i) + this.drift[i * 2]! * dt, this.position.getY(i) + 0.55 * dt, this.position.getZ(i) + this.drift[i * 2 + 1]! * dt);
    }
    if (live) this.position.needsUpdate = true;
    this.points.visible = live;
  }
}
