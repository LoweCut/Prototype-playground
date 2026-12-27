/**
 * The Marble Archer: a temple statue, veined with gold, that was only waiting.
 * Silhouette: a sunburst crown and a bow as tall as he is.
 * Until woken he is perfectly still, then cracks into motion.
 */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Material, type Object3D } from 'three';
import { atlas, Body, type Pose } from './body';
import type { Rect, V3 } from './build';
import { band, foot, hand, mask, sign } from './parts';
import { hatch, inkLimb, meander, stroke, tongue } from './howler';
import { FACET, HARD } from '../shade';

const MARBLE = '#e6dcee', SHADE = '#b49ccc', GOLD = '#dc961e', PALE = '#ffcc55', BRONZE = '#9c5618', LAPIS = '#232e86', NIGHT = '#14143f', EYE = '#ffc22a';
const VEIN = '#c88a1e', INK = '#2a1638';
const FACE: Rect = { x: 0, y: 0, w: 48, h: 64 }, STONE: Rect = { x: 48, y: 0, w: 72, h: 64 }, CLOTH: Rect = { x: 0, y: 66, w: 112, h: 40 }, KEY: Rect = { x: 0, y: 108, w: 112, h: 10 };
/** How far behind the grip the string lies, and how far it is drawn. */
const REST = -0.2, DRAW = 0.46;
const MELEE = new Set(['slashR', 'slashL', 'rise', 'overhead', 'thrust', 'sweep', 'spin', 'slam', 'leap', 'charge', 'kick', 'grab']);
const RANGED = new Set(['shoot', 'cast', 'throw']);

export function archer(): Body {
  const body = new Body(2.0, { thigh: 0.51, shin: 0.49, ankle: 0.09, hipWidth: 0.22, hipsToSpine: 0.11, spineToChest: 0.19, chestToNeck: 0.29, neckToHead: 0.08, shoulderWidth: 0.46, shoulderUp: 0.17, upperArm: 0.34, foreArm: 0.32 },
    { hold: 'empty', weight: 0.4 });
  body.shade = 0.5;
  body.inkWidth = 0.016;
  const map = atlas('archer', (c) => {
    // The face: a calm temple face, heavy lids, a straight nose, split once by gold.
    c.fillStyle = INK;
    for (const s of [-1, 1]) {
      const X = (x: number): number => 24 + s * x;
      c.beginPath(); c.moveTo(X(3), 23); c.quadraticCurveTo(X(12), 15, X(22), 24); c.quadraticCurveTo(X(12), 20, X(3), 26); c.fill();
      c.beginPath(); c.moveTo(X(5), 30); c.quadraticCurveTo(X(11), 26, X(19), 31); c.quadraticCurveTo(X(11), 33, X(5), 30); c.fill();
      stroke(c, X(18), 40, s * 2, 14, 2.4);
    }
    stroke(c, 22, 26, 0, 20, 2.2);
    stroke(c, 18, 47, 12, 0, 2);
    c.beginPath(); c.moveTo(15, 53); c.quadraticCurveTo(24, 49, 33, 53); c.quadraticCurveTo(24, 58, 15, 53); c.fill();
    c.fillStyle = VEIN;
    stroke(c, 34, 0, -5, 15, 3.2); stroke(c, 29, 15, 7, 9, 2.4); stroke(c, 36, 24, -2, 10, 1.6); stroke(c, 0, 44, 11, 9, 2);
    // Marble: long branching gold veins, a few violet shadow strokes.
    c.save();
    c.beginPath(); c.rect(STONE.x, STONE.y, STONE.w, STONE.h); c.clip();
    for (const [x, y, dx, dy] of [[52, 4, 18, 20], [92, 0, -9, 26], [120, 30, -21, 12], [58, 58, 16, -15], [100, 64, 5, -21], [48, 34, 13, 3]] as const) {
      c.fillStyle = VEIN;
      stroke(c, x, y, dx, dy, 2.6);
      stroke(c, x + dx * 0.55, y + dy * 0.55, -dy * 0.4, dx * 0.55, 1.6);
    }
    c.restore();
    hatch(c, STONE, '#8a5c9a', 46, 9, 1.15, 5);
    // Drapery: deep folds, gold hem.
    c.fillStyle = NIGHT;
    for (let i = 0; i < 16; i++) stroke(c, 4 + i * 7, 66, ((i * 5) % 7) - 3, 24 + ((i * 11) % 16), 4.5);
    c.fillStyle = '#c8c0ff';
    for (let i = 0; i < 12; i++) stroke(c, 8 + i * 9, 68, ((i * 3) % 5) - 2, 16 + ((i * 7) % 14), 1.2);
    meander(c, KEY, '#fff', '#3a1a04');
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  // A bare carved torso, broad at the shoulder.
  body.skin.loft(MARBLE, [
    { p: [0, hips[1] - 0.1, 0], r: [0.12, 0.1], s: 'hips', c: SHADE },
    { p: [0, hips[1] + 0.03, 0], r: [0.15, 0.11], s: 'hips' },
    { p: [0, spine[1] + 0.07, 0], r: [0.115, 0.095], s: 'spine' },
    { p: [0, chest[1] + 0.04, 0.02], r: [0.185, 0.14], s: ['spine', 'chest', 0.8] },
    { p: [0, chest[1] + 0.18, 0.015], r: [0.24, 0.145], s: 'chest' },
    { p: [0, neck[1] - 0.04, -0.01], r: [0.17, 0.1], s: 'chest' },
    { p: [0, neck[1] + 0.03, 0], r: [0.075, 0.068], s: 'chest' },
  ], { sides: 12, rect: STONE, twist: Math.PI });
  for (const s of [-1, 1]) body.skin.ball(MARBLE, [s * 0.1, chest[1] + 0.17, 0.1], [0.11, 0.075, 0.07], 'chest', { rect: STONE, sides: 8, rows: 4 });
  body.skin.loft(MARBLE, [{ p: [0, neck[1] - 0.01, 0], r: 0.066, s: 'neck' }, { p: [0, head[1] + 0.07, 0.01], r: 0.058, s: ['neck', 'head', 0.7] }], { sides: 9, rect: STONE });
  // A gold collar, and a baldric across to the hip with a lion's boss.
  body.skin.loft(GOLD, [{ p: [0, neck[1] - 0.035, -0.008], r: [0.172, 0.118], s: 'chest' }, { p: [0, neck[1] + 0.025, 0], r: [0.096, 0.088], s: 'chest' }], { sides: 14, open: true, rect: KEY });
  tongue(body.skin, GOLD, [[0.17, neck[1] - 0.04, 0.09], [0.07, chest[1] + 0.12, 0.19], [-0.07, chest[1] - 0.04, 0.16], [-0.14, hips[1] + 0.05, 0.1]], [[0.032, 0.014], [0.034, 0.016], [0.032, 0.014], [0.03, 0.012]], 'chest', { sides: 5 });
  body.skin.ball(PALE, [0.03, chest[1] + 0.085, 0.195], [0.045, 0.045, 0.03], 'chest', { sides: 8, rows: 4 });
  // Wrapped cloth to the knee, open at one thigh.
  body.skin.loft(GOLD, [{ p: [0, hips[1] - 0.02, 0], r: [0.162, 0.125], s: 'hips' }, { p: [0, hips[1] + 0.07, 0], r: [0.142, 0.112], s: 'hips' }], { sides: 12, open: true, rect: KEY, twist: Math.PI });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.2, x = Math.sin(a), z = Math.cos(a), low = x > 0.3 && z > 0 ? 0.3 : 0.5 + (i % 2) * 0.07;
    tongue(body.skin, LAPIS, [[x * 0.14, hips[1], z * 0.1], [x * 0.2, hips[1] - low * 0.6, z * 0.16], [x * 0.215, hips[1] - low, z * 0.175]],
      [[0.068, 0.024], [0.072, 0.018], 0.004], 'hips', { colors: [LAPIS, LAPIS, i % 2 ? NIGHT : LAPIS] });
  }
  // A short cloak off one shoulder, and the quiver under it.
  const cape = body.chain('cape', 'chest', [[0.14, neck[1] - 0.02, -0.13], [0.17, chest[1] - 0.2, -0.25], [0.2, 0.55, -0.3]], { stiff: 0.45, gravity: 3, maxZ: -0.05 });
  body.skin.sheet(LAPIS, [
    [[0.02, neck[1] + 0.02, -0.12], [0.12, neck[1] + 0.02, -0.14], [0.21, neck[1] + 0.015, -0.1], [0.28, neck[1] - 0.02, 0.0]],
    [[0, chest[1] - 0.2, -0.22], [0.11, chest[1] - 0.22, -0.26], [0.23, chest[1] - 0.2, -0.24], [0.33, chest[1] - 0.22, -0.14]],
    [[-0.02, 0.7, -0.27], [0.13, 0.46, -0.31], [0.24, 0.72, -0.3], [0.39, 0.42, -0.2]],
  ], (r) => cape[Math.min(r, cape.length - 1)]!, CLOTH);
  tongue(body.skin, BRONZE, [[-0.02, chest[1] - 0.16, -0.19], [-0.2, neck[1] + 0.05, -0.21]], [0.055, 0.082], 'chest', { sides: 7, along: HARD });
  for (const [x, y] of [[-0.23, 0.14], [-0.28, 0.08], [-0.18, 0.18], [-0.26, 0.17]] as const) {
    const from: V3 = [-0.19, neck[1], -0.21], to: V3 = [x, neck[1] + y + 0.08, -0.215];
    tongue(body.skin, GOLD, [from, to], [0.011, 0.011], 'chest');
    tongue(body.skin, PALE, [to, [to[0] - 0.02, to[1] + 0.09, to[2]]], [[0.035, 0.01], 0.002], 'chest');
  }

  // ---- head: a serene mask, carved curls, a crown of rays
  const hy = head[1] + 0.12;
  body.skin.ball(MARBLE, [0, hy + 0.005, -0.005], [0.105, 0.135, 0.11], 'head', { rect: STONE, sides: 10, rows: 6 });
  mask(body, [0, hy - 0.005, 0.072], 0.185, 0.245, 0.05, FACE, 'head', { color: MARBLE, half: (v) => (v > -0.3 ? 1 : 1 - (-0.3 - v) * 0.75), cols: 6, rows: 6 });
  tongue(body.skin, MARBLE, [[0, hy + 0.03, 0.128], [0, hy - 0.035, 0.156], [0, hy - 0.048, 0.128]], [0.008, 0.015, 0.004], 'head');
  for (let i = 0; i < 9; i++) {
    const a = 0.75 + (i / 8) * (Math.PI * 2 - 1.5), x = Math.sin(a) * 0.1, z = Math.cos(a) * 0.1;
    tongue(body.skin, SHADE, [[x, hy + 0.08, z], [x * 1.3, hy - 0.02, z * 1.25 - 0.01], [x * 1.18, hy - 0.105, z * 1.1 - 0.02]], [0.036, 0.033, 0.006], 'head', { sides: 5 });
  }
  body.skin.loft(GOLD, [{ p: [0, hy + 0.06, -0.005], r: [0.114, 0.122], s: 'head' }, { p: [0, hy + 0.105, -0.008], r: [0.096, 0.104], s: 'head' }], { sides: 14, open: true, rect: KEY });
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.34, x = Math.sin(a), y = Math.cos(a), long = i % 2 ? 0.14 : 0.25;
    tongue(body.skin, GOLD, [[x * 0.11, hy + 0.04 + y * 0.085, 0.02 - Math.abs(i) * 0.008], [x * (0.12 + long), hy + 0.04 + y * (0.095 + long), -0.02 - Math.abs(i) * 0.006]],
      [[0.027, 0.012], 0.002], 'head', { sides: 4, colors: [GOLD, PALE] });
  }
  for (const s of [-1, 1]) body.glow.tri(EYE, [s * 0.016, hy + 0.012, 0.132], [s * 0.058, hy + 0.022, 0.119], [s * 0.038, hy + 0.0, 0.127], 'head');

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), hd = body.at(`hand${side}`);
    inkLimb(body, `arm${side}`, `fore${side}`, `hand${side}`, { color: MARBLE, r: [0.072, 0.07, 0.042, 0.055, 0.032], rect: STONE, sides: 8 });
    body.skin.loft(GOLD, [{ p: [el[0], hd[1] + 0.19, 0], r: 0.06, s: `fore${side}` }, { p: [el[0], hd[1] + 0.035, 0], r: 0.043, s: `fore${side}` }], { sides: 9, rect: KEY, twist: Math.PI });
    hand(body, side, MARBLE, 0.1);
    inkLimb(body, `leg${side}`, `shin${side}`, `foot${side}`, { color: MARBLE, r: [0.095, 0.095, 0.055, 0.07, 0.038], rect: STONE, sides: 8 });
    const kn = body.at(`shin${side}`), an = body.at(`foot${side}`);
    body.skin.loft(GOLD, [
      { p: [kn[0], an[1] + 0.03, 0.004], r: 0.045, s: `shin${side}` }, { p: [kn[0], an[1] + 0.25, 0.01], r: 0.072, s: `shin${side}` }, { p: [kn[0], kn[1] - 0.05, 0.015], r: 0.062, s: `shin${side}` },
    ], { sides: 9, open: true, rect: KEY, twist: Math.PI });
    tongue(body.skin, PALE, [[kn[0], kn[1] - 0.08, 0.075], [kn[0], kn[1] + 0.02, 0.085], [kn[0] + x * 0.01, kn[1] + 0.09, 0.05]], [0.028, 0.026, 0.002], `shin${side}`, { along: HARD });
    foot(body, side, MARBLE, 0.058, 0.18);
    // The wound in the stone at shoulder and knee where the gold shows, lit once he wakes.
    tongue(body.glow, EYE, [[sh[0] + x * 0.05, sh[1] - 0.04, 0.062], [sh[0] + x * 0.065, sh[1] - 0.13, 0.066], [sh[0] + x * 0.045, sh[1] - 0.2, 0.058]], [0.002, 0.008, 0.002], `arm${side}`);
    tongue(body.glow, EYE, [[kn[0] - x * 0.02, kn[1] + 0.18, 0.076], [kn[0] + x * 0.02, kn[1] + 0.1, 0.064], [kn[0], kn[1] + 0.05, 0.055]], [0.002, 0.008, 0.002], `leg${side}`);
  }
  // A great pauldron on the bow arm only.
  const sl = body.at('armL');
  body.skin.ball(GOLD, [sl[0] + 0.03, sl[1] + 0.02, 0], [0.12, 0.095, 0.12], ['chest', 'armL', 0.65], { sides: 10, rows: 5 });
  for (const [dx, dy, dz] of [[0.2, 0.2, -0.05], [0.24, 0.07, -0.02], [0.13, 0.25, -0.08]] as const) tongue(body.skin, GOLD, [[sl[0] + 0.07, sl[1] + 0.05, 0], [sl[0] + dx, sl[1] + dy, dz]], [[0.032, 0.05], 0.002], 'armL', { sides: 4, colors: [GOLD, PALE] });
  tongue(body.glow, EYE, [[0.05, chest[1] + 0.02, 0.172], [0.02, chest[1] - 0.06, 0.158], [0.06, spine[1] + 0.04, 0.1]], [0.002, 0.008, 0.002], 'chest');

  // ---- the bow: its own bones, so the string draws and it can change hands
  const hl = body.at('handL');
  const bowName = body.add('bow', 'handL', hl).name;
  const nockName = body.add('nock', bowName, [hl[0], hl[1], hl[2] + REST]).name;
  const arrowName = body.add('arrow', nockName, [hl[0], hl[1], hl[2] + REST]).name;
  const p = (y: number, z: number): V3 => [hl[0], hl[1] + y, hl[2] + z];
  for (const s of [-1, 1]) {
    body.skin.loft(GOLD, [
      { p: p(0, 0), r: [0.03, 0.036], s: bowName, c: BRONZE }, { p: p(s * 0.2, 0.055), r: [0.026, 0.048], s: bowName },
      { p: p(s * 0.48, 0.03), r: [0.022, 0.052], s: bowName }, { p: p(s * 0.72, -0.1), r: [0.018, 0.036], s: bowName },
      { p: p(s * 0.88, -0.2), r: [0.016, 0.026], s: bowName }, { p: p(s * 0.98, -0.16), r: [0.011, 0.017], s: bowName, c: PALE },
      { p: p(s * 1.06, -0.05), r: 0.003, s: bowName, c: PALE },
    ], { sides: 6, along: FACET });
    // Wing blades on the limbs, and a marble-white nock.
    tongue(body.skin, PALE, [p(s * 0.3, 0.09), p(s * 0.43, 0.17), p(s * 0.6, 0.17)], [[0.012, 0.03], [0.008, 0.02], 0.002], bowName, { along: HARD });
    tongue(body.skin, GOLD, [p(s * 0.13, 0.09), p(s * 0.19, 0.16), p(s * 0.3, 0.18)], [[0.01, 0.024], [0.007, 0.015], 0.002], bowName, { along: HARD });
    body.skin.loft(MARBLE, [{ p: p(s * 0.87, -0.195), r: 0.007, s: bowName }, { p: p(0, REST), r: 0.007, s: nockName }], { sides: 3, open: true });
  }
  body.skin.loft(LAPIS, [{ p: p(-0.11, 0.012), r: 0.043, s: bowName }, { p: p(0.11, 0.012), r: 0.043, s: bowName }], { sides: 8, along: HARD });
  body.skin.loft(BRONZE, [{ p: p(0, REST), r: 0.014, s: arrowName }, { p: p(0, REST + 0.86), r: 0.014, s: arrowName }], { sides: 4 });
  body.glow.loft('#ffb020', [{ p: p(0, REST + 0.82), r: [0.012, 0.012], s: arrowName }, { p: p(0, REST + 0.9), r: [0.048, 0.02], s: arrowName }, { p: p(0, REST + 1.08), r: 0.002, s: arrowName }], { sides: 4 });
  for (const s of [-1, 1]) body.skin.tri(PALE, p(0, REST + 0.04), p(s * 0.06, REST - 0.02), p(0, REST + 0.22), arrowName);
  band(body, GOLD, [0, neck[1] + 0.03, 0], 0.076, 0.07, 0.022, 'chest', 10);

  // ---- posing
  const bow = body.bone(bowName), nock = body.bone(nockName), arrow = body.bone(arrowName);
  const j = body.rig.joints, grip = body.rig.grip, size = body.rig.size;
  const q = new Quaternion(), q2 = new Quaternion(), e = new Euler(), m = new Matrix4(), v = new Vector3(), target = new Vector3(), u = new Vector3(), pole = new Vector3(), elbow = new Vector3(), fore = new Vector3();
  const down = new Vector3(0, -1, 0), flat = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0));
  let glow: Material | null = null;
  const sync = (): void => { body.group.updateWorldMatrix(true, true); };
  /** Two-bone reach for a point in the body's own space, laid over the animator by `w`. */
  const reach = (upper: Object3D, lower: Object3D, end: Object3D, x: number, y: number, z: number, px: number, py: number, pz: number, w: number): void => {
    const parent = upper.parent!;
    m.copy(parent.matrixWorld).invert().multiply(body.group.matrixWorld);
    target.set(x, y, z).applyMatrix4(m);
    pole.set(px, py, pz).transformDirection(m);
    u.subVectors(target, upper.position);
    const a = size.upperArm, b = size.foreArm, d = MathUtils.clamp(u.length(), Math.abs(a - b) + 0.001, (a + b) * 0.998);
    u.normalize();
    pole.addScaledVector(u, -pole.dot(u)).normalize();
    const cos = MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    elbow.copy(u).multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos));
    fore.copy(u).multiplyScalar(d).addScaledVector(elbow, -a).normalize();
    q.setFromUnitVectors(down, elbow);
    upper.quaternion.slerp(q, w);
    fore.applyQuaternion(q2.copy(q).invert());
    lower.quaternion.slerp(q2.setFromUnitVectors(down, fore), w);
    end.quaternion.slerp(q2.identity(), w);
  };
  /** Turn and place the bow so it stands in the body's space however the hand lies. */
  const stand = (tilt: number, roll: number, w: number): void => {
    sync();
    m.copy(j.handL.matrixWorld).invert().multiply(body.group.matrixWorld);
    q.setFromRotationMatrix(m).multiply(q2.setFromEuler(e.set(tilt, 0, roll)));
    bow.quaternion.copy(flat).slerp(q, w);
  };
  const carved = ([
    [j.hips, 0, -0.12, 0.03], [j.spine, 0, 0.04, -0.03], [j.chest, -0.05, 0.08, -0.02], [j.neck, 0, 0.12, 0], [j.head, 0.08, 0.2, 0.02],
    [j.legL, 0, 0.18, 0.02], [j.shinL, 0, 0, 0], [j.footL, 0, 0, -0.05], [j.legR, -0.14, -0.1, -0.05], [j.shinR, 0.3, 0, 0], [j.footR, -0.14, -0.1, 0.02],
  ] as const).map(([joint, x, y, z]) => [joint, new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'))] as const);
  /** 1 is stone, 0 is flesh: the pose he was carved in, over whatever the animator says. */
  const statue = (w: number): void => {
    j.hips.position.lerp(v.set(0.02, body.rig.hipHeight - 0.004, 0), w);
    for (const [joint, to] of carved) joint.quaternion.slerp(to, w);
    sync();
    // Bow planted at his side, the other hand on his heart.
    reach(j.armL, j.foreL, j.handL, 0.48, 1.09, 0.2, 0.6, -0.2, -0.8, w);
    reach(j.armR, j.foreR, j.handR, -0.01, 1.47, 0.24, -1, -0.5, 0, w);
  };

  body.extra = ({ state, stateTime, anim, windup, active, k }: Pose) => {
    glow ??= body.group.userData.glowMaterial as Material;
    if (state === 'held') return;
    glow.visible = state !== 'idle';
    const melee = state === 'strike' && !!anim && MELEE.has(anim);
    const ranged = state === 'strike' && !!anim && RANGED.has(anim);
    // Up close the bow goes to the right hand and is swung like a blade.
    const owner = melee ? grip : j.handL;
    if (bow.parent !== owner) owner.add(bow);
    bow.position.set(0, melee ? 0 : -0.06, melee ? 0.02 : 0.02);
    bow.quaternion.copy(flat);
    let draw = 0, nocked = 0, tipZ = 0;
    if (state === 'idle') { statue(1); stand(0, 0, 1); }
    else if (state === 'notice') {
      // Three sharp jerks as the stone gives.
      const t = MathUtils.clamp(stateTime / 0.55, 0, 1), step = Math.floor(t * 3), rest = 1 - (step + MathUtils.smoothstep(t * 3 - step, 0, 0.35)) / 3;
      const w = MathUtils.clamp(rest, 0, 1);
      statue(w); stand(0, 0, w);
    } else if (ranged) {
      const winding = windup >= 0;
      const w = winding ? MathUtils.smoothstep(windup, 0, 0.28) : active ? 1 : 1 - MathUtils.smoothstep(k, 0.3, 1);
      const pulled = winding ? MathUtils.smoothstep(windup, 0.18, 0.8) : 1;
      draw = winding ? pulled : 0;
      nocked = winding ? MathUtils.smoothstep(windup, 0.05, 0.2) : 0;
      sync();
      v.copy(j.armL.position).applyMatrix4(j.chest.matrixWorld);
      body.group.worldToLocal(v);
      const sy = v.y + 0.02, bx = v.x - 0.15, bz = v.z + 0.6;
      reach(j.armL, j.foreL, j.handL, bx, sy, bz, 1, -0.5, 0, w);
      stand(0, -0.12, w);
      reach(j.armR, j.foreR, j.handR, bx - 0.015, sy + 0.03, bz + REST + 0.04 - DRAW * pulled, -1, 0.35, -0.4, w);
      tipZ = winding ? nocked : 0;
    } else if (state === 'move' || state === 'strike' && !melee) stand(0.25, -0.12, 1);
    nock.position.set(0, 0, REST - DRAW * draw);
    arrow.scale.setScalar(Math.max(0.001, nocked));
    // The tell burns on the arrowhead; a swing trails from the end of the bow.
    if (tipZ > 0) { body.tip.position.set(0, 0, REST - DRAW * draw + 0.98); body.base.position.set(0, 0, 0); }
    else { body.tip.position.set(0, 1.0, -0.12); body.base.position.set(0, 0.3, 0); }
  };
  body.finish(map);
  bow.add(body.tip, body.base);
  return body;
}
