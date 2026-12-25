import * as THREE from 'three';
import type { GameView } from '../types';
import { waterHeight } from './waves';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);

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
  private look = new THREE.Vector3();

  snap(view: GameView): void {
    this.x = view.boat.x;
    this.z = view.boat.z;
    this.yaw = view.boat.heading;
    this.pitch = 0;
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
    if (this.sinceLook > 1.4 && boat.speed > 1.5 && Math.abs(off) < 2.3) this.yaw = wrap(this.yaw + off * ease(dt, 1.9));
    if (this.sinceLook > 3) this.pitch *= 1 - ease(dt, 1.2);

    // Lead the boat a little, and lean toward a boss.
    let tx = boat.x + boat.vx * 0.35, tz = boat.z + boat.vz * 0.35;
    const boss = view.enemies.find((e) => e.boss && e.state !== 'dying');
    if (boss) {
      const d = Math.hypot(boss.x - tx, boss.z - tz) || 1, lean = Math.min(6, d * 0.2);
      tx += ((boss.x - tx) / d) * lean;
      tz += ((boss.z - tz) / d) * lean;
    }
    this.x += (tx - this.x) * ease(dt, 0.16);
    this.z += (tz - this.z) * ease(dt, 0.16);
    const portrait = camera.aspect < 0.8;
    const zoom = (boss ? 1.65 : boat.boosting ? 1.08 : view.mode === 'fishing' ? 0.82 : 1) * (portrait ? 1.22 : 1);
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
    this.look.set(this.x + sx * ahead, 2.2, this.z + sz * ahead);
    camera.lookAt(this.look);
    this.lift += ((view.mode === 'fishing' ? 1 : 0) - this.lift) * ease(dt, 0.4);
    // Below it on a tall screen, to its left on a wide one.
    if (portrait) camera.rotateX(0.16 * this.lift);
    else camera.rotateY(-0.5 * this.lift);
    camera.rotateZ(offset.roll);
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
