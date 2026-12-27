/**
 * Poses for anything on the shared humanoid skeleton: hero, clones, people, two-legged foes.
 *
 *   // each frame, after placing the root:
 *   turnRoot(skeleton.root, turn);                       // turn eased from -1 to 1: flips through the front
 *   gait = stepGait(gait, distanceMoved, speed01);       // feet match the ground
 *   poseHumanoid(skeleton, { time, dt, speed: 0.4, gait, action: foe.action, facing: foe.facing, carry: 'low' });
 *
 * A pose is a list of plain numbers (`Pose`), so any pose can be blended or nudged with `tweak`. Positions are in
 * "facing space": x forwards on screen, y up from the ground, z towards the camera. Hands and feet are solved with
 * two-bone IK, so a weapon is placed by its grip point and angle and the arms follow. Facing left is a mirror image
 * (root.scale.x = -1), so the weapon hand is always the near one.
 * Limb lengths are read from the skeleton, so rigs with moved joints or a scaled root work too.
 */
import * as THREE from 'three';
import type { Action } from '../../types';
import type { Skeleton } from '../rig';

export const FACE_YAW = 1.01;

// ---------------------------------------------------------------- the pose
const REST = {
  /** Pelvis offset forwards and up; whole-body forward tilt about the middle; whole-body turn. */ x: 0, y: -0.05, tilt: 0, spin: 0,
  hp: 0.04, hy: 0, hr: 0, /** chest: pitch (+ forward), yaw, roll */ cp: 0.3, cy: 0, cr: 0, /** head */ np: -0.24, ny: -0.28, nr: 0,
  /** Feet: forwards, height, toe-up pitch. */ lfx: 0.14, lfy: 0, lfp: 0, rfx: -0.12, rfy: 0, rfp: 0,
  /** Right hand: grip point, weapon angle (0 forwards, PI/2 up), tip towards the camera, roll of the edge. */ wx: 0.5, wy: 1.05, wz: 0.5, wa: 1.62, wt: 0, wr: 0,
  /** Left hand: free position; lw 1 = holding the shaft, ls along it from the grip. */ lx: 0.36, ly: 0.82, lz: -0.42, lw: 0, ls: -0.45,
  /** Stretch up (+) or squash (-), and the tail: lift and side swing. */ sq: 0, tu: 0, ts: 0,
};
export type Pose = typeof REST;
const KEYS = Object.keys(REST) as (keyof Pose)[];
export const restPose = (): Pose => ({ ...REST });

export type Carry =
  | 'staff'   // long: butt on the ground at rest, over the shoulder at a run
  | 'low'     // short weapon or tool held low in front
  | 'pick'    // the hero's pick, head up where it can be told apart
  | 'item'    // small thing held up in front: torch, block, cup
  | 'none';   // empty hands
export type Mood = 'idle' | 'talk' | 'sit' | 'scared' | 'proud' | 'tpose' | 'climb' | 'swim' | 'tangled' | 'sip' | 'hurt' | 'dead' | 'dodge' | 'bow';
export interface HumanoidParams {
  /** Seconds, and since the last call. */ time: number; dt: number;
  /** Offsets the idle so a crowd doesn't breathe together. */ seed?: number;
  /** 0-1 of a flat-out run. */ speed?: number; /** From `stepGait`, in cycles. */ gait?: number;
  /** Vertical speed while off the ground. Leave undefined on the ground. */ air?: number;
  /** Moving against its own facing hard: braking. */ skid?: boolean;
  /** Turns `action.angle` into forwards. */ facing?: 1 | -1;
  action?: Pick<Action, 'anim' | 'phase' | 'k' | 'charge' | 'angle'> | null;
  /** Up (+) or down (-) from straight ahead; beyond PI/2 looks behind. */ aim?: number;
  mood?: Mood; /** 0-1 through a mood that has a course: sip, hurt, dead, dodge, bow. */ k?: number;
  carry?: Carry;
  /** 0 upright, 1 the hero's hunch, 2 bent old age. */ hunch?: number;
  /** Changes the finished pose before it's applied. */ tweak?: (p: Pose) => void;
  /** Skip the 12 fps stepping. */ smooth?: boolean;
}

const { PI, sin, cos, min, max, abs } = Math;
const clamp = (v: number, a = 0, b = 1): number => min(b, max(a, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const out3 = (k: number): number => 1 - (1 - k) ** 3;
export const wrap = (a: number): number => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };

/** Tiles covered by two steps. */
const cycleLength = (speed: number): number => mix(1.25, 2.9, clamp(speed));
export const stepGait = (gait: number, distance: number, speed: number): number => gait + distance / cycleLength(speed);

/** Weapon at angle `a`, hands `r` out from the shoulders along it. */
function hold(p: Pose, a: number, r: number, tip = 0.12, two = 1): void {
  const c = cos(a); p.wa = a; p.wx = 0.14 + p.cp * 0.25 + r * c * (c < 0 ? 0.55 : 1); p.wy = 1.42 + r * sin(a) * 0.95; p.wz = 0.42; p.wt = tip; p.lw = two; p.ls = -0.42;
}

function run(p: Pose, q: HumanoidParams, speed: number, carry: Carry): void {
  // eight drawings to a cycle, like a hand-made run
  const g = q.smooth ? q.gait ?? 0 : Math.floor((q.gait ?? 0) * 8) / 8, w = smooth(0, 0.22, speed), f = clamp(speed), stance = mix(0.62, 0.34, f), S = (cycleLength(f) * stance) / 2;
  const foot = (phase: number): [number, number, number] => {
    const t = ((phase % 1) + 1) % 1;
    if (t < stance) return [mix(S, -S, t / stance), 0, mix(0.25, -0.35 * f, t / stance)];
    const u = (t - stance) / (1 - stance), e = u * u * (3 - 2 * u); return [mix(-S, S, e) - sin(u * PI) * 0.12 * f, sin(u * PI) ** 0.8 * mix(0.14, 0.5, f), mix(-0.9 * f, 0.35, u)];
  };
  const [lx, ly, lp] = foot(g), [rx, ry, rp] = foot(g + 0.5), beat = cos((g - stance / 2) * 4 * PI), swing = cos(g * 2 * PI);
  p.lfx = mix(p.lfx, lx, w); p.lfy = ly * w; p.lfp = lp * w; p.rfx = mix(p.rfx, rx, w); p.rfy = ry * w; p.rfp = rp * w;
  p.y -= w * (beat * mix(0.03, 0.09, f) - 0.02 * f); p.x += 0.1 * f; p.spin += 0.22 * f * w;
  p.hp += 0.16 * f; p.cp += 0.3 * f; p.np -= 0.32 * f; p.hy = swing * 0.16 * w; p.cy -= swing * 0.24 * w; p.hr = swing * 0.05 * w; p.nr -= swing * 0.03; p.np += beat * 0.05 * f;
  p.lx = mix(p.lx, 0.18 - swing * mix(0.25, 0.62, f), w); p.ly = mix(p.ly, 0.95 + max(0, -swing) * 0.35 * f, w); p.lz = -0.4;
  if (carry === 'staff') { const s = smooth(0.12, 0.45, speed); p.wx = mix(p.wx, 0.36, s); p.wy = mix(p.wy, 1.18, s) + beat * 0.05 * f; p.wz = 0.54; p.wa = mix(p.wa, 2.72 + beat * 0.06, s); p.wt = mix(p.wt, -0.28, s); }
  else if (carry === 'none') { p.wx = mix(p.wx, 0.02 + swing * mix(0.25, 0.62, f), w); p.wy = mix(p.wy, 0.95 + max(0, swing) * 0.35 * f, w); }
  else if (carry === 'pick') { p.wx = mix(p.wx, 0.82, w); p.wy = mix(p.wy, 1.05, w) + beat * 0.06 * w; p.wz = 0.6; p.wa = mix(p.wa, 1.15, w) - swing * 0.12 * w; }   // the pick pumps out in front, clear of the leaning body
  else { p.wy += beat * 0.06 * w; p.wx -= 0.06 * swing * w; }
  p.tu = 0.5 * f; p.ts = swing * 0.3 * w;
}

/** Small lives lived while nothing happens. All from the clock, so nothing to store. */
function idle(p: Pose, t: number, carry: Carry): void {
  const breath = sin(t * 2.3), sway = sin(t * 0.75), beat = t % 11, near = (a: number, b: number): number => smooth(a, a + 0.25, beat) * (1 - smooth(b - 0.25, b, beat));
  p.y += breath * 0.016 - 0.01; p.cp += breath * 0.035; p.np -= breath * 0.025; p.x += sway * 0.03; p.hr += sway * 0.035; p.cr -= sway * 0.04; p.ly += breath * 0.02;
  p.tu = 0.1 + 0.12 * sin(t * 1.1); p.ts = 0.35 * sin(t * 1.3) + max(0, sin(t * 0.9)) ** 12 * sin(t * 14) * 0.9;
  const scratch = near(4.2, 6.1); if (scratch > 0) { p.lw *= 1 - scratch; p.lx = mix(p.lx, 0.42, scratch); p.ly = mix(p.ly, 2.02 + sin(t * 24) * 0.07, scratch); p.lz = mix(p.lz, -0.42, scratch); p.nr += 0.24 * scratch; p.np += 0.08 * scratch; }
  const look = near(8.2, 10); if (look > 0) { p.ny += look * (beat < 9.1 ? -0.55 : 0.5); p.np -= 0.1 * look; p.y += 0.05 * look; }
  if (carry === 'staff') p.wa += sway * 0.025;
}

function air(p: Pose, vy: number, carry: Carry): void {
  const up = smooth(-6, 14, vy), fall = 1 - smooth(-16, 2, vy);
  p.lfx = mix(-0.02, 0.36, up); p.lfy = mix(0.16, 0.42, up); p.lfp = mix(0.2, -0.3, up); p.rfx = mix(-0.24, -0.34, up); p.rfy = mix(0.3, 0.02, up); p.rfp = mix(-0.2, -1, up);
  p.y += 0.04; p.cp += mix(0.02, 0.16, up); p.hp += 0.1; p.np += mix(0.3, -0.2, up); p.spin += 0.15; p.sq += clamp(abs(vy) / 34) * 0.08;
  p.lx = mix(0.55, 0.15, up); p.ly = mix(1.35, 0.8, up) + fall * 0.55; p.lz = -0.62;
  if (carry === 'staff') { p.wx = mix(0.32, 0.3, up); p.wy = mix(1.35, 1.0, up) + fall * 0.3; p.wa = mix(2.45, 3.45, up) - fall * 0.35; p.wt = 0.1; }
  else { p.wy += 0.1 + fall * 0.45; if (carry === 'none') { p.wx = mix(0.3, -0.25, up); p.wz = 0.65; } }
  p.tu = mix(1, -0.5, up);
}

function act(p: Pose, q: HumanoidParams, a: NonNullable<HumanoidParams['action']>, moving: boolean): void {
  const face = q.facing ?? 1, aim = wrap(face === 1 ? a.angle : PI - a.angle), W = a.phase === 'windup', A = a.phase === 'active', k = clamp(a.k), t = q.time;
  // wind 1 → 0 as the blow lands; blow 0 → 1 through it; then a held end that overshoots and settles
  const blow = W ? 0 : A ? out3(k) : 1, settle = W || A ? 0 : smooth(0.55, 1, k), over = W || A ? 1 : 1 - smooth(0, 0.35, k);
  const feet = (l: number, r: number, drop = 0): void => { if (moving) return; p.lfx = l; p.rfx = r; p.lfy = p.rfy = p.lfp = p.rfp = 0; p.y -= drop; };
  const lean = clamp(aim, -1.2, 1.2);
  /** A swing from angle `a0` to `a1`, turned part of the way towards the aim. */
  const arc = (a0: number, a1: number, reachOut: number, two = 1): void => { const turn = lean * 0.65, end = a1 + turn + (a1 < a0 ? -0.14 : 0.14) * over; hold(p, mix(a0 + turn * 0.5, end, blow), mix(0.4, reachOut, blow), 0.12, two); };
  /** Charging: a tremble that grows. */
  const c = W ? a.charge : 0, shake = c > 0.25 ? sin(t * 90) * 0.018 * c : 0;
  switch (a.anim) {
    case 'slashA': // over the top and down through
      p.cp = mix(0.02, 0.62, blow) - lean * 0.2; p.cy = mix(-0.6, 0.65, blow); p.x += mix(-0.14, 0.26, blow); feet(mix(0.1, 0.42, blow), -0.3, 0.1 * blow); arc(2.75, -0.5, 0.72); p.wt = mix(0.1, 0.42, blow); p.np = -p.cp * 0.75; break;
    case 'slashB': // backhand: from low in front, up and over the shoulder
      p.cp = mix(0.5, 0.12, blow) - lean * 0.2; p.cy = mix(0.75, -0.7, blow); p.x += mix(0.05, 0.2, blow); feet(mix(0.36, 0.2, blow), mix(-0.3, -0.36, blow), mix(0.12, 0, blow)); arc(-0.75, 2.05, 0.75); p.wr = PI; p.wt = mix(0.5, 0.15, blow); p.np = -p.cp * 0.6; break;
    case 'slashC': // under: scooped up past the knees, on to the toes
      p.cp = mix(0.6, 0.0, blow) - lean * 0.2; p.cy = mix(-0.75, 0.5, blow); p.x += mix(-0.1, 0.28, blow); feet(mix(0.1, 0.4, blow), -0.3, mix(0.16, -0.05, blow)); arc(-2.7, 1.0, 0.75); p.wr = PI; p.wt = mix(0.15, 0.2, blow) + sin(blow * PI) * 0.85; p.np = -p.cp * 0.6; break;
    case 'spin': // finisher: a full turn with the pole out flat, dropping to one knee
      p.spin = W ? -0.5 * out3(k) : A ? mix(-0.5, 2 * PI + 0.25, k * (2 - k)) : mix(2 * PI, 2 * PI + 0.25, over); p.cp = 0.34; p.cy = mix(-0.55, 0.45, blow);
      hold(p, lean * 0.6 * blow - 0.12, 0.78, 0.05, W ? 1 : 0); p.lx = -0.5; p.ly = 1.25; p.lz = -0.6; p.wr = PI / 2; p.x += 0.12 * blow; feet(mix(0.2, 0.5, blow), mix(-0.2, -0.45, blow), mix(0.1, 0.24, blow)); p.tu = 0.8; break;
    case 'smash': case 'slam': // everything overhead, a held breath, then the ground
      p.sq = W ? mix(0, 0.05, k) - c * 0.09 : A ? 0.1 * (1 - 2 * blow) : -0.1 * over; p.cp = mix(-0.24, 0.85, blow); p.cy = mix(-0.35, 0.25, blow); p.x += mix(-0.2, 0.34, blow) + shake; p.y -= W ? c * 0.16 : 0.26 * blow - 0.12 * (1 - blow);
      p.lfx = mix(0.3, 0.55, blow); p.rfx = mix(-0.24, -0.42, blow); p.lfy = p.rfy = p.lfp = 0; p.rfp = -0.5 * blow;
      hold(p, mix(2.42 + c * 0.3 + shake * 2, -0.16 + clamp(lean, -0.5, 0.4) * 0.4 - 0.14 * over, blow), mix(0.6, 0.8, blow), mix(0, 0.3, blow)); p.wx += W ? 0.12 : 0; p.wy = max(p.wy, 0.62); p.np = mix(0.1, -0.5, blow); p.tu = mix(1, -0.4, blow); break;
    case 'thrust': {
      const r = mix(-0.42 - c * 0.12, 0.82, blow) + shake;
      p.cp = mix(0.3, 0.5, blow) - lean * 0.35; p.cy = mix(-0.95, 0.85, blow); p.x += mix(-0.22, 0.5, blow); p.y -= mix(0.14 + c * 0.1, 0.24, blow); p.lfx = mix(0.4, 0.78, blow); p.rfx = mix(-0.38, -0.5, blow); p.lfy = p.rfy = p.lfp = 0; p.rfp = -0.6 * blow;
      p.wa = lean; p.wx = 0.16 + r * cos(lean); p.wy = 1.22 + r * sin(lean); p.wz = 0.46; p.wt = 0.04; p.lw = W ? 1 : 0; p.ls = 0.62; p.lx = -0.5; p.ly = 1.3; p.lz = -0.55; p.np = -p.cp * 0.6; p.sq = -0.03 * blow; p.tu = 0.6; break; }
    case 'pillar': // perched on the planted pole, then down with it
      if (W) { const up = smooth(0.12, 0.5, k), s = sin(t * 9) * up; p.wa = -PI / 2 + s * 0.03; p.wx = mix(0.5, 0.06, up); p.wy = mix(1.1, 0.02, up); p.wz = mix(0.45, 0.12, up); p.wt = 0; p.lx = 0.62; p.ly = mix(1.1, 1.75, up); p.lz = -0.6; p.y -= 0.16; p.lfx = mix(0.14, 0.06, up); p.rfx = mix(-0.1, 0, up); p.lfy = p.rfy = 0.05 * up; p.cp = 0.62; p.np = -0.3; p.hp = 0.25; p.tilt = s * 0.05; p.tu = 0.9; }
      else { const d = A ? out3(k) : 1; hold(p, mix(1.9, -1.25, d), mix(0.55, 0.62, d), 0.12); p.wx = max(p.wx, 0.42); p.wt = 0.35 * d; p.cp = mix(0, 0.7, d); p.np = mix(0.3, -0.2, d); p.lfx = 0.3; p.rfx = -0.34; p.lfy = p.rfy = A ? 0.3 * (1 - k) : 0; p.y -= 0.3 * d; p.sq = A ? 0.08 : -0.12 * over; p.tu = 1 - d; }
      break;
    case 'dig': { // short chopping arc that lands on the target angle
      const down = clamp(-aim / (PI / 2), -1, 1), back = aim > 0.9 ? -1.5 : 1.75; p.cp = mix(0.1, 0.45, blow) + down * 0.3; p.cy = mix(-0.5, 0.35, blow); p.y -= max(0, down) * 0.16 + 0.04 * blow; p.x += 0.12 * blow * (1 - abs(down));
      hold(p, mix(aim + back, aim - 0.12 * Math.sign(back) * over, blow), mix(0.42, 0.72, blow), 0.22); if (down > 0.6) p.wx = max(p.wx, 0.3); p.wr = back < 0 ? PI : 0; p.ls = -0.3; p.np = -p.cp * 0.6 + down * 0.3; p.tu = 0.3; break; }
    case 'place': { const r = W ? mix(0.2, 0.1, k) : mix(0.35, 0.92, blow) - settle * 0.4; p.cy = mix(-0.35, 0.5, blow); p.cp = 0.3 - lean * 0.3; p.wx = 0.1 + r * cos(aim); p.wy = 1.4 + r * sin(aim); p.wz = 0.4; p.wa = aim + 1.2; p.x += 0.1 * blow; break; }
    case 'throw': { p.cy = mix(-0.95, 0.75, blow); p.cp = mix(-0.05, 0.6, blow); p.x += mix(-0.18, 0.25, blow); const h = mix(2.6, -0.3 + lean * 0.6, blow); p.wx = 0.05 + cos(h) * 0.72; p.wy = 1.55 + sin(h) * 0.7; p.wa = h; p.wz = 0.45; p.lx = mix(0.8, -0.2, blow); p.ly = mix(1.6, 0.9, blow); feet(0.4, -0.3, 0.06); break; }
    case 'shoot': { // the weapon is a bow: out in the right hand, string drawn with the left
      const d = W ? k : A ? 1 - blow : 0; p.cy = 0.55; p.cp = 0.12 - lean * 0.4; p.wx = 0.1 + cos(lean) * 0.8; p.wy = 1.5 + sin(lean) * 0.8; p.wz = 0.2; p.wa = lean + PI / 2; p.lx = p.wx - cos(lean) * mix(0.15, 0.85, d); p.ly = p.wy - sin(lean) * mix(0.15, 0.85, d); p.lz = 0.1; feet(0.35, -0.3, 0.05); p.np = 0; break; }
    case 'cast': { // pluck a hair, hold it up, blow
      const pluck = W ? sin(clamp(k * 1.3) * PI) : 0, seal = W ? smooth(0.6, 1, k) : 1 - settle; p.cp = mix(0.15, 0.36, blow); p.cy = mix(-0.1, -0.35, blow); p.np = mix(-0.25, 0.1, blow); p.lx = mix(mix(0.45, 0.3, pluck), 0.9, seal * (0.2 + 0.8 * blow)); p.ly = mix(1.4, 2.25, pluck) + 0.15 * seal; p.lz = mix(-0.2, 0, seal); p.wx = 0.02; p.wy = 0.95; p.wz = 0.62; p.wa = 2.6; feet(0.3, -0.28, 0.08); p.sq = 0.05 * (W ? k : -over); p.tu = 1; break; }
    case 'leap': case 'dive': p.cp = mix(0.55, 0.2, blow); p.y -= W ? 0.26 * k : 0; p.sq = W ? -0.1 * k : 0.08 * (1 - blow); hold(p, mix(2.3, 0, blow), 0.7, 0.2); if (!W) { p.tilt = 0.45; p.lfx = 0.1; p.rfx = -0.45; p.lfy = 0.35; p.rfy = 0.2; } p.tu = 1; break;
    case 'charge': p.cp = W ? 0.1 + 0.4 * k : 0.85; p.np = -0.35; p.x += W ? -0.2 * k : 0.2; p.y -= 0.1; p.wx = -0.1; p.wy = 1.0; p.wa = 2.9; p.lx = 0.1; p.ly = 0.9; if (W) p.rfx = -0.3 - 0.15 * sin(k * 18); break;
    case 'bite': p.cp = mix(0.05, 0.85, blow); p.np = mix(-0.5, 0.25, blow); p.x += mix(-0.2, 0.4, blow); p.y -= 0.12 * blow; p.lx = mix(0.3, -0.25, blow); p.ly = 1.2; p.wx = mix(0.3, -0.2, blow); p.wy = 1.1; feet(0.3, -0.32, 0.06); break;
    case 'roar': { const r = W ? -out3(k) : 1 - settle, tr = W ? 0 : sin(t * 70) * 0.02 * (1 - k); p.cp = mix(0.3, r < 0 ? 0.7 : -0.25, abs(r)) + tr; p.np = r < 0 ? 0.3 : -0.45 * r; p.y -= r < 0 ? 0.18 : 0; p.sq = r * 0.06; p.wx = -0.25 * r; p.wy = mix(1, 1.7, max(0, r)); p.wz = 0.9; p.wa = 1.2 + r * 0.6; p.lx = 0.55; p.ly = p.wy; p.lz = -0.95; feet(0.32, -0.32, 0.05); break; }
    case 'guard': p.cp = 0.35; p.y -= 0.12; hold(p, 1.45, 0.5, 0.1); p.wx = 0.66; p.wy = 1.15; p.x -= A ? 0.12 * (1 - k) : 0; feet(0.3, -0.34); break;
  }
}

function mood(p: Pose, q: HumanoidParams, carry: Carry): void {
  const k = clamp(q.k ?? 0), t = q.time + (q.seed ?? 0);
  switch (q.mood) {
    case 'talk': p.lx = 0.62; p.ly = 1.25 + sin(t * 5) * 0.1; p.lz = -0.3 + sin(t * 3.1) * 0.12; p.np += sin(t * 6.3) * 0.05; p.nr += sin(t * 2.2) * 0.08; p.ny -= 0.15; break;
    case 'sit': p.y = -0.48; p.lfx = 0.5; p.rfx = 0.38; p.lfp = p.rfp = 0.35; p.cp += 0.08; p.lx = 0.42; p.ly = 1.28; if (carry === 'none') { p.wx = 0.3; p.wy = 1.24; p.wz = 0.4; } else p.wy += 0.3; p.tu = -0.3; break;
    case 'scared': p.cp = 0.6; p.y -= 0.18; p.x = -0.12 + sin(t * 60) * 0.02; p.lx = 0.36; p.ly = 1.95; p.lz = -0.2; p.wx = 0.36; p.wy = 1.9; p.wz = 0.3; p.np = 0.2; p.lfx = 0.02; p.rfx = 0; break;
    case 'proud': p.cp = -0.02; p.np = -0.12; p.y = 0; p.lfx = 0.26; p.rfx = -0.2; p.lx = 0.24; p.ly = 0.98; p.lz = -0.62; if (carry === 'staff') { p.wx = 0.68; p.wy = 1.3; p.wz = 0.55; p.wa = 1.5; p.wt = 0; } p.cr = -0.04; p.nr = 0.08; p.ny = -0.5; p.tu = 0.7; break;
    case 'tpose': Object.assign(p, REST, { y: 0, cp: 0, np: 0, ny: 0, hp: 0, lfx: 0, rfx: 0, wx: -0.62, wy: 1.5, wz: 0.98, lx: 0.62, ly: 1.5, lz: -0.98, wa: 1.57 }); break;
    case 'climb': { const s = sin((q.gait ?? 0) * 2 * PI); p.spin = 0.42; p.x = 0.02; p.cp = 0.12; p.np = -0.5; p.ny = -0.5; p.lx = 0.5; p.ly = 1.75 + s * 0.3; p.lz = -0.35; p.wx = 0.5; p.wy = 1.75 - s * 0.3; p.wz = 0.42; p.wa = 1.57; p.lfx = 0.3; p.rfx = 0.32; p.lfy = 0.32 - s * 0.24; p.rfy = 0.32 + s * 0.24; p.lfp = p.rfp = 1.1; p.tu = -0.6; p.ts = s * 0.5; break; }
    case 'swim': { const s = sin(t * 7), c = cos(t * 7); p.tilt = 0.5; p.cp = 0.15; p.np = -0.65; p.lfx = s * 0.35; p.rfx = -s * 0.35; p.lfy = p.rfy = 0.12; p.lfp = p.rfp = -0.9; p.lx = 0.5 + c * 0.3; p.ly = 1.3 + s * 0.35; p.lz = -0.6; if (carry === 'staff') { p.wx = 0.2; p.wy = 1.1; p.wa = 2.9; } else { p.wx = 0.5 - c * 0.3; p.wy = 1.3 - s * 0.35; } p.tu = 0.3 * s; break; }
    case 'tangled': { const s = sin(t * 13); p.cr = s * 0.14; p.cp = 0.45; p.lx = 0.5; p.ly = 1.8 + s * 0.15; p.wx = 0.4; p.wy = 1.5 - s * 0.12; p.nr = -s * 0.15; p.hr = -s * 0.08; break; }
    case 'sip': { const up = smooth(0, 0.22, k) * (1 - smooth(0.82, 1, k)), gulp = sin(t * 15) * 0.05 * up; p.lx = mix(0.3, 0.52, up); p.ly = mix(0.85, 1.92, up) + gulp * 0.6; p.lz = mix(-0.4, -0.02, up); p.cp = mix(0.3, -0.12, up); p.np = mix(-0.24, -0.62, up) + gulp; p.ny = mix(-0.28, -0.12, up); p.tu = 0.5 * up; break; }
    case 'hurt': { const h = 1 - smooth(0.2, 1, k); p.tilt = -0.42 * h; p.cp = mix(0.3, -0.35, h); p.np = mix(-0.24, 0.5, h); p.nr = 0.25 * h; p.x -= 0.16 * h; p.lx = mix(0.3, 0.7, h); p.ly = mix(0.85, 1.75, h); p.lz = -0.75; p.lfx = 0.4 * h; p.lfy = 0.28 * h; p.lfp = 0.5 * h; if (carry === 'staff') { p.wx = 0.35; p.wy = mix(1.1, 1.35, h); p.wa = mix(1.6, 2.4, h); p.wz = 0.7; } p.tu = 1.2 * h; break; }
    case 'dead': { const s = smooth(0, 0.6, k), knees = smooth(0, 0.35, k); p.y = mix(-0.05, -0.62, s); p.lfx = mix(0.14, 0.46, s); p.rfx = mix(-0.12, 0.34, s); p.lfy = p.rfy = 0; p.lfp = p.rfp = 0.5 * s; p.cp = mix(0.1, 0.55, s); p.np = mix(-0.2, 0.3, s) + 0.12 * sin(clamp((k - 0.6) * 5) * PI); p.ny = -0.4; p.lx = 0.45; p.ly = mix(1.2, 0.72, s) + 0.2 * sin(knees * PI); p.lz = -0.4; p.wx = 0.42; p.wy = mix(1.1, 0.74, s); p.wz = 0.42; if (carry === 'staff') p.wa = mix(1.6, 1.95, s); p.tu = -0.4 * s; break; }
    case 'dodge': { const tuck = sin(clamp(k * 1.05) * PI) ** 0.5; p.tilt = 2 * PI * min(1, k / 0.85); p.y = -0.05 - 0.3 * tuck; p.x = 0; p.hp = 0.6 * tuck; p.cp = 0.3 + 0.75 * tuck; p.np = -0.24 + 0.75 * tuck; p.lfx = 0.34 * tuck; p.rfx = 0.22 * tuck; p.lfy = 0.36 * tuck; p.rfy = 0.32 * tuck; p.lx = 0.5; p.ly = 0.75; p.wx = 0.36; p.wy = mix(1.05, 0.8, tuck); p.wa = carry === 'staff' ? 2.5 : 0.6; p.wz = 0.5; p.sq = -0.04; p.tu = 1.4 * tuck; break; }
    case 'bow': { const b = sin(k * PI); p.cp = 0.3 + 0.7 * b; p.np = 0.3 * b; p.lx = 0.4; p.ly = 1.1; p.wx = 0.35; p.wy = 1.1; p.wz = 0.15; break; }
  }
}

/** The pose this moment asks for, written into `p`. */
export function targetPose(p: Pose, q: HumanoidParams): void {
  Object.assign(p, REST);
  const speed = q.speed ?? 0, carry = q.carry ?? 'none', h = q.hunch ?? 1, moving = speed > 0.08 || q.air !== undefined, t = q.time + (q.seed ?? 0);
  p.cp = 0.3 * h; p.np = -0.24 * h; if (h > 1) p.y -= 0.08 * (h - 1);
  // a long weapon rests on the shoulder, its head behind and above: the face, scarf and tail stay clear
  if (carry === 'staff') { p.wx = 0.46; p.wy = 1.1; p.wz = 0.56; p.wa = 2.3; p.wt = -0.34; }
  else if (carry === 'low') { p.wx = 0.5; p.wy = 0.95; p.wa = 0.55; } else if (carry === 'pick') { p.wx = 0.66; p.wy = 1.0; p.wa = 0.85; }   // head out past the face else if (carry === 'item') { p.wx = 0.55; p.wy = 1.32; p.wz = 0.42; p.wa = 1.5; } else if (carry === 'none') { p.wx = 0.08; p.wy = 0.76; p.wz = 0.5; }
  if (q.air !== undefined) air(p, q.air, carry); else if (speed > 0.03) run(p, q, speed, carry); else idle(p, !q.action && (!q.mood || q.mood === 'idle') ? t : t % 4, carry);
  if (q.skid) { p.cp -= 0.42; p.x -= 0.22; p.y -= 0.12; p.lfx = 0.58; p.rfx = 0.2; p.lfy = p.rfy = 0; p.lfp = 0.4; p.rfp = 0.2; p.lx = -0.2; p.ly = 1.35; p.lz = -0.7; p.np += 0.2; p.tu = 1; }
  if (q.mood) mood(p, q, carry);
  if (q.action) act(p, q, q.action, moving);
  if (q.aim !== undefined && q.mood !== 'dodge' && q.mood !== 'dead' && q.mood !== 'tpose') { // eyes and shoulders follow the pointer
    const a = wrap(q.aim), behind = smooth(1.45, 2.4, abs(a)), up = clamp(abs(a) > PI / 2 ? (a > 0 ? PI - a : -PI - a) : a, -1.2, 1.2), w = q.action ? 0.4 : 1;
    p.np -= up * 0.55 * w; p.cp -= up * 0.16 * w; p.ny -= behind * 0.95 * w; p.cy -= behind * 0.25 * w;
  }
  q.tweak?.(p);
}

// ---------------------------------------------------------------- putting a pose on a skeleton
interface Memory { pose: Pose; goal: Pose; scale: number; hipsY: number; tick: number; since: number; action: string; fresh: boolean }
const memories = new WeakMap<Skeleton, Memory>();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const V = (): THREE.Vector3 => new THREE.Vector3(), Q = (): THREE.Quaternion => new THREE.Quaternion();
const toRoot = Q(), fromRoot = Q(), frameQ = Q(), turned = Q(), hipsQ = Q(), chestQ = Q(), invQ = Q(), handQ = Q(), q1 = Q(), q2 = Q(), qa = Q();
const pivot = V(), hipsP = V(), chestP = V(), from = V(), goal = V(), pole = V(), along = V(), grip = V(), palm = V(), t1 = V(), t2 = V(), t3 = V(), bx = V(), by = V(), bz = V(), e = new THREE.Euler(), headE = new THREE.Euler(0, 0, 0, 'YXZ'), basis = new THREE.Matrix4();
const GRIP_BACK = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0)), GRIP_AT = new THREE.Vector3(0, -0.12, 0.02);

/** Two bones from `from` to `goal`, into q1 and q2. Bones hang along -Y with x as the hinge; knees bend towards the pole one way, elbows the other. */
function solve(l1: number, l2: number, knee: boolean): void {
  t1.copy(goal).sub(from); const d = clamp(t1.length(), abs(l1 - l2) + 0.02, (l1 + l2) * 0.999); t1.normalize();
  bx.crossVectors(pole, t1); if (bx.lengthSq() < 1e-5) bx.copy(X); bx.normalize(); t2.crossVectors(t1, bx).normalize();   // t2: square to the reach, on the pole's side
  if (t2.dot(pole) < 0) t2.negate();
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c); t3.copy(t1).multiplyScalar(c).addScaledVector(t2, s);
  if (!knee) bx.negate();
  hang(t3, q1); goal.copy(from).addScaledVector(t1, d); t2.copy(goal).sub(from).addScaledVector(t3, -l1).normalize(); hang(t2, q2);
}
function hang(dir: THREE.Vector3, out: THREE.Quaternion): void { by.copy(dir).negate(); bz.crossVectors(bx, by).normalize(); basis.makeBasis(bx, by, bz); out.setFromRotationMatrix(basis); }
/** Facing space to the root's own space, through the whole-body tilt and turn. */
function place(v: THREE.Vector3, x: number, y: number, z: number): void { v.set(x, y, z).sub(pivot).applyQuaternion(frameQ).add(pivot).applyQuaternion(toRoot); }

function applyPose(s: Skeleton, p: Pose, u: number, hipsY: number, armed: boolean): void {
  const j = s.joints, cx = p.x * u;
  toRoot.setFromAxisAngle(Y, -FACE_YAW); fromRoot.copy(toRoot).invert(); frameQ.setFromAxisAngle(Y, p.spin).multiply(q1.setFromAxisAngle(Z, -p.tilt)); pivot.set(cx, (0.95 + p.y) * u, 0);
  qa.copy(toRoot).multiply(frameQ); turned.copy(qa).multiply(fromRoot);
  place(hipsP, cx, hipsY + p.y * u, 0); hipsQ.copy(turned).multiply(q1.setFromEuler(e.set(p.hp, p.hy, p.hr))); j.hips.position.copy(hipsP); j.hips.quaternion.copy(hipsQ);
  j.chest.quaternion.setFromEuler(e.set(p.cp, p.cy, p.cr)); chestQ.copy(hipsQ).multiply(j.chest.quaternion); chestP.copy(j.chest.position).applyQuaternion(hipsQ).add(hipsP);
  j.head.quaternion.setFromEuler(headE.set(p.np, p.ny, p.nr));

  for (let i = 0; i < 2; i++) { // legs, feet a little wider than the hips
    const L = i === 0, leg = L ? j.legL : j.legR, shin = L ? j.shinL : j.shinR, foot = L ? j.footL : j.footR, side = L ? 1 : -1, wide = leg.position.x * 1.15;
    from.copy(leg.position).applyQuaternion(hipsQ).add(hipsP);
    place(goal, (L ? p.lfx : p.rfx) * u + wide * cos(FACE_YAW), (0.12 + (L ? p.lfy : p.rfy)) * u, -wide * sin(FACE_YAW));
    pole.set(side * 0.22, 0, 1).applyQuaternion(turned); solve(-shin.position.y, -foot.position.y, true);
    leg.quaternion.copy(invQ.copy(hipsQ).invert()).multiply(q1); shin.quaternion.copy(invQ.copy(q1).invert()).multiply(q2);
    handQ.copy(turned).multiply(q1.setFromEuler(e.set(-(L ? p.lfp : p.rfp), side * 0.14, 0))); foot.quaternion.copy(invQ.copy(q2).invert()).multiply(handQ);
  }

  // the weapon's own frame: y to the tip, z the leading edge
  const ct = cos(p.wt); by.set(cos(p.wa) * ct, sin(p.wa) * ct, sin(p.wt)); bz.set(sin(p.wa), -cos(p.wa), 0); bx.crossVectors(by, bz).normalize(); basis.makeBasis(bx, by, bz);
  handQ.setFromRotationMatrix(basis).multiply(q1.setFromAxisAngle(Y, p.wr)).premultiply(qa); along.set(0, 1, 0).applyQuaternion(handQ); handQ.multiply(GRIP_BACK); palm.copy(GRIP_AT).multiplyScalar(u).applyQuaternion(handQ);
  place(grip, p.wx * u + cx, (p.wy + p.y) * u, p.wz * u);
  for (let i = 0; i < 2; i++) { // right arm first: the left hand goes to where the shaft really ends up
    const L = i === 1, a = L ? j.armL : j.armR, f = L ? j.foreL : j.foreR, h = L ? j.handL : j.handR, held = !armed ? 0 : L ? p.lw : 1;
    from.copy(a.position).applyQuaternion(chestQ).add(chestP);
    if (L) { place(goal, p.lx * u + cx, (p.ly + p.y) * u, p.lz * u); if (held > 0) goal.lerp(t1.copy(grip).addScaledVector(along, p.ls * u).sub(palm), held); } else { goal.copy(grip); if (held) goal.sub(palm); }
    pole.set(L ? 0.55 : -0.55, -0.55, -0.75).applyQuaternion(chestQ); solve(-f.position.y, -h.position.y, false);
    if (!L && held) grip.copy(goal).add(palm);
    a.quaternion.copy(invQ.copy(chestQ).invert()).multiply(q1); f.quaternion.copy(invQ.copy(q1).invert()).multiply(q2);
    h.quaternion.copy(invQ.copy(q2).invert()).multiply(handQ); if (held < 1) h.quaternion.slerp(q1.identity(), 1 - held);
  }
  // tail: an S held up behind, and a wag that runs down it. Dangle springs add the rest.
  s.tail.forEach((n, i) => n.rotation.set((i === 0 ? 0.35 : i < 3 ? 0.42 : -0.5) * (0.55 + p.tu * 0.6) + (i === 0 ? -0.35 : 0), p.ts * 0.42 * (1 - i * 0.12), 0));
}

/**
 * Pose a skeleton for this moment. Poses move at 12 fps, except windups and blows, which answer every frame.
 * Returns the pose now showing (don't keep it), or null when this frame repeats the last drawing.
 */
export function poseHumanoid(s: Skeleton, q: HumanoidParams): Pose | null {
  let m = memories.get(s); if (!m) { const y = s.joints.hips.position.y; m = { pose: restPose(), goal: restPose(), scale: y / 0.78, hipsY: y, tick: -1, since: 0, action: '', fresh: true }; memories.set(s, m); }
  const a = q.action, key = `${a ? a.anim + a.phase : ''}${q.mood ?? ''}${q.air !== undefined}`;
  const quick = q.smooth || key !== m.action || m.fresh || (a && (a.phase !== 'recover' || a.k < 0.3)) || q.mood === 'dodge' || (q.speed ?? 0) > 0.03;
  m.since += q.dt; const tick = Math.floor((q.time + (q.seed ?? 0)) * 12);
  if (!quick && tick === m.tick) return null;
  m.tick = tick; m.action = key; targetPose(m.goal, q);
  // the shortest way round for the weapon, and no unwinding after a spin or a tumble
  const P = m.pose, G = m.goal, near = (k: 'wa' | 'spin' | 'tilt' | 'wr'): void => { P[k] += 2 * PI * Math.round((G[k] - P[k]) / (2 * PI)); };
  if (!a || a.phase === 'windup') { near('wa'); near('wr'); } if (a?.anim !== 'spin') near('spin'); if (q.mood !== 'dodge') near('tilt');
  const tau = m.fresh ? 0 : a?.phase === 'active' ? 0.008 : a?.phase === 'windup' ? 0.028 : q.mood === 'dodge' || q.mood === 'hurt' ? 0.02 : a ? 0.03 : 0.055, f = tau ? 1 - Math.exp(-m.since / tau) : 1;
  for (const k of KEYS) P[k] += (G[k] - P[k]) * f;
  m.since = 0; m.fresh = false; applyPose(s, P, m.scale, m.hipsY, (q.carry ?? 'none') !== 'none');
  return P;
}
/** Forget the blend, e.g. after a respawn: the next pose is taken at once. */
export function snapPose(s: Skeleton): void { const m = memories.get(s); if (m) m.fresh = true; }

/** Face right (1) or left (-1); values between turn through the front. The left is a mirror image. */
export function turnRoot(root: THREE.Object3D, turn: number, size = 1, stretch = 0): void { const wide = size / (1 + stretch); root.rotation.y = clamp(turn, -1, 1) * FACE_YAW; root.scale.set(turn < 0 ? -wide : wide, size * (1 + stretch), wide); }
