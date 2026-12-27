/** Sky and the painted distance behind it all. Full-screen quads drawn first, moved in whole pixels, tinted by hour and biome. */
import * as THREE from 'three';
import type { BiomeId } from '../../ids';
import type { Frame } from '../../types';
import { LIGHT, LIGHT_GLSL, ease, mixRgb, rgb, type RGB } from '../kit';
import { WORLD } from '../../data/tune';
import type { Hour } from './clock';
import { FAR, LAYERS, Plate, type Layer, type Paint } from './scenery';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Blends, yet counts as opaque: three draws every `transparent` material after the opaque world, whatever its renderOrder. */
const BLEND = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const quad = new THREE.PlaneGeometry(2, 2);
/** dark, light, what lies on it, lit windows, and the fog underground */
const TINT: Record<BiomeId, { dark: RGB; light: RGB; cap: RGB; glow: RGB; fog: RGB }> = {
  grove: { dark: rgb('#2a332f'), light: rgb('#75806c'), cap: rgb('#66744d'), glow: rgb('#ffc46b'), fog: rgb('#8b968f') }, snow: { dark: rgb('#333d4c'), light: rgb('#76859a'), cap: rgb('#d4dae0'), glow: rgb('#ffc46b'), fog: rgb('#a3aebb') }, dunes: { dark: rgb('#4c3626'), light: rgb('#a88a5e'), cap: rgb('#c7b083'), glow: rgb('#ffc46b'), fog: rgb('#b5a07c') },
  roots: { dark: rgb('#0f0e0d'), light: rgb('#5b5548'), cap: rgb('#4d5a38'), glow: rgb('#ffc46b'), fog: rgb('#22241f') }, loess: { dark: rgb('#160e09'), light: rgb('#8a6640'), cap: rgb('#a08a62'), glow: rgb('#ffb85a'), fog: rgb('#37271a') }, silk: { dark: rgb('#0e0a12'), light: rgb('#65556e'), cap: rgb('#a196a2'), glow: rgb('#d9c06a'), fog: rgb('#28202f') }, kiln: { dark: rgb('#09070a'), light: rgb('#4a3e40'), cap: rgb('#5c2a26'), glow: rgb('#ff8a3c'), fog: rgb('#29151a') },
};
const outdoors = (b: BiomeId): boolean => b === 'grove' || b === 'snow' || b === 'dunes';

interface Sheet { layer: Layer; plate: Plate; texture: THREE.DataTexture; job: Paint | null }
interface Slot { sheet: Sheet; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; biomes: BiomeId[]; alpha: number; under: boolean }

export class Backdrop {
  readonly group = new THREE.Group();
  private readonly slots: Slot[] = []; private readonly sky: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly mist: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly size = new THREE.Vector2(480, 270); private first = true; private under = 0; private tint: { [K in 'dark' | 'light' | 'cap' | 'glow' | 'fog']: RGB } | null = null;
  constructor() {
    const res = { value: this.size };
    this.sky = this.add(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uRes: res, uTop: v3(), uMid: v3(), uLow: v3(), uStars: { value: 0 }, uDisc: { value: new THREE.Vector4() }, uDiscC: v3(), uTime: LIGHT.uTime, uHorizon: { value: 0.4 } }, vertexShader: VERT, fragmentShader: /* glsl */ `
uniform vec2 uRes; uniform vec3 uTop, uMid, uLow, uDiscC; uniform float uStars, uTime, uHorizon; uniform vec4 uDisc; varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = floor(gl_FragCoord.xy); float y = clamp((p.y / uRes.y - uHorizon) / (1.0 - uHorizon), 0.0, 1.0); vec3 c = y < 0.4 ? mix(uLow, uMid, y / 0.4) : mix(uMid, uTop, (y - 0.4) / 0.6);
  float s = h(p); c += step(0.9985, s) * uStars * smoothstep(0.1, 0.6, y) * (0.5 + 0.4 * sin(uTime * 2.0 + s * 9000.0)) * vec3(0.7, 0.75, 0.8);
  vec2 q = p - uDisc.xy; float d = length(q), face = n2(p * 0.18) * 0.16; c = mix(c, uDiscC, (exp(-d / (uDisc.z * 3.2)) * 0.34 + exp(-d / uDisc.z) * 0.2) * uDisc.w); if (d < uDisc.z) c = mix(c, uDiscC * (1.02 - face), uDisc.w);
  float cloud = n2(vec2(p.x * 0.012 + uTime * 0.02, p.y * 0.05)) * 0.6 + n2(vec2(p.x * 0.03 + uTime * 0.03, p.y * 0.12)) * 0.4; c = mix(c, mix(uLow, uMid, 0.4), smoothstep(0.5, 0.85, cloud) * 0.55 * (1.0 - y * 0.6));
  gl_FragColor = vec4(c, 1.0);
}` }), -100);
    this.slot(FAR, ['grove', 'snow', 'dunes'], -99);
    for (const [name, layers] of Object.entries(LAYERS)) layers.forEach((l, i) => this.slot(l, [name as BiomeId], -90 + i));
    // low mist drifting over the ground, in front of the distance and behind the world
    this.mist = this.add(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, ...BLEND, uniforms: { uRes: res, uFog: v3(), uOff: { value: new THREE.Vector2() }, uAmount: { value: 0 }, uTime: LIGHT.uTime }, vertexShader: VERT, fragmentShader: /* glsl */ `
uniform vec2 uRes, uOff; uniform vec3 uFog; uniform float uAmount, uTime; varying vec2 vUv;
float h(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 p = floor(gl_FragCoord.xy) + uOff; float n = n2(vec2(p.x * 0.011 + uTime * 0.05, p.y * 0.035)) * 0.6 + n2(vec2(p.x * 0.028 - uTime * 0.04, p.y * 0.08)) * 0.4, y = p.y / uRes.y; float a = smoothstep(0.95, 0.1, y) * smoothstep(0.25, 0.85, n + 0.25 * (1.0 - y)); gl_FragColor = vec4(uFog, a * uAmount); }` }), -50);
  }
  private add(m: THREE.ShaderMaterial, order: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> { const mesh = new THREE.Mesh(quad as THREE.BufferGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.onBeforeRender = (r) => { const t = r.getRenderTarget(); if (t) this.size.set(t.width, t.height); else r.getDrawingBufferSize(this.size); }; this.group.add(mesh); return mesh; }
  private slot(layer: Layer, biomes: BiomeId[], order: number): void {
    const plate = new Plate(layer.w, layer.h, layer.wrapY ?? false), texture = new THREE.DataTexture(plate.data, layer.w, layer.h); texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.NoColorSpace;
    const under = !outdoors(biomes[0]!), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, ...BLEND, uniforms: { tPlate: { value: texture }, uSize: { value: new THREE.Vector2(layer.w, layer.h) }, uOff: { value: new THREE.Vector2() }, uDark: v3(), uBright: v3(), uCap: v3(), uGlow: v3(), uFog: v3(), uHaze: { value: layer.fog }, uAlpha: { value: 0 }, uSee: { value: new THREE.Vector4() }, uRes: { value: this.size }, ...LIGHT }, vertexShader: VERT, fragmentShader: /* glsl */ `
uniform sampler2D tPlate; uniform vec2 uSize, uOff, uRes; uniform vec3 uDark, uBright, uCap, uGlow, uFog; uniform float uHaze, uAlpha; uniform vec4 uSee; varying vec2 vUv; ${LIGHT_GLSL}
void main() {
  vec2 p = floor(gl_FragCoord.xy) + uOff; ${under ? '' : 'if (p.y >= uSize.y) discard; p.y = max(p.y, 0.0);'} vec4 t = texture2D(tPlate, (p + 0.5) / uSize); if (t.a < 0.5) discard;
  vec3 c = mix(mix(uDark, uBright, t.r), uCap * (0.55 + 0.6 * t.r), t.g); ${under
    ? `vec3 l = min(texture2D(uLight, (uSee.xy + (vUv * 2.0 - 1.0) * uSee.zw - uLightRect.xy) / uLightRect.zw).rgb, vec3(1.0)); l = mix(l, vec3(1.0), uFlat); c = mix(c, uFog, uHaze); c *= 0.13 + 0.8 * l; c = mix(c, uGlow, t.b * 0.85);`
    : `float low = 1.0 - clamp(p.y / uSize.y * 1.5, 0.0, 1.0); c = mix(c, uFog, clamp(uHaze + low * (0.2 + uHaze * 0.55), 0.0, 1.0)); c = mix(c, uGlow, t.b * (0.9 - uHaze * 0.5));`}
  gl_FragColor = vec4(c, uAlpha);
}` });
    const mesh = this.add(m, order); mesh.visible = false; this.slots.push({ sheet: { layer, plate, texture, job: layer.paint(plate) }, mesh, biomes, alpha: 0, under });
  }
  /** Carry on painting plates: those wanted now first. Returns when out of time. */
  private paint(want: BiomeId, ms: number): void {
    const until = performance.now() + ms;
    for (const pass of [0, 1]) for (const s of this.slots) { if (!s.sheet.job || (pass === 0 && !s.biomes.includes(want))) continue; while (!s.sheet.job.next().done) if (performance.now() > until) return; s.sheet.job = null; s.sheet.texture.needsUpdate = true; if (performance.now() > until) return; }
  }
  update(frame: Frame, biome: BiomeId, hour: Hour): void {
    const { camera } = frame, W = this.size.x, H = this.size.y, perTile = H / (camera.halfH * 2);
    this.paint(biome, this.first ? 1500 : 2.5); const dt = this.first ? 100 : frame.realDt; this.first = false;
    const aim = TINT[biome], out = outdoors(biome), t = this.tint ??= { ...aim }, k = 1 - Math.exp(-dt / 0.5); for (const n of ['dark', 'light', 'cap', 'glow', 'fog'] as const) t[n] = mixRgb(t[n], aim[n], k);
    this.under = ease(this.under, out ? 0 : 1, dt, 0.35); const L = hour.light, day = Math.min(1, L[1] * 1.05), haze = mixRgb(hour.fog, mixRgb(t.fog, [0, 0, 0], 1 - day), 0.35 * day);
    for (const s of this.slots) {
      const on = s.biomes.includes(biome) && !s.sheet.job; s.alpha = s.under || on || !out ? ease(s.alpha, on ? 1 : 0, dt, 0.35) : ease(s.alpha, 0, dt, 0.35); s.mesh.visible = s.alpha > 0.01; if (!s.mesh.visible) continue;
      const u = s.mesh.material.uniforms, l = s.sheet.layer, own = TINT[s.biomes.includes(biome) ? biome : s.biomes[0]!], x = (camera.x - frame.state.world.home) * perTile * l.near, y = (camera.y - (s.under ? WORLD.loess : WORLD.surface + 4)) * perTile * l.near;
      const cx = l === FAR ? 480 - W / 2 : 256 - W / 2; (u.uOff!.value as THREE.Vector2).set(Math.round(cx + x), Math.round(y * (s.under ? 1 : 0.8) - l.base * H)); u.uAlpha!.value = s.alpha; (u.uSee!.value as THREE.Vector4).set(camera.x, camera.y, camera.halfW, camera.halfH);
      const lit = (c: RGB, target: string) => { const v = u[target]!.value as THREE.Vector3; if (s.under) v.set(...c); else v.set(c[0] * L[0], c[1] * L[1], c[2] * L[2]); };
      const far = l === FAR ? t : own; lit(far.dark, 'uDark'); lit(far.light, 'uBright'); lit(far.cap, 'uCap'); (u.uGlow!.value as THREE.Vector3).set(...far.glow).multiplyScalar(s.under ? 1 : 0.45 + 0.55 * Math.max(hour.night, hour.dusk)); (u.uFog!.value as THREE.Vector3).set(...(s.under ? own.fog : haze));
    }
    const u = this.sky.material.uniforms, c = frame.state.clock, D = 0.625, up = c < D ? c / D : (c - D) / (1 - D), horizon = 0.34, moon = c >= D || c < 0; (u.uTop!.value as THREE.Vector3).set(...hour.top); (u.uMid!.value as THREE.Vector3).set(...hour.mid); (u.uLow!.value as THREE.Vector3).set(...hour.low); u.uStars!.value = hour.stars; u.uHorizon!.value = horizon;
    (u.uDisc!.value as THREE.Vector4).set(Math.round(W * (0.12 + 0.76 * up)), Math.round(H * (horizon + 0.04 + Math.sin(up * Math.PI) * 0.46)), moon ? (hour.red > 0.4 ? 17 : 11) : 9, moon ? 0.95 : 0.62 + hour.dusk * 0.3); (u.uDiscC!.value as THREE.Vector3).set(...(moon ? (hour.red > 0.4 ? rgb('#c2453a') : rgb('#cfd6d8')) : mixRgb(rgb('#e2e0d2'), rgb('#f0a35c'), hour.dusk)));
    this.sky.visible = this.under < 0.99;
    const m = this.mist.material.uniforms; m.uAmount!.value = (1 - this.under) * (0.5 + 0.2 * hour.night) * (biome === 'dunes' ? 0.6 : 1); (m.uFog!.value as THREE.Vector3).set(...mixRgb(haze, hour.low, 0.25)); (m.uOff!.value as THREE.Vector2).set(Math.round((camera.x - frame.state.world.home) * perTile * 0.6), Math.round((camera.y - WORLD.surface - 3) * perTile * 0.6)); this.mist.visible = this.under < 0.99;
  }
  dispose(): void { for (const s of this.slots) { s.sheet.texture.dispose(); s.mesh.material.dispose(); } this.sky.material.dispose(); this.mist.material.dispose(); }
}
const v3 = (): { value: THREE.Vector3 } => ({ value: new THREE.Vector3() });
