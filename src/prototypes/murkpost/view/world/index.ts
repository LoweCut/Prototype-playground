/** One room of the buried railway, rebuilt whenever Blot walks into another. */
import * as THREE from 'three';
import type { RoomKind } from '../../types';
import { Build, freeHalo, rng } from './kit';
import { dress, MOODS, type Moving } from './districts';
import { furnish, type Props } from './props';
import { weather, type Weather } from './particles';

const WEATHER: readonly Weather[] = [
  { count: 430, color: 0xf2fbff, size: 0.045, min: [-7, 0, -5], max: [9, 6, 2.5], rise: -0.45, sway: 0.35, opacity: 0.9 },
  { count: 170, color: 0xe4f0a0, size: 0.032, min: [-7, 0, -3.2], max: [9, 5, 2], rise: 0.07, sway: 0.6, opacity: 0.8 },
  { count: 190, color: 0xffa040, size: 0.034, min: [-7, 0, -3.3], max: [9, 5, 1.5], rise: 0.5, sway: 0.25, opacity: 0.95 },
];
const STEAM: Weather = { count: 36, color: 0xe8f0f0, size: 0.065, min: [-0.18, 0, -0.1], max: [0.18, 1.1, 0.1], rise: 0.35, sway: 0.08, opacity: 0.4 };

interface Flyer { x: number; y: number; z: number; phase: number; speed: number }

export class World {
  readonly group = new THREE.Group();
  reduced = false;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
  private key = new THREE.DirectionalLight(0xffffff, 1.6);
  private lamps = [new THREE.PointLight(0xffa640, 8, 8, 1.6), new THREE.PointLight(0xffa640, 8, 8, 1.6)];
  private room = new THREE.Group();
  private fog = new THREE.Fog(0x6f8c94, 10, 21);
  private background = new THREE.Color(0x6f8c94);
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private pools: THREE.MeshBasicMaterial[] = [];
  private glows: THREE.MeshBasicMaterial[] = [];
  private clocks: { value: number }[] = [];
  private props: Props | null = null;
  private flyers: Flyer[] = [];
  private paper: THREE.InstancedMesh | null = null;
  private belt: { mesh: THREE.InstancedMesh; path: Moving } | null = null;
  private dummy = new THREE.Object3D();
  private time = 0;

  constructor() {
    this.key.position.set(-2.5, 5, 6);
    this.group.add(this.hemi, this.key, ...this.lamps, this.room);
  }

  setPlace(district: 0 | 1 | 2, kind: RoomKind, seed: number): void {
    this.clear();
    const mood = MOODS[district]!;
    const r = rng(seed * 31 + district * 7 + kind.length);
    this.fog.color.setHex(mood.fog);
    this.background.setHex(mood.fog).multiplyScalar(0.55);
    this.hemi.color.setHex(mood.sky);
    this.hemi.groundColor.setHex(mood.ground);
    this.hemi.intensity = mood.hemi;
    this.key.color.setHex(mood.sun);
    this.key.intensity = mood.key;

    const build = new Build();
    const open = kind === 'fight' || kind === 'elite' || kind === 'start';
    const dressed = dress(build, district, r, open);
    const props = furnish(build, kind, district, r);
    const made = build.finish(this.room);
    this.props = props;
    this.geometries.push(...made.geometries, ...props.geometries);
    this.materials.push(...made.materials, ...props.materials);
    this.glows.push(made.glow);
    this.pools.push(...made.pools);
    // Moving props bring their own glow sheets; those just stay lit.
    if (props.extra.length) this.room.add(...props.extra);
    this.lamps.forEach((l, i) => { l.position.copy(dressed.lamps[i]!); l.color.setHex(mood.lamp); });

    const air = weather(WEATHER[district]!, r);
    this.keep(air);
    this.room.add(air.points);
    if (props.steam) {
      const steam = weather(STEAM, r);
      steam.points.position.copy(props.steam);
      this.keep(steam);
      this.room.add(steam.points);
    }
    if (district === 1) this.letters(r);
    if (dressed.conveyor) this.conveyor(dressed.conveyor, r);
    this.apply();
    this.update(0, this.time);
  }

  openChest(): void { this.props?.openChest?.(); }

  update(dt: number, time: number): void {
    this.apply();
    const slow = this.reduced ? 0.15 : 1;
    this.time += dt * slow;
    for (const c of this.clocks) c.value = this.time;
    // Two lamps, two moods: a slow breath and now and then a stutter. Never a strobe.
    for (let i = 0; i < 2; i++) {
      const breath = Math.sin(time * (2.1 + i * 0.7) + i * 2) * 0.05 + Math.sin(time * 7.3 + i * 5) * 0.025;
      const dip = Math.max(0, Math.sin(time * 0.53 + i * 3.1)) ** 40 * 0.3;
      const f = this.reduced ? 1 : 1 + breath - dip;
      this.lamps[i]!.intensity = 8 * f;
      this.pools[i]?.color.setScalar(f);
    }
    for (const g of this.glows) g.color.setScalar(this.reduced ? 1 : 0.95 + Math.sin(time * 9) * 0.03 + Math.sin(time * 5.3) * 0.02);
    this.props?.animate?.(dt, this.time);
    this.moveLetters();
    this.moveBelt();
  }

  dispose(): void {
    this.clear();
    freeHalo();
    this.group.removeFromParent();
  }

  /** Fog and backdrop belong to the scene, so hand them over once we're in one. */
  private apply(): void {
    const scene = this.group.parent as THREE.Scene | null;
    if (!scene?.isScene) return;
    scene.fog = this.fog;
    scene.background = this.background;
  }

  private keep(w: ReturnType<typeof weather>): void {
    this.geometries.push(w.geometry);
    this.materials.push(w.material);
    this.clocks.push(w.time);
  }

  private instanced(count: number, w: number, h: number, d: number, color: number): THREE.InstancedMesh {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const material = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.18 });
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    this.geometries.push(geometry);
    this.materials.push(material);
    this.room.add(mesh);
    return mesh;
  }

  private letters(r: () => number): void {
    this.paper = this.instanced(16, 0.19, 0.13, 0.012, 0xe8e0bc);
    this.flyers = Array.from({ length: 16 }, () => ({ x: -6 + r() * 14, y: r() * 4.5, z: -3 + r() * 1.6, phase: r() * 7, speed: 0.1 + r() * 0.18 }));
  }

  private moveLetters(): void {
    if (!this.paper) return;
    this.flyers.forEach((f, i) => {
      const t = this.time, y = 4.6 - ((t * f.speed + f.y) % 4.6);
      this.dummy.position.set(f.x + Math.sin(t * 0.5 + f.phase) * 0.7, y, f.z);
      this.dummy.rotation.set(Math.sin(t + f.phase) * 0.9, Math.sin(t * 0.7 + f.phase), Math.cos(t * 0.8 + f.phase) * 0.6);
      this.dummy.updateMatrix();
      this.paper!.setMatrixAt(i, this.dummy.matrix);
    });
    this.paper.instanceMatrix.needsUpdate = true;
  }

  private conveyor(path: Moving, r: () => number): void {
    const mesh = this.instanced(14, 0.34, 0.09, 0.3, 0xd8c8a0);
    this.belt = { mesh, path };
    this.flyers = Array.from({ length: 14 }, (_, i) => ({ x: i * (path.len / 14) + r() * 0.4, y: 0, z: 0, phase: r() - 0.5, speed: 0 }));
  }

  private moveBelt(): void {
    if (!this.belt) return;
    const { mesh, path } = this.belt;
    this.flyers.forEach((f, i) => {
      this.dummy.position.set(path.x + ((f.x + this.time * path.speed) % path.len), path.y + 0.04, path.z + f.phase * 0.1);
      this.dummy.rotation.set(0, f.phase * 1.2, 0);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  private clear(): void {
    this.paper?.dispose();
    this.belt?.mesh.dispose();
    this.paper = null;
    this.belt = null;
    this.room.clear();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries = [];
    this.materials = [];
    this.pools = [];
    this.glows = [];
    this.clocks = [];
    this.flyers = [];
    this.props = null;
  }
}
