/** The mountain: sky and light that follow the hero, and the scenery in chunks along the climb. */
import * as THREE from 'three';
import type { GameEvent, GameView, Level, ViewPart } from '../types';
import { buildGround } from './world/ground';
import { Builder, clock, Kit, scenery, sight } from './world/kit';
import { Live } from './world/live';
import type { Stalk } from './world/common';
import { buildProps } from './world/props';
import { Sky } from './world/sky';
import { paint } from './style';

/** Metres of z per chunk; the path only goes up z, so culling is one comparison. */
const SPAN = 30, FIRST = -40;

interface Chunk { group: THREE.Group; builder: Builder; stalks: Stalk[]; mid: number }

export class WorldView implements ViewPart {
  readonly group = new THREE.Group();
  private kit = new Kit();
  private scene: THREE.Scene;
  private sky: Sky;
  private live: Live;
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
    buildProps(level, { at: (z) => chunk(z).builder, stalks: (z) => chunk(z).stalks });
    this.live = new Live(level, this.kit, this.calm.matches);
    const bamboo = this.bamboo();
    for (const c of this.chunks.values()) {
      c.builder.build(this.kit, c.group);
      if (c.stalks.length) bamboo(c);
      this.group.add(c.group);
    }
    this.group.add(this.sky.group, this.live.group);
  }

  /** Two instanced meshes a chunk: ringed stalks and leaf cards near their tops, swaying together. */
  private bamboo(): (c: Chunk) => void {
    const kit = this.kit;
    // A stalk 12 m tall with a dark ring at each node.
    const stalk = kit.own(new THREE.CylinderGeometry(0.07, 0.11, 12, 5, 12, true).translate(0, 6, 0));
    const p = stalk.getAttribute('position');
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) colors.fill(Math.round(p.getY(i)) % 2 ? 1.1 : 0.68, i * 3, i * 3 + 3);
    stalk.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // Leaf sprays: flat cards at angles up the top third.
    const cards: number[] = [], uvs: number[] = [];
    for (let i = 0; i < 7; i++) {
      const y = 7 + i * 0.8, a = i * 2.4, out = 0.75;
      const card = new THREE.PlaneGeometry(1.9, 1.15).rotateX(-0.7).translate(0, 0, out).rotateY(a).translate(0, y, 0).toNonIndexed();
      cards.push(...card.getAttribute('position').array);
      uvs.push(...card.getAttribute('uv').array);
      card.dispose();
    }
    const leaves = kit.own(new THREE.BufferGeometry());
    leaves.setAttribute('position', new THREE.Float32BufferAttribute(cards, 3));
    leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    leaves.setAttribute('normal', new THREE.Float32BufferAttribute(cards.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const leafMap = kit.own(paint(32, 32, (c) => {
      for (let i = 0; i < 17; i++) {
        c.save();
        c.translate(16 + Math.sin(i * 2.7) * 9, 14 + Math.cos(i * 1.9) * 8);
        c.rotate(0.5 + Math.sin(i * 4.1) * 0.9);
        c.fillStyle = i % 3 ? '#f4ffe8' : '#b9cca8';
        c.beginPath();
        c.moveTo(-8, 0); c.lineTo(0, -2.2); c.lineTo(8, 0); c.lineTo(0, 2.2);
        c.fill();
        c.restore();
      }
    }));
    const sway = this.calm.matches ? 0 : 0.35;
    const wood = kit.own(scenery(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), sway));
    const green = kit.own(scenery(new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.5, side: THREE.DoubleSide }), sway));
    const dummy = new THREE.Object3D(), tint = new THREE.Color(), young = new THREE.Color(0x83a564), old = new THREE.Color(0x536f4c);
    return (c) => {
      const stems = new THREE.InstancedMesh(stalk, wood, c.stalks.length);
      const tops = new THREE.InstancedMesh(leaves, green, c.stalks.length);
      c.stalks.forEach((s, i) => {
        dummy.position.set(s.x, s.base, s.z);
        dummy.rotation.set(Math.sin(s.turn * 3) * 0.035, s.turn, Math.cos(s.turn * 5) * 0.035);
        dummy.scale.set(s.thick, s.height / 12, s.thick);
        dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);
        tops.setMatrixAt(i, dummy.matrix);
        stems.setColorAt(i, tint.copy(old).lerp(young, s.tint));
        tops.setColorAt(i, tint.copy(old).lerp(young, 1 - s.tint * 0.6));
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
    this.live.update(view, dt, time, reach, calm);
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
    this.live.dispose();
    this.kit.dispose();
    this.group.clear();
    this.scene.fog = null;
  }
}
