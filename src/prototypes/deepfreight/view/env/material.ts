/** The one material for land and everything standing on it: turf, dithered cliffs, swaying leaves and lit windows. */
import * as THREE from 'three';
import type { StagePalette } from '../../data/world';
import { pixelTexture, vertexFlat } from '../kit';

export const BAYER = `
float bayer4(vec2 p) {
  vec2 a = mod(floor(p), 4.0), b = mod(a, 2.0), c = floor(a * 0.5);
  float lo = mod(b.x * 2.0 + b.y * 3.0, 4.0), hi = mod(c.x * 2.0 + c.y * 3.0, 4.0);
  return (lo * 4.0 + hi + 0.5) / 16.0;
}`;

/** Lamplight never quite reaches 0, which the final pass keeps for things that glow by themselves. Needs LIGHT_GLSL. */
export const LAMPLIT = 'float lamplit(vec2 p) { return max(tintLeft(p), 0.05); }';

/** Slabs and lozenges: red marks the light ones, green the dark. */
let turf: THREE.Texture | undefined;
function turfTexture(): THREE.Texture {
  if (turf) return turf;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 330; i++) {
    const x = rnd() * 128, y = rnd() * 128, w = 5 + rnd() * 13, h = 1.5 + rnd() * 3.5, skew = (rnd() - 0.5) * 6;
    c.fillStyle = i % 5 < 2 ? '#a00' : i % 5 < 4 ? '#0a0' : '#f00';
    // Wrapped, so the tile has no seam.
    for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) {
      c.beginPath();
      c.moveTo(x + ox, y + oy); c.lineTo(x + ox + w * 0.4 + skew, y + oy - h * 0.5); c.lineTo(x + ox + w, y + oy + h * 0.3); c.lineTo(x + ox + w * 0.5 - skew, y + oy + h);
      c.fill();
    }
  }
  turf = pixelTexture(canvas);
  turf.colorSpace = THREE.NoColorSpace;
  turf.wrapS = turf.wrapT = THREE.RepeatWrapping;
  turf.generateMipmaps = true;
  turf.minFilter = THREE.NearestMipmapLinearFilter;
  return turf;
}

export const landUniforms = {
  uTime: { value: 0 },
  uLight: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uBase: { value: new THREE.Color() },
};
export function setLandPalette(p: StagePalette): void {
  landUniforms.uLight.value.set(p.groundLight); landUniforms.uDark.value.set(p.groundDark); landUniforms.uBase.value.set(p.cliffBase);
}

/** `instanced` meshes also carry `aInst`: how solid (0-1, by dither) and how lit their strips are. */
export function landMaterial(instanced = false): THREE.MeshLambertMaterial {
  const m = vertexFlat(), lamps = m.onBeforeCompile;
  m.side = THREE.DoubleSide;
  m.onBeforeCompile = (shader, renderer) => {
    lamps.call(m, shader, renderer);
    Object.assign(shader.uniforms, landUniforms, { uTurf: { value: turfTexture() } });
    const inst = instanced ? 'attribute vec2 aInst; varying vec2 vInst;' : '';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aFx; varying vec3 vFx; varying vec3 vLand; uniform float uTime;\n${inst}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed.xz += aFx.y * vec2(sin(uTime * 1.3 + position.x * 0.17 + position.z * 0.11), 0.6 * cos(uTime * 1.05 + position.z * 0.2));
  vFx = aFx; ${instanced ? 'vInst = aInst;' : ''}`)
      .replace('vLampPos = (modelMatrix * lampPos).xz;', 'vLand = (modelMatrix * lampPos).xyz; vLampPos = vLand.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFx; varying vec3 vLand; uniform float uTime; uniform vec3 uLight, uDark, uBase; uniform sampler2D uTurf;\n${instanced ? 'varying vec2 vInst;' : ''}\n${BAYER}`)
      .replace('void main() {', `${LAMPLIT}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float kind = floor(vFx.x + 0.5), shine = vFx.z, grain = bayer4(gl_FragCoord.xy);
  ${instanced ? 'if (vInst.x < grain) discard; if (kind == 4.0) shine = vInst.y;' : 'if (kind == 4.0) shine = 0.0;'}
  if (kind == 1.0) {
    vec2 marks = texture2D(uTurf, vLand.xz / 7.0).rg;
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, uDark, marks.g), uLight, marks.r);
  } else if (kind == 2.0) {
    // Earth: small upright flecks, and a dithered ramp down to the dark base.
    vec2 p = vec2((vLand.x - vLand.z) * 0.9, vLand.y * 0.75), cell = floor(p);
    float pick = fract(sin(dot(cell, vec2(12.7, 78.2))) * 4375.5);
    vec2 q = fract(p) - vec2(0.3 + pick * 0.4, 0.5);
    float fleck = step(pick, 0.3) * step(abs(q.x) * 2.4 + abs(q.y), 0.24);
    float ramp = 1.0 - smoothstep(0.2, 3.4, vLand.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, uBase, max(fleck, step(grain, ramp * 1.05)));
  } else if (kind == 3.0) {
    shine *= step(fract(uTime * 0.62 + vLand.x * 0.13), 0.42);
    diffuseColor.rgb *= 0.35 + 0.65 * step(0.01, shine);
  } else if (kind == 4.0) diffuseColor.rgb *= 0.25 + 0.75 * step(0.01, shine);`)
      // Lights carry through fog, and fog itself always takes the colour of the hour.
      .replace('#include <fog_fragment>', `float haze = smoothstep(fogNear, fogFar, vFogDepth) * (1.0 - 0.8 * shine);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);`)
      .replace('gl_FragColor.a = tintLeft(vLampPos);', 'gl_FragColor.a = shine > 0.5 ? 0.0 : mix(lamplit(vLampPos), 1.0, haze * 0.8);');
  };
  m.customProgramCacheKey = () => (instanced ? 'land-inst' : 'land');
  return m;
}
