/** Shared look: every mesh in the scene uses these materials, so fog, light and ink agree. */
import * as THREE from 'three';
import { inked } from './ink';

/** Palettes and fog per area live in `view/world/`. These are the character colours that recur. */
export const INK = '#17141f';

const cache = new Map<string, THREE.Material>();
interface Look { map?: THREE.Texture; /** Ignores light, for eyes, lanterns and signs. */ glow?: boolean; side?: THREE.Side; transparent?: boolean; opacity?: number; vertexColors?: boolean; alphaTest?: number }

/** A faceted material in the ink look. Shared: don't change one after making it; clone it for flashes. */
export function matte(color: THREE.ColorRepresentation, look: Look = {}): THREE.Material {
  const key = [new THREE.Color(color).getHexString(), look.map?.uuid, look.glow, look.side, look.transparent, look.opacity, look.vertexColors, look.alphaTest].join();
  let material = cache.get(key);
  if (!material) {
    const { glow, ...rest } = look;
    const params = { color, ...rest };
    material = glow ? new THREE.MeshBasicMaterial(params) : inked({ ...params, flatShading: true });
    cache.set(key, material);
  }
  return material;
}

/** A texture painted on a canvas. Draw with strokes and fills, big enough to stay sharp up close. */
export function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Free everything `matte` made. Call once, when the prototype closes. */
export function disposeLook(): void {
  for (const material of cache.values()) material.dispose();
  cache.clear();
}
