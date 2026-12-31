/** The one look everything shares: small nearest-filtered textures, flat light, vertices that snap. */
import * as THREE from 'three';

export const lofi = { /** Render size in pixels, kept up to date by the renderer. */ size: { value: new THREE.Vector2(320, 240) } };

type Pattern = 'plain' | 'speckle' | 'weave' | 'plank' | 'rust' | 'chitin' | 'paper' | 'moss' | 'brick' | 'snow' | 'fur';
const textures = new Map<string, THREE.CanvasTexture>();
const materials = new Map<string, THREE.MeshLambertMaterial>();

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}
/** A 32px greyscale-ish pattern; the material colour tints it. */
function texture(pattern: Pattern): THREE.CanvasTexture {
  const known = textures.get(pattern);
  if (known) return known;
  const S = 32, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, r = rng(pattern.length * 7919 + pattern.charCodeAt(0));
  const image = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0.86 + (r() - 0.5) * 0.14;
    if (pattern === 'speckle') v -= r() < 0.12 ? 0.25 : 0;
    if (pattern === 'weave') v -= ((x >> 1) + (y >> 1)) % 2 ? 0.16 : 0;
    if (pattern === 'plank') v -= x % 8 === 0 ? 0.4 : (r() < 0.1 ? 0.15 : 0) + ((x >> 3) % 2) * 0.07;
    if (pattern === 'rust') v -= Math.sin(x * 0.7) * Math.sin(y * 0.4 + x * 0.2) > 0.35 ? 0.28 : 0;
    if (pattern === 'chitin') v += y % 8 === 0 ? -0.35 : y % 8 === 1 ? 0.14 : 0;
    if (pattern === 'paper') v += y % 6 === 5 && x > 3 && x < 28 && r() < 0.75 ? -0.2 : 0.06;
    if (pattern === 'moss') v -= r() * 0.35;
    if (pattern === 'brick') v -= y % 8 === 0 || (x + ((y >> 3) % 2) * 8) % 16 === 0 ? 0.35 : 0;
    if (pattern === 'snow') v = 0.94 + (r() - 0.5) * 0.08;
    if (pattern === 'fur') v -= (x * 5 + ((y / 3) | 0) * 7) % 5 < 2 ? 0.18 : 0;
    const p = (y * S + x) * 4, b = Math.max(0, Math.min(255, v * 255));
    image.data[p] = image.data[p + 1] = image.data[p + 2] = b;
    image.data[p + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(pattern, t);
  return t;
}
export interface MatOptions { glow?: number; opacity?: number; double?: boolean; vertexColors?: boolean }
/** Shared and cached: never dispose or change one. `.clone()` loses the snap; use `own()` instead. */
export function mat(color: number, pattern: Pattern = 'plain', options: MatOptions = {}): THREE.MeshLambertMaterial {
  const key = `${color}|${pattern}|${JSON.stringify(options)}`;
  let m = materials.get(key);
  if (!m) materials.set(key, (m = own(color, pattern, options)));
  return m;
}
/** A private material: the caller may animate it and must dispose it. */
export function own(color: number, pattern: Pattern = 'plain', o: MatOptions = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({
    color, map: texture(pattern), flatShading: true, vertexColors: o.vertexColors ?? false,
    emissive: o.glow ? color : 0, emissiveIntensity: o.glow ?? 0,
    transparent: o.opacity !== undefined, opacity: o.opacity ?? 1,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uLofi = lofi.size;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uLofi;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (gl_Position.w > 0.0) { vec2 s = uLofi * 0.5;
          gl_Position.xy = floor(gl_Position.xy / gl_Position.w * s + 0.5) / s * gl_Position.w; }`);
  };
  m.customProgramCacheKey = () => 'murkpost-lofi';
  return m;
}
/** Frees every shared texture and material when the prototype closes. */
export function disposeLofi(): void {
  for (const m of materials.values()) m.dispose();
  for (const t of textures.values()) t.dispose();
  materials.clear();
  textures.clear();
}
export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}
