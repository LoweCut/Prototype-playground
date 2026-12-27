/** Everything loose: chips, dust, leaves, sparks, motes. One fixed pool; the least important goes first when it's full. */
import type { World } from '../../sim/grid';
import type { RGB } from '../kit';
import type { Cubes, Sheet } from './draw';

/**
 * chunk: tumbling box that bounces, settles, lies there and shrinks away.   dust: hangs, swells, thins.
 * flake: leaf, feather, paper, petal: flutters down and lies flat.          shard: long splinter along its flight.
 * spark: a bright streak, no weight to it.                                  mote: a gold bit that flies to whoever it's for.
 */
export type Loose = 'chunk' | 'dust' | 'flake' | 'shard' | 'spark' | 'mote';
export class Bit {
  live = false; kind: Loose = 'chunk'; x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; size = 0.1; life = 1; age = 0; c: RGB = [1, 1, 1]; glow = 0; gravity = 0; drag = 0;
  rx = 0; ry = 0; rz = 0; spin = 0; rest = false; /** 0 filler, 1 normal, 2 matters */ rank = 1; seed = 0; /** seconds before it shows */ wait = 0;
}
export const CAP = 400;

export class Bits {
  private readonly pool = Array.from({ length: CAP }, () => new Bit()); private cursor = 0; count = 0;
  /** Share of the filler that gets made: down in reduced motion. */ thin = 1;
  constructor(private readonly random: () => number) {}
  private slot(rank: number): Bit {
    for (let i = 0; i < CAP; i++) { const b = this.pool[(this.cursor + i) % CAP]!; if (!b.live) { this.cursor = (this.cursor + i + 1) % CAP; return b; } }
    let worst = this.pool[0]!, score = -1;
    for (const b of this.pool) { const s = (b.rank <= rank ? 10 : 0) + (b.rest ? 5 : 0) + (2 - b.rank) * 2 + b.age / b.life; if (s > score) { score = s; worst = b; } }
    return worst;
  }
  add(kind: Loose, x: number, y: number, vx: number, vy: number, size: number, life: number, c: RGB, glow = 0): Bit {
    const r = this.random, b = this.slot(1);
    b.live = true; b.kind = kind; b.x = x; b.y = y; b.z = 0.3 + r() * 0.5; b.vx = vx; b.vy = vy; b.vz = (r() - 0.4) * 1.5; b.size = size; b.life = life; b.age = 0; b.c = c; b.glow = glow; b.rest = false; b.rank = 1; b.seed = r() * 100; b.wait = 0;
    b.rx = r() * 6; b.ry = r() * 6; b.rz = r() * 6; b.spin = (r() - 0.5) * 24;
    b.gravity = kind === 'chunk' || kind === 'shard' ? 34 : kind === 'flake' ? 7 : 0; b.drag = kind === 'dust' ? 4.5 : kind === 'flake' ? 2.6 : kind === 'spark' ? 5 : kind === 'mote' ? 2 : 0.4;
    return b;
  }
  clear(): void { for (const b of this.pool) b.live = false; }

  update(dt: number, world: World, heroX: number, heroY: number): void {
    let n = 0;
    for (const b of this.pool) {
      if (!b.live) continue; n++;
      if (b.wait > 0) { b.wait -= dt; continue; }
      b.age += dt; if (b.age >= b.life) { b.live = false; continue; }
      if (b.kind === 'mote') {
        // Out first, then home, faster and faster: it can't miss.
        const k = Math.min(1, b.age / b.life), pull = 1 - Math.exp(-dt * (1 + 22 * k * k)); b.vx *= Math.exp(-dt * b.drag); b.vy *= Math.exp(-dt * b.drag);
        b.x += b.vx * dt * (1 - k) + (heroX - b.x) * pull * k; b.y += b.vy * dt * (1 - k) + (heroY - b.y) * pull * k; if (k > 0.35 && Math.hypot(heroX - b.x, heroY - b.y) < 0.35) b.live = false; continue;
      }
      if (b.rest) { if (!world.solid(Math.floor(b.x), Math.floor(b.y - 0.08 - b.size / 2)) && !world.platform(Math.floor(b.x), Math.floor(b.y - 0.08 - b.size / 2))) { b.rest = false; b.vy = 0; } else continue; }
      const drag = Math.exp(-dt * b.drag); b.vx *= drag; b.vy = b.vy * drag - b.gravity * dt; b.vz *= drag;
      if (b.kind === 'flake') { b.vx += Math.sin(b.age * 5 + b.seed) * 9 * dt; b.rx += b.spin * 0.25 * dt; b.rz = Math.sin(b.age * 4 + b.seed) * 0.8; }
      else if (b.kind === 'chunk') { b.rx += b.spin * dt; b.rz += b.spin * 0.7 * dt; }
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt; b.z += b.vz * dt; if (b.z > 1.3) b.z = 1.3;
      if (b.kind === 'dust' || b.kind === 'spark') { b.x = nx; b.y = ny; continue; }
      const inside = world.solid(Math.floor(b.x), Math.floor(b.y));   // born in front of a tile: falls clear first
      if (!inside && world.solid(Math.floor(nx), Math.floor(b.y))) b.vx *= -0.35; else b.x = nx;
      const foot = ny - b.size / 2, ty = Math.floor(foot);
      if (!inside && b.vy < 0 && (world.solid(Math.floor(b.x), ty) || (world.platform(Math.floor(b.x), ty) && b.y - b.size / 2 >= ty + 0.9))) {
        b.y = ty + 1 + b.size / 2;
        if (b.kind !== 'chunk' || b.vy > -5) { b.rest = true; b.vx = b.vy = 0; b.rx = Math.round(b.rx / 1.5708) * 1.5708; b.rz = b.kind === 'chunk' ? Math.round(b.rz / 1.5708) * 1.5708 : 0; b.rank = 0; }
        else { b.vy *= -0.38; b.vx *= 0.6; b.spin *= -0.6; }
      } else if (!inside && b.vy > 0 && world.solid(Math.floor(b.x), Math.floor(ny + b.size / 2))) b.vy = 0; else b.y = ny;
    }
    this.count = n;
  }

  draw(cubes: Cubes, sheet: Sheet, over: Sheet, time: number): void {
    for (const b of this.pool) {
      if (!b.live || b.wait > 0) continue;
      const k = b.age / b.life;
      switch (b.kind) {
        case 'chunk': { const s = b.size * (k > 0.8 ? (1 - k) / 0.2 : 1); cubes.put(b.x, b.y - (b.size - s) / 2, b.z, s, s, s, b.rx, b.ry, b.rz, b.c, b.glow, b.rest ? 0.82 : 1); break; }
        case 'dust': { const s = b.size * (0.75 + 0.9 * Math.min(1, k * 3)) * (1 - k * k); cubes.put(b.x, b.y, b.z, s, s, s, b.rx, b.ry, b.rz + k * 0.8, b.c, b.glow); break; }
        case 'flake': { const s = b.size * (k > 0.85 ? (1 - k) / 0.15 : 1); cubes.put(b.x, b.y, b.z, s * 1.7, s * 0.3, s, b.rest ? 0 : b.rx, b.ry, b.rz, b.c, b.glow); break; }
        case 'shard': { const s = b.size * (k > 0.8 ? (1 - k) / 0.2 : 1); cubes.put(b.x, b.y, b.z, s * 3, s * 0.7, s * 0.7, 0, 0, b.rest ? 0.05 : Math.atan2(b.vy, b.vx), b.c, b.glow, b.rest ? 0.82 : 1); break; }
        case 'spark': { const v = Math.hypot(b.vx, b.vy) || 1, l = b.size + v * 0.035, w = Math.max(0.05, b.size * (1 - k)); over.z = b.z; over.ink(b.c, b.glow, 1); over.line(b.x - (b.vx / v) * l, b.y - (b.vy / v) * l, b.x, b.y, w * 0.4, w); break; }
        case 'mote': { const s = b.size * (0.8 + 0.3 * Math.sin(time * 14 + b.seed)); sheet.z = 1.15; sheet.ink(b.c, 1); sheet.rect(b.x, b.y, s, s, 0.785); break; }
      }
    }
  }
}
