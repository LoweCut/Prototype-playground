/** What every creature's body offers, small foes and bosses alike. */
import type * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import type { Fx } from '../kit';

/** Ask for a moving lamp this frame: world x, y, z, radius in tiles, colour, strength 0-1. */
export type Lamp = (x: number, y: number, z: number, radius: number, hex: string, strength: number) => void;

/**
 * FoeBodies (index.ts) owns the shared part. Each frame, before `update`, it
 *   - sets `root.position` to the foe's feet (x, y, 0) and leaves root.rotation alone,
 *   - sets `fx.flash` from foe.flash, `fx.tint` to gold while bound, and `fx.fade` (1, falling to 0 over the last second of 'dying').
 * The model does everything below the root: facing, pose, glow, shatter. It may change root.position or `fx` afterwards.
 * Pose from the foe's state, action, time and angle alone: no memory of its own that matters if a frame is skipped.
 */
export interface FoeModel {
  readonly root: THREE.Object3D;
  /** Made with newFx() and tied to every mesh with bindFx(root, fx). */
  readonly fx: Fx;
  update(foe: Foe, frame: Frame, lamp: Lamp): void;
  /** Taken from the pool for a new creature: put popped-off parts back, forget springs. */
  reset?(foe: Foe): void;
  dispose(): void;
}
