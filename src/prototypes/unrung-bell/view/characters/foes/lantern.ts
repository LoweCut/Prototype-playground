/**
 * The Brazier Shade: a legless wraith in a torn teal robe, its head a bronze fire-cage.
 * Silhouette: a burning crown over a hanging drop of cloth that ends in points.
 */
import { atlas, Body } from './body';
import type { Rect, V3 } from './build';
import { band, hand, sign } from './parts';
import { hatch, inkLimb, links, meander, stroke, tongue } from './howler';
import { HARD } from '../shade';

const ROBE = '#1796b0', DEEP = '#135c8e', NIGHT = '#173266', BRONZE = '#d08a36', GOLD = '#f2bc4a', IRON = '#8a5424';
const EMBER = '#e8480c', FIRE = '#ff8a12', CORE = '#ffc62e', HEART = '#fff2a0', SOCKET = '#3a0c02';
const FOLDS: Rect = { x: 0, y: 0, w: 128, h: 80 }, SLEEVE: Rect = { x: 0, y: 80, w: 64, h: 28 }, METAL: Rect = { x: 64, y: 80, w: 56, h: 28 }, KEY: Rect = { x: 0, y: 108, w: 112, h: 10 };

export function lantern(): Body {
  const body = new Body(1.75, { thigh: 0.36, shin: 0.34, ankle: 0.06, hipWidth: 0.14, hipsToSpine: 0.1, spineToChest: 0.16, chestToNeck: 0.2, neckToHead: 0.1, shoulderWidth: 0.34, shoulderUp: 0.13, upperArm: 0.27, foreArm: 0.26 },
    { hold: 'blade', weight: 0.15, float: 0.16, armSpread: 0.28 });
  body.shade = 0.35;
  body.inkWidth = 0.016;
  const map = atlas('lantern', (c) => {
    // Cloth in heavy folds: each one a wedge of ink widening to the hem, with a few pale creases between.
    c.fillStyle = '#06182c';
    for (let i = 0; i < 13; i++) {
      const x = 5 + i * 9.8;
      stroke(c, x, 80, ((i * 5) % 7) - 3, -(30 + ((i * 17) % 40)), 5);
      stroke(c, x + 4, 0, ((i * 3) % 5) - 2, 12 + ((i * 11) % 18), 2.2);
    }
    hatch(c, { x: 0, y: 52, w: 128, h: 28 }, '#06182c', 40, 8, 1.1, 2);
    c.fillStyle = '#d8fff0';
    for (let i = 0; i < 12; i++) stroke(c, 10 + i * 10.4, 76, ((i * 5) % 7) - 3, -(14 + ((i * 7) % 16)), 1.4);
    c.fillStyle = '#06182c';
    for (let i = 0; i < 7; i++) stroke(c, 4 + i * 9.6, 80, 2, 24, 3.4);
    hatch(c, SLEEVE, '#06182c', 14, 9, 1.2, 5);
    hatch(c, METAL, '#4a2008', 34, 9, 0.9, 6);
    meander(c, KEY, '#fff', '#2a1404');
  });
  const hips = body.at('hips'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const skirt = body.chain('skirt', 'hips', [[0, hips[1], 0], [0, 0.15, 0]], { stiff: 0.45, gravity: 2, damp: 0.9 })[0]!;
  // Broad in the mantle, pinched at the waist, swelling again and torn away to nothing.
  const hem = (_: number, i: number): number => (i % 2 ? 0.08 : -0.14);
  body.skin.loft(ROBE, [
    { p: [0, 0.34, -0.04], r: [0.25, 0.21], s: skirt, c: NIGHT, dy: hem },
    { p: [0, 0.52, -0.02], r: [0.34, 0.27], s: skirt, c: DEEP },
    { p: [0, hips[1] - 0.06, 0], r: [0.19, 0.16], s: [skirt, 'hips', 0.6] },
    { p: [0, hips[1] + 0.11, 0], r: [0.095, 0.085], s: 'spine' },
    { p: [0, chest[1] + 0.06, 0], r: [0.17, 0.125], s: 'chest' },
    { p: [0, chest[1] + 0.17, -0.01], r: [0.24, 0.135], s: 'chest' },
    { p: [0, neck[1] + 0.01, -0.01], r: [0.08, 0.07], s: 'chest' },
  ], { sides: 14, open: true, rect: FOLDS, twist: Math.PI });
  // Long tatters trailing from under the hem, longest behind.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35, x = Math.sin(a), z = Math.cos(a), back = Math.max(0, -z);
    tongue(body.skin, i % 2 ? DEEP : NIGHT, [
      [x * 0.24, 0.45, z * 0.19 - 0.03], [x * 0.25, 0.24, z * 0.17 - 0.07 - back * 0.06], [x * 0.13, 0.03 + (i % 3) * 0.05, z * 0.1 - 0.13 - back * 0.14],
    ], [[0.07, 0.022], [0.035, 0.012], 0.002], skirt, { colors: [DEEP, NIGHT, ROBE] });
  }
  // Mantle edge and stole in gold key.
  body.skin.loft(GOLD, [
    { p: [0, chest[1] + 0.135, -0.01], r: [0.247, 0.147], s: 'chest' }, { p: [0, chest[1] + 0.19, -0.01], r: [0.228, 0.13], s: 'chest' },
  ], { sides: 14, open: true, rect: KEY, twist: Math.PI });
  for (const s of [-1, 1]) body.skin.sheet(GOLD, [
    [[s * 0.03, hips[1] + 0.09, 0.096], [s * 0.085, hips[1] + 0.09, 0.08]],
    [[s * 0.05, hips[1] - 0.14, 0.2], [s * 0.125, hips[1] - 0.14, 0.18]],
    [[s * 0.075, hips[1] - 0.4, 0.27], [s * 0.085, hips[1] - 0.34, 0.265]],
  ], (r) => (r ? skirt : 'spine'), { x: KEY.x, y: KEY.y, w: 24, h: KEY.h });
  band(body, GOLD, [0, hips[1] + 0.1, 0], 0.105, 0.095, 0.07, 'spine', 12);
  // A tall standing collar, two blades of cloth behind the fire.
  const ny = neck[1];
  for (const s of [-1, 1]) {
    const x = (v: number): number => s * v;
    body.skin.sheet(DEEP, [
      [[x(0.02), ny - 0.04, -0.11], [x(0.11), ny - 0.03, -0.09], [x(0.14), ny - 0.02, 0.04]],
      [[x(0.06), ny + 0.14, -0.17], [x(0.23), ny + 0.19, -0.14], [x(0.23), ny + 0.11, -0.01]],
      [[x(0.14), ny + 0.3, -0.19], [x(0.36), ny + 0.46, -0.15], [x(0.27), ny + 0.19, -0.04]],
    ], 'chest', SLEEVE);
    tongue(body.skin, GOLD, [[x(0.14), ny - 0.02, 0.045], [x(0.235), ny + 0.11, -0.005], [x(0.275), ny + 0.19, -0.04], [x(0.365), ny + 0.47, -0.15]], [0.011, 0.012, 0.012, 0.002], 'chest', { along: HARD });
    tongue(body.skin, GOLD, [[x(0.365), ny + 0.47, -0.15], [x(0.14), ny + 0.3, -0.19], [x(0.02), ny + 0.08, -0.14]], [0.002, 0.01, 0.01], 'chest', { along: HARD });
  }
  for (const side of ['L', 'R'] as const) {
    const x = sign(side);
    inkLimb(body, `arm${side}`, `fore${side}`, `hand${side}`, { color: ROBE, lower: BRONZE, r: [0.072, 0.064, 0.042, 0.03, 0.022], rect: METAL });
    hand(body, side, BRONZE, 0.095, GOLD);
    const el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    body.skin.loft(GOLD, [{ p: [wr[0], wr[1] + 0.055, 0], r: 0.038, s: `fore${side}` }, { p: [wr[0], wr[1] + 0.015, 0], r: 0.035, s: `fore${side}` }], { sides: 8, along: HARD });
    // Bell sleeves that stop short of the bony hand and hang in a long point behind it.
    body.skin.loft(ROBE, [
      { p: [wr[0], el[1] + 0.05, 0], r: 0.055, s: `arm${side}` },
      { p: [wr[0], el[1] - 0.05, 0], r: [0.07, 0.075], s: `fore${side}` },
      { p: [wr[0] + x * 0.01, wr[1] + 0.08, -0.01], r: [0.13, 0.14], s: `fore${side}`, dy: (a) => Math.min(0, Math.cos(a)) * 0.1 },
    ], { sides: 10, open: true, rect: SLEEVE, twist: Math.PI });
    const bag = body.chain(`sleeve${side}`, `fore${side}`, [[wr[0], wr[1] + 0.08, -0.08], [wr[0], wr[1] - 0.36, -0.12]], { stiff: 0.25, gravity: 5, hang: 0.85 })[0]!;
    tongue(body.skin, DEEP, [[wr[0], wr[1] + 0.12, -0.08], [wr[0] + x * 0.03, wr[1] - 0.08, -0.12], [wr[0] + x * 0.14, wr[1] - 0.42, -0.12]], [[0.03, 0.08], [0.02, 0.055], 0.002], bag, { colors: [ROBE, DEEP, NIGHT] });
    const chain: V3 = [wr[0] + x * 0.045, wr[1] + 0.035, 0];
    links(body.skin, IRON, chain, [chain[0] + x * 0.015, chain[1] - 0.19, 0], 4, 0.018, `hand${side}`);
  }
  // The head: a bronze bowl of coals, caged and crowned, with the fire looking out between the bars.
  const by = head[1] + 0.02;
  body.skin.loft(BRONZE, [
    { p: [0, neck[1] - 0.03, 0], r: 0.055, s: 'chest' }, { p: [0, by - 0.02, 0], r: 0.045, s: 'head' },
    { p: [0, by + 0.02, 0], r: 0.11, s: 'head' }, { p: [0, by + 0.1, 0], r: 0.165, s: 'head' }, { p: [0, by + 0.135, 0], r: 0.18, s: 'head', c: GOLD },
  ], { sides: 12, rect: METAL, along: HARD });
  band(body, GOLD, [0, by + 0.105, 0], 0.178, 0.178, 0.028, 'head', 12);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    const front = i === 0 || i === 5;
    const at = (r: number, y: number): V3 => [x * r, by + y, z * r];
    tongue(body.skin, IRON, front ? [at(0.17, 0.12), at(0.24, 0.24), at(0.235, 0.34), at(0.31, 0.43)] : [at(0.17, 0.12), at(0.24, 0.27), at(0.19, 0.43), at(0.27, 0.6)],
      [0.022, 0.018, 0.016, 0.002], 'head', { colors: [BRONZE, BRONZE, GOLD, GOLD], along: HARD });
  }
  body.glow.ball(EMBER, [0, by + 0.135, 0], [0.155, 0.045, 0.155], 'head', { sides: 10, rows: 3 });
  // The face of the fire: a hot core with two burnt-out eyes.
  const fy = by + 0.14;
  tongue(body.glow, CORE, [[0, fy - 0.01, 0.01], [0, fy + 0.1, 0.02], [0.01, fy + 0.22, 0], [-0.02, fy + 0.34, -0.02], [0.02, fy + 0.46, -0.05]], [0.08, 0.125, 0.085, 0.04, 0.002], 'head', { sides: 8, colors: [HEART, HEART, CORE, FIRE, EMBER] });
  for (const s of [-1, 1]) {
    body.glow.tri(SOCKET, [s * 0.018, fy + 0.09, 0.152], [s * 0.1, fy + 0.155, 0.12], [s * 0.075, fy + 0.075, 0.138], 'head');
  }
  body.glow.tri(SOCKET, [-0.045, fy + 0.035, 0.132], [0.045, fy + 0.035, 0.132], [0, fy + 0.012, 0.135], 'head');
  // Licks of flame round it, each on its own bone so it can waver.
  const licks: [number, number, number, number, number][] = [
    // x, z, how far out it leans, height, width
    [-0.1, 0.02, -0.11, 0.33, 0.062], [0.1, 0.0, 0.12, 0.39, 0.065], [0.02, -0.1, 0.0, 0.5, 0.085], [-0.09, -0.07, -0.13, 0.44, 0.058], [0.09, -0.08, 0.1, 0.27, 0.058],
  ];
  const flames = licks.map(([x, z, lean, h, w], i) => {
    const name = body.add(`flame${i}`, 'head', [x, fy, z]).name;
    tongue(body.glow, FIRE, [[x, fy, z], [x + lean * 0.6, fy + h * 0.3, z - 0.01], [x + lean * 0.35, fy + h * 0.65, z - 0.02], [x + lean, fy + h, z - 0.05]],
      [[w * 0.8, w * 0.6], [w, w * 0.6], [w * 0.5, w * 0.35], 0.002], name, { sides: 6, colors: [CORE, FIRE, FIRE, EMBER] });
    return body.bone(name);
  });
  body.extra = ({ time, state, reduced }) => {
    if (reduced || state === 'held') return;
    flames.forEach((bone, i) => {
      bone.scale.y = 1 + Math.sin(time * (9 + i * 1.7) + i * 2) * 0.16;
      bone.rotation.z = Math.sin(time * 6.3 + i * 1.3) * 0.12;
    });
  };

  // A temple poker: a long bronze haft with a pan of fire between two horns.
  const w = body.weapon;
  w.loft(NIGHT, [{ p: [0, 0, -0.45], r: 0.019, s: 'root' }, { p: [0, 0, 0.68], r: 0.022, s: 'root' }], { sides: 6, along: HARD });
  for (const z of [-0.09, 0.09, 0.62]) w.loft(GOLD, [{ p: [0, 0, z - 0.022], r: 0.022, s: 'root' }, { p: [0, 0, z], r: 0.036, s: 'root' }, { p: [0, 0, z + 0.022], r: 0.022, s: 'root' }], { sides: 8, along: HARD });
  tongue(w, BRONZE, [[0, 0, -0.44], [0, 0, -0.52], [0, 0, -0.62]], [0.02, 0.04, 0.002], 'root', { along: HARD });
  w.loft(BRONZE, [{ p: [0, -0.045, 0.72], r: 0.03, s: 'root' }, { p: [0, 0.01, 0.72], r: 0.08, s: 'root' }, { p: [0, 0.045, 0.72], r: 0.095, s: 'root', c: GOLD }], { sides: 10, along: HARD });
  for (const s of [-1, 1]) tongue(w, GOLD, [[s * 0.07, 0.01, 0.7], [s * 0.15, 0.03, 0.75], [s * 0.13, 0.05, 0.92]], [0.022, 0.018, 0.002], 'root', { along: HARD });
  tongue(body.weaponGlow, FIRE, [[0, 0.04, 0.72], [0, 0.09, 0.72], [0.01, 0.16, 0.71], [-0.01, 0.24, 0.69]], [0.075, 0.062, 0.028, 0.002], 'root', { sides: 7, colors: [HEART, CORE, FIRE, EMBER] });
  body.base.position.set(0, 0, 0.35);
  body.tip.position.set(0, 0.06, 0.74);
  return body.finish(map);
}
