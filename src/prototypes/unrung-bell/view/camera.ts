/**
 * The chase camera. yaw/pitch is where it looks (pitch up positive), the same as Input.aimYaw/aimPitch.
 *
 * Aiming: the centre ray passes through pivot = hero + 1.55 up + 0.6 to the right, along yaw/pitch, whatever
 * the distance, so sim/shots can aim along the same line.
 */
import * as THREE from 'three';
import { bell } from '../sim/level';
import type { FoeView, GameView } from '../types';
import type { Feel } from './feel';

export const AIM_SHOULDER = 0.6, AIM_HEIGHT = 1.55;
const DISTANCE = 4.6, FOV = 60, AIM_FOV = 46;
const PITCH_DOWN = -0.95, PITCH_UP = 0.65;
/** Seconds a boss's entrance or shift borrows the camera. */
const CINE = 1.6;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A critically damped spring that carries its velocity across retargets. */
class Spring {
  value = 0;
  speed = 0;
  to(goal: number, time: number, dt: number): number {
    const w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const d = this.value - goal, t = (this.speed + w * d) * dt;
    this.speed = (this.speed - w * t) * e;
    this.value = goal + (d + t) * e;
    return this.value;
  }
  set(v: number): void {
    this.value = v;
    this.speed = 0;
  }
}

export class ChaseCamera {
  yaw = 0;
  pitch = -0.17;
  closeness = 0;

  private fx = new Spring();
  private fy = new Spring();
  private fz = new Spring();
  private dist = new Spring();
  private lift = new Spring();
  private side = new Spring();
  private height = new Spring();
  private lock = new Spring();
  private aim = new Spring();
  private fatal = new Spring();
  private clearance = 1;
  /** Seconds since the bell was rung. */
  private rung = 0;
  private fatalYaw = 0;
  private cine = 0;
  private cineFoe = -1;
  private seen = '';
  private fov = FOV;
  private fresh = true;
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();

  turn(dYaw: number, dPitch: number): void {
    this.yaw = turnTo(0, this.yaw + dYaw);
    this.pitch = Math.min(PITCH_UP, Math.max(PITCH_DOWN, this.pitch + dPitch));
  }

  /** Jump behind the hero, for a start or a revival. */
  snap(view: GameView): void {
    this.yaw = view.hero.yaw;
    this.pitch = -0.17;
    this.fresh = true;
    this.cine = 0;
    this.seen = '';
  }

  update(camera: THREE.PerspectiveCamera, view: GameView, dt: number, feel: Feel): void {
    dt = Math.min(dt, 0.05);
    const hero = view.hero, portrait = smooth(0, 0.8, 1 / camera.aspect - 1);
    const foe = hero.lock === null ? undefined : view.foes.find((f) => f.id === hero.lock);
    const aiming = hero.aiming;
    if (this.fresh) {
      this.fx.set(hero.pos.x); this.fy.set(hero.pos.y); this.fz.set(hero.pos.z);
      this.dist.set(DISTANCE); this.lift.set(1.45); this.side.set(0.3); this.height.set(2.4);
      this.lock.set(0); this.aim.set(0); this.fatal.set(0);
      this.clearance = 1;
    }
    const aim = this.aim.to(aiming ? 1 : 0, 0.13, dt);
    const locked = this.lock.to(foe && !aiming ? 1 : 0, 0.22, dt);
    let dist = DISTANCE + portrait * 1.1, lift = 1.45 + portrait * 0.4, side = 0.3, eye = this.height.value;

    if (foe && !aiming) {
      const dx = foe.pos.x - hero.pos.x, dz = foe.pos.z - hero.pos.z, d = Math.hypot(dx, dz);
      const tall = Math.max(0, foe.height - 1.9);
      dist += tall * 0.65 + Math.min(d, 9) * 0.1 + foe.radius * 0.35;
      side = 1.0 - portrait * 0.5;
      // Ease round towards the foe, sighting from over the shoulder so the hero doesn't cover it.
      // Close in, the bearing swings wildly, so it barely counts.
      const off = turnTo(this.yaw, Math.atan2(dx + Math.cos(this.yaw) * side, dz - Math.sin(this.yaw) * side));
      const pull = smooth(0.5, 3.2, d);
      const rate = Math.min(3.4, Math.abs(off) * 7) * (0.12 + 0.88 * pull);
      if (Math.abs(off) > 0.02) this.yaw = turnTo(0, this.yaw + Math.sign(off) * Math.min(Math.abs(off), rate * dt));
      // Pitch so the foe sits above the middle of the screen and the hero below it.
      eye = 2.8 + tall * 0.55;
      const toFoe = Math.atan2(foe.pos.y + foe.height * 0.55 - (hero.pos.y + eye), dist + Math.max(d, 1.5));
      // However high the foe, her feet stay on the screen.
      const highest = Math.min(0.25, 0.44 + portrait * 0.1 - Math.atan2(eye, dist));
      const wantPitch = Math.min(highest, Math.max(-0.5, toFoe - 0.035 - portrait * 0.04));
      this.pitch += (wantPitch - this.pitch) * (1 - Math.exp(-dt / 0.18));
    }
    if (aiming) {
      dist = 2.3 + portrait * 1.4;
      lift = AIM_HEIGHT;
      side = AIM_SHOULDER;
    }

    const fatal = this.fatal.to(hero.state === 'fatal' ? 1 : 0, 0.16, dt);
    if (hero.state !== 'fatal' && fatal < 0.02) this.fatalYaw = 0;
    else if (this.fatalYaw === 0) {
      // Whichever flank has more room.
      const room = (turn: number): number => view.level.clear(hero.pos.x, hero.pos.z, hero.pos.x - Math.sin(hero.yaw + turn) * 3.6, hero.pos.z - Math.cos(hero.yaw + turn) * 3.6, 0.25);
      this.fatalYaw = room(1.2) >= room(-1.2) ? 1.2 : -1.2;
    }

    // Follow: quick on the ground plane, softer in height so stairs don't bob. Tight when aiming.
    const follow = aiming ? 0.04 : 0.11;
    const x = this.fx.to(hero.pos.x, follow, dt), y = this.fy.to(hero.pos.y, aiming ? 0.05 : 0.18, dt), z = this.fz.to(hero.pos.z, follow, dt);
    const reach = this.dist.to(dist, aiming ? 0.12 : 0.28, dt);
    const up = this.lift.to(lift, 0.2, dt);
    const over = this.side.to(side, 0.15, dt);
    // Locked, the camera holds its own height rather than swinging up and down with the pitch.
    const held = this.height.to(eye, 0.25, dt);

    let yaw = this.yaw, pitch = this.pitch, far = reach, shoulder = over, height = up;
    if (fatal > 0.001) {
      yaw += turnTo(yaw, hero.yaw + this.fatalYaw) * fatal;
      pitch += (-0.1 - pitch) * fatal;
      far += (3.4 - far) * fatal;
      height += (1.15 - height) * fatal;
      shoulder *= 1 - fatal;
    }
    const sin = Math.sin(yaw), cos = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const ahead = fatal * 0.7;
    this.a.set(x - cos * shoulder + Math.sin(hero.yaw) * ahead, y + height, z + sin * shoulder + Math.cos(hero.yaw) * ahead);
    this.pos.set(this.a.x - sin * cp * far, this.a.y - sp * far, this.a.z - cos * cp * far);

    this.pos.y += (y + held - this.pos.y) * locked * (1 - fatal);

    // Walls pull the camera in at once and let it out gently.
    const open = view.level.clear(x, z, this.pos.x, this.pos.z, 0.25);
    this.clearance = open < this.clearance ? open : this.clearance + (open - this.clearance) * (1 - Math.exp(-dt / 0.3));
    let squeezed = 0;
    if (this.clearance < 0.999) {
      const k = Math.max(0.12, this.clearance);
      this.pos.sub(this.a).multiplyScalar(k).add(this.a);
      // With its back to a wall it goes up and looks down, rather than into the back of her head.
      squeezed = smooth(0.25, 0.9, 1 - k) * (1 - aim) * (1 - fatal);
      this.pos.y += (1 - k) * 0.5 + squeezed * 1.7;
    }
    const floor = view.level.height(this.pos.x, this.pos.z) + 0.35;
    if (this.pos.y < floor) this.pos.y = floor;
    this.look.set(sin * cp, sp, cos * cp).multiplyScalar(10).add(this.pos);
    // Tall screens keep the thumbs' buttons below her. Not while aiming: that ray must stay true.
    this.look.y -= portrait * 0.55 * (1 - aim) + squeezed * 5;
    if (squeezed > 0) {
      // Close above her, tip down as far as it takes to keep her on the screen.
      const level = Math.hypot(this.look.x - this.pos.x, this.look.z - this.pos.z);
      const toHer = Math.atan2(y + 1 - this.pos.y, Math.hypot(x - this.pos.x, z - this.pos.z));
      const lowest = Math.max(-1.35, toHer + THREE.MathUtils.degToRad(this.fov) * 0.3);
      this.look.y = Math.min(this.look.y, this.look.y + (this.pos.y + Math.tan(Math.min(0, lowest)) * level - this.look.y) * smooth(0, 0.35, squeezed));
    }

    this.watchBoss(view);
    if (this.cine > 0) this.pushIn(view, dt);

    this.rung = view.mode === 'won' ? this.rung + dt : 0;
    if (this.rung > 0) this.ending(view, portrait);

    let fov = FOV + (AIM_FOV - FOV) * aim;
    // Portrait: open up the height so the sides aren't a slit.
    fov += portrait * (aiming ? 12 : 16);
    this.fov = this.fresh ? fov : this.fov + (fov - this.fov) * (1 - Math.exp(-dt / 0.1));
    this.fresh = false;

    const actual = Math.hypot(this.pos.x - hero.pos.x, this.pos.y - hero.pos.y - 1.1, this.pos.z - hero.pos.z);
    this.closeness = 1 - smooth(1.0, 2.6, actual + aim * 0.5);
    this.apply(camera, feel, this.fov);
  }

  /** A slow drift for the title screen, the hero to one side (wide) or low (portrait). */
  title(camera: THREE.PerspectiveCamera, view: GameView, dt: number, time: number, wide: boolean): void {
    const hero = view.hero;
    const sway = Math.sin(time * 0.11), bob = Math.sin(time * 0.07 + 1);
    const yaw = hero.yaw + 0.32 * sway, far = wide ? 4.4 : 6.2;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    this.pos.set(hero.pos.x - sin * far, hero.pos.y + 1.55 + bob * 0.2, hero.pos.z - cos * far);
    const k = Math.max(0.25, view.level.clear(hero.pos.x, hero.pos.z, this.pos.x, this.pos.z, 0.25));
    this.pos.x = hero.pos.x + (this.pos.x - hero.pos.x) * k;
    this.pos.z = hero.pos.z + (this.pos.z - hero.pos.z) * k;
    // Looking to one side of the hero puts them off-centre: right of the menu on wide screens, low on tall ones.
    const aside = wide ? -1.5 : 0;
    this.look.set(hero.pos.x - cos * aside + sin * 2, hero.pos.y + (wide ? 1.35 : 0.35), hero.pos.z + sin * aside + cos * 2);
    this.yaw = yaw;
    this.pitch = -0.17;
    this.fresh = true;
    this.closeness = 0;
    this.fov = FOV + (wide ? 0 : 8);
    camera.position.copy(this.pos);
    camera.lookAt(this.look);
    this.setFov(camera, this.fov);
    void dt;
  }

  /** Draw back and tip up: her small below, the bell swinging in its frame, the warming sky behind, the waves going out. */
  private ending(view: GameView, portrait: number): void {
    const w = smooth(0, 2.4, this.rung), drift = smooth(1, 7, this.rung);
    const ground = view.level.height(bell.x, bell.z);
    // From down the causeway, the way she came.
    const far = 12 + portrait * 6 + drift * 4;
    this.b.set(bell.x + 2.2 - drift * 1.4, ground + 1.7 + drift * 2.2, bell.z - far);
    this.pos.lerp(this.b, w);
    this.a.set(bell.x, ground + 4.2 + portrait * 0.6, bell.z);
    this.look.sub(this.pos).setLength(this.a.distanceTo(this.pos)).add(this.pos).lerp(this.a, w);
  }

  /** A boss entering or changing gets a brief low push-in; the stick keeps working throughout. */
  private watchBoss(view: GameView): void {
    let boss: FoeView | undefined;
    for (const f of view.foes) if (f.boss && (f.state === 'intro' || f.state === 'shift')) boss = f;
    const key = boss ? `${boss.id}:${boss.state}` : '';
    if (boss && key !== this.seen) {
      this.cine = CINE;
      this.cineFoe = boss.id;
    }
    this.seen = key;
  }

  private pushIn(view: GameView, dt: number): void {
    this.cine -= dt;
    const foe = view.foes.find((f) => f.id === this.cineFoe);
    if (!foe || view.mode !== 'play') {
      this.cine = 0;
      return;
    }
    const t = CINE - this.cine;
    const w = smooth(0, 0.4, t) * (1 - smooth(CINE - 0.5, CINE, t));
    const hero = view.hero.pos;
    const dx = hero.x - foe.pos.x, dz = hero.z - foe.pos.z, d = Math.hypot(dx, dz) || 1;
    const back = Math.min(d + 1, foe.height * 1.5 + 2.4 - t * 0.35);
    this.b.set(foe.pos.x + (dx / d) * back + (dz / d) * 0.9, foe.pos.y + 0.75, foe.pos.z + (dz / d) * back - (dx / d) * 0.9);
    const k = Math.max(0.3, view.level.clear(foe.pos.x, foe.pos.z, this.b.x, this.b.z, 0.25));
    this.b.x = foe.pos.x + (this.b.x - foe.pos.x) * k;
    this.b.z = foe.pos.z + (this.b.z - foe.pos.z) * k;
    this.b.y = Math.max(this.b.y, view.level.height(this.b.x, this.b.z) + 0.35);
    this.pos.lerp(this.b, w);
    this.a.set(foe.pos.x, foe.pos.y + foe.height * 0.62, foe.pos.z);
    this.look.sub(this.pos).setLength(this.a.distanceTo(this.pos)).add(this.pos).lerp(this.a, w);
  }

  private apply(camera: THREE.PerspectiveCamera, feel: Feel, fov: number): void {
    camera.position.copy(this.pos).add(feel.offset);
    this.look.add(feel.offset);
    camera.lookAt(this.look);
    if (feel.roll) camera.rotateZ(feel.roll);
    this.setFov(camera, fov - feel.zoom);
  }

  private setFov(camera: THREE.PerspectiveCamera, fov: number): void {
    if (Math.abs(camera.fov - fov) < 0.01) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
