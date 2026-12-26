/** Textures, materials and the merging builder the scenery is made with. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint } from '../style';

export type Surface = 'plain' | 'glow' | 'concrete' | 'earth' | 'tiles' | 'planks';

/** A repeatable 0-1 stream, so the mountain is the same every visit. */
export function seeded(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Grey multipliers for vertex colour: mostly near white, so the palette stays with the vertices. */
function grain(seed: number, draw: (c: CanvasRenderingContext2D, grey: (v: number, x: number, y: number, w?: number, h?: number) => void, rand: () => number) => void): THREE.CanvasTexture {
  const rand = seeded(seed);
  return paint(64, 64, (c) => {
    const grey = (v: number, x: number, y: number, w = 1, h = 1): void => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, y, w, h); };
    grey(240, 0, 0, 64, 64);
    draw(c, grey, rand);
  }, true);
}

const textures = {
  concrete: () => grain(11, (c, grey, r) => {
    for (let i = 0; i < 500; i++) grey(222 + Math.floor(r() * 34), Math.floor(r() * 64), Math.floor(r() * 64), 2, 2);
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(60,55,50,0.10)'; c.fillRect(Math.floor(r() * 60), Math.floor(r() * 30), 2 + Math.floor(r() * 5), 10 + Math.floor(r() * 34)); }
    grey(190, 0, 0, 64, 1); grey(196, 0, 32, 64, 1); grey(206, 20, 8); grey(206, 52, 40);
  }),
  earth: () => grain(23, (_c, grey, r) => {
    for (let i = 0; i < 260; i++) grey(190 + Math.floor(r() * 66), Math.floor(r() * 62), Math.floor(r() * 62), 1 + Math.floor(r() * 4), 1 + Math.floor(r() * 3));
  }),
  tiles: () => grain(37, (_c, grey, r) => {
    for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) {
      const x = i * 22 + (row % 2) * 11, v = 218 + Math.floor(r() * 36);
      grey(v, x % 64, row * 16, 22, 16);
      grey(178, x % 64, row * 16, 1, 16);
    }
    for (let row = 0; row < 4; row++) grey(178, 0, row * 16, 64, 1);
    for (let i = 0; i < 120; i++) grey(206, Math.floor(r() * 64), Math.floor(r() * 64));
  }),
  planks: () => grain(41, (_c, grey, r) => {
    for (let i = 0; i < 8; i++) { grey(200 + Math.floor(r() * 50), i * 8, 0, 8, 64); grey(150, i * 8, 0, 1, 64); }
    for (let i = 0; i < 80; i++) grey(188, Math.floor(r() * 64), Math.floor(r() * 64), 1, 3 + Math.floor(r() * 8));
  }),
};

/** Shared by every scenery shader: seconds (frozen under reduced motion) for sway and drift. */
export const clock = { value: 0 };

/** Dreamcast wobble: clip positions snap to a coarse grid. */
const SNAP = 'gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(240.0, 135.0) + 0.5) / vec2(240.0, 135.0) * gl_Position.w;';

/** Where the hero stands, so that whatever comes between her and the camera can thin out. */
export const sight = { value: new THREE.Vector3(0, -1000, 0) };

export function wobble<T extends THREE.Material>(material: T, sway = 0): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uClock = clock;
    let vs = shader.vertexShader;
    if (sway) vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float high = max(0.0, position.y) / 12.0;
      float phase = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.43;
      transformed.x += sin(uClock * 0.8 + phase) * high * high * ${sway.toFixed(2)};
      transformed.z += cos(uClock * 0.63 + phase) * high * high * ${(sway * 0.6).toFixed(2)};
      #endif`);
    shader.uniforms.uSight = sight;
    shader.vertexShader = `uniform float uClock;\nvarying vec3 vAt;\n${vs.replace('#include <project_vertex>', `#include <project_vertex>\n${SNAP}
      vec4 at = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      at = instanceMatrix * at;
      #endif
      vAt = (modelMatrix * at).xyz;`)}`;
    // Poles, trunks and pillars on the line to her are dithered away. Only above her shins, so floors stay.
    shader.fragmentShader = `uniform vec3 uSight;\nvarying vec3 vAt;\n${shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      {
        vec3 to = uSight + vec3(0.0, 1.0, 0.0) - cameraPosition;
        float t = dot(vAt - cameraPosition, to) / dot(to, to);
        if (t > 0.0 && t < 0.92 && vAt.y > uSight.y + 0.5) {
          float off = length(vAt - cameraPosition - to * t);
          if (off < 1.3 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058)))) < 0.85 * smoothstep(1.3, 0.8, off)) discard;
        }
      }`)}`;
  };
  material.customProgramCacheKey = () => `bell-${sway}`;
  return material;
}

export class Kit {
  private surfaces = new Map<Surface, THREE.Material>();
  private owned: { dispose(): void }[] = [];

  own<T extends { dispose(): void }>(thing: T): T { this.owned.push(thing); return thing; }

  material(surface: Surface): THREE.Material {
    let m = this.surfaces.get(surface);
    if (!m) {
      if (surface === 'glow') m = new THREE.MeshBasicMaterial({ vertexColors: true });
      else {
        const map = surface === 'plain' ? null : this.own(textures[surface]());
        m = new THREE.MeshLambertMaterial({ vertexColors: true, map, flatShading: true, side: THREE.DoubleSide });
      }
      this.surfaces.set(surface, this.own(wobble(m)));
    }
    return m;
  }

  dispose(): void {
    for (const thing of this.owned) thing.dispose();
    this.owned = [];
    this.surfaces.clear();
  }
}

export interface Put {
  x?: number; y?: number; z?: number;
  rx?: number; ry?: number; rz?: number;
  sx?: number; sy?: number; sz?: number;
  /** Fake occlusion: darkens towards this world height, fading out over `fade` metres above it. */
  ground?: number; fade?: number;
}

const colour = new THREE.Color(), matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler(), pos = new THREE.Vector3(), scale = new THREE.Vector3();

/** Collects coloured shapes, then merges them into one mesh per surface. */
export class Builder {
  private lists = new Map<Surface, THREE.BufferGeometry[]>();

  /** Takes over `shape` (don't reuse it). */
  add(surface: Surface, shape: THREE.BufferGeometry, color: THREE.ColorRepresentation, put: Put = {}): void {
    const g = shape.index ? shape.toNonIndexed() : shape;
    if (g !== shape) shape.dispose();
    euler.set(put.rx ?? 0, put.ry ?? 0, put.rz ?? 0, 'YXZ');
    matrix.compose(pos.set(put.x ?? 0, put.y ?? 0, put.z ?? 0), quat.setFromEuler(euler), scale.set(put.sx ?? 1, put.sy ?? 1, put.sz ?? 1));
    g.applyMatrix4(matrix);
    g.computeVertexNormals();
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const colors = new Float32Array(p.count * 3), uvs = new Float32Array(p.count * 2);
    colour.set(color);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let shade = 1;
      if (put.ground !== undefined) shade = 0.42 + 0.58 * Math.min(1, Math.max(0, (y - put.ground) / (put.fade ?? 1.6)));
      colors[i * 3] = colour.r * shade;
      colors[i * 3 + 1] = colour.g * shade;
      colors[i * 3 + 2] = colour.b * shade;
      // World-space planar mapping, a tile every 3 m.
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      uvs[i * 2] = (ax > ay && ax > az ? z : x) / 3;
      uvs[i * 2 + 1] = (ay >= ax && ay >= az ? z : y) / 3;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    let list = this.lists.get(surface);
    if (!list) this.lists.set(surface, (list = []));
    list.push(g);
  }

  box(surface: Surface, color: THREE.ColorRepresentation, w: number, h: number, d: number, put: Put = {}): void {
    this.add(surface, new THREE.BoxGeometry(w, h, d), color, put);
  }
  cyl(surface: Surface, color: THREE.ColorRepresentation, top: number, bottom: number, h: number, sides: number, put: Put = {}): void {
    this.add(surface, new THREE.CylinderGeometry(top, bottom, h, sides), color, put);
  }
  ball(surface: Surface, color: THREE.ColorRepresentation, r: number, detail: number, put: Put = {}): void {
    this.add(surface, new THREE.IcosahedronGeometry(r, detail), color, put);
  }

  build(kit: Kit, into: THREE.Object3D): void {
    for (const [surface, list] of this.lists) {
      const merged = mergeGeometries(list);
      for (const g of list) g.dispose();
      const mesh = new THREE.Mesh(kit.own(merged), kit.material(surface));
      mesh.matrixAutoUpdate = false;
      into.add(mesh);
    }
    this.lists.clear();
  }
}
