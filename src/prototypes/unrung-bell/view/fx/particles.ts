/** Fixed pools of particles. When one is full the oldest slot is reused. */
import * as THREE from 'three';
import { MODE, type Layer } from './sprites';

export class Particle {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  gravity = 0; drag = 0;
  age = 0; life = 0; delay = 0;
  /** Width at birth and death; height is width times `tall`. */
  from = 0.2; to = 0.2; tall = 1;
  rot = 0; spin = 0;
  alpha = 1;
  /** 0-1: the fraction of life before it starts fading. */
  hold = 0.5;
  tile = 0; mode = 0;
  /** Seconds of travel a stretched one smears over. */
  stretch = 0.05;
  floor = -1e9;
  /** Flies to the hero once it has spread. */
  homing = false;
  readonly color = new THREE.Color();
}

export class Pool {
  private items: Particle[];
  private next = 0;

  constructor(size: number) {
    this.items = Array.from({ length: size }, () => new Particle());
  }

  spawn(x: number, y: number, z: number, tile: number, color: THREE.Color, size: number, life: number): Particle {
    const p = this.items[this.next]!;
    this.next = (this.next + 1) % this.items.length;
    p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0;
    p.gravity = p.drag = p.age = p.delay = p.rot = p.spin = 0;
    p.from = p.to = size;
    p.tall = 1; p.alpha = 1; p.hold = 0.5; p.mode = MODE.face; p.stretch = 0.05; p.floor = -1e9; p.homing = false;
    p.tile = tile;
    p.life = life;
    p.color.copy(color);
    return p;
  }

  clear(): void {
    for (const p of this.items) p.life = 0;
  }

  update(dt: number, layer: Layer, hx: number, hy: number, hz: number): void {
    for (const p of this.items) {
      if (p.age >= p.life) continue;
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      const k = p.age / p.life;
      if (p.homing && p.age > 0.35) {
        const dx = hx - p.x, dy = hy - p.y, dz = hz - p.z, d = Math.hypot(dx, dy, dz);
        if (d < 0.35) { p.life = 0; continue; }
        const speed = Math.min(16, 3 + (p.age - 0.35) * 22), turn = 1 - Math.exp(-dt * 9);
        p.vx += ((dx / d) * speed - p.vx) * turn;
        p.vy += ((dy / d) * speed - p.vy) * turn;
        p.vz += ((dz / d) * speed - p.vz) * turn;
      }
      const w = p.from + (p.to - p.from) * (1 - (1 - k) * (1 - k));
      const fade = k < p.hold ? 1 : 1 - (k - p.hold) / (1 - p.hold);
      if (p.mode === MODE.stretch) {
        const sx = p.vx * p.stretch, sy = p.vy * p.stretch, sz = p.vz * p.stretch;
        layer.add(p.x - sx / 2, p.y - sy / 2, p.z - sz / 2, w, w * p.tall, p.rot, p.tile, p.mode, p.color, p.alpha * fade, sx, sy, sz);
      } else layer.add(p.x, p.y, p.z, w, w * p.tall, p.rot, p.tile, p.mode, p.color, p.alpha * fade);
      // Drawn first, so a burst is at full size where it happened on its first frame.
      const keep = Math.exp(-p.drag * dt);
      p.vx *= keep; p.vz *= keep; p.vy = p.vy * keep - p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) {
        p.y = p.floor;
        p.vy = Math.abs(p.vy) * 0.3;
        p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5;
      }
      if (p.mode !== MODE.ground || p.spin) p.rot += p.spin * dt;
      p.age += dt;
    }
  }
}
