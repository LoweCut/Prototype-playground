/** Bodies against tiles. Callers own velocity and gravity; this moves, stops, and says what was touched. */
import { T, type TileId } from '../ids';
import type { Body } from '../types';
import type { World } from './grid';

export interface Contact { left: boolean; right: boolean; up: boolean; down: boolean; /** underfoot */ tile: TileId; /** speed of a landing, 0 if none */ landed: number }
export interface MoveOptions { /** fall through platforms */ drop?: boolean; /** walk up and down one-tile steps */ stepUp?: boolean; /** through everything */ ghost?: boolean }

const EPS = 1e-4, STRIDE = 0.35;
/** Webs let this much of a step through, and nobody falls faster than this in them. */
const WEB = 0.4, WEB_FALL = 7;

/** Whether a body-sized box standing at (x, y) overlaps anything solid. */
export function blocked(world: World, x: number, y: number, w: number, h: number): boolean {
  const x1 = Math.floor(x + w / 2 - EPS), y1 = Math.floor(y + h - EPS);
  for (let ty = Math.floor(y + EPS); ty <= y1; ty++) for (let tx = Math.floor(x - w / 2 + EPS); tx <= x1; tx++) if (world.solid(tx, ty)) return true;
  return false;
}
/** Whether row `ty` holds the feet up. */
function footing(world: World, x: number, w: number, ty: number, platforms: boolean): boolean {
  const x1 = Math.floor(x + w / 2 - EPS);
  for (let tx = Math.floor(x - w / 2 + EPS); tx <= x1; tx++) if (world.solid(tx, ty) || (platforms && world.platform(tx, ty))) return true;
  return false;
}
const WAYS = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]] as const;
/** Shoves a body that something was built on top of to the nearest clear place. */
function free(world: World, b: Body): boolean {
  if (!blocked(world, b.x, b.y, b.w, b.h)) return true;
  for (let r = 0.1; r <= 1.05; r += 0.1) for (const [dx, dy] of WAYS) if (!blocked(world, b.x + dx * r, b.y + dy * r, b.w, b.h)) { b.x += dx * r; b.y += dy * r; return true; }
  for (let up = 1; up <= 4; up++) { const y = Math.floor(b.y) + up; if (!blocked(world, b.x, y, b.w, b.h)) { b.y = y; return true; } }
  return false;
}
/** Sideways slips tried when the head clips a corner. */
const SLIPS = [0.12, -0.12, 0.25, -0.25, 0.36, -0.36];

export function moveBody(world: World, b: Body, dt: number, opts: MoveOptions = {}): Contact {
  const c: Contact = { left: false, right: false, up: false, down: false, tile: T.air, landed: 0 }, half = b.w / 2;
  if (opts.ghost) {
    b.x = Math.max(half, Math.min(world.w - half, b.x + b.vx * dt)); b.y = Math.max(1, b.y + b.vy * dt);
    b.grounded = false; sense(world, b);
    return c;
  }
  const was = b.grounded, slow = b.inWeb ? WEB : 1;
  if (b.inWeb && b.vy < -WEB_FALL) b.vy = -WEB_FALL;
  // Walled in on every side: hold still until something is dug.
  if (!free(world, b)) { b.vx = 0; b.vy = 0; b.grounded = true; c.down = true; sense(world, b); return c; }

  let dx = b.vx * dt * slow, dy = b.vy * dt * slow, grounded = false;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / STRIDE)), platforms = !opts.drop;
  dx /= steps; dy /= steps;
  for (let i = 0; i < steps; i++) {
    if (dx !== 0) {
      const x = Math.max(half, Math.min(world.w - half, b.x + dx));
      if (!blocked(world, x, b.y, b.w, b.h)) b.x = x;
      else {
        // A step: from the ground, or when the feet are just short of a ledge in a jump.
        const top = Math.floor(b.y + EPS) + 1, rise = top - b.y;
        if (opts.stepUp && (was || grounded ? b.vy <= 0 : b.vy <= 6 && rise < 0.4) && !blocked(world, x, top, b.w, b.h) && !blocked(world, b.x, top, b.w, b.h)) {
          b.x = x; b.y = top; grounded = true;
          if (b.vy < 0) b.vy = 0;
          if (dy < 0) dy = 0;
        } else {
          b.x = dx > 0 ? Math.floor(x + half - EPS) - half : Math.floor(x - half + EPS) + 1 + half;
          if (dx > 0) c.right = true; else c.left = true;
          dx = 0; b.vx = 0;
        }
      }
    }
    if (dy > 0) {
      const y = b.y + dy;
      if (!blocked(world, b.x, y, b.w, b.h)) b.y = y;
      else {
        let slid = false;
        for (const n of SLIPS) if (!blocked(world, b.x + n, y, b.w, b.h) && !blocked(world, b.x + n, b.y, b.w, b.h)) { b.x += n; b.y = y; slid = true; break; }
        if (!slid) { b.y = Math.max(b.y, Math.floor(y + b.h - EPS) - b.h); c.up = true; b.vy = 0; dy = 0; }
      }
    } else if (dy < 0) {
      if (Math.abs(b.vx) < 2) hole(world, b, platforms);
      const y = b.y + dy, row = Math.floor(b.y + EPS) - 1;      // the row under the feet
      if (y < row + 1 && footing(world, b.x, b.w, row, platforms)) {
        b.y = row + 1; grounded = true;
        if (!was && b.vy < -1) c.landed = -b.vy;
        b.vy = 0; dy = 0;
      } else b.y = y;
    }
  }
  if (!grounded && b.vy <= 0) {
    const row = Math.floor(b.y + EPS) - 1, under = Math.floor(b.y - EPS) - 1;
    if (b.y - row - 1 < 0.02 && footing(world, b.x, b.w, row, platforms)) { grounded = true; b.y = row + 1; b.vy = 0; }
    // Walking down a step keeps the feet on the ground rather than starting a fall.
    else if (was && opts.stepUp && platforms && Math.abs(b.vx) > 0.5 && footing(world, b.x, b.w, under, true) && !blocked(world, b.x, under + 1, b.w, b.h)) { b.y = under + 1; b.vy = 0; grounded = true; }
  }
  b.grounded = grounded; c.down = grounded;
  if (grounded) c.tile = underfoot(world, b);
  sense(world, b);
  return c;
}
/** Eases a nearly still body over a one-wide hole, so it drops in instead of catching a lip. */
function hole(world: World, b: Body, platforms: boolean): void {
  if (b.w > 1) return;
  const tx = Math.floor(b.x), row = Math.floor(b.y + EPS) - 1;
  if (b.y - row - 1 > 0.05 || world.solid(tx, row) || (platforms && world.platform(tx, row)) || !world.solid(tx - 1, row) || !world.solid(tx + 1, row)) return;
  const want = Math.max(tx + b.w / 2, Math.min(tx + 1 - b.w / 2, b.x)), step = Math.max(-0.12, Math.min(0.12, want - b.x));
  if (step && !blocked(world, b.x + step, b.y, b.w, b.h)) b.x += step;
}
function underfoot(world: World, b: Body): TileId {
  const row = Math.floor(b.y + EPS) - 1, mid = world.tile(Math.floor(b.x), row);
  if (mid !== T.air && mid !== T.web) return mid as TileId;
  const l = world.tile(Math.floor(b.x - b.w / 2 + EPS), row);
  return (l !== T.air && l !== T.web ? l : world.tile(Math.floor(b.x + b.w / 2 - EPS), row)) as TileId;
}
/** Water counts from the waist, fire from the ankles. */
function sense(world: World, b: Body): void {
  b.inLiquid = liquidAt(world, b.x, b.y + 0.1) === 2 ? 2 : liquidAt(world, b.x, b.y + b.h * 0.45);
  b.inWeb = false;
  const x1 = Math.floor(b.x + b.w / 2 - EPS), y1 = Math.floor(b.y + b.h - EPS);
  for (let ty = Math.floor(b.y + EPS); ty <= y1; ty++) for (let tx = Math.floor(b.x - b.w / 2 + EPS); tx <= x1; tx++) if (world.tile(tx, ty) === T.web) { b.inWeb = true; return; }
}
/** Liquid kind at a point: 0 none, 1 water, 2 lava. */
export function liquidAt(world: World, x: number, y: number): 0 | 1 | 2 {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (!world.inside(tx, ty)) return 0;
  const i = ty * world.w + tx, full = world.liquid[i]!;
  return full && (y - ty) * 8 <= full ? (world.liquidKind[i]! as 1 | 2) : 0;
}
