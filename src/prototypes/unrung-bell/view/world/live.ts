/** Scenery that changes: brazier shrines, pickups, boss gates, dropped embers and the great bell. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bell } from '../../sim/level';
import { addLamp, dropLamp } from '../ink';
import type { AreaId, GameEvent, GameView, Level } from '../../types';
import { Builder, clock, sight, type Kit } from './kit';

const BRONZE = 0xc8802c, BRONZE_DEEP = 0x8a4a1e, GOLD = 0xffc044, OBSIDIAN = 0x34204a, STONE = 0x5a4a78;
/** Each region's colour: the gate's mist and chains, and the fire on its posts. */
const REGION: Record<AreaId, { mist: number; light: number }> = {
  grove: { mist: 0x1c2a5a, light: 0x3cf0a0 },
  stairs: { mist: 0x7a2410, light: 0xff8a1c },
  temple: { mist: 0x6a1e68, light: 0xff74c8 },
  lake: { mist: 0x3a1a78, light: 0xb878ff },
};

interface Placed { group: THREE.Group; x: number; z: number }
interface Shrine extends Placed { id: number; lit: THREE.Group; unlit: THREE.Object3D; hand: THREE.Object3D; flame: THREE.Object3D }
interface Gate extends Placed { id: string; veil: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; k: number }

/** A colour brighter than white can be, so it blooms. */
const hot = (hex: number, by = 1.5): THREE.Color => new THREE.Color(hex).multiplyScalar(by);

/** A teardrop of fire with `tongues` ridges that twist as they rise. */
function flameShape(radius: number, height: number, tongues: number): THREE.BufferGeometry {
  const profile = [[0, 0], [0.72, 0.06], [1, 0.22], [0.84, 0.42], [0.52, 0.62], [0.26, 0.8], [0, 1]].map(([r, y]) => new THREE.Vector2(r! * radius, y! * height));
  const g = new THREE.LatheGeometry(profile, tongues * 4);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = y / height;
    const a = Math.atan2(x, z), r = Math.hypot(x, z);
    const ridge = 1 + 0.55 * k * Math.max(0, Math.sin(a * tongues)) - 0.18 * k;
    const turn = a + k * 1.5;
    p.setXYZ(i, Math.sin(turn) * r * ridge, y + height * 0.28 * k * Math.max(0, Math.sin(a * tongues)) * (1 - k), Math.cos(turn) * r * ridge);
  }
  return g;
}

/** A Greek key round a drum: small raised bars on a circle of radius `r` at height `y`. */
function meander(b: Builder, r: number, y: number, h: number, count: number, color: THREE.ColorRepresentation): void {
  const step = (Math.PI * 2 * r) / count, w = h * 0.16;
  // One unit of the key: [along, up, long, tall] as fractions of the cell.
  const bars = [[0, -0.5, 0.9, 0], [-0.45, 0, 0, 1], [0, 0.5, 0.9, 0], [0.45, 0.2, 0, 0.6], [0.18, -0.1, 0.55, 0], [-0.1, 0.1, 0, 0.4]] as const;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    for (const [u, v, long, tall] of bars) {
      const at = a + (u * step * 0.85) / r;
      b.box('plain', color, long * step * 0.85 + w, tall * h + w, w * 1.4, { x: Math.sin(at) * r, y: y + v * h, z: Math.cos(at) * r, ry: at });
    }
  }
}

export class Live {
  readonly group = new THREE.Group();
  private shrines: Shrine[] = [];
  private pickups: (Placed & { id: string; float: THREE.Group })[] = [];
  private gates: Gate[] = [];
  private remains = new THREE.Group();
  private bell = new THREE.Group();
  private bellHung = false;
  private ringing = 0;
  /** Seconds since it was rung, and the rings of sound going out over the water. */
  private rung = 0;
  private waves: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private atLake = false;
  private light = addLamp(0, 0, 0, 0xff9a30, 9, 0);

  constructor(level: Level, kit: Kit, calm: boolean) {
    const built = (make: (b: Builder) => void): THREE.Group => {
      const b = new Builder(), g = new THREE.Group();
      make(b);
      b.build(kit, g);
      return g;
    };
    // A shaft of light: bright down its middle, soft at the sides, gone at the top and up close.
    const shine = (color: number, opacity = 0.75): THREE.ShaderMaterial => kit.own(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `varying float vUp, vSide, vNear;
        void main() {
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          vSide = abs(dot(n, normalize(seen.xyz)));
          vUp = uv.y;
          vNear = length((modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0)).xz);
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vUp, vSide, vNear;
        void main() {
          float a = uOpacity * vSide * vSide * (1.0 - vUp) * smoothstep(3.0, 14.0, vNear);
          gl_FragColor = vec4(uColor, a);
          #include <colorspace_fragment>
        }`,
    }));

    this.buildShrines(level, kit, built, shine(0xff8a20, 0.5), shine(0xffd878, 0.9));

    // A ring on the ground and a thin shaft of light that fades out overhead.
    const halo = kit.own(mergeGeometries([
      new THREE.RingGeometry(0.42, 0.5, 32).rotateX(-Math.PI / 2).translate(0, 0.04, 0),
      new THREE.RingGeometry(0.29, 0.33, 6).rotateX(-Math.PI / 2).translate(0, 0.045, 0),
    ]));
    const shaft = kit.own(new THREE.CylinderGeometry(0.06, 0.14, 3.2, 12, 1, true).translate(0, 1.8, 0));
    const flat = (color: number): THREE.Material => kit.own(new THREE.MeshBasicMaterial({ color: hot(color, 1.2), side: THREE.DoubleSide }));
    const shard = (b: Builder, color: THREE.ColorRepresentation, r: number, tall: number, x: number, y: number, z: number, lean: number): void => {
      b.add('glow', new THREE.OctahedronGeometry(r, 0).scale(0.7, tall, 0.7), color, { x, y, z, rz: lean, ry: x * 9 });
    };
    const looks = {
      // A cluster of faceted ember splinters, each facet its own shade.
      embers: {
        glow: shine(0xff7a20), ring: flat(0xff7a20),
        shape: built((b) => {
          shard(b, hot(0xffa028, 1.6), 0.15, 1.8, 0, 0.66, 0, 0);
          for (let i = 0; i < 6; i++) {
            const a = i * 1.05, d = 0.2 + (i % 2) * 0.07;
            shard(b, i % 2 ? hot(0xff5a0e, 1.3) : hot(0xd83410, 1.2), 0.08 - (i % 3) * 0.012, 2, Math.sin(a) * d, 0.46 + (i % 3) * 0.14, Math.cos(a) * d, Math.sin(a) * 0.5);
          }
        }),
      },
      // A sealed scroll: gilt vellum on bronze rods, closed with a wax seal.
      note: {
        glow: shine(0xb890ff), ring: flat(0xb890ff),
        shape: built((b) => {
          const tilt = { y: 0.66, rz: 0.35 };
          const along = (d: number) => ({ x: -Math.sin(tilt.rz) * d, y: tilt.y + Math.cos(tilt.rz) * d, rz: tilt.rz });
          b.cyl('glow', 0xf0b850, 0.12, 0.12, 0.52, 14, tilt);
          for (const s of [-1, 1]) {
            b.cyl('plain', BRONZE, 0.145, 0.145, 0.05, 14, along(s * 0.27));
            b.cyl('plain', BRONZE_DEEP, 0.045, 0.045, 0.14, 8, along(s * 0.35));
            b.ball('plain', GOLD, 0.065, 1, along(s * 0.42));
          }
          b.cyl('plain', 0x8a1c3c, 0.128, 0.128, 0.09, 14, tilt);
          b.cyl('plain', 0xb8283c, 0.07, 0.07, 0.05, 8, { ...tilt, rx: Math.PI / 2, z: 0.13 });
          b.box('glow', hot(0xffd060, 1.3), 0.035, 0.035, 0.02, { ...tilt, z: 0.16, rz: Math.PI / 4 });
        }),
      },
      // A relic: a bronze reliquary orb in a cage of rings, over a fluted stand.
      tool: {
        glow: shine(0xffc040), ring: flat(0xffc040),
        shape: built((b) => {
          b.cyl('plain', STONE, 0.3, 0.36, 0.12, 8, { y: 0.06 });
          b.cyl('plain', STONE, 0.17, 0.22, 0.36, 10, { y: 0.3 });
          b.cyl('plain', BRONZE, 0.28, 0.18, 0.1, 10, { y: 0.53 });
          b.ball('glow', hot(0xffb428, 1.7), 0.15, 1, { y: 0.96 });
          for (const [rx, ry] of [[0, 0], [0, Math.PI / 2], [Math.PI / 2, 0]] as const) b.add('plain', new THREE.TorusGeometry(0.22, 0.026, 6, 20), BRONZE, { y: 0.96, rx, ry });
          for (const s of [-1, 1]) b.add('plain', new THREE.ConeGeometry(0.05, 0.24, 6), GOLD, { y: 0.96 + s * 0.33, rz: s < 0 ? Math.PI : 0 });
        }),
      },
    };
    for (const p of level.pickups) {
      const group = new THREE.Group(), float = new THREE.Group(), look = looks[p.kind];
      group.position.set(p.x, level.height(p.x, p.z), p.z);
      float.add(look.shape.clone(), new THREE.Mesh(halo, look.ring), new THREE.Mesh(shaft, look.glow));
      group.add(float);
      this.group.add(group);
      this.pickups.push({ id: p.id, group, float, x: p.x, z: p.z });
    }

    this.buildGates(level, kit, built, calm);

    // Dropped embers: the same splinters, larger, over a ring of fire on the ground.
    const heap = looks.embers.shape.clone();
    heap.scale.setScalar(1.3);
    const pool = new THREE.Mesh(
      kit.own(mergeGeometries([new THREE.RingGeometry(0.52, 0.62, 32), new THREE.RingGeometry(0.34, 0.42, 7)]).rotateX(-Math.PI / 2).translate(0, 0.05, 0)),
      kit.own(new THREE.MeshBasicMaterial({ color: hot(0xff6a10, 1.4) })),
    );
    this.remains.add(heap, pool, new THREE.Mesh(shaft, looks.embers.glow));
    this.remains.visible = false;

    this.buildBell(level, kit, built);
    this.group.add(this.remains, this.bell);
  }

  /** A bronze brazier-altar with a small hand bell on a crook beside it. */
  private buildShrines(level: Level, kit: Kit, built: (make: (b: Builder) => void) => THREE.Group, haze: THREE.Material, core: THREE.Material): void {
    const body = built((b) => {
      b.cyl('concrete', STONE, 0.56, 0.62, 0.14, 8, { y: 0.07, ground: 0 });
      b.cyl('concrete', 0x6e5a90, 0.44, 0.48, 0.14, 8, { y: 0.2 });
      // Three clawed legs splaying from a waisted stem.
      b.cyl('plain', BRONZE_DEEP, 0.09, 0.15, 0.62, 8, { y: 0.56 });
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + 0.5, s = Math.sin(a), c = Math.cos(a);
        b.cyl('plain', BRONZE, 0.035, 0.07, 0.56, 6, { x: s * 0.27, y: 0.52, z: c * 0.27, ry: a, rx: -0.28 });
        b.add('plain', new THREE.ConeGeometry(0.09, 0.2, 4), BRONZE, { x: s * 0.36, y: 0.33, z: c * 0.36, ry: a, rx: 2.5 });
        b.cyl('plain', BRONZE, 0.035, 0.035, 0.3, 6, { x: s * 0.36, y: 0.92, z: c * 0.36, ry: a, rx: 0.75 });
      }
      b.add('plain', new THREE.LatheGeometry([[0.12, 0.8], [0.34, 0.86], [0.5, 0.98], [0.56, 1.1], [0.6, 1.14], [0.52, 1.14], [0.44, 1.06], [0, 1.04]].map(([r, y]) => new THREE.Vector2(r!, y!)), 20), BRONZE);
      meander(b, 0.535, 1.045, 0.075, 14, GOLD);
      b.add('plain', new THREE.TorusGeometry(0.575, 0.028, 5, 24), GOLD, { y: 1.14, rx: Math.PI / 2 });
      // The crook: a fluted post, a curl of bronze and a spike.
      b.cyl('plain', BRONZE_DEEP, 0.035, 0.055, 1.9, 6, { x: 0.78, y: 0.95 });
      b.add('plain', new THREE.TorusGeometry(0.22, 0.032, 6, 14, Math.PI), BRONZE, { x: 0.56, y: 1.9 });
      b.add('plain', new THREE.ConeGeometry(0.055, 0.22, 4), GOLD, { x: 0.78, y: 2.07 });
      b.ball('plain', GOLD, 0.055, 0, { x: 0.78, y: 1.92 });
    });
    const handShape = built((b) => {
      b.cyl('plain', 0x2a1620, 0.012, 0.012, 0.24, 5, { y: -0.12 });
      b.add('plain', new THREE.LatheGeometry([[0.17, -0.5], [0.13, -0.45], [0.11, -0.34], [0.075, -0.26], [0, -0.23]].map(([r, y]) => new THREE.Vector2(r!, y!)), 14), BRONZE);
      b.add('plain', new THREE.TorusGeometry(0.165, 0.018, 5, 18), GOLD, { y: -0.49, rx: Math.PI / 2 });
      b.ball('plain', BRONZE_DEEP, 0.035, 0, { y: -0.52 });
    });
    const embers = built((b) => {
      b.cyl('glow', hot(0xff7010, 1.5), 0.42, 0.42, 0.03, 16, { y: 1.07 });
      for (let i = 0; i < 7; i++) b.ball('glow', hot(0xffa828, 1.5), 0.06, 0, { x: Math.sin(i * 2.4) * (0.1 + i * 0.04), y: 1.09, z: Math.cos(i * 2.4) * (0.1 + i * 0.04) });
    });
    const cold = built((b) => {
      b.cyl('plain', 0x241a30, 0.44, 0.44, 0.03, 16, { y: 1.06 });
      for (let i = 0; i < 6; i++) b.ball('plain', 0x4a3c58, 0.09, 0, { x: Math.sin(i * 2.4) * (0.08 + i * 0.05), y: 1.08, z: Math.cos(i * 2.4) * (0.08 + i * 0.05), sy: 0.6 });
    });
    // Fire in three layers. The outer two show only their far wall, so the hot heart reads through them.
    const layers = ([[0.4, 1.15, 5, 0xc82c08, 1.1, THREE.BackSide], [0.29, 0.82, 4, 0xff7a0c, 1.3, THREE.BackSide], [0.15, 0.5, 3, 0xffd860, 1.7, THREE.FrontSide]] as const).map(([r, h, n, color, by, side]) => ({
      shape: kit.own(flameShape(r, h, n)), material: kit.own(new THREE.MeshBasicMaterial({ color: hot(color, by), side })),
    }));
    const column = kit.own(new THREE.CylinderGeometry(0.55, 0.3, 11, 10, 1, true).translate(0, 7.6, 0));
    const thread = kit.own(new THREE.CylinderGeometry(0.03, 0.09, 11, 6, 1, true).translate(0, 7.6, 0));
    for (const s of level.shrines) {
      const group = new THREE.Group();
      group.position.set(s.x, level.height(s.x, s.z), s.z);
      group.rotation.y = s.yaw;
      const lit = new THREE.Group(), hand = handShape.clone(), unlit = cold.clone(), flame = new THREE.Group();
      hand.position.set(0.34, 1.9, 0);
      flame.position.y = 1.05;
      for (const layer of layers) flame.add(new THREE.Mesh(layer.shape, layer.material));
      // A column of light tall enough to see from the last bend.
      for (const [shape, material] of [[column, haze], [thread, core]] as const) {
        const shaft = new THREE.Mesh(shape, material);
        shaft.renderOrder = 3;
        lit.add(shaft);
      }
      lit.add(embers.clone(), flame);
      group.add(body.clone(), lit, unlit, hand);
      this.group.add(group);
      this.shrines.push({ id: s.id, group, x: s.x, z: s.z, lit, unlit, hand, flame });
    }
  }

  /** Obsidian and bronze posts, and between them a wall of mist crossed by chains of light. */
  private buildGates(level: Level, kit: Kit, built: (make: (b: Builder) => void) => THREE.Group, calm: boolean): void {
    const posts = new Map<AreaId, THREE.Group>();
    const wall = kit.own(new THREE.PlaneGeometry(8.6, 5.8, 1, 1).translate(0, 2.8, 0));
    for (const spec of level.gates) {
      const area = level.area(spec.x, spec.z), look = REGION[area];
      let shape = posts.get(area);
      if (!shape) posts.set(area, (shape = built((b) => {
        for (const side of [-4.55, 4.55]) {
          b.cyl('concrete', OBSIDIAN, 0.52, 0.62, 0.45, 6, { x: side, y: 0.22, ground: 0 });
          b.cyl('concrete', OBSIDIAN, 0.28, 0.44, 4.7, 6, { x: side, y: 2.75 });
          for (const [y, r] of [[0.55, 0.47], [2.6, 0.385], [4.8, 0.32]] as const) b.cyl('plain', BRONZE, r, r, 0.16, 6, { x: side, y });
          b.cyl('plain', BRONZE_DEEP, 0.5, 0.3, 0.34, 6, { x: side, y: 5.26 });
          b.cyl('plain', GOLD, 0.54, 0.54, 0.07, 6, { x: side, y: 5.46 });
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2 + 0.78;
            b.add('plain', new THREE.ConeGeometry(0.07, 0.55, 4), BRONZE, { x: side + Math.sin(a) * 0.48, y: 5.72, z: Math.cos(a) * 0.48, ry: a, rx: 0.25 });
          }
          b.add('glow', new THREE.OctahedronGeometry(0.24, 0).scale(0.8, 1.9, 0.8), hot(look.light, 1.6), { x: side, y: 5.85 });
          for (const z of [-0.4, 0.4]) b.add('glow', new THREE.OctahedronGeometry(0.1, 0).scale(0.7, 2.4, 0.5), hot(look.light, 1.3), { x: side, y: 1.7, z });
        }
      })));
      // Writes depth, so the ink lines of things beyond it don't show on top.
      const material = kit.own(new THREE.ShaderMaterial({
        uniforms: { uClock: calm ? { value: 0 } : clock, uShut: { value: 0 }, uSight: sight, uMist: { value: new THREE.Color(look.mist) }, uLight: { value: new THREE.Color(look.light) } },
        transparent: true, side: THREE.DoubleSide,
        vertexShader: `uniform vec3 uSight; varying vec2 vAt; varying vec3 vWorld; varying float vBehind;
          void main() {
            vAt = position.xy;
            vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
            // Whether the camera and she are on different sides of the wall.
            vec3 n = modelMatrix[2].xyz, at = modelMatrix[3].xyz;
            vBehind = step(dot(cameraPosition - at, n) * dot(uSight - at, n), 0.0);
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `uniform float uClock, uShut; uniform vec3 uSight, uMist, uLight; varying vec2 vAt; varying vec3 vWorld; varying float vBehind;
          float flow(vec2 p) {
            return sin(p.x * 1.7 + sin(p.y * 1.1 - uClock * 0.9) * 1.6) + sin(p.x * 3.3 - p.y * 0.8 + uClock * 0.5) * 0.6 + sin(p.y * 2.6 - uClock * 1.7 + sin(p.x * 2.1)) * 0.5;
          }
          // Links turned face on and edge on by turns, along a line through \`a\` going \`dir\`.
          float chain(vec2 a, vec2 dir) {
            vec2 q = vAt - a;
            float s = dot(q, dir) - uClock * 0.12, d = dot(q, vec2(-dir.y, dir.x)) + sin(s * 1.4) * 0.05;
            float i = floor(s / 0.42), u = s - (i + 0.5) * 0.42;
            if (mod(i, 2.0) < 0.5) return abs(length(vec2(u / 0.27, d / 0.17)) - 0.8) * 0.17 - 0.035;
            return max(abs(d) - 0.04, abs(u) - 0.25);
          }
          void main() {
            // It rises out of the ground as the gate shuts, with a ragged, licking top.
            float top = (4.9 + 0.45 * flow(vec2(vAt.x * 1.6, uClock * 0.4))) * uShut;
            if (vAt.y > top) discard;
            float f = flow(vAt);
            vec3 c = uMist * (f > 0.9 ? 1.1 : f > 0.1 ? 0.55 : f > -0.8 ? 0.28 : 0.12);
            if (abs(f - 0.9) < 0.07) c = uLight * 0.8;
            // A hard band of light down each side, so it reads against any sky.
            float side = 4.3 - abs(vAt.x);
            if (side < 0.34) c = side < 0.2 ? uLight * 1.2 : vec3(0.004, 0.002, 0.008);
            if (top - vAt.y < 0.2) c = uLight * 1.1;
            float link = min(chain(vec2(0.0, 2.3), normalize(vec2(8.0, 3.6))), chain(vec2(0.0, 2.3), normalize(vec2(8.0, -3.6))));
            if (link < 0.07) c = link < 0.0 ? mix(uLight, vec3(1.0), 0.45) * 1.5 : vec3(0.004, 0.002, 0.008);
            float alpha = 0.97;
            // Seen from outside with her within, only thin edges are left, so a gate never hides the fight.
            if (vBehind > 0.5) {
              if (side > 0.2) discard;
              alpha = 0.55;
            }
            gl_FragColor = vec4(c, alpha);
            #include <colorspace_fragment>
          }`,
      }));
      const mesh = new THREE.Mesh(wall, material);
      const group = new THREE.Group();
      group.position.set(spec.x, level.height(spec.x, spec.z), spec.z);
      group.rotation.y = spec.yaw;
      group.add(shape.clone(), mesh);
      this.group.add(group);
      this.gates.push({ id: spec.id, group, veil: mesh, k: 0, x: spec.x, z: spec.z });
    }
  }

  private buildBell(level: Level, kit: Kit, built: (make: (b: Builder) => void) => THREE.Group): void {
    this.bell.add(built((b) => {
      const lathe = (points: readonly (readonly [number, number])[], color: number) => b.add('plain', new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 40), color);
      lathe([[1.42, -3.36], [1.52, -3.24], [1.46, -3.12], [1.3, -2.9], [1.16, -2.4], [1.04, -1.6], [0.96, -1.1], [0.82, -0.76], [0.56, -0.56], [0.24, -0.48], [0, -0.46]], BRONZE);
      for (const [y, r, thick] of [[-3.25, 1.51, 0.09], [-2.92, 1.33, 0.045], [-2.32, 1.165, 0.04], [-1.68, 1.065, 0.04], [-1.04, 0.955, 0.055]] as const)
        b.add('plain', new THREE.TorusGeometry(r, thick, 6, 40), GOLD, { y, rx: Math.PI / 2 });
      meander(b, 1.25, -2.62, 0.34, 16, GOLD);
      meander(b, 1.075, -1.37, 0.26, 16, GOLD);
      // Studs between the bands.
      for (let i = 0; i < 12; i++) for (const [y, r] of [[-2.08, 1.13], [-1.88, 1.1]] as const) {
        const a = (i / 12) * Math.PI * 2 + (y < -2 ? 0 : 0.26);
        b.ball('plain', GOLD, 0.065, 0, { x: Math.sin(a) * r, y, z: Math.cos(a) * r });
      }
      // The crown it hangs by.
      for (let i = 0; i < 3; i++) b.add('plain', new THREE.TorusGeometry(0.24, 0.055, 6, 14, Math.PI), BRONZE_DEEP, { y: -0.5, ry: (i * Math.PI) / 3 });
      b.cyl('plain', BRONZE_DEEP, 0.09, 0.09, 0.6, 8, { y: 0 });
      b.cyl('plain', 0x3a1c14, 0.06, 0.06, 2.3, 6, { y: -2.1 });
      b.ball('plain', BRONZE_DEEP, 0.26, 1, { y: -3.3 });
    }));
    this.bell.position.set(bell.x, level.height(bell.x, bell.z) + 5.9, bell.z);
    this.bell.visible = false;
    // Each stroke goes out as a hard gold ring with two finer ones behind it.
    const hoop = kit.own(mergeGeometries([new THREE.RingGeometry(0.975, 1, 96), new THREE.RingGeometry(0.945, 0.953, 96), new THREE.RingGeometry(0.91, 0.914, 96)]).rotateX(-Math.PI / 2));
    for (let i = 0; i < 5; i++) {
      const wave = new THREE.Mesh(hoop, kit.own(new THREE.MeshBasicMaterial({ color: hot(0xffc858, 1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
      wave.position.set(bell.x, level.height(bell.x, bell.z) + 0.12, bell.z);
      wave.visible = false;
      this.waves.push(wave);
      this.group.add(wave);
    }
  }

  handle(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'boss' && e.stage === 'beaten' && this.atLake) this.bellHung = true;
      if (e.type === 'won') { this.bellHung = true; this.ringing = 9; }
    }
  }
  update(view: GameView, dt: number, time: number, reach: number, calm: boolean): void {
    const z = view.hero.pos.z;
    this.atLake = z > 440;
    const near = (p: Placed): boolean => Math.abs(p.z - z) < reach;
    let glow: Shrine | null = null, best = 20;
    for (const s of this.shrines) {
      s.group.visible = near(s);
      const lit = view.litShrines.has(s.id);
      s.lit.visible = lit;
      s.unlit.visible = !lit;
      s.hand.rotation.z = calm ? 0 : Math.sin(time * 1.3 + s.id) * 0.07;
      if (!calm) {
        s.flame.scale.set(1, 1 + 0.1 * Math.sin(time * 9 + s.id) + 0.06 * Math.sin(time * 23), 1);
        s.flame.rotation.y = -time * 2.2;
      }
      const d = Math.hypot(s.x - view.hero.pos.x, s.z - z);
      if (lit && d < best) { best = d; glow = s; }
    }
    this.light.power = glow ? 1 : 0;
    if (glow) this.light.at.set(glow.x, glow.group.position.y + 1.8, glow.z);
    for (const p of this.pickups) {
      p.group.visible = !view.taken.has(p.id) && near(p);
      if (!calm) { p.float.rotation.y = time * 0.7; p.float.position.y = Math.sin(time * 1.6 + p.x) * 0.07; }
    }
    for (const g of this.gates) {
      g.group.visible = near(g);
      g.k = Math.max(0, Math.min(1, g.k + (view.shut.has(g.id) ? dt * 2.5 : -dt * 1.2)));
      g.veil.visible = g.k > 0.001;
      g.veil.material.uniforms.uShut!.value = g.k;
    }
    this.remains.visible = !!view.remains;
    if (view.remains) {
      this.remains.position.copy(view.remains.pos);
      if (!calm) this.remains.rotation.y = time;
    }
    // Hung once the Bell-Eater is gone; a reload learns it from the prompt or the corpse.
    if (view.prompt?.kind === 'bell' || view.foes.some((f) => f.kind === 'belleater' && f.state === 'dead')) this.bellHung = true;
    this.bell.visible = this.bellHung;
    this.ringing = Math.max(0, this.ringing - dt);
    this.rung = view.mode === 'won' ? this.rung + dt : 0;
    this.bell.rotation.x = calm ? 0 : Math.sin(this.rung * 3.4) * 0.34 * Math.min(1, this.ringing / 4);
    // One ring a stroke, each still travelling when the next leaves.
    this.waves.forEach((wave, i) => {
      const t = (this.rung - 0.45 - i * 1.15) / 3.6;
      wave.visible = view.mode === 'won' && t > 0 && t < 1;
      if (!wave.visible) return;
      wave.scale.setScalar(1.5 + (calm ? 0.35 : t) * 75);
      wave.material.opacity = 0.85 * (1 - t);
    });
  }

  dispose(): void {
    dropLamp(this.light);
  }
}
