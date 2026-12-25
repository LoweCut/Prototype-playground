/**
 * Everything transient: trails, sparks, debris, numbers, shots, warnings, pickups and ash-snow.
 * Reads events and view state only. Hero effects are amber-cream; warnings are rust-red.
 */
import * as THREE from 'three';
import { LOOKS } from './models/foes';
import { FOES } from './sim/foes';
import { PAL, dispose } from './models/kit';
import { enchantsOn } from './sim/enchant';
import { Batch } from './models/effects/batch';
import { Flats, Shape } from './models/effects/flat';
import { Numbers } from './models/effects/numbers';
import { Bits, Kind } from './models/effects/bits';
import type { Weather } from './models/biomes';
import type { GameEvent, GameView, Item, MeleeId, Rarity, Shot, Vec } from './types';

const CREAM = 0xfff0cc;
const WHITE = 0xf2ece4;
const HEAL = 0x6fd0b4;

const TINT: Record<MeleeId, number> = {
  butterknife: 0xc9d2d6, scissor: 0xb4dbe0, clockhands: PAL.brass, doorkey: PAL.flame, corkscrew: PAL.copper,
  ladle: 0xc9a86a, fountainpen: 0x6f9fd0, comb: PAL.wax, candlestick: PAL.ember, plateshard: 0xbfd6e8,
  fishhook: 0x8fc4bc, matchstick: 0xff7a2a, canopeners: 0xc4c9cc, chain: PAL.ash,
};
const FIERY = new Set<MeleeId>(['candlestick', 'matchstick']);
const RARITY: Record<Rarity, number> = { common: PAL.paper, rare: 0x56c4b4, unique: PAL.ember };
const SPORE = 0x9fb07a, WATER = 0x8fb4c8, SPARK = 0xbfe9ff, TREACLE = 0x5a2a14;
const TONE = {
  fire: [PAL.ember, PAL.coal], steam: [WHITE, PAL.ash], dust: [PAL.straw, PAL.ash],
  glow: [CREAM, PAL.flame], frost: [0xbfe4ee, PAL.teal], leaf: [PAL.leaf, PAL.moss], spore: [SPORE, PAL.moss],
  water: [WATER, PAL.chinaBlue], sugar: [WHITE, 0xe0b0c2], spark: [SPARK, 0x5f9fd0],
} as const;

interface Effect {
  live: boolean;
  type: 'swing' | 'thrust' | 'slam' | 'spin' | 'star' | 'ring' | 'blast' | 'arc' | 'column' | 'wave' | 'cracks' | 'beam' | 'crystals';
  x: number; y: number; z: number; facing: number; size: number; arc: number; side: number;
  colour: number; age: number; life: number; delay: number; x2: number; z2: number; seed: number;
}

/** A lying item's enchant colours; nothing tempers it down there, so look once. */
const lying = new WeakMap<Item, number[]>();
function coloursOf(item: Item): number[] {
  let found = lying.get(item);
  if (!found) lying.set(item, (found = enchantsOn(item).map((e) => e.colour)));
  return found;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

export class Fx {
  readonly group = new THREE.Group();
  private ground: Flats;
  private air: Flats;
  private lit: Batch;
  private cubes: Batch;
  private glows: Batch;
  private streaks: Batch;
  private beams: Batch;
  private rocks: Batch;
  private bubble: THREE.Mesh;
  private bits: Bits;
  private numbers = new Numbers();
  private snow: THREE.Points | THREE.LineSegments;
  private snowBase: Float32Array;
  private effects: Effect[] = [];
  private cursor = 0;
  private clock = 0;
  private quiet = 1; // particle scale, lower when calm
  private hero = new THREE.Vector3();
  private lastFlash = -9;
  private level: unknown = null;
  private batches: (Batch | Flats)[];
  private solids: Batch[];

  constructor(private readonly weather: Weather) {
    const chunkGeo = new THREE.OctahedronGeometry(0.5);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const rockGeo = new THREE.IcosahedronGeometry(0.5, 0);
    const lambert = () => new THREE.MeshLambertMaterial({ flatShading: true });
    const unlit = () => new THREE.MeshBasicMaterial();
    this.ground = new Flats(220, 1);
    this.air = new Flats(80, 6);
    this.lit = new Batch(boxGeo, lambert(), 220);
    this.rocks = new Batch(rockGeo, lambert(), 200);
    this.cubes = new Batch(boxGeo, unlit(), 160);
    this.glows = new Batch(chunkGeo, unlit(), 420);
    this.streaks = new Batch(chunkGeo, unlit(), 160);

    // open cylinder fading upwards: loot beams, level-up and relight columns
    const beam = new THREE.CylinderGeometry(0.5, 0.5, 1, 7, 4, true).translate(0, 0.5, 0);
    const bp = beam.getAttribute('position');
    const shade = new Float32Array(bp.count * 3);
    for (let i = 0; i < bp.count; i++) shade.fill((1 - bp.getY(i)) ** 1.6, i * 3, i * 3 + 3);
    beam.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    this.beams = new Batch(beam, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }), 40);
    this.beams.mesh.renderOrder = 7;

    this.bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1),
      new THREE.MeshBasicMaterial({ color: 0x9fd8e8, wireframe: true, transparent: true, opacity: 0.45, depthWrite: false }));
    this.bubble.visible = false;

    this.bits = new Bits(rockGeo, lambert());

    const flakes = weather.count, ends = weather.streak ? 2 : 1;
    this.snowBase = new Float32Array(flakes * 4);
    for (let i = 0; i < flakes; i++) this.snowBase.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flakes * ends * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const fleck = { color: weather.colour, transparent: true, opacity: weather.streak ? 0.38 : 0.6, depthWrite: false };
    this.snow = weather.streak
      ? new THREE.LineSegments(snowGeo, new THREE.LineBasicMaterial(fleck))
      : new THREE.Points(snowGeo, new THREE.PointsMaterial({ ...fleck, size: weather.size, sizeAttenuation: false }));
    this.snow.frustumCulled = false;

    for (let i = 0; i < 96; i++) {
      this.effects.push({ live: false, type: 'star', x: 0, y: 0, z: 0, facing: 0, size: 1, arc: 0, side: 1, colour: 0, age: 0, life: 1, delay: 0, x2: 0, z2: 0, seed: 0 });
    }
    this.solids = [this.lit, this.rocks, this.cubes, this.glows, this.streaks];
    this.batches = [this.ground, this.air, this.beams, ...this.solids];
    this.group.add(this.ground.mesh, this.bits.debris, this.lit.mesh, this.rocks.mesh, this.cubes.mesh, this.glows.mesh,
      this.streaks.mesh, this.beams.mesh, this.bubble, this.air.mesh, this.numbers.mesh, this.snow);
  }

  dispose(): void {
    dispose(this.group);
    this.numbers.dispose();
    this.group.removeFromParent();
  }

  private effect(type: Effect['type'], x: number, y: number, z: number, size: number, colour: number, life: number): Effect {
    let e = this.effects[this.cursor]!;
    for (let i = 0; i < 16 && e.live; i++) e = this.effects[(this.cursor = (this.cursor + 1) % this.effects.length)]!;
    this.cursor = (this.cursor + 1) % this.effects.length;
    Object.assign(e, { live: true, type, x, y, z, size, colour, life, age: 0, delay: 0, facing: 0, arc: 0, side: 1, seed: Math.random() });
    return e;
  }

  private count(n: number): number { return Math.max(1, Math.round(n * this.quiet)); }

  /** Streaks flung in a cone around (dx, dz); no direction means all round. */
  private sparks(x: number, y: number, z: number, dx: number, dz: number, n: number, speed: number, colour: number, size = 0.13, spread = 1): void {
    const base = dx || dz ? Math.atan2(dx, dz) : Math.random() * TAU;
    const half = dx || dz ? spread : Math.PI;
    for (let i = 0, m = this.count(n); i < m; i++) {
      const a = base + rand(-half, half);
      const v = speed * rand(0.55, 1.25);
      // born already flung out, so frame one reads as a burst and not a dot
      const sin = Math.sin(a), cos = Math.cos(a), out = rand(0.25, 0.55);
      this.bits.spawn(Kind.streak, i % 3 ? colour : CREAM, x + sin * out, y, z + cos * out, sin * v, rand(0, speed * 0.4), cos * v, size * rand(1, 1.6), rand(0.12, 0.28), 9, 6);
    }
  }

  private puff(x: number, y: number, z: number, n: number, colour: number, size: number, speed: number, life = 0.45, rise = 0.4): void {
    for (let i = 0, m = this.count(n); i < m; i++) {
      const a = (i / m) * TAU + rand(-0.4, 0.4);
      const v = speed * rand(0.4, 1.1);
      const out = size * 0.8;
      this.bits.spawn(Kind.puff, colour, x + Math.sin(a) * out, y + rand(-0.1, 0.2), z + Math.cos(a) * out,
        Math.sin(a) * v, rise * rand(0.3, 1.5), Math.cos(a) * v, size * rand(0.7, 1.3), life * rand(0.7, 1.2), 0, 4);
    }
  }

  private shards(x: number, y: number, z: number, dx: number, dz: number, n: number, colours: readonly [number, number], size: number): void {
    for (let i = 0, m = this.count(n); i < m; i++) {
      const a = Math.random() * TAU;
      const v = rand(0.8, 3);
      this.bits.spawn(Kind.chunk, colours[i % 2]!, x + Math.sin(a) * 0.3, y + rand(0, 0.3), z + Math.cos(a) * 0.3, Math.sin(a) * v + dx * 3.5, rand(2, 5), Math.cos(a) * v + dz * 3.5,
        size * rand(0.9, 1.7), 3, 16, 0.6, true);
    }
  }

  private flames(x: number, y: number, z: number, n: number, radius: number, colour = PAL.ember as number, size = 0.18): void {
    for (let i = 0, m = this.count(n); i < m; i++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * radius;
      this.bits.spawn(Kind.flame, i % 3 === 0 ? PAL.flame : i % 3 === 1 ? colour : PAL.coal, x + Math.sin(a) * r, y, z + Math.cos(a) * r,
        rand(-0.3, 0.3), rand(0.8, 2.2), rand(-0.3, 0.3), size * rand(0.7, 1.4), rand(0.25, 0.55), 0, 2);
    }
  }

  private motes(x: number, y: number, z: number, n: number, colour: number): void {
    for (let i = 0, m = this.count(n); i < m; i++) {
      this.bits.spawn(Kind.mote, colour, x, y, z, rand(-3, 3), rand(1.5, 4), rand(-3, 3), 0.17, 1.4, 0, 6);
    }
  }

  /** A new level starts clean. Checked before events too, so its first ones aren't wiped. */
  private sync(view: GameView): void {
    if (view.level === this.level) return;
    this.level = view.level;
    this.bits.clear();
    for (const e of this.effects) e.live = false;
  }

  events(events: GameEvent[], view: GameView): void {
    this.sync(view);
    this.hero.set(view.hero.at.x, 0.75, view.hero.at.z);
    for (const e of events) this.event(e, view);
  }

  private event(e: GameEvent, view: GameView): void {
    switch (e.type) {
      case 'swing': {
        // a tempered blade swings in its strongest colour
        const tint = enchantsOn(view.loadout.melee)[0]?.colour ?? TINT[e.weapon];
        const fx = Math.sin(e.facing), fz = Math.cos(e.facing);
        const type = e.shape === 'arc' ? 'swing' : e.shape;
        const slam = e.shape === 'slam';
        const fxe = this.effect(type, e.at.x + (slam ? fx * e.reach : 0), slam ? 0.06 : 0.7, e.at.z + (slam ? fz * e.reach : 0),
          slam ? e.radius || 1.4 : e.reach, tint, slam ? 0.42 : 0.14 + e.weight * 0.14);
        fxe.facing = e.facing; fxe.arc = e.arc; fxe.side = e.side;
        // a heavy blow's ring lands with the blow, not with the wind-up
        if (slam) fxe.delay = 0; // the event arrives as the blow lands
        if (FIERY.has(e.weapon)) {
          for (let i = 0, m = this.count(7); i < m; i++) {
            const a = e.facing + (e.shape === 'thrust' ? rand(-0.15, 0.15) : rand(-0.5, 0.5) * Math.min(e.arc, TAU));
            const r = e.reach * rand(0.6, 1);
            this.bits.spawn(Kind.flame, i % 2 ? PAL.ember : PAL.flame, e.at.x + Math.sin(a) * r, 0.7, e.at.z + Math.cos(a) * r,
              0, rand(0.6, 1.6), 0, rand(0.12, 0.24), rand(0.2, 0.45), 0, 1);
          }
        }
        break;
      }
      case 'hit': {
        const w = e.weight;
        const burn = e.by === 'burn';
        if (!burn) {
          this.effect('star', e.at.x, e.y, e.at.z, 0.4 + w * 0.55 + (e.crit ? 0.35 : 0), e.crit ? PAL.ember : e.by === 'magic' ? 0x8fe0d0 : PAL.flame, e.crit ? 0.18 : 0.11).arc = e.crit ? 4 : 5 + Math.round(w * 3);
          this.sparks(e.at.x, e.y, e.at.z, e.dir.x, e.dir.z, 3 + w * 8 + (e.crit ? 5 : 0), 6 + w * 7, e.crit ? PAL.ember : PAL.flame, 0.1 + w * 0.08);
          const shell = LOOKS[e.target].shell;
          this.shards(e.at.x, e.y - 0.2, e.at.z, e.dir.x * 0.6, e.dir.z * 0.6, w > 0.55 ? 3 : 1, shell, 0.09);
        }
        this.numbers.add(e.at.x, e.y + 0.7, e.at.z, e.damage, e.crit ? PAL.ember : burn ? 0xd8763a : WHITE, e.crit ? 0.95 : burn ? 0.46 : 0.58 + w * 0.1);
        break;
      }
      case 'block': {
        const x = e.at.x, z = e.at.z;
        this.effect('star', x, 0.7, z, 0.6, 0xc8d4dc, 0.1).arc = 4;
        this.effect('ring', x, 0.7, z, 0.75, PAL.tin, 0.18);
        this.sparks(x, 0.7, z, -e.dir.x, -e.dir.z, 7, 8, 0xc8d4dc, 0.1, 1.2);
        break;
      }
      case 'kill': {
        const { x, z } = e.at;
        const big = FOES[e.foe].boss ? 3 : e.foe === 'staghorn' || e.foe === 'crockback' || e.elite ? 1.7 : 1;
        this.puff(x, 0.4, z, 6 * big, PAL.ash, 0.34 * Math.sqrt(big), 3);
        this.puff(x, 0.3, z, 3 * big, PAL.smoke, 0.26, 1.6, 0.8, 0.9);
        this.shards(x, 0.3, z, e.dir.x, e.dir.z, 7 * big, LOOKS[e.foe].shell, 0.16);
        this.effect('star', x, 0.55, z, 0.8 * Math.sqrt(big), PAL.flame, 0.12).arc = 7;
        this.motes(x, 0.6, z, 3 * big, e.elite ? PAL.flame : PAL.ember);
        break;
      }
      case 'shoot': {
        const x = e.at.x + Math.sin(e.facing) * 0.5, z = e.at.z + Math.cos(e.facing) * 0.5;
        const foe = e.kind === 'dust' || e.kind === 'snare' || e.kind === 'steam' || e.kind === 'seed' || e.kind === 'spore' || e.kind === 'bubble' || e.kind === 'sugar' || e.kind === 'needle' || e.kind === 'spark';
        this.effect('star', x, 0.75, z, foe ? 0.35 : 0.45, foe ? PAL.straw : PAL.flame, 0.07).arc = 4;
        this.sparks(x, 0.75, z, Math.sin(e.facing), Math.cos(e.facing), 3, 6, foe ? PAL.ash : PAL.flame, 0.08, 0.35);
        break;
      }
      case 'empty':
        this.puff(this.hero.x, 0.9, this.hero.z, 3, PAL.ash, 0.14, 1, 0.3);
        break;
      case 'impact': {
        const colour = e.kind === 'ember' ? PAL.ember : e.kind === 'spoonful' ? PAL.wax : e.kind === 'pepper' ? PAL.woodDark
          : e.kind === 'seed' ? PAL.leaf : e.kind === 'spore' ? SPORE : e.kind === 'bubble' ? WATER : e.kind === 'sugar' ? WHITE : e.kind === 'spark' ? SPARK : PAL.ash;
        this.puff(e.at.x, Math.max(0.1, e.y), e.at.z, 4, colour, 0.18, 2, 0.3);
        this.sparks(e.at.x, Math.max(0.2, e.y), e.at.z, 0, 0, 3, 4, PAL.flame, 0.07);
        break;
      }
      case 'blast': {
        const [core, edge] = TONE[e.tone];
        const { x, z } = e.at;
        // one soft flash, and never more than a couple a second however many go off
        if (this.clock - this.lastFlash > 0.4 || this.clock < this.lastFlash) {
          this.lastFlash = this.clock;
          this.effect('blast', x, 0.08, z, e.radius, core, 0.22);
        }
        this.effect('ring', x, 0.09, z, e.radius * 1.15, core, 0.36);
        if (e.tone !== 'sugar') this.puff(x, 0.4, z, 9, e.tone === 'fire' ? PAL.smoke : edge, 0.28 + e.radius * 0.07, e.radius * 4, 0.55, 1);
        if (e.tone === 'sugar') this.effect('crystals', x, 0, z, e.radius, WHITE, 0.55);
        if (e.tone === 'fire') this.flames(x, 0.3, z, 26, e.radius * 0.75, PAL.ember, 0.42);
        else this.sparks(x, 0.4, z, 0, 0, 12, e.radius * 5, core, 0.12);
        break;
      }
      case 'arc': {
        const a = this.effect('arc', e.from.x, 0.75, e.from.z, 1, 0x9fe6e0, 0.16);
        a.x2 = e.to.x; a.z2 = e.to.z;
        this.sparks(e.to.x, 0.7, e.to.z, 0, 0, 4, 4, 0x9fe6e0, 0.08);
        break;
      }
      case 'dodge':
        this.puff(e.at.x, 0.35, e.at.z, 7, PAL.smoke, 0.36, 1.8, 0.5);
        this.sparks(e.at.x, 0.3, e.at.z, -e.dir.x, -e.dir.z, 4, 5, PAL.ash, 0.1, 0.4);
        break;
      case 'hurt': {
        const { x, z } = e.at;
        this.effect('star', x, 0.8, z, 0.55 + e.weight * 0.5, PAL.coal, 0.13).arc = 6;
        this.effect('ring', x, 0.07, z, 0.9 + e.weight, PAL.coal, 0.22);
        this.sparks(x, 0.8, z, e.dir.x, e.dir.z, 5 + e.weight * 6, 7, PAL.coal, 0.13);
        this.puff(x, 0.7, z, 3, PAL.soot, 0.2, 2);
        this.numbers.add(x, 1.7, z, e.damage, 0xf0707a, 0.7);
        break;
      }
      case 'heal': {
        const big = e.by !== 'leech';
        for (let i = 0, m = this.count(big ? 9 : 2); i < m; i++) {
          const a = Math.random() * TAU;
          this.bits.spawn(Kind.mote, HEAL, e.at.x + Math.sin(a) * 0.9, rand(0.1, 0.6), e.at.z + Math.cos(a) * 0.9, 0, rand(1, 2.5), 0, 0.15, 1, 0, 4);
        }
        if (big) this.effect('ring', e.at.x, 0.07, e.at.z, 1.1, HEAL, 0.4);
        if (big) this.numbers.add(e.at.x, 1.6, e.at.z, e.amount, HEAL, 0.6, true);
        break;
      }
      case 'keepsake': {
        const { x, z } = e.at;
        this.effect('ring', x, 0.08, z, 1.5, PAL.flame, 0.3);
        this.puff(x, 0.5, z, 4, PAL.wax, 0.2, 2.5, 0.35);
        this.sparks(x, 0.9, z, 0, 0, 8, 5, PAL.flame, 0.1);
        break;
      }
      case 'spawn': {
        const { x, z } = e.at;
        this.effect('cracks', x, 0.03, z, 0.8, PAL.soot, 1.4);
        this.puff(x, 0.2, z, 7, PAL.snow, 0.28, 2.2, 0.45, 0.9);
        this.shards(x, 0.05, z, 0, 0, 3, [PAL.ash, PAL.snow], 0.09);
        if (e.elite) this.effect('ring', x, 0.09, z, 1.3, PAL.coal, 0.5);
        break;
      }
      case 'foe-attack':
        if (e.foe === 'samovar') this.puff(e.at.x, 1.6, e.at.z, 6, WHITE, 0.4, 2, 0.7, 1.4);
        else if (e.foe === 'staghorn') this.puff(e.at.x, 0.15, e.at.z, 5, PAL.ash, 0.3, 2.5);
        break;
      case 'pot': {
        const { x, z } = e.at;
        this.shards(x, 0.3, z, 0, 0, 9, [PAL.rust, PAL.china], 0.18);
        this.puff(x, 0.3, z, 5, PAL.ash, 0.28, 2.4);
        break;
      }
      case 'chest': {
        const { x, z } = e.at;
        const grand = e.tier === 'grand';
        this.effect('star', x, 0.9, z, grand ? 1.3 : 0.8, PAL.flame, 0.2).arc = 8;
        this.sparks(x, 0.8, z, 0, 0, grand ? 18 : 9, 7, PAL.flame, 0.12);
        this.shards(x, 0.7, z, 0, 0, 4, [PAL.wood, PAL.brass], 0.13);
        this.effect('column', x, 0, z, grand ? 1.4 : 0.9, PAL.flame, 0.6);
        break;
      }
      case 'drop': {
        const colour = RARITY[e.rarity];
        const b = this.effect('beam', e.at.x, 0, e.at.z, e.rarity === 'common' ? 0.5 : e.rarity === 'rare' ? 0.8 : 1.2, colour, 0.45);
        b.seed = 0;
        this.effect('ring', e.at.x, 0.08, e.at.z, b.size * 1.4, colour, 0.4);
        this.sparks(e.at.x, 0.5, e.at.z, 0, 0, e.rarity === 'common' ? 4 : 12, 5, colour, 0.1);
        break;
      }
      case 'pickup': {
        const colour = e.kind === 'cinder' ? PAL.flame : e.kind === 'darts' ? PAL.paper : e.kind === 'crumb' ? HEAL
          : RARITY[e.item?.rarity ?? 'common'];
        this.effect('star', e.at.x, 0.45, e.at.z, e.kind === 'item' ? 0.7 : 0.3, colour, 0.09).arc = 4;
        this.motes(e.at.x, 0.4, e.at.z, e.kind === 'item' ? 5 : 1, colour);
        break;
      }
      case 'gates':
        for (const id of e.ids) {
          const gate = view.level.gates.find((g) => g.id === id);
          if (!gate) continue;
          for (let i = 0; i < 5; i++) {
            const t = (i / 4 - 0.5) * gate.width;
            const x = gate.at.x + (gate.axis === 'x' ? t : 0), z = gate.at.z + (gate.axis === 'z' ? t : 0);
            this.puff(x, 0.2, z, 3, PAL.ash, 0.36, 2, 0.6, e.shut ? 0.4 : 1.2);
          }
        }
        break;
      case 'wave':
        break;
      case 'clear':
        this.effect('wave', e.at.x, 0.1, e.at.z, 7, PAL.flame, 0.8);
        this.motes(e.at.x, 1, e.at.z, 12, PAL.flame);
        break;
      case 'lamp': {
        const { x, z } = e.at;
        this.effect('wave', x, 0.1, z, 9, PAL.flame, 1.1);
        this.effect('column', x, 0, z, 1.6, PAL.ember, 1.4);
        this.flames(x, 1.2, z, 16, 0.6);
        this.sparks(x, 2, z, 0, 0, 14, 5, PAL.flame, 0.12);
        break;
      }
      case 'room':
        break;
      case 'level-up': {
        const { x, z } = this.hero;
        this.effect('column', x, 0, z, 1.3, PAL.flame, 1.1);
        this.effect('wave', x, 0.1, z, 4, PAL.flame, 0.6);
        for (let i = 0, m = this.count(18); i < m; i++) {
          const a = (i / m) * TAU;
          this.bits.spawn(Kind.flame, i % 2 ? PAL.flame : PAL.ember, x + Math.sin(a) * 0.7, rand(0, 0.8), z + Math.cos(a) * 0.7, 0, rand(2, 4), 0, 0.2, rand(0.5, 1), 0, 1);
        }
        break;
      }
      case 'boss': {
        const at: Vec = view.boss?.at ?? view.hero.at;
        this.effect('wave', at.x, 0.12, at.z, e.what === 'dead' ? 12 : 7, e.what === 'dead' ? PAL.flame : PAL.coal, 1);
        const [shell, inner] = LOOKS[view.boss?.id ?? 'samovar'].shell;
        this.puff(at.x, 1, at.z, 20, e.what === 'dead' ? PAL.ash : view.boss?.id === 'samovar' ? WHITE : inner, 0.7, 6, 1.1, 1.5);
        if (e.what === 'phase') this.shards(at.x, 1.4, at.z, 0, 0, 14, [shell, inner], 0.24);
        if (e.what === 'dead') {
          this.motes(at.x, 1.4, at.z, 24, PAL.flame);
          this.shards(at.x, 1, at.z, 0, 0, 30, [shell, inner], 0.28);
        }
        break;
      }
      case 'death':
        this.puff(this.hero.x, 0.6, this.hero.z, 14, PAL.soot, 0.45, 2.2, 1.4, 1.4);
        this.flames(this.hero.x, 0.8, this.hero.z, 5, 0.3, PAL.ember, 0.14);
        break;
      case 'respawn':
        this.effect('column', e.at.x, 0, e.at.z, 1.2, PAL.ember, 0.9);
        this.puff(e.at.x, 0.3, e.at.z, 8, PAL.smoke, 0.4, 2);
        break;
      case 'denied':
        this.puff(this.hero.x, 1.3, this.hero.z, 2, PAL.coal, 0.12, 0.8, 0.25);
        break;
    }
  }

  private drawEffects(camera: THREE.Camera, dt: number): void {
    for (const e of this.effects) {
      if (!e.live) continue;
      if (e.delay > 0) { e.delay -= dt; continue; }
      const k = e.age / e.life;
      // drawn before ageing, so frame one is at full size
      e.age += dt;
      if (k >= 1) { e.live = false; continue; }
      const out = 1 - (1 - k) * (1 - k);
      const fade = 1 - k * k;
      switch (e.type) {
        case 'swing':
          this.air.add(Shape.crescent, e.colour, fade * 0.95, e.x, e.y, e.z, e.size, e.size, e.facing, Math.min(Math.PI, e.arc / 2), k * k * 0.9, e.side);
          break;
        case 'thrust': {
          const half = e.size / 2;
          this.air.add(Shape.spear, e.colour, fade, e.x + Math.sin(e.facing) * half * 1.05, e.y, e.z + Math.cos(e.facing) * half * 1.05,
            0.3 + e.size * 0.06, half * 1.05, e.facing, 0, out * 0.8);
          break;
        }
        case 'spin':
          this.air.add(Shape.spin, e.colour, fade * 0.95, e.x, e.y, e.z, e.size, e.size, e.facing, k * 3.4 * e.side, k * k * 0.85, e.side);
          break;
        case 'slam': {
          if (k < 0.3) this.ground.add(Shape.disc, k < 0.12 ? CREAM : e.colour, 0.55 * (1 - k / 0.3), e.x, 0.07, e.z, e.size * 0.85, e.size * 0.85);
          const r = e.size * (0.85 + out * 0.35);
          this.ground.add(Shape.ring, e.colour, fade, e.x, 0.09, e.z, r, r, 0, 0.78 + k * 0.17);
          // hand the cracks on to a slower effect that outlives the flash
          if (e.seed >= 0) {
            this.effect('cracks', e.x, 0.04, e.z, e.size * 1.05, PAL.soot, 1.8).seed = e.seed;
            e.seed = -1;
            this.puff(e.x, 0.15, e.z, 7, PAL.ash, 0.3, e.size * 3.5);
            this.shards(e.x, 0.05, e.z, 0, 0, 4, [PAL.slate, PAL.ash], 0.1);
          }
          break;
        }
        case 'cracks':
          this.ground.add(Shape.cracks, e.colour, 0.85 * Math.min(1, (1 - k) * 3), e.x, e.y, e.z, e.size, e.size, e.seed * 6, 0, 0, 1, Math.floor(e.seed * 40));
          break;
        case 'star': {
          const s = e.size * (1 - k * 0.55);
          this.air.face(Shape.star, e.colour, 1, camera, e.x, e.y, e.z, s, e.arc, 0.32 - k * 0.15, e.seed);
          break;
        }
        case 'ring': {
          const r = e.size * (0.45 + out * 0.55);
          this.ground.add(Shape.ring, e.colour, fade * 0.9, e.x, e.y, e.z, r, r, 0, 0.8 + k * 0.17);
          break;
        }
        case 'wave': {
          const r = 0.5 + out * e.size;
          this.ground.add(Shape.ring, e.colour, (1 - k) * 0.85, e.x, e.y, e.z, r, r, 0, 1 - Math.min(0.3, 0.7 / r) * (1 - k * 0.5));
          break;
        }
        case 'blast':
          this.ground.add(Shape.disc, e.colour, (1 - k) * 0.55, e.x, e.y, e.z, e.size, e.size);
          break;
        case 'column': {
          const w = e.size * (1 - k * 0.6), h = 1.5 + out * 3.5 * (1 - k * 0.4);
          this.beams.add(e.colour, e.x, 0, e.z, w * 0.75, h * 0.7, w * 0.75, this.clock * 2);
          this.beams.add(e.colour, e.x, 0, e.z, w * 0.3, h * 1.3, w * 0.3, -this.clock * 3);
          break;
        }
        case 'crystals': {
          // Up at once, hold, then sink back.
          const n = 3 + Math.round(e.size * 1.5);
          const up = Math.min(1, 0.7 + k * 4) * Math.min(1, (1 - k) * 3);
          for (let i = 0; i < n; i++) {
            const turn = i * 2.4 + e.seed * 6, d = e.size * 0.75 * Math.sqrt(i / n);
            const h = (0.8 + e.size * 0.5) * (1 - (0.5 * i) / n) * up;
            this.lit.add(i % 3 ? e.colour : 0xe0b0c2, e.x + Math.sin(turn) * d, h / 2, e.z + Math.cos(turn) * d, 0.22, h, 0.22, turn);
          }
          break;
        }
        case 'beam':
          this.beams.add(e.colour, e.x, 0, e.z, e.size * fade, 6 * fade + 0.5, e.size * fade);
          break;
        case 'arc': {
          const dx = e.x2 - e.x, dz = e.z2 - e.z;
          let px = e.x, pz = e.z;
          for (let i = 1; i <= 5; i++) {
            const t = i / 5;
            const jag = i === 5 ? 0 : (((Math.sin(e.seed * 90 + i * 7.3 + Math.floor(e.age * 30)) * 43758) % 1) * 0.45);
            const len = Math.hypot(dx, dz) || 1;
            const nx = e.x + dx * t - (dz / len) * jag, nz = e.z + dz * t + (dx / len) * jag;
            this.cubes.add(i % 2 ? e.colour : CREAM, (px + nx) / 2, e.y, (pz + nz) / 2, 0.09 * fade + 0.02, 0.09 * fade + 0.02, Math.hypot(nx - px, nz - pz) + 0.06, Math.atan2(nx - px, nz - pz));
            px = nx; pz = nz;
          }
          break;
        }
      }
    }
  }

  private drawShot(s: Shot, dt: number): void {
    const { x, z } = s.at;
    const y = s.y;
    const yaw = Math.atan2(s.vel.x, s.vel.z);
    const sp = Math.hypot(s.vel.x, s.vel.z) || 1;
    const dx = s.vel.x / sp, dz = s.vel.z / sp;
    const t = this.clock * 14 + s.uid;
    const hero = s.from === 'hero';
    const trail = (colour: number, width: number, length: number) =>
      this.streaks.add(colour, x - dx * length * 0.55, y, z - dz * length * 0.55, width, width, length, yaw);
    switch (s.kind) {
      case 'pebble':
        this.rocks.add(PAL.snow, x, y, z, 0.3, 0.26, 0.3, t, t * 0.7);
        trail(PAL.flame, 0.14, 0.8);
        break;
      case 'pin':
        this.cubes.add(0xdfe6ea, x, y, z, 0.07, 0.07, 0.75, yaw);
        this.glows.add(PAL.rose, x - dx * 0.38, y, z - dz * 0.38, 0.22);
        trail(CREAM, 0.07, 0.9);
        break;
      case 'pepper':
        for (let i = 0; i < 4; i++) {
          this.rocks.add(i % 2 ? PAL.woodDark : PAL.straw, x + Math.sin(t + i * 1.6) * 0.14, y + Math.cos(t * 1.3 + i) * 0.1, z + Math.cos(t + i * 2.1) * 0.14, 0.14, 0.14, 0.14, t + i);
        }
        break;
      case 'peg':
        for (const side of [-1, 1]) this.lit.add(PAL.straw, x - dz * 0.07 * side, y, z + dx * 0.07 * side, 0.09, 0.12, 0.55, t * 0.8 + side * 0.18);
        this.cubes.add(PAL.tin, x, y, z, 0.18, 0.1, 0.1, t * 0.8);
        break;
      case 'top':
        this.glows.add(PAL.coal, x, y, z, 0.55, 0.42, 0.55, t * 1.8);
        this.cubes.add(PAL.wax, x, y + 0.08, z, 0.42, 0.07, 0.42, t * 1.8);
        this.cubes.add(PAL.brass, x, y + 0.3, z, 0.08, 0.2, 0.08);
        if (dt > 0 && Math.random() < 0.3) this.bits.spawn(Kind.streak, PAL.flame, x, 0.1, z, rand(-3, 3), 1, rand(-3, 3), 0.07, 0.15, 8, 4);
        break;
      case 'spoonful':
        this.rocks.add(PAL.wax, x, y, z, 0.38, 0.3, 0.38, t * 0.4, t * 0.3);
        for (let i = 1; i < 3; i++) this.rocks.add(PAL.wax, x - dx * i * 0.26, y - i * 0.03, z - dz * i * 0.26, 0.2 - i * 0.05);
        break;
      case 'dart':
        this.cubes.add(PAL.paper, x, y, z, 0.07, 0.07, 0.6, yaw);
        this.cubes.add(PAL.flame, x + dx * 0.34, y, z + dz * 0.34, 0.12, 0.12, 0.14, yaw);
        this.cubes.add(PAL.teal, x - dx * 0.3, y, z - dz * 0.3, 0.24, 0.03, 0.18, yaw);
        trail(PAL.flame, 0.1, 0.8);
        break;
      case 'dust':
        for (let i = 0; i < 4; i++) {
          this.glows.add(i ? PAL.straw : PAL.coal, x + Math.sin(t * 0.4 + i * 2) * 0.13 * Number(i > 0), y + Math.cos(t * 0.5 + i) * 0.08 * Number(i > 0), z + Math.cos(t * 0.4 + i * 2.4) * 0.13 * Number(i > 0), i ? 0.27 : 0.22, i ? 0.27 : 0.22, i ? 0.27 : 0.22, t * 0.3 + i);
        }
        break;
      case 'snare':
        for (let i = 0; i < 3; i++) this.cubes.add(PAL.paper, x, y, z, 0.6, 0.05, 0.07, t * 0.35 + i * 1.047);
        this.rocks.add(PAL.plum, x, y, z, 0.22);
        break;
      case 'steam':
        for (let i = 0; i < 3; i++) this.rocks.add(WHITE, x - dx * i * 0.22, y + Math.sin(t * 0.6 + i) * 0.08, z - dz * i * 0.22, 0.34 - i * 0.07, 0.3 - i * 0.07, 0.34 - i * 0.07, t * 0.2 + i);
        break;
      case 'ember':
        this.glows.add(hero ? PAL.flame : PAL.coal, x, y, z, 0.38, 0.38, 0.5, yaw);
        this.glows.add(CREAM, x, y + 0.04, z, 0.18);
        if (dt > 0 && Math.random() < 0.6) this.bits.spawn(Kind.flame, PAL.ember, x, y, z, 0, 0.8, 0, 0.16, 0.25, 0, 1);
        break;
      case 'seed':
        this.rocks.add(PAL.leaf, x, y, z, 0.24, 0.24, 0.34, t * 0.5, t * 0.3);
        for (let i = 0; i < 3; i++) this.cubes.add(PAL.straw, x, y, z, 0.05, 0.05, 0.55, t * 0.5 + i * 1.047);
        break;
      case 'spore':
        this.glows.add(SPORE, x, y, z, 0.32, 0.32, 0.32, t * 0.2);
        for (let i = 0; i < 3; i++) this.rocks.add(PAL.paper, x + Math.sin(t * 0.3 + i * 2.1) * 0.26, y + Math.cos(t * 0.4 + i) * 0.14, z + Math.cos(t * 0.3 + i * 2.1) * 0.26, 0.11);
        break;
      case 'bubble':
        this.glows.add(WATER, x, y + Math.sin(t * 0.4) * 0.08, z, 0.36, 0.36, 0.36, t * 0.1);
        this.glows.add(WHITE, x - 0.12, y + 0.18 + Math.sin(t * 0.4) * 0.08, z + 0.1, 0.11);
        break;
      case 'sugar':
        this.cubes.add(WHITE, x, y, z, 0.32, 0.32, 0.32, t * 0.6);
        this.cubes.add(PAL.rose, x, y + 0.17, z, 0.33, 0.04, 0.33, t * 0.6);
        break;
      case 'needle':
        this.cubes.add(PAL.snow, x, y, z, 0.08, 0.08, 0.85, yaw);
        trail(PAL.paper, 0.05, 1.4);
        break;
      case 'spark':
        for (let i = 0; i < 3; i++) this.glows.add(i ? SPARK : WHITE, x, y, z, i ? 0.08 : 0.24, i ? 0.08 : 0.24, i ? 0.7 : 0.24, t * (i === 1 ? 1.7 : -2.3));
        break;
    }
    // foe shots get a red footprint so they read as danger whatever their shape
    const under = s.radius + 0.14;
    this.ground.add(Shape.disc, hero ? PAL.soot : PAL.coal, hero ? 0.35 : 0.6, x, 0.045, z, under, under);
  }

  private drawView(view: GameView, dt: number): void {
    const t = this.clock;
    const hero = view.hero;
    const g = this.ground;

    // blob shadows first so warnings paint over them
    g.add(Shape.shadow, PAL.void, 0.55, hero.at.x, 0.02, hero.at.z, hero.radius * 1.35, hero.radius * 1.35);
    // a warm ring so you can always find yourself
    if (hero.state !== 'dead') g.add(Shape.ring, PAL.flame, 0.7, hero.at.x, 0.03, hero.at.z, 0.78, 0.78, 0, 0.86);
    for (const f of view.foes) {
      const r = f.radius * 1.25 * (f.state === 'spawn' ? Math.min(1, f.time / 0.4) : f.state === 'dying' ? Math.max(0, 1 - f.time / 0.5) : 1);
      g.add(Shape.shadow, PAL.void, 0.5, f.at.x, 0.02, f.at.z, r, r);
    }
    for (const a of view.allies) g.add(Shape.shadow, PAL.void, 0.5, a.at.x, 0.02, a.at.z, 0.45, 0.45);

    for (const zn of view.zones) {
      const { x, z } = zn.at;
      const r = zn.radius;
      const a = Math.min(1, zn.left / 0.4);
      const often = dt > 0 && Math.random() < dt * 5 * r * this.quiet;
      if (zn.kind === 'fire') {
        g.add(Shape.disc, PAL.coal, 0.5 * a, x, 0.035, z, r, r);
        g.add(Shape.ripple, PAL.ember, 0.55 * a, x, 0.04, z, r * 0.8, r * 0.8, 0, -t * 0.8);
        if (often) this.flames(x, 0.1, z, 3, r * 0.85, PAL.ember, 0.26);
      } else if (zn.kind === 'steam') {
        g.add(Shape.ripple, PAL.snow, 0.45 * a, x, 0.04, z, r, r, 0, t * 0.9);
        if (often) this.puff(x + rand(-r, r) * 0.6, 0.2, z + rand(-r, r) * 0.6, 1, WHITE, 0.45, 0.4, 0.8, 1.6);
      } else if (zn.kind === 'snare') {
        g.add(Shape.web, PAL.paper, 0.85 * a, x, 0.04, z, r, r, zn.uid);
      } else if (zn.kind === 'frost') {
        g.add(Shape.disc, 0x6fa8bc, 0.3 * a, x, 0.035, z, r, r);
        g.add(Shape.cracks, 0xd6f0f4, 0.8 * a, x, 0.04, z, r, r, zn.uid, 0, 0, 1, zn.uid % 30);
      } else if (zn.kind === 'thorn') {
        g.add(Shape.disc, PAL.moss, 0.55 * a, x, 0.035, z, r, r);
        const n = Math.max(5, Math.round(r * 6));
        for (let i = 0; i < n; i++) {
          const turn = i * 2.4 + zn.uid, d = r * 0.92 * Math.sqrt((i + 0.5) / n), h = (0.35 + (i % 3) * 0.13) * a;
          this.lit.add(i % 3 ? PAL.leaf : PAL.rose, x + Math.sin(turn) * d, h / 2, z + Math.cos(turn) * d, 0.09, h, 0.09, turn);
        }
      } else if (zn.kind === 'spore') {
        g.add(Shape.disc, SPORE, 0.4 * a, x, 0.035, z, r, r);
        g.add(Shape.ripple, PAL.paper, 0.35 * a, x, 0.04, z, r, r, 0, t * 0.35);
        if (often) this.puff(x + rand(-r, r) * 0.65, 0.3, z + rand(-r, r) * 0.65, 1, SPORE, 0.4, 0.3, 1, 0.6);
      } else if (zn.kind === 'spark') {
        g.add(Shape.disc, 0x5f9fd0, 0.35 * a, x, 0.035, z, r, r);
        const jag = Math.floor(t * (this.quiet < 1 ? 3 : 9));
        g.add(Shape.cracks, SPARK, 0.95 * a, x, 0.04, z, r, r, jag * 1.7 + zn.uid, 0, 0, 1, (zn.uid + jag) % 30);
      } else if (zn.kind === 'treacle' || zn.kind === 'puddle') {
        const water = zn.kind === 'puddle';
        g.add(Shape.disc, water ? PAL.chinaBlue : TREACLE, (water ? 0.6 : 0.88) * a, x, 0.035, z, r, r);
        g.add(Shape.ripple, water ? WATER : PAL.ember, (water ? 0.4 : 0.22) * a, x, 0.04, z, r * 0.9, r * 0.9, 0, t * (water ? 0.4 : 0.15));
      } else {
        g.add(Shape.disc, PAL.rust, 0.45 * a, x, 0.035, z, r, r);
        g.add(Shape.ripple, PAL.straw, 0.6 * a, x, 0.04, z, r, r, 0, t * 0.6);
        if (often) this.puff(x + rand(-r, r) * 0.5, 0.2, z + rand(-r, r) * 0.5, 1, PAL.paper, 0.16, 0.2, 0.9, 1.3);
      }
    }

    for (const w of view.telegraphs) {
      const p = Math.min(1, w.t / Math.max(0.01, w.time));
      const { x, z } = w.at;
      if (w.shape === 'line') {
        const half = w.size / 2;
        g.add(Shape.line, PAL.coal, 0.9, x + Math.sin(w.facing) * half, 0.055, z + Math.cos(w.facing) * half, w.width / 2, half, w.facing, 0, p);
      } else {
        g.add(Shape.sector, PAL.coal, 0.9, x, 0.055, z, w.size, w.size, w.facing, w.shape === 'cone' ? w.width / 2 : 3.2, p);
      }
    }

    for (const s of view.shots) {
      // shots are drawn larger than life so they read at 270p
      for (const b of this.solids) b.grow = 1.4;
      this.drawShot(s, dt);
      for (const b of this.solids) b.grow = 1;
      if (s.lob) {
        const { to, blast, t: lt, time } = s.lob;
        const p = Math.min(1, lt / Math.max(0.01, time));
        const r = Math.max(0.5, blast);
        const colour = s.from === 'hero' ? PAL.flame : PAL.coal;
        if (s.from === 'hero') {
          g.add(Shape.ring, colour, 0.75, to.x, 0.06, to.z, r, r, 0, 1 - 0.09 / r);
          g.add(Shape.ring, colour, 0.75, to.x, 0.06, to.z, r * p, r * p, 0, 0.7);
        } else g.add(Shape.sector, colour, 0.9, to.x, 0.06, to.z, r, r, 0, 3.2, p);
      }
    }

    for (const p of view.pickups) {
      const { x, z } = p.at;
      const bob = Math.sin(t * 3 + p.uid) * 0.05;
      const y = Math.max(0, p.y);
      g.add(Shape.shadow, PAL.void, 0.4, x, 0.025, z, 0.28, 0.28);
      if (p.kind === 'cinder') {
        this.glows.add(PAL.ember, x, y + 0.2, z, 0.26, 0.34, 0.26, t * 2 + p.uid);
        // a brief glint, out of step from its neighbours
        if ((t * 0.7 + p.uid * 0.37) % 1 < 0.12) this.glows.add(CREAM, x, y + 0.3, z, 0.34, 0.08, 0.08, 0.8);
      } else if (p.kind === 'darts') {
        for (let i = -1; i <= 1; i++) {
          this.lit.add(PAL.paper, x + i * 0.11, y + 0.22 + bob, z, 0.06, 0.06, 0.6, 0.5);
          this.cubes.add(PAL.flame, x + i * 0.11 + 0.15, y + 0.22 + bob, z + 0.27, 0.09, 0.09, 0.1, 0.5);
        }
        this.cubes.add(PAL.coal, x, y + 0.22 + bob, z, 0.36, 0.11, 0.12, 0.5);
      } else if (p.kind === 'crumb') {
        this.rocks.add(PAL.straw, x, y + 0.2 + bob, z, 0.36, 0.28, 0.32, p.uid);
        this.rocks.add(PAL.wax, x + 0.16, y + 0.14 + bob, z + 0.1, 0.18, 0.16, 0.18, p.uid * 2);
        g.add(Shape.ring, HEAL, 0.7, x, 0.04, z, 0.42, 0.42, 0, 0.78);
      } else {
        const rarity = p.item?.rarity ?? 'common';
        const colour = RARITY[rarity];
        const tall = rarity === 'common' ? 2 : rarity === 'rare' ? 3.2 : 4.6;
        const yaw = t * 0.9 + p.uid;
        this.lit.add(PAL.paper, x, y + 0.34 + bob, z, 0.46, 0.34, 0.36, yaw);
        this.cubes.add(colour, x, y + 0.34 + bob, z, 0.09, 0.36, 0.38, yaw);
        this.cubes.add(colour, x, y + 0.34 + bob, z, 0.48, 0.36, 0.08, yaw);
        this.cubes.add(colour, x, y + 0.55 + bob, z, 0.18, 0.08, 0.1, yaw + 0.6);
        const w = rarity === 'common' ? 0.3 : 0.42;
        this.beams.add(colour, x, 0.1, z, w, tall, w, t);
        this.beams.add(colour, x, 0.1, z, w * 0.4, tall * 1.25, w * 0.4, -t);
        const r = 0.62 + Math.sin(t * 2.5 + p.uid) * 0.05;
        g.add(Shape.ring, colour, 0.85, x, 0.04, z, r, r, 0, 0.82);
        if (p.item) this.drawEnchanted(coloursOf(p.item), x, y + bob, z, p.uid);
      }
    }

    for (const a of view.allies) this.drawBeetle(a.at.x, a.at.z, a.facing, a.swing, Math.min(1, a.left / 0.5));

    this.drawStatus(view, dt);
    this.drawBuffs(view, dt);
  }

  /** Over the rarity beam: an inner ring in the strongest colour and flecks rising in all of them. */
  private drawEnchanted(colours: number[], x: number, y: number, z: number, uid: number): void {
    if (!colours.length) return;
    const t = this.quiet < 1 ? 0 : this.clock;
    this.ground.add(Shape.ring, colours[0]!, 0.9, x, 0.045, z, 0.46, 0.46, 0, 0.7);
    for (let i = 0; i < 6; i++) {
      const up = (t * 0.6 + i / 6) % 1;
      const a = i * 2.4 + uid + t * 1.5;
      this.glows.add(colours[i % colours.length]!, x + Math.sin(a) * 0.38, y + 0.2 + up * 0.8, z + Math.cos(a) * 0.38, 0.13 * (1 - up * 0.5));
    }
  }

  private drawBeetle(x: number, z: number, facing: number, swing: number, s: number): void {
    const t = this.clock;
    const fx = Math.sin(facing), fz = Math.cos(facing);
    // local (side, forward) to world
    const wx = (a: number, b: number) => x + (fz * a + fx * b) * s;
    const wz = (a: number, b: number) => z + (-fx * a + fz * b) * s;
    const nip = swing > 0 ? Math.min(1, swing * 6) * 0.12 : 0;
    const y = 0.34 * s + Math.abs(Math.sin(t * 12)) * 0.03;
    this.rocks.add(PAL.brass, wx(0, -0.05), y, wz(0, -0.05), 0.7 * s, 0.46 * s, 0.82 * s, facing);
    this.cubes.add(PAL.brassDark, wx(0, -0.05), y + 0.19 * s, wz(0, -0.05), 0.05 * s, 0.06 * s, 0.66 * s, facing);
    this.rocks.add(PAL.iron, wx(0, 0.4 + nip), y - 0.04, wz(0, 0.4 + nip), 0.34 * s, 0.28 * s, 0.3 * s, facing);
    for (const side of [-1, 1]) {
      this.glows.add(PAL.flame, wx(side * 0.11, 0.52 + nip), y + 0.04, wz(side * 0.11, 0.52 + nip), 0.11 * s);
      this.lit.add(PAL.tin, wx(side * 0.1, 0.66 + nip), y - 0.08, wz(side * 0.1, 0.66 + nip), 0.06 * s, 0.06 * s, 0.24 * s, facing - side * (0.4 - nip * 3));
      for (let i = -1; i <= 1; i++) {
        const step = Math.sin(t * 16 + i * 2.1 + side) * 0.07;
        this.lit.add(PAL.iron, wx(side * 0.38, i * 0.24 + step), 0.13 * s, wz(side * 0.38, i * 0.24 + step), 0.26 * s, 0.08 * s, 0.08 * s, facing, 0, -side * 0.6);
      }
    }
    // wind-up key on its back
    this.cubes.add(PAL.brassDark, wx(0, -0.1), y + 0.32 * s, wz(0, -0.1), 0.07 * s, 0.2 * s, 0.07 * s);
    for (const side of [-1, 1]) {
      const a = t * 5;
      this.cubes.add(PAL.flame, x + (fz * 0 + fx * -0.1) * s + Math.cos(a) * 0.11 * side * s, y + 0.46 * s, z + fz * -0.1 * s + Math.sin(a) * 0.11 * side * s, 0.15 * s, 0.14 * s, 0.05 * s, -a);
    }
  }

  private drawStatus(view: GameView, dt: number): void {
    const t = this.clock;
    for (const f of view.foes) {
      if (f.state === 'dying' || f.mem.away) continue;
      const { x, z } = f.at;
      const top = f.radius * 2;
      const r = f.radius + 0.22;
      if (f.elite) {
        this.ground.add(Shape.ring, PAL.coal, 0.75, x, 0.03, z, r + 0.12, r + 0.12, 0, 0.84);
        for (let i = 0; i < 3; i++) {
          const a = t * 1.6 + (i * TAU) / 3;
          this.glows.add(PAL.ember, x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r, 0.14, 0.2, 0.14);
        }
      }
      if (f.shield > 0) {
        this.ground.add(Shape.ring, PAL.wax, 0.9, x, 0.05, z, r, r, 0, 0.8);
        for (let i = 0; i < 4; i++) {
          const a = -t * 2.2 + (i * TAU) / 4;
          this.cubes.add(PAL.wax, x + Math.sin(a) * r, top * 0.55, z + Math.cos(a) * r, 0.22, 0.34, 0.06, a);
        }
      }
      if (f.chilled > 0) {
        this.ground.add(Shape.disc, 0x7fc4d8, 0.4, x, 0.032, z, r, r);
        for (let i = 0; i < 3; i++) {
          const a = f.uid + i * 2.1;
          this.glows.add(0xc8ecf4, x + Math.sin(a) * f.radius, 0.2 + i * 0.18, z + Math.cos(a) * f.radius, 0.13, 0.22, 0.13, a);
        }
      }
      if (f.stunned > 0) {
        for (let i = 0; i < 3; i++) {
          const a = t * 6 + (i * TAU) / 3;
          this.glows.add(PAL.flame, x + Math.sin(a) * 0.35, top + 0.35, z + Math.cos(a) * 0.35, 0.17);
        }
      }
      if (f.burning > 0 && dt > 0 && Math.random() < dt * 12 * this.quiet) this.flames(x, top * 0.4, z, 1, f.radius * 0.7, PAL.ember, 0.2);
    }
  }

  private drawBuffs(view: GameView, dt: number): void {
    const { hero } = view;
    const { x, z } = hero.at;
    const t = this.clock;
    this.bubble.visible = false;
    for (const b of hero.buffs) {
      const ending = b.left < 1 ? b.left : 1;
      if (b.id === 'bottlecap') {
        this.bubble.visible = true;
        this.bubble.position.set(x, 0.75, z);
        this.bubble.rotation.set(0, t * 0.7, 0);
        this.bubble.scale.setScalar(0.8 + 0.2 * ending);
        this.ground.add(Shape.ring, 0x9fd8e8, 0.7 * ending, x, 0.05, z, 1, 1, 0, 0.88);
      } else if (b.id === 'mirror') {
        for (let i = 0; i < 4; i++) {
          const a = t * 2.4 + (i * TAU) / 4;
          this.cubes.add(0xcfe4ee, x + Math.sin(a) * 1.05, 0.8 + Math.sin(t * 3 + i) * 0.12, z + Math.cos(a) * 1.05, 0.34 * ending, 0.5 * ending, 0.05, a, 0, 0.25);
        }
      } else if (b.id === 'feather') {
        for (let i = 0; i < 3; i++) {
          const a = -t * 4 + (i * TAU) / 3;
          this.glows.add(PAL.paper, x + Math.sin(a) * 0.8, 0.35 + ((t * 0.8 + i / 3) % 1), z + Math.cos(a) * 0.8, 0.13 * ending, 0.07, 0.42 * ending, a + Math.PI / 2, 0.3);
        }
      } else {
        this.ground.add(Shape.ring, PAL.flame, 0.6 * ending, x, 0.05, z, 0.85, 0.85, 0, 0.86);
        if (dt > 0 && Math.random() < dt * 8 * this.quiet) this.bits.spawn(Kind.flame, PAL.flame, x + rand(-0.4, 0.4), 0.3, z + rand(-0.4, 0.4), 0, 1.4, 0, 0.11, 0.5, 0, 1);
      }
    }
  }

  private drawSnow(x: number, z: number, calm: boolean): void {
    const position = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute;
    const { fall: speed, sway, streak, count } = this.weather;
    const n = Math.round(calm ? count * 0.3 : count);
    const W = 34, H = 9;
    const t = this.clock;
    const wrap = (v: number, c: number) => c + ((((v - c) % W) + W * 1.5) % W) - W / 2;
    for (let i = 0; i < n; i++) {
      const b = this.snowBase;
      const a = b[i * 4]!, h = b[i * 4 + 1]!, c = b[i * 4 + 2]!, d = b[i * 4 + 3]!;
      const fall = (h * H - t * speed * (0.65 + d * 0.7)) % H;
      const px = wrap(a * W + t * 0.7 * sway + Math.sin(t * 0.7 + d * 9) * sway, x), y = fall < 0 ? fall + H : fall;
      const pz = wrap(c * W + Math.cos(t * 0.5 + d * 7) * 0.8 * sway, z);
      if (streak) {
        position.setXYZ(i * 2, px, y, pz);
        position.setXYZ(i * 2 + 1, px, y + streak, pz);
      } else position.setXYZ(i, px, y, pz);
    }
    this.snow.geometry.setDrawRange(0, streak ? n * 2 : n);
    position.needsUpdate = true;
  }

  update(view: GameView, camera: THREE.Camera, dt: number, _time: number, calm: boolean): void {
    this.clock += dt;
    this.quiet = calm ? 0.5 : 1;
    this.sync(view);
    this.hero.set(view.hero.at.x, 0.75, view.hero.at.z);
    for (const b of this.batches) b.begin();
    this.drawView(view, dt);
    this.drawEffects(camera, dt);
    this.bits.update(dt, this.hero, this.rocks, this.glows, this.streaks);
    this.numbers.update(camera, dt);
    this.drawSnow(view.hero.at.x, view.hero.at.z, calm);
    for (const b of this.batches) b.end();
  }
}
