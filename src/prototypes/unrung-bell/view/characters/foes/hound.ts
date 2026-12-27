/**
 * The Cinder Hound: basalt on four legs, split by molten seams, an iron collar it has broken loose from.
 * Silhouette: heavy shoulders under a ragged crest of fire. Not on the rig: its own bones and gait.
 */
import { MathUtils } from 'three';
import { atlas, Body, type Pose } from './body';
import type { Rect, V3 } from './build';
import { hatch, links, stroke, tongue } from './howler';
import { FACET, HARD } from '../shade';

const HIDE = '#54203e', PLATE = '#38102e', IRON = '#5c4a80', GOLD = '#f0b038', CLAW = '#ffd070';
const SEAM = '#ff7a0c', HOT = '#ffc22c', EMBER = '#e8480c', MOUTH = '#ff9a14';
const INK = '#14061a';
const HEAD = 1.16;
const ROCK: Rect = { x: 0, y: 0, w: 112, h: 80 }, METAL: Rect = { x: 0, y: 84, w: 64, h: 28 };

/** One leg: where it hangs, its joints at rest, and its place in the stride. */
interface Leg {
  upper: string; lower: string; paw: string;
  front: boolean; side: number;
  /** Rest points as (z, y) pairs in model space. */
  root: [number, number]; joint: [number, number]; end: [number, number]; foot: [number, number];
  trot: number; gallop: number;
}
const LEGS: Leg[] = ([['FL', true, 1, 0, 0.45], ['FR', true, -1, 0.5, 0.57], ['HL', false, 1, 0.5, 0.0], ['HR', false, -1, 0, 0.1]] as const).map(([n, front, side, trot, gallop]) => ({
  upper: `h_${n}a`, lower: `h_${n}b`, paw: `h_${n}c`, front, side, trot, gallop,
  root: front ? [0.3, 0.74] : [-0.42, 0.72], joint: front ? [0.19, 0.44] : [-0.24, 0.45], end: front ? [0.29, 0.13] : [-0.56, 0.24], foot: front ? [0.33, 0.04] : [-0.47, 0.04],
}));
const X = (l: Leg): number => l.side * (l.front ? 0.2 : 0.18);

export function hound(): Body {
  const body = new Body(1.0, { thigh: 0.1, shin: 0.1, ankle: 0.02, hipWidth: 0.1, hipsToSpine: 0.02, spineToChest: 0.02, chestToNeck: 0.02, neckToHead: 0.02, shoulderWidth: 0.1, shoulderUp: 0.02, upperArm: 0.05, foreArm: 0.05 },
    { hold: 'none', weight: 0 }, true);
  body.shade = 0.75;
  body.inkWidth = 0.014;
  const map = atlas('hound', (c) => {
    // Basalt broken into columns: black splits with a lit lip, and worn hatching.
    c.save();
    c.beginPath(); c.rect(ROCK.x, ROCK.y, ROCK.w, ROCK.h); c.clip();
    for (let i = 0; i < 26; i++) {
      const x = (i * 41) % 112, y = (i * 23) % 80, dx = ((i * 7) % 19) - 9, dy = 8 + ((i * 11) % 15);
      c.fillStyle = '#ffc0a0';
      stroke(c, x + 1.4, y + 1, dx, dy, 2.4);
      c.fillStyle = INK;
      stroke(c, x, y, dx, dy, 4);
      stroke(c, x + dx * 0.5, y + dy * 0.5, dy * 0.5, -dx * 0.4, 2.2);
    }
    c.restore();
    hatch(c, ROCK, '#1c0820', 40, 8, 1.2, 9);
    hatch(c, METAL, '#241438', 30, 8, 0.9, 4);
  });
  const core = body.add('h_core', 'root', [0, 0.72, -0.05]).name;
  const chest = body.add('h_chest', core, [0, 0.76, 0.12]).name;
  const hips = body.add('h_hips', core, [0, 0.74, -0.28]).name;
  const s = body.skin, g = body.glow;
  // Deep chest, pinched loin, narrow haunches: all the weight up front.
  s.loft(HIDE, [
    { p: [0, 0.74, -0.62], r: [0.07, 0.08], s: hips, c: PLATE },
    { p: [0, 0.74, -0.45], r: [0.19, 0.19], s: hips },
    { p: [0, 0.72, -0.24], r: [0.15, 0.15], s: [hips, core, 0.5] },
    { p: [0, 0.73, -0.02], r: [0.19, 0.21], s: [core, chest, 0.5] },
    { p: [0, 0.73, 0.22], r: [0.29, 0.3], s: chest },
    { p: [0, 0.76, 0.42], r: [0.24, 0.27], s: chest },
    { p: [0, 0.82, 0.54], r: [0.13, 0.15], s: chest },
  ], { sides: 9, rect: ROCK, twist: Math.PI, along: FACET, round: FACET });
  for (const side of [-1, 1]) {
    // Shoulder and haunch slabs.
    s.loft(PLATE, [
      { p: [side * 0.2, 0.96, 0.2], r: [0.03, 0.05], s: chest }, { p: [side * 0.27, 0.86, 0.26], r: [0.08, 0.17], s: chest },
      { p: [side * 0.27, 0.68, 0.3], r: [0.08, 0.13], s: chest }, { p: [side * 0.23, 0.55, 0.28], r: [0.03, 0.05], s: chest },
    ], { sides: 6, rect: ROCK, along: FACET });
    s.loft(PLATE, [
      { p: [side * 0.12, 0.89, -0.4], r: [0.03, 0.05], s: hips }, { p: [side * 0.19, 0.8, -0.43], r: [0.07, 0.15], s: hips },
      { p: [side * 0.18, 0.62, -0.4], r: [0.05, 0.09], s: hips },
    ], { sides: 6, rect: ROCK, along: FACET });
    // Molten seams: forked lines following the slabs and ribs.
    const seam = (pts: readonly V3[], w: number, bone: string): void => { tongue(g, SEAM, pts, pts.map((_, i) => (i === 0 || i === pts.length - 1 ? 0.004 : w)), bone, { colors: pts.map((_, i) => (i === 1 ? HOT : SEAM)) }); };
    seam([[side * 0.29, 0.95, 0.19], [side * 0.34, 0.83, 0.28], [side * 0.34, 0.74, 0.22], [side * 0.33, 0.62, 0.3]], 0.019, chest);
    seam([[side * 0.34, 0.83, 0.28], [side * 0.33, 0.8, 0.39], [side * 0.27, 0.66, 0.43]], 0.011, chest);
    seam([[side * 0.19, 0.83, 0.0], [side * 0.21, 0.72, 0.04], [side * 0.18, 0.62, -0.03]], 0.012, core);
    seam([[side * 0.16, 0.82, -0.14], [side * 0.18, 0.71, -0.1], [side * 0.14, 0.62, -0.18]], 0.01, core);
    seam([[side * 0.21, 0.89, -0.36], [side * 0.27, 0.78, -0.45], [side * 0.25, 0.71, -0.38], [side * 0.23, 0.62, -0.45]], 0.014, hips);
  }
  // The throat and belly still banked hot.
  tongue(g, EMBER, [[0, 0.62, 0.52], [0, 0.45, 0.34], [0, 0.46, 0.14], [0, 0.55, -0.04]], [0.02, 0.035, 0.028, 0.004], chest);

  // ---- legs
  for (const l of LEGS) {
    const x = X(l), P = (p: [number, number], dx = 0): V3 => [x + dx, p[1], p[0]];
    body.add(l.upper, l.front ? chest : hips, P(l.root));
    body.add(l.lower, l.upper, P(l.joint));
    body.add(l.paw, l.lower, P(l.end));
    const out = l.side * 0.02;
    s.loft(HIDE, [
      { p: P([l.root[0], l.root[1] + 0.06]), r: [0.07, 0.11], s: l.upper, c: PLATE },
      { p: P([(l.root[0] + l.joint[0]) / 2, (l.root[1] + l.joint[1]) / 2], out), r: l.front ? [0.085, 0.11] : [0.095, 0.15], s: l.upper },
      { p: P(l.joint, out), r: l.front ? [0.065, 0.075] : [0.06, 0.08], s: [l.upper, l.lower, 0.5] },
      { p: P([(l.joint[0] + l.end[0]) / 2, (l.joint[1] + l.end[1]) / 2], out), r: l.front ? [0.07, 0.08] : [0.055, 0.065], s: l.lower, c: PLATE },
      { p: P(l.end, out), r: [0.048, 0.052], s: [l.lower, l.paw, 0.5], c: PLATE },
      { p: P([l.foot[0] - 0.02, l.foot[1] + 0.06], out), r: [0.07, 0.075], s: l.paw },
      { p: P([l.foot[0] + 0.05, 0.035], out), r: [0.092, 0.05], s: l.paw },
    ], { sides: 7, rect: ROCK });
    for (const t of [-0.05, 0.005, 0.06]) tongue(s, CLAW, [P([l.foot[0] + 0.08, 0.055], out + t), P([l.foot[0] + 0.16, 0.05], out + t * 1.3), P([l.foot[0] + 0.19, 0.004], out + t * 1.4)], [0.02, 0.014, 0.001], l.paw);
    // Elbow and hock spurs, and a seam down the outside.
    tongue(s, PLATE, [P(l.joint, l.side * 0.05), P([l.joint[0] - 0.1, l.joint[1] + 0.03], l.side * 0.08), P([l.joint[0] - 0.17, l.joint[1] + 0.11], l.side * 0.09)], [0.035, 0.018, 0.001], l.lower, { colors: [PLATE, HIDE, GOLD] });
    tongue(g, SEAM, [P([l.joint[0], l.joint[1] - 0.04], l.side * 0.083), P([(l.joint[0] + l.end[0]) / 2 + 0.02, (l.joint[1] + l.end[1]) / 2], l.side * 0.088), P([l.end[0], l.end[1] + 0.02], l.side * 0.069)], [0.003, 0.012, 0.003], l.lower);
  }

  // ---- neck, skull and jaw
  const neck = body.add('h_neck', chest, [0, 0.85, 0.46]).name;
  const head = body.add('h_head', neck, [0, 0.99, 0.68]).name;
  const jaw = body.add('h_jaw', head, [0, 0.93, 0.72]).name;
  s.loft(HIDE, [
    { p: [0, 0.78, 0.4], r: [0.19, 0.21], s: chest }, { p: [0, 0.9, 0.55], r: [0.13, 0.155], s: neck },
    { p: [0, 0.99, 0.68], r: [0.11, 0.12], s: [neck, head, 0.5] }, { p: [0, 1.01, 0.75], r: [0.1, 0.1], s: head },
  ], { sides: 9, rect: ROCK, twist: Math.PI });
  // A broad brow over a long blunt muzzle.
  s.loft(HIDE, [
    { p: [0, 1.015, 0.67], r: [0.1, 0.09], s: head }, { p: [0, 1.02, 0.78], r: [0.14, 0.11], s: head }, { p: [0, 1.0, 0.88], r: [0.1, 0.075], s: head },
    { p: [0, 0.985, 1.0], r: [0.075, 0.055], s: head }, { p: [0, 0.98, 1.08], r: [0.058, 0.043], s: head, c: PLATE },
  ], { sides: 8, rect: ROCK, along: FACET });
  s.ball(INK, [0, 0.998, 1.085], [0.04, 0.03, 0.028], head, { sides: 6, rows: 4 });
  s.loft(PLATE, [
    { p: [0, 0.93, 0.7], r: [0.09, 0.045], s: jaw }, { p: [0, 0.905, 0.85], r: [0.077, 0.032], s: jaw }, { p: [0, 0.9, 1.02], r: [0.043, 0.022], s: jaw },
  ], { sides: 7, rect: ROCK });
  // Fire behind the teeth.
  tongue(g, MOUTH, [[0, 0.945, 0.74], [0, 0.93, 0.87], [0, 0.925, 0.98]], [[0.055, 0.016], [0.05, 0.012], 0.002], jaw);
  for (const side of [-1, 1]) {
    for (const [z, h] of [[1.04, 0.055], [0.98, 0.032], [0.91, 0.042]] as const) {
      const x = side * (0.03 + (1.04 - z) * 0.28);
      s.spike(CLAW, [x, 0.955, z], [x * 1.05, 0.955 - h, z + 0.008], 0.014, head);
      s.spike(CLAW, [x * 0.9, 0.915, z - 0.035], [x * 0.95, 0.915 + h * 0.8, z - 0.032], 0.012, jaw);
    }
    // Eyes under a horned brow.
    g.tri(HOT, [side * 0.05, 1.05, 0.895], [side * 0.125, 1.082, 0.835], [side * 0.11, 1.038, 0.85], head);
    tongue(s, PLATE, [[side * 0.025, 1.07, 0.93], [side * 0.1, 1.105, 0.85], [side * 0.15, 1.14, 0.73], [side * 0.19, 1.22, 0.62]], [0.018, 0.033, 0.022, 0.002], head, { colors: [PLATE, PLATE, HIDE, GOLD], along: HARD });
    // Ears pinned back, sharp.
    tongue(s, HIDE, [[side * 0.09, 1.08, 0.72], [side * 0.15, 1.2, 0.66], [side * 0.17, 1.33, 0.55]], [[0.045, 0.025], [0.028, 0.016], 0.002], head, { colors: [HIDE, PLATE, PLATE] });
    g.tri(EMBER, [side * 0.1, 1.1, 0.74], [side * 0.155, 1.22, 0.668], [side * 0.145, 1.12, 0.68], head);
    tongue(g, SEAM, [[side * 0.1, 1.0, 0.89], [side * 0.14, 0.985, 0.8], [side * 0.12, 0.95, 0.69]], [0.003, 0.012, 0.003], head);
  }
  // ---- the collar, studded, and what is left of its chain
  s.loft(IRON, [{ p: [0, 0.865, 0.515], r: [0.158, 0.182], s: neck }, { p: [0, 0.92, 0.59], r: [0.15, 0.175], s: neck }], { sides: 12, open: true, rect: METAL, along: HARD });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, x = Math.sin(a) * 0.152, y = Math.cos(a) * 0.14;
    s.spike(GOLD, [x, 0.892 + y, 0.552 - y * 0.62], [x * 1.62, 0.892 + y * 1.62, 0.552 - y], 0.025, neck);
  }
  const hang = body.chain('h_link', neck, [[0.03, 0.71, 0.64], [0.05, 0.4, 0.68]], { stiff: 0.08, gravity: 9, hang: 1 })[0]!;
  links(s, IRON, [0.03, 0.73, 0.64], [0.05, 0.42, 0.68], 5, 0.03, hang);
  // ---- the crest: black blades with fire between them, longest over the shoulders
  const manes: string[] = [];
  const crest: [string, number, number, number][] = [[head, 1.1, 0.7, 0.2], [neck, 1.06, 0.56, 0.3], [chest, 1.02, 0.34, 0.38], [chest, 1.0, 0.12, 0.32], [core, 0.91, -0.1, 0.21], [hips, 0.91, -0.34, 0.16]];
  crest.forEach(([parent, y, z, h], i) => {
    const flame = body.add(`h_mane${i}`, parent, [0, y, z]).name;
    manes.push(flame);
    tongue(s, PLATE, [[0, y - 0.06, z + 0.03], [0, y + h * 0.45, z - h * 0.35], [0, y + h * 0.7, z - h * 0.95]], [[0.035, 0.07], [0.018, 0.04], 0.002], parent, { colors: [PLATE, HIDE, GOLD], along: HARD });
    for (const side of [-1, 1]) {
      tongue(g, EMBER, [[side * 0.05, y - 0.03, z - 0.02], [side * (0.09 + h * 0.2), y + h * 0.5, z - h * 0.2], [side * (0.08 + h * 0.25), y + h * 0.6, z - h * 0.65], [side * (0.11 + h * 0.3), y + h * 0.95, z - h * 0.9]],
        [[0.03, 0.055], [0.024, 0.05], [0.012, 0.028], 0.002], flame, { colors: [HOT, SEAM, EMBER, EMBER] });
    }
    tongue(g, SEAM, [[0, y - 0.02, z - 0.07], [0, y + h * 0.35, z - h * 0.65], [0, y + h * 0.3, z - h * 1.15]], [[0.016, 0.05], [0.009, 0.027], 0.002], flame, { colors: [HOT, SEAM, EMBER] });
  });
  // ---- tail, sprung, ending in a brand
  const tailAt: V3[] = [[0, 0.79, -0.6], [0, 0.88, -0.82], [0, 0.9, -1.02], [0, 1.02, -1.18]];
  const tail = body.chain('h_tail', hips, tailAt, { stiff: 0.55, gravity: 1.5, damp: 0.85 });
  s.loft(HIDE, tailAt.map((p, i) => ({ p, r: [0.06, 0.042, 0.03, 0.012][i]!, s: i === 0 ? hips : tail[i - 1]! })), { sides: 6, rect: ROCK });
  for (const [dx, dy, dz] of [[0, 0.26, -0.14], [0.09, 0.12, -0.2], [-0.09, 0.12, -0.2], [0, 0.02, -0.22]] as const) {
    tongue(g, SEAM, [[0, 0.95, -1.1], [dx * 0.8, 1.0 + dy * 0.45, -1.1 + dz * 0.5], [dx, 1.0 + dy, -1.1 + dz]], [[0.035, 0.035], [0.028, 0.028], 0.002], tail[tail.length - 1]!, { colors: [HOT, SEAM, EMBER] });
  }

  // A head heavy enough to read at a distance.
  body.bone(head).scale.setScalar(HEAD);

  // The bite is the weapon: its trail and tell ride on the muzzle.
  body.bone(head).add(body.tip, body.base);
  body.tip.position.set(0, -0.03, 0.42);
  body.base.position.set(0, -0.03, 0.04);

  // ---- movement
  const bones = new Map([core, chest, hips, neck, head, jaw, ...manes, ...LEGS.flatMap((l) => [l.upper, l.lower, l.paw])].map((n) => [n, body.bone(n)] as const));
  const B = (n: string) => bones.get(n)!;
  /** Channels eased toward each frame, so no change of state ever snaps. */
  const c = { y: 0, pitch: 0, roll: 0, yaw: 0, z: 0, neck: 0, head: 0, jaw: 0, flex: 0 };
  const want = { ...c };
  const feet = LEGS.map(() => ({ z: 0, y: 0, x: 0 }));
  const aim = LEGS.map(() => ({ z: 0, y: 0, x: 0 }));
  let gait = 0, run = 0, moving = 0, lastX = 0, lastZ = 0, forward = 1, seen = false;

  /** Two bones reaching for a point in the leg's own plane, the joint bent ahead (knee) or behind (elbow). */
  const solve = (l: Leg, ty: number, tz: number, parentPitch: number): void => {
    const a = Math.hypot(l.joint[0] - l.root[0], l.joint[1] - l.root[1]), b = Math.hypot(l.end[0] - l.joint[0], l.end[1] - l.joint[1]);
    const d = MathUtils.clamp(Math.hypot(tz, ty), Math.abs(a - b) + 0.01, (a + b) * 0.995);
    // Angles are measured from straight down, forward positive.
    const to = Math.atan2(tz, -ty);
    const open = Math.acos(MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const first = to + (l.front ? -open : open);
    const second = Math.atan2(Math.sin(to) * d - Math.sin(first) * a, Math.cos(to) * d - Math.cos(first) * a);
    const rest1 = Math.atan2(l.joint[0] - l.root[0], l.root[1] - l.joint[1]), rest2 = Math.atan2(l.end[0] - l.joint[0], l.joint[1] - l.end[1]);
    const u = -(first - rest1), v = -(second - rest2) - u;
    B(l.upper).rotation.x = u - parentPitch;
    B(l.lower).rotation.x = v;
    B(l.paw).rotation.x = -(u + v);
  };

  body.ownPosture = true;
  body.extra = ({ dt, time, state, stateTime, anim, windup, active, speed, reduced, k }: Pose) => {
    if (state === 'held') return;
    const g0 = body.group.position;
    if (seen && dt > 0) {
      const dx = g0.x - lastX, dz = g0.z - lastZ, yaw = body.group.rotation.y;
      const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      if (Math.abs(along) > 0.002) forward = along < 0 ? -1 : 1;
    }
    lastX = g0.x; lastZ = g0.z; seen = true;

    const walking = state === 'move' ? Math.min(1, speed / 0.7) : anim === 'charge' && active ? 1 : 0;
    moving += (walking - moving) * (1 - Math.exp(-dt * 12));
    run += (MathUtils.smoothstep(speed, 2.6, 4.2) - run) * (1 - Math.exp(-dt * 8));
    const stride = MathUtils.lerp(0.95, 1.9, run);
    gait = (gait + (Math.max(speed, 0.5) * dt) / stride) % 1;
    const wave = Math.sin(gait * Math.PI * 2);
    const breath = Math.sin(time * 3.1);

    // The stance of the moment.
    want.y = breath * 0.008; want.pitch = 0; want.roll = 0; want.yaw = 0; want.z = 0; want.flex = 0;
    want.neck = breath * 0.03; want.head = 0.06; want.jaw = 0.1 + Math.max(0, breath) * 0.12;
    let ease = 16, lift = 0, spin = 0;
    for (let i = 0; i < 4; i++) {
      const l = LEGS[i]!;
      const f = aim[i]!;
      f.x = 0; f.z = l.foot[0]; f.y = l.foot[1];
      if (moving > 0.01) {
        const u = (gait + MathUtils.lerp(l.trot, l.gallop, run > 0.5 ? 1 : 0)) % 1;
        const duty = MathUtils.lerp(0.55, 0.36, run);
        const span = stride * duty * 0.85;
        let along: number, up = 0;
        if (u < duty) along = span * (0.5 - u / duty);
        else {
          const v = (u - duty) / (1 - duty);
          along = span * (-0.5 + v * v * (3 - 2 * v));
          up = Math.sin(Math.PI * v) * MathUtils.lerp(0.14, 0.28, run);
        }
        f.z += along * forward * moving;
        f.y += up * moving;
      }
    }
    if (moving > 0.01) {
      want.y += moving * MathUtils.lerp(Math.abs(wave) * 0.035, Math.sin(gait * Math.PI * 2 - 0.5) * 0.09, run);
      want.pitch += moving * run * Math.cos(gait * Math.PI * 2) * 0.13;
      want.flex = moving * run * wave * 0.2;
      want.neck += moving * (0.15 + run * 0.2);
      want.head -= moving * run * 0.1;
      want.jaw += moving * 0.15;
    }
    if (state === 'notice') { want.neck = -0.45; want.head = 0.1; want.jaw = 0.55; want.pitch = -0.1; }
    if (state === 'strike' && anim) {
      const winding = windup >= 0;
      const on = winding ? MathUtils.smoothstep(windup, 0, 0.55) : 1;
      const back = !winding && !active ? MathUtils.smoothstep(k, 0.3, 1) : 0;
      const keep = 1 - back;
      const hit = active;
      ease = hit ? 34 : 14;
      if (anim === 'leap' || anim === 'charge') {
        if (winding) {
          // Down on the hocks, rump up, shoulders to the floor.
          want.y -= 0.24 * on; want.pitch = 0.16 * on; want.z = -0.14 * on; want.neck = 0.25 * on; want.head = -0.45 * on; want.jaw = 0.5 * on;
          aim[0]!.z += 0.14 * on; aim[1]!.z += 0.14 * on; aim[2]!.z += 0.12 * on; aim[3]!.z += 0.12 * on;
        } else if (anim === 'leap') {
          lift = hit ? Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.1)) * 0.5 : 0;
          want.pitch = (hit ? -0.35 + k * 0.6 : 0.2) * keep; want.neck = -0.1 * keep; want.jaw = (hit ? 0.9 : 0.2) * keep; want.y -= back > 0 ? 0 : hit ? 0 : 0.18 * keep; want.z = 0.12 * keep;
          for (let i = 0; i < 4; i++) {
      const l = LEGS[i]!;
            const f = aim[i]!;
            if (l.front) { f.z += (hit ? 0.45 : 0.2) * keep; f.y += (hit ? lift + 0.2 : 0) * keep; }
            else { f.z -= (hit ? 0.3 : 0) * keep; f.y += (hit ? lift + 0.08 : 0) * keep; }
          }
        } else { want.neck = 0.35 * keep; want.head = -0.3 * keep; want.jaw = 0.6 * keep; want.z = 0.1 * keep; }
      } else if (anim === 'slashR' || anim === 'slashL' || anim === 'sweep') {
        const side = anim === 'slashL' ? 0 : 1, sg = LEGS[side]!.side, f = aim[side]!;
        if (winding) {
          f.y += 0.55 * on; f.z += 0.1 * on; f.x = sg * 0.3 * on;
          want.roll = sg * 0.14 * on; want.yaw = -sg * 0.3 * on; want.neck = -0.1 * on; want.head = -0.15 * on; want.jaw = 0.55 * on; want.y -= 0.06 * on;
        } else {
          const sweep = hit ? MathUtils.smoothstep(k, 0, 0.45) : 1;
          f.y += MathUtils.lerp(0.55, 0.06, sweep) * keep; f.z += MathUtils.lerp(0.1, 0.5, Math.sin(sweep * Math.PI * 0.75)) * keep; f.x = sg * MathUtils.lerp(0.3, -0.35, sweep) * keep;
          want.yaw = sg * 0.35 * keep; want.roll = -sg * 0.1 * keep; want.jaw = 0.4 * keep; want.neck = 0.15 * keep; want.z = 0.12 * keep;
        }
      } else if (anim === 'spin') {
        if (winding) { want.yaw = -0.7 * on; want.y -= 0.14 * on; want.neck = 0.2 * on; want.jaw = 0.5 * on; }
        else spin = hit ? MathUtils.smoothstep(k, 0, 0.7) * Math.PI * 2 : 0;
      } else if (anim === 'shoot' || anim === 'throw' || anim === 'cast' || anim === 'roar') {
        if (winding) { want.neck = 0.45 * on; want.head = -0.2 * on; want.jaw = 0.15 * on; want.y -= 0.1 * on; }
        else { want.neck = -0.55 * keep; want.head = -0.15 * keep; want.jaw = 0.95 * keep; want.pitch = -0.12 * keep; }
      } else if (anim === 'slam' || anim === 'overhead' || anim === 'rise' || anim === 'kick' || anim === 'grab') {
        // Rears up and comes down on both forepaws.
        const rear = winding ? on : hit ? 1 - MathUtils.smoothstep(k, 0, 0.3) : 0;
        want.pitch = -0.55 * rear; want.y += 0.12 * rear - (winding ? 0 : 0.12 * keep * (1 - rear)); want.neck = (winding ? -0.15 : 0.35) * keep; want.jaw = 0.7 * keep; want.z = winding ? -0.12 * on : 0.14 * keep;
        for (let i = 0; i < 2; i++) { aim[i]!.y += 0.6 * rear; aim[i]!.z += 0.16 * rear + (winding ? 0 : 0.2 * keep * (1 - rear)); }
      } else {
        // The bite: head drawn back on a coiled neck, then thrown out.
        if (winding) { want.z = -0.16 * on; want.y -= 0.12 * on; want.pitch = 0.08 * on; want.neck = -0.3 * on; want.head = 0.3 * on; want.jaw = 0.85 * on; aim[0]!.z += 0.1 * on; aim[1]!.z += 0.1 * on; }
        else { want.z = 0.24 * keep; want.neck = 0.3 * keep; want.head = -0.3 * keep; want.jaw = (hit ? Math.max(0, 0.85 - k * 4) : 0.05) * keep + 0.05; want.pitch = 0.08 * keep; aim[0]!.z += 0.18 * keep; aim[1]!.z += 0.18 * keep; }
      }
    }
    if (state === 'hurt') {
      const hit = 1 - MathUtils.smoothstep(stateTime, 0.1, 0.4);
      want.pitch = -0.18 * hit; want.z = -0.18 * hit; want.roll = 0.18 * hit; want.neck = -0.4 * hit; want.head = 0.3 * hit; want.jaw = 0.7 * hit; ease = 30;
    }
    if (state === 'reeling') {
      const sway = Math.sin(time * 4);
      want.y = -0.1; want.roll = sway * 0.14; want.yaw = Math.sin(time * 2.6) * 0.18; want.neck = 0.55; want.head = 0.2 + sway * 0.12; want.jaw = 0.6;
      aim[0]!.x = 0.08; aim[1]!.x = -0.08;
      // The break itself: thrown up and back off its forefeet, landing in two uneven steps.
      const snap = 1 - MathUtils.smoothstep(stateTime, 0.12, 0.5);
      if (snap > 0) {
        ease = 26;
        want.pitch = -0.5 * snap; want.z = -0.3 * snap; want.y += 0.16 * snap; want.roll += 0.22 * snap; want.neck = MathUtils.lerp(want.neck, -0.6, snap); want.jaw = Math.max(want.jaw, snap);
        aim[0]!.y += 0.46 * snap; aim[1]!.y += 0.3 * snap; aim[0]!.z += 0.14 * snap;
      }
    }
    if (state === 'toppled') {
      // Flat on its chest, forepaws thrown out ahead; it shoves itself up again in the last of its time.
      const down = 1 - MathUtils.smoothstep(stateTime, 3.55, 4.2), shake = Math.sin(stateTime * 34) * 0.05 * (1 - down);
      want.y = -0.42 * down; want.pitch = 0.04 * down - 0.12 * MathUtils.smoothstep(stateTime, 3.5, 3.8) * down; want.roll = shake;
      want.neck = 0.55 * down; want.head = 0.05; want.jaw = 0.1 + (0.4 + Math.sin(time * 5) * 0.08) * down; ease = 12;
      for (let i = 0; i < 4; i++) {
        const l = LEGS[i]!; aim[i]!.z += (l.front ? 0.36 : 0.22) * down; aim[i]!.x = l.side * 0.12 * down; }
    }
    if (state === 'dying') {
      const fall = MathUtils.smoothstep(stateTime, 0, 0.45);
      want.roll = 1.5 * fall; want.y = -0.46 * fall; want.neck = 0.35; want.head = -0.1; want.jaw = 0.65; want.pitch = 0; ease = 20;
      for (let i = 0; i < 4; i++) {
      const l = LEGS[i]!; aim[i]!.z += l.front ? 0.2 : -0.18; aim[i]!.y += 0.14 * fall; }
    }

    const mixK = 1 - Math.exp(-ease * dt);
    for (const key in c) c[key as keyof typeof c] += (want[key as keyof typeof c] - c[key as keyof typeof c]) * mixK;
    const core3 = B(core);
    core3.position.set(0, 0.72 + c.y + lift, -0.05 + c.z);
    core3.rotation.set(c.pitch, c.yaw + spin, c.roll);
    B(chest).rotation.x = c.flex * 0.6;
    B(hips).rotation.x = -c.flex;
    B(neck).rotation.x = c.neck - c.pitch * 0.5;
    B(head).rotation.x = c.head - c.neck * 0.35;
    B(head).rotation.y = state === 'idle' && !reduced ? Math.sin(time * 0.7) * 0.28 : 0;
    B(jaw).rotation.x = c.jaw * 0.75;
    B(head).scale.setScalar(HEAD);
    for (let i = 0; i < manes.length; i++) {
      const n = manes[i]!;
      const flicker = reduced ? 0 : Math.sin(time * 13 + i * 1.9) * 0.07 + Math.sin(time * 7.3 + i) * 0.06;
      B(n).scale.set(1, 1 + flicker * 1.6 + (windup >= 0 ? windup * 0.25 : 0), 1);
      B(n).rotation.x = flicker - run * moving * 0.25;
    }
    const cos = Math.cos(c.pitch), sin = Math.sin(c.pitch);
    for (let i = 0; i < 4; i++) {
      const l = LEGS[i]!;
      const f = feet[i]!, to = aim[i]!;
      // Planted feet follow the stride exactly; everything else is eased in.
      const soft = state === 'move' && moving > 0.5 ? 1 : mixK;
      if (f.y === 0) { f.z = to.z; f.y = to.y; }
      f.z += (to.z - f.z) * soft; f.y += (to.y - f.y) * soft; f.x += (to.x - f.x) * mixK;
      // Where the leg hangs from, once the body has moved and pitched.
      const rz = l.root[0] + 0.05, ry = l.root[1] - 0.72;
      const oy = 0.72 + c.y + lift + ry * cos - rz * sin, oz = -0.05 + c.z + ry * sin + rz * cos;
      const dy = f.y + (l.end[1] - l.foot[1]) - oy, dz = f.z + (l.end[0] - l.foot[0]) - oz;
      const flex = l.front ? c.flex * 0.6 : -c.flex;
      solve(l, dy * cos - dz * sin, dz * cos + dy * sin, c.pitch + flex);
      B(l.upper).rotation.z = f.x * 1.4;
    }
  };
  body.finish(map);
  return body;
}
