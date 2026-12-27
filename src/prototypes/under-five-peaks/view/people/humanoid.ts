/** A villager on the shared humanoid skeleton, re-proportioned, posed by the hero's poses with a few habits on top. */
import type { Frame, Npc } from '../../types';
import { poseHumanoid, snapPose, stepGait, type Carry, type HumanoidParams, type Pose } from '../hero/poses';
import { skeleton, type Skeleton } from '../rig';
import type { Lamp } from '../foes/model';
import { Villager, type PeopleKit } from './common';

export interface Build2 { hipsY: number; chestY: number; headY: number; headZ: number; shoulderX: number; shoulderY: number; arm: number; fore: number; hipX: number; leg: number; shin: number }
export abstract class Humanoid extends Villager {
  protected readonly rig: Skeleton = skeleton(false);
  private gait = 0; private gone = 0;
  private readonly ask: HumanoidParams;
  constructor(kit: PeopleKit, seed: number, d: Build2, carry: Carry, hunch: number) {
    super(kit, seed);
    const j = this.rig.joints;
    j.hips.position.y = d.hipsY; j.chest.position.y = d.chestY; j.head.position.set(0, d.headY, d.headZ);
    for (const s of [1, -1] as const) {
      const [a, f, h, l, sh, ft] = s > 0 ? [j.armL, j.foreL, j.handL, j.legL, j.shinL, j.footL] : [j.armR, j.foreR, j.handR, j.legR, j.shinR, j.footR];
      a.position.set(s * d.shoulderX, d.shoulderY, 0); f.position.y = -d.arm; h.position.y = -d.fore; l.position.x = s * d.hipX; sh.position.y = -d.leg; ft.position.y = -d.shin;
    }
    this.body.add(this.rig.root);
    this.ask = { time: 0, dt: 0, seed: seed * 3.7, carry, hunch, tweak: (p) => this.habit(p) };
  }
  override reset(): void { super.reset(); snapPose(this.rig); }
  /** Changes the hero's pose into this person's own. */
  protected habit(_p: Pose): void {}
  protected override live(n: Npc, frame: Frame, _lamp: Lamp, dt: number, _stepped: boolean): void {
    const q = this.ask, B = this.beat;
    this.gait = stepGait(this.gait, Math.abs(n.vx) * dt, B.speed); this.gone += dt;
    q.time = frame.time; q.dt = this.gone; this.gone = 0; q.speed = B.speed; q.gait = this.gait;
    q.mood = B.mood === 'sit' ? 'sit' : B.mood === 'scared' ? 'scared' : n.talking ? 'talk' : undefined;
    this.root.updateMatrixWorld(true);
    poseHumanoid(this.rig, q);
  }
}
