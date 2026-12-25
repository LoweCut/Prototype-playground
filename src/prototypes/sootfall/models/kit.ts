/**
 * Shared look for every model: few triangles, faceted scenery, smooth creatures with
 * crisp edges (see smooth.ts), tiny hand-drawn textures with hard
 * pixels, warm ember light against cold dusk. Models stay cheap by baking vertex colours and
 * merging, so a whole creature is only a handful of draw calls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shaded } from './smooth';

/** The whole prototype uses these. Keep to them, or mix between them. */
export const PAL = {
  void: 0x15121c, dusk: 0x2a2436, slate: 0x4a4458, ash: 0x8d8797, snow: 0xc9c2c4,
  soot: 0x1c1820, smoke: 0x3b3442, ember: 0xff9a3d, flame: 0xffd27a, coal: 0xc4431f,
  brass: 0xb98a3e, brassDark: 0x6e4d25, copper: 0xa85a38, tin: 0x9aa0a3, iron: 0x4c5056,
  china: 0xd9d2c0, chinaBlue: 0x4e6e8e, wood: 0x6d4a34, woodDark: 0x402b23, straw: 0xb59a5e,
  moss: 0x5d6b41, leaf: 0x7b7a3a, plum: 0x5b3350, rust: 0x8a4427, wax: 0xe3cf9a, rose: 0xb5606a,
  teal: 0x3f7672, paper: 0xd8c9a6,
} as const;

/** Vertex shared uniforms: white hit flash per model. */
export interface FlashMaterial extends THREE.MeshLambertMaterial { userData: { flash: { value: number } } }

/** Standard lit, vertex-coloured material: faceted unless `smooth`, which uses each part's own normals. Give each character its own so it can flash. */
export function matte({ smooth = false, ...options }: { smooth?: boolean; map?: THREE.Texture; emissive?: number; emissiveIntensity?: number; side?: THREE.Side } = {}): FlashMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !smooth, ...options }) as unknown as FlashMaterial;
  const flash = { value: 0 };
  material.userData.flash = flash;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = flash;
    shader.fragmentShader = `uniform float uFlash;\n${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      'outgoingLight = mix(outgoingLight, vec3(1.0, 0.95, 0.86), uFlash);\n#include <opaque_fragment>',
    );
  };
  return material;
}

/** Unlit and vertex-coloured: embers, eyes, flames, windows. */
export function glow(options: { map?: THREE.Texture; transparent?: boolean; opacity?: number } = {}): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors: true, ...options });
}

/** Paint a geometry one colour, optionally darker towards its base (cheap ambient occlusion). */
export function paint(geometry: THREE.BufferGeometry, colour: number, shade = 0.25): THREE.BufferGeometry {
  const g = shaded(geometry);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const position = g.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  const c = new THREE.Color(colour);
  for (let i = 0; i < position.count; i++) {
    const up = max.y > min.y ? (position.getY(i) - min.y) / (max.y - min.y) : 1;
    const k = 1 - shade * (1 - up);
    colours[i * 3] = c.r * k;
    colours[i * 3 + 1] = c.g * k;
    colours[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}

export interface Placement { at?: [number, number, number]; turn?: [number, number, number]; scale?: number | [number, number, number] }

/** Bake a transform into a geometry. */
export function place(geometry: THREE.BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Placement): THREE.BufferGeometry {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return geometry.applyMatrix4(
    new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), s),
  );
}

/** Colour + place in one go: `part(new THREE.BoxGeometry(1, 1, 1), PAL.tin, { at: [0, 1, 0] })`. */
export function part(geometry: THREE.BufferGeometry, colour: number, placement: Placement = {}, shade?: number): THREE.BufferGeometry {
  return place(paint(geometry, colour, shade), placement);
}

/** Merge parts (all made with `part`/`paint`) into one mesh. */
export function build(parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(flat, false);
  if (!merged) throw new Error('Parts have different attributes');
  return new THREE.Mesh(merged, material);
}

/** A small texture drawn with canvas calls, shown with hard pixels. */
export function pixels(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Small, fast, repeatable random numbers. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Frame-rate independent smoothing: move `from` towards `to` with time constant `tau`. */
export const ease = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));
export function easeAngle(from: number, to: number, dt: number, tau: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * (1 - Math.exp(-dt / tau));
}

/** A springy value for things that lag behind: tails, plumes, lids, straps. */
export class Spring {
  velocity = 0;
  constructor(public value = 0, private stiffness = 160, private damping = 14) {}
  step(goal: number, dt: number): number {
    for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.velocity += ((goal - this.value) * this.stiffness - this.velocity * this.damping) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

/** Free every geometry, material and texture under a node. */
export function dispose(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    mesh.geometry?.dispose();
    for (const m of mesh.material ? [mesh.material].flat() : []) {
      (m as THREE.MeshLambertMaterial).map?.dispose();
      m.dispose();
    }
  });
}
