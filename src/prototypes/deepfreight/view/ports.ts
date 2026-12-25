/** What each part of the scene looks like from outside. `index.ts` builds them, adds `group` to the scene and calls `update` each frame. */
import type * as THREE from 'three';
import type { FishId, GameEvent, GameView } from '../types';

export interface ViewPart {
  readonly group: THREE.Object3D;
  /** `dt` is 0 while paused. `time` is for looping motion. */
  update(view: GameView, dt: number, time: number, camera: THREE.Camera): void;
  /** Events since the last frame, before `update`. */
  handle?(events: readonly GameEvent[], view: GameView): void;
  dispose(): void;
}
export interface BoatPart extends ViewPart {
  /** Hold a catch overhead for about 2 s. */
  present(fish: FishId, aberrant: boolean): void;
}
