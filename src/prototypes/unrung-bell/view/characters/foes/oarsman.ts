/**
 * The Oarsman: the ferryman who stayed on the far shore. Towering, bent, hooded in rags.
 * Silhouette: a peaked hood over a mantle torn to points, and an oar longer than he is tall.
 */
import { Euler, Quaternion, Vector3 } from 'three';
import { atlas, Body } from './body';
import type { Rect, V3 } from './build';
import { band, foot, hand, hoop, sign } from './parts';
import { hatch, inkLimb, links, meander, stroke, tongue } from './howler';
import { FACET, HARD } from '../shade';

const ROBE = '#7a1e50', DEEP = '#541643', NIGHT = '#2e0e34', SKIN = '#c4703c', WRAP = '#8a3a2a', WEED = '#1c6e62', GOLD = '#e8a832', BRONZE = '#b86a24', WOOD = '#b0602a', GRAIN = '#7a3416', EYE = '#ff6a9c', FLAME = '#ff8c14', CORE = '#ffc040';
const INK = '#14061a';
const CLOTH: Rect = { x: 0, y: 0, w: 128, h: 56 }, OAR: Rect = { x: 0, y: 58, w: 64, h: 46 }, HIDE: Rect = { x: 64, y: 58, w: 56, h: 46 }, KEY: Rect = { x: 0, y: 108, w: 112, h: 10 };

export function oarsman(): Body {
  const body = new Body(2.6, { thigh: 0.62, shin: 0.6, ankle: 0.12, hipWidth: 0.34, hipsToSpine: 0.14, spineToChest: 0.26, chestToNeck: 0.38, neckToHead: 0.08, shoulderWidth: 0.72, shoulderUp: 0.22, upperArm: 0.49, foreArm: 0.47 },
    { hold: 'glaive', weight: 0.95, hunch: 0.55, armSpread: 0.1 });
  body.shade = 0.85;
  body.inkWidth = 0.02;
  const map = atlas('oarsman', (c) => {
    // Rotten sailcloth: deep folds, a few pale threads, ragged darning.
    c.fillStyle = INK;
    for (let i = 0; i < 17; i++) {
      const x = 4 + i * 7.6;
      stroke(c, x, 56, ((i * 5) % 7) - 3, -(24 + ((i * 17) % 30)), 4.6);
      stroke(c, x + 3, 0, ((i * 3) % 5) - 2, 9 + ((i * 11) % 15), 2.4);
    }
    hatch(c, CLOTH, '#2a0828', 46, 9, 1.15, 3);
    c.fillStyle = '#ffb0c8';
    for (let i = 0; i < 9; i++) stroke(c, 9 + i * 13.5, 20 + ((i * 7) % 16), ((i * 5) % 7) - 3, 13, 1.1);
    // Old wood: long grain and the bites of iron.
    c.fillStyle = '#4a1806';
    for (let i = 0; i < 9; i++) stroke(c, 4 + i * 7, 58 + ((i * 13) % 12), ((i * 5) % 5) - 2, 30 + ((i * 7) % 14), 2.4);
    for (let i = 0; i < 7; i++) stroke(c, 7 + i * 9, 104, ((i * 3) % 5) - 2, -(12 + ((i * 11) % 18)), 3);
    hatch(c, OAR, '#4a1806', 14, 7, 1.57, 8);
    hatch(c, HIDE, '#4a1408', 34, 10, 1.35, 11);
    meander(c, KEY, '#fff', '#3a1a04');
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  // Gaunt and very long under the rags.
  body.skin.loft(ROBE, [
    { p: [0, hips[1] - 0.14, 0], r: [0.2, 0.16], s: 'hips', c: NIGHT },
    { p: [0, hips[1] + 0.05, 0], r: [0.23, 0.18], s: 'hips', c: DEEP },
    { p: [0, spine[1] + 0.09, 0], r: [0.18, 0.15], s: 'spine', c: DEEP },
    { p: [0, chest[1] + 0.05, 0.02], r: [0.32, 0.22], s: ['spine', 'chest', 0.8] },
    { p: [0, chest[1] + 0.27, -0.01], r: [0.39, 0.23], s: 'chest' },
    { p: [0, neck[1] + 0.04, -0.03], r: [0.14, 0.12], s: 'chest', c: NIGHT },
  ], { sides: 11, rect: CLOTH, twist: Math.PI });
  // Weed and rope across the chest.
  for (const s of [-1, 1]) tongue(body.skin, WRAP, [[s * 0.28, neck[1] - 0.02, 0.15], [s * 0.1, chest[1] + 0.16, 0.245], [-s * 0.12, chest[1] - 0.06, 0.2], [-s * 0.2, hips[1] + 0.1, 0.15]], [[0.035, 0.016], [0.036, 0.018], [0.033, 0.017], [0.03, 0.015]], 'chest', { sides: 5 });
  // Belt of bronze key, a buckle like a ferry coin.
  body.skin.loft(GOLD, [{ p: [0, hips[1] - 0.02, 0], r: [0.25, 0.2], s: 'hips' }, { p: [0, hips[1] + 0.13, 0], r: [0.225, 0.185], s: 'hips' }], { sides: 12, open: true, rect: KEY, twist: Math.PI });
  body.skin.loft(GOLD, [{ p: [0, hips[1] + 0.055, 0.18], r: 0.1, s: 'hips' }, { p: [0, hips[1] + 0.055, 0.235], r: 0.085, s: 'hips' }], { sides: 10, along: HARD });
  body.skin.ball(INK, [0, hips[1] + 0.055, 0.235], [0.035, 0.035, 0.015], 'hips', { sides: 6, rows: 4 });
  // Torn skirts to the shins, slit so the long legs stride through them.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26, x = Math.sin(a), z = Math.cos(a), low = z > 0.5 ? 0.62 + (i % 2) * 0.16 : 0.94 + (i % 3) * 0.12;
    tongue(body.skin, ROBE, [[x * 0.22, hips[1], z * 0.17], [x * 0.3, hips[1] - low * 0.55, z * 0.26 - 0.02], [x * 0.35, hips[1] - low, z * 0.3 - 0.05]],
      [[0.115, 0.03], [0.105, 0.022], 0.004], 'hips', { colors: [i % 2 ? DEEP : ROBE, DEEP, NIGHT] });
  }
  // The long cloak behind.
  const cape = body.chain('cape', 'chest', [[0, neck[1] - 0.04, -0.22], [0, chest[1] - 0.3, -0.42], [0, 0.55, -0.48]], { stiff: 0.3, gravity: 3, maxZ: -0.05 });
  body.skin.sheet(DEEP, [
    [[-0.38, neck[1], -0.15], [-0.2, neck[1] + 0.02, -0.25], [0, neck[1] + 0.02, -0.27], [0.2, neck[1] + 0.02, -0.25], [0.38, neck[1], -0.15]],
    [[-0.46, chest[1] - 0.3, -0.34], [-0.24, chest[1] - 0.26, -0.42], [0, chest[1] - 0.32, -0.4], [0.24, chest[1] - 0.26, -0.42], [0.46, chest[1] - 0.3, -0.34]],
    [[-0.58, 0.34, -0.42], [-0.28, 0.86, -0.52], [-0.06, 0.16, -0.5], [0.22, 0.76, -0.53], [0.52, 0.3, -0.42]],
  ], (r) => cape[Math.min(r, cape.length - 1)]!, CLOTH);
  // A mantle torn into a ring of points: the breadth of him.
  body.skin.loft(ROBE, [
    { p: [0, chest[1] + 0.22, -0.02], r: [0.52, 0.3], s: 'chest', dy: (_a, i) => (i % 2 ? -0.17 : 0.04), c: NIGHT },
    { p: [0, neck[1] - 0.05, -0.03], r: [0.43, 0.26], s: 'chest' },
    { p: [0, neck[1] + 0.07, -0.02], r: [0.2, 0.17], s: 'chest', c: DEEP },
  ], { sides: 16, open: true, rect: CLOTH, twist: Math.PI });

  // ---- the hood, peaked, with nothing in it but two embers of eyes
  const hy = head[1] + 0.15;
  body.skin.ball(INK, [0, hy - 0.01, 0.02], [0.125, 0.165, 0.11], 'head', { sides: 9, rows: 6 });
  /** Round the hood from one edge of the opening, by the back, to the other. */
  const hood = (y: number, rx: number, rz: number, z: number, open: number, lip = 0): V3[] => Array.from({ length: 11 }, (_, i) => {
    const a = open + (i / 10) * (Math.PI * 2 - open * 2);
    const edge = i === 0 || i === 10 ? lip : 0;
    return [Math.sin(a) * rx, y - edge * 0.4, z + Math.cos(a) * rz + edge] as V3;
  });
  const shell = [
    hood(hy + 0.29, 0.02, 0.03, 0.07, 0.5),
    hood(hy + 0.22, 0.13, 0.17, 0.02, 0.62, 0.04),
    hood(hy + 0.08, 0.18, 0.2, -0.01, 0.78, 0.05),
    hood(hy - 0.08, 0.19, 0.19, -0.02, 0.85, 0.03),
    hood(hy - 0.22, 0.25, 0.2, -0.03, 0.8),
  ];
  body.skin.sheet(ROBE, shell, (r) => (r < 4 ? 'head' : 'chest'), CLOTH);
  // Its hem in worn bronze, and the peak that hangs back.
  for (const i of [0, 10]) tongue(body.skin, BRONZE, shell.map((line) => line[i]!), [0.008, 0.02, 0.022, 0.02, 0.012], 'head', { sides: 5 });
  tongue(body.skin, DEEP, [[0, hy + 0.27, 0.02], [0, hy + 0.34, -0.15], [0, hy + 0.2, -0.33], [0, hy - 0.02, -0.38]], [[0.07, 0.05], [0.05, 0.04], [0.028, 0.02], 0.002], 'head', { sides: 6, colors: [ROBE, DEEP, NIGHT, NIGHT] });
  for (const s of [-1, 1]) {
    body.glow.tri(EYE, [s * 0.028, hy + 0.018, 0.14], [s * 0.098, hy + 0.05, 0.108], [s * 0.078, hy + 0.008, 0.122], 'head');
    // A beard like river weed spilling out of the dark.
    tongue(body.skin, WEED, [[s * 0.05, hy - 0.08, 0.11], [s * 0.085, hy - 0.22, 0.2], [s * 0.05, hy - 0.4, 0.25]], [[0.038, 0.022], [0.025, 0.016], 0.002], 'head', { sides: 5, colors: [NIGHT, WEED, WEED] });
  }
  tongue(body.skin, WEED, [[0, hy - 0.09, 0.12], [0, hy - 0.28, 0.23], [0.01, hy - 0.52, 0.27]], [[0.045, 0.026], [0.03, 0.018], 0.002], 'head', { sides: 5, colors: [NIGHT, WEED, '#3cae8a'] });

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), el = body.at(`fore${side}`), hd = body.at(`hand${side}`);
    inkLimb(body, `arm${side}`, `fore${side}`, `hand${side}`, { color: ROBE, lower: SKIN, r: [0.13, 0.115, 0.07, 0.085, 0.052], rect: HIDE });
    // Sleeves ripped at the elbow, hanging in points.
    for (const [dx, dz, drop] of [[0.09, -0.03, 0.34], [-0.04, -0.09, 0.28], [0.03, 0.09, 0.2]] as const) {
      tongue(body.skin, ROBE, [[el[0] + x * dx * 0.5, el[1] + 0.12, dz * 0.5], [el[0] + x * dx, el[1] - drop * 0.4, dz], [el[0] + x * dx * 1.3, el[1] - drop, dz * 1.3]], [[0.07, 0.03], [0.05, 0.018], 0.002], `fore${side}`, { colors: [ROBE, DEEP, NIGHT] });
    }
    body.skin.loft(BRONZE, [{ p: [el[0], hd[1] + 0.24, 0], r: 0.085, s: `fore${side}` }, { p: [el[0], hd[1] + 0.04, 0], r: 0.066, s: `fore${side}` }], { sides: 9, rect: KEY, twist: Math.PI });
    hand(body, side, SKIN, 0.19, '#f0b860');
    inkLimb(body, `leg${side}`, `shin${side}`, `foot${side}`, { color: NIGHT, lower: WRAP, r: [0.13, 0.12, 0.08, 0.1, 0.062], rect: HIDE });
    const an = body.at(`foot${side}`);
    for (const h of [0.1, 0.24, 0.38]) body.skin.loft(BRONZE, [{ p: [an[0], an[1] + h - 0.02, 0], r: 0.062 + h * 0.12, s: `shin${side}` }, { p: [an[0], an[1] + h + 0.02, 0], r: 0.066 + h * 0.12, s: `shin${side}` }], { sides: 8, open: true, along: HARD });
    foot(body, side, WRAP, 0.1, 0.3);
  }
  // ---- a caged lantern at the belt
  const lx = 0.44, ly = hips[1] - 0.34, lz = 0.25;
  const hang = body.chain('lamp', 'hips', [[lx - 0.01, hips[1] + 0.08, lz - 0.01], [lx, ly + 0.2, lz]], { stiff: 0.2, gravity: 7, damp: 0.92, hang: 1 })[0]!;
  links(body.skin, BRONZE, [lx - 0.01, hips[1] + 0.08, lz - 0.01], [lx, ly + 0.23, lz], 4, 0.026, hang);
  body.skin.loft(GOLD, [{ p: [lx, ly + 0.116, lz], r: 0.131, s: hang }, { p: [lx, ly + 0.174, lz], r: 0.094, s: hang }, { p: [lx, ly + 0.246, lz], r: 0.017, s: hang }], { sides: 8, along: HARD });
  body.skin.loft(GOLD, [{ p: [lx, ly - 0.189, lz], r: 0.072, s: hang }, { p: [lx, ly - 0.145, lz], r: 0.123, s: hang }, { p: [lx, ly - 0.116, lz], r: 0.116, s: hang }], { sides: 8, along: HARD });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    tongue(body.skin, BRONZE, [[lx + x * 0.105, ly - 0.131, lz + z * 0.105], [lx + x * 0.133, ly, lz + z * 0.133], [lx + x * 0.105, ly + 0.131, lz + z * 0.105]], [0.014, 0.014, 0.014], hang);
  }
  body.glow.ball(FLAME, [lx, ly - 0.022, lz], [0.076, 0.102, 0.076], hang, { sides: 7, rows: 4 });
  body.glow.spike(CORE, [lx, ly + 0.029, lz], [lx, ly + 0.123, lz], 0.05, hang);
  hoop(body, GOLD, [lx, ly, lz], 0.139, 0.013, 'y', hang, { segments: 8 });

  // ---- the oar: ash-dark loom, a long leaf of a blade shod in bronze
  const w = body.weapon;
  w.loft(WOOD, [{ p: [0, 0, -0.92], r: 0.038, s: 'root' }, { p: [0, 0, -0.3], r: 0.042, s: 'root' }, { p: [0, 0, 0.6], r: 0.047, s: 'root' }, { p: [0, 0, 1.15], r: 0.04, s: 'root' }], { sides: 7, rect: OAR });
  // The grip bar, and wrappings where two hands have worn it.
  w.loft(GOLD, [{ p: [-0.16, 0, -0.92], r: 0.034, s: 'root' }, { p: [0.16, 0, -0.92], r: 0.034, s: 'root' }], { sides: 7, along: HARD });
  for (const [z, len] of [[-0.55, 0.2], [0.02, 0.22]] as const) w.loft(WRAP, [{ p: [0, 0, z - len / 2], r: 0.05, s: 'root' }, { p: [0, 0, z + len / 2], r: 0.052, s: 'root' }], { sides: 7, along: HARD });
  for (const z of [0.5, 1.12]) w.loft(GOLD, [{ p: [0, 0, z - 0.04], r: 0.052, s: 'root' }, { p: [0, 0, z], r: 0.072, s: 'root' }, { p: [0, 0, z + 0.04], r: 0.052, s: 'root' }], { sides: 8, along: HARD });
  // Flat in the plane the hands swing it, so the blade reads wide.
  w.loft(WOOD, [
    { p: [0, 0, 1.14], r: [0.035, 0.05], s: 'root' }, { p: [0, 0, 1.32], r: [0.03, 0.15], s: 'root' }, { p: [0, 0, 1.6], r: [0.028, 0.22], s: 'root' },
    { p: [0, 0, 1.92], r: [0.025, 0.21], s: 'root' }, { p: [0, 0, 2.1], r: [0.018, 0.13], s: 'root' },
  ], { sides: 8, rect: OAR, along: FACET });
  for (const s of [-1, 1]) {
    tongue(w, BRONZE, [[0, s * 0.11, 1.26], [0, s * 0.225, 1.6], [0, s * 0.215, 1.92], [0, s * 0.12, 2.11], [0, s * 0.01, 2.2]], [0.018, 0.032, 0.034, 0.03, 0.004], 'root', { sides: 5, along: HARD });
    // Hooked fangs off the shoulder of the blade.
    tongue(w, GOLD, [[0, s * 0.22, 1.86], [0, s * 0.34, 1.82], [0, s * 0.38, 1.66]], [[0.016, 0.04], [0.012, 0.022], 0.002], 'root', { along: HARD });
    // A rib and a painted eye on each face, as on a ship's prow.
    tongue(w, GRAIN, [[s * 0.04, 0, 1.16], [s * 0.038, 0, 1.6], [s * 0.022, 0, 2.08]], [[0.012, 0.026], [0.012, 0.026], 0.002], 'root', { along: HARD });
    for (const r of [0.075, 0.035]) body.weaponGlow.tri(r > 0.05 ? EYE : CORE, [s * (0.052 + (r > 0.05 ? 0 : 0.004)), 0, 1.66 - r * 1.7], [s * (0.052 + (r > 0.05 ? 0 : 0.004)), r, 1.66], [s * (0.052 + (r > 0.05 ? 0 : 0.004)), -r, 1.66], 'root');
    for (const r of [0.075, 0.035]) body.weaponGlow.tri(r > 0.05 ? EYE : CORE, [s * (0.052 + (r > 0.05 ? 0 : 0.004)), 0, 1.66 + r * 1.7], [s * (0.052 + (r > 0.05 ? 0 : 0.004)), -r, 1.66], [s * (0.052 + (r > 0.05 ? 0 : 0.004)), r, 1.66], 'root');
  }
  body.base.position.set(0, 0, 1.0);
  body.tip.position.set(0, 0, 2.15);
  band(body, BRONZE, [0, neck[1] + 0.06, -0.02], 0.19, 0.17, 0.06, 'chest', 12);
  body.finish(map);

  // Standing or walking he bears the oar upright like a mast, blade to the sky; a blow takes it in both hands.
  const { handR, armL, foreL, handL } = body.rig.joints, grip = body.rig.grip;
  const q = new Quaternion(), world = new Quaternion(), aim = new Quaternion(), rest = new Quaternion(), along = new Vector3();
  const ahead = new Vector3(0, 0, 1), upright = new Vector3(-0.1, 1, 0.08).normalize(), flat = new Quaternion().setFromAxisAngle(ahead, Math.PI / 2);
  const loose = new Quaternion().setFromEuler(new Euler(-0.1, 0, 0.3)), bent = new Quaternion().setFromEuler(new Euler(-0.5, 0, 0));
  let up = 1;
  body.extra = ({ dt, state }) => {
    if (state === 'held') return;
    const want = state === 'idle' || state === 'move' || state === 'notice' ? 1 : 0;
    up += (want - up) * (1 - Math.exp(-dt * (want ? 6 : 22)));
    body.group.updateWorldMatrix(true, true);
    handR.getWorldQuaternion(world).invert().multiply(body.group.getWorldQuaternion(q));
    aim.setFromUnitVectors(ahead, upright).multiply(flat).premultiply(world);
    grip.quaternion.copy(rest).slerp(aim, up);
    // Slid through the fist so the butt all but touches the ground.
    grip.position.copy(along.copy(ahead).applyQuaternion(grip.quaternion).multiplyScalar(-0.44 * up));
    armL.quaternion.slerp(loose, up);
    foreL.quaternion.slerp(bent, up);
    handL.quaternion.slerp(rest, up);
  };
  return body;
}
