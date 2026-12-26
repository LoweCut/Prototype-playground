import * as THREE from 'three';
import type { GameView } from '../types';
import { ride, SUN_AT } from './env/arena';
import { waterHeight } from './waves';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);
const smooth = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
/** Asked for less motion: the last boss still gets framed, without the looks, pulls and climbing. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** A chase camera: behind and above, horizon in frame. Dragging looks around; left alone it drifts back behind the boat. */
export class ChaseCamera {
  yaw = 0;
  private pitch = 0;
  private x = 0;
  private z = 0;
  private zoom = 1;
  /** 0-1: turn aside, so the boat shows past the reeling game in the middle of the screen. */
  private lift = 0;
  private sinceLook = 9;
  /** Set while a thumb steers. The view then comes round slowly, or "right" would keep moving and the boat would sail in circles. */
  thumb = false;
  /** Nobody's steering: the view can come right round behind the boat. */
  idle = false;
  private look = new THREE.Vector3();
  private at = new THREE.Vector3();
  private from = new THREE.Vector3();
  /** 0-1: how much the view is turned to the last boss for a moment of its own. */
  private gaze = 0;

  snap(view: GameView): void {
    this.x = view.boat.x;
    this.z = view.boat.z;
    this.yaw = view.boat.heading;
    this.pitch = 0;
    this.gaze = 0;
  }

  turn(yaw: number, pitch: number): void {
    if (yaw === 0 && pitch === 0) return;
    this.yaw = wrap(this.yaw + yaw);
    this.pitch = Math.max(-0.22, Math.min(0.6, this.pitch + pitch));
    this.sinceLook = 0;
  }

  update(camera: THREE.PerspectiveCamera, view: GameView, dt: number, offset: { x: number; y: number; roll: number }): void {
    const { boat } = view;
    this.sinceLook += dt;
    // Follow the heading only when it's roughly ahead, so steering toward the camera doesn't spin the world.
    const off = wrap(boat.heading - this.yaw);
    // The sender never leaves the middle, so left alone the camera keeps it ahead instead.
    const sender = view.enemies.find((e) => e.kind === 'sender' && !e.phantom);
    if (sender) {
      const to = wrap(Math.atan2(sender.x - boat.x, sender.z - boat.z) - this.yaw), arriving = sender.state === 'arrive';
      if (this.sinceLook > (arriving ? 0.5 : 1.4) && Math.hypot(sender.x - boat.x, sender.z - boat.z) > 9) this.yaw = wrap(this.yaw + to * ease(dt, arriving ? 0.6 : 1.3));
    } else if (this.thumb) {
      if (this.sinceLook > 1.4 && boat.speed > 1.5) this.yaw = wrap(this.yaw + Math.sin(off) * Math.min(1, Math.abs(off)) * 0.16 * dt);
    } else if (this.sinceLook > 1.4 && boat.speed > 1.5 && (this.idle || Math.abs(off) < 2.3)) this.yaw = wrap(this.yaw + off * ease(dt, 1.9));
    if (this.sinceLook > 3) this.pitch *= 1 - ease(dt, 1.2);

    // Lead the boat a little, and lean toward a boss.
    const lead = this.thumb ? 0.16 : 0.35; // it's often sailing across a narrow screen, so keep it off the edge
    let tx = boat.x + boat.vx * lead, tz = boat.z + boat.vz * lead;
    const boss = view.enemies.find((e) => e.boss && (e.state !== 'dying' || e === sender));
    if (boss) {
      const d = Math.hypot(boss.x - tx, boss.z - tz) || 1, lean = boss === sender ? Math.min(4.5, d * 0.14) : Math.min(6, d * 0.2);
      tx += ((boss.x - tx) / d) * lean;
      tz += ((boss.z - tz) / d) * lean;
    }
    this.x += (tx - this.x) * ease(dt, 0.16);
    this.z += (tz - this.z) * ease(dt, 0.16);
    const portrait = camera.aspect < 0.8;
    // Its moments: coming up, breaking into a new phase, and coming apart.
    const stops = sender?.state === 'arrive' ? 0.42 * smooth(sender.t, 0, 0.8) * (1 - smooth(sender.t, sender.dur - 0.7, sender.dur))
      : sender?.state === 'recover' && sender.move === 9 ? 0.22 : sender?.state === 'dying' ? 0.4 : 0;
    this.gaze += ((calm.matches ? 0 : stops) - this.gaze) * ease(dt, 0.45);
    const zoom = (boss === sender && sender ? 1.72 + this.gaze * 0.35 : boss ? 1.65 : boat.boosting ? 1.08 : view.mode === 'fishing' ? 0.82 : 1) * (portrait ? 1.22 : 1);
    this.zoom += (zoom - this.zoom) * ease(dt, 0.5);

    const angle = 0.44 + this.pitch, distance = 14.5 * this.zoom;
    const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    const flatDistance = Math.cos(angle) * distance;
    camera.position.set(this.x - sx * flatDistance, 1.5 + Math.sin(angle) * distance, this.z - sz * flatDistance);
    camera.position.y = Math.max(camera.position.y, waterHeight(camera.position.x, camera.position.z, view.time) + 1.6);
    camera.position.x += offset.x * -sz;
    camera.position.z += offset.x * sx;
    camera.position.y += offset.y;
    const ahead = 6.5;
    // It's tall: aim higher so its head stays in the picture.
    this.look.set(this.x + sx * ahead, boss && boss === sender ? (portrait ? 4 : 5) : 2.2, this.z + sz * ahead);
    if (sender) this.look.lerp(this.at.set(sender.x, 7, sender.z), this.gaze);
    if (ride.t > 0) this.homeward(camera, portrait);
    camera.lookAt(this.look);
    this.lift += ((view.mode === 'fishing' ? 1 : 0) - this.lift) * ease(dt, 0.4);
    // Below it on a tall screen, to its left on a wide one.
    if (portrait) camera.rotateX(0.16 * this.lift);
    else camera.rotateY(-0.5 * this.lift);
    camera.rotateZ(offset.roll);
  }

  /** The end: climb behind the rising Lift and look out past it at the sunrise. Eased from wherever the player left the view. */
  private homeward(camera: THREE.PerspectiveCamera, portrait: boolean): void {
    const k = smooth(ride.t, 0, 4.5) * (calm.matches ? 0.35 : 1), sx = Math.sin(SUN_AT), sz = Math.cos(SUN_AT);
    const back = (portrait ? 32 : 23) + 8 * smooth(ride.t, 3, 10), height = 11 + 11 * smooth(ride.t, 0.5, 7);
    camera.position.lerp(this.from.set(ride.x - sx * back, height, ride.z - sz * back), k);
    this.look.lerp(this.at.set(ride.x + sx * 40, mix(5, 15, smooth(ride.t, 1, 7)), ride.z + sz * 40), k);
  }

  /** The title and captain screens: drift round the boat at portrait distance. `side` shifts it off-centre for the menu. */
  orbit(camera: THREE.PerspectiveCamera, view: GameView, time: number, close: number, shift: THREE.Vector2, dt: number): void {
    const { boat } = view;
    const angle = boat.heading + 0.55 + Math.sin(time * 0.11) * 0.3;
    this.zoom += (close - this.zoom) * ease(dt, 0.35);
    const d = 6.2 + (1 - this.zoom) * 7;
    const y = 2.4 + (1 - this.zoom) * 1.6;
    camera.position.set(boat.x + Math.sin(angle) * d, y, boat.z + Math.cos(angle) * d);
    this.look.set(boat.x, 1.5, boat.z);
    camera.lookAt(this.look);
    camera.translateX(-shift.x * d);
    camera.translateY(-shift.y * d);
  }
}
