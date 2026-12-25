/**
 * The town. Static geometry is merged into chunks sharing one atlas; the few things that change
 * (lamps, chests, pots, gates) are separate and eased towards what the simulation says.
 */
import * as THREE from 'three';
import { TILE, type Chest, type GameView, type Level, type Vec } from '../types';
import { PAL, dispose, ease, glow, matte, part, rng, build } from './kit';
import { LOOKS, growth, tuft, type Look } from './biomes';
import { FLOOR_ROW, WALL, atlas, atlasUv, mix, type Theme } from './ground';
import { Batch, building, candles, clock, fountain, merge, pipe, rug, scatter, type BuildingKind, type Random } from './props';

const HIDDEN = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]] as const;

const TALL: Record<Theme, BuildingKind[]> = {
  street: ['tin', 'matchbox', 'crockery', 'books', 'bricks'],
  kitchen: ['crockery', 'crockery', 'tin', 'tin', 'matchbox'],
  cellar: ['jars', 'jars', 'bricks', 'bricks', 'tin'],
  attic: ['trunk', 'books', 'books', 'sheet', 'matchbox'],
  square: ['bricks', 'tin', 'matchbox', 'crockery', 'books'],
};
const LOW: Record<Theme, BuildingKind[]> = {
  street: ['books', 'spool', 'crockery'],
  kitchen: ['crockery', 'spool', 'jars'],
  cellar: ['jars'],
  attic: ['trunk', 'sheet', 'books', 'spool'],
  square: ['bricks'],
};

interface LampView { at: Vec; glass: THREE.MeshBasicMaterial; pool: THREE.MeshBasicMaterial; windows: THREE.MeshBasicMaterial; halo: THREE.Mesh; embers: THREE.Points; heat: number }
interface ChestView { chest: Chest; lid: THREE.Group; inside: THREE.Mesh; open: number; speed: number }
interface GateView { id: number; bars: THREE.Mesh; rise: number; speed: number }

const COLD = new THREE.Color(0x2c3448);
const WHITE = new THREE.Color(0xffffff);

const OWN = new Set<BuildingKind>(['planter', 'fern', 'mushroom', 'loaf', 'bottle', 'umbrella', 'sugar', 'cubes', 'broom', 'boot', 'cobweb']);
const raise: typeof building = (batch, kind, ...rest) => (OWN.has(kind) ? growth : building)(batch, kind, ...rest);

export class World {
  readonly group = new THREE.Group();
  /** Lit lamps only, refreshed by update: where the caller should put its point lights. */
  readonly lampLights: Vec[] = [];
  private readonly lamps: LampView[] = [];
  private readonly chests: ChestView[] = [];
  private readonly gates: GateView[] = [];
  private readonly pots: THREE.InstancedMesh[] = [];
  private readonly shards: THREE.InstancedMesh;
  private readonly potSlot: { mesh: THREE.InstancedMesh; index: number }[] = [];
  private readonly broken = new Set<number>();
  private shardCount = 0;
  private first = true;
  private readonly look: Look;

  constructor(private readonly level: Level) {
    const random = rng(level.seed * 31 + 5);
    this.look = LOOKS[level.biome];
    const texture = atlas(level.biome, this.look.floor);
    const lit = matte({ map: texture });
    const unlit = glow();
    const lampAt = level.lamps.map((l) => l.at);
    const batch = new Batch(lampAt);
    this.terrain(batch, random);
    this.dressing(batch);
    this.distance(batch, random);
    this.group.add(...batch.meshes(lit, unlit));
    level.lamps.forEach((l, i) => this.addLamp(l.at, batch.lampWindows[i]!, random));
    level.chests.forEach((c) => this.addChest(c));
    this.addGates();
    this.shards = this.addPots(random);
  }

  private cell(x: number, z: number): number {
    const { cols, rows, cells } = this.level;
    return x < 0 || z < 0 || x >= cols || z >= rows ? 0 : cells[z * cols + x]!;
  }

  /** Corridors and walls take the look of whichever room is closest. */
  private theme(x: number, z: number): Theme {
    const px = (x + 0.5) * TILE, pz = (z + 0.5) * TILE;
    let best = Infinity, theme: Theme = 'street';
    for (const { rect, theme: t } of this.level.rooms) {
      const d = Math.hypot(Math.max(rect.x0 - px, 0, px - rect.x1), Math.max(rect.z0 - pz, 0, pz - rect.z1));
      if (d < best) { best = d; theme = t; }
    }
    return theme;
  }

  private terrain(batch: Batch, random: Random): void {
    const { cols, rows } = this.level;
    const town = this.level.biome === 'town';
    const low = (x: number, z: number) => this.cell(x, z) === 2 && HIDDEN.some(([dx, dz]) => this.cell(x - dx, z - dz) === 1);
    const done = new Uint8Array(cols * rows);
    for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
      const c = this.cell(x, z);
      const theme = this.theme(x, z);
      // Floor continues under furniture, so round things don't stand on holes.
      if (c === 1 || low(x, z)) this.floor(batch, x, z, theme, random);
      if (c !== 2 || done[z * cols + x]) continue;
      // Gather up to two by two cells into one big object.
      const isLow = low(x, z);
      const same = (i: number, j: number) => this.cell(i, j) === 2 && !done[j * cols + i] && low(i, j) === isLow && this.theme(i, j) === theme;
      const roomy = isLow || random() < 0.8;
      const w = roomy && same(x + 1, z) ? 2 : 1;
      const d = roomy && same(x, z + 1) && (w === 1 || same(x + 1, z + 1)) ? 2 : 1;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) done[(z + j) * cols + x + i] = 1;
      const cx = (x + w / 2) * TILE, cz = (z + d / 2) * TILE;
      const open = (dx: number, dz: number) => this.cell(x + dx, z + dz) !== 2;
      const face = { south: open(0, d) || open(w - 1, d), east: open(w, 0) || open(w, d - 1) };
      if (isLow) {
        const height = 0.8 + random() * 0.35;
        const choice = town ? LOW[theme] : this.look.low;
        const kind = choice[Math.floor(random() * choice.length)]!;
        const inside = { south: false, east: false };
        if (town && theme === 'square' && w === 2 && d === 2) {
          batch.wall(3.7, 0.8, 3.7, WALL.brick, mix(PAL.ash, PAL.plum, 0.25), { at: [cx, 0.4, cz] });
          batch.solid(new THREE.BoxGeometry(3.9, 0.14, 3.9), PAL.ash, { at: [cx, 0.84, cz] });
          candles(batch, cx, 0.88, cz, 1.5, random);
        } else if (w === 2 && d === 2 && (kind === 'spool' || kind === 'crockery')) {
          building(batch, kind, cx, cz, 3.8, 3.8, kind === 'spool' ? 1.25 : height, inside, random);
        } else {
          // One thing per cell, uneven heights: a heap, not a platform.
          for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
            raise(batch, kind, (x + i + 0.5) * TILE, (z + j + 0.5) * TILE, TILE - 0.1, TILE - 0.1, 0.65 + random() * 0.6, inside, random);
          }
        }
      } else {
        // Back rows stand taller than the row that meets the floor.
        const front = [[0, d], [w, 0], [0, d + 1], [w + 1, 0]].some(([dx, dz]) => this.cell(x + dx!, z + dz!) === 1);
        const height = (front ? 2 : 3.2) + random() * (front ? 1 : 1.6);
        const choice = town ? TALL[theme] : this.look.tall;
        const kind = choice[Math.floor(random() * choice.length)]!;
        raise(batch, kind, cx, cz, w * TILE, d * TILE, height, face, random);
        // Skirt so buildings on a ledge don't float.
        if (this.cell(x, z + d) === 0 || this.cell(x + w, z) === 0) this.skirt(batch, x * TILE, z * TILE, (x + w) * TILE, (z + d) * TILE, theme);
        if (town && theme === 'cellar' && front && face.south && random() < 0.6) pipe(batch, cx, 1.5, (z + d) * TILE + 0.05, w * TILE, false);
        if (town && theme === 'cellar' && front && face.east && random() < 0.6) pipe(batch, (x + w) * TILE + 0.05, 1.1, cz, d * TILE, true);
        if (front && face.south && this.cell(x, z + d) === 1 && random() < 0.1) candles(batch, cx + 0.6, 0, (z + d) * TILE + 0.15, 0.7, random);
      }
    }
  }

  private floor(batch: Batch, x: number, z: number, theme: Theme, random: Random): void {
    const row = FLOOR_ROW[theme];
    // Kitchen checks must stay in register, so only the odd worn one differs.
    const town = this.level.biome === 'town';
    const variant = town && theme === 'kitchen' ? (random() < 0.08 ? 3 : Math.floor(random() * 3)) : Math.floor(random() * 4);
    // Boards and flags have to run the same way from tile to tile.
    const turned = (town ? theme === 'kitchen' || theme === 'attic' : this.level.biome === 'gutter' || this.level.biome === 'web') ? 0 : Math.floor(random() * 4);
    const position: number[] = [], uv: number[] = [], colour: number[] = [];
    // Contact shading: a corner darkens when a wall touches it.
    const shade = (hx: number, hz: number) => {
      const touching = [[-1, -1], [0, -1], [-1, 0], [0, 0]].map(([dx, dz]) => this.cell(Math.floor((hx + dx! * 0.5) / 2 + 0.01), Math.floor((hz + dz! * 0.5) / 2 + 0.01)));
      return touching.includes(2) ? 0.56 : 1;
    };
    const turnUv = (u: number, v: number): [number, number] => {
      for (let i = 0; i < turned; i++) [u, v] = [v, 1 - u];
      return atlasUv(variant, row, u, v);
    };
    // Half-tile quads, so shading stays close to the walls. Half-tile coords h = 2 * tile.
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      for (const [di, dj] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) {
        const u = (i + di) / 2, v = (j + dj) / 2;
        position.push((x + u) * TILE, 0, (z + v) * TILE);
        uv.push(...turnUv(u, 1 - v));
        const k = shade(x * 2 + i + di, z * 2 + j + dj);
        colour.push(k, k, k * (k < 1 ? 1.08 : 1));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    batch.raw(g);
    this.skirt(batch, x * TILE, z * TILE, (x + 1) * TILE, (z + 1) * TILE, theme);
  }

  /** Cliff faces under south and east edges: a pale lip, then fading into the drop. */
  private skirt(batch: Batch, x0: number, z0: number, x1: number, z1: number, theme: Theme): void {
    const drop = (ax: number, az: number, bx: number, bz: number) => {
      const wood = this.level.biome === 'town' && theme === 'attic', { sky } = this.look;
      const lip = wood ? mix(PAL.wood, PAL.straw, 0.5) : this.look.lip;
      const earth = wood ? PAL.woodDark : this.look.earth;
      for (const [top, bottom, a, b] of [[0, -0.22, lip, mix(lip, earth, 0.4)], [-0.22, -1.6, earth, mix(earth, PAL.void, 0.5)], [-1.6, -6, mix(earth, PAL.void, 0.5), sky]] as const) {
        const g = new THREE.PlaneGeometry(1, 1);
        const p = g.getAttribute('position');
        const colours: number[] = [];
        const ca = new THREE.Color(a), cb = new THREE.Color(b);
        for (let i = 0; i < p.count; i++) {
          const right = p.getX(i) > 0, upper = p.getY(i) > 0;
          p.setXYZ(i, right ? bx : ax, upper ? top : bottom, right ? bz : az);
          const c = upper ? ca : cb;
          colours.push(c.r, c.g, c.b);
        }
        g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, ...atlasUv(7, 7, 0.5, 0.5));
        batch.raw(g.toNonIndexed());
        g.dispose();
      }
    };
    const tx = Math.floor(x0 / TILE), tz = Math.floor(z0 / TILE), w = Math.round((x1 - x0) / TILE), d = Math.round((z1 - z0) / TILE);
    for (let i = 0; i < w; i++) if (this.cell(tx + i, tz + d) === 0) drop(x0 + i * TILE, z1, x0 + (i + 1) * TILE, z1);
    for (let j = 0; j < d; j++) if (this.cell(tx + w, tz + j) === 0) drop(x1, z0 + (j + 1) * TILE, x1, z0 + j * TILE);
  }

  private dressing(batch: Batch): void {
    for (const p of this.level.props) {
      const r = rng(p.seed);
      if (p.kind === 'drift' && this.level.biome !== 'town') tuft(batch, this.level.biome, p.at.x, p.at.z, p.scale, r);
      else if (p.kind === 'laundry' && this.level.biome !== 'town') continue;
      else if (p.kind === 'clock') clock(batch, p.at.x, p.at.z, p.scale);
      else if (p.kind === 'fountain') fountain(batch, p.at.x, p.at.z, r);
      else if (p.kind === 'rug') rug(batch, p.at.x, p.at.z, p.facing);
      else scatter(batch, p.kind, p.at.x, p.at.z, p.facing, p.scale, r);
    }
    // Posts either side of every gate, so the slot reads before the bars come up.
    for (const gate of this.level.gates) {
      for (const side of [-1, 1]) {
        const x = gate.at.x + (gate.axis === 'x' ? side * (gate.width / 2 + 0.05) : 0);
        const z = gate.at.z + (gate.axis === 'z' ? side * (gate.width / 2 + 0.05) : 0);
        batch.solid(new THREE.BoxGeometry(0.36, 1.5, 0.36), PAL.iron, { at: [x, 0.75, z] }, 0.5);
        batch.solid(new THREE.SphereGeometry(0.24, 6, 4), PAL.brassDark, { at: [x, 1.66, z] });
      }
      batch.solid(new THREE.BoxGeometry(gate.axis === 'x' ? gate.width : 0.24, 0.03, gate.axis === 'z' ? gate.width : 0.24), PAL.smoke, { at: [gate.at.x, 0.012, gate.at.z] }, 0);
    }
  }

  /** Far below the ledges: the rest of the town, a few windows still burning. */
  private distance(batch: Batch, random: Random): void {
    const { cols, rows } = this.level;
    for (let z = -12; z < rows + 8; z += 3) for (let x = -12; x < cols + 8; x += 3) {
      if (random() < 0.45) continue;
      const cx = (x + random() * 1.5) * TILE, cz = (z + random() * 1.5) * TILE;
      const w = 2.5 + random() * 2.5, h = 2 + random() * 4, y = -17 + random() * 4;
      const { sky, earth, lip, below } = this.look;
      if (below !== 'houses') {
        const tone = mix(earth, sky, 0.35 + random() * 0.4);
        if (below === 'mounds') batch.solid(new THREE.IcosahedronGeometry(1, 0), tone, { at: [cx, y, cz], turn: [0, random() * 3, 0], scale: [w * 1.3, h, w * 1.3] }, 0.5);
        else batch.solid(new THREE.ConeGeometry(w * 0.55, h * 2.2, 5), tone, { at: [cx, y + h * 1.1, cz], turn: [0, random() * 3, 0] }, 0.5);
        // Something down there still has a light on.
        if (random() < 0.3) batch.glow(new THREE.OctahedronGeometry(0.28), mix(lip, sky, 0.25), { at: [cx + w * 0.4, y + h * (below === 'mounds' ? 0.95 : 1.1), cz + w * 0.5] });
        continue;
      }
      const body = mix(PAL.smoke, PAL.dusk, random() * 0.5);
      batch.solid(new THREE.BoxGeometry(w, h, w), body, { at: [cx, y + h / 2, cz] }, 0.5);
      batch.solid(new THREE.ConeGeometry(w * 0.78, 1.5, 4), mix(PAL.plum, body, 0.5), { at: [cx, y + h + 0.75, cz], turn: [0, Math.PI / 4, 0] });
      batch.solid(new THREE.ConeGeometry(w * 0.34, 0.66, 4), mix(PAL.ash, body, 0.5), { at: [cx, y + h + 1.2, cz], turn: [0, Math.PI / 4, 0] });
      if (random() < 0.5) batch.glow(new THREE.PlaneGeometry(0.45, 0.6), mix(PAL.ember, PAL.dusk, 0.25), { at: [cx + (random() - 0.5) * (w - 1), y + h * 0.6, cz + w / 2 + 0.03] });
      if (random() < 0.3) batch.glow(new THREE.PlaneGeometry(0.45, 0.6), mix(PAL.ember, PAL.dusk, 0.35), { at: [cx + w / 2 + 0.03, y + h * 0.5, cz], turn: [0, Math.PI / 2, 0] });
    }
  }

  private addLamp(at: Vec, windowParts: THREE.BufferGeometry[], random: Random): void {
    const iron = mix(PAL.iron, PAL.soot, 0.25);
    const lean = (random() < 0.5 ? -1 : 1) * 0.09;
    // A hatpin of a post with a crook, the lantern hanging from it.
    const post = build([
      part(new THREE.CylinderGeometry(0.34, 0.46, 0.24, 7), PAL.brassDark, { at: [0, 0.12, 0] }),
      part(new THREE.CylinderGeometry(0.09, 0.13, 1.7, 5), iron, { at: [-lean * 0.8, 1, 0], turn: [0, 0, lean] }),
      part(new THREE.CylinderGeometry(0.08, 0.09, 1.4, 5), iron, { at: [-lean, 2.45, 0], turn: [0, 0, -lean * 1.6] }),
      part(new THREE.BoxGeometry(0.8, 0.09, 0.09), iron, { at: [0.3, 3.1, 0] }),
      part(new THREE.ConeGeometry(0.25, 0.18, 6), PAL.brass, { at: [0.65, 3.08, 0] }),
      part(new THREE.CylinderGeometry(0.2, 0.16, 0.1, 6), PAL.brass, { at: [0.65, 2.34, 0] }),
    ], matte());
    post.position.set(at.x, 0, at.z);

    const glass = new THREE.MeshBasicMaterial({ color: 0x55617a });
    const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.68, 6), glass);
    flame.position.set(at.x + 0.65, 2.66, at.z);

    // The pool is cut from real floor, so no light hangs out over the drop.
    const R = 9;
    const position: number[] = [], colour: number[] = [];
    const warm = new THREE.Color(mix(PAL.ember, PAL.coal, 0.25));
    const step = 0.5;
    for (let z = at.z - R; z < at.z + R; z += step) for (let x = at.x - R; x < at.x + R; x += step) {
      const x0 = Math.floor(x / step) * step, z0 = Math.floor(z / step) * step;
      if (this.cell(Math.floor((x0 + 0.25) / TILE), Math.floor((z0 + 0.25) / TILE)) !== 1) continue;
      for (const [dx, dz] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) {
        const px = x0 + dx * step, pz = z0 + dz * step;
        const d = Math.hypot(px - at.x - 0.4, pz - at.z) / R;
        // Two soft steps, so the dither draws rings like a lantern's.
        const k = d > 1 ? 0 : (1 - d) * (1 - d) * 0.5 + (d < 0.4 ? 0.08 : 0);
        position.push(px, 0.035, pz);
        colour.push(warm.r * k, warm.g * k, warm.b * k);
      }
    }
    const poolGeo = new THREE.BufferGeometry();
    poolGeo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    poolGeo.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    const additive = { vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;
    const pool = new THREE.MeshBasicMaterial({ ...additive, opacity: 0, fog: false });
    const poolMesh = new THREE.Mesh(poolGeo, pool);

    const windows = new THREE.MeshBasicMaterial({ vertexColors: true, color: COLD.clone() });
    if (windowParts.length) this.group.add(new THREE.Mesh(merge(windowParts, true), windows));

    const haloGeo = new THREE.CircleGeometry(0.95, 12);
    const tint: number[] = [];
    for (let i = 0; i < haloGeo.getAttribute('position').count; i++) tint.push(...(i === 0 ? [warm.r, warm.g, warm.b] : [0, 0, 0]));
    haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial(additive));
    halo.position.copy(flame.position);
    // Face the fixed camera.
    halo.rotation.set(-0.79, Math.PI / 4, 0, 'YXZ');
    halo.visible = false;

    const sparks = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) sparks.set([(random() - 0.5) * 5, random() * 4, (random() - 0.5) * 5], i * 3);
    const embersGeo = new THREE.BufferGeometry();
    embersGeo.setAttribute('position', new THREE.BufferAttribute(sparks, 3));
    const embers = new THREE.Points(embersGeo, new THREE.PointsMaterial({ color: PAL.flame, size: 2, sizeAttenuation: false }));
    embers.position.set(at.x, 0, at.z);
    embers.visible = false;
    embers.frustumCulled = false;

    this.group.add(post, flame, poolMesh, halo, embers);
    this.lamps.push({ at: { x: at.x + 0.65, z: at.z }, glass, pool, windows, halo, embers, heat: 0 });
  }

  private addChest(chest: Chest): void {
    const grand = chest.tier === 'grand';
    const [w, h, d] = grand ? [1.5, 0.72, 1.05] : [1.05, 0.5, 0.72];
    const body = grand ? PAL.brass : PAL.rust;
    const trim = grand ? PAL.coal : PAL.paper;
    const material = matte();
    const base = build([
      part(new THREE.BoxGeometry(w, h, d), body, { at: [0, h / 2, 0] }, 0.45),
      part(new THREE.BoxGeometry(w + 0.04, h * 0.3, d + 0.04), trim, { at: [0, h * 0.45, 0] }),
      part(new THREE.BoxGeometry(w * 0.86, 0.04, d * 0.8), PAL.soot, { at: [0, h + 0.012, 0] }),
    ], material);
    const lid = new THREE.Group();
    lid.position.set(0, h + 0.03, -d / 2);
    lid.add(build([
      part(new THREE.BoxGeometry(w + 0.1, 0.2, d + 0.1), body, { at: [0, 0.1, d / 2] }),
      part(new THREE.BoxGeometry(w * 0.6, 0.08, d * 0.6), trim, { at: [0, 0.23, d / 2] }),
      part(new THREE.BoxGeometry(0.22, 0.26, 0.1), grand ? PAL.flame : PAL.brass, { at: [0, 0.02, d + 0.06] }),
    ], material));
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, d * 0.72), new THREE.MeshBasicMaterial({ color: PAL.flame }));
    inside.rotation.x = -Math.PI / 2;
    inside.position.y = h + 0.04;
    inside.visible = false;
    const root = new THREE.Group();
    root.add(base, lid, inside);
    root.position.set(chest.at.x, 0, chest.at.z);
    root.rotation.y = chest.facing;
    this.group.add(root);
    this.chests.push({ chest, lid, inside, open: 0, speed: 0 });
  }

  private addGates(): void {
    const material = matte();
    for (const gate of this.level.gates) {
      const parts: THREE.BufferGeometry[] = [];
      const n = Math.round(gate.width / 0.55);
      for (let i = 0; i < n; i++) {
        const x = -gate.width / 2 + (i + 0.5) * (gate.width / n);
        parts.push(
          part(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 4), PAL.iron, { at: [x, 0.75, 0] }, 0.4),
          part(new THREE.ConeGeometry(0.14, 0.3, 4), mix(PAL.tin, PAL.iron, 0.4), { at: [x, 1.63, 0] }),
        );
      }
      for (const y of [0.4, 1.25]) parts.push(part(new THREE.BoxGeometry(gate.width, 0.1, 0.1), PAL.brassDark, { at: [0, y, 0] }));
      const bars = build(parts, material);
      bars.position.set(gate.at.x, 0, gate.at.z);
      bars.rotation.y = gate.axis === 'x' ? 0 : Math.PI / 2;
      bars.visible = false;
      this.group.add(bars);
      this.gates.push({ id: gate.id, bars, rise: 0, speed: 0 });
    }
  }

  private addPots(random: Random): THREE.InstancedMesh {
    const looks = [
      [ // flowerpot
        part(new THREE.CylinderGeometry(0.36, 0.25, 0.62, 7), PAL.copper, { at: [0, 0.31, 0] }, 0.4),
        part(new THREE.CylinderGeometry(0.43, 0.43, 0.15, 7), mix(PAL.copper, PAL.paper, 0.2), { at: [0, 0.66, 0] }, 0.1),
        part(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 7), PAL.soot, { at: [0, 0.74, 0] }),
      ],
      [ // ginger jar
        part(new THREE.SphereGeometry(0.39, 8, 5), mix(PAL.chinaBlue, PAL.china, 0.15), { at: [0, 0.35, 0] }, 0.45),
        part(new THREE.CylinderGeometry(0.2, 0.24, 0.18, 8), PAL.china, { at: [0, 0.74, 0] }, 0.1),
        part(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 8), PAL.china, { at: [0, 0.4, 0] }, 0),
      ],
      [ // tin can
        part(new THREE.CylinderGeometry(0.31, 0.31, 0.76, 8), PAL.tin, { at: [0, 0.38, 0] }, 0.4),
        part(new THREE.CylinderGeometry(0.325, 0.325, 0.36, 8), PAL.rose, { at: [0, 0.38, 0] }, 0.2),
        part(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 8), PAL.iron, { at: [0, 0.775, 0] }),
      ],
    ];
    const material = matte();
    const counts = [0, 0, 0];
    for (const pot of this.level.pots) counts[pot.look]!++;
    looks.forEach((parts, look) => {
      const source = build(parts, material);
      const mesh = new THREE.InstancedMesh(source.geometry, material, Math.max(1, counts[look]!));
      mesh.count = counts[look]!;
      mesh.frustumCulled = false;
      this.pots.push(mesh);
      this.group.add(mesh);
    });
    const used = [0, 0, 0];
    const m = new THREE.Matrix4();
    for (const pot of this.level.pots) {
      const mesh = this.pots[pot.look]!, index = used[pot.look]!++;
      m.makeRotationY(random() * 6.3).setPosition(pot.at.x, 0, pot.at.z);
      mesh.setMatrixAt(index, m);
      this.potSlot[pot.id] = { mesh, index };
    }
    const shard = part(new THREE.TetrahedronGeometry(0.19), 0xffffff, {}, 0.2);
    shard.computeVertexNormals();
    const shards = new THREE.InstancedMesh(shard, matte(), Math.max(1, this.level.pots.length * 6));
    shards.count = 0;
    shards.frustumCulled = false;
    this.group.add(shards);
    return shards;
  }

  private shatter(id: number): void {
    const pot = this.level.pots[id], slot = this.potSlot[id];
    if (!pot || !slot) return;
    slot.mesh.setMatrixAt(slot.index, new THREE.Matrix4().makeScale(0, 0, 0));
    slot.mesh.instanceMatrix.needsUpdate = true;
    const colour = new THREE.Color([PAL.copper, mix(PAL.chinaBlue, PAL.china, 0.4), PAL.tin][pot.look]);
    const random = rng(id * 977 + this.level.seed);
    const object = new THREE.Object3D();
    for (let i = 0; i < 6; i++) {
      const a = random() * 6.3, r = 0.12 + random() * 0.55;
      object.position.set(pot.at.x + Math.sin(a) * r, 0.05, pot.at.z + Math.cos(a) * r);
      object.rotation.set(random() * 3, random() * 3, random() * 3);
      object.scale.set(0.8 + random(), 0.4, 0.8 + random() * 0.6);
      object.updateMatrix();
      this.shards.setMatrixAt(this.shardCount, object.matrix);
      this.shards.setColorAt(this.shardCount++, colour);
    }
    this.shards.count = this.shardCount;
    this.shards.instanceMatrix.needsUpdate = true;
    this.shards.instanceColor!.needsUpdate = true;
  }

  update(view: GameView, camera: Vec, dt: number, time: number, calm: boolean): void {
    // On the first frame, and after a reload of state, snap rather than animate.
    const snap = this.first;
    this.first = false;
    for (const id of view.brokenPots) if (!this.broken.has(id)) { this.broken.add(id); this.shatter(id); }

    this.lampLights.length = 0;
    this.lamps.forEach((lamp, i) => {
      const lit = view.litLamps.has(i);
      lamp.heat = snap ? Number(lit) : ease(lamp.heat, Number(lit), dt, 0.35);
      if (lit) this.lampLights.push(lamp.at);
      const flicker = calm ? 1 : 1 + Math.sin(time * 9 + i * 2) * 0.05 + Math.sin(time * 23 + i) * 0.03;
      // A flare as it catches, then it settles.
      const flare = lit && !calm ? lamp.heat * (1 - lamp.heat) * 1.6 : 0;
      lamp.glass.color.set(0x55617a).lerp(new THREE.Color(PAL.flame), lamp.heat);
      lamp.pool.opacity = lamp.heat * (flicker + flare);
      lamp.windows.color.copy(COLD).lerp(WHITE, lamp.heat);
      lamp.halo.visible = lamp.embers.visible = lamp.heat > 0.02;
      lamp.halo.scale.setScalar(lamp.heat * (flicker + flare));
      if (!lamp.embers.visible || Math.hypot(lamp.at.x - camera.x, lamp.at.z - camera.z) > 30) return;
      if (calm) return;
      const p = lamp.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k) + dt * (0.35 + (k % 5) * 0.09);
        p.setXYZ(k, p.getX(k) + Math.sin(time * 1.7 + k) * dt * 0.2, y > 4.2 ? 0.2 : y, p.getZ(k));
      }
      p.needsUpdate = true;
    });

    for (const c of this.chests) {
      const goal = view.openChests.has(c.chest.id) ? 1 : 0;
      if (snap || calm) { c.open = goal; c.speed = 0; } else {
        // Underdamped, so the lid bangs open and rocks.
        for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120);
          c.speed += ((goal - c.open) * 190 - c.speed * 13) * h;
          c.open += c.speed * h;
        }
      }
      c.lid.rotation.x = -1.85 * c.open;
      c.inside.visible = c.open > 0.25;
    }

    for (const g of this.gates) {
      const shut = view.shutGates.has(g.id);
      if (snap || calm) g.rise = Number(shut);
      else if (shut) {
        for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120);
          g.speed += ((1 - g.rise) * 260 - g.speed * 18) * h;
          g.rise += g.speed * h;
        }
      } else {
        // Falls under its own weight.
        g.speed -= dt * 9;
        g.rise = Math.max(0, g.rise + g.speed * dt);
        if (g.rise === 0) g.speed = 0;
      }
      g.bars.visible = g.rise > 0.02;
      g.bars.position.y = (g.rise - 1) * 1.8;
    }
  }

  dispose(): void {
    for (const mesh of this.pots) mesh.dispose();
    this.shards.dispose();
    dispose(this.group);
    this.group.clear();
  }
}
