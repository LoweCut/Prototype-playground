/** What the five neighbours share: one atlas, facing, a 12-a-second drawing clock, the twitch that's slightly wrong. */
import * as THREE from 'three';
import type { Frame, Npc } from '../../types';
import { Atlas, bindFx, Build, newFx, seeded, type Fx, type Patch } from '../kit';
import { turnRoot } from '../hero/poses';
import type { Lamp } from '../foes/model';

export type V = readonly [number, number, number];
export interface Twitcher { node: THREE.Object3D; at: THREE.Vector3; turn: number }

/** Atlas and materials for all of them; geometry belongs to the villager that made it. */
export class PeopleKit {
  readonly atlas = new Atlas(512, 23);
  dispose(): void { this.atlas.dispose(); }
}

/** What a villager's `draw` is told each time a new drawing is due. */
export interface Beat {
  /** Stepped seconds, offset per person. */ t: number;
  /** 0-1 of a flat run, and distance walked in tiles. */ speed: number; stride: number;
  mood: Npc['mood']; talking: boolean;
  /** Which of the two talking mouths, and whether the eyes are shut. */ mouth: boolean; blink: boolean;
  /** Since the mood last changed. */ since: number;
}

export abstract class Villager {
  readonly root = new THREE.Group(); readonly fx: Fx = newFx();
  /** Feet at the origin, facing +Z. */ protected readonly body = new THREE.Group();
  protected readonly random: () => number;
  private readonly twitchy: Twitcher[] = []; private twitched: Twitcher | null = null; private twitchIn = 1.5; private twitchFor = 0;
  private turn = 1; private tick = -1; private mood: Npc['mood'] | null = null; private since = 0; private blinkIn = 2; private fresh = true;
  protected readonly beat: Beat = { t: 0, speed: 0, stride: 0, mood: 'idle', talking: false, mouth: false, blink: false, since: 0 };
  private readonly made: THREE.BufferGeometry[] = [];

  constructor(protected readonly kit: PeopleKit, seed: number) { this.root.add(this.body); this.random = seeded(seed * 911 + 3); }

  /** A mesh on a pivot. `twitch`: may slip out of place for a drawing or two. */
  protected part(parent: THREE.Object3D, draw: (b: Build) => void, at: V = [0, 0, 0], twitch = false): THREE.Mesh {
    const b = new Build(); draw(b); const g = b.geometry(); this.made.push(g);
    const m = new THREE.Mesh(g, this.kit.atlas.material); m.position.set(...at); parent.add(m);
    if (twitch) this.twitches(m);
    return m;
  }
  protected twitches(node: THREE.Object3D): void { this.twitchy.push({ node, at: node.position.clone(), turn: node.rotation.z }); }
  protected pivot(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  /** One card per expression on the front of a head; `show` picks. */
  protected faces<K extends string>(parent: THREE.Object3D, at: V, size: readonly [number, number], patches: Record<K, Patch>): (k: K) => void {
    const all = (Object.keys(patches) as K[]).map((k) => [k, this.part(parent, (b) => { b.card({ size, patch: patches[k] }); }, at)] as const);
    const show = (k: K): void => { for (let i = 0; i < all.length; i++) all[i]![1].visible = all[i]![0] === k; };
    show(all[0]![0]); return show;
  }
  /** Call at the end of a constructor. */
  protected ready(): void { bindFx(this.root, this.fx); }

  /** Forget the past: the next update faces and poses at once. */
  reset(): void { this.fresh = true; this.tick = -1; this.mood = null; }

  update(n: Npc, frame: Frame, lamp: Lamp): void {
    const dt = Math.min(frame.dt, 0.05), B = this.beat;
    this.turn = this.fresh ? n.facing : this.turn + Math.max(-dt * 11, Math.min(dt * 11, n.facing - this.turn));
    this.root.position.set(n.x, n.y, -0.2); turnRoot(this.root, this.turn);
    B.stride += Math.abs(n.vx) * dt; B.speed = Math.min(1, Math.abs(n.vx) / 6);
    const tick = Math.floor((frame.time + this.offset) * 12);
    const mood = n.mood === 'walk' && B.speed < 0.04 ? 'idle' : n.mood;
    if (mood !== this.mood) { this.mood = mood; this.since = 0; this.tick = -1; }
    this.since += dt;
    const stepped = tick !== this.tick || this.fresh;
    if (stepped) {
      this.tick = tick; B.t = tick / 12; B.mood = mood; B.talking = n.talking; B.since = this.since;
      B.mouth = n.talking && ((tick * 7 + (tick >> 2)) % 5) < 2;
      if ((this.blinkIn -= 1 / 12) <= 0) { B.blink = true; if (this.blinkIn < -0.12) this.blinkIn = 1.6 + this.random() * 4; } else B.blink = false;
      this.draw(B);
      this.twitch(frame.calm);
    }
    this.live(n, frame, lamp, dt, stepped);
    this.fresh = false;
  }
  protected offset = 0;

  /** One part slips a hair out of place, holds, and goes back. Never in calm mode. */
  private twitch(calm: boolean): void {
    const w = this.twitched;
    if (w) { if ((this.twitchFor -= 1) <= 0) { w.node.position.copy(w.at); w.node.rotation.z = w.turn; this.twitched = null; } return; }
    if (calm || !this.twitchy.length || (this.twitchIn -= 1 / 12) > 0) return;
    this.twitchIn = 0.8 + this.random() * 2.4; this.twitchFor = 1 + Math.floor(this.random() * 2);
    const p = this.twitchy[Math.floor(this.random() * this.twitchy.length)]!; this.twitched = p;
    const s = this.random() < 0.5 ? -1 : 1; p.node.position.x = p.at.x + s * 0.035; p.node.position.y = p.at.y + 0.025; p.node.rotation.z = p.turn + s * 0.07;
  }

  /** A new drawing: set joints from the beat. */
  protected abstract draw(beat: Beat): void;
  /** Every frame: springs, lamps. */
  protected live(_n: Npc, _frame: Frame, _lamp: Lamp, _dt: number, _stepped: boolean): void {}

  dispose(): void { for (const g of this.made) g.dispose(); this.made.length = 0; this.root.removeFromParent(); }
}
