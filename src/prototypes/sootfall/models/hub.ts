/** The Pilot Light's furniture and the four who live there. All made of kit parts, so each is two or three meshes. */
import * as THREE from 'three';
import type { Station, StationId, Vec } from '../types';
import { PAL, build, dispose, ease, glow, matte, part, type Placement } from './kit';

type Parts = THREE.BufferGeometry[];
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (top: number, bottom: number, h: number, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides);
const ball = (r: number, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);

interface Built { still: Parts; lit: Parts; keeper: Parts; keeperLit: Parts; stand: [number, number, number]; light?: boolean }

/** Two eyes on a face looking along +z. */
const eyes = (into: Parts, y: number, z: number, gap: number, size = 0.075) => {
  into.push(part(ball(size, 5, 4), PAL.flame, { at: [-gap, y, z] }, 0), part(ball(size * 0.85, 5, 4), PAL.flame, { at: [gap, y + 0.03, z] }, 0));
};

const BUILD: Record<StationId, () => Built> = {
  // A biscuit-tin forge, with a flat iron for an anvil. Old Tongs is an earwig who never needed to buy tongs.
  forge() {
    const still: Parts = [
      part(box(2.2, 1.7, 1.5), PAL.iron, { at: [-0.5, 0.85, -0.3] }, 0.5),
      part(box(2.4, 0.18, 1.7), PAL.brassDark, { at: [-0.5, 1.76, -0.3] }),
      part(tube(0.3, 0.42, 1.7, 7), PAL.copper, { at: [-1, 2.6, -0.5] }),
      part(tube(0.5, 0.36, 0.25, 7), PAL.brass, { at: [-1, 3.5, -0.5] }),
      part(box(1.25, 0.14, 0.2), PAL.brass, { at: [-0.5, 1.28, 0.5] }),
      // the flat iron, sole up
      part(box(0.5, 0.5, 0.5), PAL.woodDark, { at: [1.15, 0.25, 0.6] }),
      part(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 3), PAL.tin, { at: [1.15, 0.6, 0.6], turn: [0, 0.6, 0], scale: [0.9, 1, 1.35] }),
    ];
    const lit: Parts = [
      part(box(1.05, 0.7, 0.1), PAL.ember, { at: [-0.5, 0.75, 0.46] }, 0.35),
      part(box(0.55, 0.35, 0.1), PAL.flame, { at: [-0.5, 0.6, 0.49] }, 0),
      part(box(0.75, 0.06, 0.13), PAL.ember, { at: [1.15, 0.74, 0.62], turn: [0, 0.5, 0] }, 0),
    ];
    const keeper: Parts = [
      part(ball(0.42), PAL.rust, { at: [0, 0.55, -0.15], scale: [1, 1.25, 1] }),
      part(ball(0.32), PAL.copper, { at: [0, 1.15, 0.06] }),
      part(box(0.55, 0.62, 0.1), PAL.straw, { at: [0, 0.5, 0.28], turn: [-0.12, 0, 0] }), // apron
      part(new THREE.ConeGeometry(0.03, 0.75, 4), PAL.soot, { at: [-0.2, 1.62, 0.1], turn: [0.3, 0, 0.45] }),
      part(new THREE.ConeGeometry(0.03, 0.75, 4), PAL.soot, { at: [0.2, 1.62, 0.1], turn: [0.3, 0, -0.45] }),
    ];
    // the tail pincers, curled up over one shoulder and holding work
    for (const side of [-1, 1]) keeper.push(
      part(new THREE.TorusGeometry(0.36, 0.07, 4, 6, 2.4), PAL.iron, { at: [0.55 + side * 0.13, 1.25, -0.25], turn: [0, side * 0.4, side > 0 ? -1 : 2.2] }),
    );
    const keeperLit: Parts = [];
    eyes(keeperLit, 1.2, 0.35, 0.13);
    return { still, lit, keeper, keeperLit, stand: [0.55, 0, 1.45], light: true };
  },
  // A saucepan of bright slag. Dregs is a slug in a teacup, stirring.
  melt() {
    const still: Parts = [
      part(tube(1.05, 0.9, 0.95, 10), PAL.tin, { at: [0, 0.95, 0] }, 0.5),
      part(tube(1.16, 1.12, 0.14, 10), PAL.ash, { at: [0, 1.44, 0] }),
      part(box(1.4, 0.16, 0.24), PAL.woodDark, { at: [-1.65, 1.3, 0], turn: [0, 0, -0.1] }),
      part(tube(0.05, 0.05, 1.7, 5), PAL.wood, { at: [0.45, 1.95, 0], turn: [0, 0, -0.45] }),
    ];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      still.push(part(box(0.5, 0.42, 0.42), PAL.soot, { at: [Math.sin(a) * 0.85, 0.2, Math.cos(a) * 0.85], turn: [0, a, 0] }));
    }
    const lit: Parts = [
      part(tube(0.98, 0.98, 0.05, 10), PAL.ember, { at: [0, 1.46, 0] }, 0),
      part(tube(0.5, 0.5, 0.05, 7), PAL.flame, { at: [-0.25, 1.49, 0.2] }, 0),
      part(tube(0.72, 0.8, 0.22, 8), PAL.coal, { at: [0, 0.35, 0] }, 0),
    ];
    const keeper: Parts = [
      part(tube(0.52, 0.36, 0.55, 9), PAL.china, { at: [0, 0.32, 0] }, 0.35),
      part(tube(0.54, 0.53, 0.1, 9), PAL.chinaBlue, { at: [0, 0.52, 0] }, 0),
      part(new THREE.TorusGeometry(0.2, 0.05, 4, 7), PAL.china, { at: [-0.58, 0.34, 0] }),
      part(ball(0.4), PAL.moss, { at: [0, 0.8, 0], scale: [1, 1.15, 0.95] }),
      part(tube(0.05, 0.07, 0.42, 5), PAL.moss, { at: [-0.16, 1.36, 0.12], turn: [0.25, 0, 0.2] }),
      part(tube(0.05, 0.07, 0.42, 5), PAL.moss, { at: [0.16, 1.4, 0.12], turn: [0.25, 0, -0.2] }),
    ];
    const keeperLit: Parts = [];
    eyes(keeperLit, 1.57, 0.18, 0.21, 0.1);
    return { still, lit, keeper, keeperLit, stand: [1.55, 0, 0.95] };
  },
  // Nan Tallow: a candle so old she has become the furniture.
  wick() {
    const still: Parts = [
      part(tube(1.05, 1.2, 0.35, 9), PAL.brassDark, { at: [0, 0.18, 0] }),
      part(new THREE.TorusGeometry(0.34, 0.09, 4, 8), PAL.brass, { at: [0, 0.45, 1.25] }),
    ];
    const keeper: Parts = [
      part(tube(0.58, 0.82, 1.9, 8), PAL.wax, { at: [0, 1.25, 0] }, 0.4),
      part(tube(0.66, 0.55, 0.22, 8), PAL.paper, { at: [0.04, 2.22, 0] }, 0),
      part(tube(0.05, 0.05, 0.3, 4), PAL.soot, { at: [0, 2.45, 0] }),
      part(new THREE.TorusGeometry(0.17, 0.035, 4, 7, Math.PI), PAL.rust, { at: [0, 1.32, 0.72], turn: [0.1, 0, Math.PI] }), // smile
    ];
    for (const [a, h, y] of [[0.9, 0.9, 1.5], [2, 1.3, 1.3], [3.3, 0.7, 1.7], [4.4, 1.1, 1.4], [5.5, 0.6, 1.75]] as const) {
      keeper.push(part(tube(0.12, 0.17, h, 5), PAL.wax, { at: [Math.sin(a) * 0.68, y, Math.cos(a) * 0.68] }, 0.2));
    }
    const lit: Parts = [];
    const keeperLit: Parts = [
      part(new THREE.ConeGeometry(0.2, 0.6, 5), PAL.ember, { at: [0, 2.8, 0] }, 0),
      part(new THREE.ConeGeometry(0.1, 0.32, 5), PAL.flame, { at: [0, 2.7, 0.1] }, 0),
      // half-shut, contented
      part(box(0.2, 0.06, 0.08), PAL.coal, { at: [-0.23, 1.62, 0.68] }, 0),
      part(box(0.2, 0.06, 0.08), PAL.coal, { at: [0.23, 1.65, 0.68] }, 0),
    ];
    return { still, lit, keeper, keeperLit, stand: [0, 0, 0] };
  },
  // A matchbox with the drawer pulled out, under a striped cloth. Pocket is a ladybird in a patched haversack.
  stall() {
    const still: Parts = [
      part(box(2.7, 0.85, 1.3), PAL.teal, { at: [0, 0.42, 0] }, 0.45),
      part(box(2.45, 0.1, 1.05), PAL.paper, { at: [0, 0.88, 0.12] }),
      part(box(0.1, 2.2, 0.1), PAL.wood, { at: [-1.3, 1.1, -0.6] }), part(box(0.1, 2.2, 0.1), PAL.wood, { at: [1.3, 1.1, -0.6] }),
      part(tube(0.18, 0.13, 0.36, 7), PAL.copper, { at: [-0.85, 1.1, 0.2] }),
      part(ball(0.2, 6, 5), PAL.chinaBlue, { at: [-0.3, 1.1, 0.25] }),
      part(box(0.42, 0.3, 0.3), PAL.plum, { at: [0.85, 1.08, 0.2], turn: [0, 0.4, 0] }),
    ];
    for (let i = 0; i < 6; i++) still.push(part(box(0.49, 0.08, 1.35), i % 2 ? PAL.paper : PAL.rose, { at: [-1.22 + i * 0.49, 2.2, -0.35], turn: [0.32, 0, 0] }, 0));
    const keeper: Parts = [
      part(ball(0.5), PAL.coal, { at: [0, 0.62, -0.08], scale: [1, 1.05, 0.9] }),
      part(box(0.05, 0.9, 0.06), PAL.soot, { at: [0, 0.7, 0.36] }),
      part(ball(0.11, 5, 4), PAL.soot, { at: [-0.26, 0.8, 0.28] }), part(ball(0.11, 5, 4), PAL.soot, { at: [0.27, 0.6, 0.3] }),
      part(ball(0.28), PAL.soot, { at: [0, 1.2, 0.08] }),
      part(box(0.85, 0.85, 0.5), PAL.straw, { at: [0, 0.95, -0.55] }), part(box(0.35, 0.3, 0.06), PAL.moss, { at: [0.2, 1.05, -0.28] }),
      part(tube(0.19, 0.19, 0.85, 7), PAL.rose, { at: [0, 1.5, -0.55], turn: [0, 0, Math.PI / 2] }),
    ];
    const keeperLit: Parts = [];
    eyes(keeperLit, 1.24, 0.32, 0.12);
    return { still, lit: [part(tube(0.13, 0.13, 0.2, 5), PAL.flame, { at: [0.3, 1.05, 0.25] }, 0)], keeper, keeperLit, stand: [1.0, 0, 1.55] };
  },
  // The way down: a sink's plughole, its plug hauled to one side.
  plug() {
    const still: Parts = [
      part(tube(2.0, 2.15, 0.12, 14), PAL.china, { at: [0, 0.06, 0] }, 0),
      part(new THREE.TorusGeometry(1.32, 0.16, 5, 14), PAL.brass, { at: [0, 0.14, 0], turn: [Math.PI / 2, 0, 0] }),
      part(tube(1.25, 1.25, 0.03, 14), PAL.void, { at: [0, 0.14, 0] }, 0),
      part(box(2.5, 0.08, 0.17), PAL.brassDark, { at: [0, 0.18, 0] }), part(box(0.17, 0.08, 2.5), PAL.brassDark, { at: [0, 0.18, 0] }),
      part(tube(1.0, 0.85, 0.35, 12), PAL.soot, { at: [1.75, 0.55, -1.5], turn: [0.9, 0, -0.5] }),
    ];
    for (let i = 0; i < 5; i++) still.push(part(new THREE.TorusGeometry(0.13, 0.045, 4, 6), PAL.tin, { at: [2.1 + i * 0.2, 0.9 - i * 0.14, -1.7 - i * 0.12], turn: [i % 2 ? 1.5 : 0, 0.6, 0] }));
    return { still, lit: [], keeper: [], keeperLit: [], stand: [0, 0, 0] };
  },
};

interface StationView { station: Station; keeper: THREE.Group; ring: THREE.Mesh; phase: number; near: number }

export class HubView {
  readonly group = new THREE.Group();
  /** For the caller's point lights. */
  readonly lights: Vec[] = [];
  private readonly views: StationView[] = [];
  private readonly fires: THREE.MeshBasicMaterial[] = [];

  constructor(stations: Station[]) {
    const lit = matte(), skin = matte({ smooth: true }), flame = glow(), eyesOnly = glow();
    this.fires.push(flame);
    stations.forEach((station, i) => {
      const made = BUILD[station.id]();
      const root = new THREE.Group();
      root.position.set(station.at.x, 0, station.at.z);
      // Those along the west wall look east.
      root.rotation.y = station.id === 'wick' || station.id === 'stall' ? Math.PI / 2 : 0;
      root.add(build(made.still, lit));
      if (made.lit.length) root.add(build(made.lit, flame));
      const keeper = new THREE.Group();
      keeper.position.set(...made.stand);
      // Everyone turns a cheek to the camera.
      keeper.rotation.y = Math.PI / 4 - root.rotation.y;
      if (made.keeper.length) keeper.add(build(made.keeper, skin), build(made.keeperLit, eyesOnly));
      root.add(keeper);
      const size = station.half ? Math.max(station.half.x, station.half.z) + 0.7 : 2.35;
      const place: Placement = { turn: [-Math.PI / 2, 0, 0] };
      const ring = build([part(new THREE.RingGeometry(size, size + 0.14, 28), PAL.flame, place, 0)], glow({ transparent: true, opacity: 0 }));
      ring.position.set(station.at.x, 0.05, station.at.z);
      this.group.add(root, ring);
      this.views.push({ station, keeper, ring, phase: i * 1.7, near: 0 });
      if (made.light) this.lights.push({ ...station.at });
    });
  }

  update(near: Station | null, dt: number, time: number, calm: boolean): void {
    for (const v of this.views) {
      v.near = ease(v.near, v.station === near ? 1 : 0, dt, 0.09);
      const material = v.ring.material as THREE.MeshBasicMaterial;
      material.opacity = v.near * 0.8;
      v.ring.visible = v.near > 0.02;
      if (calm) continue;
      // They perk up when you come over.
      const beat = Math.sin(time * (2 + v.near * 2.5) + v.phase);
      v.keeper.scale.set(1 - beat * 0.02, 1 + beat * 0.03 + v.near * 0.05, 1 - beat * 0.02);
      v.keeper.rotation.z = Math.sin(time * 0.9 + v.phase) * 0.04;
    }
    const flicker = calm ? 1 : 0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3);
    for (const fire of this.fires) fire.color.setScalar(flicker);
  }

  dispose(): void {
    dispose(this.group);
  }
}
