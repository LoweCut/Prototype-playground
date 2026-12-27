/**
 * Shots, hazards and every burst. Flat effects go through two instanced layers (with and without fog), shot
 * bodies through instanced pairs, so the whole lot stays under 20 draw calls and allocates nothing per frame.
 */
import * as THREE from 'three';
import { hullLine } from './ink';
import type { AreaId, FoeView, GameEvent, GameView, HazardView, ShotView, ViewPart } from '../types';
import { Pool, type Particle } from './fx/particles';
import { bladeGeometry, ghostGeometry, lanceGeometry, Solid } from './fx/solids';
import { Layer, MODE, paintAtlas, TILE } from './fx/sprites';

export interface FxTargets { heroTip(out: THREE.Vector3): void; heroMuzzle(out: THREE.Vector3): void }

const colour = (hex: string): THREE.Color => new THREE.Color(hex);
const INK = colour('#0b0610'), WHITE = colour('#ffffff'), GOLD = colour('#ffe9a8'), FURY = colour('#ff3b4a'), QI = colour('#7fe9ff');
const AMBER = colour('#ffb020'), EMBER = colour('#ff6412'), BRONZE = colour('#e89a32'), BRASS = colour('#ffc04a'), CRIMSON = colour('#d8381f');
const STEEL = colour('#a89484'), DULL = colour('#6e5648'), STONE = colour('#8a93a8'), LAUREL = colour('#a8d838'), AMBROSIA = colour('#ffd23c');
const SMOKE = colour('#34203e'), ASH = colour('#6c4a6e'), PALE_ASH = colour('#c4a8d8'), SCORCH = colour('#140b12'), SOUL = colour('#8a48ff');
const GHOST = colour('#8456e0'), PINK = colour('#ff8a94');

/** What the ground throws up, what a shockwave is made of and how water rings, in each region. */
const DUST: Record<AreaId, THREE.Color> = { grove: colour('#4a9a80'), stairs: colour('#a04a30'), temple: colour('#a8cfa0'), lake: colour('#7a4a86') };
const SURGE: Record<AreaId, THREE.Color> = { grove: colour('#22d89a'), stairs: colour('#ff7410'), temple: colour('#e468b8'), lake: colour('#a860ff') };
const RIPPLE: Record<AreaId, THREE.Color> = { grove: colour('#5ce0a8'), stairs: colour('#ff8a30'), temple: colour('#bff0d0'), lake: colour('#e8703a') };

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const seeded = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Her own blows. Red is kept for what can hurt her. */
const VIOLET = new THREE.Color('#9a62ff');

export class Fx implements ViewPart {
  readonly group = new THREE.Group();

  private atlas = paintAtlas();
  /** Ground marks and dust sit in the fog; anything you must read doesn't. */
  private soft = new Layer(900, this.atlas, true, 2);
  private sharp = new Layer(900, this.atlas, false, 3, 0.65);
  private marks = new Pool(120);
  private dust = new Pool(420);
  private bright = new Pool(520);

  private needle: Solid;
  private shell: Solid;
  private line: Solid;
  private ember: Solid;
  private feather: Solid;
  private bead: Solid;
  private disc: Solid;
  private solids: Solid[];

  private wave: THREE.InstancedMesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private ghost: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private ghostInk: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private rush = { t: 9, x: 0, y: 0, z: 0, yaw: 0, slashes: 0 };
  private threadFor = 0;
  private threadTo = new THREE.Vector3();
  private bossDeath = { t: 9, x: 0, y: 0, z: 0 };
  private targets: FxTargets | null = null;

  private matrix = new THREE.Matrix4();
  private quat = new THREE.Quaternion();
  private spinQuat = new THREE.Quaternion();
  private at = new THREE.Vector3();
  private scale = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private tip = new THREE.Vector3();
  private readonly forward = new THREE.Vector3(0, 0, 1);
  private view: GameView | null = null;
  private now = 0;
  private dt = 0;
  private side = 1;
  private eye = new THREE.Quaternion();

  constructor() {
    const gem = (x: number, y: number, z: number) => new THREE.OctahedronGeometry(1, 0).scale(x, y, z);
    this.needle = new Solid(gem(0.026, 0.026, 0.38), gem(0.065, 0.065, 0.43), 48);
    this.shell = new Solid(lanceGeometry(0.17, 0.29), lanceGeometry(0.24, 0.39), 8);
    this.line = new Solid(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.BoxGeometry(0.095, 0.095, 1), 4);
    this.ember = new Solid(new THREE.OctahedronGeometry(1, 0), new THREE.OctahedronGeometry(1.55, 0), 64);
    // A bronze blade: one long point, a short tail.
    this.feather = new Solid(bladeGeometry(1), bladeGeometry(1.28), 64);
    this.bead = new Solid(new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1.5, 0), 64);
    this.disc = new Solid(new THREE.TorusGeometry(1, 0.13, 4, 8), new THREE.TorusGeometry(1, 0.27, 4, 8), 24);
    this.solids = [this.needle, this.shell, this.line, this.ember, this.feather, this.bead, this.disc];
    for (const s of this.solids) this.group.add(s.core, s.rim);

    const waveMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
varying vec2 vUv; varying float vSeed; varying vec3 vTint;
#include <fog_pars_vertex>
void main() {
  vUv = uv; vTint = instanceColor; vSeed = instanceMatrix[3].x;
  vec3 p = position;
  float a = uv.x * 6.2831853;
  // The crest leans out and ripples.
  p.xz *= 1.0 + uv.y * (0.035 + 0.02 * sin(a * 17.0));
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: `
varying vec2 vUv; varying float vSeed; varying vec3 vTint;
#include <fog_pars_fragment>
void main() {
  // Teeth of two sizes: a surge of sharp tongues with a white-hot edge inside an ink line.
  float x = vUv.x * 40.0 + vSeed;
  float a = 1.0 - abs(fract(x) - 0.5) * 2.0, b = 1.0 - abs(fract(x * 2.3 + 0.4) - 0.5) * 2.0;
  float crest = 0.38 + 0.62 * max(a * a, b * b * 0.6);
  float under = crest - vUv.y;
  if (under < 0.0) discard;
  bool line = under < 0.07 || vUv.y < 0.08, edge = !line && under < 0.19;
  vec3 c = line ? vec3(0.004, 0.002, 0.007) : edge ? mix(vTint, vec3(1.0), 0.75) * 1.25 : vTint * (0.45 + 0.75 * vUv.y);
  gl_FragColor = vec4(c, line || edge ? 0.96 : 0.72);
  #include <fog_fragment>
}`,
    });
    this.wave = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0), waveMaterial, 8);
    this.wave.setColorAt(0, SURGE.grove);
    this.wave.count = 0;
    this.wave.frustumCulled = false;
    this.wave.renderOrder = 1;
    this.ghost = new THREE.InstancedMesh(ghostGeometry(), new THREE.MeshBasicMaterial({ color: GHOST, vertexColors: true, transparent: true, opacity: 0.85, fog: false, depthWrite: false, side: THREE.DoubleSide }), 3);
    this.ghost.count = 0;
    this.ghost.visible = false;
    this.ghost.frustumCulled = false;
    // Its ink edge: the same shapes a little larger, seen from inside.
    this.ghostInk = new THREE.InstancedMesh(this.ghost.geometry, hullLine({ value: 0.035 }), 3);
    this.ghostInk.instanceMatrix = this.ghost.instanceMatrix;
    this.ghostInk.count = 0;
    this.ghostInk.visible = false;
    this.ghostInk.frustumCulled = false;
    this.group.add(this.wave, this.ghostInk, this.ghost, this.soft.mesh, this.sharp.mesh);
  }

  setTargets(points: FxTargets): void {
    this.targets = points;
  }

  update(view: GameView, dt: number, time: number, camera?: THREE.Camera): void {
    this.view = view;
    this.dt = dt;
    this.now = time;
    if (camera) this.eye.copy(camera.quaternion);
    this.soft.clear();
    this.sharp.clear();
    for (const s of this.solids) s.clear();
    const hero = view.hero.pos;

    this.hazards(view);
    this.marks.update(dt, this.soft, 0, 0, 0);
    this.foeStates(view);
    this.shots(view);
    this.threadLine(dt);
    this.spirit(dt);
    this.afterBoss(dt);
    this.dust.update(dt, this.soft, hero.x, hero.y + 0.8, hero.z);
    this.bright.update(dt, this.sharp, hero.x, hero.y + 0.8, hero.z);

    for (const s of this.solids) s.commit();
    this.soft.commit();
    this.sharp.commit();
  }

  dispose(): void {
    for (const s of this.solids) s.dispose();
    this.soft.dispose();
    this.sharp.dispose();
    this.atlas.dispose();
    for (const mesh of [this.wave, this.ghost]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.ghostInk.material.dispose();
    this.ghostInk.dispose();
    this.group.clear();
  }

  // ------------------------------------------------------------ continuous

  /** True on the frames that fall on a beat `rate` times a second. */
  private beat(rate: number): boolean {
    return Math.floor(this.now * rate) !== Math.floor((this.now - this.dt) * rate);
  }

  private muzzle(out: THREE.Vector3): void {
    const hero = this.view!.hero;
    if (this.targets) this.targets.heroMuzzle(out);
    else out.set(hero.pos.x, hero.pos.y + 1, hero.pos.z);
  }

  private shots(view: GameView): void {
    let thread = false;
    for (const s of view.shots) {
      const { x, y, z } = s.pos;
      const speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z) || 1;
      this.dir.set(s.vel.x / speed, s.vel.y / speed, s.vel.z / speed);
      this.quat.setFromUnitVectors(this.forward, this.dir);
      const ours = s.side === 'hero';
      if (s.kind === 'needle') {
        this.body(this.needle, s, 1.3, 0, GOLD, INK);
        const l = Math.min(3.4, speed * 0.085);
        this.sharp.add(x - this.dir.x * l * 0.5, y - this.dir.y * l * 0.5, z - this.dir.z * l * 0.5, l, 0.2, 1, TILE.streak, MODE.stretch, s.charge > 0.5 ? QI : BRASS, 0.95, this.dir.x * l, this.dir.y * l, this.dir.z * l);
        this.sharp.add(x + this.dir.x * 0.3, y + this.dir.y * 0.3, z + this.dir.z * 0.3, 0.3, 0.3, this.now * 9 + s.id, TILE.star, MODE.face, QI, 1);
      } else if (s.kind === 'shell') {
        this.body(this.shell, s, 1.5 + s.charge * 0.4, this.now * 8, BRONZE, INK);
        this.sharp.add(x - this.dir.x * 0.6, y - this.dir.y * 0.6, z - this.dir.z * 0.6, 1.3, 0.7 + 0.1 * Math.sin(this.now * 40), 0, TILE.comet, MODE.stretch, EMBER, 1, this.dir.x * 1.3, this.dir.y * 1.3, this.dir.z * 1.3);
        this.sharp.add(x, y, z, 0.7 + 0.15 * Math.sin(this.now * 40), 0.7, this.now * 6, TILE.star, MODE.face, QI, 1);
        if (this.beat(50)) {
          const p = this.dust.spawn(x - this.dir.x * 0.3 + rand(-0.05, 0.05), y - this.dir.y * 0.3, z - this.dir.z * 0.3, TILE.puff, SMOKE, 0.18, 0.9);
          p.to = rand(0.45, 0.65); p.vy = 0.35; p.alpha = 0.8; p.hold = 0.2; p.rot = rand(-0.5, 0.5);
        }
      } else if (s.kind === 'thread') {
        thread = true;
        this.muzzle(this.tip);
        this.stretchLine(this.tip, x, y, z);
        this.sharp.add(x, y, z, 0.42, 0.42, this.now * 12, TILE.star, MODE.face, QI, 1);
      } else {
        this.foeShot(s, x, y, z, ours, speed);
      }
    }
    if (thread) this.threadFor = 0;
  }

  private foeShot(s: ShotView, x: number, y: number, z: number, ours: boolean, speed: number): void {
    // Sent back it turns gold and is ours; fury is red; otherwise its own metal or fire in an ink rim.
    const tone = s.returned || ours ? GOLD : s.fury ? PINK : s.kind === 'feather' ? BRONZE : s.kind === 'bead' ? AMBER : s.kind === 'ring' ? BRONZE : EMBER;
    const rim = s.fury && !ours ? FURY : INK;
    const flame = s.returned ? GOLD : s.fury ? FURY : EMBER;
    // Drawn bigger than they hit: a shot has to be read from across the arena.
    // Her own are only drawn for show, never read for timing, so they stay small and out of the way.
    const r = Math.max(0.24, s.radius * 1.5) * (ours && !s.returned ? 0.55 : 1);
    if (s.kind === 'lantern' || s.kind === 'bead') {
      this.body(s.kind === 'bead' ? this.bead : this.ember, s, r * 0.66, this.now * 7 + s.id, tone, rim);
      // A round heart of fire, so one coming straight at her is still a ball and not a sliver.
      this.sharp.add(x, y, z, r * 3.2, r * 3.2, this.now * 5 + s.id, TILE.burst, MODE.face, flame, 1);
      this.sharp.add(x, y, z, r * 1.9, r * 1.9, -this.now * 7, TILE.burst, MODE.face, s.fury && !ours ? PINK : AMBER, 1);
      // Fire in layers: a wide tongue behind, a small hot one inside it, both licking back along the path.
      const lick = 1 + 0.14 * Math.sin(this.now * 31 + s.id);
      this.tongue(x, y, z, r * 4.4 * lick, r * 2.4, flame);
      this.tongue(x, y, z, (r * 2.6) / lick, r * 1.4, s.fury ? PINK : AMBER);
      if (this.beat(26)) {
        const p = this.bright.spawn(x + rand(-r, r) * 0.6, y + rand(-r, r) * 0.6, z + rand(-r, r) * 0.6, TILE.diamond, flame, r * 0.75, 0.4);
        p.to = 0.02; p.vy = 0.5; p.rot = rand(0, 3);
      }
    } else if (s.kind === 'feather') {
      this.body(this.feather, s, r * 0.95, Math.sin(this.now * 14 + s.id) * 0.9, tone, rim);
      if (this.beat(18)) this.bright.spawn(x, y, z, TILE.shard, tone, 0.12, 0.3).spin = 9;
    } else {
      // The disc stands upright across its path, ringing.
      this.body(this.disc, s, r, this.now * 5, tone, rim);
      if (this.beat(9)) {
        const p = this.bright.spawn(x, y, z, TILE.ring, tone, r * 2.2, 0.35);
        p.to = r * 3.4; p.rot = 0.12; p.alpha = 0.6; p.hold = 0;
      }
    }
    const l = Math.min(1.6, speed * 0.09);
    this.sharp.add(x - this.dir.x * l * 0.6, y - this.dir.y * l * 0.6, z - this.dir.z * l * 0.6, l, r * 1.1, 1, TILE.streak, MODE.stretch, s.fury && !ours ? FURY : tone, 0.75, this.dir.x * l, this.dir.y * l, this.dir.z * l);
  }

  private tongue(x: number, y: number, z: number, long: number, wide: number, color: THREE.Color): void {
    const back = long * 0.28, d = this.dir;
    this.sharp.add(x - d.x * back, y - d.y * back, z - d.z * back, long, wide, 0, TILE.comet, MODE.stretch, color, 0.95, d.x * long, d.y * long, d.z * long);
  }

  private body(solid: Solid, s: ShotView, size: number, roll: number, core: THREE.Color, rim: THREE.Color): void {
    this.spinQuat.setFromAxisAngle(this.forward, roll);
    this.quat.multiply(this.spinQuat);
    this.matrix.compose(this.at.set(s.pos.x, s.pos.y, s.pos.z), this.quat, this.scale.setScalar(size));
    solid.add(this.matrix, core, rim);
  }

  /** A real line from the arm to whatever it's hooked. */
  private stretchLine(from: THREE.Vector3, x: number, y: number, z: number): void {
    this.dir.set(x - from.x, y - from.y, z - from.z);
    const length = this.dir.length();
    if (length < 0.05) return;
    this.quat.setFromUnitVectors(this.forward, this.dir.divideScalar(length));
    this.matrix.compose(this.at.set((from.x + x) / 2, (from.y + y) / 2, (from.z + z) / 2), this.quat, this.scale.set(1, 1, length));
    this.line.add(this.matrix, QI, INK);
    for (let i = 1; i < 6; i++) {
      const k = (i / 6 + this.now * 1.4) % 1;
      this.sharp.add(from.x + (x - from.x) * k, from.y + (y - from.y) * k, from.z + (z - from.z) * k, 0.16, 0.16, this.now * 6 + i, TILE.diamond, MODE.face, QI, 1);
    }
  }

  private threadLine(dt: number): void {
    if (this.threadFor <= 0) return;
    this.threadFor -= dt;
    this.muzzle(this.tip);
    this.stretchLine(this.tip, this.threadTo.x, this.threadTo.y, this.threadTo.z);
  }

  private hazards(view: GameView): void {
    let waves = 0;
    for (const h of view.hazards) {
      const y = view.level.height(h.pos.x, h.pos.z) + 0.05;
      const { x, z } = h.pos;
      if (h.warning) {
        const pulse = 0.8 + 0.2 * Math.sin(this.now * 14);
        const size = h.kind === 'shockwave' ? Math.min(h.radius, 3) * 2 : h.radius * 2;
        this.sharp.add(x, y + 0.02, z, size, size, this.now * 1.5, TILE.warn, MODE.ground, h.kind === 'ash' ? PALE_ASH : EMBER, pulse);
        continue;
      }
      if (h.kind === 'shockwave') {
        if (waves < 8) {
          const height = 0.75 * (1 - h.k * 0.5);
          this.matrix.compose(this.at.set(x, y - 0.05, z), this.quat.identity(), this.scale.set(h.radius, height, h.radius));
          this.wave.setMatrixAt(waves, this.matrix);
          this.wave.setColorAt(waves, SURGE[view.area]);
          waves++;
        }
        this.sharp.add(x, y, z, h.radius * 2, h.radius * 2, Math.min(0.55, 0.42 / Math.max(h.radius, 0.6)), TILE.jag, MODE.ground, SURGE[view.area], 1 - h.k * 0.6);
        if (this.beat(30)) for (let i = 0; i < 3; i++) this.puff(x, y, z, h.radius, rand(0, Math.PI * 2), 1.5);
      } else this.patch(h, y);
    }
    this.wave.count = waves;
    this.wave.visible = waves > 0;
    if (waves) {
      this.wave.instanceMatrix.needsUpdate = true;
      this.wave.instanceColor!.needsUpdate = true;
    }
  }

  /** A puff of the ground, thrown outwards from a ring. */
  private puff(x: number, y: number, z: number, radius: number, angle: number, speed: number): void {
    const tone = DUST[this.view!.area];
    const p = this.dust.spawn(x + Math.sin(angle) * radius, y + 0.2, z + Math.cos(angle) * radius, TILE.puff, tone, rand(0.25, 0.5), rand(0.35, 0.7));
    p.to = p.from * 1.9; p.vx = Math.sin(angle) * speed; p.vz = Math.cos(angle) * speed; p.vy = rand(0.3, 1.1); p.drag = 3; p.alpha = 0.9; p.hold = 0.25; p.rot = rand(-0.5, 0.5);
  }

  private patch(h: HazardView, y: number): void {
    const { x, z } = h.pos, r = h.radius;
    const fade = h.k > 0.8 ? (1 - h.k) / 0.2 : 1;
    const fire = h.kind === 'fire';
    this.soft.add(x, y, z, r * 2.15, r * 2.15, seeded(h.id) * 6, TILE.splat, MODE.ground, fire ? SCORCH : SMOKE, 0.75 * fade);
    // The true edge, drawn hard.
    this.sharp.add(x, y + 0.02, z, r * 2, r * 2, Math.min(0.2, 0.14 / Math.max(r, 0.6)), TILE.ring, MODE.ground, fire ? EMBER : PALE_ASH, 0.95 * fade);
    const n = Math.min(40, Math.round(5 + r * r * 5));
    for (let i = 0; i < n; i++) {
      const seed = h.id * 31 + i;
      const a = seeded(seed) * Math.PI * 2, d = Math.sqrt(seeded(seed + 0.5)) * r * 0.92;
      if (fire) {
        const flick = (this.now * (1.6 + seeded(seed + 1)) + seeded(seed + 2)) % 1;
        const tall = (0.42 + seeded(seed + 3) * 0.5) * (1 - flick * 0.6) * fade;
        this.sharp.add(x + Math.sin(a) * d, y + tall * 0.5 + flick * 0.25, z + Math.cos(a) * d, tall * 0.75, tall, Math.sin(this.now * 11 + i) * 0.2, TILE.flame, MODE.upright, flick < 0.2 ? AMBER : flick < 0.65 ? EMBER : CRIMSON, 1);
      } else {
        const swirl = a + this.now * (0.6 + seeded(seed + 1));
        const lift = (this.now * 0.3 + seeded(seed + 2)) % 1;
        this.soft.add(x + Math.sin(swirl) * d, y + 0.15 + lift * 0.9, z + Math.cos(swirl) * d, 0.65, 0.55, Math.sin(seed) * 0.6, TILE.puff, MODE.face, i % 3 ? SMOKE : ASH, 0.95 * fade * (1 - lift * 0.8));
      }
    }
  }

  /** Reeling shimmer and the hold-still seal. */
  private foeStates(view: GameView): void {
    for (const f of view.foes) {
      if (f.state === 'held') this.seal(f);
      else if (f.state === 'reeling') this.broken(f);
      else if (f.state === 'toppled' && f.fatal) {
        // A ring closing on the body, again and again: come and finish it.
        const u = (this.now * 1.1) % 1, size = (f.radius + 0.35) * 2 * (1.75 - u * 0.75);
        this.sharp.add(f.pos.x, f.pos.y + 0.06, f.pos.z, size, size, 0.07, TILE.ring, MODE.ground, BRASS, Math.min(1, u * 3) * 0.85);
      }
    }
  }

  /** While posture is gone: splinters of the bar circling over the head, low enough to read and never across the body. */
  private broken(f: FoeView): void {
    // They race and draw in as it gets its guard back.
    const closing = Math.max(0, 1 - (f.length - f.time) / 1.2);
    const spin = this.now * 2.4 + closing * closing * 8;
    const r = (f.radius * 0.6 + 0.2) * (1 - closing * 0.5), y = f.pos.y + f.height * 1.06;
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      this.sharp.add(f.pos.x + Math.sin(a) * r, y + Math.sin(a * 2) * 0.05, f.pos.z + Math.cos(a) * r, 0.2, 0.2, a * 2, i % 2 ? TILE.shard : TILE.diamond, MODE.face, i % 2 ? WHITE : BRASS, 1);
    }
    const size = (f.radius + 0.35) * 2;
    this.sharp.add(f.pos.x, f.pos.y + 0.06, f.pos.z, size, size, 0.05, TILE.ring, MODE.ground, WHITE, 0.6 * (1 - closing * 0.6));
  }

  /** The posture bar bursts: a ring round the chest cracks into gold and white, with ink speed lines. All of it outside the body. */
  private shatter(e: Extract<GameEvent, { type: 'reel' }>, view: GameView): void {
    const f = view.foes.find((o) => o.id === e.foe);
    const height = f?.height ?? 1.8, r = Math.max((f?.radius ?? 0.5) + 0.3, height * 0.42);
    const { x, z } = e.at, y = e.at.y + height * 0.6;
    const right = this.dir.set(1, 0, 0).applyQuaternion(this.eye), up = this.at.set(0, 1, 0).applyQuaternion(this.eye);
    const scale = Math.sqrt(height / 1.8);
    this.ring(x, y, z, r * 1.7, r * 2.7, 0.2, WHITE, MODE.face, 0.045);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rand(-0.12, 0.12), cos = Math.cos(a), sin = Math.sin(a);
      const ox = right.x * cos + up.x * sin, oy = right.y * cos + up.y * sin, oz = right.z * cos + up.z * sin;
      const piece = this.bright.spawn(x + ox * r, y + oy * r, z + oz * r, i % 3 ? TILE.shard : TILE.diamond, i % 2 ? WHITE : BRASS, rand(0.14, 0.3) * scale, rand(0.35, 0.6));
      const v = rand(2.5, 5.5) * scale;
      piece.vx = ox * v; piece.vy = oy * v; piece.vz = oz * v; piece.drag = 5; piece.gravity = 5; piece.spin = rand(-12, 12); piece.hold = 0.55;
      if (i % 3 === 2) continue;
      const line = this.bright.spawn(x + ox * r * 1.75, y + oy * r * 1.75, z + oz * r * 1.75, TILE.streak, i % 2 ? INK : WHITE, 0.34 * scale, rand(0.1, 0.18));
      const fast = rand(6, 9) * scale;
      line.mode = MODE.stretch; line.tall = 0.3; line.rot = 1; line.stretch = 0.09; line.drag = 4; line.hold = 0.5;
      line.vx = ox * fast; line.vy = oy * fast; line.vz = oz * fast;
    }
  }

  /** Down on one knee, then the other: dust and a crack where each lands, when it lands. */
  private fallen(e: Extract<GameEvent, { type: 'topple' }>, view: GameView): void {
    const f = view.foes.find((o) => o.id === e.foe);
    const height = f?.height ?? 1.8, yaw = f?.yaw ?? 0;
    const { x, z } = e.at, y = view.level.height(x, z);
    const scale = Math.sqrt(height / 1.8), tone = DUST[view.area];
    for (const [delay, side, n] of [[0.32, -1, 7], [0.57, 1, 12]] as const) {
      const kx = x + Math.cos(yaw) * side * height * 0.08, kz = z - Math.sin(yaw) * side * height * 0.08;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3), v = rand(1.6, 3.6) * scale;
        const p = this.dust.spawn(kx + Math.sin(a) * 0.2, y + 0.12, kz + Math.cos(a) * 0.2, TILE.puff, tone, rand(0.2, 0.36) * scale, rand(0.3, 0.55));
        p.to = p.from * 1.9; p.vx = Math.sin(a) * v; p.vz = Math.cos(a) * v; p.vy = rand(0.2, 0.7); p.drag = 4; p.alpha = 0.85; p.hold = 0.2; p.rot = rand(-0.5, 0.5); p.delay = delay;
      }
      this.ring(kx, y + 0.08, kz, 0.3, height * (side > 0 ? 1.6 : 0.8), 0.3, side > 0 ? BRASS : WHITE, MODE.ground, 0.06, delay);
    }
    const crack = this.marks.spawn(x, y + 0.045, z, TILE.crack, SCORCH, height * 0.95, 12);
    crack.mode = MODE.ground; crack.rot = rand(0, 6.3); crack.alpha = 0.8; crack.hold = 0.7; crack.delay = 0.57;
  }

  private seal(f: FoeView): void {
    const size = (f.radius + 0.55) * 2.3, y = f.pos.y + 0.07;
    this.sharp.add(f.pos.x, y, f.pos.z, size, size, this.now * 0.5, TILE.seal, MODE.ground, GOLD, 0.95);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 - this.now * 0.5;
      this.sharp.add(f.pos.x + Math.sin(a) * f.radius * 1.5, f.pos.y + f.height * 0.45, f.pos.z + Math.cos(a) * f.radius * 1.5, 0.18, 0.4, 0, TILE.rune, MODE.upright, BRASS, 0.95);
    }
  }

  private spirit(dt: number): void {
    const r = this.rush;
    if (r.t > 1) {
      this.ghost.visible = this.ghostInk.visible = false;
      return;
    }
    r.t += dt;
    const sin = Math.sin(r.yaw), cos = Math.cos(r.yaw);
    for (let i = 0; i < 3; i++) {
      const t = Math.max(0, r.t - i * 0.07);
      // Fast through the middle: in, three cuts, out.
      const along = -2 + 11 * (1 - (1 - Math.min(1, t)) ** 2);
      const size = (1.35 - i * 0.2) * (r.t > 0.8 ? Math.max(0, 1 - (r.t - 0.8) / 0.2) : 1);
      this.quat.setFromAxisAngle(this.at.set(0, 1, 0), r.yaw + Math.sin(t * 17) * 0.5);
      this.matrix.compose(this.at.set(r.x + sin * along, r.y, r.z + cos * along), this.quat, this.scale.setScalar(size));
      this.ghost.setMatrixAt(i, this.matrix);
    }
    this.ghost.count = this.ghostInk.count = 3;
    this.ghost.visible = this.ghostInk.visible = true;
    this.ghost.instanceMatrix.needsUpdate = true;
    if (r.slashes < 3 && r.t > 0.1 + r.slashes * 0.18) {
      const along = 1 + r.slashes * 2.6;
      const p = this.bright.spawn(r.x + sin * along, r.y + 1.1, r.z + cos * along, TILE.slash, GHOST, 3.4, 0.24);
      p.rot = [-0.5, 3.6, 0.1][r.slashes]!; p.hold = 0.1;
      r.slashes++;
    }
  }

  private afterBoss(dt: number): void {
    const b = this.bossDeath;
    if (b.t > 3) return;
    b.t += dt;
    if (!this.beat(30)) return;
    for (let i = 0; i < 2; i++) {
      const p = this.bright.spawn(b.x + rand(-1, 1), b.y + rand(0.2, 2.6), b.z + rand(-1, 1), i ? TILE.shard : TILE.diamond, i ? BRASS : EMBER, rand(0.12, 0.28), rand(1.2, 2.2));
      p.vy = rand(0.6, 2); p.vx = rand(-0.6, 0.6); p.vz = rand(-0.6, 0.6); p.spin = rand(-3, 3);
    }
  }

  // ------------------------------------------------------------ events

  handle(events: readonly GameEvent[], view: GameView): void {
    this.view = view;
    const ground = (x: number, z: number) => view.level.height(x, z);
    for (const e of events) {
      switch (e.type) {
        case 'parry': this.parry(e, view); break;
        case 'guard': {
          const { x, y, z } = e.at;
          this.flash(x, y, z, 1.0, STEEL, TILE.burst, 0.11);
          this.sparks(x, y, z, this.toHero(e.foe, view), 8, STEEL, 4.5, 0.22, 0.09);
          this.cloud(x, y - 0.1, z, 4, DULL, 0.34);
          break;
        }
        case 'guardbreak':
          this.flash(e.at.x, e.at.y + 1, e.at.z, 1.5, STEEL, TILE.burst, 0.2);
          this.sparks(e.at.x, e.at.y + 1, e.at.z, null, 16, STEEL, 6, 0.45, 0.08);
          this.ring(e.at.x, e.at.y + 1, e.at.z, 0.4, 2.4, 0.3, DULL, MODE.face, 0.18);
          break;
        case 'hit': this.hit(e); break;
        case 'hurt': {
          const { x, y, z } = e.at;
          this.dir.set(e.dirX, 0.2, e.dirZ).normalize();
          // No gore: she is stone, so a hit knocks chips off her.
          this.flash(x, y, z, 0.7 + e.power * 0.6, CRIMSON, TILE.burst, 0.16);
          this.sparks(x, y, z, this.dir, 6 + Math.round(e.power * 6), CRIMSON, 6, 0.28, 0.08);
          this.sparks(x, y, z, this.dir, 5, WHITE, 7, 0.18, 0.06);
          for (let i = 0; i < 6 + e.power * 8; i++) this.chip(x, y, z, this.dir, i % 3 ? STONE : BRONZE, rand(0.09, 0.16));
          break;
        }
        case 'dodge':
          for (let i = 0; i < 6; i++) this.kickUp(e.at.x, ground(e.at.x, e.at.z), e.at.z, -e.dirX * rand(1, 3) + rand(-0.6, 0.6), -e.dirZ * rand(1, 3) + rand(-0.6, 0.6), 0.3);
          break;
        case 'perfectdodge': {
          const { x, z } = e.at, y = ground(x, z);
          this.ring(x, y + 0.08, z, 0.8, 4.2, 0.5, WHITE, MODE.ground, 0.09);
          this.ring(x, y + 0.08, z, 0.4, 3, 0.65, SOUL, MODE.ground, 0.1);
          this.ring(x, y + 0.9, z, 0.7, 2.6, 0.35, SOUL, MODE.face, 0.08);
          // Two crescents closing on where she was.
          for (const turn of [0.5, 0.5 + Math.PI]) {
            const p = this.bright.spawn(x, y + 0.9, z, TILE.slash, SOUL, 2.2, 0.26);
            p.rot = turn; p.to = 1.4; p.spin = 5; p.hold = 0.4;
          }
          for (let i = 0; i < 8; i++) {
            const p = this.bright.spawn(x + rand(-0.35, 0.35), y + rand(0.2, 1.3), z + rand(-0.35, 0.35), TILE.diamond, SOUL, 0.16, rand(0.3, 0.6));
            p.to = 0.02; p.vy = 0.3;
          }
          break;
        }
        case 'shoot': this.shootFlash(e); break;
        case 'empty':
          this.muzzle(this.tip);
          this.cloud(this.tip.x, this.tip.y, this.tip.z, 3, ASH, 0.16);
          break;
        case 'impact': {
          const { x, y, z } = e.at;
          const tone = e.shot === 'lantern' || e.shot === 'bead' ? EMBER : e.shot === 'needle' || e.shot === 'thread' ? BRASS : BRONZE;
          this.flash(x, y, z, e.shot === 'needle' ? 0.28 : 0.6, tone, TILE.star, 0.12);
          this.sparks(x, y, z, null, e.shot === 'needle' ? 3 : 7, tone, 3.5, 0.25, 0.05);
          if (e.shot !== 'needle') this.cloud(x, y, z, 3, DUST[view.area], 0.35);
          if (y - ground(x, z) < 0.3) this.stain(x, z, e.shot === 'needle' ? 0.12 : 0.45, SCORCH);
          break;
        }
        case 'blast': this.blast(e.at.x, e.at.y, e.at.z, e.radius); break;
        case 'shock': {
          const y = ground(e.at.x, e.at.z);
          for (let i = 0; i < 18; i++) this.puff(e.at.x, y, e.at.z, 0.6, (i / 18) * Math.PI * 2, 4);
          this.flash(e.at.x, y + 0.3, e.at.z, 1.8, SURGE[view.area], TILE.burst, 0.12);
          this.crack(e.at.x, e.at.z, 1.6);
          this.stain(e.at.x, e.at.z, 1.3, SCORCH);
          break;
        }
        case 'chargeready':
          if (this.targets) this.targets.heroTip(this.tip);
          else this.muzzle(this.tip);
          this.flash(this.tip.x, this.tip.y, this.tip.z, 0.9, view.hero.shotCharge > 0 ? QI : AMBER, TILE.star, 0.25);
          this.ring(this.tip.x, this.tip.y, this.tip.z, 1.1, 0.1, 0.25, WHITE, MODE.face, 0.14);
          break;
        case 'focus': {
          const h = view.hero.pos;
          for (let i = 0; i < 6; i++) {
            const a = i * 1.05;
            const p = this.bright.spawn(h.x + Math.sin(a) * 0.45, h.y + 0.3, h.z + Math.cos(a) * 0.45, TILE.diamond, WHITE, 0.12, 0.6);
            p.vy = 1.8 + i * 0.15;
          }
          break;
        }
        case 'reel': this.shatter(e, view); break;
        case 'topple': this.fallen(e, view); break;
        case 'fatal': this.fatal(e, view); break;
        case 'still': {
          const { x, z } = e.at, y = ground(x, z);
          this.ring(x, y + 0.1, z, 0.6, 9, 0.5, GOLD, MODE.ground, 0.05);
          this.flash(x, y + 1.1, z, 1.3, GOLD, TILE.seal, 0.35);
          for (const id of e.foes) {
            const f = view.foes.find((o) => o.id === id);
            if (f) this.flash(f.pos.x, f.pos.y + f.height * 0.6, f.pos.z, 1.2, GOLD, TILE.seal, 0.3);
          }
          break;
        }
        case 'thread':
          this.threadFor = 0.28;
          this.threadTo.set(e.to.x, e.to.y, e.to.z);
          this.flash(e.to.x, e.to.y, e.to.z, 0.8, QI, TILE.star, 0.18);
          this.ring(e.to.x, e.to.y, e.to.z, 1.2, 0.2, 0.25, QI, MODE.face, 0.14);
          break;
        case 'spirit': {
          const { x, z } = e.at, y = ground(x, z);
          if (e.spirit === 'general') {
            Object.assign(this.rush, { t: 0, x, y, z, yaw: e.yaw, slashes: 0 });
            for (let i = 0; i < 10; i++) this.puff(x, y, z, 0.5, rand(0, 6.3), 2);
          } else {
            // The Oracle's ring of fire.
            this.ring(x, y + 0.1, z, 1, 11, 0.6, EMBER, MODE.ground, 0.06);
            for (let i = 0; i < 24; i++) {
              const a = (i / 24) * Math.PI * 2;
              const p = this.bright.spawn(x + Math.sin(a), y + 0.9, z + Math.cos(a), TILE.flame, i % 2 ? EMBER : AMBER, 0.6, 0.75);
              p.vx = Math.sin(a) * 9; p.vz = Math.cos(a) * 9; p.drag = 2.2; p.tall = 1.3; p.hold = 0.7;
            }
          }
          break;
        }
        case 'drink':
          for (let i = 0; i < 14; i++) {
            const a = rand(0, 6.3);
            const p = this.bright.spawn(e.at.x + Math.sin(a) * 0.5, e.at.y + rand(0, 0.6), e.at.z + Math.cos(a) * 0.5, TILE.leaf, i % 3 ? AMBROSIA : LAUREL, rand(0.18, 0.28), rand(0.7, 1.2));
            p.vy = rand(0.8, 1.6); p.vx = Math.cos(a) * 0.6; p.vz = -Math.sin(a) * 0.6; p.spin = rand(-4, 4); p.delay = i * 0.025;
          }
          break;
        case 'kill': this.kill(e, view); break;
        case 'boss':
          if (e.stage === 'shift') {
            const f = view.foes.find((o) => o.id === e.foe);
            if (!f) break;
            this.ring(f.pos.x, f.pos.y + 0.1, f.pos.z, 1, 10, 0.7, SURGE[view.area], MODE.ground, 0.07);
            for (let i = 0; i < 24; i++) this.puff(f.pos.x, f.pos.y, f.pos.z, f.radius, (i / 24) * 6.283, 5);
          }
          break;
        case 'tell':
          // Red means a guard won't stop it.
          if (e.fury) {
            this.flash(e.at.x, e.at.y, e.at.z, 1.1, FURY, TILE.star, 0.4);
            this.ring(e.at.x, e.at.y, e.at.z, 2, 0.5, 0.35, FURY, MODE.face, 0.12);
          }
          break;
        case 'shrine': {
          const s = view.level.shrines.find((o) => o.id === e.shrine);
          if (!s) break;
          const y = ground(s.x, s.z);
          this.ring(s.x, y + 0.06, s.z, 0.5, e.first ? 7 : 3.5, 0.9, GOLD, MODE.ground, 0.06);
          for (let i = 0; i < (e.first ? 40 : 18); i++) {
            const a = rand(0, 6.3), d = rand(0.2, 1.1);
            const p = this.bright.spawn(s.x + Math.sin(a) * d, y + rand(0, 0.4), s.z + Math.cos(a) * d, i % 3 ? TILE.diamond : TILE.leaf, i % 3 ? AMBROSIA : LAUREL, rand(0.12, 0.24), rand(1, 2.2));
            p.vy = rand(0.7, 2.2); p.spin = rand(-3, 3); p.delay = rand(0, 0.5);
          }
          break;
        }
        case 'pickup': {
          const h = view.hero.pos;
          this.ring(h.x, h.y + 0.08, h.z, 0.3, 3, 0.6, GOLD, MODE.ground, 0.07);
          for (let i = 0; i < 12; i++) {
            const p = this.bright.spawn(h.x + rand(-0.5, 0.5), h.y + rand(0.3, 1.5), h.z + rand(-0.5, 0.5), TILE.star, AMBROSIA, rand(0.14, 0.26), 0.8);
            p.vy = 0.8; p.delay = i * 0.04;
          }
          break;
        }
        case 'embers':
          if (e.recovered) this.gather(view.hero.pos.x, view.hero.pos.y + 0.4, view.hero.pos.z, 20);
          break;
        case 'step': this.step(e.at.x, e.at.z, e.run, view); break;
        case 'death': {
          const { x, y, z } = e.at;
          for (let i = 0; i < 30; i++) {
            const p = this.bright.spawn(x + rand(-0.3, 0.3), y + rand(0.1, 1.2), z + rand(-0.3, 0.3), i % 2 ? TILE.shard : TILE.diamond, i % 2 ? STONE : EMBER, rand(0.08, 0.2), rand(1, 2.4));
            p.vy = rand(0.3, 1.4); p.vx = rand(-0.5, 0.5); p.vz = rand(-0.5, 0.5); p.spin = rand(-4, 4);
          }
          break;
        }
      }
    }
  }

  /** Unit direction from a foe to the hero: the way a blow was travelling. */
  private toHero(foe: number | null, view: GameView): THREE.Vector3 | null {
    const f = foe === null ? undefined : view.foes.find((o) => o.id === foe);
    const h = view.hero;
    if (f) this.dir.set(h.pos.x - f.pos.x, 0.15, h.pos.z - f.pos.z);
    else this.dir.set(-Math.sin(h.yaw), 0.15, -Math.cos(h.yaw));
    return this.dir.normalize();
  }

  /** THE moment: a white-gold radial burst, a sharp ring like a struck bell and sparks along the blow. Grows with the chain. */
  private parry(e: Extract<GameEvent, { type: 'parry' }>, view: GameView): void {
    const { x, y, z } = e.at;
    const grow = 1 + Math.min(8, e.chain) * 0.07 + (e.fury ? 0.3 : 0);
    const along = this.toHero(e.foe, view)!;
    const rays = this.bright.spawn(x, y, z, TILE.rays, BRASS, 1.5 * grow, 0.22);
    rays.to = 1.9 * grow; rays.rot = rand(0, 1); rays.hold = 0.45;
    const star = this.bright.spawn(x, y, z, TILE.star, GOLD, 1.25 * grow, 0.2);
    star.to = 0.6; star.rot = rand(0.25, 0.55) * (Math.random() < 0.5 ? -1 : 1); star.hold = 0.55;
    this.flash(x, y, z, 0.75 * grow, GOLD, TILE.disc, 0.06);
    this.ring(x, y, z, 1, 3.4 * grow, 0.32, BRASS, MODE.face, 0.1);
    if (e.chain >= 3 || e.fury) this.ring(x, y, z, 0.3, 3.2 * grow, 0.55, GOLD, MODE.face, 0.07, 0.09);
    if (e.fury) this.ring(x, y, z, 0.5, 6, 0.42, FURY, MODE.face, 0.06, 0.03);
    this.sparks(x, y, z, along, Math.round(16 * grow), BRASS, 11, 0.42, 0.14);
    this.sparks(x, y, z, null, 8, GOLD, 8, 0.26, 0.09);
    const shards = Math.min(8, 2 + e.chain);
    for (let i = 0; i < shards; i++) {
      const p = this.bright.spawn(x + rand(-0.3, 0.3), y + rand(0, 0.3), z + rand(-0.3, 0.3), TILE.shard, i % 3 ? BRASS : GOLD, 0.17 + rand(0, 0.08), rand(0.7, 1.1));
      p.vx = rand(-1.6, 1.6); p.vy = rand(1.2, 2.6); p.vz = rand(-1.6, 1.6); p.gravity = 4; p.drag = 1.6; p.spin = rand(-7, 7); p.delay = 0.04 + i * 0.025; p.hold = 0.6;
    }
    this.ring(x, view.level.height(x, z) + 0.07, z, 0.6, 3 * grow, 0.4, BRASS, MODE.ground, 0.07);
  }

  private hit(e: Extract<GameEvent, { type: 'hit' }>): void {
    if (e.how === 'fatal') return;
    const { x, y, z } = e.at;
    this.dir.set(e.dirX, 0.25, e.dirZ).normalize();
    if (e.how === 'needle' || e.how === 'thread') {
      this.flash(x, y, z, e.weak ? 0.6 : 0.34, e.weak ? QI : AMBER, TILE.star, 0.1);
      this.sparks(x, y, z, this.dir, e.weak ? 5 : 2, e.weak ? QI : BRASS, 5, 0.18, 0.05);
    } else {
      const power = Math.min(1, e.how === 'heavy' || e.how === 'shell' ? Math.max(0.6, e.power) : e.power);
      this.flash(x, y, z, 0.7 + power * 1.2, AMBER, TILE.burst, 0.13 + power * 0.08);
      const cut = this.bright.spawn(x, y, z, TILE.slash, VIOLET, 1.1 + power * 1.3, 0.16 + power * 0.07);
      this.side = -this.side;
      cut.rot = this.side * rand(0.35, 0.9) + (this.side < 0 ? Math.PI : 0); cut.hold = 0.2;
      this.wedges(x, y, z, this.dir, 2 + Math.round(power * 3), AMBER, 4 + power * 5);
      this.sparks(x, y, z, this.dir, 4 + Math.round(power * 8), BRASS, 5 + power * 5, 0.3, 0.1);
      for (let i = 0; i < 3 + power * 6; i++) this.chip(x, y, z, this.dir, INK, 0.08 + power * 0.07);
      if (power > 0.6) this.ring(x, y, z, 0.3, 2.4, 0.25, AMBER, MODE.face, 0.14);
    }
    if (e.weak) this.ring(x, y, z, 0.2, 1.3, 0.24, QI, MODE.face, 0.2);
    if (e.how === 'returned') this.ring(x, y, z, 0.4, 3, 0.35, GOLD, MODE.face, 0.12);
  }

  private fatal(e: Extract<GameEvent, { type: 'fatal' }>, view: GameView): void {
    const { x, y, z } = e.at;
    if (e.phase === 'start') {
      this.ring(x, y, z, 2.6, 0.2, 0.4, WHITE, MODE.face, 0.1);
      return;
    }
    const h = view.hero.pos;
    this.dir.set(x - h.x, 0.3, z - h.z).normalize();
    const cut = this.bright.spawn(x, y, z, TILE.slash, CRIMSON, 2.7, 0.34);
    cut.rot = -0.55; cut.to = 3.3; cut.hold = 0.4;
    const ink = this.dust.spawn(x, y, z, TILE.splat, INK, 1.2, 0.25);
    ink.to = 2; ink.alpha = 0.8;
    this.flash(x, y, z, 1.8, AMBER, TILE.star, 0.3);
    this.ring(x, y, z, 0.6, 4, 0.45, BRASS, MODE.face, 0.1);
    this.wedges(x, y, z, this.dir, 6, AMBER, 10);
    this.sparks(x, y, z, this.dir, 16, BRASS, 10, 0.5, 0.1);
    for (let i = 0; i < 16; i++) this.chip(x, y, z, this.dir, i % 3 ? INK : i % 2 ? BRONZE : CRIMSON, rand(0.1, 0.22));
    this.stain(x + this.dir.x, z + this.dir.z, 1.1, SCORCH);
  }

  /** An ink-edged fireball: a white heart, tongues of flame thrown out of it, then dark smoke that hangs. */
  private blast(x: number, y: number, z: number, radius: number): void {
    const r = Math.max(1, radius), floor = this.view!.level.height(x, z);
    const white = this.bright.spawn(x, y, z, TILE.disc, AMBER, r * 1.25, 0.08);
    white.hold = 1;
    this.flash(x, y, z, r * 1.55, EMBER, TILE.burst, 0.18);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rand(-0.2, 0.2), v = r * rand(3.6, 5.4);
      const p = this.bright.spawn(x, y, z, TILE.comet, i % 3 === 0 ? AMBER : i % 3 === 1 ? EMBER : CRIMSON, r * rand(0.45, 0.65), rand(0.22, 0.32));
      p.mode = MODE.stretch; p.tall = 0.75; p.stretch = 0.09;
      p.vx = Math.sin(a) * v; p.vz = Math.cos(a) * v; p.vy = rand(-0.2, 0.9) * v * 0.5; p.drag = 5; p.hold = 0.55;
    }
    const dark = this.dust.spawn(x, y, z, TILE.puff, SMOKE, r * 1.6, 0.35);
    dark.to = r * 2.2;
    this.ring(x, floor + 0.1, z, 0.8, r * 2.5, 0.4, AMBER, MODE.ground, 0.12);
    this.ring(x, y, z, 0.6, r * 2.2, 0.28, BRASS, MODE.face, 0.1, 0.05);
    this.sparks(x, y, z, null, 18, EMBER, 10, 0.45, 0.1);
    for (let i = 0; i < 14; i++) {
      const a = rand(0, 6.3);
      const p = this.dust.spawn(x + Math.sin(a) * r * 0.4, y + rand(-0.3, 0.5), z + Math.cos(a) * r * 0.4, TILE.puff, i % 2 ? SMOKE : ASH, rand(0.7, 1.2), rand(1, 1.9));
      p.to = p.from * 1.8; p.vx = Math.sin(a) * 2.5; p.vz = Math.cos(a) * 2.5; p.vy = rand(0.3, 1.4); p.drag = 3; p.delay = 0.09; p.alpha = 0.85; p.hold = 0.2; p.rot = rand(-0.5, 0.5); p.floor = floor + 0.2;
    }
    for (let i = 0; i < 12; i++) {
      this.dir.set(rand(-1, 1), rand(0.3, 1), rand(-1, 1)).normalize();
      this.chip(x, y, z, this.dir, INK, rand(0.1, 0.2));
    }
    this.stain(x, z, r * 0.8, SCORCH);
    this.crack(x, z, r);
  }

  private shootFlash(e: Extract<GameEvent, { type: 'shoot' }>): void {
    const { x, y, z } = e.at;
    if (e.who !== 'hero') {
      this.flash(x, y, z, 0.6, e.shot === 'lantern' || e.shot === 'bead' ? EMBER : BRASS, TILE.burst, 0.1);
      return;
    }
    const lance = e.shot === 'shell';
    this.flash(x, y, z, lance ? 1.3 + e.charge * 0.8 : 0.55, QI, TILE.star, lance ? 0.14 : 0.08);
    this.dir.set(e.dir.x, e.dir.y, e.dir.z).normalize();
    this.sparks(x, y, z, this.dir, lance ? 10 : 3, BRASS, lance ? 7 : 4, 0.18, 0.05);
    if (!lance) return;
    this.wedges(x, y, z, this.dir, 4, EMBER, 7);
    this.ring(x, y, z, 0.2, 1.6, 0.22, QI, MODE.face, 0.18);
    for (let i = 0; i < 8; i++) {
      const p = this.dust.spawn(x, y, z, TILE.puff, i % 2 ? SMOKE : ASH, 0.2, rand(0.5, 1));
      p.to = 0.6; p.vx = -this.dir.x * rand(0, 2) + rand(-0.8, 0.8); p.vz = -this.dir.z * rand(0, 2) + rand(-0.8, 0.8); p.vy = rand(0, 0.8); p.drag = 3; p.alpha = 0.8; p.rot = rand(-0.5, 0.5);
    }
  }

  private kill(e: Extract<GameEvent, { type: 'kill' }>, view: GameView): void {
    const { x, y, z } = e.at;
    const floor = view.level.height(x, z);
    this.dir.set(e.dirX, 0.4, e.dirZ).normalize();
    // A shade comes apart into ink and violet soul-stuff.
    for (let i = 0; i < (e.boss ? 50 : 16); i++) {
      const p = this.bright.spawn(x + rand(-0.3, 0.3), y + rand(-0.3, 0.6), z + rand(-0.3, 0.3), i % 4 ? TILE.shard : TILE.splat, i % 3 ? INK : SOUL, rand(0.17, e.boss ? 0.45 : 0.32), rand(0.9, 1.8));
      p.vx = this.dir.x * rand(0, 4) + rand(-1.5, 1.5); p.vz = this.dir.z * rand(0, 4) + rand(-1.5, 1.5); p.vy = rand(0.5, 4); p.gravity = 6; p.drag = 1.2; p.spin = rand(-9, 9); p.floor = floor + 0.08;
    }
    this.cloud(x, floor + 0.4, z, e.boss ? 14 : 5, SMOKE, e.boss ? 1.1 : 0.55);
    this.gather(x, y, z, e.boss ? 36 : Math.min(14, 4 + Math.round(e.embers / 20)));
    if (e.boss) {
      Object.assign(this.bossDeath, { t: 0, x, y: floor, z });
      this.flash(x, y, z, 5, AMBER, TILE.rays, 0.6);
      this.ring(x, y, z, 1, 12, 1.1, BRASS, MODE.face, 0.05);
      this.ring(x, floor + 0.1, z, 1, 16, 1.5, AMBER, MODE.ground, 0.045);
    }
  }

  /** Embers leave a body, hang a moment, then fly to the hero. */
  private gather(x: number, y: number, z: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.bright.spawn(x + rand(-0.3, 0.3), y + rand(-0.2, 0.4), z + rand(-0.3, 0.3), TILE.diamond, i % 3 ? EMBER : AMBER, rand(0.17, 0.26), 3);
      p.vx = rand(-2, 2); p.vy = rand(0.5, 3); p.vz = rand(-2, 2); p.drag = 2.5; p.homing = true; p.delay = i * 0.012; p.hold = 0.9;
    }
  }

  private step(x: number, z: number, run: boolean, view: GameView): void {
    const y = view.level.height(x, z) + 0.04;
    const h = view.hero, s = run ? 1.4 : 1;
    this.side = -this.side;
    const fx = x - Math.cos(h.yaw) * 0.13 * this.side, fz = z + Math.sin(h.yaw) * 0.13 * this.side;
    if (view.area === 'lake' || view.area === 'grove') {
      const water = RIPPLE[view.area];
      this.ring(fx, y, fz, 0.2, 1.1 * s, 0.7, water, MODE.ground, -0.1);
      if (run || view.area === 'lake') this.ring(fx, y, fz, 0.1, 0.7 * s, 0.6, water, MODE.ground, -0.12, 0.12);
      if (run) for (let i = 0; i < 3; i++) {
        const p = this.dust.spawn(fx, y + 0.05, fz, TILE.diamond, water, 0.06, 0.3);
        p.vx = rand(-1, 1); p.vz = rand(-1, 1); p.vy = rand(1, 2); p.gravity = 9;
      }
      return;
    }
    const basalt = view.area === 'stairs';
    for (let i = 0; i < (run ? 4 : 2); i++) this.kickUp(fx, y, fz, rand(-0.6, 0.6) - h.vx * 0.12, rand(-0.6, 0.6) - h.vz * 0.12, 0.18);
    const print = this.marks.spawn(fx, y, fz, TILE.foot, SCORCH, 0.22, basalt ? 16 : 12);
    print.mode = MODE.ground; print.rot = h.yaw + Math.PI; print.alpha = basalt ? 0.6 : 0.4; print.hold = 0.7;
  }

  // ------------------------------------------------------------ pieces

  /** Long points thrown forward from a blow. */
  private wedges(x: number, y: number, z: number, along: THREE.Vector3, n: number, color: THREE.Color, speed: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.bright.spawn(x, y, z, TILE.wedge, color, 0.24, rand(0.12, 0.2));
      const v = speed * rand(0.8, 1.3);
      p.mode = MODE.stretch; p.tall = 0.9; p.stretch = 0.1; p.drag = 6; p.hold = 0.45;
      p.vx = (along.x + rand(-0.6, 0.6)) * v; p.vy = (along.y + rand(-0.5, 0.6)) * v; p.vz = (along.z + rand(-0.6, 0.6)) * v;
    }
  }

  private crack(x: number, z: number, size: number): void {
    const p = this.marks.spawn(x, this.view!.level.height(x, z) + 0.045, z, TILE.crack, SCORCH, size * 2, 14);
    p.mode = MODE.ground; p.rot = rand(0, 6.3); p.alpha = 0.8; p.hold = 0.7;
  }

  /** Full size on the first frame, then thins. */
  private flash(x: number, y: number, z: number, size: number, color: THREE.Color, tile: number, life: number): void {
    const p = this.bright.spawn(x, y, z, tile, color, size, life);
    p.to = size * 0.45;
    p.hold = 0.35;
  }

  private ring(x: number, y: number, z: number, from: number, to: number, life: number, color: THREE.Color, mode: number, thickness: number, delay = 0): void {
    const p = this.bright.spawn(x, y, z, TILE.ring, color, from, life);
    p.to = to; p.mode = mode; p.rot = thickness; p.delay = delay; p.hold = 0.3;
  }

  /** Streaks thrown along `along`, or every way. */
  private sparks(x: number, y: number, z: number, along: THREE.Vector3 | null, n: number, color: THREE.Color, speed: number, life: number, width: number): void {
    const ax = along?.x ?? 0, ay = along?.y ?? 0, az = along?.z ?? 0, spread = along ? 0.75 : 1;
    for (let i = 0; i < n; i++) {
      let rx = rand(-1, 1), ry = rand(-0.7, 1), rz = rand(-1, 1);
      const l = Math.hypot(rx, ry, rz) || 1;
      rx = ax + (rx / l) * spread; ry = ay + (ry / l) * spread; rz = az + (rz / l) * spread;
      const v = speed * rand(0.45, 1.15);
      const p: Particle = this.bright.spawn(x, y, z, TILE.streak, color, width * 4, life * rand(0.6, 1.3));
      p.mode = MODE.stretch; p.tall = 0.25; p.rot = 1; p.stretch = 0.07;
      p.vx = rx * v; p.vy = ry * v; p.vz = rz * v; p.gravity = 9; p.drag = 3;
    }
  }

  /** A solid fleck that falls, bounces and lies there. */
  private chip(x: number, y: number, z: number, along: THREE.Vector3, color: THREE.Color, size: number): void {
    const p = this.dust.spawn(x, y, z, TILE.shard, color, size, rand(0.8, 1.6));
    p.vx = along.x * rand(1, 5) + rand(-1.5, 1.5); p.vy = along.y * rand(1, 4) + rand(0, 2.5); p.vz = along.z * rand(1, 5) + rand(-1.5, 1.5);
    p.gravity = 11; p.spin = rand(-12, 12); p.hold = 0.75;
    p.floor = this.view!.level.height(x, z) + 0.05;
  }

  private cloud(x: number, y: number, z: number, n: number, color: THREE.Color, size: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.dust.spawn(x + rand(-0.15, 0.15), y + rand(-0.1, 0.1), z + rand(-0.15, 0.15), TILE.puff, color, size * rand(0.7, 1.2), rand(0.3, 0.7));
      p.to = p.from * 1.8; p.vx = rand(-1, 1); p.vy = rand(0.1, 0.9); p.vz = rand(-1, 1); p.drag = 3; p.alpha = 0.85; p.hold = 0.2; p.rot = rand(-0.5, 0.5);
    }
  }

  private kickUp(x: number, y: number, z: number, vx: number, vz: number, size: number): void {
    const tone = DUST[this.view!.area];
    const p = this.dust.spawn(x, y + 0.06, z, TILE.puff, tone, size * rand(0.6, 1), rand(0.3, 0.55));
    p.to = size * 1.8; p.vx = vx; p.vz = vz; p.vy = rand(0.2, 0.6); p.drag = 4; p.alpha = 0.85; p.hold = 0.2; p.rot = rand(-0.5, 0.5);
  }

  /** A mark that stays a while, so the arena remembers. */
  private stain(x: number, z: number, size: number, color: THREE.Color): void {
    const y = this.view!.level.height(x, z) + 0.03 + Math.random() * 0.01;
    const p = this.marks.spawn(x, y, z, TILE.splat, color, size * 1.6, 30);
    p.mode = MODE.ground; p.rot = rand(0, 6.3); p.alpha = 0.5; p.hold = 0.75;
  }
}
