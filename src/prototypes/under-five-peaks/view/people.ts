import * as THREE from 'three';
import type { Frame, ViewPart } from '../types';
import type { Lamp } from './foes/model';
/** Placeholder until the villagers' models land. */
export class People implements ViewPart {
  readonly group = new THREE.Group();
  constructor(_lamps?: Lamp) {}
  update(_frame: Frame): void {}
  dispose(): void { this.group.removeFromParent(); }
}
