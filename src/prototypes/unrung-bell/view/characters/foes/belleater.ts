/** Old Bell-Eater: a mountain of a bear with the mountain's bell lodged in its ribs. */
import { atlas, Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { arm, band, foot, leg, mask, ruff, sign, tube } from './parts';
import { HARD } from '../shade';

const FUR = '#463a46', DARK = '#2b2330', PALE = '#8d7f86', BONE = '#cfc5b2', BRONZE = '#96805a', PATINA = '#6c8a78', CLAW = '#d6cdbd', ROPE = '#b9a67f', EMBER = '#ff7a2f', PAPER = '#eee7d6';
const FACE: Rect = { x: 0, y: 0, w: 48, h: 48 }, CAST: Rect = { x: 48, y: 0, w: 72, h: 64 };

export function belleater(): Body {
  const body = new Body(3.6, { thigh: 0.52, shin: 0.5, ankle: 0.18, hipWidth: 0.82, hipsToSpine: 0.24, spineToChest: 0.42, chestToNeck: 0.66, neckToHead: 0.04, shoulderWidth: 1.66, shoulderUp: 0.4, upperArm: 0.82, foreArm: 0.82 },
    { hold: 'empty', weight: 1, hunch: 0.7, armSpread: 0.3 });
  body.shade = 1.5;
  const map = atlas('belleater', (c) => {
    c.fillStyle = '#54454f'; c.fillRect(0, 0, 48, 48);
    c.fillStyle = PAPER; c.fillRect(8, 4, 32, 18);
    c.fillStyle = '#2a1d2f'; c.fillRect(14, 10, 7, 7); c.fillRect(29, 10, 7, 7);
    c.fillStyle = '#7b4a74'; c.fillRect(22, 6, 4, 4);
    // The casting: bands, studs and old writing.
    c.fillStyle = '#fff'; c.fillRect(48, 0, 72, 64);
    c.fillStyle = '#b8b2a0'; for (const y of [10, 14, 50, 55]) c.fillRect(48, y, 72, 2);
    for (let x = 52; x < 120; x += 9) { c.fillRect(x, 4, 3, 3); for (let y = 20; y < 46; y += 7) if ((x + y) % 4) c.fillRect(x, y, 5, 4); }
    c.fillStyle = '#9fc4ac'; for (let i = 0; i < 26; i++) c.fillRect(48 + (i * 31) % 70, 40 + (i * 7) % 22, 3, 5);
  });
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  // The hollow in the front, where the ribs stand open.
  const hollow = (deep: number) => (a: number): number => (Math.cos(a) > 0.5 ? 1 - deep * Math.min(1, (Math.cos(a) - 0.5) * 2.6) : 1);
  body.skin.loft(FUR, [
    { p: [0, hips[1] - 0.25, -0.04], r: [0.4, 0.32], s: 'hips', c: DARK },
    { p: [0, hips[1] + 0.05, -0.02], r: [0.66, 0.5], s: 'hips', c: DARK },
    { p: [0, spine[1] + 0.02, 0], r: [0.6, 0.46], s: 'spine', f: hollow(0.15) },
    { p: [0, spine[1] + 0.24, 0], r: [0.68, 0.52], s: ['spine', 'chest', 0.6], f: hollow(0.72) },
    { p: [0, chest[1] + 0.12, -0.02], r: [0.86, 0.6], s: 'chest', f: hollow(0.82) },
    { p: [0, chest[1] + 0.42, -0.06], r: [0.95, 0.62], s: 'chest', f: hollow(0.7) },
    { p: [0, chest[1] + 0.66, -0.13], r: [0.84, 0.58], s: 'chest', f: hollow(0.1) },
    { p: [0, neck[1] + 0.28, -0.22], r: [0.5, 0.42], s: 'chest' },
  ], { sides: 16 });
  // The hump.
  body.skin.ball(FUR, [0, neck[1] + 0.2, -0.33], [0.82, 0.62, 0.55], 'chest', { sides: 10, rows: 6 });
  for (const [x, y, z, len] of [[0, 0.76, -0.4, 0.34], [0.35, 0.68, -0.44, 0.28], [-0.36, 0.66, -0.42, 0.3], [0.62, 0.42, -0.52, 0.26], [-0.6, 0.45, -0.5, 0.24], [0, 0.55, -0.8, 0.3], [0.2, 0.24, -0.88, 0.24], [-0.24, 0.3, -0.86, 0.24]] as const) {
    body.skin.spike(DARK, [x, neck[1] + y - 0.08, z + 0.06], [x * 1.4, neck[1] + y + len * 0.8, z - len * 0.6], [0.13, 0.1], 'chest', 4, PALE);
  }
  // Ribs: pale hoops that close round the bell but don't meet.
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const y = spine[1] + 0.34 + i * 0.3;
    const skin: Skin = i === 0 ? ['spine', 'chest', 0.6] : 'chest';
    const wide = 0.68 + i * 0.09;
    body.skin.loft(BONE, [
      { p: [s * wide, y + 0.08, 0.14], r: 0.095, s: skin },
      { p: [s * (wide - 0.08), y + 0.04, 0.48], r: 0.08, s: skin },
      { p: [s * (wide - 0.17), y, 0.69], r: 0.058, s: skin },
      { p: [s * (0.43 + i * 0.015), y - 0.07 + i * 0.03, 0.74], r: 0.012, s: skin },
    ], { sides: 6 });
  }
  // The bell.
  const top = chest[1] + 0.52, by = chest[1] - 0.04;
  const bell = body.chain('bell', 'chest', [[0, top, 0.34], [0, by - 0.4, 0.4]], { stiff: 1.2, gravity: 4, damp: 0.93 })[0]!;
  const ring = (dy: number, r: number, c?: string): Ring => ({ p: [0, by + dy, 0.37], r: [r, r * 0.9], s: bell, c });
  body.skin.loft(BRONZE, [ring(0.45, 0.09), ring(0.43, 0.25), ring(0.3, 0.34), ring(0.0, 0.37), ring(-0.22, 0.41, PATINA), ring(-0.34, 0.47, BRONZE), ring(-0.4, 0.46, '#5a4c3a')], { sides: 16, rect: CAST, twist: -Math.PI, along: HARD });
  body.skin.loft(DARK, [ring(-0.39, 0.36, '#140d14'), ring(-0.401, 0.05, '#140d14')], { sides: 12 });
  body.skin.ball(BRONZE, [0, by + 0.5, 0.37], [0.11, 0.1, 0.09], bell, { sides: 7 });
  body.skin.ball(PATINA, [0, by - 0.46, 0.37], [0.09, 0.09, 0.09], bell, { sides: 7 });
  band(body, ROPE, [0, by + 0.27, 0.37], 0.375, 0.34, 0.075, bell, 14);
  for (const x of [-0.2, 0.02, 0.22]) {
    const z = 0.37 + Math.sqrt(0.14 - x * x) * 0.92;
    body.skin.sheet(PAPER, [
      [[x - 0.05, by + 0.24, z], [x + 0.03, by + 0.24, z]],
      [[x + 0.02, by + 0.12, z + 0.05], [x + 0.1, by + 0.12, z + 0.05]],
      [[x - 0.04, by - 0.01, z + 0.08], [x + 0.04, by - 0.01, z + 0.08]],
    ], bell);
  }
  // Cracks, lit from inside once the bell is broken.
  const crack = body.add('crack', bell, [0, by, 0.37]).name;
  const front = (x: number, dy: number): V3 => {
    const r = dy > 0.3 ? 0.3 : dy < -0.25 ? 0.46 : 0.385;
    return [x, by + dy, 0.385 + Math.sqrt(Math.max(0, r * r - x * x)) * 0.9];
  };
  for (const path of [[[0.04, 0.43], [-0.05, 0.22], [0.09, 0.06], [-0.04, -0.14], [0.06, -0.38]], [[-0.05, 0.22], [-0.2, 0.14], [-0.27, -0.06]], [[0.09, 0.06], [0.22, -0.04], [0.21, -0.26]]]) {
    for (let i = 0; i < path.length - 1; i++) body.glow.loft('#ffcf8a', [{ p: front(path[i]![0]!, path[i]![1]!), r: 0.032, s: crack }, { p: front(path[i + 1]![0]!, path[i + 1]![1]!), r: 0.014, s: crack }], { sides: 4 });
  }
  body.hidden.push(crack);
  // Ember seams: faults in the hide, brighter once he wakes properly.
  const seam = (pts: readonly (readonly [number, number, number])[], s: Skin, r = 0.022): void => {
    for (let i = 0; i < pts.length - 1; i++) body.glow.loft(EMBER, [{ p: pts[i]!, r: i ? r : r * 0.4, s }, { p: pts[i + 1]!, r: i === pts.length - 2 ? r * 0.3 : r, s }], { sides: 4 });
  };
  for (const s of [1, -1]) {
    seam([[s * 0.62, chest[1] + 0.68, 0.34], [s * 0.76, chest[1] + 0.43, 0.39], [s * 0.84, chest[1] + 0.2, 0.22], [s * 0.77, chest[1] - 0.02, 0.24]], 'chest');
    seam([[s * 0.25, neck[1] + 0.76, -0.47], [s * 0.42, neck[1] + 0.52, -0.76], [s * 0.34, neck[1] + 0.2, -0.87], [s * 0.55, chest[1] + 0.25, -0.62]], 'chest', 0.028);
    seam([[s * 0.2, hips[1] + 0.16, 0.48], [s * 0.36, hips[1] - 0.06, 0.41], [s * 0.3, hips[1] - 0.2, 0.3]], 'hips');
  }
  // A small, mild head, far too small, sunk between the shoulders.
  const hy = head[1] + 0.12, hz = 0.5;
  body.skin.loft(FUR, [{ p: [0, neck[1] - 0.02, 0.02], r: [0.34, 0.3], s: 'chest' }, { p: [0, hy - 0.04, hz - 0.14], r: [0.21, 0.2], s: ['neck', 'head', 0.7] }], { sides: 9 });
  ruff(body, DARK, [0, hy - 0.04, hz - 0.14], 0.25, 0.46, 0.22, ['neck', 'head', 0.5], 9);
  body.skin.ball(FUR, [0, hy, hz], [0.23, 0.21, 0.21], 'head', { sides: 9 });
  body.skin.loft(PALE, [{ p: [0, hy - 0.07, hz + 0.14], r: [0.12, 0.095], s: 'head' }, { p: [0, hy - 0.09, hz + 0.3], r: [0.075, 0.062], s: 'head' }], { sides: 7 });
  body.skin.ball(DARK, [0, hy - 0.06, hz + 0.31], [0.048, 0.035, 0.03], 'head', { sides: 6, rows: 3 });
  for (const s of [-1, 1]) {
    body.skin.ball(FUR, [s * 0.18, hy + 0.19, hz - 0.03], [0.09, 0.09, 0.045], 'head', { sides: 8 });
    body.skin.ball(PALE, [s * 0.18, hy + 0.18, hz + 0.005], [0.048, 0.048, 0.022], 'head', { sides: 7, rows: 3 });
    body.glow.ball('#ffd9a0', [s * 0.074, hy + 0.035, hz + 0.243], [0.022, 0.022, 0.01], 'head', { sides: 7, rows: 3 });
  }
  mask(body, [0, hy + 0.055, hz + 0.19], 0.3, 0.19, 0.045, { x: FACE.x + 8, y: FACE.y + 4, w: 32, h: 18 }, 'head', { half: (v) => 1 - v * v * 0.25, rows: 3 });

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    const shoulder: Skin = ['chest', `arm${side}`, 0.55];
    body.skin.ball(FUR, [sh[0] - x * 0.08, sh[1] + 0.03, -0.03], [0.45, 0.43, 0.43], shoulder, { sides: 10, rows: 6 });
    for (const [dx, dz, len] of [[0.12, -0.12, 0.34], [-0.06, -0.26, 0.28], [0.26, 0.1, 0.26]] as const) body.skin.spike(DARK, [sh[0] + x * dx, sh[1] + 0.28, dz], [sh[0] + x * (dx + 0.2), sh[1] + 0.34 + len, dz - 0.14], 0.11, shoulder, 4, PALE);
    arm(body, side, { color: FUR, lower: DARK, r: [0.3, 0.29, 0.21, 0.36, 0.2], sides: 9 });
    body.skin.spike(DARK, [el[0], el[1] + 0.06, -0.15], [el[0] + x * 0.14, el[1] + 0.22, -0.55], 0.12, `fore${side}`, 4, PALE);
    seam([[el[0] + x * 0.3, el[1] - 0.12, 0.14], [wr[0] + x * 0.37, el[1] - 0.34, 0.02], [wr[0] + x * 0.3, el[1] - 0.52, 0.14], [wr[0] + x * 0.23, wr[1] + 0.14, 0.08]], `fore${side}`, 0.02);
    // Snapped shackle rope on the wrists.
    band(body, ROPE, [wr[0], wr[1] + 0.1, 0], 0.245, 0.245, 0.09, `fore${side}`, 9);
    const h = `hand${side}`;
    body.skin.loft(DARK, [
      { p: [wr[0], wr[1] + 0.08, 0], r: 0.18, s: h }, { p: [wr[0], wr[1] - 0.12, 0.04], r: [0.26, 0.3], s: h },
      { p: [wr[0], wr[1] - 0.3, 0.08], r: [0.22, 0.27], s: h }, { p: [wr[0], wr[1] - 0.38, 0.1], r: [0.1, 0.15], s: h },
    ], { sides: 8 });
    for (const z of [-0.17, -0.015, 0.14, 0.28]) tube(body, CLAW, [[wr[0] + x * 0.06, wr[1] - 0.26, z], [wr[0] + x * 0.04, wr[1] - 0.46, z + 0.1], [wr[0] - x * 0.06, wr[1] - 0.57, z + 0.2]], [0.065, 0.045, 0.004], [h, h], { sides: 4 });
    leg(body, side, { color: DARK, r: [0.34, 0.33, 0.25, 0.24, 0.19], sides: 9, bend: [0.04, 0.1, -0.03] });
    foot(body, side, DARK, 0.23, 0.46, CLAW);
  }
  const tail: V3[] = [[0, hips[1] + 0.08, -0.45], [0, hips[1] - 0.02, -0.75]];
  const tn = body.chain('tail', 'hips', tail, { stiff: 0.6, gravity: 2 });
  body.skin.spike(DARK, tail[0]!, tail[1]!, 0.19, tn[0]!, 5);
  // Claws are the weapon: trail and glint from the right paw.
  body.bone('handR').add(body.tip, body.base);
  body.base.position.set(0.02, 0.22, -0.1);
  body.tip.position.set(-0.06, -0.57, 0.3);
  body.extra = ({ phase, time, dt, state }) => {
    const broken = phase > 1;
    const k = 1 - Math.exp(-4 * dt);
    const c = body.bone(crack);
    c.scale.setScalar(c.scale.x + ((broken ? 1 : 0.001) - c.scale.x) * k);
    // The broken bell never quite stops.
    if (broken && state !== 'held' && state !== 'dying') body.bone(bell).rotateZ(Math.sin(time * 34) * 0.02);
    const pulse = broken ? 1.35 + Math.sin(time * 5) * 0.3 : 0.7 + Math.sin(time * 1.6) * 0.12;
    (body.group.userData.glowMaterial as { color?: { setScalar(v: number): void } } | undefined)?.color?.setScalar(pulse);
  };
  return body.finish(map);
}
