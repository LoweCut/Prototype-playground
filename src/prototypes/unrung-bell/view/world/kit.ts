/** Textures, materials and the merging builder the scenery is made with. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inkShader } from '../ink';
import { paint } from '../style';

export type Surface = 'plain' | 'glow' | 'lava' | 'concrete' | 'earth' | 'tiles' | 'planks';

/** A repeatable 0-1 stream, so the underworld is the same every visit. */
export function seeded(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Brush and ink over white, 256 px a tile (3 m): multiplied into vertex colour, so the palette stays with the shapes. */
function grain(seed: number, draw: (c: CanvasRenderingContext2D, rand: () => number, stroke: (x: number, y: number, dx: number, dy: number, width: number, dark: number) => void) => void): THREE.CanvasTexture {
  const rand = seeded(seed);
  return paint(256, 256, (c) => {
    c.fillStyle = '#f4f4f4';
    c.fillRect(0, 0, 256, 256);
    // A tapering brush stroke, repeated across the edges so the tile never shows.
    draw(c, rand, (x, y, dx, dy, width, dark) => {
      c.fillStyle = `rgba(12,8,24,${dark})`;
      const len = Math.hypot(dx, dy) || 1, nx = (-dy / len) * width / 2, ny = (dx / len) * width / 2, bend = (rand() - 0.5) * len * 0.25;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        const px = x + ox, py = y + oy, mx = px + dx / 2 - (dy / len) * bend, my = py + dy / 2 + (dx / len) * bend;
        c.beginPath();
        c.moveTo(px, py);
        c.quadraticCurveTo(mx + nx, my + ny, px + dx, py + dy);
        c.quadraticCurveTo(mx - nx, my - ny, px, py);
        c.fill();
      }
    });
  }, true);
}

const textures = {
  concrete: () => grain(11, (_c, r, stroke) => {
    for (let i = 0; i < 16; i++) stroke(r() * 256, r() * 256, (r() - 0.5) * 30, 40 + r() * 80, 10 + r() * 16, 0.1);
    for (let i = 0; i < 12; i++) stroke(r() * 256, r() * 256, (r() - 0.5) * 60, (r() - 0.5) * 60, 2 + r() * 3, 0.6);
    for (let i = 0; i < 6; i++) { const x = r() * 256, y = r() * 256; for (let k = 0; k < 4; k++) stroke(x + k * 7, y, -12, 22, 2.5, 0.4); }
  }),
  earth: () => grain(23, (_c, r, stroke) => {
    for (let i = 0; i < 26; i++) stroke(r() * 256, r() * 256, 30 + r() * 60, (r() - 0.5) * 20, 8 + r() * 14, 0.1);
    for (let i = 0; i < 22; i++) stroke(r() * 256, r() * 256, 10 + r() * 24, (r() - 0.5) * 14, 2 + r() * 3, 0.4);
  }),
  tiles: () => grain(37, (c, r, stroke) => {
    // Big flagstones with uneven inked joints.
    for (let row = 0; row < 2; row++) for (let i = 0; i < 2; i++) {
      c.fillStyle = `rgba(12,8,24,${(r() * 0.12).toFixed(3)})`;
      c.fillRect((i * 128 + row * 64) % 256, row * 128, 128, 128);
      stroke((i * 128 + row * 64) % 256, row * 128, 0, 128, 5, 0.75);
      stroke((i * 128 + row * 64) % 256, row * 128 + 1, 128, 0, 5, 0.75);
    }
    for (let i = 0; i < 9; i++) stroke(r() * 256, r() * 256, (r() - 0.5) * 70, (r() - 0.5) * 70, 2 + r() * 2, 0.55);
    for (let i = 0; i < 10; i++) stroke(r() * 256, r() * 256, 30, 26, 10, 0.08);
  }),
  planks: () => grain(41, (_c, r, stroke) => {
    for (let i = 0; i < 8; i++) { stroke(i * 32, 0, 0, 256, 4, 0.7); stroke(i * 32 + 4, 0, 0, 256, 7, 0.2); }
    for (let i = 0; i < 24; i++) stroke(r() * 256, r() * 256, (r() - 0.5) * 5, 30 + r() * 60, 2 + r() * 2, 0.35);
  }),
};

/** Shared by every scenery shader: seconds (frozen under reduced motion) for sway and drift. */
export const clock = { value: 0 };

/** Where the hero stands, so that whatever comes between her and the camera can thin out. */
export const sight = { value: new THREE.Vector3(0, -1000, 0) };

/** The ink look for scenery, with sway for growing things. */
export function scenery<T extends THREE.Material>(material: T, sway = 0): T {
  material.onBeforeCompile = (shader) => {
    inkShader(shader);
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
    shader.vertexShader = `uniform float uClock;\nvarying vec3 vAt;\n${vs.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 at = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      at = instanceMatrix * at;
      #endif
      vAt = (modelMatrix * at).xyz;`)}`;
    // Whatever stands on the line to her is cut away with a clean edge, which the line pass then inks. Only
    // above her shins, so floors stay. Anything pressed against the lens goes too.
    shader.fragmentShader = `uniform vec3 uSight;\nvarying vec3 vAt;\n${shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vAt.y > uSight.y + 0.5) {
        vec3 to = uSight + vec3(0.0, 1.0, 0.0) - cameraPosition, from = vAt - cameraPosition;
        float t = dot(from, to) / dot(to, to);
        float ragged = 0.08 * sin(vAt.y * 7.0 + vAt.x * 3.0) + 0.05 * sin(vAt.y * 17.0 + vAt.z * 5.0);
        if ((t > -0.1 && t < 0.88 && length(from - to * t) < 0.95 + ragged) || dot(from, from) < 1.2) discard;
      }`)}`;
  };
  material.customProgramCacheKey = () => `scenery-${sway}`;
  return material;
}

/** Unlit falls of molten rock: bright tongues sliding down a sheet. Vertex colour gives the heat. */
function molten(): THREE.Material {
  const material = scenery(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    shader.fragmentShader = `uniform float uClock;\n${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        float across = (vAt.x + vAt.z) * 2.1;
        float run = vAt.y * 0.55 + uClock * 2.0;
        float tongue = sin(across + sin(run * 0.7) * 1.3) + sin(run * 1.9 + across * 0.6);
        diffuseColor.rgb *= 0.55 + 0.45 * step(-0.35, tongue) + 0.55 * step(1.15, tongue);
      }`)}`;
  };
  material.customProgramCacheKey = () => 'lava';
  return material;
}

export class Kit {
  private surfaces = new Map<Surface, THREE.Material>();
  private owned: { dispose(): void }[] = [];

  own<T extends { dispose(): void }>(thing: T): T { this.owned.push(thing); return thing; }

  material(surface: Surface): THREE.Material {
    let m = this.surfaces.get(surface);
    if (!m) {
      if (surface === 'lava') m = molten();
      else if (surface === 'glow') m = scenery(new THREE.MeshBasicMaterial({ vertexColors: true }));
      else {
        const map = surface === 'plain' ? null : this.own(textures[surface]());
        m = scenery(new THREE.MeshLambertMaterial({ vertexColors: true, map, flatShading: true, side: THREE.DoubleSide }));
      }
      this.surfaces.set(surface, this.own(m));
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
      mesh.castShadow = mesh.receiveShadow = surface !== 'glow' && surface !== 'lava';
      into.add(mesh);
    }
    this.lists.clear();
  }
}
