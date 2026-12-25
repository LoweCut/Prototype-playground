/** The sea, the land and everything that stays put. Rebuilt whenever the simulation hands over a new world. */
import * as THREE from 'three';
import { PALETTE } from '../data/world';
import type { Circle, GameView, Poi, PoiKind, Spot, StageId, World } from '../types';
import { Arena, CLOCK_AT, ride, stepRide, SUN_AT } from './env/arena';
import { Copies } from './env/copies';
import { BOIL, BUBBLE, Decals, EYE, FISH, RING as RIPPLE } from './env/decals';
import { Geo } from './env/geo';
import { buildLand } from './env/land';
import { landMaterial, landUniforms, setLandPalette } from './env/material';
import { bigpod, dock, pod, POSTS, RING, ringFeet, ringPart, shrine, sunk } from './env/places';
import { Sea } from './env/sea';
import { Sky } from './env/sky';
import { glow, hash, lights } from './kit';
import type { ViewPart } from './ports';
import { sea, waterHeight } from './waves';

const TAU = Math.PI * 2, TILE = 75;
const ease = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);
const lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
/** Fog near and far by day and by night. A threat at 35 m stays readable in all of them. */
const FOG: Record<StageId, readonly [number, number, number, number]> = { shallows: [46, 155, 30, 118], stacks: [32, 118, 27, 100], return: [60, 230, 52, 210], kiln: [36, 132, 28, 108], quiet: [40, 140, 30, 115] };
const DRAWN = { pod, bigpod, wreck: sunk, shrine } as const;
/** The last arena's water once the night is over. */
const DAWN_WATER = ['#948aaa', '#cca088', '#ffe6ac', '#fff8e0'];
type Floating = keyof typeof DRAWN;
const isFloating = (k: PoiKind): k is Floating => k in DRAWN;

interface Place { poi: Poi; mesh: THREE.Mesh; used: boolean; sinceUsed: number }
interface Shoal { up: number; phase: number }

export class Environment implements ViewPart {
  readonly group = new THREE.Group();
  private world: World | null = null;
  private water = new Sea();
  private sky = new Sky();
  private decals = new Decals();
  private solid = landMaterial();
  private copied = landMaterial(true);
  private tiles: THREE.Mesh[] = [];
  private places: Place[] = [];
  private shapes = new Map<string, THREE.BufferGeometry>();
  private shoals = new Map<number, Shoal>();
  private falseRocks!: Copies;
  private puffs!: Copies;
  private birds!: Copies;
  private ringParts: Copies;
  private beam: THREE.Mesh;
  private ringLit = 0;
  private arena: Arena | null = null;
  /** The last arena: the Lift's footings come up with it. */
  private feet: THREE.Mesh | null = null;
  /** Seconds since the sunk Lift started up, and 0-1 night turned to dawn. */
  private risen = 0;
  private dawn = 0;
  private open = 0;
  private dark = 0;
  private ink = { shadow: new THREE.Color(), foam: new THREE.Color(), odd: new THREE.Color(), heat: new THREE.Color('#ff9a4a') };

  constructor() {
    this.ringParts = new Copies(this.shape('ring', (g) => ringPart(g)), this.copied, RING.parts);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.4, 130, 12, 1, true).translate(0, 63, 0), glow('#fff2c4', { transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    this.beam.renderOrder = 5;
    this.beam.visible = false;
    this.group.add(this.sky.group, this.water.mesh, this.decals.mesh, this.ringParts.mesh, this.beam);
  }

  private shape(name: string, draw: (g: Geo) => void): THREE.BufferGeometry {
    let g = this.shapes.get(name);
    if (!g) {
      const geo = new Geo();
      draw(geo);
      this.shapes.set(name, (g = geo.build()));
    }
    return g;
  }

  private clear(): void {
    for (const t of this.tiles) { t.removeFromParent(); t.geometry.dispose(); }
    for (const p of this.places) p.mesh.removeFromParent();
    for (const c of [this.falseRocks, this.puffs, this.birds]) if (c) { c.mesh.removeFromParent(); c.mesh.geometry.dispose(); c.mesh.dispose(); }
    this.arena?.dispose();
    this.feet?.removeFromParent();
    this.arena = this.feet = null;
    this.risen = this.dawn = 0;
    this.tiles = [];
    this.places = [];
    this.shoals.clear();
  }

  private rebuild(view: GameView): void {
    this.clear();
    const world = (this.world = view.world), p = PALETTE[world.stage];
    setLandPalette(p);
    this.sky.build(world.stage);
    this.ink.foam.set(p.water[3]);
    this.ink.shadow.set(p.water[0]).multiplyScalar(world.stage === 'quiet' ? 0.25 : 0.42);
    this.ink.odd.set(world.stage === 'quiet' ? '#8affd8' : '#d3a0ff');

    // Land and fixed places go into square tiles, one mesh each.
    const geos = new Map<string, Geo>();
    const tile = (x: number, z: number): Geo => {
      const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      let g = geos.get(key);
      if (!g) geos.set(key, (g = new Geo()));
      return g;
    };
    const keepOff: Circle[] = [], foam: Circle[] = [...world.islands.flatMap((i) => i.lobes), ...world.rocks];
    for (const poi of view.pois) {
      const s = Math.sin(poi.heading), c = Math.cos(poi.heading), at = (x: number, z: number, r: number): Circle => ({ x: poi.x + x * c + z * s, z: poi.z - x * s + z * c, r });
      if (poi.kind === 'dock') {
        for (const q of [-8, -11, -14]) keepOff.push(at(0, q, 4.5));
        for (const [x, z] of POSTS) foam.push(at(x, z, 0.24));
        tile(poi.x, poi.z).at(poi.x, 0, poi.z, poi.heading, () => dock(tile(poi.x, poi.z)));
      } else if (poi.kind === 'ring' && world.stage === 'return') {
        // Under the sea until the sender is dead, so no foam either.
        this.feet = new THREE.Mesh(this.shape('feet', (g) => ringFeet(g)), this.solid);
        this.feet.position.set(poi.x, -20, poi.z);
        this.feet.rotation.y = poi.heading;
        this.group.add(this.feet);
      } else if (poi.kind === 'ring') {
        tile(poi.x, poi.z).at(poi.x, 0, poi.z, poi.heading, () => ringFeet(tile(poi.x, poi.z)));
        foam.push(at(-7.9, 0, 1.7), at(7.9, 0, 1.7));
      } else if (isFloating(poi.kind)) {
        const mesh = new THREE.Mesh(this.shape(poi.kind + poi.used, (g) => DRAWN[poi.kind as Floating](g, poi.used)), this.solid);
        mesh.position.set(poi.x, 0, poi.z);
        this.places.push({ poi, mesh, used: poi.used, sinceUsed: 9 });
        this.group.add(mesh);
        if (poi.kind === 'bigpod') foam.push(at(-1.2, 0, 1.2), at(0, 0, 1.2), at(1.2, 0, 1.2));
        else foam.push(at(0, 0, { pod: 1, wreck: 1.9, shrine: 2.4 }[poi.kind]));
      }
    }
    buildLand(tile, p, world, keepOff);
    for (const g of geos.values()) if (!g.empty) {
      const mesh = new THREE.Mesh(g.build(), this.solid);
      mesh.matrixAutoUpdate = false;
      this.tiles.push(mesh);
      this.group.add(mesh);
    }
    this.water.bake(foam, world.radius, p, world.stage === 'quiet');
    if (world.stage === 'return') this.group.add((this.arena = new Arena(this.copied)).group);

    const one = (draw: (g: Geo) => void) => { const g = new Geo(); draw(g); return g.build(); };
    // Like the rocks here, but a shade off, too symmetrical, and with an eye it only opens when it means it.
    this.falseRocks = new Copies(one((g) => {
      g.ink(new THREE.Color(p.rock).lerp(new THREE.Color('#6d5a8a'), 0.3).getStyle()).lathe([[1.04, -1.2], [0.96, 0.35], [0.8, 0.95], [0.48, 1.45], [0, 1.6]], 6);
      g.ink('#fff6e8', 4).at(0, 0.85, 0.74, 0, () => g.blob(0.34, 0.2, 0.12, 1, 0)).ink('#050b15').at(0, 0.85, 0.84, 0, () => g.blob(0.05, 0.12, 0.05, 1, 0));
    }), this.copied, 16);
    this.puffs = new Copies(one((g) => g.ink(world.stage === 'kiln' ? '#e8cdbd' : '#f4ece4').blob(1, 0.8, 1, 3, 0.25)), this.copied, 56);
    this.birds = new Copies(one((g) => {
      const quiet = world.stage === 'quiet', body = { shallows: '#fff6e8', stacks: '#46525c', return: '#5a3a4a', kiln: '#3a1c20', quiet: '#c9b8ff' }[world.stage];
      // Wings are drawn raised, so squashing the height flaps them.
      g.ink(body).tri([0, 0, 0.3], [0, 0, -0.3], [1.3, 0.5, -0.2]).tri([0, 0, 0.3], [0, 0, -0.3], [-1.3, 0.5, -0.2]).tri([0, 0, 0.65], [0.14, 0.02, -0.5], [-0.14, 0.02, -0.5]);
      if (quiet) g.tri([0.06, 0, -0.4], [-0.06, 0, -0.4], [0, 0.1, -2.6]);
      if (world.stage === 'stacks') g.ink('#e69d00').tri([0.08, 0, 0.5], [-0.08, 0, 0.5], [0, -0.05, 1.05]);
    }), this.copied, 14);
    this.group.add(this.falseRocks.mesh, this.puffs.mesh, this.birds.mesh);
  }

  update(view: GameView, dt: number, time: number, camera: THREE.Camera): void {
    const fresh = view.world !== this.world;
    if (fresh) this.rebuild(view);
    const stage = view.world.stage;
    this.dark = fresh ? view.dark : lerp(this.dark, view.dark, ease(dt, 0.6));
    landUniforms.uTime.value = time;
    this.group.updateMatrixWorld();
    camera.updateMatrixWorld();
    stepRide(view, dt);
    // 0 all through the fight; 1 once the night has run out.
    this.dawn = stage === 'return' ? THREE.MathUtils.clamp((0.8 - this.dark) / 0.8, 0, 1) : 0;
    if (stage === 'return') {
      this.water.arena(PALETTE.return.water, DAWN_WATER, this.dawn, SUN_AT, CLOCK_AT);
      sea.rough = Math.min(sea.rough, lerp(1.1, 0.4, this.dawn));
    }
    const rain = this.sky.update(this.dark, dt, time, camera, this.dawn, view.hour);

    let root: THREE.Object3D = this.group;
    while (root.parent) root = root.parent;
    const fog = (root as THREE.Scene).fog;
    if (fog instanceof THREE.Fog) {
      const f = FOG[stage], k = fresh ? 1 : ease(dt, 1.5), close = 1 - view.dread * 0.0012;
      // The morning after opens the view right up.
      fog.near = lerp(fog.near, (lerp(f[0], f[2], this.dark) + this.dawn * 30) * close, k);
      fog.far = lerp(fog.far, (lerp(f[1], f[3], this.dark) + this.dawn * 90 - rain * 14) * close, k);
      for (const t of this.tiles) {
        const s = t.geometry.boundingSphere!;
        t.visible = Math.hypot(s.center.x - camera.position.x, s.center.z - camera.position.z) - s.radius < fog.far + 25;
      }
    }

    this.decals.begin();
    this.puffs.begin();
    this.updatePlaces(view, dt, time);
    this.updateRing(view, dt, time);
    this.arena?.update(view.world, view, dt, time, camera);
    this.updateVents(view, time);
    for (const s of view.spots) this.drawSpot(s, dt, time, camera);
    this.falseRocks.begin();
    for (const r of view.phantomRocks) {
      // No foam round it, and it breathes.
      const breath = 1 + Math.sin(time * 1.1 + r.id) * 0.035, toBoat = Math.atan2(view.boat.x - r.x, view.boat.z - r.z);
      this.falseRocks.add(r.x, 0, r.z, r.real ? toBoat : r.id * 2.4, 0, 0, r.r, r.r * breath, r.r, r.fade, r.real ? 1 : 0);
    }
    this.falseRocks.end();
    this.updateBirds(stage, time, camera);
    this.puffs.end();
    this.decals.end(time);
    this.water.update(time, camera);
  }

  private updatePlaces(view: GameView, dt: number, time: number): void {
    const { boat } = view;
    let lamps = 2;
    for (const poi of view.pois) if (poi.kind === 'dock') {
      const s = Math.sin(poi.heading), c = Math.cos(poi.heading);
      if (this.dark > 0.05) lights.add(poi.x - s * 5.5, poi.z - c * 5.5, 17, this.dark);
      // Kettle's on.
      for (let i = 0; i < 6; i++) {
        const a = (time * 0.16 + i / 6) % 1, x = 1.5 + a * a * 4, z = -11.5 - a * 2;
        this.puffs.add(poi.x + x * c + z * s, 6.2 + a * 5.5, poi.z - x * s + z * c, i, 0, a, 0.3 + a * 0.9, undefined, undefined, 1 - a);
      }
    }
    this.places.sort((a, b) => Math.hypot(a.poi.x - boat.x, a.poi.z - boat.z) - Math.hypot(b.poi.x - boat.x, b.poi.z - boat.z));
    for (const p of this.places) {
      const { poi, mesh } = p, kind = poi.kind as Floating;
      if (poi.used !== p.used) {
        p.used = poi.used;
        p.sinceUsed = 0;
        mesh.geometry = this.shape(kind + p.used, (g) => DRAWN[kind](g, p.used));
      }
      p.sinceUsed += dt;
      const floats = kind === 'pod' || kind === 'bigpod', pop = Math.exp(-p.sinceUsed * 4) * Math.cos(p.sinceUsed * 18) * 0.22;
      mesh.scale.set(1 - pop, 1 + pop, 1 - pop);
      mesh.rotation.set(0, poi.heading, 0);
      if (floats) {
        const y = waterHeight(poi.x, poi.z, time), e = 1.4;
        mesh.position.y = y + 0.1;
        mesh.rotation.x = (y - waterHeight(poi.x, poi.z + e, time)) / e;
        mesh.rotation.z = (waterHeight(poi.x + e, poi.z, time) - y) / e;
      }
      if (!p.used && lamps > 0 && this.dark > 0.05) {
        lamps--;
        lights.add(poi.x, poi.z, kind === 'bigpod' ? 9 : 7, this.dark * 0.75);
      }
    }
  }

  private updateRing(view: GameView, dt: number, time: number): void {
    const poi = view.pois.find((p) => p.kind === 'ring'), { ring } = view;
    this.ringParts.begin();
    this.beam.visible = false;
    this.water.ring.set(poi?.x ?? 0, poi?.z ?? 0, poi && ring.phase === 'charging' ? ring.radius : 0, ring.charge);
    if (poi && ring.phase !== 'sunk') {
      const last = view.world.stage === 'return';
      // In the last arena it comes up out of the middle, streaming, and later rises with the boat.
      if (last) this.risen += dt;
      const up4 = last ? smooth(this.risen, 0, 4.2) : 1, lift = last ? (up4 - 1) * (RING.height + RING.radius + 2) + ride.lift : 0;
      if (this.feet) this.feet.position.y = lift - (1 - up4) * 2;
      const done = ring.phase === 'open' ? 1 : ring.phase === 'charging' ? ring.charge : 0;
      this.ringLit = lerp(this.ringLit, done, ease(dt, 0.35));
      this.open = lerp(this.open, ring.phase === 'open' ? 1 : 0, ease(dt, 0.5));
      const s = Math.sin(poi.heading), c = Math.cos(poi.heading), n = RING.parts;
      for (let i = 0; i < n; i++) {
        // Count up from both feet to the crown; the crown is what fell.
        const a = ((i + 0.5) / n) * TAU, up = 1 - Math.abs(a - Math.PI) / Math.PI, y0 = RING.height - Math.cos(a) * RING.radius;
        if (y0 < -2) continue;
        const loose = up > 0.74 || hash(5, i) < 0.12, home = loose ? smooth(this.ringLit, up * 0.75, up * 0.75 + 0.2) : 1, off = 1 - home;
        const drift = Math.sin(time * 0.5 + i * 1.9), r = RING.radius * (1 + off * (0.18 + hash(7, i) * 0.5));
        const x = Math.sin(a) * r * -1 + off * (hash(8, i) - 0.5) * 5, y = Math.max(0.6, RING.height - Math.cos(a) * r - off * hash(9, i) * 5) + off * drift * 0.35, z = off * (hash(10, i) - 0.5) * 7;
        const wx = poi.x + x * c + z * s, wz = poi.z - x * s + z * c, wy = y + lift;
        if (last) this.drip(i, wx, wy, wz, time, Math.max(1 - smooth(this.risen, 3.6, 7), ride.pull * (1 - smooth(ride.t, 3, 6))));
        const spin = off * (hash(11, i) - 0.5) * 2.6, lit = ring.phase === 'open' || (ring.phase === 'charging' && up < this.ringLit * 1.05 + 0.04) ? 1 : 0;
        this.ringParts.add(wx, wy, wz, poi.heading, spin + off * drift * 0.15, Math.PI - a + spin + (off ? drift * 0.1 : 0), 1, 1, 1, 1, lit);
      }
      if (ring.phase !== 'cold') lights.add(poi.x, poi.z, lerp(9, 18, this.ringLit), 0.4 + 0.6 * this.ringLit);
      else if (this.dark > 0.05) lights.add(poi.x, poi.z, 9, this.dark * 0.5);
      if (this.open > 0.02) {
        this.beam.visible = true;
        this.beam.position.set(poi.x, last ? (up4 - 1) * 60 : 0, poi.z);
        this.beam.rotation.y = time * 0.3;
        const w = this.open * (1 + Math.sin(time * 5) * 0.04);
        // Going home, the light thins to a veil so the boat shows going up inside it.
        (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.6 - ride.pull * 0.42;
        this.beam.scale.set(w, 1, w);
        for (let i = 0; i < 3; i++) { const k = (time * 0.4 + i / 3) % 1; this.decals.add(RIPPLE, poi.x, poi.z, 3 + k * 9, i, this.ink.foam, (1 - k) * this.open, i * 2, 1); }
      }
    }
    this.ringParts.end();
  }

  /** Water running off a piece of the Lift as it comes up, and the rings it makes where it lands. */
  private drip(i: number, x: number, y: number, z: number, time: number, much: number): void {
    if (much <= 0 || y < 0.3 || i % 2) return;
    for (let k = 0; k < 3; k++) {
      const f = (time * 1.1 + k / 3 + hash(i, 4)) % 1, fall = y * (1 - f * f);
      this.puffs.add(x + (hash(i, k) - 0.5) * 1.6, fall, z + (hash(i, k + 3) - 0.5) * 0.8, 0, 0, 0, 0.09, 0.3 + f * 0.6, 0.09, much);
    }
    const f = (time * 0.7 + hash(i, 9)) % 1;
    this.decals.add(RIPPLE, x, z, 0.8 + f * 3, i, this.ink.foam, (1 - f) * much, i, 1);
  }

  private updateVents(view: GameView, time: number): void {
    view.world.vents.forEach((v, i) => {
      const zone = view.zones.find((z) => z.kind === 'vent' && Math.hypot(z.x - v.x, z.z - v.z) < 1.5), heat = zone ? Math.min(1, zone.t / Math.max(zone.dur, 0.01)) : 0;
      this.decals.add(BOIL, v.x, v.z, v.r * (1.15 + heat * 0.1), i, this.ink.heat, 1, 0.2 + heat, 0.85);
      if (Math.hypot(v.x - view.boat.x, v.z - view.boat.z) > 110) return;
      for (let k = 0; k < 4; k++) {
        const f = (time * (0.7 + heat * 1.5) + k / 4 + i * 0.3) % 1, a = k * 2.4 + Math.floor(time * 0.7 + k / 4) * 1.9;
        this.decals.add(BUBBLE, v.x + Math.sin(a) * v.r * 0.6, v.z + Math.cos(a) * v.r * 0.6, 0.15 + f * 0.35, 0, this.ink.foam, 1);
      }
      const n = zone ? 7 : 3, tall = zone ? 3 + heat * 9 : 4.5;
      for (let k = 0; k < n; k++) {
        const f = (time * (zone ? 0.9 : 0.22) + k / n + i * 0.37) % 1;
        this.puffs.add(v.x + Math.sin(k * 2.3 + i) * v.r * 0.25 + f * 1.4, 0.3 + f * tall, v.z + Math.cos(k * 2.3) * v.r * 0.25, k + time * 0.2, 0, 0, (0.45 + f * 1.3) * (0.7 + heat), undefined, undefined, (1 - f) * 0.9);
      }
    });
    if (view.world.vents.length) {
      const near = [...view.world.vents].sort((a, b) => Math.hypot(a.x - view.boat.x, a.z - view.boat.z) - Math.hypot(b.x - view.boat.x, b.z - view.boat.z)).slice(0, 2);
      if (this.dark > 0.05) for (const v of near) lights.add(v.x, v.z, v.r * 2, this.dark * 0.7);
    }
  }

  private drawSpot(s: Spot, dt: number, time: number, camera: THREE.Camera): void {
    let shoal = this.shoals.get(s.id);
    if (!shoal) this.shoals.set(s.id, (shoal = { up: s.up ? 1 : 0, phase: hash(s.id, 1) * 10 }));
    shoal.up = lerp(shoal.up, s.up && s.stock > 0 ? 1 : 0, ease(dt, 0.7));
    if (shoal.up < 0.03 || Math.hypot(s.x - camera.position.x, s.z - camera.position.z) > 105) return;
    const { shadow, foam, odd } = this.ink, n = Math.min(4, 1 + Math.max(1, s.stock)), up = shoal.up, wide = 1.4 + up * 1;
    // The wrong ones go round the other way, and only move when they remember to.
    const t = s.aberrant ? Math.floor(time * 5) / 5 + shoal.phase : time + shoal.phase, way = s.aberrant ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const a = way * t * (s.aberrant ? 0.7 : 0.95) + (i / n) * TAU, r = wide * (0.8 + 0.25 * Math.sin(t * 0.7 + i * 2));
      this.decals.add(FISH, s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, 1.05 + hash(s.id, i) * 0.4, a + (way * Math.PI) / 2, s.aberrant ? odd : shadow, up, t * 7 + i, s.aberrant ? 0.9 : 0);
    }
    for (let i = 0; i < 2; i++) {
      const k = (time * 0.42 + i / 2 + shoal.phase) % 1;
      this.decals.add(RIPPLE, s.x, s.z, 1.4 + k * 3, i * 2 + shoal.phase, s.aberrant ? odd : foam, up * (1 - k) * 1.1, i * 3, s.aberrant ? 0.9 : 0);
    }
    for (let i = 0; i < 4; i++) {
      const k = (time * 0.8 + i * 0.27 + shoal.phase) % 1, seed = Math.floor(time * 0.8 + i * 0.27 + shoal.phase) + i * 9;
      this.decals.add(BUBBLE, s.x + (hash(seed, 1) - 0.5) * 2.6, s.z + (hash(seed, 2) - 0.5) * 2.6, 0.1 + k * 0.2, 0, foam, up, 0, s.aberrant ? 0.9 : 0);
    }
    if (s.aberrant) this.decals.add(EYE, s.x, s.z, 1.25, Math.atan2(camera.position.x - s.x, camera.position.z - s.z), odd, up, smooth(Math.sin(time * 0.9 + shoal.phase), -0.2, 0.3), 1);
  }

  private updateBirds(stage: StageId, time: number, camera: THREE.Camera): void {
    const n = { shallows: 8, stacks: 14, kiln: 5, quiet: 4, return: 0 }[stage], big = { shallows: 0.7, stacks: 1.2, kiln: 1, quiet: 3.4, return: 1 }[stage], slow = stage === 'quiet' ? 0.25 : 1;
    this.birds.begin();
    for (let i = 0; i < n; i++) {
      // Loose wheels over fixed points, wrapped so some are always near.
      const flock = Math.floor(i / 4), span = 150, wrap = (v: number, c: number) => c + ((((v - c + span / 2) % span) + span) % span) - span / 2;
      const cx = wrap(hash(flock, 3) * 400 + time * slow, camera.position.x), cz = wrap(hash(flock, 4) * 400, camera.position.z);
      const a = time * slow * (0.32 + hash(i, 5) * 0.12) * (flock % 2 ? 1 : -1) + i * 1.7, r = 9 + hash(i, 6) * 14, turn = flock % 2 ? 1 : -1;
      const beat = Math.sin(time * slow * 7 + i * 2), glide = Math.sin(time * slow * 0.7 + i) > 0.1 ? 0.35 : beat;
      const y = (stage === 'quiet' ? 10 : 8) + hash(i, 7) * 8 + Math.sin(time * 0.5 * slow + i) * 1.2, edge = smooth(span / 2 - Math.max(Math.abs(cx - camera.position.x), Math.abs(cz - camera.position.z)), 0, 12);
      this.birds.add(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r, a + (turn * Math.PI) / 2, 0, -turn * 0.3, big, big * glide, big, edge);
    }
    this.birds.end();
  }

  dispose(): void {
    this.clear();
    for (const g of this.shapes.values()) g.dispose();
    this.ringParts.mesh.dispose();
    this.water.dispose(); this.sky.dispose(); this.decals.dispose();
    this.solid.dispose(); this.copied.dispose();
    this.beam.geometry.dispose(); (this.beam.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
