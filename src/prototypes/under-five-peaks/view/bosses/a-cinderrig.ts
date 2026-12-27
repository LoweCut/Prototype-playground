/** Abbot Cinderpaw's shapes that aren't part of the bear himself: the bell, its rope and the rings it gives off. */
import * as THREE from 'three';
import { Build, type Atlas } from '../kit';
import type { CinderArt } from './a-cinderart';

/** The bell stands on its rim at the origin: 2.6 wide and 2.8 to the top of its loop, the size of what the hero strikes. */
export function bellShape(atlas: Atlas, A: CinderArt): { whole: THREE.Group; crack: THREE.Mesh } {
  const g = new THREE.Group(), b = new Build();
  b.lathe({ sides: 9, patch: A.bronze, squash: 1, profile: [[1.16, 0.16], [1.0, 0.55], [0.9, 1.2], [0.82, 1.75], [0.62, 2.15], [0.3, 2.32], [0.04, 2.36]] });
  b.lathe({ sides: 9, color: '#c8a052', profile: [[1.12, 0], [1.3, 0.06], [1.28, 0.2], [1.14, 0.24]] });
  b.lathe({ sides: 9, patch: A.inside, profile: [[0.02, 0.22], [1.12, 0.02]] });
  b.lathe({ sides: 9, color: '#56401f', profile: [[0.92, 1.0], [0.97, 1.07], [0.9, 1.16]] });
  // The loop: two beasts' necks that meet.
  b.tube({ points: [[-0.34, 2.24, 0], [-0.3, 2.58, 0], [0, 2.74, 0], [0.3, 2.58, 0], [0.34, 2.24, 0]], radii: 0.13, color: '#8a6a34', sides: 4 });
  b.box({ at: [0, 0.62, 1.0], size: [0.36, 0.36, 0.12], rot: [-0.12, 0, Math.PI / 4], color: '#c8a052' });
  // The clapper shows under the lip.
  b.box({ at: [0, 0.02, 0], size: [0.36, 0.34, 0.36], color: '#56401f' });
  g.add(b.mesh(atlas));
  const c = new Build(); c.card({ at: [0.12, 1.45, 0.9], rot: [-0.1, 0.1, 0.1], size: [0.72, 0.95], patch: A.bronzeCrack }).card({ at: [-0.3, 0.7, 1.08], rot: [-0.14, -0.25, -0.5], size: [0.5,
    0.65], patch: A.bronzeCrack });
  const crack = c.mesh(atlas); g.add(crack); return { whole: g, crack };
}
/** Him curled round the bell, seen from the side: radius 2, centred on the origin. Turned as one by the roll. */
export function ballShape(atlas: Atlas, A: CinderArt): THREE.Group {
  const g = new THREE.Group(), b = new Build(), TAU = Math.PI * 2;
  b.lathe({ rot: [Math.PI / 2, 0, 0], sides: 10, patch: A.fur, profile: [[0.2, -1.5], [1.35, -1.25], [1.98, -0.45], [2.0, 0.45], [1.45, 1.2], [0.2, 1.45]] });
  // Ash-tipped hackles round the rim, so the spin shows even in silhouette.
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; b.box({ at: [Math.cos(a) * 1.86, Math.sin(a) * 1.86, 0.2], rot: [0, 0, a - 1.9], size: [0.6, 0.62, 0.9], taper: 0.15,
    patch: A.furAsh }); }
  // What's left of the cassock, round his back.
  for (let i = 0; i < 6; i++) { const a = 1.9 + i * 0.32; b.box({ at: [Math.cos(a) * 1.55, Math.sin(a) * 1.55, 1.15], rot: [0, 0, a + Math.PI / 2], size: [0.62, 0.75, 0.55], patch: A.cassock }); }
  // Head tucked into the front, ears out, eyes shut tight.
  b.box({ at: [0.85, -0.55, 1.35], rot: [0, 0, -0.85], size: [1.35, 1.05, 0.7], taper: 0.85, patch: A.furDark, faces: { front: A.face } });
  b.box({ at: [0.58, -1.2, 1.45], rot: [0, 0, -0.85], size: [0.7, 0.5, 0.65], patch: A.muzzle }).box({ at: [0.45, -1.4, 1.7], size: [0.3, 0.22, 0.2], patch: A.nose });
  for (const [x, y] of [[1.62, -0.12], [1.05, 0.28]] as const) b.box({ at: [x, y, 1.35], rot: [0, 0, -0.85], size: [0.44, 0.44, 0.3], taper: 0.6, patch: A.furAsh });
  // Both great paws wrapped round under it.
  for (const [x, y, r] of [[-0.45, -1.35, -0.2], [-1.4, -0.65, -0.95]] as const) {
    b.box({ at: [x, y, 1.35], rot: [0, 0, r], size: [1.15, 0.72, 0.7], taper: 0.85, patch: A.furDark });
    for (let i = 0; i < 3; i++) b.box({ at: [x + Math.cos(r) * (i - 1) * 0.33 + Math.sin(r) * 0.5, y + Math.sin(r) * (i - 1) * 0.33 - Math.cos(r) * 0.5, 1.5], rot: [0, 0, r], size: [0.17, 0.42,
      0.18], taper: [0.4, 0.4], patch: A.claw });
  }
  for (let i = 0; i < 5; i++) { const a = -0.3 + i * 0.3; b.box({ at: [Math.cos(a) * 1.5, Math.sin(a) * 1.5 - 0.1, 1.45], rot: [0.5, 0.6, a], size: [0.36, 0.36, 0.36], patch: A.bead }); }
  g.add(b.mesh(atlas)); g.visible = false; return g;
}
/** One tile of rope, standing on the origin. */
export function ropeShape(atlas: Atlas, A: CinderArt, thick = 0.17): THREE.Mesh { return new Build().box({ from: 'base', size: [thick, 1, thick], patch: A.rope }).mesh(atlas); }
/** A broken ring of light, radius 1, in the plane of the screen. */
export function ringShape(atlas: Atlas, color: string): THREE.Mesh {
  const b = new Build(), n = 14;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.box({ at: [Math.cos(a), Math.sin(a), 0], rot: [0, 0, a + Math.PI / 2], size: [0.3, 0.07, 0.04], color, glow: 1 }); }
  const m = b.mesh(atlas); m.visible = false; return m;
}
