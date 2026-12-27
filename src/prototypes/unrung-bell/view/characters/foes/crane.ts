/**
 * The Bronze Harpy: a marsh bird of verdigris and copper whose every feather is a blade. Not on the rig: it has
 * its own bones. Silhouette: two vast saw-toothed wings.
 */
import { MathUtils, Object3D, Vector3 } from 'three';
import { atlas, Body } from './body';
import type { Builder, Rect, Skin, V3 } from './build';
import { lerp3 } from './parts';
import { hatch, stroke, tongue } from './howler';
import { HARD } from '../shade';

const TEAL = '#22b39a', DEEP = '#137a80', NIGHT = '#1c4a6e', COPPER = '#ff8a34', RUST = '#e0602a', BRONZE = '#d8983c', GOLD = '#f6c85c', EYE = '#ffd21f', HONED = '#ff9c2c';
const BLADE: Rect = { x: 0, y: 0, w: 64, h: 112 }, SCALE: Rect = { x: 64, y: 0, w: 56, h: 112 };
/** Height of the body's centre above the foe's position. */
export const CRANE_MID = 0.45;

const along = new Vector3(), across = new Vector3();
/** One metal feather: a long pointed blade with a raised midrib, lying level. */
function feather(b: Builder, color: string, base: V3, tip: V3, width: number, skin: Skin): void {
  along.set(tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]);
  across.set(along.z, 0, -along.x).normalize().multiplyScalar(width / 2);
  const row = (t: number, l: number, r: number): V3[] => {
    const p = lerp3(base, tip, t);
    return [[p[0] + across.x * l, p[1], p[2] + across.z * l], [p[0], p[1] + width * 0.16 * (1 - t), p[2]], [p[0] - across.x * r, p[1], p[2] - across.z * r]];
  };
  b.sheet(color, [row(0, 0.6, 0.6), row(0.68, 1, 0.85), row(1, 0, 0)], skin, BLADE);
}
/** The honed end of a flight blade, still hot: it keeps the saw-edge visible when the wing is in shade. */
function honed(b: Builder, base: V3, tip: V3, width: number, skin: Skin): void {
  along.set(tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]);
  across.set(along.z, 0, -along.x).normalize().multiplyScalar(width * 0.42);
  const p = lerp3(base, tip, 0.58), end = lerp3(base, tip, 1.02);
  b.tri(HONED, [p[0] + across.x, p[1] + 0.006, p[2] + across.z], [p[0] - across.x, p[1] + 0.006, p[2] - across.z], end, skin);
}

export function crane(): Body {
  const body = new Body(0.9, { thigh: 0.1, shin: 0.1, ankle: 0.02, hipWidth: 0.1, hipsToSpine: 0.02, spineToChest: 0.02, chestToNeck: 0.02, neckToHead: 0.02, shoulderWidth: 0.1, shoulderUp: 0.02, upperArm: 0.05, foreArm: 0.05 },
    { hold: 'none', weight: 0 }, true);
  body.shade = 0.55;
  const map = atlas('crane', (c) => {
    // Beaten metal feather: a midrib, barbs raked toward the point, ink along both edges.
    const ink = '#0a2430';
    c.fillStyle = ink;
    stroke(c, 32, 0, 0, 108, 5);
    for (let y = 8; y < 92; y += 11) for (const s of [-1, 1]) stroke(c, 32, y, s * 24, 19, 2.4);
    for (const x of [2, 62]) stroke(c, x, 0, (32 - x) * 0.25, 100, 6);
    c.fillStyle = '#fff6d0';
    stroke(c, 36, 2, 0, 90, 2.6);
    // Breast: overlapping pointed scales.
    c.fillStyle = ink;
    for (let row = 0; row < 9; row++) for (let i = 0; i < 6; i++) {
      const x = SCALE.x + i * 12 + (row % 2 ? 6 : 0), y = row * 12;
      stroke(c, x - 6, y, 6.5, 13, 3);
      stroke(c, x + 6, y, -6.5, 13, 1.6);
    }
    hatch(c, { x: SCALE.x, y: 0, w: 12, h: 112 }, ink, 20, 9, 1.2, 4);
    hatch(c, { x: SCALE.x + 44, y: 0, w: 12, h: 112 }, ink, 20, 9, 1.9, 8);
  });
  const y = CRANE_MID;
  const b = body.add('body', 'root', [0, y, 0]).name;
  const s = body.skin;
  // A deep keeled breast, narrowing to the tail.
  s.loft(TEAL, [
    { p: [0, y + 0.03, -0.27], r: [0.035, 0.035], s: b, c: NIGHT },
    { p: [0, y + 0.01, -0.14], r: [0.095, 0.095], s: b, c: DEEP },
    { p: [0, y, 0.02], r: [0.15, 0.17], s: b },
    { p: [0, y - 0.005, 0.15], r: [0.14, 0.16], s: b },
    { p: [0, y + 0.04, 0.26], r: [0.07, 0.08], s: b },
  ], { sides: 10, rect: SCALE, twist: Math.PI });
  // Back spines.
  for (const [z, h] of [[0.08, 0.2], [-0.04, 0.24], [-0.15, 0.17]] as const) tongue(s, BRONZE, [[0, y + 0.12, z], [0, y + 0.12 + h * 0.7, z - h * 0.4], [0, y + 0.12 + h, z - h * 0.95]], [[0.02, 0.045], [0.01, 0.022], 0.002], b, { colors: [BRONZE, GOLD, GOLD], along: HARD });
  // Neck in an S, the head drawn back over it.
  const n0: V3 = [0, y + 0.02, 0.2], n1: V3 = [0, y + 0.3, 0.4], n2: V3 = [0, y + 0.56, 0.5];
  const neck = body.add('neck', b, n0).name, head = body.add('head', neck, n2).name;
  s.loft(TEAL, [
    { p: n0, r: 0.085, s: neck }, { p: [0, y + 0.16, 0.36], r: 0.058, s: neck }, { p: n1, r: 0.045, s: neck },
    { p: [0, y + 0.45, 0.43], r: 0.042, s: neck }, { p: n2, r: 0.05, s: [neck, head, 0.6] }, { p: [0, y + 0.6, 0.55], r: 0.052, s: head },
  ], { sides: 8, rect: SCALE, twist: Math.PI });
  // Copper hackles down the back of the neck.
  for (const [py, pz] of [[0.52, 0.47], [0.4, 0.38], [0.25, 0.34]] as const) tongue(s, COPPER, [[0, y + py, pz], [0, y + py + 0.01, pz - 0.11], [0, y + py + 0.09, pz - 0.2]], [[0.022, 0.032], [0.011, 0.016], 0.002], neck);
  s.ball(DEEP, [0, y + 0.6, 0.56], [0.082, 0.078, 0.095], head);
  // A heavy hooked beak of bronze, and the jaw under it.
  tongue(s, GOLD, [[0, y + 0.605, 0.61], [0, y + 0.6, 0.73], [0, y + 0.54, 0.83], [0, y + 0.44, 0.855], [0, y + 0.39, 0.815]],
    [[0.055, 0.052], [0.038, 0.04], [0.024, 0.03], [0.012, 0.018], 0.002], head, { colors: [BRONZE, BRONZE, GOLD, GOLD, GOLD], along: HARD });
  tongue(s, RUST, [[0, y + 0.55, 0.61], [0, y + 0.51, 0.71], [0, y + 0.5, 0.77]], [[0.038, 0.022], [0.02, 0.013], 0.002], head, { along: HARD });
  for (const x of [1, -1]) {
    // Brow plate running back into a blade crest, and a lamp of an eye under it.
    tongue(s, BRONZE, [[x * 0.035, y + 0.62, 0.66], [x * 0.085, y + 0.67, 0.56], [x * 0.11, y + 0.76, 0.42], [x * 0.14, y + 0.87, 0.27]], [[0.014, 0.014], [0.016, 0.026], [0.009, 0.018], 0.002], head, { colors: [GOLD, BRONZE, COPPER, GOLD], along: HARD });
    body.glow.tri(EYE, [x * 0.077, y + 0.615, 0.645], [x * 0.092, y + 0.632, 0.565], [x * 0.085, y + 0.585, 0.585], head);
    body.glow.tri(EYE, [x * 0.077, y + 0.615, 0.645], [x * 0.085, y + 0.585, 0.585], [x * 0.076, y + 0.592, 0.628], head);
  }
  tongue(s, COPPER, [[0, y + 0.66, 0.59], [0, y + 0.77, 0.47], [0, y + 0.86, 0.33], [0, y + 0.99, 0.22]], [[0.015, 0.02], [0.013, 0.036], [0.008, 0.022], 0.002], head, { colors: [BRONZE, COPPER, RUST, GOLD] });
  // Legs tucked under, talons forward: their own bone so they fold when it falls.
  const legs = body.add('legs', b, [0, y - 0.1, 0]).name;
  for (const x of [1, -1]) {
    tongue(s, DEEP, [[x * 0.08, y - 0.07, 0.01], [x * 0.115, y - 0.19, -0.05], [x * 0.1, y - 0.23, 0]], [0.062, 0.04, 0.022], legs, { sides: 6 });
    tongue(s, GOLD, [[x * 0.1, y - 0.23, -0.005], [x * 0.1, y - 0.33, 0.06]], [0.022, 0.018], legs, { sides: 5, along: HARD });
    const foot: V3 = [x * 0.1, y - 0.33, 0.06];
    for (const [tx, tz] of [[-0.06, 0.12], [0.01, 0.15], [0.08, 0.11], [0, -0.09]] as const) {
      tongue(s, BRONZE, [foot, [foot[0] + x * tx * 0.7, foot[1] - 0.01, foot[2] + tz * 0.7], [foot[0] + x * tx, foot[1] - 0.085, foot[2] + tz]], [0.019, 0.013, 0.001], legs, { colors: [BRONZE, BRONZE, GOLD] });
    }
  }
  // Tail: a fan of long blades.
  const tail = body.add('tail', b, [0, y, -0.18]).name;
  ([[0, 0.5, -0.72], [0.17, 0.34, -0.72], [-0.17, 0.34, -0.72], [0.3, 0.13, -0.64], [-0.3, 0.13, -0.64]] as const).forEach(([x, up, z], i) => {
    feather(s, i === 0 ? GOLD : i < 3 ? COPPER : RUST, [x * 0.15, y + 0.03 - i * 0.004, -0.18], [x, y + up, z], 0.13, tail);
  });
  // Wings: an inner and an outer span each, so a beat travels out to the point.
  for (const x of [1, -1]) {
    const name = x > 0 ? 'wingL' : 'wingR';
    const root: V3 = [x * 0.09, y + 0.08, 0.1], mid: V3 = [x * 0.52, y + 0.23, 0.17], end: V3 = [x * 1.08, y + 0.46, -0.18];
    const wing = body.add(name, b, [x * 0.07, y + 0.08, 0]).name;
    const outer = body.add(`${name}2`, wing, [x * 0.49, y + 0.19, -0.08]).name;
    const wrist: V3 = [x * 0.78, y + 0.37, 0.07];
    // Flight blades hang down and back from the leading edge, so the whole saw shows from in front.
    for (let i = 0; i < 6; i++) {
      const t = i / 5.6, from = lerp3(root, mid, t);
      const long = i % 2 ? 0.48 : 0.64;
      const base: V3 = [from[0], from[1] - 0.012, from[2] - 0.04 - i * 0.002], end: V3 = [from[0] + x * (0.03 + t * 0.12), from[1] - long * 0.74, from[2] - long * 0.68];
      feather(s, i % 2 ? RUST : COPPER, base, end, 0.17, wing);
      honed(body.glow, base, end, 0.17, wing);
    }
    const primaries: [V3, V3][] = [
      [lerp3(mid, wrist, 0.0), [x * 0.66, y - 0.2, -0.36]], [lerp3(mid, wrist, 0.35), [x * 0.78, y - 0.02, -0.28]],
      [lerp3(mid, wrist, 0.7), [x * 0.99, y - 0.14, -0.42]], [lerp3(mid, wrist, 1), [x * 1.04, y + 0.05, -0.3]],
      [lerp3(wrist, end, 0.3), [x * 1.25, y - 0.01, -0.42]], [lerp3(wrist, end, 0.55), [x * 1.25, y + 0.19, -0.3]],
      [lerp3(wrist, end, 0.75), [x * 1.38, y + 0.24, -0.36]],
    ];
    primaries.forEach(([from, to], i) => {
      const base: V3 = [from[0], from[1] - 0.01, from[2] - 0.02 - i * 0.002], width = i % 2 ? 0.14 : 0.17;
      feather(s, i % 2 ? RUST : COPPER, base, to, width, outer);
      honed(body.glow, base, to, width, outer);
    });
    feather(s, GOLD, [x * 0.96, y + 0.425, -0.08], [x * 1.36, y + 0.6, -0.16], 0.11, outer);
    // Coverts over their roots.
    for (let i = 0; i < 5; i++) {
      const from = lerp3(root, mid, i / 4.5);
      feather(s, i % 2 ? DEEP : TEAL, [from[0], from[1] + 0.008, from[2]], [from[0] + x * 0.09, from[1] - 0.17, from[2] - 0.24], 0.15, wing);
    }
    for (let i = 0; i < 5; i++) {
      const from = i < 3 ? lerp3(mid, wrist, i / 2.6) : lerp3(wrist, end, (i - 3) / 2.6);
      feather(s, i % 2 ? DEEP : TEAL, [from[0], from[1] + 0.008, from[2]], [from[0] + x * 0.16, from[1] - 0.16 + i * 0.012, from[2] - 0.22 + i * 0.02], 0.13, outer);
    }
    // The bronze leading edge, with a barb at every joint.
    tongue(s, BRONZE, [root, lerp3(root, mid, 0.55), mid], [[0.04, 0.05], [0.028, 0.038], [0.026, 0.035]], wing, { sides: 6, colors: [BRONZE, BRONZE, GOLD], along: HARD });
    tongue(s, BRONZE, [mid, wrist, end], [[0.026, 0.035], [0.02, 0.028], 0.004], outer, { sides: 6, colors: [GOLD, BRONZE, GOLD], along: HARD });
    // A line of forge heat along the front of the wing.
    const hot = (p: V3): V3 => [p[0], p[1] + 0.012, p[2] + 0.038];
    tongue(body.glow, HONED, [hot(root), hot(lerp3(root, mid, 0.55)), hot(mid)], [0.012, 0.018, 0.018], wing);
    tongue(body.glow, HONED, [hot(mid), hot(wrist), hot(end)], [0.018, 0.015, 0.002], outer);
    for (const [at, skin, h] of [[lerp3(root, mid, 0.55), wing, 0.11], [mid, outer, 0.17], [wrist, outer, 0.13]] as const) {
      tongue(s, GOLD, [at, [at[0] + x * h * 0.15, at[1] + h * 0.45, at[2] + h * 0.55], [at[0] + x * h * 0.7, at[1] + h * 0.7, at[2] + h * 0.7]], [0.024, 0.014, 0.001], skin, { along: HARD });
    }
    const tip = new Object3D();
    tip.position.set(x * 0.59, 0.27, -0.1);
    body.bone(outer).add(tip);
    if (x < 0) { body.tip.position.copy(tip.position); body.bone(outer).add(body.tip); body.base.position.set(0, 0.02, 0); body.bone(outer).add(body.base); }
  }
  body.ownPosture = true;
  body.extra = ({ time, dt, state, k, stateTime, anim, windup, active, speed, reduced }) => {
    const core = body.bone(b);
    const dead = state === 'dying', still = state === 'held';
    const down = state === 'toppled';
    if (still) return;
    core.rotation.y = body.bone('head').rotation.z = body.bone('neck').rotation.z = 0;
    for (const name of ['wingL', 'wingR']) body.bone(name).rotation.x = 0;
    if (state === 'reeling' || down) {
      broken(stateTime, stateTime / (k || 1), time, dt, down);
      return;
    }
    const rate = dead ? 3 : state === 'strike' ? 11 : 5 + Math.min(3, speed);
    const beat = Math.sin(time * rate);
    let lift = beat * 0.42, pitch = Math.min(0.3, speed * 0.05), neckX = 0, raise = 0;
    if (windup >= 0) { lift = 0.55 + windup * 0.45; neckX = -0.5 * windup; raise = windup * 0.15; pitch = -0.35 * windup; }
    else if (active) { lift = anim === 'shoot' || anim === 'throw' ? -0.75 : 0.5; neckX = 0.5; pitch = anim === 'leap' || anim === 'charge' || anim === 'thrust' ? 0.75 : 0.2; }
    if (state === 'hurt') pitch = -0.4;
    const fallen = dead ? Math.min(1, stateTime * 2) : 0;
    const ease = 1 - Math.exp(-18 * dt);
    core.position.y = y + raise + (reduced ? 0 : Math.sin(time * rate - 1) * -0.04) - fallen * (y - 0.14);
    core.rotation.x += (pitch - core.rotation.x) * ease;
    core.rotation.z = fallen * 0.5;
    for (const x of [1, -1]) {
      const name = x > 0 ? 'wingL' : 'wingR';
      const flap = fallen ? -0.35 + Math.sin(time * 2 + x) * 0.05 : lift;
      const inner = body.bone(name), outer = body.bone(`${name}2`);
      inner.rotation.z += (x * flap - inner.rotation.z) * ease;
      outer.rotation.z += (x * (flap * 0.55 + (fallen ? 0 : Math.cos(time * rate) * 0.22)) - outer.rotation.z) * ease;
    }
    body.bone('neck').rotation.x += (neckX + fallen * 0.9 - body.bone('neck').rotation.x) * ease;
    body.bone('head').rotation.x = beat * 0.05 + fallen * 0.4;
    body.bone('tail').rotation.x = beat * 0.1;
    body.bone(legs).rotation.x = fallen * -1.5;
  };
  /**
   * Posture gone: it tumbles out of the air, hits, and sprawls with its wings on the stones; knocked down it lies
   * flat, neck stretched out. Either way it beats itself back up at the end.
   */
  function broken(t: number, length: number, time: number, dt: number, flat: boolean): void {
    const core = body.bone(b), neck = body.bone('neck'), head = body.bone('head');
    const fall = Math.min(1, t / (flat ? 0.22 : 0.4));
    const since = Math.max(0, t - (flat ? 0.22 : 0.4));
    // The landing rings through it and dies away.
    const jar = fall < 1 ? 0 : Math.exp(-since * 6) * Math.cos(since * 17);
    const left = Number.isFinite(length) ? length - t : 9;
    const rise = MathUtils.smoothstep((flat ? 0.8 : 1.1) - left, 0, flat ? 0.8 : 1.1);
    const tumble = flat ? 0 : (1 - fall) * Math.min(1, t * 20);
    // Now and then a wing scrabbles for lift and gives up.
    const flail = Math.pow(Math.max(0, Math.sin(t * (flat ? 2.1 : 3.3))), 6) * (1 - rise) * (fall < 1 ? 0 : 1);
    const beat = Math.sin(time * 14) * rise;
    const rest = flat ? 0.19 : 0.29;
    const breath = Math.sin(time * (flat ? 3.5 : 6)) * (1 - rise);
    core.position.y = y + (rest - y) * fall * fall + Math.abs(jar) * 0.13 + breath * 0.012 + rise * (y - rest);
    const ease = 1 - Math.exp(-22 * dt);
    core.rotation.x += ((flat ? 0.12 : -0.22) * (1 - rise) - tumble * 0.9 + jar * 0.3 - core.rotation.x) * ease;
    core.rotation.z = ((flat ? 0.34 : 0.17 + Math.sin(t * 2.2) * 0.12) * fall + Math.sin(t * 13) * 0.7 * tumble + jar * 0.2) * (1 - rise);
    core.rotation.y = Math.sin(t * 9) * 0.5 * tumble;
    for (const x of [1, -1]) {
      const name = x > 0 ? 'wingL' : 'wingR';
      const inner = body.bone(name), outer = body.bone(`${name}2`);
      // One wing lies worse than the other.
      const lie = flat ? -0.34 : x > 0 ? -0.22 : -0.42;
      const flap = fall < 1 ? 1.15 - (x > 0 ? 0 : 0.5) * fall : (lie + jar * 0.75 + (x > 0 ? flail * 0.6 : 0)) * (1 - rise) + (0.25 + beat * 0.75) * rise;
      inner.rotation.z += (x * flap - inner.rotation.z) * ease;
      outer.rotation.z += (x * (flap * 0.4 + (flat ? -0.1 : 0.12) * (1 - rise) - jar * 0.5 + Math.cos(time * 14) * 0.25 * rise) - outer.rotation.z) * ease;
      // Feathers that hang in flight lie out behind on the ground.
      inner.rotation.x = 0.75 * fall * (1 - rise);
    }
    const droop = flat ? 1.22 : 0.65 + Math.sin(t * 2.6) * 0.28;
    neck.rotation.x += ((fall < 1 ? -0.5 : droop + jar * 0.45) * (1 - rise) - neck.rotation.x) * (flat ? ease : 1 - Math.exp(-12 * dt));
    neck.rotation.z = (flat ? 0.1 : Math.sin(t * 2.6 - 1) * 0.3) * fall * (1 - rise);
    head.rotation.x = (flat ? -0.55 : 0.3 + jar * 0.4) * fall * (1 - rise);
    head.rotation.z = (flat ? 0.3 + breath * 0.05 : Math.sin(t * 2.6 - 2) * 0.45) * fall * (1 - rise);
    body.bone('tail').rotation.x = (-0.3 * fall + jar * 0.6) * (1 - rise);
    body.bone('legs').rotation.x = -1.2 * fall * (1 - rise);
  }
  return body.finish(map);
}
