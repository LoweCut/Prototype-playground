/** Small things in the air. Each kind is one draw of points placed by the shader in a box that wraps round the camera. */
import * as THREE from 'three';
import type { BiomeId } from '../../ids';
import type { Frame } from '../../types';
import { LIGHT, LIGHT_GLSL, ease, seeded } from '../kit';
import type { Hour } from './clock';

type Kind = 'snow' | 'leaf' | 'sand' | 'ember' | 'mote';
/** count, drift (tiles/s), wander, size in small pixels, colours, outdoors only, own light */
const KINDS: Record<Kind, { n: number; vx: number; vy: number; wander: number; size: number; a: string; b: string; sky: boolean; glow: number }> = {
  snow: { n: 260, vx: -1.6, vy: -2.6, wander: 0.5, size: 2, a: 'vec3(0.86,0.89,0.92)', b: 'vec3(0.66,0.71,0.78)', sky: true, glow: 0 },
  leaf: { n: 34, vx: -1.9, vy: -1.4, wander: 1.1, size: 3, a: 'vec3(0.66,0.40,0.23)', b: 'vec3(0.55,0.28,0.2)', sky: true, glow: 0 },
  sand: { n: 240, vx: 11, vy: -0.7, wander: 0.25, size: 1.7, a: 'vec3(0.79,0.69,0.5)', b: 'vec3(0.62,0.5,0.35)', sky: true, glow: 0 },
  ember: { n: 60, vx: 0.5, vy: 1.3, wander: 0.8, size: 1.8, a: 'vec3(1.0,0.54,0.24)', b: 'vec3(0.8,0.3,0.16)', sky: false, glow: 1 },
  mote: { n: 90, vx: 0.12, vy: -0.1, wander: 0.5, size: 1, a: 'vec3(0.8,0.77,0.7)', b: 'vec3(0.6,0.58,0.56)', sky: false, glow: 0 },
};
const OF: Record<BiomeId, Partial<Record<Kind, number>>> = { grove: { leaf: 1 }, snow: { snow: 1 }, dunes: { sand: 1 }, roots: { mote: 1 }, loess: { mote: 1, sand: 0 }, silk: { mote: 1 }, kiln: { ember: 1, mote: 0.4 } };

export class Weather {
  readonly group = new THREE.Group(); private readonly parts: { kind: Kind; mesh: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; amount: number }[] = [];
  constructor() {
    const r = seeded(77);
    for (const [kind, k] of Object.entries(KINDS) as [Kind, typeof KINDS[Kind]][]) {
      const seeds = new Float32Array(k.n * 3); for (let i = 0; i < seeds.length; i++) seeds[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
      const m = new THREE.ShaderMaterial({ uniforms: { ...LIGHT, uBox: { value: new THREE.Vector4() }, uAmount: { value: 0 } }, vertexShader: /* glsl */ `uniform vec4 uBox; uniform float uAmount; varying vec3 vAt; varying float vSeed; varying float vOn; ${LIGHT_GLSL.replace(/float bayer4[\s\S]*/, '')}
void main() {
  vec3 s = position; float own = 0.7 + 0.6 * fract(s.x * 71.0 + s.y * 13.0); vec2 size = uBox.zw * 2.0 + 4.0;
  vec2 p = s.xy * size + vec2(${k.vx.toFixed(2)}, ${k.vy.toFixed(2)}) * own * uTime + vec2(sin(uTime * (0.6 + own) + s.z * 40.0), cos(uTime * 0.7 * own + s.x * 50.0) * 0.4) * ${k.wander.toFixed(2)};
  vec2 low = uBox.xy - uBox.zw - 2.0; p = low + mod(p - low, size);
  vAt = vec3(p, -0.9 + s.z * 2.6); vSeed = fract(s.x * 37.0 + s.z * 11.0);
  vec4 l = texture2D(uLight, (p - uLightRect.xy) / uLightRect.zw); vOn = step(fract(s.y * 91.0), uAmount) * ${k.sky ? 'step(0.45, l.a)' : 'step(0.02, l.g + ' + k.glow.toFixed(1) + ')'};
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); gl_PointSize = max(1.0, floor(${k.size.toFixed(1)} * (0.55 + 0.6 * vSeed) + 0.5)); if (vOn < 0.5) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
}`, fragmentShader: /* glsl */ `varying vec3 vAt; varying float vSeed; varying float vOn; ${LIGHT_GLSL}
void main() {
  ${kind === 'leaf' ? 'vec2 q = gl_PointCoord - 0.5; float a = uTime * 3.0 * (vSeed + 0.4) + vSeed * 20.0; if (abs(q.x * cos(a) + q.y * sin(a)) > 0.22) discard;' : ''}
  vec3 c = mix(${k.a}, ${k.b}, step(0.5, vSeed)); ${k.glow ? 'c *= 0.75 + 0.25 * sin(uTime * 6.0 + vSeed * 40.0);' : 'c *= min(texture2D(uLight, (vAt.xy - uLightRect.xy) / uLightRect.zw).rgb, vec3(1.0));'} gl_FragColor = vec4(c, 1.0);
}` });
      const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.visible = false; this.parts.push({ kind, mesh, amount: 0 }); this.group.add(mesh);
    }
  }
  update(frame: Frame, biome: BiomeId, hour: Hour): void {
    const { camera } = frame, wide = Math.min(1, (camera.halfW * camera.halfH) / 160);
    for (const p of this.parts) {
      const want = (OF[biome][p.kind] ?? 0) * wide * (frame.calm ? 0.4 : 1) + (p.kind === 'ember' && hour.red > 0.5 && (biome === 'grove' || biome === 'snow' || biome === 'dunes') ? 0.5 : 0); p.amount = ease(p.amount, want, frame.dt, 1.2);
      p.mesh.visible = p.amount > 0.02; const u = p.mesh.material.uniforms; u.uAmount!.value = p.amount; (u.uBox!.value as THREE.Vector4).set(camera.x, camera.y, camera.halfW, camera.halfH);
    }
  }
  dispose(): void { for (const p of this.parts) { p.mesh.geometry.dispose(); p.mesh.material.dispose(); } }
}
