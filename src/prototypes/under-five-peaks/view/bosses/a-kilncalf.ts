/** What was inside: a small wet clay ox calf with a crooked stub of a crown and one ember left in its chest. */
import type * as THREE from 'three';
import type { Build, V3 } from '../kit';
import type { KilnArt } from './a-kilnart';

export interface CalfRigger {
  joint(name: string, parent: string, x: number, y: number, z: number): THREE.Group;
  bit(parent: string, draw: (b: Build) => void, rest?: number): THREE.Mesh;
  loose(parent: string, at: V3, rest: V3, gain: number, stiff: number, damp: number, draw: (b: Build) => void): THREE.Group;
}
export const LEGS = ['fl', 'fr', 'bl', 'br'] as const;

export function calf(r: CalfRigger, A: KilnArt): void {
  r.joint('cbody', 'calf', 0, 1.2, 0);
  r.bit('cbody', (b) => {
    b.box({ at: [0, 0.08, -0.12], size: [0.82, 0.76, 1.4], taper: [0.86, 0.9], patch: A.wet }).box({ at: [0, 0.18, 0.42], size: [0.92, 0.82, 0.6], taper: 0.82, patch: A.wet });
    b.box({ at: [0, 0.5, -0.2], size: [0.5, 0.2, 1.0], taper: 0.7, patch: A.wet }).box({ at: [0, -0.3, 0.1], size: [0.66, 0.2, 0.9], color: '#6e594d' });
  }, 0.5);
  for (const n of LEGS) {
    const x = n[1] === 'l' ? 0.3 : -0.3, z = n[0] === 'f' ? 0.45 : -0.6;
    r.joint(`c${n}`, 'cbody', x, -0.05, z); r.bit(`c${n}`, (b) => { b.box({ from: 'top', at: [0, 0.14, 0], size: [0.33, 0.75, 0.38], taper: 1.25, patch: A.wet }); }, 0.2);
    // Knobbly knees, thin shins, soft little hooves.
    r.joint(`c${n}2`, `c${n}`, 0, -0.58, 0); r.bit(`c${n}2`, (b) => { b.box({ at: [0, 0, 0], size: [0.3, 0.22, 0.32], color: '#8d7564' }).box({ from: 'top', size: [0.19, 0.5, 0.21],
      patch: A.wet }).box({ from: 'base', at: [0, -0.57, 0.05], size: [0.3, 0.2, 0.38], taper: 0.75, color: '#4a3a38' }); }, 0.15);
  }
  r.joint('cneck', 'cbody', 0, 0.35, 0.66); r.bit('cneck', (b) => { b.box({ from: 'base', at: [0, -0.12, 0], rot: [0.55, 0, 0], size: [0.46, 0.62, 0.46], taper: 0.85, patch: A.wet }); }, 0.3);
  r.joint('chead', 'cneck', 0, 0.55, 0.36);
  r.bit('chead', (b) => {
    b.box({ at: [0, 0.14, 0.02], size: [1.0, 0.82, 0.78], taper: [0.86, 0.9], patch: A.wet, faces: { front: A.calfFace } });
    b.box({ at: [0, -0.16, 0.48], size: [0.6, 0.38, 0.38], taper: 0.86, color: '#a58c7a', faces: { front: A.calfNose } });
    // Horn buds, one snapped.
    b.tube({ points: [[0.34, 0.45, 0], [0.62, 0.6, 0], [0.66, 0.88, 0.06]], radii: [0.13, 0.1, 0.02], color: '#d8c49a', sides: 5 }).tube({ points: [[-0.34, 0.45, 0], [-0.56, 0.56, 0]], radii: [0.13,
      0.1], color: '#d8c49a', sides: 5 });
  }, 0.35);
  r.bit('chead', (b) => { b.box({ at: [0.02, 0.6, -0.06], size: [0.56, 0.14, 0.48], rot: [0, 0, -0.08], color: '#d79c34' });
    for (const [x, h] of [[-0.18, 0.2], [0.04, 0.42], [0.22, 0.14]] as const) b.box({ from: 'base', at: [x, 0.64, -0.06], rot: [0, 0, -0.1 - x * 0.3], size: [0.15, h, 0.15], color: '#d79c34' });
    }, 0.15);
  for (const s of [1, -1]) r.loose('chead', [s * 0.48, 0.28, -0.05], [0, 0, -s * 1.9], 0.7, 60, 5, (b) => { b.box({ from: 'base', size: [0.26, 0.55, 0.13], taper: 0.45, patch: A.wet }).box({ at: [0,
    0.24, 0.07], size: [0.12, 0.3, 0.03], color: '#a9776a' }); });
  r.loose('cbody', [0, 0.35, -0.82], [0.35, 0, 0], 1.1, 50, 4, (b) => { b.box({ from: 'top', size: [0.11, 0.8, 0.11], color: '#8d7564' }).box({ from: 'top', at: [0, -0.78, 0], size: [0.22, 0.28,
    0.2], taper: 1.5, color: '#4a3a38' }); });
}
