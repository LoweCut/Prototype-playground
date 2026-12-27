/** The neighbours. One body each, built the first time they turn up and kept. */
import * as THREE from 'three';
import type { NpcId } from '../ids';
import type { Frame, ViewPart } from '../types';
import type { Lamp } from './foes/model';
import { PeopleKit, type Villager } from './people/common';
import { Brewer } from './people/brewer';
import { Keeper } from './people/keeper';
import { Pedlar } from './people/pedlar';
import { Smith } from './people/smith';
import { Tailor } from './people/tailor';

const MAKE: Record<NpcId, new (kit: PeopleKit) => Villager> = { keeper: Keeper, pedlar: Pedlar, smith: Smith, brewer: Brewer, tailor: Tailor };
const NONE: Lamp = () => {};

export class People implements ViewPart {
  readonly group = new THREE.Group();
  private kit: PeopleKit | null = null;
  private readonly bodies = new Map<NpcId, Villager>();
  constructor(private readonly lamps: Lamp = NONE) {}
  update(frame: Frame): void {
    for (const b of this.bodies.values()) b.root.visible = false;
    const { camera } = frame, npcs = frame.state.npcs;
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i]!;
      // out of sight: don't pose, and don't build yet
      if (Math.abs(n.x - camera.x) > camera.halfW + 3 || Math.abs(n.y - camera.y) > camera.halfH + 4) continue;
      let body = this.bodies.get(n.id);
      if (!body) { body = new MAKE[n.id](this.kit ??= new PeopleKit()); this.bodies.set(n.id, body); this.group.add(body.root); }
      if (!body.root.userData.was) body.reset();
      body.root.visible = true; body.update(n, frame, this.lamps);
    }
    for (const b of this.bodies.values()) b.root.userData.was = b.root.visible;
  }
  dispose(): void { for (const b of this.bodies.values()) b.dispose(); this.bodies.clear(); this.kit?.dispose(); this.kit = null; this.group.removeFromParent(); }
}
