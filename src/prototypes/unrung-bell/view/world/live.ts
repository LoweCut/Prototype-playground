/** Scenery that changes: shrines, pickups, fog gates, dropped embers and the bell. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bell } from '../../sim/level';
import { addLamp, dropLamp } from '../ink';
import { paint } from '../style';
import type { GameEvent, GameView, Level } from '../../types';
import { Builder, clock, type Kit } from './kit';

interface Placed { group: THREE.Group; x: number; z: number }
interface Gate extends Placed { id: string; veil: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; k: number }

export class Live {
  readonly group = new THREE.Group();
  private shrines: (Placed & { id: number; lit: THREE.Group; unlit: THREE.Object3D; hand: THREE.Object3D })[] = [];
  private pickups: (Placed & { id: string; float: THREE.Group })[] = [];
  private gates: Gate[] = [];
  private remains = new THREE.Group();
  private bell = new THREE.Group();
  private bellHung = false;
  private ringing = 0;
  /** Seconds since it was rung, and the rings of sound going out over the water. */
  private rung = 0;
  private waves: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private atLake = false;
  private light = addLamp(0, 0, 0, 0xffa35a, 9, 0);

  constructor(level: Level, kit: Kit, calm: boolean) {
    const smoke = kit.own(new THREE.MeshBasicMaterial({ color: 0xf0e6da, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const beam = kit.own(new THREE.CylinderGeometry(0.09, 0.34, 9, 6, 1, true).translate(0, 5.6, 0));
    const built = (make: (b: Builder) => void): THREE.Group => {
      const b = new Builder(), g = new THREE.Group();
      make(b);
      b.build(kit, g);
      return g;
    };

    // Shrine: a bronze incense bowl on a plinth, a hand bell hanging beside it.
    const body = built((b) => {
      b.box('concrete', 0x8b8684, 0.9, 0.28, 0.9, { y: 0.14 });
      b.box('concrete', 0x77726f, 0.5, 0.36, 0.5, { y: 0.44 });
      b.cyl('plain', 0x8c6a3c, 0.46, 0.3, 0.36, 8, { y: 0.78 });
      b.cyl('plain', 0xa88450, 0.52, 0.5, 0.08, 8, { y: 0.98 });
      b.cyl('plain', 0x4a3f38, 0.42, 0.42, 0.05, 8, { y: 1.01 });
      for (const x of [-0.14, 0, 0.14]) b.box('plain', 0x6a3b2c, 0.025, 0.6, 0.025, { x, y: 1.3, z: x * 0.5 });
      b.box('planks', 0x4a3228, 0.1, 1.9, 0.1, { x: 0.72, y: 0.95 });
      b.box('planks', 0x4a3228, 0.55, 0.09, 0.1, { x: 0.52, y: 1.9 });
    });
    const handShape = built((b) => {
      b.box('plain', 0x2a2220, 0.02, 0.22, 0.02, { y: -0.11 });
      b.cyl('plain', 0xa88450, 0.08, 0.17, 0.24, 8, { y: -0.34 });
      b.ball('plain', 0xa88450, 0.08, 0, { y: -0.22 });
    });
    const tips = built((b) => {
      for (const x of [-0.14, 0, 0.14]) b.box('glow', 0xff8c42, 0.06, 0.06, 0.06, { x, y: 1.62, z: x * 0.5 });
      b.cyl('glow', 0xe07a30, 0.38, 0.38, 0.03, 8, { y: 1.045 });
    });
    const cold = built((b) => { for (const x of [-0.14, 0, 0.14]) b.box('plain', 0x2a2522, 0.04, 0.04, 0.04, { x, y: 1.62, z: x * 0.5 }); });
    for (const s of level.shrines) {
      const group = new THREE.Group();
      group.position.set(s.x, level.height(s.x, s.z), s.z);
      group.rotation.y = s.yaw;
      const lit = tips.clone(), hand = handShape.clone(), unlit = cold.clone();
      hand.position.set(0.34, 1.86, 0);
      // A thread of smoke tall enough to see from the last bend.
      const column = new THREE.Mesh(beam, smoke);
      column.renderOrder = 3;
      lit.add(column);
      group.add(body.clone(), lit, unlit, hand);
      this.group.add(group);
      this.shrines.push({ id: s.id, group, x: s.x, z: s.z, lit, unlit, hand });
    }

    // A ring on the ground and a thin shaft of light that fades out overhead.
    const halo = kit.own(mergeGeometries([
      new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6, 1, true).translate(0, 1.4, 0),
      new THREE.RingGeometry(0.34, 0.5, 16).rotateX(-Math.PI / 2).translate(0, 0.04, 0),
    ]));
    const fade = kit.own(paint(2, 16, (c) => { const g = c.createLinearGradient(0, 0, 0, 16); g.addColorStop(0, '#000'); g.addColorStop(0.9, '#fff'); c.fillStyle = g; c.fillRect(0, 0, 2, 16); }));
    fade.colorSpace = THREE.NoColorSpace;
    const shine = (color: number): THREE.Material => kit.own(new THREE.MeshBasicMaterial({ color, alphaMap: fade, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    const looks = {
      embers: { glow: shine(0xff8a3c), shape: built((b) => { for (let i = 0; i < 5; i++) b.add('glow', new THREE.OctahedronGeometry(0.11 - i * 0.012), i % 2 ? 0xffb066 : 0xe96a26, { x: Math.cos(i * 2.5) * 0.22 * (i ? 1 : 0), y: 0.45 + i * 0.11, z: Math.sin(i * 2.5) * 0.22 * (i ? 1 : 0), ry: i }); }) },
      note: { glow: shine(0xe6dcff), shape: built((b) => { b.box('glow', 0xeae6da, 0.3, 0.44, 0.02, { y: 0.62, rz: 0.1 }); for (let i = 0; i < 4; i++) b.box('plain', 0x4a4550, 0.2 - (i % 2) * 0.05, 0.02, 0.03, { y: 0.75 - i * 0.08, rz: 0.1 }); b.ball('earth', 0x8a8580, 0.22, 0, { y: 0.08, sy: 0.5 }); }) },
      tool: { glow: shine(0xffa852), shape: built((b) => { b.cyl('planks', 0x3a2420, 0.09, 0.11, 0.9, 7, { y: 0.9, rz: 1.1 }); b.cyl('plain', 0x8c2f28, 0.13, 0.13, 0.16, 7, { y: 0.9, rz: 1.1 }); b.cyl('glow', 0xffa852, 0.06, 0.1, 0.12, 7, { x: -0.44, y: 1.11, rz: 1.1 }); b.box('planks', 0x5a4236, 0.9, 0.12, 0.6, { y: 0.34 }); for (const x of [-0.36, 0.36]) b.box('planks', 0x5a4236, 0.08, 0.3, 0.5, { x, y: 0.15 }); }) },
    };
    for (const p of level.pickups) {
      const group = new THREE.Group(), float = new THREE.Group(), look = looks[p.kind];
      group.position.set(p.x, level.height(p.x, p.z), p.z);
      float.add(look.shape.clone(), new THREE.Mesh(halo, look.glow));
      group.add(float);
      this.group.add(group);
      this.pickups.push({ id: p.id, group, float, x: p.x, z: p.z });
    }

    this.buildGates(level, kit, calm);

    // Dropped embers: a low orange pool with shards turning over it.
    const heap = looks.embers.shape.clone();
    heap.scale.setScalar(1.3);
    const pool = new THREE.Mesh(kit.own(new THREE.RingGeometry(0.35, 0.6, 14).rotateX(-Math.PI / 2).translate(0, 0.05, 0)), kit.own(new THREE.MeshBasicMaterial({ color: 0xe96a26, transparent: true, opacity: 0.8 })));
    this.remains.add(heap, pool, new THREE.Mesh(halo, looks.embers.glow));
    this.remains.visible = false;

    const bronze = built((b) => {
      b.cyl('plain', 0x8c6f42, 0.95, 1.35, 2.5, 12, { y: -2 });
      b.ball('plain', 0x8c6f42, 0.95, 1, { y: -0.78, sy: 0.7 });
      b.cyl('plain', 0xb08f58, 1.52, 1.52, 0.22, 12, { y: -3.25 });
      for (const y of [-1.2, -2.6]) b.cyl('plain', 0x5f4a2c, 1.1 + (-y - 1) * 0.16, 1.1 + (-y - 1) * 0.16, 0.1, 12, { y });
      for (let i = 0; i < 8; i++) b.ball('plain', 0xb08f58, 0.1, 0, { x: Math.cos(i * 0.785) * 1.1, y: -1.6, z: Math.sin(i * 0.785) * 1.1 });
      b.box('plain', 0x2a2220, 0.24, 0.8, 0.24, { y: -0.1 });
    });
    this.bell.add(bronze);
    this.bell.position.set(bell.x, level.height(bell.x, bell.z) + 5.9, bell.z);
    this.bell.visible = false;
    const hoop = kit.own(new THREE.RingGeometry(0.955, 1, 72).rotateX(-Math.PI / 2));
    for (let i = 0; i < 5; i++) {
      const wave = new THREE.Mesh(hoop, kit.own(new THREE.MeshBasicMaterial({ color: 0xffe9c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
      wave.position.set(bell.x, level.height(bell.x, bell.z) + 0.12, bell.z);
      wave.visible = false;
      this.waves.push(wave);
      this.group.add(wave);
    }
    this.group.add(this.remains, this.bell);
  }

  private buildGates(level: Level, kit: Kit, calm: boolean): void {
    // Upright slats of pale fog, staggered in depth, each drifting on its own.
    const slats: THREE.BufferGeometry[] = [];
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(1.5, 5.6 - ((i * 7 + layer * 3) % 5) * 0.28);
      g.translate(-4.2 + i * 1.02 + layer * 0.3, g.parameters.height / 2 - 0.1, (layer - 1) * 0.22);
      const seed = new Float32Array(g.getAttribute('position').count).fill(layer * 2.1 + i * 1.37);
      g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
      slats.push(g);
    }
    const veil = kit.own(mergeGeometries(slats));
    for (const g of slats) g.dispose();
    for (const spec of level.gates) {
      const material = kit.own(new THREE.ShaderMaterial({
        uniforms: { uClock: calm ? { value: 0 } : clock, uShut: { value: 0 } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `attribute float seed; uniform float uClock; varying vec2 vUv; varying float vSeed;
          void main() { vUv = uv; vSeed = seed; vec3 p = position; p.x += sin(uClock * 0.5 + seed) * 0.35; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        fragmentShader: `uniform float uClock, uShut; varying vec2 vUv; varying float vSeed;
          void main() {
            float side = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
            float rise = 0.7 + 0.3 * sin(vUv.y * 9.0 - uClock * 1.2 + vSeed * 3.0);
            float a = side * rise * smoothstep(1.0, 0.6, vUv.y) * uShut * 0.85;
            gl_FragColor = vec4(mix(vec3(0.66, 0.66, 0.74), vec3(0.93, 0.94, 0.97), vUv.y), a);
          }`,
      }));
      const mesh = new THREE.Mesh(veil, material);
      mesh.renderOrder = 4;
      const group = new THREE.Group(), y = level.height(spec.x, spec.z);
      group.position.set(spec.x, y, spec.z);
      group.rotation.y = spec.yaw;
      // Posts that say "a gate goes here" even when it is open.
      const b = new Builder();
      for (const side of [-4.5, 4.5]) {
        b.box('concrete', 0x8f8c92, 0.55, 5.4, 0.75, { x: side, y: 2.3 });
        b.box('concrete', 0x6f6c74, 0.8, 0.3, 1, { x: side, y: 5.1 });
      }
      b.build(kit, group);
      group.add(mesh);
      this.group.add(group);
      this.gates.push({ id: spec.id, group, veil: mesh, k: 0, x: spec.x, z: spec.z });
    }
  }

  handle(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'boss' && e.stage === 'beaten' && this.atLake) this.bellHung = true;
      if (e.type === 'won') { this.bellHung = true; this.ringing = 9; }
    }
  }
  update(view: GameView, dt: number, time: number, reach: number, calm: boolean): void {
    const z = view.hero.pos.z;
    this.atLake = z > 440;
    const near = (p: Placed): boolean => Math.abs(p.z - z) < reach;
    let glow: Placed | null = null, best = 20;
    for (const s of this.shrines) {
      s.group.visible = near(s);
      const lit = view.litShrines.has(s.id);
      s.lit.visible = lit;
      s.unlit.visible = !lit;
      s.hand.rotation.z = calm ? 0 : Math.sin(time * 1.3 + s.id) * 0.07;
      const d = Math.hypot(s.x - view.hero.pos.x, s.z - z);
      if (lit && d < best) { best = d; glow = s; }
    }
    this.light.power = glow ? 1 : 0;
    if (glow) this.light.at.set(glow.x, glow.group.position.y + 1.7, glow.z);
    for (const p of this.pickups) {
      p.group.visible = !view.taken.has(p.id) && near(p);
      if (!calm) { p.float.rotation.y = time * 0.7; p.float.position.y = Math.sin(time * 1.6 + p.x) * 0.07; }
    }
    for (const g of this.gates) {
      g.group.visible = near(g);
      g.k = Math.max(0, Math.min(1, g.k + (view.shut.has(g.id) ? dt * 2.5 : -dt * 1.2)));
      g.veil.visible = g.k > 0.001;
      g.veil.material.uniforms.uShut!.value = g.k;
    }
    this.remains.visible = !!view.remains;
    if (view.remains) {
      this.remains.position.copy(view.remains.pos);
      if (!calm) this.remains.rotation.y = time;
    }
    // Hung once the Bell-Eater is gone; a reload learns it from the prompt or the corpse.
    if (view.prompt?.kind === 'bell' || view.foes.some((f) => f.kind === 'belleater' && f.state === 'dead')) this.bellHung = true;
    this.bell.visible = this.bellHung;
    this.ringing = Math.max(0, this.ringing - dt);
    this.rung = view.mode === 'won' ? this.rung + dt : 0;
    this.bell.rotation.x = calm ? 0 : Math.sin(this.rung * 3.4) * 0.34 * Math.min(1, this.ringing / 4);
    // One ring a stroke, each still travelling when the next leaves.
    this.waves.forEach((wave, i) => {
      const t = (this.rung - 0.45 - i * 1.15) / 3.6;
      wave.visible = view.mode === 'won' && t > 0 && t < 1;
      if (!wave.visible) return;
      wave.scale.setScalar(1.5 + (calm ? 0.35 : t) * 75);
      wave.material.opacity = 0.85 * (1 - t);
    });
  }

  dispose(): void {
    dropLamp(this.light);
  }
}
