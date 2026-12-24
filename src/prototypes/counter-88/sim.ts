/**
 * Movement physics. No DOM and no three.js, and it only ever advances by STEP,
 * so the same inputs always give the same run. That's what lets the clerk's
 * ghost be simulated from a list of waypoints instead of stored.
 *
 * Units are metres and seconds. Yaw 0 looks along -z; positive yaw turns left.
 */
export const STEP = 1 / 120;

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

/** A sloped floor: height runs from `ya` at the low coordinate to `yb` at the high one. */
export interface Ramp {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  axis: 'x' | 'z';
  ya: number;
  yb: number;
}

export interface Solids {
  boxes: Box[];
  ramps: Ramp[];
}

export interface Input {
  /** -1 to 1. */
  forward: number;
  strafe: number;
  yaw: number;
  jump: boolean;
  slide: boolean;
}

export type Move = 'ground' | 'air' | 'slide' | 'wall' | 'climb' | 'mantle';
export type SimEvent = 'jump' | 'land' | 'slide' | 'wall' | 'climb' | 'mantle';

const RADIUS = 0.3;
const STAND = 1.75;
const CROUCH = 0.9;
const RUN = 8.6;
const CRAWL = 3.5;
const MAX_SPEED = 17;
const GRAVITY = 18;
const JUMP = 6.5;
const STAIR = 0.45;
const COYOTE = 0.13;
const BUFFER = 0.15;
const WALL_TIME = 1.7;
const CLIMB_TIME = 0.52;
const CLIMB_SPEED = 5.8;
const GRAB = 0.6; // how far from a wall you still catch it
const REACH = 2.05; // highest ledge, above the feet, that hands can grab

export class Sim {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  move: Move = 'ground';
  height = STAND;
  /** Unit normal of the wall being run on or climbed, pointing at the player. */
  wallX = 0;
  wallZ = 0;
  /** Downward speed of the last landing. */
  impact = 0;
  events: SimEvent[] = [];

  private airTime = 0;
  private jumpBuffer = 0;
  private jumpHeld = false;
  private slideHeld = false;
  private slideRest = 0;
  private wallLeft = WALL_TIME;
  private wallCoyote = 0;
  private wallBlock = 0;
  private lastWallX = 0;
  private lastWallZ = 0;
  private climbLeft = CLIMB_TIME;
  private slope: Ramp | null = null;
  private mantle: { x: number; y: number; z: number; tx: number; ty: number; tz: number; t: number; duration: number; speed: number } | null = null;

  constructor(private solids: Solids) {}

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  place(x: number, y: number, z: number, yaw: number): void {
    Object.assign(this, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, move: 'ground', height: STAND });
    this.mantle = null;
    this.slope = null;
    this.jumpBuffer = this.airTime = this.wallCoyote = this.wallBlock = this.slideRest = 0;
    this.jumpHeld = this.slideHeld = false;
    this.touchGround();
  }

  step(input: Input): void {
    this.events.length = 0;
    this.yaw = input.yaw;
    const pressed = input.jump && !this.jumpHeld;
    const slidePressed = input.slide && !this.slideHeld;
    this.jumpHeld = input.jump;
    this.slideHeld = input.slide;
    this.jumpBuffer = pressed ? BUFFER : Math.max(0, this.jumpBuffer - STEP);
    this.wallCoyote = Math.max(0, this.wallCoyote - STEP);
    this.wallBlock = Math.max(0, this.wallBlock - STEP);
    this.slideRest = Math.max(0, this.slideRest - STEP);

    if (this.mantle) return this.stepMantle();

    const fx = -Math.sin(input.yaw);
    const fz = -Math.cos(input.yaw);
    let wx = fx * input.forward - fz * input.strafe;
    let wz = fz * input.forward + fx * input.strafe;
    const wish = Math.min(1, Math.hypot(wx, wz));
    if (wish > 0) {
      const length = Math.hypot(wx, wz);
      wx /= length;
      wz /= length;
    }

    const grounded = this.move === 'ground' || this.move === 'slide';
    if (grounded) {
      this.stepGround(input, wx, wz, wish, slidePressed);
    } else {
      this.stepAir(input, fx, fz, wx, wz, wish, pressed);
      if (this.mantle) return;
    }
    this.resize(this.move === 'slide' || (input.slide && this.move !== 'wall' && this.move !== 'climb'));
    this.advance();
  }

  private stepGround(input: Input, wx: number, wz: number, wish: number, slidePressed: boolean): void {
    const speed = this.speed;
    if (this.move === 'slide') {
      const drag = Math.max(0, speed - 1.6 * STEP) / (speed || 1);
      this.vx *= drag;
      this.vz *= drag;
      this.steer(wx, wz, wish, 1.4);
      if (this.slope) {
        const grade = (this.slope.yb - this.slope.ya) / (this.slope.axis === 'x' ? this.slope.x1 - this.slope.x0 : this.slope.z1 - this.slope.z0);
        this[this.slope.axis === 'x' ? 'vx' : 'vz'] -= GRAVITY * 0.75 * grade * STEP;
      }
      if (!input.slide || this.speed < 3) this.move = 'ground';
    } else {
      // Landing with slide held also starts one, so speed carries through.
      if (input.slide && speed > 5 && (slidePressed || this.slideRest === 0)) {
        this.move = 'slide';
        this.events.push('slide');
        if (this.slideRest === 0 && speed < 12) {
          const boost = Math.min(12, speed + 2.6) / speed;
          this.vx *= boost;
          this.vz *= boost;
        }
        this.slideRest = 0.9;
      } else {
        const top = (this.height < STAND - 0.05 ? CRAWL : RUN) * wish;
        const dx = wx * top - this.vx;
        const dz = wz * top - this.vz;
        const gap = Math.hypot(dx, dz);
        // Speed won from slides and slopes fades slowly instead of snapping back.
        const rate = (speed > RUN + 0.2 && wish > 0 ? 9 : 52) * STEP;
        const k = gap > rate ? rate / gap : 1;
        this.vx += dx * k;
        this.vz += dz * k;
      }
    }
    if (this.jumpBuffer > 0 || input.jump) this.jump();
  }

  private jump(): void {
    this.vy = JUMP;
    this.jumpBuffer = 0;
    this.airTime = COYOTE; // no second jump from coyote time
    this.move = 'air';
    this.slope = null;
    this.events.push('jump');
  }

  private stepAir(input: Input, fx: number, fz: number, wx: number, wz: number, wish: number, pressed: boolean): void {
    this.airTime += STEP;
    if (this.airTime < COYOTE && this.jumpBuffer > 0 && this.move === 'air') {
      this.jump();
      return;
    }
    const ahead = input.forward > 0.2;
    if (ahead && this.tryMantle(fx, fz)) return;

    // Jump off a wall. While climbing you have to look away from it first.
    const onWall = this.move === 'wall' || this.wallCoyote > 0;
    const lookingOff = this.move === 'climb' && fx * this.wallX + fz * this.wallZ > -0.3;
    if ((pressed || (this.jumpBuffer > 0 && this.move === 'wall')) && (onWall || lookingOff)) {
      const into = this.vx * this.wallX + this.vz * this.wallZ;
      this.vx += this.wallX * (6.4 - into);
      this.vz += this.wallZ * (6.4 - into);
      // Looking away from the wall steers the jump that way.
      this.vx += fx * 0.8;
      this.vz += fz * 0.8;
      this.vy = JUMP * 0.95;
      this.move = 'air';
      this.wallCoyote = this.jumpBuffer = 0;
      this.wallBlock = 0.3;
      this.lastWallX = this.wallX;
      this.lastWallZ = this.wallZ;
      this.climbLeft = CLIMB_TIME;
      this.events.push('jump');
      return;
    }

    const wall = ahead && this.wallBlock === 0 ? this.findWall(fx, fz) : null;
    if (wall?.front && this.climbLeft > 0) {
      if (this.move !== 'climb') this.events.push('climb');
      this.move = 'climb';
      this.wallX = wall.x;
      this.wallZ = wall.z;
      this.climbLeft -= STEP;
      this.vy = Math.max(this.vy - GRAVITY * STEP, CLIMB_SPEED * (0.35 + (0.65 * this.climbLeft) / CLIMB_TIME));
      this.vx = -wall.x * 1.5;
      this.vz = -wall.z * 1.5;
      return;
    }
    if (wall && !wall.front && this.speed > 4 && this.airTime > 0.1) {
      const fresh = this.move !== 'wall';
      const same = wall.x === this.lastWallX && wall.z === this.lastWallZ;
      if (fresh && !same) this.wallLeft = WALL_TIME;
      if (this.wallLeft > 0) {
        if (fresh) {
          this.events.push('wall');
          this.vy = Math.min(3.2, Math.max(this.vy, 1.6));
        }
        this.move = 'wall';
        this.wallX = wall.x;
        this.wallZ = wall.z;
        this.lastWallX = wall.x;
        this.lastWallZ = wall.z;
        this.wallLeft -= STEP;
        this.wallCoyote = COYOTE;
        // Run along the wall, whichever way you were already going.
        const tx = Math.abs(wall.z);
        const tz = Math.abs(wall.x);
        const along = this.vx * tx + this.vz * tz;
        const direction = Math.sign(along || fx * tx + fz * tz);
        const target = Math.max(Math.abs(along), Math.min(RUN + 0.6, Math.abs(along) + 14 * STEP));
        this.vx = tx * direction * target - wall.x * 1.5;
        this.vz = tz * direction * target - wall.z * 1.5;
        this.vy -= 4.6 * STEP;
        return;
      }
    }

    this.move = 'air';
    this.vy = Math.max(-40, this.vy - GRAVITY * STEP);
    this.steer(wx, wz, wish, 2.4);
    // Strafing adds a little speed sideways; from near standstill you get real control.
    const along = this.vx * wx + this.vz * wz;
    const limit = this.speed < 5.5 ? 5.5 : 1.2;
    const add = Math.min(Math.max(0, limit - along), 18 * STEP) * wish;
    this.vx += wx * add;
    this.vz += wz * add;
  }

  /** Turn the velocity towards where you're heading without changing its size. */
  private steer(wx: number, wz: number, wish: number, rate: number): void {
    const speed = this.speed;
    if (wish < 0.1 || speed < 1) return;
    const dot = (this.vx * wx + this.vz * wz) / speed;
    if (dot < 0.1) return;
    const cross = (this.vx * wz - this.vz * wx) / speed;
    const angle = Math.atan2(cross, dot);
    const turn = Math.sign(angle) * Math.min(Math.abs(angle), rate * wish * STEP);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    [this.vx, this.vz] = [this.vx * cos - this.vz * sin, this.vx * sin + this.vz * cos];
  }

  /** The wall within arm's reach that best fits the look direction. */
  private findWall(fx: number, fz: number): { x: number; z: number; front: boolean } | null {
    let best: { x: number; z: number; front: boolean } | null = null;
    let score = -0.35; // looking clearly away from a wall lets go of it
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const facing = -(fx * x + fz * z);
      if (facing <= score) continue;
      if (this.hit(this.x - x * GRAB, this.y + 0.5, this.z - z * GRAB, 0.8)) {
        best = { x, z, front: facing > 0.78 };
        score = facing;
      }
    }
    return best;
  }

  private tryMantle(fx: number, fz: number): boolean {
    if (this.vy > 5.5) return false;
    // Reach along the axis you're facing most.
    const alongX = Math.abs(fx) > Math.abs(fz);
    const dx = alongX ? Math.sign(fx) : 0;
    const dz = alongX ? 0 : Math.sign(fz);
    if (this.move === 'wall' && Math.abs(dx * this.wallX + dz * this.wallZ) > 0) return false;
    const px = this.x + dx * 0.35;
    const pz = this.z + dz * 0.35;
    let top = -Infinity;
    for (const box of this.solids.boxes) {
      if (overlaps(box, px, this.y + 0.1, pz, REACH - 0.1)) top = Math.max(top, box.y1);
    }
    const rise = top - this.y;
    if (rise < STAIR || rise > REACH) return false;
    const tx = this.x + dx * 0.75;
    const tz = this.z + dz * 0.75;
    if (this.hit(tx, top + 0.02, tz, CROUCH) || this.hit(this.x, this.y, this.z, top - this.y + CROUCH)) return false;
    this.mantle = {
      x: this.x,
      y: this.y,
      z: this.z,
      tx,
      ty: top,
      tz,
      t: 0,
      duration: 0.16 + 0.1 * rise,
      speed: Math.max(5, Math.min(this.move === 'climb' ? 5 : this.speed * 0.9, 11)),
    };
    this.move = 'mantle';
    this.events.push('mantle');
    return true;
  }

  private stepMantle(): void {
    const m = this.mantle!;
    m.t = Math.min(1, m.t + STEP / m.duration);
    // Up first, then over.
    const up = Math.min(1, m.t / 0.75);
    const over = Math.max(0, (m.t - 0.45) / 0.55);
    this.y = m.y + (m.ty - m.y) * (1 - (1 - up) ** 2);
    this.x = m.x + (m.tx - m.x) * over;
    this.z = m.z + (m.tz - m.z) * over;
    this.vx = this.vy = this.vz = 0;
    if (m.t < 1) return;
    this.mantle = null;
    this.vx = -Math.sin(this.yaw) * m.speed;
    this.vz = -Math.cos(this.yaw) * m.speed;
    this.move = 'ground';
    this.touchGround();
    this.resize(this.slideHeld);
  }

  private touchGround(): void {
    this.airTime = 0;
    this.wallLeft = WALL_TIME;
    this.climbLeft = CLIMB_TIME;
    this.lastWallX = this.lastWallZ = 0;
  }

  /** Duck or stand up. Standing waits until there's headroom. */
  private resize(low: boolean): void {
    if (low) this.height = CROUCH;
    else if (this.height < STAND && !this.hit(this.x, this.y + 0.01, this.z, STAND)) this.height = STAND;
  }

  private hit(x: number, y: number, z: number, height: number): boolean {
    for (const box of this.solids.boxes) if (overlaps(box, x, y, z, height)) return true;
    return false;
  }

  /** Move by the velocity, sliding along whatever is in the way. */
  private advance(): void {
    const grounded = this.move === 'ground' || this.move === 'slide';
    this.slideAlong('x', this.vx * STEP, grounded);
    this.slideAlong('z', this.vz * STEP, grounded);

    const falling = grounded ? -STAIR : this.vy * STEP;
    let floor = -Infinity;
    let y = this.y + falling;
    for (const box of this.solids.boxes) {
      if (!overlaps(box, this.x, Math.min(y, this.y), this.z, this.height + Math.abs(falling))) continue;
      if (falling <= 0 && this.y >= box.y1 - 0.001) floor = Math.max(floor, box.y1);
      else if (falling > 0 && this.y + this.height <= box.y0 + 0.001) {
        y = Math.min(y, box.y0 - this.height);
        this.vy = 0;
      }
    }
    this.slope = null;
    for (const ramp of this.solids.ramps) {
      const h = rampHeight(ramp, this.x, this.z);
      if (h === null || h < floor || this.vy > 0 && !grounded) continue;
      if (y <= h && this.y > h - 0.9) {
        floor = h;
        this.slope = ramp;
      }
    }

    if (floor > -Infinity) {
      this.y = floor;
      if (!grounded) {
        this.impact = -this.vy;
        this.move = 'ground';
        this.events.push('land');
      }
      this.touchGround();
      this.vy = 0;
    } else if (grounded) {
      this.move = 'air'; // ran off an edge; coyote time starts now
      this.airTime = 0;
      this.vy = 0;
    } else {
      this.y = y;
    }

    const speed = this.speed;
    if (speed > MAX_SPEED) {
      this.vx *= MAX_SPEED / speed;
      this.vz *= MAX_SPEED / speed;
    }
  }

  private slideAlong(axis: 'x' | 'z', distance: number, grounded: boolean): void {
    if (distance === 0) return;
    const x = this.x + (axis === 'x' ? distance : 0);
    const z = this.z + (axis === 'z' ? distance : 0);
    if (!this.hit(x, this.y + 0.001, z, this.height - 0.002)) {
      this.x = x;
      this.z = z;
      return;
    }
    if (grounded && !this.hit(x, this.y + STAIR, z, this.height)) {
      this.x = x;
      this.z = z;
      this.y += STAIR; // the floor check puts the feet back down on the stair
      return;
    }
    if (axis === 'x') this.vx = 0;
    else this.vz = 0;
  }

  /** Height of the floor straight below, for the blob shadow. */
  floorBelow(): number {
    let floor = -Infinity;
    for (const box of this.solids.boxes) {
      if (box.y1 <= this.y + 0.1 && this.x > box.x0 && this.x < box.x1 && this.z > box.z0 && this.z < box.z1) floor = Math.max(floor, box.y1);
    }
    for (const ramp of this.solids.ramps) {
      const h = rampHeight(ramp, this.x, this.z);
      if (h !== null && h <= this.y + 0.1) floor = Math.max(floor, h);
    }
    return floor;
  }
}

function overlaps(b: Box, x: number, y: number, z: number, height: number): boolean {
  return (
    x + RADIUS > b.x0 && x - RADIUS < b.x1 && z + RADIUS > b.z0 && z - RADIUS < b.z1 && y < b.y1 && y + height > b.y0
  );
}

function rampHeight(ramp: Ramp, x: number, z: number): number | null {
  if (x < ramp.x0 || x > ramp.x1 || z < ramp.z0 || z > ramp.z1) return null;
  const t = ramp.axis === 'x' ? (x - ramp.x0) / (ramp.x1 - ramp.x0) : (z - ramp.z0) / (ramp.z1 - ramp.z0);
  return ramp.ya + (ramp.yb - ramp.ya) * t;
}
