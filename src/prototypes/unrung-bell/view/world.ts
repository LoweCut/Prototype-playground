/** The climb: sky and light that follow the hero, and the scenery in chunks along the climb. */
import * as THREE from 'three';
import { sides, type SideId } from '../sim/level';
import type { GameEvent, GameView, Level, ViewPart } from '../types';
import { buildGround } from './world/ground';
import { Builder, clock, Kit, scenery, sight } from './world/kit';
import { Live } from './world/live';
import type { Stalk } from './world/common';
import { buildProps } from './world/props';
import { Sky } from './world/sky';
import { clearLamps } from './ink';

/** Metres of z per chunk; the path only goes up z, so culling is one comparison. */
const SPAN = 30, FIRST = -40;

interface Chunk { group: THREE.Group; builder: Builder; stalks: Stalk[]; mid: number }

export class WorldView implements ViewPart {
  readonly group = new THREE.Group();
  private kit = new Kit();
  private scene: THREE.Scene;
  private sky: Sky;
  private live: Live;
  private courts = new Map<SideId, { group: THREE.Group; builder: Builder }>();
  private chunks = new Map<number, Chunk>();
  /** 0-1: the sky warming once the bell has rung. */
  private dawn = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(level: Level, scene: THREE.Scene) {
    this.scene = scene;
    this.sky = new Sky(this.kit, scene);
    const chunk = (z: number): Chunk => {
      const i = Math.floor((z - FIRST) / SPAN);
      let c = this.chunks.get(i);
      if (!c) this.chunks.set(i, (c = { group: new THREE.Group(), builder: new Builder(), stalks: [], mid: FIRST + (i + 0.5) * SPAN }));
      return c;
    };
    buildGround(level, (z) => chunk(z).builder);
    const court = (id: SideId): Builder => {
      let c = this.courts.get(id);
      if (!c) this.courts.set(id, (c = { group: new THREE.Group(), builder: new Builder() }));
      return c.builder;
    };
    buildProps(level, { at: (z) => chunk(z).builder, stalks: (z) => chunk(z).stalks, side: court });
    for (const [id, c] of this.courts) { c.builder.build(this.kit, c.group); c.group.name = `court-${id}`;
      // A dam or a furnace stands higher than the sun is low: it must not throw shade over the fight.
      for (const mesh of c.group.children) mesh.castShadow = false;
      this.group.add(c.group);
    }
    this.live = new Live(level, this.kit, this.calm.matches);
    const plant = this.cypress();
    for (const c of this.chunks.values()) {
      c.builder.build(this.kit, c.group);
      if (c.stalks.length) plant(c);
      this.group.add(c.group);
    }
    this.group.add(this.sky.group, this.live.group);
  }

  /** Two instanced meshes a chunk: thorned trunks and flame-shaped crowns of black cypress, swaying together. */
  private cypress(): (c: Chunk) => void {
    const kit = this.kit;
    const shape = (points: number[], light: number[]): THREE.BufferGeometry => {
      const g = kit.own(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(light.flatMap((k) => [k, k, k]), 3));
      g.computeVertexNormals();
      return g;
    };
    type V = [number, number, number];
    const around = (a: number, r: number, y: number): V => [Math.cos(a) * r, y, Math.sin(a) * r];
    // Both are 12 m tall and about 1.3 m in radius before scaling.
    const wood: number[] = [], woodLight: number[] = [];
    const spike = (base: V, tip: V, w: number): void => {
      for (let i = 0; i < 3; i++) {
        const corner = (k: number): V => [base[0] + Math.cos(k * 2.1) * w, base[1], base[2] + Math.sin(k * 2.1) * w];
        wood.push(...corner(i + 1), ...corner(i), ...tip);
        woodLight.push(0.8, 0.8, 1.2);
      }
    };
    spike([0, 0, 0], [0.1, 7, 0], 0.34);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 0.7 + i * 0.42;
      spike(around(a, 0.1, y), around(a + 0.3, 1.1 - i * 0.05, y + 0.45 + (i % 3) * 0.2), 0.09);
    }
    const leaf: number[] = [], leafLight: number[] = [];
    const tri = (a: V, b: V, c: V, ka: number, kb: number, kc: number): void => { leaf.push(...a, ...b, ...c); leafLight.push(ka, kb, kc); };
    const girth = (t: number): number => 1.15 * Math.sin(Math.PI * Math.min(0.93, 0.16 + t * 0.8)) ** 0.8 * (1 - t * 0.35);
    const tiers = 9, sides = 8;
    for (let n = 0; n < tiers; n++) {
      const t = n / tiers, y = 2.4 + t * 8.2, r = girth(t), top = girth((n + 1) / tiers), turn = n * 0.55;
      for (let i = 0; i < sides; i++) {
        const a = turn + (i / sides) * Math.PI * 2, b = turn + ((i + 1) / sides) * Math.PI * 2, m = (a + b) / 2;
        // A dark core, and a tongue of foliage licking up and out of it.
        tri(around(a, r * 0.72, y), around(a, top * 0.6, y + 1.2), around(b, r * 0.72, y), 0.6, 0.8, 0.6);
        tri(around(b, r * 0.72, y), around(a, top * 0.6, y + 1.2), around(b, top * 0.6, y + 1.2), 0.6, 0.8, 0.8);
        tri(around(a, r * 0.66, y + 0.2), around(m + 0.25, r * (1.06 + (i % 3) * 0.09), y + 1.35 + (i % 2) * 0.35), around(b, r * 0.66, y + 0.2), 0.75, 1.5, 0.75);
      }
    }
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2;
      tri(around(a, girth(1) * 0.7, 10.5), [0.25, 12.6, 0], around(b, girth(1) * 0.7, 10.5), 0.8, 1.4, 0.8);
      tri(around(a, girth(0) * 0.7, 2.4), around(b, girth(0) * 0.7, 2.4), [0, 1.9, 0], 0.6, 0.6, 0.5);
    }
    const trunk = shape(wood, woodLight), crown = shape(leaf, leafLight);
    const sway = this.calm.matches ? 0 : 0.18;
    const look = kit.own(scenery(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), sway));
    const dummy = new THREE.Object3D(), tint = new THREE.Color(), one = new THREE.Color(0x1f5a4c), other = new THREE.Color(0x14383f), bark = new THREE.Color(0x2a2a38);
    return (c) => {
      const stems = new THREE.InstancedMesh(trunk, look, c.stalks.length);
      const tops = new THREE.InstancedMesh(crown, look, c.stalks.length);
      c.stalks.forEach((s, i) => {
        dummy.position.set(s.x, s.base, s.z);
        dummy.rotation.set(Math.sin(s.turn * 3) * 0.03, s.turn, Math.cos(s.turn * 5) * 0.03);
        dummy.scale.set(s.thick, s.height / 12, s.thick);
        dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);
        tops.setMatrixAt(i, dummy.matrix);
        stems.setColorAt(i, bark);
        tops.setColorAt(i, tint.copy(one).lerp(other, s.tint));
      });
      stems.computeBoundingSphere();
      tops.computeBoundingSphere();
      stems.castShadow = stems.receiveShadow = tops.castShadow = tops.receiveShadow = true;
      c.group.add(stems, tops);
    };
  }

  handle(events: readonly GameEvent[]): void {
    this.live.handle(events);
  }

  update(view: GameView, dt: number, time: number): void {
    const calm = this.calm.matches;
    clock.value = calm ? 0 : time;
    const hero = view.hero.pos;
    sight.value.set(hero.x, hero.y, hero.z);
    this.dawn = view.mode === 'won' ? Math.min(1, this.dawn + dt / 5.5) : 0;
    this.sky.update(hero, this.dawn);
    const reach = this.sky.far + 8;
    for (const c of this.chunks.values()) c.group.visible = Math.abs(c.mid - hero.z) < reach + SPAN / 2;
    // Past this an arena is mostly fog, and not worth its triangles.
    for (const [id, c] of this.courts) c.group.visible = Math.hypot(sides[id].x - hero.x, sides[id].z - hero.z) < Math.min(80, reach);
    this.live.update(view, dt, time, reach, calm);
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
    this.live.dispose();
    this.kit.dispose();
    // The regions light their own braziers while building.
    clearLamps();
    this.group.clear();
    this.scene.fog = null;
  }
}
