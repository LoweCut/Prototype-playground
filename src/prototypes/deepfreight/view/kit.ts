/**
 * Shared look: chunky facets, almost no shading, cream for white and navy for black, inked 2D faces.
 * Everything in the scene uses these materials, because the frame's alpha channel carries light: 1 means
 * "tint me with the hour", 0 means "glows, leave me alone", and lamps lower it around themselves.
 */
import * as THREE from 'three';

export const INK = '#050b15', NAVY = '#101c31', CREAM = '#ffeed5';

const MAX_LIGHTS = 10;
/** Lamps for this frame. `begin()` empties it; anything may `add()` until the frame is drawn. */
export const lights = {
  data: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()),
  count: { value: 0 },
  begin(): void {
    this.count.value = 0;
    for (const v of this.data) v.set(0, 0, 0.001, 0);
  },
  /** Radius in metres, strength 0-1. Add the most important first; extras are dropped. */
  add(x: number, z: number, radius: number, strength = 1): void {
    if (this.count.value < MAX_LIGHTS) this.data[this.count.value++]!.set(x, z, Math.max(radius, 0.001), strength);
  },
};
const lightUniform = { value: lights.data };
export const LIGHT_GLSL = `
uniform vec4 uLights[${MAX_LIGHTS}];
/* How much of the hour's tint is left here, in chunky steps. */
float tintLeft(vec2 p) {
  float lit = 0.0;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    float d = distance(p, uLights[i].xy) / uLights[i].z;
    lit = max(lit, uLights[i].w * (1.0 - smoothstep(0.35, 1.0, d)));
  }
  return max(1.0 - floor(lit * 5.0 + 0.5) / 5.0, 0.05); // 0 is kept for things that glow
}`;

/** Make any built-in material obey the lamps. Custom ShaderMaterials include LIGHT_GLSL, use `lightUniforms`, and write alpha = tintLeft(worldXZ). */
export const lightUniforms = { uLights: lightUniform };
export function litByLamps<T extends THREE.Material>(material: T): T {
  if (material.transparent) return material;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLights = lightUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLampPos;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  vec4 lampPos = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    lampPos = instanceMatrix * lampPos;
  #endif
  vLampPos = (modelMatrix * lampPos).xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vLampPos;\n${LIGHT_GLSL}`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = tintLeft(vLampPos);');
  };
  material.customProgramCacheKey = () => 'lamp';
  return material;
}

const flats = new Map<string, THREE.MeshLambertMaterial>();
/** The default for every solid. Shared and cached, so don't mutate it: use `flatOwn` for something that flashes. */
export function flat(color: string): THREE.MeshLambertMaterial {
  let m = flats.get(color);
  if (!m) flats.set(color, (m = flatOwn(color)));
  return m;
}
export const flatOwn = (color: string, extra: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial =>
  litByLamps(new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }));
/** Vertex-coloured, for merged geometry. */
export const vertexFlat = (): THREE.MeshLambertMaterial => flatOwn('#ffffff', { vertexColors: true });

/** Ignores night, lamps and fog: eyes in the dark, lanterns, danger. */
export function glow(color: string, extra: THREE.MeshBasicMaterialParameters = {}): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, fog: false, ...extra });
  if (extra.transparent) {
    // Blend the colour as usual, and take the tint off by as much as we cover.
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    m.depthWrite = extra.depthWrite ?? false;
    return m;
  }
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = 0.0;');
  };
  m.customProgramCacheKey = () => 'glow';
  return m;
}

/** Draw a pixel texture. No smoothing, no mipmaps. */
export function pixels(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  draw(c);
  return pixelTexture(canvas);
}
export function pixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Cut-out decal or sprite material: faces, fish, signs. `glowing` ignores the night. */
export function decal(map: THREE.Texture, glowing = false): THREE.MeshBasicMaterial {
  const options = { map, alphaTest: 0.5, side: THREE.DoubleSide } as const;
  return glowing ? glow('#ffffff', options) : litByLamps(new THREE.MeshBasicMaterial(options));
}

let shadowMap: THREE.Texture | undefined;
/** A soft dark blob to lay on water or deck. Diameter in metres. */
export function blobShadow(size: number): THREE.Mesh {
  shadowMap ??= pixels(32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 3, 16, 16, 16);
    g.addColorStop(0, 'rgba(16,28,49,.4)'); g.addColorStop(1, 'rgba(16,28,49,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  mesh.renderOrder = 2;
  return mesh;
}

/** Free geometry and materials that aren't in the shared cache. */
export function disposeTree(root: THREE.Object3D): void {
  const shared = new Set<THREE.Material>(flats.values());
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    for (const m of [mesh.material].flat()) if (m && !shared.has(m)) m.dispose();
  });
}
/** Deterministic noise for building things: 0-1 from an integer seed and an index. */
export function hash(seed: number, i: number): number {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Time in 12 fps steps, for snappy toon poses. Positions still move every frame. */
export const stepped = (t: number, fps = 12): number => Math.floor(t * fps) / fps;
