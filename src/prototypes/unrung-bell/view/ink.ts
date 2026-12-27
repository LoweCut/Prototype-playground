/**
 * The ink look, shared by everything lit: light falls in flat bands with hard edges, whatever it misses is one
 * tinted shade that sinks to near black, and a coloured rim cuts figures out of the dark.
 * Lines round shapes are drawn afterwards, from depth, in `render.ts`.
 */
import * as THREE from 'three';

/** Nearest lamps that light the scene. More can exist; the closest to the hero win. */
export const LAMPS = 4;

/** Set by the sky as the hero climbs, read by every inked material. */
export const ink = {
  /** What unlit surfaces are multiplied by: a deep, saturated colour, never grey. */
  uInkShade: { value: new THREE.Color(0x2a2140) },
  /** Rim light on figures. */
  uInkRim: { value: new THREE.Color(0x8fe0d0) },
  /** View space, radius in w. Refilled by `placeLamps`. */
  uInkLampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uInkLampTint: { value: Array.from({ length: LAMPS }, () => new THREE.Color(0)) },
};
/** The colour lines are drawn in. */
export const line = { value: new THREE.Color(0x07050c) };

/** A pool of coloured light: a brazier, a shrine, a glowing river mouth, a fire bead. */
export interface Lamp { at: THREE.Vector3; color: THREE.Color; radius: number; /** 0 is out. */ power: number }
const lamps = new Set<Lamp>();
export function addLamp(x: number, y: number, z: number, color: THREE.ColorRepresentation, radius: number, power = 1): Lamp {
  const lamp = { at: new THREE.Vector3(x, y, z), color: new THREE.Color(color), radius, power };
  lamps.add(lamp);
  return lamp;
}
export function dropLamp(lamp: Lamp): void { lamps.delete(lamp); }
export function clearLamps(): void { lamps.clear(); }

/** Once a frame, before drawing. `near` is where the action is. */
export function placeLamps(camera: THREE.Camera, near: THREE.Vector3Like): void {
  const best: { lamp: Lamp; d: number }[] = [];
  for (const lamp of lamps) {
    if (lamp.power <= 0) continue;
    const d = Math.hypot(lamp.at.x - near.x, lamp.at.y - near.y, lamp.at.z - near.z) - lamp.radius;
    if (d > 45) continue;
    best.push({ lamp, d });
  }
  best.sort((a, b) => a.d - b.d);
  for (let i = 0; i < LAMPS; i++) {
    const at = ink.uInkLampAt.value[i]!, tint = ink.uInkLampTint.value[i]!, hit = best[i];
    if (!hit) { at.set(0, 0, 0, 0); tint.setRGB(0, 0, 0); continue; }
    // The furthest one fades before it loses its place, so pools never pop.
    const next = best[LAMPS], hold = next ? Math.min(1, (next.d - hit.d) / 4) : 1;
    _at.copy(hit.lamp.at).applyMatrix4(camera.matrixWorldInverse);
    at.set(_at.x, _at.y, _at.z, hit.lamp.radius);
    tint.copy(hit.lamp.color).multiplyScalar(hit.lamp.power * hold);
  }
}
const _at = new THREE.Vector3();

const HEAD = `
uniform vec3 uInkShade, uInkRim; uniform vec4 uInkLampAt[${LAMPS}]; uniform vec3 uInkLampTint[${LAMPS}];
`;
const body = (rim: number): string => `
  vec3 inkLight = uInkShade;
  #if NUM_DIR_LIGHTS > 0
    vec3 inkSun = directionalLights[0].color;
    vec3 inkSeen = reflectedLight.directDiffuse * PI / max(diffuseColor.rgb * inkSun, vec3(1e-3));
    float inkK = max(inkSeen.r, max(inkSeen.g, inkSeen.b));
    float inkFacing = dot(normal, directionalLights[0].direction);
    inkLight += inkSun * (0.42 * smoothstep(0.05, 0.09, inkK) + 0.58 * smoothstep(0.44, 0.48, inkK));
    inkLight *= 1.0 - 0.6 * smoothstep(-0.34, -0.42, inkFacing);
  #endif
  for (int i = 0; i < ${LAMPS}; i++) {
    float radius = uInkLampAt[i].w;
    if (radius <= 0.0) continue;
    vec3 to = uInkLampAt[i].xyz + vViewPosition;
    float dist = length(to);
    float k = max(0.0, 1.0 - dist / radius) * (0.4 + 0.6 * max(0.0, dot(normal, to / dist)));
    inkLight += uInkLampTint[i] * (0.3 * smoothstep(0.1, 0.13, k) + 0.4 * smoothstep(0.3, 0.33, k) + 0.5 * smoothstep(0.55, 0.58, k));
  }
  vec3 outgoingLight = diffuseColor.rgb * inkLight + totalEmissiveRadiance;
  ${rim ? `{
    float inkEdge = 1.0 - abs(dot(normalize(vViewPosition), normal));
    float up = 0.5 + 0.5 * normal.y;
    outgoingLight += uInkRim * (0.35 + 0.65 * diffuseColor.rgb) * smoothstep(0.6, 0.66, inkEdge * (0.62 + 0.5 * up)) * ${rim.toFixed(2)};
  }` : ''}`;
const LIT = 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';

/** Call from the `onBeforeCompile` of any MeshLambertMaterial. `rim` 0-1: figures want 1, scenery 0. */
export function inkShader(shader: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }, rim = 0): void {
  Object.assign(shader.uniforms, ink);
  shader.fragmentShader = HEAD + shader.fragmentShader.replace(LIT, body(rim));
}

/** A lit material in the ink look. If you need your own shader edits as well, pass them as `also`. */
export function inked(params: THREE.MeshLambertMaterialParameters = {}, rim = 1, also?: { key: string; edit: (shader: THREE.WebGLProgramParametersWithUniforms) => void }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial(params);
  material.onBeforeCompile = (shader) => { inkShader(shader, rim); also?.edit(shader); };
  material.customProgramCacheKey = () => `ink-${rim}-${also?.key ?? ''}`;
  return material;
}

/**
 * A bold outline: the same shape again, turned inside out and grown by `width` metres. For figures and things
 * you pick up; scenery gets its lines from depth. Needs smooth normals or a `hull` attribute to stay closed.
 */
export function hullLine(width: { value: number }, params: THREE.MeshBasicMaterialParameters = {}, attribute = 'normal'): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color: line.value, side: THREE.BackSide, fog: false, ...params });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWidth = width;
    shader.vertexShader = `uniform float uWidth;\n${attribute === 'normal' ? '' : `attribute vec3 ${attribute};\n`}` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += ${attribute} * uWidth;`);
  };
  material.customProgramCacheKey = () => `hull-${attribute}`;
  return material;
}
