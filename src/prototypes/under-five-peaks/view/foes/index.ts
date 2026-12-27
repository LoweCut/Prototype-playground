/** Every creature on screen: takes bodies from a pool, places them, tints them, and gives them back. */
import * as THREE from 'three';
import type { BossId, FoeKind, SmallFoe } from '../../ids';
import type { Foe, Frame, ViewPart } from '../../types';
import { buildBoss } from '../bosses/index';
import type { FoeModel, Lamp } from './model';
import { buildFoe } from './build';
import { FoeKit } from './puppet';

export type { FoeModel, Lamp } from './model';
const BOSSES: Partial<Record<FoeKind, true>> = { cinderpaw: true, magistrate: true, loom: true, oldkiln: true };
const NO_LAMP: Lamp = () => {};
interface Live { model: FoeModel; pool: FoeModel[]; seen: number }

export class FoeBodies implements ViewPart {
  readonly group = new THREE.Group();
  private readonly kit = new FoeKit(); private readonly live = new Map<number, Live>(); private readonly pools = new Map<string, FoeModel[]>(); private readonly all: FoeModel[] = []; private count = 0;
  /** `lamps`: called every frame by creatures that shine. Pass the environment's addLamp. */
  constructor(private readonly lamps: Lamp = NO_LAMP) {}

  update(frame: Frame): void {
    this.count++; const cam = frame.camera;
    for (const foe of frame.state.foes) {
      const on = foe.boss || (Math.abs(foe.x - cam.x) < cam.halfW + 5 && Math.abs(foe.y - cam.y) < cam.halfH + 6);
      let it = this.live.get(foe.id);
      if (!it) { if (!on) continue; it = this.take(foe); this.live.set(foe.id, it); }
      it.seen = this.count; const { model } = it; model.root.visible = on; if (!on) continue;
      model.root.position.set(foe.x, foe.y, 0); this.tint(foe, model, frame); model.update(foe, frame, this.lamps);
    }
    for (const [id, it] of this.live) if (it.seen !== this.count) { it.model.root.visible = false; it.pool.push(it.model); this.live.delete(id); }
  }
  private take(foe: Foe): Live {
    const key = foe.elite && !foe.boss ? `${foe.kind}+` : foe.kind; let pool = this.pools.get(key); if (!pool) this.pools.set(key, (pool = []));
    let model = pool.pop();
    if (!model) { model = BOSSES[foe.kind] ? buildBoss(foe.kind as BossId) : buildFoe(this.kit, foe.kind as SmallFoe, foe.elite); this.all.push(model); this.group.add(model.root); }
    model.reset?.(foe); return { model, pool, seen: 0 };
  }
  private tint(foe: Foe, { fx }: FoeModel, frame: Frame): void {
    const t = fx.tint, dying = foe.state === 'dying'; fx.flash = foe.flash < 0.1 ? (frame.calm ? 0.45 : 0.85) : 0; fx.fade = dying ? Math.min(1, Math.max(0, foe.length - foe.time)) : 1;
    if (foe.bound > 0 || foe.state === 'bound') { t[0] = 1; t[1] = 0.8; t[2] = 0.34; t[3] = 0.7; }
    else if (foe.burn > 0 && !dying) { t[0] = 1; t[1] = 0.45; t[2] = 0.16; t[3] = 0.28 + (frame.calm ? 0 : 0.14 * Math.sin(frame.time * 21 + foe.id)); }
    else if (foe.slow > 0 && !dying) { t[0] = 0.62; t[1] = 0.66; t[2] = 0.86; t[3] = 0.3; }
    else t[3] = 0;
  }
  dispose(): void { for (const m of this.all) m.dispose(); this.kit.dispose(); this.live.clear(); this.pools.clear(); this.group.removeFromParent(); }
}
