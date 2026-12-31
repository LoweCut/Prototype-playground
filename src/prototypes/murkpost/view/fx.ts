/** Sparks, dust, flashes and ink. Everything is pooled and full size on its first frame. */
import * as THREE from 'three';
import type { Status } from '../types';

export type HitKind = 'slash' | 'thud' | 'pierce';

const CHUNKS = 320, SPLATS = 70, FLASHES = 10, RINGS = 8, SHOTS = 6;
type Shape = 'star' | 'slash' | 'pierce' | 'glow';

interface Chunk {
  life: number; age: number; size: number; stretch: number; gravity: number; drag: number; ink: boolean;
  p: THREE.Vector3; v: THREE.Vector3; spin: number; angle: number;
}
interface Flash { sprite: THREE.Sprite; age: number; life: number; size: number; grow: number }
interface Ring { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; age: number; life: number; from: number; to: number; rise: number }
interface Shot { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; age: number; life: number; trail: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

function sprite(shape: Shape): THREE.CanvasTexture {
  const S = 32, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.translate(S / 2, S / 2);
  g.fillStyle = '#fff';
  const spikes = (n: number, long: number, short: number) => {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, d = i % 2 ? short : long * (i % 4 ? 0.7 : 1);
      g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    g.fill();
  };
  if (shape === 'star') spikes(8, 16, 5);
  else if (shape === 'pierce') spikes(4, 16, 2.5);
  else if (shape === 'slash') {
    g.beginPath();
    g.moveTo(-16, 3); g.quadraticCurveTo(0, -11, 16, 3); g.quadraticCurveTo(0, -3, -16, 3);
    g.fill();
  } else {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 16);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(-16, -16, 32, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Fx {
  readonly group = new THREE.Group();
  reduced = false;
  private textures: Record<Shape, THREE.CanvasTexture> = { star: sprite('star'), slash: sprite('slash'), pierce: sprite('pierce'), glow: sprite('glow') };
  private cube = new THREE.BoxGeometry(1, 1, 1);
  private chunkMaterial = new THREE.MeshBasicMaterial({ fog: false });
  private chunks: THREE.InstancedMesh;
  private parts: Chunk[] = [];
  private next = 0;
  private splatGeometry: THREE.BufferGeometry;
  private splatMaterial = new THREE.MeshBasicMaterial({
    color: 0x161a3a, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  });
  private splats: THREE.InstancedMesh;
  private splatNext = 0;
  private flashes: Flash[] = [];
  private flashNext = 0;
  private ringGeometry = new THREE.RingGeometry(0.78, 1, 14);
  private rings: Ring[] = [];
  private ringNext = 0;
  private shotGeometry = new THREE.OctahedronGeometry(0.11, 0);
  private shots: Shot[] = [];
  private shotNext = 0;
  private dummy = new THREE.Object3D();
  private colour = new THREE.Color();

  constructor() {
    this.chunks = new THREE.InstancedMesh(this.cube, this.chunkMaterial, CHUNKS);
    this.chunks.frustumCulled = false;
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < CHUNKS; i++) {
      this.chunks.setMatrixAt(i, hidden);
      this.chunks.setColorAt(i, this.colour.setHex(0xffffff));
      this.parts.push({ life: 0, age: 0, size: 0, stretch: 1, gravity: 0, drag: 0, ink: false, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, angle: 0 });
    }
    // A ragged blot lying flat.
    const splat = new THREE.CircleGeometry(1, 11);
    const p = splat.getAttribute('position');
    for (let i = 1; i < p.count - 1; i++) {
      const k = i % 2 ? rand(0.95, 1.35) : rand(0.55, 0.85);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    p.setXY(p.count - 1, p.getX(1), p.getY(1));
    splat.rotateX(-Math.PI / 2);
    this.splatGeometry = splat;
    this.splats = new THREE.InstancedMesh(splat, this.splatMaterial, SPLATS);
    this.splats.frustumCulled = false;
    this.splats.count = 0;
    this.group.add(this.chunks, this.splats);

    for (let i = 0; i < FLASHES; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.star, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      s.visible = false;
      s.renderOrder = 6;
      this.group.add(s);
      this.flashes.push({ sprite: s, age: 0, life: 0, size: 1, grow: 0 });
    }
    for (let i = 0; i < RINGS; i++) {
      const mesh = new THREE.Mesh(this.ringGeometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.rings.push({ mesh, age: 0, life: 0, from: 0, to: 1, rise: 0 });
    }
    for (let i = 0; i < SHOTS; i++) {
      const mesh = new THREE.Mesh(this.shotGeometry, new THREE.MeshBasicMaterial({ color: 0xfff0c8, fog: false }));
      mesh.visible = false;
      this.group.add(mesh);
      this.shots.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 0, life: 0, trail: 0 });
    }
  }

  private emit(pos: THREE.Vector3, v: [number, number, number], color: number, size: number, life: number, o: { gravity?: number; drag?: number; stretch?: number; ink?: boolean; spread?: number } = {}): void {
    const i = this.next;
    this.next = (this.next + 1) % CHUNKS;
    const c = this.parts[i]!, s = o.spread ?? 0.06;
    c.p.set(pos.x + rand(-s, s), pos.y + rand(-s, s), pos.z + rand(-s, s));
    c.v.set(v[0], v[1], v[2]);
    c.age = 0; c.life = life; c.size = size;
    c.gravity = o.gravity ?? 0; c.drag = o.drag ?? 0; c.stretch = o.stretch ?? 1; c.ink = o.ink ?? false;
    c.angle = rand(0, 6); c.spin = rand(-9, 9);
    this.chunks.setColorAt(i, this.colour.setHex(color));
    this.chunks.instanceColor!.needsUpdate = true;
    this.place(i, c, 1);
    this.chunks.instanceMatrix.needsUpdate = true;
  }

  private burst(pos: THREE.Vector3, n: number, colors: readonly number[], speed: number, size: number, life: number, o: { gravity?: number; drag?: number; stretch?: number; up?: number; dirX?: number; fan?: number } = {}): void {
    if (this.reduced) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) {
      const a = o.fan === undefined ? rand(0, Math.PI * 2) : Math.atan2(0, o.dirX ?? 1) + rand(-o.fan, o.fan);
      const s = speed * rand(0.4, 1);
      this.emit(pos, [Math.cos(a) * s, Math.sin(a) * s + (o.up ?? 0), rand(-0.3, 0.6) * s * 0.5], any(colors), size * rand(0.6, 1.3), life * rand(0.6, 1.2), o);
    }
  }

  private flash(pos: THREE.Vector3, shape: Shape, color: number, size: number, life: number, angle = 0, grow = 0): void {
    const f = this.flashes[this.flashNext]!;
    this.flashNext = (this.flashNext + 1) % FLASHES;
    const m = f.sprite.material;
    m.map = this.textures[shape];
    m.color.setHex(color);
    m.rotation = angle;
    m.opacity = 1;
    f.sprite.position.copy(pos);
    f.sprite.position.z += 0.3;
    f.sprite.scale.setScalar(size);
    f.sprite.visible = true;
    f.age = 0; f.life = life; f.size = size; f.grow = grow;
  }

  private ring(pos: THREE.Vector3, color: number, from: number, to: number, life: number, flat = false, rise = 0): void {
    const r = this.rings[this.ringNext]!;
    this.ringNext = (this.ringNext + 1) % RINGS;
    r.mesh.material.color.setHex(color);
    r.mesh.material.opacity = 1;
    r.mesh.position.copy(pos);
    r.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, rand(0, 6));
    r.mesh.scale.setScalar(this.reduced ? to : from);
    r.mesh.visible = true;
    r.age = 0; r.life = life; r.from = this.reduced ? to : from; r.to = to; r.rise = this.reduced ? 0 : rise;
  }

  private splat(x: number, z: number, size: number): void {
    const i = this.splatNext;
    this.splatNext = (this.splatNext + 1) % SPLATS;
    this.dummy.position.set(x, 0.012 + i * 0.00004, z);
    this.dummy.rotation.set(0, rand(0, 6), 0);
    this.dummy.scale.set(size * rand(0.8, 1.5), 1, size * rand(0.7, 1.1));
    this.dummy.updateMatrix();
    this.splats.setMatrixAt(i, this.dummy.matrix);
    this.splats.count = Math.max(this.splats.count, i + 1);
    this.splats.instanceMatrix.needsUpdate = true;
  }

  clearDecals(): void {
    this.splats.count = 0;
    this.splatNext = 0;
  }

  hit(pos: THREE.Vector3, strength: number, kind: HitKind): void {
    const s = Math.max(0, Math.min(1, strength));
    const n = Math.round(6 + s * 16);
    if (kind === 'slash') {
      const tilt = any([-1, 1]) * rand(0.4, 1);
      this.flash(pos, 'slash', 0xffffff, 0.8 + s * 1.1, 0.16 + s * 0.08, tilt);
      this.flash(pos, 'glow', 0xffd890, 0.5 + s * 0.6, 0.1);
      this.burst(pos, n, [0xffffff, 0xfff0b8, 0xffc050], 3 + s * 3, 0.055, 0.3, { gravity: 7, drag: 2, stretch: 2.6, fan: 1.1, dirX: 1 });
    } else if (kind === 'thud') {
      this.flash(pos, 'star', 0xfff6e0, 0.6 + s * 0.9, 0.11 + s * 0.05, rand(0, 3));
      this.ring(pos, 0xf4ecd8, 0.15 + s * 0.15, 0.55 + s * 0.6, 0.22 + s * 0.1);
      this.burst(pos, n, [0xd8d0bc, 0x9a948c, 0xfff0c8], 2 + s * 2.4, 0.085 + s * 0.04, 0.45, { gravity: 6, drag: 2, up: 0.8 });
      if (s > 0.55) this.dust(pos.x, pos.z, 10);
    } else {
      this.flash(pos, 'pierce', 0xffffff, 0.7 + s * 1.0, 0.13 + s * 0.05, rand(-0.2, 0.2));
      this.burst(pos, n, [0xffffff, 0xc8f0ff, 0xffd070], 4 + s * 3.5, 0.045, 0.24, { drag: 3, stretch: 3.4, fan: 0.35, dirX: 1 });
    }
  }

  private dust(x: number, z: number, n: number): void {
    const p = new THREE.Vector3(x, 0.08, z);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      this.emit(p, [side * rand(0.5, 1.8), rand(0.1, 0.6), rand(-0.4, 0.4)], any([0xcac4b4, 0xa8a498, 0xe0dccc]), rand(0.07, 0.14), rand(0.35, 0.7), { drag: 4, spread: 0.15 });
    }
  }

  block(pos: THREE.Vector3): void {
    this.ring(pos, 0x9ff0f0, 0.45, 0.66, 0.24);
    this.flash(pos, 'glow', 0x80d8e0, 0.9, 0.13);
    this.burst(pos, 9, [0xd0ffff, 0x70c0d0, 0xffffff], 3, 0.06, 0.28, { gravity: 6, drag: 2, stretch: 2, fan: 1.2, dirX: -1 });
  }

  private rise(pos: THREE.Vector3, n: number, colors: readonly number[], size: number, speed: number, cross = false): void {
    for (let i = 0; i < n; i++) {
      const at = new THREE.Vector3(pos.x + rand(-0.4, 0.4), pos.y + rand(-0.4, 0.3), pos.z + rand(-0.1, 0.35));
      const v: [number, number, number] = [0, speed * rand(0.6, 1.2), 0], color = any(colors), life = rand(0.5, 0.9), k = size * rand(0.7, 1.3);
      if (cross) {
        // A little plus: two bars moving together.
        this.emit(at, v, color, k * 0.6, life, { spread: 0, stretch: -3, drag: 1 });
        this.emit(at, v, color, k * 0.6, life, { spread: 0, stretch: -0.333, drag: 1 });
      } else this.emit(at, v, color, k, life, { drag: 1 });
    }
  }

  heal(pos: THREE.Vector3): void {
    this.flash(pos, 'glow', 0x90ffc0, 0.75, 0.16);
    this.rise(pos, this.reduced ? 4 : 8, [0x9affc0, 0xd8ffe0, 0x52d890], 0.085, 0.9, true);
  }

  status(pos: THREE.Vector3, status: Status): void {
    if (status === 'venom') {
      this.flash(pos, 'glow', 0x90e040, 0.9, 0.2);
      this.rise(pos, 12, [0xa8e83c, 0x6cb028, 0xd8ff80], 0.07, 0.7);
    } else if (status === 'chill') {
      this.flash(pos, 'pierce', 0xc8f4ff, 0.9, 0.18, 0.78);
      this.burst(pos, 13, [0xffffff, 0xb0e8ff, 0x70b8e8], 1.7, 0.06, 0.55, { drag: 4, stretch: 2 });
    } else if (status === 'might') {
      this.ring(pos, 0xffa040, 0.3, 0.7, 0.3);
      this.rise(pos, 11, [0xffb040, 0xff7030, 0xffe080], 0.07, 1.7);
    } else if (status === 'thorns') {
      this.ring(pos, 0x88b868, 0.3, 0.6, 0.26);
      this.burst(pos, 12, [0x8a6a40, 0x6a9850, 0xc0a060], 2.4, 0.055, 0.32, { drag: 7, stretch: 3 });
    } else if (status === 'stun') {
      this.flash(pos, 'star', 0xffe860, 0.8, 0.18);
      this.ring(pos, 0xffe860, 0.25, 0.55, 0.5, true);
      this.burst(pos, 7, [0xffe860, 0xffffff], 1.2, 0.09, 0.6, { drag: 3, up: 0.6 });
    } else {
      this.flash(pos, 'glow', 0x80f0d0, 0.9, 0.2);
      this.rise(pos, 6, [0x80f0d0, 0xc0fff0], 0.08, 0.7, true);
    }
  }

  /** A bolt, dart or thrown thing that lands after `seconds`. */
  shot(from: THREE.Vector3, to: THREE.Vector3, seconds: number): void {
    const s = this.shots[this.shotNext]!;
    this.shotNext = (this.shotNext + 1) % SHOTS;
    s.from.copy(from);
    s.to.copy(to);
    s.age = 0;
    s.trail = 0;
    s.life = Math.max(0.01, seconds);
    s.mesh.position.copy(from);
    s.mesh.rotation.set(0, 0, Math.atan2(to.y - from.y, to.x - from.x));
    s.mesh.scale.set(2.4, 0.8, 0.8);
    s.mesh.visible = true;
    this.flash(from, 'star', 0xfff0c0, 0.5, 0.07, rand(0, 3));
  }

  die(pos: THREE.Vector3): void {
    this.flash(pos, 'star', 0xffffff, 1.7, 0.14, rand(0, 3));
    this.ring(pos, 0xf0e8d8, 0.3, 1.25, 0.34);
    this.burst(pos, 26, [0x2a2c44, 0x4a4a66, 0x8a86a0, 0xe8e0d0], 3.4, 0.12, 0.7, { gravity: 7, drag: 1.5, up: 1.4 });
    this.dust(pos.x, pos.z, 14);
    this.splat(pos.x + rand(-0.15, 0.15), pos.z + rand(-0.1, 0.2), rand(0.28, 0.4));
  }

  levelUp(pos: THREE.Vector3): void {
    this.flash(pos, 'glow', 0xffd060, 2, 0.45);
    this.flash(pos, 'star', 0xfff0b0, 1.3, 0.22);
    const floor = new THREE.Vector3(pos.x, 0.05, pos.z);
    this.ring(floor, 0xffc850, 0.3, 1.1, 0.6, true);
    this.ring(floor, 0xffe8a0, 0.6, 0.45, 0.9, true, 1.8);
    this.rise(pos, 24, [0xffd050, 0xfff0a0, 0xffa030], 0.07, 1.8);
  }

  /** Blot's own stuff: n droplets that fall and stain. */
  ink(pos: THREE.Vector3, n: number): void {
    const count = Math.min(24, Math.max(1, Math.round(n)));
    for (let i = 0; i < count; i++) {
      this.emit(pos, [rand(-1.5, 1.1), rand(0.6, 2.8), rand(-0.5, 0.8)], any([0x1a1e48, 0x262c66, 0x10122c]), rand(0.06, 0.12), 2, { gravity: 9, ink: true, spread: 0.12 });
    }
  }

  private place(i: number, c: Chunk, k: number): void {
    const size = c.size * k;
    this.dummy.position.copy(c.p);
    if (c.stretch === 1) {
      this.dummy.rotation.set(c.angle, c.angle * 0.7, c.angle);
      this.dummy.scale.setScalar(size);
    } else if (c.stretch < 1) {
      // Bars of a plus sign: upright and still.
      this.dummy.rotation.set(0, 0, c.stretch < 0 ? 0 : Math.PI / 2);
      this.dummy.scale.set(size * 3, size, size);
    } else {
      // Streaks lie along their velocity.
      this.dummy.rotation.set(0, 0, Math.atan2(c.v.y, c.v.x));
      this.dummy.scale.set(size * c.stretch, size * 0.6, size * 0.6);
    }
    this.dummy.updateMatrix();
    this.chunks.setMatrixAt(i, this.dummy.matrix);
  }

  update(dt: number): void {
    dt = Math.min(dt, 0.05);
    let moved = false;
    for (let i = 0; i < CHUNKS; i++) {
      const c = this.parts[i]!;
      if (c.life <= 0) continue;
      moved = true;
      c.age += dt;
      c.v.y -= c.gravity * dt;
      if (c.drag) c.v.multiplyScalar(Math.exp(-c.drag * dt));
      c.p.addScaledVector(c.v, dt);
      c.angle += c.spin * dt;
      if (c.p.y < 0.02 && c.v.y < 0) {
        if (c.ink) { this.splat(c.p.x, c.p.z, c.size * 1.7); c.age = c.life; }
        else { c.p.y = 0.02; c.v.y *= -0.3; c.v.x *= 0.6; c.v.z *= 0.6; }
      }
      const left = 1 - c.age / c.life;
      if (left <= 0) c.life = 0;
      this.place(i, c, c.life ? Math.min(1, left * 2.2) : 0);
    }
    if (moved) this.chunks.instanceMatrix.needsUpdate = true;
    for (const f of this.flashes) {
      if (!f.sprite.visible) continue;
      f.age += dt;
      const t = f.age / f.life;
      if (t >= 1) { f.sprite.visible = false; continue; }
      f.sprite.material.opacity = 1 - t * t;
      f.sprite.scale.setScalar(f.size * (1 + f.grow * t - 0.25 * t));
    }
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) { r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * (1 - (1 - t) * (1 - t)));
      r.mesh.position.y += r.rise * dt;
      r.mesh.material.opacity = 1 - t * t;
    }
    for (const s of this.shots) {
      if (!s.mesh.visible) continue;
      s.age += dt;
      const t = Math.min(1, s.age / s.life);
      s.mesh.position.lerpVectors(s.from, s.to, t);
      s.mesh.position.y += Math.sin(t * Math.PI) * 0.3;
      s.mesh.rotation.z = Math.atan2(s.to.y - s.from.y + Math.cos(t * Math.PI) * 0.3 * Math.PI, s.to.x - s.from.x);
      s.trail += dt;
      if (s.trail > 0.016) { s.trail = 0; this.emit(s.mesh.position, [0, 0, 0], 0xffd890, 0.055, 0.14, { spread: 0.02 }); }
      if (t >= 1) {
        s.mesh.visible = false;
        this.burst(s.to, 5, [0xffffff, 0xffd070], 2, 0.045, 0.2, { drag: 4 });
      }
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.chunks.dispose();
    this.splats.dispose();
    this.cube.dispose();
    this.chunkMaterial.dispose();
    this.splatGeometry.dispose();
    this.splatMaterial.dispose();
    this.ringGeometry.dispose();
    this.shotGeometry.dispose();
    for (const f of this.flashes) f.sprite.material.dispose();
    for (const r of this.rings) r.mesh.material.dispose();
    for (const s of this.shots) (s.mesh.material as THREE.Material).dispose();
    Object.values(this.textures).forEach((t) => t.dispose());
  }
}
