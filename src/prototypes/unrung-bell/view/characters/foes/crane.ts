/** A folded-paper crane the size of a child. Not on the rig: it has its own bones. */
import { Object3D } from 'three';
import { atlas, Body } from './body';
import type { Rect, V3 } from './build';

const PAPER = '#efe9da', SHADE = '#cfc9c2', FOLD = '#aaa6b4', INKY = '#2b2333';
const SHEET: Rect = { x: 0, y: 0, w: 64, h: 64 };
/** Height of the body's centre above the foe's position. */
export const CRANE_MID = 0.45;

export function crane(): Body {
  const body = new Body(0.9, { thigh: 0.1, shin: 0.1, ankle: 0.02, hipWidth: 0.1, hipsToSpine: 0.02, spineToChest: 0.02, chestToNeck: 0.02, neckToHead: 0.02, shoulderWidth: 0.1, shoulderUp: 0.02, upperArm: 0.05, foreArm: 0.05 },
    { hold: 'none', weight: 0 }, true);
  body.shade = 0.55;
  body.tint.uLift.value = 0.42;
  const map = atlas('crane', (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64);
    // Lines of an old letter, faint, on the wing paper.
    c.fillStyle = '#b9b2c0';
    for (let x = 8; x < 60; x += 9) for (let y = 14; y < 56; y += 5) if ((x * 7 + y * 3) % 11 > 2) c.fillRect(x, y, 3 + ((x + y) % 3), 3);
  });
  const y = CRANE_MID;
  const b = body.add('body', 'root', [0, y, 0]).name;
  const s = body.skin;
  // The folded diamond of the middle.
  const nose: V3 = [0, y + 0.02, 0.28], rear: V3 = [0, y + 0.04, -0.26], top: V3 = [0, y + 0.19, -0.02], keel: V3 = [0, y - 0.19, 0.02], l: V3 = [0.17, y + 0.03, 0.01], r: V3 = [-0.17, y + 0.03, 0.01];
  for (const [side, col] of [[l, PAPER], [r, SHADE]] as const) {
    s.tri(col, nose, top, side, b); s.tri(PAPER, top, rear, side, b); s.tri(FOLD, keel, nose, side, b); s.tri(SHADE, rear, keel, side, b);
  }
  // Neck: two creased blades, then a folded-down beak.
  const n0: V3 = [0, y + 0.02, 0.2], n1: V3 = [0, y + 0.3, 0.43], n2: V3 = [0, y + 0.58, 0.52], beak: V3 = [0, y + 0.42, 0.82];
  const neck = body.add('neck', b, n0).name, headBone = body.add('head', neck, n2).name;
  for (const x of [1, -1]) {
    const col = x > 0 ? PAPER : SHADE;
    const low: V3 = [x * 0.08, y + 0.02, 0.17], under: V3 = [0, y - 0.07, 0.26], over: V3 = [0, y + 0.14, 0.14];
    const nl: V3 = [x * 0.032, n1[1], n1[2] - 0.01], nf: V3 = [0, n1[1], n1[2] + 0.05], nb: V3 = [0, n1[1] + 0.01, n1[2] - 0.07];
    s.tri(col, low, nl, under, neck); s.tri(col, under, nl, nf, neck); s.tri(col, low, over, nl, neck); s.tri(col, over, nb, nl, neck);
    s.tri(col, [x * 0.028, n1[1], n1[2] - 0.04], [0, y + 0.6, 0.47], [x * 0.012, n1[1] + 0.02, n1[2] + 0.04], [neck, headBone, neck]);
    s.tri(col, [x * 0.012, n1[1] + 0.02, n1[2] + 0.04], [0, y + 0.6, 0.47], [0, y + 0.55, 0.56], [neck, headBone, headBone]);
    s.tri(x > 0 ? SHADE : FOLD, [0, y + 0.6, 0.47], [x * 0.055, y + 0.54, 0.56], beak, headBone);
    s.tri(FOLD, [0, y + 0.48, 0.55], beak, [x * 0.055, y + 0.54, 0.56], headBone);
    s.tri(col, [0, y + 0.6, 0.47], [0, y + 0.48, 0.55], [x * 0.055, y + 0.54, 0.56], headBone);
    body.glow.ball('#3a2b45', [x * 0.043, y + 0.545, 0.58], [0.012, 0.022, 0.022], headBone, { sides: 6, rows: 3 });
  }
  // Tail: one tall blade.
  const tail = body.add('tail', b, [0, y, -0.18]).name;
  for (const x of [1, -1]) {
    s.tri(x > 0 ? PAPER : SHADE, [x * 0.065, y + 0.02, -0.14], [0, y + 0.52, -0.68], [0, y - 0.08, -0.24], tail);
    s.tri(x > 0 ? SHADE : FOLD, [x * 0.065, y + 0.02, -0.14], [0, y + 0.14, -0.14], [0, y + 0.52, -0.68], tail);
  }
  // Wings: an inner and an outer fold each, so a beat travels out to the point.
  for (const x of [1, -1]) {
    const name = x > 0 ? 'wingL' : 'wingR';
    const rootF: V3 = [x * 0.07, y + 0.08, 0.17], rootB: V3 = [x * 0.07, y + 0.08, -0.19];
    const midF: V3 = [x * 0.52, y + 0.22, 0.18], midB: V3 = [x * 0.46, y + 0.17, -0.38], end: V3 = [x * 1.08, y + 0.46, -0.18];
    const wing = body.add(name, b, [x * 0.07, y + 0.08, 0]).name;
    const outer = body.add(`${name}2`, wing, [x * 0.49, y + 0.19, -0.08]).name;
    const crease: V3 = [x * 0.29, y + 0.2, -0.05];
    s.tri(PAPER, rootF, midF, crease, wing, SHEET);
    s.tri(SHADE, midF, midB, crease, wing);
    s.tri(PAPER, midB, rootB, crease, wing, SHEET);
    s.tri(SHADE, rootB, rootF, crease, wing);
    s.tri(SHADE, midF, end, midB, outer, SHEET);
    s.tri(FOLD, [x * 0.52, y + 0.223, 0.18], end, [x * 0.58, y + 0.245, -0.01], outer);
    const tip = new Object3D();
    tip.position.set(x * 0.59, 0.27, -0.1);
    body.bone(outer).add(tip);
    if (x < 0) { body.tip.position.copy(tip.position); body.bone(outer).add(body.tip); body.base.position.set(0, 0.02, 0); body.bone(outer).add(body.base); }
  }
  // Red-thread seal is too near fury: a plum one.
  s.tri('#6d4a76', [0.133, y + 0.05, 0.05], [0.09, y + 0.115, 0.04], [0.135, y + 0.035, -0.06], b);
  s.tri(INKY, [0, y + 0.195, -0.02], [0.02, y + 0.16, 0.06], [-0.02, y + 0.16, 0.06], b);
  body.extra = ({ time, dt, state, stateTime, anim, windup, active, speed, reduced }) => {
    const core = body.bone(b);
    const dead = state === 'dying', still = state === 'held';
    const down = state === 'toppled';
    if (still) return;
    const rate = dead || down ? 3 : state === 'strike' ? 11 : 5 + Math.min(3, speed);
    const beat = Math.sin(time * rate);
    let lift = beat * 0.42, pitch = Math.min(0.3, speed * 0.05), neckX = 0, raise = 0;
    if (windup >= 0) { lift = 0.55 + windup * 0.45; neckX = -0.5 * windup; raise = windup * 0.15; pitch = -0.35 * windup; }
    else if (active) { lift = anim === 'shoot' || anim === 'throw' ? -0.75 : 0.5; neckX = 0.5; pitch = anim === 'leap' || anim === 'charge' || anim === 'thrust' ? 0.75 : 0.2; }
    if (state === 'reeling') { lift = 0.1 + Math.sin(time * 23) * 0.12; neckX = 0.8; pitch = 0.25; }
    if (state === 'hurt') pitch = -0.4;
    const fallen = down ? Math.min(1, stateTime * 3) : dead ? Math.min(1, stateTime * 2) : 0;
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
  };
  return body.finish(map);
}
