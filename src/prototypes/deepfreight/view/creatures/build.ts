/**
 * Creatures are one rigid-skinned mesh per layer: every part belongs wholly to one bone. So a creature with
 * twenty moving parts is still two draw calls (body, glow), three with glass. Expressions are decals on
 * their own bones, switched by scaling the others to nothing.
 */
import * as THREE from 'three';
import type { EnemyKind } from '../../types';
import { flatOwn, glow, hash } from '../kit';
import { atlas, cellUv, type Cell } from './atlas';

export type V3 = readonly [number, number, number];
type Layer = 'body' | 'glow' | 'glass';
/** A colour, or a colour per facet from its centre and normal. */
export type Paint = string | ((p: THREE.Vector3, n: THREE.Vector3) => string);
const EXPRESSIONS = ['idle', 'pin', 'dizzy', 'cross', 'shut'] as const;
export type Expression = (typeof EXPRESSIONS)[number];
interface BoneDef { name: string; parent: number; at: V3 }
interface Hat { bone: string; at: V3; size: number }
interface FaceOptions {
  size: number; gap: number; yaw?: number; back?: number; pitch?: number; one?: boolean;
  idle: Cell; pin?: Cell; mouth?: Cell; angry?: Cell; mouthSize?: number; mouthY?: number; mouthZ?: number;
}
export interface Blueprint { bones: BoneDef[]; layers: Partial<Record<Layer, THREE.BufferGeometry>>; faces: string[]; hat: Hat }

const color = new THREE.Color();
const empty = () => ({ p: [] as number[], c: [] as number[], uv: [] as number[], b: [] as number[] });
export class Builder {
  private bones: BoneDef[] = [{ name: 'root', parent: -1, at: [0, 0, 0] }];
  private data = { body: empty(), glow: empty(), glass: empty() };
  private faces: string[] = [];
  /** Where an elite's hat sits. */
  hat: Hat = { bone: 'root', at: [0, 1, 0], size: 1 };

  /** `at` is in model space, like all geometry; the bone is the pivot. */
  bone(name: string, parent: string, ...at: [number, number, number]): string {
    this.bones.push({ name, parent: this.index(parent), at });
    return name;
  }
  private index(name: string): number {
    const i = this.bones.findIndex((b) => b.name === name);
    if (i < 0) throw new Error(`No bone ${name}`);
    return i;
  }
  private add(layer: Layer, bone: string, source: THREE.BufferGeometry, paint: Paint, cell: Cell = 'white', flip = false): void {
    const geometry = source.index ? source.toNonIndexed() : source;
    const p = geometry.getAttribute('position'), uv = geometry.getAttribute('uv'), out = this.data[layer], index = this.index(bone);
    const [u0, v0, u1, v1] = cellUv(cell), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      if (typeof paint === 'string') color.set(paint);
      else {
        const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        color.set(paint(a.clone().add(b).add(c).divideScalar(3), n));
      }
      for (let j = i; j < i + 3; j++) {
        out.p.push(p.getX(j), p.getY(j), p.getZ(j));
        out.c.push(color.r, color.g, color.b);
        const plain = cell === 'white', u = plain ? 0.5 : flip ? 1 - uv.getX(j) : uv.getX(j), v = plain ? 0.5 : uv.getY(j);
        out.uv.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
        out.b.push(index);
      }
    }
  }
  body(bone: string, g: THREE.BufferGeometry, paint: Paint): void { this.add('body', bone, g, paint); }
  glow(bone: string, g: THREE.BufferGeometry, paint: Paint): void { this.add('glow', bone, g, paint); }
  glass(bone: string, g: THREE.BufferGeometry, paint: Paint): void { this.add('glass', bone, g, paint); }
  /** An inked picture facing +Z, turned by yaw then pitch. */
  decal(layer: Layer, bone: string, cell: Cell, at: V3, w: number, h: number, yaw = 0, pitch = 0, roll = 0, flip = false, tint = '#ffffff'): void {
    this.add(layer, bone, place(new THREE.PlaneGeometry(w, h), at, [pitch, yaw, roll]), tint, cell, flip);
  }
  /**
   * A pair of eyes and a mouth, in five expressions. `at` is the middle of the face; the pair is spread by
   * `gap` and wrapped round the head by `yaw`. Everything glows, so eyes are the first thing you see at night.
   */
  face(id: string, parent: string, at: V3, o: FaceOptions): void {
    this.faces.push(id);
    this.bone(id, parent, ...at);
    const [x, y, z] = at, { size, gap, yaw = 0.35, back = 0.08, pitch = 0 } = o, mouthSize = o.mouthSize ?? size * 1.4;
    const eyes: Record<Expression, Cell> = { idle: o.idle, pin: o.pin ?? 'pin', dizzy: 'dizzy', cross: 'cross', shut: 'shut' };
    for (const k of EXPRESSIONS) {
      const bone = this.bone(`${id}:${k}`, id, ...at);
      for (const s of o.one ? [0] : [-1, 1]) this.decal('glow', bone, eyes[k], [x + s * gap, y, z - Math.abs(s) * back], size, size, s * yaw, pitch, 0, s < 0);
      const mouth = k === 'pin' ? o.angry ?? o.mouth : k === 'dizzy' && o.mouth ? 'm-squiggle' : o.mouth;
      if (mouth) this.decal('glow', bone, mouth, [x, y - (o.mouthY ?? size * 0.75), z + (o.mouthZ ?? 0.02)], mouthSize, mouthSize * 0.58, 0, pitch);
    }
  }
  finish(): Blueprint {
    const layers: Blueprint['layers'] = {};
    for (const layer of ['body', 'glow', 'glass'] as const) {
      const d = this.data[layer], n = d.b.length;
      if (!n) continue;
      const g = new THREE.BufferGeometry(), skin = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
      d.b.forEach((b, i) => { skin[i * 4] = b; weight[i * 4] = 255; });
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
      layers[layer] = g;
    }
    return { bones: this.bones, layers, faces: this.faces, hat: this.hat };
  }
}

// ---------- Shapes ----------

const euler = new THREE.Euler(), matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion();
export function place(g: THREE.BufferGeometry, at: V3, rotation: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]): THREE.BufferGeometry {
  matrix.compose(new THREE.Vector3(...at), quaternion.setFromEuler(euler.set(rotation[0], rotation[1], rotation[2], 'YXZ')), new THREE.Vector3(...scale));
  return g.applyMatrix4(matrix);
}
/** Push corners about, the same way wherever they're shared. */
export function rough(g: THREE.BufferGeometry, amount: number, seed = 1): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 50) * 7 + Math.round(y * 50) * 131 + Math.round(z * 50) * 1713;
    p.setXYZ(i, x + (hash(seed, k) - 0.5) * amount, y + (hash(seed + 1, k) - 0.5) * amount, z + (hash(seed + 2, k) - 0.5) * amount);
  }
  return g;
}
/** A faceted lump. */
export const blob = (at: V3, size: V3, detail = 1, rotation?: V3): THREE.BufferGeometry => place(new THREE.IcosahedronGeometry(1, detail), at, rotation, size);
export const box = (at: V3, size: V3, rotation?: V3): THREE.BufferGeometry => place(new THREE.BoxGeometry(...size), at, rotation);
/** A tapered rod between two points. */
export function limb(a: V3, b: V3, r1: number, r2 = r1, sides = 5): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r2, r1, d.length(), sides, 1);
  quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return g.applyMatrix4(matrix.compose(from.add(to).multiplyScalar(0.5), quaternion, new THREE.Vector3(1, 1, 1)));
}
/** A turned profile of [radius, height] pairs about Y. */
export const lathe = (profile: readonly (readonly [number, number])[], sides: number): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
/** A flat sheet in XY from an outline, for fins. */
export const sheet = (outline: readonly (readonly [number, number])[]): THREE.BufferGeometry => new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
/** A ring of cloth whose hem hangs in points. */
export function frill(r1: number, y1: number, r2: number, y2: number, points: number, drop: number): THREE.BufferGeometry {
  const v: number[] = [], at = (r: number, y: number, a: number) => [Math.sin(a) * r, y, Math.cos(a) * r];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2, b = ((i + 1) / points) * Math.PI * 2, m = (a + b) / 2;
    v.push(...at(r1, y1, a), ...at(r2, y2, a), ...at(r1, y1, b), ...at(r1, y1, b), ...at(r2, y2, a), ...at(r2, y2, b), ...at(r2, y2, a), ...at(r2 * 1.02, y2 - drop, m), ...at(r2, y2, b));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}

// ---------- Living copies ----------

interface Uniforms { uFlash: { value: number }; uFade: { value: number }; uDark: { value: number }; uTint: { value: THREE.Vector4 } }
/** Adds a white flash, a dithered fade, darkening and an elite's tint. */
function alive<T extends THREE.Material>(material: T, key: string, uniforms: Uniforms): T {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash, uFade, uDark; uniform vec4 uTint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (uFade < 0.99) {
    vec2 q = mod(floor(gl_FragCoord.xy), 4.0);
    if (fract(dot(q, vec2(0.5, 0.3125)) + 0.03125) > uFade) discard;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb * (0.3 + dot(diffuseColor.rgb, vec3(0.5))), uTint.a * ${key === 'creature-glow' ? '0.55' : '1.0'}) * uDark;`)
      .replace(/\}\s*$/, '  gl_FragColor = mix(gl_FragColor, vec4(1.0, 0.95, 0.86, 0.0), uFlash);\n}');
  };
  material.customProgramCacheKey = () => key;
  return material;
}

const GLASS = 0.14;
export class Rig {
  readonly group = new THREE.Group();
  readonly uniforms: Uniforms = { uFlash: { value: 0 }, uFade: { value: 1 }, uDark: { value: 1 }, uTint: { value: new THREE.Vector4() } };
  kind: EnemyKind | null = null;
  hat: THREE.Mesh | null = null;
  private bones = new Map<string, THREE.Bone>();
  private skeleton: THREE.Skeleton;
  private materials: THREE.Material[] = [];
  private glassMaterial: THREE.Material | null = null;

  constructor(readonly blueprint: Blueprint) {
    const bones = blueprint.bones.map(() => new THREE.Bone());
    blueprint.bones.forEach((d, i) => {
      const parent = blueprint.bones[d.parent]?.at ?? [0, 0, 0], b = bones[i]!;
      b.position.set(d.at[0] - parent[0], d.at[1] - parent[1], d.at[2] - parent[2]);
      b.userData.rest = b.position.clone();
      b.rotation.order = 'YXZ';
      this.bones.set(d.name, b);
      (bones[d.parent] ?? this.group).add(b);
    });
    this.skeleton = new THREE.Skeleton(bones, blueprint.bones.map((d) => new THREE.Matrix4().makeTranslation(-d.at[0], -d.at[1], -d.at[2])));
    this.group.rotation.order = 'YXZ';
    const shared = { vertexColors: true, side: THREE.DoubleSide }, cut = { ...shared, map: atlas(), alphaTest: 0.5 };
    for (const layer of ['body', 'glow', 'glass'] as const) {
      const geometry = blueprint.layers[layer];
      if (!geometry) continue;
      const material: THREE.Material = layer === 'glass' ? (this.glassMaterial = glow('#ffffff', { ...shared, transparent: true, opacity: GLASS, side: THREE.FrontSide }))
        : layer === 'glow' ? alive(glow('#ffffff', cut), 'creature-glow', this.uniforms)
        : alive(flatOwn('#ffffff', cut), 'creature-body', this.uniforms);
      this.materials.push(material);
      const mesh = new THREE.SkinnedMesh(geometry, material);
      mesh.frustumCulled = false; // Creatures culls whole rigs
      mesh.bind(this.skeleton, new THREE.Matrix4());
      if (layer === 'glass') mesh.renderOrder = 3;
      this.group.add(mesh);
    }
  }
  bone(name: string): THREE.Bone { return this.bones.get(name)!; }
  /** Back to the modelled pose. */
  reset(): void {
    for (const b of this.bones.values()) {
      b.position.copy(b.userData.rest as THREE.Vector3);
      b.rotation.set(0, 0, 0);
      b.scale.set(1, 1, 1);
    }
  }
  turn(name: string, x: number, y = 0, z = 0): void { this.bone(name).rotation.set(x, y, z); }
  shift(name: string, x: number, y: number, z: number): void {
    const p = this.bone(name).position;
    p.set(p.x + x, p.y + y, p.z + z);
  }
  size(name: string, x: number, y = x, z = x): void { this.bone(name).scale.set(x, y, z); }
  express(which: Expression | null): void {
    for (const id of this.blueprint.faces) for (const k of EXPRESSIONS) this.size(`${id}:${k}`, k === which ? 1 : 0);
  }
  fade(value: number): void {
    this.uniforms.uFade.value = value;
    if (this.glassMaterial) this.glassMaterial.opacity = GLASS * value;
  }
  dispose(): void {
    this.skeleton.dispose();
    for (const m of this.materials) m.dispose();
  }
}
