/**
 * Everything brief: shots, warnings, pickups, splashes, numbers, and the sea's bad moods. Events start things,
 * `update` redraws them all from scratch each frame. Ours are cream, teal and yellow; theirs are dark with a red-pink rim.
 */
import * as THREE from 'three';
import { FISH } from '../data/fish';
import { ITEMS, RARITY_COLOR } from '../data/items';
import { PALETTE } from '../data/world';
import type { EnemyKind, GameEvent, GameView, ItemId, Shot, ShotKind } from '../types';
import { BANG, Digits, MINUS, Sprites, makeSolids } from './fx/batch';
import { Particles, type Bit } from './fx/particles';
import { Flight } from './fx/flight';
import { Decals, Rings, Wake, syncWater, type Decal } from './fx/water';
import { stamped } from './feel';
import { RING } from './env/places';
import { lights } from './kit';
import type { ViewPart } from './ports';
import { waterHeight } from './waves';

const C = {
  cream: new THREE.Color('#ffeed5'), white: new THREE.Color('#ffffff'), ink: new THREE.Color('#101c31'), teal: new THREE.Color('#27b3a4'), mint: new THREE.Color('#8ff0c8'),
  yellow: new THREE.Color('#ffd45a'), stamp: new THREE.Color('#d3123a'), orange: new THREE.Color('#ff8a2a'), red: new THREE.Color('#ff2a50'), pink: new THREE.Color('#ff617b'), violet: new THREE.Color('#8a6fd0'),
  smoke: new THREE.Color('#4b4a56'), paper: new THREE.Color('#d9b98a'), string: new THREE.Color('#8a5a24'), ash: new THREE.Color('#8d8790'), wood: new THREE.Color('#6a4420'), wood2: new THREE.Color('#432904'), drop: new THREE.Color('#cfeee4'), tar: new THREE.Color('#2a1c3c'), rock: new THREE.Color('#a49d9c'),
};
/** What each kind comes apart into. */
const BITS: Record<EnemyKind, readonly [string, string]> = {
  lampwisp: ['#e2c79a', '#4a2c4a'], buoyling: ['#ac0029', '#ffeed5'], bellmaw: ['#6f9fb0', '#101c31'], slatejaw: ['#6a7a80', '#a49d9c'], stitcher: ['#5d6a94', '#dfe7e4'],
  hullmite: ['#4a2c4a', '#a4756a'], tarpot: ['#432904', '#2a1c3c'], trawler: ['#cfc6dc', '#5a4a94'], hush: ['#2a1b4a', '#8a6fd0'],
  bellmother: ['#6f9fb0', '#ffd45a'], breakwater: ['#a49d9c', '#6a4420'], kilnworm: ['#8a2a16', '#4a3338'], consignee: ['#c4552d', '#227c75'], sender: ['#d9b98a', '#ac0029'],
};
/** Everything flung about is this much larger than life; phones need it. */
const BIG = 1.4;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Mark { kind: Decal; x: number; z: number; r: number; age: number; dur: number; color: THREE.Color; glowing: boolean; alpha: number; turn: number; long: number; vx: number; vz: number }
interface Tally { id: number; x: number; y: number; z: number; amount: number; crit: boolean; age: number; since: number; ours: boolean }
interface Bolt { x: number; y: number; z: number; x2: number; y2: number; z2: number; age: number; dur: number; kind: 'arc' | 'beam'; seed: number }
interface Coin { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; wait: number }
interface Eyes { x: number; z: number; age: number; seen: number; gap: number }

export class Fx implements ViewPart {
  readonly group = new THREE.Group();
  private solids = makeSolids();
  private foam = new Decals(false, 200);
  private danger = new Decals(true, 64);
  private rings = new Rings();
  /** Red ink on the water: it glows like a warning but lies under them. */
  private stamps = new Decals(true, 8);
  private postmarks: { x: number; z: number; r: number; turn: number; age: number }[] = [];
  private flight = new Flight();
  /** The Lift coming up in the last arena, water running off it. */
  private pour: { x: number; z: number; heading: number; age: number } | null = null;
  private wake = new Wake();
  private sprites = new Sprites();
  private digits = new Digits();
  private bits = new Particles();
  private marks: Mark[] = [];
  private tallies: Tally[] = [];
  private bolts: Bolt[] = [];
  private coins: Coin[] = [];
  private later: { at: number; run: () => void }[] = [];
  private shots = new Map<number, { s: Shot; x: number; y: number; z: number; seen: number }>();
  private vents = new Map<number, { x: number; z: number; r: number; seen: number }>();
  private star: { x: number; z: number; age: number } | null = null;
  private eyes: Eyes[] = [];
  private frame = 0;
  private now = 0;
  private time = 0;
  private spray = 0;
  private spurt = 0;
  private ram = 0;
  private passing = 9;
  private staring = 4;
  private cast = { x: 0, z: 0 };
  private scratch = new THREE.Color();
  private forward = new THREE.Vector3();

  constructor() {
    for (const s of Object.values(this.solids)) this.group.add(s.mesh);
    this.stamps.mesh.renderOrder = 4;
    this.group.add(this.wake.mesh, this.foam.mesh, this.stamps.mesh, this.danger.mesh, this.rings.mesh, this.flight.mesh, this.sprites.mesh, this.digits.mesh);
    this.bits.onPlip = (x, z, size) => { if (size > 0.12 && this.marks.length < 60) this.mark('ring', x, z, 0.35 + size * 2.2, 0.45); };
  }

  // ---------- Building blocks ----------

  private mark(kind: Decal, x: number, z: number, r: number, dur: number, more: Partial<Mark> = {}): Mark {
    if (this.marks.length >= 80) this.marks.shift();
    const m: Mark = { kind, x, z, r, age: 0, dur, color: this.wake.color, glowing: false, alpha: 1, turn: 0, long: 1, vx: 0, vz: 0, ...more };
    this.marks.push(m);
    return m;
  }
  /** `n` bits flung out from a point: `out` sideways and `up` metres a second. */
  private burst(n: number, x: number, y: number, z: number, out: number, up: number, bit: Partial<Bit> & Pick<Bit, 'shape' | 'color'>, dx = 0, dz = 0): void {
    const first = Math.random() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = first + ((i + Math.random() * 0.6) / n) * 6.283, v = out * rand(0.55, 1.2), size = rand(0.75, 1.25);
      this.bits.add({ ...bit, x, y, z, vx: Math.sin(a) * v + dx, vy: up * rand(0.6, 1.2), vz: Math.cos(a) * v + dz, from: (bit.from ?? 0.2) * size * BIG, to: (bit.to ?? 0) * BIG, life: (bit.life ?? 0.4) * rand(0.8, 1.2), spin: rand(-9, 9) });
    }
  }
  /** Drops and a ring. `size` 1 is a person jumping in; 5 is a whale. */
  private splash(x: number, z: number, size: number): void {
    const y = waterHeight(x, z, this.time);
    this.mark('ring', x, z, 1.1 * size + 0.4, 0.45 + size * 0.12);
    if (size > 0.7) {
      this.mark('disc', x, z, 0.75 * size, 0.5 + size * 0.25, { alpha: 0.9 });
      this.later.push({ at: this.now + 0.12, run: () => this.mark('ring', x, z, 1.7 * size, 0.6 + size * 0.15, { alpha: 0.8 }) });
    }
    this.burst(Math.min(16, Math.round(4 + size * 4)), x, y + 0.1, z, 1.2 + size * 0.9, 3 + size * 1.3, { shape: 'chunk', color: C.drop, from: 0.14 + size * 0.07, to: 0.06, life: 0.9, gravity: 13, water: 'plip' });
  }
  /** A star at the point of contact, biggest on its first frame. */
  private spark(x: number, y: number, z: number, size: number, color: THREE.Color, dx = 0, dz = 0): void {
    this.bits.add({ shape: 'spark', x, y, z, color: C.cream, from: size, to: size * 0.15, life: 0.12, rank: 3 });
    this.burst(5, x, y, z, 5 * size + 2, 3, { shape: 'bar', color, from: 0.12 * size + 0.04, to: 0.02, stretch: 5, life: 0.2, drag: 5, rank: 2 }, dx * 6, dz * 6);
  }
  private smoke(x: number, y: number, z: number, n: number, size: number, color = C.ash): void {
    this.burst(n, x, y, z, 0.6 * size, 1.2, { shape: 'chunk', color, from: 0.3 * size, to: 0.75 * size, life: 1.1, drag: 1.6, rank: 0.5 });
  }
  /** Things break: planks and lumps that tumble, then float a while. */
  private wreck(x: number, y: number, z: number, n: number, size: number, a: THREE.Color, b: THREE.Color, dx = 0, dz = 0): void {
    this.burst(Math.ceil(n / 2), x, y, z, 3 + size, 5 + size, { shape: 'chunk', color: a, from: 0.24 * size + 0.08, life: 5, gravity: 14, water: 'float', rank: 1.5 }, dx, dz);
    this.burst(Math.floor(n / 2), x, y, z, 3.5 + size, 5.5 + size, { shape: 'plank', color: b, from: 0.22 * size + 0.08, life: 6, gravity: 14, water: 'float', rank: 1.5 }, dx, dz);
  }
  private pay(x: number, y: number, z: number, n: number): void {
    for (let i = 0; i < n && this.coins.length < 24; i++) this.coins.push({ x, y, z, vx: rand(-3, 3), vy: rand(4, 7), vz: rand(-3, 3), age: 0, wait: i * 0.05 });
  }
  private column(x: number, z: number, height: number, wide: number, n: number): void {
    const y = waterHeight(x, z, this.time);
    this.burst(n, x, y, z, wide, height, { shape: 'chunk', color: C.drop, from: 0.4 + wide * 0.12, to: 0.12, life: 1.3, gravity: 12, water: 'plip', rank: 2 });
  }

  // ---------- Events ----------

  handle(events: readonly GameEvent[], view: GameView): void {
    this.time = view.time;
    for (const e of events) this.on(e, view);
  }

  private on(e: GameEvent, view: GameView): void {
    const { boat } = view;
    switch (e.type) {
      case 'stage': this.clear(); this.wake.color.set(PALETTE[e.stage].water[3]); break;
      case 'shot': this.muzzle(e.kind, e.x, e.y, e.z, e.heading); break;
      case 'hurt': {
        // y is the waterline; the hit lands on the body above it.
        const r = view.enemies.find((m) => m.id === e.id)?.r ?? 1;
        this.spark(e.x - e.dx * 0.5, e.y + r * 0.7, e.z - e.dz * 0.5, e.crit ? 1.15 : 0.7, e.crit ? C.yellow : C.cream, e.dx, e.dz);
        if (e.amount > 0) this.count(e.id, e.x, e.y + 0.6 + Math.min(r, 3) * 1.3, e.z, e.amount, e.crit, false);
        break;
      }
      case 'killed':
        if (e.kind === 'sender') this.farewell(e.x, e.z, boat.x, boat.z);
        else this.kill(e.kind, e.x, e.y, e.z, e.r, e.boss);
        break;
      case 'phantom':
        // It was never there: scraps of paper and nothing else.
        this.burst(16, e.x, 1.3, e.z, 3.4, 3, { shape: 'bar', color: C.violet, from: 0.34, to: 0.12, life: 1.2, drag: 1.5, gravity: -1.5, rank: 2 });
        this.burst(6, e.x, 1, e.z, 0.8, 1.6, { shape: 'spark', color: C.cream, from: 0.16, to: 0.02, life: 1.3, gravity: -1.5 });
        this.mark('ring', e.x, e.z, 3, 0.9, { color: C.violet, glowing: true });
        break;
      case 'telegraph': {
        const m = view.enemies.find((x) => x.id === e.id), y = Math.max(0.6, (m?.y ?? 0) + (m?.r ?? 1) * 1.6 + 0.6);
        for (const s of [-1, 1]) this.bits.add({ shape: 'bar', x: e.x, y, z: e.z, vx: 0.01, vy: 0.01 * s, vz: 0.008, color: C.pink, from: 0.16, to: 0.02, stretch: 7, life: 0.3, rank: 3 });
        this.bits.add({ shape: 'spark', x: e.x, y, z: e.z, color: C.cream, from: 0.55, to: 0.05, life: 0.3, rank: 3 });
        break;
      }
      case 'strike': {
        if (e.kind === 'sender') {
          // The gulp at the end of a recall reaches the whole arena: it happens at the mouth.
          if (e.r > 20) { this.splash(e.x, e.z, 5); this.mark('ring', e.x, e.z, 30, 0.7, { color: C.pink, glowing: true }); break; }
          if (stamped(e, view)) this.stamp(e.x, e.z, e.r);
          // Final notice lands two dozen at once: each gets a small say.
          else if (e.r > 8) { this.splash(e.x, e.z, 1.6); this.mark('ring', e.x, e.z, e.r * 1.15, 0.35, { color: C.pink, glowing: true }); break; }
        }
        const size = Math.min(5, e.r * (e.big ? 0.8 : 0.55));
        this.splash(e.x, e.z, size);
        this.column(e.x, e.z, 6 + size * 1.6, e.r * 0.5, e.big ? 16 : 8);
        this.mark('ring', e.x, e.z, e.r * 1.25, 0.35, { color: C.pink, glowing: true });
        this.bits.add({ shape: 'spark', x: e.x, y: 0.8, z: e.z, color: C.cream, from: Math.min(3.2, e.r * 0.9), to: 0.2, life: 0.14, rank: 3 });
        break;
      }
      case 'boat-hit': {
        this.spark(boat.x - e.dx, 1.2, boat.z - e.dz, 1.4, C.pink, e.dx, e.dz);
        this.wreck(boat.x - e.dx * 0.8, 1, boat.z - e.dz * 0.8, 6, 0.7, C.wood, C.wood, e.dx * 3, e.dz * 3);
        this.splash(boat.x - e.dx * 1.6, boat.z - e.dz * 1.6, 1);
        this.count(-1, boat.x, 3.4, boat.z, e.amount, false, true);
        break;
      }
      case 'blocked':
        this.mark('ring', e.x, e.z, 2.6, 0.35, { color: C.mint, glowing: true });
        this.burst(8, e.x, 1.3, e.z, 4, 3, { shape: 'bar', color: C.mint, from: 0.14, to: 0.02, stretch: 4, life: 0.25, drag: 4 });
        break;
      case 'bump':
        this.wreck(e.x, 0.6, e.z, 3 + Math.min(5, Math.round(e.force * 0.6)), 0.6, C.rock, C.wood);
        this.splash(e.x, e.z, Math.min(2, 0.5 + e.force * 0.15));
        break;
      case 'breach':
        this.wreck(boat.x, 1.1, boat.z, 14, 1, C.wood, C.wood2);
        this.spurt = 1.4;
        break;
      case 'board': this.wreck(boat.x, 1, boat.z, 5, 0.5, C.wood, C.wood); break;
      case 'shake-off': this.splash(boat.x - Math.sin(boat.heading) * 2, boat.z - Math.cos(boat.heading) * 2, 1.4); break;
      case 'boost': if (e.on) {
        const sx = Math.sin(boat.heading), sz = Math.cos(boat.heading), x = boat.x - sx * 1.6, z = boat.z - sz * 1.6;
        this.splash(x, z, 1.5);
        this.burst(8, x, 0.7, z, 1.5, 1.5, { shape: 'spark', color: C.yellow, from: 0.38, to: 0.04, life: 0.3, drag: 3, rank: 2 }, -sx * 7, -sz * 7);
        break;
      } break;
      case 'overheat':
        this.smoke(boat.x, 1.6, boat.z, 9, 1.2, C.smoke);
        this.burst(6, boat.x, 1.4, boat.z, 2.5, 4, { shape: 'spark', color: C.orange, from: 0.2, life: 0.5, gravity: 9 });
        break;
      case 'ability': this.ability(e.id, view, e.r); break;
      case 'proc': this.proc(e, view); break;
      case 'cast': this.cast.x = e.x; this.cast.z = e.z; this.splash(e.x, e.z, 0.5); break;
      case 'reel':
        if (e.good) {
          this.splash(this.cast.x, this.cast.z, 0.35 + Math.min(0.5, e.streak * 0.06));
          if (e.gold) this.burst(7, this.cast.x, 0.5, this.cast.z, 2, 5, { shape: 'spark', color: C.yellow, from: 0.24, life: 0.6, gravity: 9, rank: 2 });
        } else this.mark('ring', this.cast.x, this.cast.z, 0.9, 0.5, { color: C.ink, alpha: 0.7 });
        break;
      case 'caught': {
        this.splash(this.cast.x, this.cast.z, 2);
        this.scratch.set(FISH[e.fish].colors[2]);
        this.burst(e.aberrant ? 14 : 8, this.cast.x, 0.6, this.cast.z, 2.2, 6, { shape: 'spark', color: e.aberrant ? C.violet : this.scratch.clone(), from: 0.24, life: 0.8, gravity: 8, rank: 2 });
        if (e.aberrant) this.mark('ring', this.cast.x, this.cast.z, 5, 0.9, { color: C.violet, glowing: true });
        break;
      }
      case 'discard': this.splash(boat.x + Math.cos(boat.heading) * 1.8, boat.z - Math.sin(boat.heading) * 1.8, 0.9); break;
      case 'pickup':
        if (e.kind === 'scrip') this.pay(boat.x + boat.vx * 0.15, 0.6, boat.z + boat.vz * 0.15, Math.min(6, 2 + Math.floor(e.value / 8)));
        else this.splash(boat.x, boat.z, 0.8);
        break;
      case 'item': {
        const color = new THREE.Color(RARITY_COLOR[ITEMS[e.item].rarity]);
        this.bits.add({ shape: 'spark', x: e.x, y: 1.6, z: e.z, color: C.cream, from: 1.8, to: 0.1, life: 0.16, rank: 3 });
        this.burst(14, e.x, 1.6, e.z, 3, 6, { shape: 'bar', color, from: 0.22, to: 0.05, life: 1, gravity: 8, drag: 1, water: 'plip', rank: 2 });
        this.wreck(e.x, 1.2, e.z, 6, 0.6, C.wood, C.cream);
        this.mark('ring', e.x, e.z, 3.5, 0.6, { color, glowing: true });
        break;
      }
      case 'poi': if (e.kind === 'shrine') this.mark('ring', e.x, e.z, 7, 1.2, { color: C.violet, glowing: true }); else if (e.kind !== 'dock') this.splash(e.x, e.z, 1.2); break;
      case 'boss': this.arrive(view, e.kind); break;
      case 'boss-phase': this.tear(e.x, e.z, e.phase); break;
      case 'ring': {
        const ring = view.pois.find((p) => p.kind === 'ring');
        if (!ring || e.phase === 'cold') break;
        const open = e.phase === 'open', r = view.ring.radius || 14;
        if (open && view.world.stage === 'return') { this.pour = { x: ring.x, z: ring.z, heading: ring.heading, age: 0 }; this.postmarks.length = 0; }
        for (let i = 0; i < 3; i++) this.later.push({ at: this.now + i * 0.22, run: () => this.mark('ring', ring.x, ring.z, r * (open ? 1.3 : 1), 1.5, { color: open ? C.mint : C.yellow, glowing: true }) });
        for (let i = 0; i < (open ? 26 : 12); i++) {
          const a = (i / (open ? 26 : 12)) * 6.283;
          this.bits.add({ shape: 'bar', x: ring.x + Math.sin(a) * r * 0.6, y: 0.4, z: ring.z + Math.cos(a) * r * 0.6, vy: rand(5, 10), color: i % 2 ? C.cream : open ? C.mint : C.yellow, from: 0.45, to: 0.1, stretch: open ? 7 : 4, life: rand(1, 1.7), drag: 0.6, rank: 2 });
        }
        break;
      }
      case 'revive':
        this.bits.add({ shape: 'spark', x: boat.x, y: 1.4, z: boat.z, color: C.cream, from: 4, to: 0.2, life: 0.3, rank: 3 });
        this.burst(24, boat.x, 1, boat.z, 6, 9, { shape: 'bar', color: C.cream, from: 0.32, to: 0.05, life: 1.6, gravity: 5, drag: 1.2, rank: 2 });
        this.column(boat.x, boat.z, 9, 2, 14);
        break;
      case 'over': if (e.outcome === 'sunk') {
        this.splash(boat.x, boat.z, 3.5);
        this.wreck(boat.x, 1, boat.z, 24, 1.1, C.wood, C.wood2);
        this.smoke(boat.x, 1.5, boat.z, 10, 1.5, C.smoke);
      } break;
    }
  }

  private muzzle(kind: ShotKind, x: number, y: number, z: number, heading: number): void {
    const sx = Math.sin(heading), sz = Math.cos(heading), ours = kind === 'harpoon' || kind === 'crit' || kind === 'buoyshot' || kind === 'flare';
    if (kind === 'spark' || kind === 'beam') return;
    if (kind === 'letter') { this.bits.add({ shape: 'spark', x, y, z, color: C.cream, from: 0.8, to: 0.15, life: 0.09, rank: 2 }); return; }
    const big = kind === 'slab' || kind === 'rock' || kind === 'crate' ? 1.5 : kind === 'crit' ? 1.3 : kind === 'buoyshot' ? 0.7 : 1;
    this.bits.add({ shape: 'spark', x: x + sx * 0.4, y, z: z + sz * 0.4, color: ours ? C.cream : C.pink, from: big, to: big * 0.4, life: 0.055, rank: 3 });
    this.burst(3, x + sx * 0.5, y, z + sz * 0.5, 1.6, 1, { shape: 'spark', color: ours ? C.yellow : C.red, from: 0.22 * big, to: 0.02, life: 0.14, drag: 4 }, sx * 9, sz * 9);
    this.burst(2, x + sx * 0.6, y, z + sz * 0.6, 0.4, 0.9, { shape: 'chunk', color: C.ash, from: 0.2 * big, to: 0.4 * big, life: 0.6, drag: 3, rank: 0.4 }, sx * 2.5, sz * 2.5);
  }

  /** Rapid hits on one body add up in one number, so it stays readable. */
  private count(id: number, x: number, y: number, z: number, amount: number, crit: boolean, ours: boolean): void {
    const t = this.tallies.find((o) => o.id === id && o.ours === ours && o.since < 0.5 && o.age < 2);
    if (t) { Object.assign(t, { x, z, amount: t.amount + amount, crit: t.crit || crit, since: 0 }); return; }
    if (this.tallies.length >= 14) this.tallies.shift();
    this.tallies.push({ id, x: x + rand(-0.4, 0.4), y, z, amount, crit, age: 0, since: 0, ours });
  }

  /** The stamp comes down: a postmark the size of a house, and the sea thrown up round it. */
  private stamp(x: number, z: number, r: number): void {
    if (this.postmarks.length >= 8) this.postmarks.shift();
    this.postmarks.push({ x, z, r, turn: rand(-0.6, 0.6), age: 0 });
    this.column(x, z, 12, r * 0.55, 30);
    const y = waterHeight(x, z, this.time);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283;
      this.bits.add({ shape: 'chunk', x: x + Math.sin(a) * r * 0.9, y: y + 0.3, z: z + Math.cos(a) * r * 0.9, vx: Math.sin(a) * 4, vy: rand(5, 10), vz: Math.cos(a) * 4, color: i % 4 ? C.drop : C.red, from: rand(0.45, 0.8), to: 0.1, life: 1.1, gravity: 15, water: 'plip', rank: 2 });
    }
    this.mark('ring', x, z, r * 1.7, 0.9);
  }
  /** The sender tears open: paper everywhere and its strings letting go. No flash. */
  private tear(x: number, z: number, phase: number): void {
    for (let i = 0; i < 3; i++) this.later.push({ at: this.now + i * 0.35, run: () => {
      for (let k = 0; k < 40; k++) {
        const a = Math.random() * 6.283, d = rand(2, 7), v = rand(3, 11);
        this.bits.add({ shape: k % 3 ? 'plank' : 'letter', x: x + Math.sin(a) * d, y: rand(4, 15), z: z + Math.cos(a) * d, vx: Math.sin(a) * v, vy: rand(1, 7), vz: Math.cos(a) * v, color: k % 3 === 0 ? C.white : k % 5 === 0 ? C.cream : C.paper, from: rand(0.8, 1.7), life: rand(2.5, 4.5), gravity: 4, drag: 1.1, spin: rand(-8, 8), water: 'float', rank: 2 });
      }
      for (let k = 0; k < 7 + phase * 2; k++) {
        const a = Math.random() * 6.283;
        this.bits.add({ shape: 'bar', x: x + Math.sin(a) * 6, y: rand(5, 14), z: z + Math.cos(a) * 6, vx: Math.sin(a) * rand(14, 24), vy: rand(-2, 8), vz: Math.cos(a) * rand(14, 24), color: C.string, from: 0.16, to: 0.08, stretch: 22, life: rand(0.6, 1), drag: 2.5, gravity: 9, rank: 3 });
      }
      this.mark('ring', x, z, 16 + i * 8, 1.5);
    } });
    this.mark('shade', x, z, 15, 3, { color: C.ink, alpha: 0.8 });
  }

  /** The sender doesn't go up like the others: stillness, then all that post leaving at once, past the boat. */
  private farewell(x: number, z: number, boatX: number, boatZ: number): void {
    this.flight.start(x, 0, z, boatX, boatZ);
    for (let i = 0; i < 6; i++) this.later.push({ at: this.now + 1.4 + i * 1.1, run: () => this.mark('ring', x, z, 18 + i * 3, 2.6, { alpha: 0.7 }) });
  }

  private kill(kind: EnemyKind, x: number, y: number, z: number, r: number, boss: boolean): void {
    const a = new THREE.Color(BITS[kind][0]), b = new THREE.Color(BITS[kind][1]), h = Math.max(0.6, y + r * 0.7);
    if (!boss) {
      this.bits.add({ shape: 'spark', x, y: h, z, color: C.cream, from: r * 2.6, to: r * 0.6, life: 0.16, rank: 3 });
      this.wreck(x, h, z, 13, Math.min(1.8, r * 1.15), a, b);
      this.burst(7, x, h, z, 7, 4, { shape: 'bar', color: C.yellow, from: 0.2, to: 0.02, stretch: 5, life: 0.3, drag: 4, rank: 2 });
      this.smoke(x, h, z, 4, r, C.smoke);
      this.splash(x, z, Math.min(3, r * 1.3));
      return;
    }
    // The biggest thing in the game: cracks run through it, a held breath, then it all goes up.
    for (let i = 0; i < 6; i++) this.later.push({ at: this.now + i * i * 0.04, run: () => {
      const px = x + rand(-r, r), pz = z + rand(-r, r), py = h + rand(0, r);
      this.spark(px, py, pz, 1.8, C.yellow);
      this.wreck(px, py, pz, 5, 1, a, b);
      this.splash(px, pz, 1.4);
    } });
    this.later.push({ at: this.now + 1.35, run: () => {
      this.bits.add({ shape: 'spark', x, y: h, z, color: C.cream, from: r * 4, to: r * 0.5, life: 0.4, rank: 3 });
      this.mark('disc', x, z, r * 5, 0.7, { color: C.cream, glowing: true, alpha: 0.55 });
      this.wreck(x, h, z, 44, 1.9, a, b);
      this.column(x, z, 15, r * 1.3, 34);
      this.smoke(x, h, z, 12, 2.6, C.smoke);
      for (let i = 0; i < 18; i++) this.bits.add({ shape: 'bar', x, y: h, z, vx: Math.sin(i * 0.35) * 16, vy: rand(4, 14), vz: Math.cos(i * 0.35) * 16, color: i % 3 ? C.yellow : C.cream, from: 0.4, to: 0.04, stretch: 7, life: 0.9, drag: 2, rank: 3 });
    } });
    for (let i = 0; i < 4; i++) this.later.push({ at: this.now + 1.4 + i * 0.28, run: () => this.mark('ring', x, z, 14 + i * 5, 1.5, i % 2 ? {} : { color: C.yellow, glowing: true }) });
    this.later.push({ at: this.now + 1.9, run: () => this.pay(x, 4, z, 16) });
  }

  private ability(id: string, view: GameView, r: number): void {
    const { boat } = view;
    if (id === 'flare') {
      this.star = { x: boat.x, z: boat.z, age: 0 };
      // One flash that fades. Never a flicker.
      this.mark('disc', boat.x, boat.z, r, 0.7, { color: C.cream, glowing: true, alpha: 0.6 });
      this.mark('ring', boat.x, boat.z, r * 1.1, 0.7, { color: C.yellow, glowing: true });
      this.burst(12, boat.x, 1.8, boat.z, 3, 7, { shape: 'spark', color: C.yellow, from: 0.35, to: 0.03, life: 0.9, gravity: 5, rank: 2 });
    } else if (id === 'ram') {
      this.ram = 0.9;
      this.splash(boat.x - Math.sin(boat.heading) * 1.5, boat.z - Math.cos(boat.heading) * 1.5, 2.4);
    } else {
      const x = boat.x - Math.sin(boat.heading) * 2.5, z = boat.z - Math.cos(boat.heading) * 2.5;
      this.splash(x, z, 1.6);
      this.mark('ring', x, z, 3.2, 0.6, { color: C.mint, glowing: true });
    }
  }

  private proc(e: Extract<GameEvent, { type: 'proc' }>, view: GameView): void {
    const { x, y, z } = e, item: ItemId = e.item;
    if (item === 'eel' || item === 'tooth') {
      if (this.bolts.length < 12) this.bolts.push({ x, y: Math.max(0.8, y), z, x2: e.x2 ?? x, y2: item === 'eel' ? 1 : y, z2: e.z2 ?? z, age: 0, dur: item === 'eel' ? 0.22 : 0.32, kind: item === 'eel' ? 'arc' : 'beam', seed: Math.random() * 99 });
      if (item === 'eel') this.spark(e.x2 ?? x, 1, e.z2 ?? z, 0.8, C.mint);
    } else if (item === 'bell' || item === 'letter') {
      const r = e.r ?? 6;
      this.mark('ring', x, z, r, 0.5, { color: C.yellow, glowing: true });
      this.mark('ring', x, z, r * 1.15, 0.8);
      this.burst(12, x, 0.3, z, r * 1.6, 2.5, { shape: 'chunk', color: C.drop, from: 0.3, to: 0.05, life: 0.6, gravity: 10, drag: 2, water: 'plip' });
    } else if (item === 'gull') this.pay(x, Math.max(1, y), z, 3);
    else if (item === 'matches') this.burst(6, x, Math.max(0.6, y), z, 1.4, 3.5, { shape: 'spark', color: C.orange, from: 0.32, to: 0.03, life: 0.5, gravity: -3, drag: 2 });
    else if (item === 'flares') this.burst(7, x, y, z, 2, 6, { shape: 'spark', color: C.yellow, from: 0.28, to: 0.03, life: 0.5, drag: 2, rank: 2 });
    else if (item === 'whalefall' || item === 'organ') this.burst(8, x, 0.6, z, 1.6, 3, { shape: 'spark', color: C.mint, from: 0.24, to: 0.03, life: 1.1, gravity: -1, drag: 1.4 });
    else if (item === 'hungry') this.burst(8, view.boat.x, 1, view.boat.z, 2, 3, { shape: 'chunk', color: C.tar, from: 0.24, to: 0.03, life: 0.6, gravity: 8 });
    else this.mark('ring', x, z, 2.4, 0.5, { color: C.yellow, glowing: true });
  }

  private arrive(view: GameView, kind: EnemyKind): void {
    const boss = view.enemies.find((e) => e.kind === kind);
    if (!boss) return;
    const { x, z } = boss, r = Math.max(3, boss.r);
    this.mark('shade', x, z, r * 2.4, 3, { color: C.ink, alpha: 0.7 });
    // The water heaps up a little at a time before anything shows.
    for (let i = 0; i < 9; i++) this.later.push({ at: this.now + i * 0.13, run: () => this.splash(x + rand(-r, r), z + rand(-r, r), 0.8 + i * 0.12) });
    this.later.push({ at: this.now + 1.25, run: () => {
      this.splash(x, z, 5);
      this.column(x, z, 15, r * 1.4, 36);
      this.mark('ring', x, z, r * 5, 1.6);
      this.mark('ring', x, z, r * 4, 1, { color: C.pink, glowing: true });
    } });
  }

  // ---------- Every frame ----------

  update(view: GameView, dt: number, time: number, camera: THREE.Camera): void {
    this.time = view.time;
    this.now += dt;
    this.frame++;
    syncWater(view.time);
    const solids = Object.values(this.solids);
    for (const s of solids) s.begin();
    this.foam.begin(); this.danger.begin(); this.rings.begin(); this.stamps.begin(); this.sprites.begin(); this.digits.begin();

    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i]!;
      if (l.at > this.now) continue;
      this.later.splice(i, 1);
      l.run();
    }
    this.drawZones(view, dt, camera);
    this.drawShots(view, dt);
    this.drawPickups(view, time);
    this.drawBoat(view, dt);
    this.drawMood(view, dt, camera);
    this.drawMarks(dt);
    this.drawStamps(dt);
    this.drawPour(dt);
    this.flight.update(dt);
    this.drawBolts(dt);
    this.drawCoins(view, dt);
    this.drawTallies(dt);
    this.bits.draw(this.solids, dt, view.time, camera.position);

    for (const s of solids) s.end();
    this.foam.end(); this.danger.end(); this.rings.end(); this.stamps.end(); this.sprites.end(); this.digits.end();
  }

  private drawZones(view: GameView, dt: number, camera: THREE.Camera): void {
    const shelter = view.zones.some((z) => z.kind === 'inhale') ? this.shelter(view) : [];
    // Slicks first, warnings over them.
    const order = (k: string) => (k === 'oil' || k === 'bloom' ? 0 : k === 'fire' || k === 'inhale' ? 1 : 2);
    const near = (z: { x: number; z: number; r: number }) => Math.hypot(z.x - camera.position.x, z.z - camera.position.z) - z.r < 110;
    // Among warnings, whatever lands soonest goes on top.
    for (const z of [...view.zones].sort((a, b) => order(a.kind) - order(b.kind) || a.t / a.dur - b.t / b.dur)) {
      if (z.kind === 'wave' || z.kind === 'edge') {
        this.rings.zone(z);
        // Whatever the storm has picked up goes round with it, near enough to see.
        if (z.kind === 'edge' && this.every(dt, 60)) {
          const a = Math.atan2(view.boat.x - z.x, view.boat.z - z.z) + rand(-1.1, 1.1), d = z.r + rand(0.3, 4), v = rand(9, 15);
          this.bits.add({ shape: Math.random() < 0.6 ? 'letter' : 'plank', x: z.x + Math.sin(a) * d, y: rand(0.5, 7), z: z.z + Math.cos(a) * d, vx: Math.cos(a) * v, vy: rand(-0.5, 2), vz: -Math.sin(a) * v, color: Math.random() < 0.7 ? C.white : C.paper, from: rand(0.55, 1.2), to: 0.3, life: rand(0.9, 1.6), spin: rand(-12, 12) });
        }
        continue;
      }
      if (z.kind !== 'line' && z.kind !== 'laser' && !near(z)) continue;
      this.danger.zone(z, C.white, this.scratch, shelter);
      const y = waterHeight(z.x, z.z, view.time);
      if (z.kind === 'laser') {
        const dx = z.x2 - z.x, dz = z.z2 - z.z, len = Math.hypot(dx, dz), wide = z.r * (0.9 + Math.sin(this.now * 23) * 0.08);
        this.solids.bar.add((z.x + z.x2) / 2, 1.1, (z.z + z.z2) / 2, dx, 0, dz, wide * 0.7, wide * 0.7, len, this.now * 3, C.cream);
        this.solids.rimBox.add((z.x + z.x2) / 2, 1.1, (z.z + z.z2) / 2, dx, 0, dz, wide * 1.5, wide * 1.5, len, this.now * 3, C.red);
        if (this.every(dt, 28)) this.burst(3, z.x + dx * Math.random(), 0.3, z.z + dz * Math.random(), 2, 5, { shape: 'chunk', color: C.drop, from: 0.24, to: 0.4, life: 0.5, gravity: 6 });
        // The sender's eyes boil the sea where they touch it: spray and steam running along the beam, most at the far end.
        if (view.enemies.some((m) => m.kind === 'sender') && this.every(dt, 30)) {
          const f = 1 - Math.random() ** 2 * 0.8, x = z.x + dx * f, at = z.z + dz * f;
          this.burst(4, x, y + 0.3, at, 4, 9, { shape: 'chunk', color: C.drop, from: 0.45, to: 0.1, life: 0.8, gravity: 16, water: 'plip' });
          this.bits.add({ shape: 'chunk', x, y: y + 0.6, z: at, vy: rand(2, 4), color: C.cream, from: 0.5, to: 1.4, life: 0.9, drag: 1, rank: 0.6 });
          this.bits.add({ shape: 'spark', x, y: y + 0.5, z: at, vx: rand(-5, 5), vy: rand(3, 8), vz: rand(-5, 5), color: C.pink, from: 0.4, to: 0.05, life: 0.4, gravity: 12 });
        }
      } else if (z.kind === 'fire') {
        lights.add(z.x, z.z, z.r * 2.4, 0.8);
        if (this.every(dt, 7 + z.r * 4)) {
          const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * z.r * 0.85;
          this.bits.add({ shape: 'spark', x: z.x + Math.sin(a) * d, y: y + 0.2, z: z.z + Math.cos(a) * d, vy: rand(1.5, 3), color: Math.random() < 0.4 ? C.yellow : C.orange, from: rand(0.35, 0.7), to: 0.05, life: rand(0.4, 0.8) });
        }
      } else if (z.kind === 'vent') {
        this.vents.set(z.id, { x: z.x, z: z.z, r: z.r, seen: this.frame });
        if (this.every(dt, 8 + 26 * (z.t / z.dur))) this.bits.add({ shape: 'chunk', x: z.x + rand(-1, 1) * z.r * 0.6, y, z: z.z + rand(-1, 1) * z.r * 0.6, vy: rand(1, 2.5), color: C.cream, from: rand(0.15, 0.35), to: 0.45, life: 0.6 });
      } else if (z.kind === 'bloom') {
        if (this.every(dt, 5)) this.bits.add({ shape: 'spark', x: z.x + rand(-1, 1) * z.r * 0.6, y: y + 0.2, z: z.z + rand(-1, 1) * z.r * 0.6, vy: 1.3, color: C.mint, from: 0.2, to: 0.03, life: 1.2 });
      } else if (z.kind === 'inhale') {
        if (this.every(dt, 34)) {
          const a = Math.random() * 6.283, d = rand(0.35, 1) * z.r, v = -rand(9, 15);
          this.bits.add({ shape: 'bar', x: z.x + Math.sin(a) * d, y: rand(0.6, 3), z: z.z + Math.cos(a) * d, vx: Math.sin(a) * v, vz: Math.cos(a) * v, color: Math.random() < 0.5 ? C.pink : C.cream, from: 0.13, to: 0.05, stretch: 14, life: 0.55 });
        }
      } else if (z.kind === 'implode' && this.every(dt, 26)) {
        const a = Math.random() * 6.283, v = -z.r * 2;
        this.bits.add({ shape: 'spark', x: z.x + Math.sin(a) * z.r, y: y + 0.3, z: z.z + Math.cos(a) * z.r, vx: Math.sin(a) * v, vz: Math.cos(a) * v, color: C.pink, from: 0.26, to: 0.05, life: 0.45 });
      }
    }
    // A vent that has gone has blown.
    for (const [id, v] of this.vents) if (v.seen !== this.frame) {
      this.vents.delete(id);
      if (dt <= 0) continue;
      this.column(v.x, v.z, 13, v.r * 0.35, 18);
      this.mark('ring', v.x, v.z, v.r * 1.4, 0.6, { color: C.orange, glowing: true });
      this.splash(v.x, v.z, 2.4);
      this.smoke(v.x, 2, v.z, 6, 1.6, C.cream);
    }
  }
  /** The rocks nearest the boat: standing behind one matters more than behind one far away. */
  private shelter(view: GameView): { x: number; z: number; r: number }[] {
    const all = [...view.world.rocks, ...view.world.islands.flatMap((i) => i.lobes)];
    const d = (c: { x: number; z: number; r: number }) => Math.hypot(c.x - view.boat.x, c.z - view.boat.z) - c.r;
    return all.sort((a, b) => d(a) - d(b)).slice(0, 12);
  }
  /** True about `rate` times a second. */
  private every(dt: number, rate: number): boolean { return Math.random() < rate * dt; }

  private drawShots(view: GameView, dt: number): void {
    const { spark, bar, rimGem, rimBox, chunk, plank } = this.solids, t = this.now;
    for (const s of view.shots) {
      const { x, y, z, vx, vy, vz } = s, speed = Math.hypot(vx, vy, vz) || 1, ux = vx / speed, uy = vy / speed, uz = vz / speed;
      const known = this.shots.get(s.id);
      if (known) { known.x = x; known.y = y; known.z = z; known.seen = this.frame; } else this.shots.set(s.id, { s, x, y, z, seen: this.frame });
      const tail = (n: number, gap: number, w: number, a: THREE.Color, b: THREE.Color) => {
        for (let i = 1; i <= n; i++) if (s.age * speed > i * gap) spark.add(x - ux * i * gap, y - uy * i * gap, z - uz * i * gap, ux, uy, uz, w * (1 - i / (n + 1)), w * (1 - i / (n + 1)), gap * 0.7, 0, i % 2 ? a : b);
      };
      if (!s.friendly) this.foam.add('shade', x, z, Math.max(0.5, s.r * 1.6), Math.max(0.5, s.r * 1.6), 0, 0, 0, C.ink, 0.6);
      switch (s.kind) {
        case 'harpoon': case 'crit': {
          const big = s.kind === 'crit' ? 1.9 : 1.35;
          bar.add(x, y, z, ux, uy, uz, 0.13 * big, 0.13 * big, 1.5 * big, 0, C.cream);
          spark.add(x + ux * 0.85 * big, y + uy * 0.85 * big, z + uz * 0.85 * big, ux, uy, uz, 0.42 * big, 0.42 * big, 0.75 * big, 0, big > 1 ? C.yellow : C.teal);
          tail(big > 1 ? 4 : 2, 0.95 * big, 0.26 * big, big > 1 ? C.yellow : C.mint, C.cream);
          break;
        }
        case 'flare':
          spark.add(x, y, z, Math.sin(t * 9), 0.5, Math.cos(t * 9), 0.85, 0.85, 0.85, t * 6, C.yellow);
          spark.add(x, y, z, ux, uy, uz, 0.5, 0.5, 1.5, 0, C.cream);
          tail(5, 0.6, 0.5, C.yellow, C.cream);
          lights.add(x, z, 7, 0.9);
          if (this.every(dt, 20)) this.bits.add({ shape: 'chunk', x, y, z, vy: 0.6, color: C.ash, from: 0.2, to: 0.45, life: 0.8, rank: 0.4 });
          break;
        case 'spark': spark.add(x, y, z, ux, uy, uz, 0.45, 0.45, 1.1, t * 9, C.mint); break;
        case 'beam': bar.add(x, y, z, ux, uy, uz, 0.3, 0.3, 3, 0, C.mint); break;
        case 'buoyshot':
          spark.add(x, y, z, ux, uy, uz, 0.55, 0.55, 1.2, 0, C.mint);
          tail(2, 0.7, 0.24, C.teal, C.cream);
          break;
        case 'bolt': {
          const r = Math.max(0.75, s.r * 2.6);
          spark.add(x, y, z, ux, uy, uz, r * 0.7, r * 0.7, r * 1.7, t * 8, C.ink);
          rimGem.add(x, y, z, ux, uy, uz, r * 1.15, r * 1.15, r * 2.5, t * 8, C.pink);
          tail(4, r * 0.95, r * 0.7, C.red, C.pink);
          break;
        }
        case 'orb': {
          const r = Math.max(1.05, s.r * 2.5) * (1 + 0.08 * Math.sin(t * 7 + s.id));
          spark.add(x, y, z, Math.sin(t * 2), 0.4, Math.cos(t * 2), r * 0.78, r * 0.78, r * 0.78, t, C.ink);
          rimGem.add(x, y, z, Math.sin(t * 2), 0.4, Math.cos(t * 2), r * 1.25, r * 1.25, r * 1.25, t, C.pink);
          for (let i = 0; i < 2; i++) { const a = t * 6 + i * 3.14 + s.id; spark.add(x + Math.sin(a) * r * 0.85, y, z + Math.cos(a) * r * 0.85, 0, 0, 1, r * 0.24, r * 0.24, r * 0.24, 0, C.red); }
          break;
        }
        case 'slab': {
          const r = Math.max(1.1, s.r * 2.3);
          bar.add(x, y, z, ux, uy, uz, r * 1.1, r * 0.4, r * 1.6, 0, C.ink);
          rimBox.add(x, y, z, ux, uy, uz, r * 1.1 + 0.34, r * 0.4 + 0.34, r * 1.6 + 0.34, 0, C.red);
          tail(3, r * 1.3, r * 0.55, C.pink, C.red);
          break;
        }
        case 'tar': {
          const r = Math.max(0.95, s.r * 2.4), w = 1 + 0.14 * Math.sin(t * 13 + s.id);
          chunk.add(x, y, z, ux, uy, uz, r * w, r * w, r / w, t * 3, C.tar);
          rimGem.add(x, y, z, ux, uy, uz, r * w + 0.3, r * w + 0.3, r / w + 0.3, t * 3, C.pink);
          if (this.every(dt, 16)) this.bits.add({ shape: 'chunk', x, y, z, color: C.tar, from: 0.24, to: 0.05, life: 0.6, gravity: 10, water: 'plip' });
          break;
        }
        case 'rock': case 'crate': {
          const r = Math.max(1.1, s.r * 2.3), a = t * 5 + s.id, g = s.kind === 'rock';
          (g ? chunk : plank).add(x, y, z, Math.sin(a), Math.cos(a * 0.8), Math.cos(a), r, r, r, a, g ? C.rock : C.wood);
          (g ? rimGem : rimBox).add(x, y, z, Math.sin(a), Math.cos(a * 0.8), Math.cos(a), r + 0.32, r + 0.32, r + 0.32, a, C.pink);
          if (!g) bar.add(x, y, z, Math.sin(a), Math.cos(a * 0.8), Math.cos(a), r * 1.02, r * 0.2, r * 1.02, a, C.cream);
          break;
        }
        case 'letter': {
          // Spinning flat, tipped a little so it catches the eye edge-on and face-on in turn.
          const a = t * 8 + s.id * 2.4, w = Math.max(2, s.r * 3.8);
          this.solids.letter.add(x, y, z, Math.sin(a), 0, Math.cos(a), w, w, w, Math.sin(t * 5 + s.id) * 0.35, C.white);
          tail(2, 1, 0.3, C.red, C.pink);
          break;
        }
        case 'note': {
          const a = t * 7 + s.id;
          bar.add(x, y, z, Math.sin(a), 0.6, Math.cos(a), 0.62, 0.06, 0.85, a * 0.5, C.cream);
          rimBox.add(x, y, z, Math.sin(a), 0.6, Math.cos(a), 0.94, 0.38, 1.17, a * 0.5, C.red);
          tail(2, 0.8, 0.3, C.pink, C.red);
          break;
        }
      }
    }
    // Whatever left the list met something: say so, right there.
    for (const [id, p] of this.shots) if (p.seen !== this.frame) {
      this.shots.delete(id);
      if (dt <= 0) continue;
      const sea = waterHeight(p.x, p.z, view.time);
      if (p.y - sea < 0.9) this.splash(p.x, p.z, p.s.friendly ? 0.55 : 0.8);
      else this.burst(3, p.x, p.y, p.z, 2, 1.5, { shape: 'spark', color: p.s.friendly ? C.mint : C.pink, from: 0.22, to: 0.02, life: 0.2, drag: 3 });
    }
  }

  private drawPickups(view: GameView, time: number): void {
    for (const p of view.pickups) {
      const y = waterHeight(p.x, p.z, view.time);
      // About to sink: it dips, more and more often.
      const dip = p.left < 4 ? Math.max(0, Math.sin(p.left * p.left * 1.1)) * 0.3 * (1 - p.left / 4) + Math.max(0, 1 - p.left) * 0.6 : 0;
      const bob = 0.12 * Math.sin(time * 2.6 + p.id), roll = 0.16 * Math.sin(time * 1.9 + p.id * 1.7);
      const big = p.kind === 'cargo' ? 1.45 : p.kind === 'item' ? 1.7 : 2.3;
      this.sprites.add(p.kind === 'cargo' ? p.fish ?? 'mudskip' : p.kind === 'item' ? p.item ?? 'rivets' : 'scrip', p.kind, p.x, y + (p.kind === 'scrip' ? 0.6 : big * 0.42) + bob - dip, p.z, big, roll, p.kind === 'cargo' ? 1 : Math.cos(time * 1.5 + p.id) > -0.2 ? 1 : 0.55);
      const pulse = (time * 0.5 + p.id * 0.37) % 1;
      this.foam.add('ring', p.x, p.z, 1.5, 1.5, 0, 0.35 + pulse * 0.6, 0, this.wake.color, 0.9);
      if (p.kind === 'item') { this.solids.spark.add(p.x, y + 2.5 + bob, p.z, Math.sin(time * 2), 0.3, Math.cos(time * 2), 0.3, 0.3, 0.3, 0, this.scratch.set(RARITY_COLOR[ITEMS[p.item ?? 'rivets'].rarity])); lights.add(p.x, p.z, 4, 0.8); }
    }
  }

  private drawBoat(view: GameView, dt: number): void {
    const { boat } = view, sx = Math.sin(boat.heading), sz = Math.cos(boat.heading), speed = Math.hypot(boat.vx, boat.vz);
    this.wake.update(boat, dt);
    const strong = Math.max(0, speed - 2.5) / 7;
    this.spray += dt * strong * (boat.boosting ? 46 : 20);
    while (this.spray > 1) {
      this.spray--;
      const side = Math.random() < 0.5 ? 1 : -1, v = rand(1.2, 2.4) * (0.6 + strong);
      this.bits.add({ shape: 'chunk', x: boat.x + sx * 1.3 + sz * side * 0.6, y: waterHeight(boat.x, boat.z, view.time) + 0.15, z: boat.z + sz * 1.3 - sx * side * 0.6, vx: boat.vx * 0.55 + sz * side * v, vy: rand(1.6, 3.2) * (0.6 + strong), vz: boat.vz * 0.55 - sx * side * v, color: C.drop, from: rand(0.12, 0.26), to: 0.06, life: 0.8, gravity: 11, water: 'plip', rank: 0.6 });
    }
    if (boat.boosting && this.every(dt, 34)) this.bits.add({ shape: 'spark', x: boat.x - sx * 1.7, y: 0.6, z: boat.z - sz * 1.7, vx: -sx * 4 + rand(-1, 1), vy: rand(0.5, 2), vz: -sz * 4 + rand(-1, 1), color: Math.random() < 0.4 ? C.cream : C.yellow, from: rand(0.22, 0.42), to: 0.04, life: 0.35 });
    const hot = boat.overheated ? 11 : boat.heat > 0.7 ? 5 : 0;
    if (hot && this.every(dt, hot)) this.bits.add({ shape: 'chunk', x: boat.x - sx + rand(-0.2, 0.2), y: 1.5, z: boat.z - sz + rand(-0.2, 0.2), vx: boat.vx * 0.3, vy: rand(1.4, 2.4), vz: boat.vz * 0.3, color: boat.overheated ? C.smoke : C.ash, from: 0.25, to: 0.8, life: 1.3, drag: 0.8, rank: 0.8 });
    if (this.spurt > 0) {
      this.spurt -= dt;
      if (this.every(dt, 55 * Math.min(1, this.spurt + 0.3))) this.bits.add({ shape: 'chunk', x: boat.x + rand(-0.2, 0.2), y: 1, z: boat.z + rand(-0.2, 0.2), vx: rand(-1.2, 1.2) + boat.vx, vy: rand(4, 6.5) * Math.min(1, this.spurt + 0.4), vz: rand(-1.2, 1.2) + boat.vz, color: C.drop, from: rand(0.18, 0.34), to: 0.08, life: 1.1, gravity: 13, water: 'plip', rank: 2 });
    }
    if (this.ram > 0) {
      this.ram -= dt;
      const { bar } = this.solids;
      // A chevron of force on the bow.
      for (const side of [-1, 1]) for (let i = 0; i < 2; i++) {
        const o = 2.5 + i * 0.7;
        bar.add(boat.x + sx * o + sz * side * 0.75, 0.9, boat.z + sz * o - sx * side * 0.75, sz * side - sx * 0.9, 0, -sx * side - sz * 0.9, 0.24, 0.5, 2 - i * 0.6, 0, i ? C.cream : C.yellow);
      }
      if (this.every(dt, 60)) this.bits.add({ shape: 'chunk', x: boat.x + sx * 2, y: 0.4, z: boat.z + sz * 2, vx: sz * rand(-7, 7), vy: rand(2, 5), vz: -sx * rand(-7, 7), color: C.drop, from: 0.34, to: 0.08, life: 0.7, gravity: 11, water: 'plip' });
    }
    if (this.star) {
      const s = this.star;
      s.age += dt;
      const up = Math.min(1, s.age / 0.5), y = 2 + 12 * (1 - (1 - up) ** 2) - Math.max(0, s.age - 0.5) * 0.9, fade = Math.min(1, Math.max(0, (7 - s.age) / 2));
      if (s.age > 7) this.star = null;
      else {
        const size = 0.25 + 0.75 * fade;
        s.x += Math.sin(s.age * 1.3) * 0.5 * dt;
        this.solids.spark.add(s.x, y, s.z, Math.sin(s.age * 3), 0.4, Math.cos(s.age * 3), 0.9 * size, 0.9 * size, 0.9 * size, s.age * 4, C.cream);
        this.solids.rimGem.add(s.x, y, s.z, Math.sin(s.age * 3), 0.4, Math.cos(s.age * 3), 1.5 * size, 1.5 * size, 1.5 * size, s.age * 4, C.yellow);
        lights.add(s.x, s.z, 26 * (0.35 + 0.65 * fade) * up, fade);
        if (this.every(dt, 14)) this.bits.add({ shape: 'spark', x: s.x, y, z: s.z, vy: 1, vx: rand(-0.5, 0.5), color: C.yellow, from: 0.26, to: 0.03, life: 1.1 });
      }
    }
  }

  /** What the dark does: something long goes by under the keel, and eyes hold still at the edge of the lamp until you look. */
  private drawMood(view: GameView, dt: number, camera: THREE.Camera): void {
    const { boat, dread } = view;
    const dark = view.dark > 0.5 && !boat.docked && view.mode !== 'over';
    if (dark && dread > 45) {
      this.passing -= dt * (dread / 60);
      if (this.passing <= 0) {
        this.passing = rand(16, 28);
        const a = boat.heading + rand(0.8, 2.3) * (Math.random() < 0.5 ? 1 : -1), dx = Math.sin(a), dz = Math.cos(a), v = 7;
        this.mark('shade', boat.x + boat.vx * 2 - dx * v * 2.6, boat.z + boat.vz * 2 - dz * v * 2.6, 2.6, 5.2, { color: C.ink, alpha: 0.8, long: 3.4, turn: a, vx: dx * v, vz: dz * v });
      }
    }
    camera.getWorldDirection(this.forward);
    const look = Math.atan2(this.forward.x, this.forward.z);
    if (dark && dread > 25) {
      this.staring -= dt;
      if (this.staring <= 0 && this.eyes.length < 1 + Math.floor(dread / 34)) {
        this.staring = rand(3, 7) * (dread > 70 ? 0.5 : 1);
        const a = look + rand(0.28, 0.5) * (Math.random() < 0.5 ? 1 : -1), d = Math.max(9, boat.lamp) + rand(5, 11);
        this.eyes.push({ x: boat.x + Math.sin(a) * d, z: boat.z + Math.cos(a) * d, age: 0, seen: 0, gap: rand(0.22, 0.5) });
      }
    } else if (!dark) this.eyes.length = 0;
    this.eyes = this.eyes.filter((e) => {
      e.age += dt;
      const dx = e.x - camera.position.x, dz = e.z - camera.position.z, off = Math.atan2(dx, dz) - look;
      const near = Math.hypot(e.x - boat.x, e.z - boat.z);
      const aimed = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.11 || near < boat.lamp * 0.75;
      if (aimed || e.age > 12) e.seen += dt;
      const lid = Math.min(1, e.age * 5) * Math.max(0, 1 - e.seen / 0.12);
      if (lid <= 0 || near > 70) return false;
      const y = waterHeight(e.x, e.z, view.time) + 0.75, len = Math.hypot(dx, dz) || 1, rx = dz / len, rz = -dx / len;
      for (const s of [-1, 1]) {
        const x = e.x + rx * e.gap * s * 1.5, z = e.z + rz * e.gap * s * 1.5;
        this.solids.spark.add(x, y, z, dx, 0, dz, e.gap * 1.6, e.gap * 1.9 * lid, 0.1, 0, C.cream);
        this.solids.spark.add(x - (dx / len) * 0.15, y, z - (dz / len) * 0.15, dx, 0, dz, e.gap * 0.45, e.gap * 0.6 * lid, 0.1, 0, C.ink);
      }
      return true;
    });
  }

  private drawMarks(dt: number): void {
    this.marks = this.marks.filter((m) => {
      const k = m.age / m.dur;
      if (k >= 1) return false;
      m.x += m.vx * dt; m.z += m.vz * dt;
      // Spreading rings leave fast and slow down.
      const spread = m.kind === 'ring' ? 0.12 + 0.88 * (1 - (1 - k) ** 2) : k;
      const alpha = m.kind === 'shade' ? m.alpha * Math.min(1, k * 4, (1 - k) * 4) : m.kind === 'disc' && m.glowing ? m.alpha * (1 - k) ** 2 : m.alpha;
      (m.glowing ? this.danger : this.foam).add(m.kind, m.x, m.z, m.r, m.r * m.long, m.turn, m.kind === 'disc' && m.glowing ? 0 : spread, m.age + m.x, m.color, alpha);
      m.age += dt;
      return true;
    });
  }

  private drawStamps(dt: number): void {
    this.postmarks = this.postmarks.filter((p) => {
      const k = p.age / 9;
      if (k >= 1) return false;
      this.stamps.add('postmark', p.x, p.z, p.r * 1.45, p.r * 1.45, p.turn, k, p.age, C.stamp, 0.95 * Math.min(1, (1 - k) * 2.5));
      p.age += dt;
      return true;
    });
  }

  private drawPour(dt: number): void {
    const p = this.pour;
    if (!p) return;
    p.age += dt;
    if (p.age > 6) { this.pour = null; return; }
    // Off the arch it comes in sheets, thinning as it drains. It climbs with the arch.
    const up = Math.min(1, p.age / 2.5), flow = Math.min(1, (6 - p.age) / 4), s = Math.sin(p.heading), c = Math.cos(p.heading);
    for (let n = dt * 130 * flow + Math.random(); n >= 1; n--) {
      const a = Math.random() * 6.283, along = -Math.sin(a) * RING.radius, y = (RING.height - Math.cos(a) * RING.radius) * up;
      if (y < 0.5) continue;
      this.bits.add({ shape: 'chunk', x: p.x + along * c + rand(-0.4, 0.4), y, z: p.z - along * s + rand(-0.6, 0.6), vy: rand(-2, 0), color: Math.random() < 0.3 ? C.cream : C.drop, from: rand(0.2, 0.42), to: 0.12, stretch: 1, life: 1.6, gravity: 11, water: 'plip', rank: 1.6 });
    }
    if (this.every(dt, 9 * flow)) this.mark('ring', p.x + rand(-9, 9) * c, p.z - rand(-9, 9) * s, rand(2, 5), 1.2);
  }

  private drawBolts(dt: number): void {
    const { bar, spark } = this.solids;
    this.bolts = this.bolts.filter((b) => {
      const k = b.age / b.dur;
      if (k >= 1) return false;
      const dx = b.x2 - b.x, dy = b.y2 - b.y, dz = b.z2 - b.z, len = Math.hypot(dx, dy, dz) || 1;
      if (b.kind === 'beam') {
        const w = 0.75 * (1 - k) ** 1.5 + 0.04;
        bar.add((b.x + b.x2) / 2, b.y, (b.z + b.z2) / 2, dx, dy, dz, w, w, len, 0.785, C.cream);
        this.solids.rimBox.add((b.x + b.x2) / 2, b.y, (b.z + b.z2) / 2, dx, dy, dz, w * 1.9, w * 1.9, len, 0.785, C.yellow);
      } else {
        const n = Math.max(3, Math.min(9, Math.round(len / 1.1)));
        // It keeps one shape and thins, so it never flickers.
        let px = b.x, py = b.y, pz = b.z;
        for (let i = 1; i <= n; i++) {
          const f = i / n, j = i < n ? 0.75 : 0, a = Math.sin(b.seed + i * 12.9) * j, c = Math.sin(b.seed * 3 + i * 7.7) * j;
          const x = b.x + dx * f + (dz / len) * a, y = b.y + dy * f + c, z = b.z + dz * f - (dx / len) * a, w = 0.24 * (1 - k) + 0.03;
          bar.add((px + x) / 2, (py + y) / 2, (pz + z) / 2, x - px, y - py, z - pz, w, w, Math.hypot(x - px, y - py, z - pz) + w, 0, i % 2 ? C.cream : C.mint);
          spark.add(x, y, z, 0, 0, 1, w * 1.9, w * 1.9, w * 1.9, i, C.mint);
          px = x; py = y; pz = z;
        }
      }
      b.age += dt;
      return true;
    });
  }

  private drawCoins(view: GameView, dt: number): void {
    const { boat } = view;
    this.coins = this.coins.filter((c) => {
      c.wait -= dt;
      if (c.wait > 0) return true;
      c.age += dt;
      // Up and out on its own, then homing harder and harder.
      const pull = Math.min(1, Math.max(0, c.age - 0.22) * 2.4), tx = boat.x - c.x, ty = 1.6 - c.y, tz = boat.z - c.z, d = Math.hypot(tx, ty, tz) || 1;
      const keep = Math.exp(-pull * 9 * dt), v = 10 + c.age * 26;
      c.vx = c.vx * keep + (tx / d) * v * (1 - keep); c.vy = (c.vy - 14 * (1 - pull) * dt) * keep + (ty / d) * v * (1 - keep); c.vz = c.vz * keep + (tz / d) * v * (1 - keep);
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      if ((pull > 0 && d < 0.9) || c.age > 2.5) { this.bits.add({ shape: 'spark', x: c.x, y: c.y, z: c.z, color: C.yellow, from: 0.4, to: 0.03, life: 0.14 }); return false; }
      const a = c.age * 11;
      this.solids.bar.add(c.x, c.y, c.z, Math.sin(a), 0.3, Math.cos(a), 0.3, 0.05, 0.42, a, C.cream);
      this.solids.bar.add(c.x, c.y, c.z, Math.sin(a), 0.3, Math.cos(a), 0.14, 0.09, 0.2, a, C.teal);
      return true;
    });
  }

  private drawTallies(dt: number): void {
    this.tallies = this.tallies.filter((t) => {
      if (t.since > 0.75) return false;
      // Biggest on the frame it lands, at reading size a moment later. Whole pixels only.
      const small = t.crit || t.ours ? 2 : 1, px = t.since < 0.07 ? small + 1 : small;
      const n = Math.max(1, Math.round(t.amount)), glyphs = String(Math.min(n, 99999)).split('').map(Number);
      if (t.ours) glyphs.unshift(MINUS);
      if (t.crit) glyphs.push(BANG);
      this.digits.add(t.x, t.y + 1.1 * (1 - Math.exp(-t.age * 4)), t.z, glyphs, px, t.ours ? C.pink : t.crit ? C.yellow : C.cream);
      t.age += dt; t.since += dt;
      return true;
    });
  }

  private clear(): void {
    this.bits.clear();
    this.wake.clear();
    this.shots.clear();
    this.vents.clear();
    this.marks = []; this.tallies = []; this.bolts = []; this.coins = []; this.later = []; this.eyes = [];
    this.postmarks.length = 0;
    this.flight.stop();
    this.star = this.pour = null;
    this.spurt = this.ram = 0;
  }
  dispose(): void {
    for (const s of Object.values(this.solids)) s.dispose();
    for (const p of [this.foam, this.danger, this.rings, this.stamps, this.flight, this.wake, this.sprites, this.digits]) p.dispose();
  }
}
