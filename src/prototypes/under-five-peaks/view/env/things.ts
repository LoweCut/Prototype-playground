/** Every placed or grown thing on screen: one shared material, geometry shared between twins, plus flames, halos and smoke for the lights. */
import * as THREE from 'three';
import type { ThingKind } from '../../ids';
import type { Frame, Thing } from '../../types';
import type { World } from '../../sim/grid';
import { disposeTree } from '../kit';
import { step12 } from '../step12';
import { GLOW } from './light';
import { buildThing, modelKey } from './models';
import { hash } from './noise';
import { Props } from './props';

/** Where flames burn, relative to the footprint's bottom left, and how tall. */
const FLAMES: Partial<Record<ThingKind, readonly (readonly [number, number, number, number])[]>> = { torch: [[0.5, 0.76, -0.42, 0.62]], brazier: [[0.72, 1.2, -0.35, 0.85], [1.05, 1.22, -0.3, 1.15], [1.36, 1.2, -0.38, 0.75]], still: [[1, 0.16, 0.16, 0.34]] };
const SMOKE: Partial<Record<ThingKind, readonly [number, number, number]>> = { shrine: [4.0, 1.0, 0.02], kiln: [1.5, 3.2, -0.4], brazier: [1, 2.1, -0.35] };
const WONK = new Set<ThingKind>(['chest', 'pot', 'workbench', 'table', 'chair', 'anvil', 'still', 'loom', 'statue', 'bell', 'altar', 'geode', 'peach', 'torch']);
const FLEX: Partial<Record<ThingKind, number>> = { tree: 0.5, bamboo: 0.8, deadtree: 0.4, lantern: 2.6, banner: 1.2, shrine: 0, bell: 0.8 };
const HALOS = 48, FIRES = 64, PUFFS = 40;

interface Placed { thing: Thing; key: string; mesh: THREE.Mesh; born: number; fresh: boolean }
interface Falling { mesh: THREE.Mesh; spin: number; angle: number; age: number }

export class Things {
  readonly group = new THREE.Group(); readonly props = new Props();
  private readonly models = new Map<string, THREE.BufferGeometry>(); private readonly placed = new Map<number, Placed>(); private readonly falling: Falling[] = []; private readonly fires: THREE.InstancedMesh; private readonly halos: THREE.InstancedMesh; private readonly puffs: THREE.InstancedMesh;
  private readonly at = new THREE.Object3D(); private readonly tint = new THREE.Color();
  constructor(private readonly world: World) {
    const card = new THREE.PlaneGeometry(1, 1), mat = (blending: THREE.Blending, fragment: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, vertexShader: 'varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vUv; varying vec3 vC; float bayer(vec2 p) { vec2 a = mod(floor(p), 4.0), hi = floor(a / 2.0), lo = mod(a, 2.0); return (4.0 * (2.0 * lo.x + 3.0 * lo.y - 4.0 * lo.x * lo.y) + 2.0 * hi.x + 3.0 * hi.y - 4.0 * hi.x * hi.y + 0.5) / 16.0; }\nvoid main() { ${fragment} }` });
    const make = (n: number, m: THREE.ShaderMaterial, order: number): THREE.InstancedMesh => { const i = new THREE.InstancedMesh(card, m, n); i.setColorAt(0, this.tint.setRGB(1, 1, 1)); i.frustumCulled = false; i.renderOrder = order; i.count = 0; this.group.add(i); return i; };
    this.fires = make(FIRES, mat(THREE.NormalBlending, `vec2 q = floor(vUv * vec2(8.0, 12.0)) + 0.5; q /= vec2(8.0, 12.0); float y = q.y, x = abs(q.x - 0.5) * 2.0, w = pow(1.0 - y, 0.75) * smoothstep(-0.12, 0.28, y); if (x > w) discard; float hot = 1.0 - x / max(w, 0.01) - y * 0.55; vec3 c = hot > 0.42 ? vec3(1.0, 0.94, 0.72) : hot > 0.08 ? vec3(1.0, 0.74, 0.36) : vec3(0.93, 0.43, 0.15); gl_FragColor = vec4(c * vC, 1.0);`), 4);
    this.halos = make(HALOS, mat(THREE.AdditiveBlending, 'float d = length(vUv - 0.5) * 2.0, a = max(0.0, 1.0 - d); a = a * a * 0.8 + pow(a, 5.0) * 0.5; gl_FragColor = vec4(vC * a * (0.86 + 0.28 * bayer(gl_FragCoord.xy)), 1.0);'), 20);
    this.puffs = make(PUFFS, mat(THREE.NormalBlending, 'float d = length(vUv - 0.5) * 2.0; if (d > 1.0 || bayer(gl_FragCoord.xy) > vC.r * (1.1 - d)) discard; gl_FragColor = vec4(vec3(0.52, 0.53, 0.55) * vC.g, 1.0);'), 6);
  }
  private model(t: Thing): [string, THREE.BufferGeometry] { const key = modelKey(t); let g = this.models.get(key); if (!g) this.models.set(key, g = buildThing(this.props, t)); return [key, g]; }

  update(frame: Frame, lit: (x: number, y: number) => number): void {
    const { camera, time } = frame, tick = Math.floor(time * 12), x0 = camera.x - camera.halfW - 2.5, x1 = camera.x + camera.halfW + 2.5, y0 = camera.y - camera.halfH - 1.5, y1 = camera.y + camera.halfH + 1.5; let fires = 0, halos = 0, puffs = 0;
    for (const e of frame.events) if (e.type === 'thingbreak' && (e.thing === 'tree' || e.thing === 'bamboo' || e.thing === 'deadtree')) { const p = this.placed.get(e.id); if (p) { p.mesh.scale.setScalar(1); this.falling.push({ mesh: p.mesh, spin: 0.35, angle: 0, age: 0 }); p.mesh.userData.side = frame.state.hero.x < p.thing.x + 0.5 ? -1 : 1; this.placed.delete(e.id); } }
    for (const t of this.world.things.values()) {
      if (t.x > x1 || t.x + t.w < x0 || t.y > y1 || t.y + t.h < y0) continue;
      let p = this.placed.get(t.id); const key = modelKey(t); if (!p || p.key !== key) { const [, g] = this.model(t), was = p; if (was) was.mesh.removeFromParent(); const mesh = new THREE.Mesh(g, this.props.material); p = { thing: t, key, mesh, born: time, fresh: was !== undefined || frame.events.some((e) => e.type === 'place' && e.thing === t.kind && Math.abs(e.x - t.x) <= t.w + 1 && Math.abs(e.y - t.y) <= t.h + 1) }; this.placed.set(t.id, p); this.group.add(mesh); }
      // a struck thing shudders from its foot; a new one lands with a squash
      const { mesh } = p, flex = FLEX[t.kind] ?? 1, shake = t.hit < 0.45 ? Math.sin(t.hit * 46) * Math.exp(-t.hit * 8) * 0.09 * flex : 0, age = time - p.born, pop = p.fresh && age < 0.35 ? Math.exp(-age * 12) * Math.cos(age * 28) * 0.22 : 0, hang = t.kind === 'lantern' ? Math.sin(step12(time) * 1.4 + t.id) * 0.05 : 0;
      mesh.scale.set(1 + pop, 1 - pop, 1 + pop); mesh.rotation.z = (WONK.has(t.kind) ? (hash(t.id, 3) - 0.5) * 0.05 : 0) + shake + hang; const lift = t.kind === 'lantern' ? 2 : 0; mesh.position.set(t.x + t.w / 2 + Math.sin(mesh.rotation.z) * lift, t.y + (lift - Math.cos(mesh.rotation.z) * lift), 0);
      for (const f of FLAMES[t.kind] ?? []) if (fires < FIRES) { const k = hash(tick, t.id, Math.round(f[0] * 9)), h = f[3] * (0.85 + k * 0.35); this.at.position.set(t.x + f[0] + (k - 0.5) * 0.05, t.y + f[1] + h * 0.42, f[2]); this.at.rotation.z = (hash(tick >> 1, t.id) - 0.5) * 0.3; this.at.scale.set(f[3] * 0.72, h, 1); this.at.updateMatrix(); this.fires.setMatrixAt(fires, this.at.matrix); this.fires.setColorAt(fires++, this.tint.setRGB(1, 1, 1)); }
      const g = GLOW[t.kind]; if (g && halos < HALOS && t.kind !== 'cocoon' && (t.kind !== 'altar' || t.power)) { const s = t.kind === 'shrine' ? 5.5 : t.kind === 'brazier' ? 6.5 : 4.4, f = 0.15 + hash(tick >> 1, t.id) * 0.02; this.at.position.set(t.x + g.x, t.y + g.y, t.kind === 'shrine' ? 0 : -0.2); this.at.rotation.z = 0; this.at.scale.set(s, s, 1); this.at.updateMatrix(); this.halos.setMatrixAt(halos, this.at.matrix); this.halos.setColorAt(halos++, this.tint.setRGB(g.c[0] * f, g.c[1] * f, g.c[2] * f)); }
      const s = SMOKE[t.kind]; if (s) for (let i = 0; i < 5 && puffs < PUFFS; i++) { const k = (time * 0.22 + i / 5 + hash(t.id, 9)) % 1, r = (t.kind === 'shrine' ? 0.1 : 0.24) * (0.6 + k * 2.4); this.at.position.set(t.x + s[0] + Math.sin(k * 5 + i + time * 0.4) * 0.3 * k + k * 0.5, t.y + s[1] + k * 2.4, s[2]); this.at.rotation.z = 0; this.at.scale.set(r * 2, r * 2, 1); this.at.updateMatrix(); this.puffs.setMatrixAt(puffs, this.at.matrix); this.puffs.setColorAt(puffs++, this.tint.setRGB((1 - k) * 0.7, Math.min(1, 0.12 + lit(t.x + s[0], t.y + s[1] + k * 2)), 0)); }
    }
    for (const [id, p] of this.placed) { const t = p.thing; if (this.world.things.get(id) !== t || t.x > x1 + 4 || t.x + t.w < x0 - 4 || t.y > y1 + 4 || t.y + t.h < y0 - 4) { p.mesh.removeFromParent(); this.placed.delete(id); } }
    for (let i = this.falling.length; i--;) { const f = this.falling[i]!; f.age += frame.dt; f.spin += f.angle * 7 * frame.dt + frame.dt * 1.6; f.angle = Math.min(1.5, f.angle + f.spin * frame.dt); f.mesh.rotation.z = f.angle * f.mesh.userData.side * -1; if (f.angle >= 1.5) f.mesh.scale.multiplyScalar(Math.exp(-frame.dt * 9)); if (f.age > 1.6) { f.mesh.removeFromParent(); this.falling.splice(i, 1); } }
    for (const [m, n] of [[this.fires, fires], [this.halos, halos], [this.puffs, puffs]] as const) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; } }

  }
  dispose(): void { disposeTree(this.group); for (const g of this.models.values()) g.dispose(); for (const m of [this.fires, this.halos, this.puffs]) { m.dispose(); (m.material as THREE.Material).dispose(); } this.props.dispose(); }
}
