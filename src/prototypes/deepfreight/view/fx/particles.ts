/** Loose bits: sparks, drops, smoke, planks. One capped pool; when it's full the least important goes first. */
import * as THREE from 'three';
import { waterHeight } from '../waves';
import type { SolidName, Solids } from './batch';

const CAP = 400;
export interface Bit {
  shape: SolidName;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; color: THREE.Color;
  /** Size at the start and at the end, in metres. */
  from: number; to: number;
  /** Length over width, laid along the flight. */
  stretch: number;
  gravity: number; drag: number; spin: number;
  /** At the water: nothing, sink with a plip, or bob there until it goes under. */
  water: 'pass' | 'plip' | 'float';
  /** Higher survives longer when the pool is full. */
  rank: number;
}
interface Live extends Bit { age: number; turn: number; afloat: boolean }

export class Particles {
  private live: Live[] = [];
  /** Called when a drop meets the sea. */
  onPlip: (x: number, z: number, size: number) => void = () => {};

  add(b: Partial<Bit> & Pick<Bit, 'shape' | 'x' | 'y' | 'z' | 'color'>): void {
    if (this.live.length >= CAP) {
      let worst = 0;
      const score = (l: Live) => l.rank * 10 + (1 - l.age / l.life);
      for (let i = 1; i < this.live.length; i++) if (score(this.live[i]!) < score(this.live[worst]!)) worst = i;
      if (this.live[worst]!.rank > (b.rank ?? 1)) return;
      this.live.splice(worst, 1);
    }
    this.live.push({ vx: 0, vy: 0, vz: 0, life: 0.4, from: 0.2, to: 0, stretch: 1, gravity: 0, drag: 0, spin: 0, water: 'pass', rank: 1, ...b, age: 0, turn: Math.random() * 6, afloat: false });
  }
  clear(): void { this.live.length = 0; }

  draw(solids: Record<SolidName, Solids>, dt: number, time: number, eye: THREE.Vector3): void {
    const live = this.live;
    let kept = 0;
    for (const b of live) {
      const first = b.age === 0;
      b.age += dt;
      if (b.age >= b.life) continue;
      const k = b.age / b.life;
      // Drawn where it was born on its first frame, at full size.
      if (!first && dt > 0) {
        const slow = Math.exp(-b.drag * dt);
        b.vx *= slow; b.vz *= slow; b.vy = b.vy * slow - b.gravity * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.turn += b.spin * dt;
        if (b.water !== 'pass' && (b.afloat || b.vy < 0)) {
          const sea = waterHeight(b.x, b.z, time);
          if (b.y < sea || b.afloat) {
            if (!b.afloat) this.onPlip(b.x, b.z, b.from);
            if (b.water === 'plip') continue;
            b.afloat = true;
            b.gravity = 0; b.vy = 0; b.drag = 1.5; b.spin *= 0.9;
            b.y = sea - (k > 0.75 ? (k - 0.75) * 2.4 : 0);
          }
        }
      }
      // Nothing flies in the player's face: it shrinks away as it nears the lens.
      const clear = Math.min(1, Math.max(0, (Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z) - 4) / 5));
      const s = clear * (b.water === 'float' ? b.from : (b.from + (b.to - b.from) * k ** 0.7) * (b.to > 0 && k > 0.7 ? (1 - k) / 0.3 : 1));
      const along = b.stretch !== 1;
      solids[b.shape].add(b.x, b.y, b.z, along ? b.vx : Math.sin(b.turn), along ? b.vy : b.afloat ? 0.15 : Math.cos(b.turn * 0.7), along ? b.vz : Math.cos(b.turn), s, b.shape === 'plank' ? s * 0.4 : s, s * b.stretch * (b.shape === 'plank' && !along ? 1.6 : 1), along ? 0 : b.turn, b.color);
      live[kept++] = b;
    }
    live.length = kept;
  }
}
