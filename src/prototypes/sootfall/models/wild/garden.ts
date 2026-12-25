/** The Windowbox's creatures: trowel-helmed mole cricket, aphid in a seed pod, snail in a watering can. */
import * as THREE from 'three';
import { PAL, rng } from '../kit';
import {
  blob, box, clamp01, cone, flat, legs, limb, scuttle, smooth, tube,
  type Look, type RigBuilder, type V3,
} from '../shapes';

const SOIL = 0x5a3d2a;
const APHID = 0xe58f9b;

/** A heap of turned soil: `r` across, with the odd root and leaf. */
function heap(seed: number, r: number, hollow: number): THREE.BufferGeometry[] {
  const rand = rng(seed);
  const g: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.4;
    const d = r * (hollow + rand() * 0.3);
    const s = r * (0.26 + rand() * 0.18);
    g.push(blob([Math.sin(a) * d, s * 0.45, Math.cos(a) * d], [s, s * 0.8, s], i % 3 ? SOIL : PAL.woodDark));
  }
  return g;
}

const trowelback: RigBuilder = (body, t) => {
  const bug = t.group(body);
  const hull = t.group(bug);
  hull.add(t.lit('trowelback-body', () => [
    blob([0, 0.42, -0.5], [0.36, 0.32, 0.53], PAL.rust, 0, 0, 0.4),
    blob([0, 0.5, 0.02], [0.43, 0.36, 0.38], PAL.copper, 1, 0, 0.4),
    blob([0, 0.42, 0.38], [0.27, 0.23, 0.25], PAL.woodDark),
    limb([0.14, 0.42, -0.85], [0.3, 0.55, -1.2], 0.05, 0.015, PAL.straw),
    limb([-0.14, 0.42, -0.85], [-0.3, 0.55, -1.2], 0.05, 0.015, PAL.straw),
    limb([0.2, 0.45, 0.5], [0.55, 0.85, 0.72], 0.03, 0.012, PAL.straw),
    limb([-0.2, 0.45, 0.5], [-0.55, 0.85, 0.72], 0.03, 0.012, PAL.straw),
  ]));
  hull.add(t.lamp('trowelback-eyes', () => [-1, 1].map((s) => blob([s * 0.39, 0.52, 0.54], [0.14, 0.13, 0.12], PAL.flame, 0, 0, 0))));
  // The blade: a pointed scoop over the head, tang and wooden grip running back over the shoulders.
  const helm = t.group(hull, [0, 0.8, 0.1]);
  helm.add(t.lit('trowelback-blade', () => {
    const l: V3 = [-0.32, -0.02, 0.05], r: V3 = [0.32, -0.02, 0.05], tip: V3 = [0, -0.1, 1], ml: V3 = [-0.27, -0.04, 0.45], mr: V3 = [0.27, -0.04, 0.45];
    const ridge: V3 = [0, 0.13, 0.1], mid: V3 = [0, 0.08, 0.55];
    return [
      flat([l, ridge, mid, l, mid, ml, ml, mid, tip, ridge, r, mr, ridge, mr, mid, mid, mr, tip], PAL.tin),
      limb([0, 0.13, 0.12], [0, 0.1, 0.62], 0.035, 0.02, PAL.snow),
      limb([0, 0.1, 0.1], [0, 0.27, -0.1], 0.06, 0.06, PAL.iron, 5),
      limb([0, 0.26, -0.08], [0, 0.34, -0.55], 0.11, 0.13, PAL.wax, 6),
      blob([0, 0.34, -0.57], [0.14, 0.14, 0.1], PAL.straw),
      // Twine strap round the head.
      box([0.34, -0.16, 0.14], [0.06, 0.36, 0.09], PAL.straw, [0, 0, 0.28]),
      box([-0.34, -0.16, 0.14], [0.06, 0.36, 0.09], PAL.straw, [0, 0, -0.28]),
    ];
  }));
  const arm = (s: 1 | -1) => {
    const g = t.group(bug, [s * 0.34, 0.42, 0.22]);
    g.add(t.lit(`trowelback-arm-${s}`, () => [
      limb([0, 0, 0], [s * 0.34, 0.02, 0.18], 0.13, 0.14, PAL.copper, 5),
      limb([s * 0.34, 0.02, 0.18], [s * 0.36, -0.24, 0.42], 0.14, 0.11, PAL.rust, 5),
      blob([s * 0.37, -0.27, 0.5], [0.22, 0.11, 0.18], PAL.woodDark),
      ...[-1, 0, 1, 2].map((i) => cone([s * (0.33 + i * 0.11), -0.34, 0.69 - Math.abs(i) * 0.04], 0.06, 0.28, PAL.paper, [Math.PI / 2 + 0.25, 0, -s * i * 0.25])),
    ]));
    return g;
  };
  const armL = arm(1), armR = arm(-1);
  const feet = t.lit('trowelback-legs', () => [1, -1].flatMap((s) => legs(s as 1 | -1, [-0.6, -0.22], [0.24, 0.36, 0], [0.55, 0.55, -0.1], [0.62, 0, -0.14], 0.065, PAL.rust)), false);
  bug.add(feet);
  const mound = t.group(body);
  mound.add(t.lit('trowelback-mound', () => [
    blob([0, 0.08, 0], [0.66, 0.37, 0.72], SOIL, 0, 0.22),
    ...heap(5, 0.85, 0.7),
    // Only the point of the blade shows.
    flat([[-0.2, 0.32, 0.1], [0, 0.72, 0.3], [0.2, 0.32, 0.1], [-0.2, 0.32, 0.1], [0, 0.34, -0.05], [0, 0.72, 0.3], [0, 0.34, -0.05], [0.2, 0.32, 0.1], [0, 0.72, 0.3]], PAL.tin),
  ], false));
  const rim = t.group(body);
  rim.add(t.lit('trowelback-rim', () => heap(9, 1.1, 0.72), false));
  return {
    height: 1.2, radius: 0.85,
    pose(p) {
      const { move, state, k, wind, hit } = p;
      const under = !!p.foe.mem.away && state !== 'dying';
      bug.visible = !under;
      mound.visible = under;
      scuttle(feet, p);
      let y = Math.abs(Math.sin(p.walk)) * 0.04 * p.gait, z = 0, pitch = 0, raise = 0, spread = 0, reach = 0, sunk = 0, tilt = 0;
      let paddle = Math.sin(p.walk) * p.gait * 0.45;
      if (state !== 'dying') {
        if (move === 'swipe') {
          // Both shovels drawn wide and high, then clapped across the front.
          spread = wind * 1.0 - hit * 0.45; raise = wind * 0.7; reach = hit * 0.35 - wind * 0.1;
          z = -wind * 0.2 + hit * 0.3; pitch = -wind * 0.22 + hit * 0.18;
        } else if (move === 'furrow') {
          // Nose to the soil like a plough, shovels out ahead.
          const low = state === 'windup' ? smooth(k * 1.5) : state === 'attack' ? 1 : hit;
          pitch = low * 0.42; sunk = low * 0.3; reach = low * 0.5; raise = -low * 0.15;
          z = state === 'windup' ? -low * 0.25 : 0;
          if (state !== 'recover' && !p.calm) paddle = Math.sin(p.time * 24) * 0.35 * low;
        } else if (move === 'dig' && state === 'windup') {
          pitch = smooth(k * 2) * 0.55;
          sunk = smooth((k - 0.3) / 0.7);
          paddle = p.calm ? 0 : Math.sin(p.time * 26) * 0.7;
        } else if (move === 'erupt' && state === 'attack') {
          const up = Math.sin(Math.PI * clamp01(k * 0.8));
          y += up * 0.7; pitch = -0.7 * (1 - k * 0.6); raise = 1.1; spread = 0.5;
        } else if (move === 'erupt' && state === 'recover') {
          const stuck = 1 - smooth((k - 0.7) / 0.3);
          sunk = stuck * 0.55; pitch = -stuck * 0.22; tilt = stuck * 0.16;
          paddle = p.calm ? 0 : Math.sin(p.time * 8) * 0.25 * stuck;
        }
      }
      rim.visible = state !== 'dying' && !under && sunk > 0.05;
      rim.scale.setScalar(0.6 + sunk * 0.5);
      bug.position.set(0, y - sunk * 0.46, z);
      bug.rotation.set(pitch, 0, tilt);
      helm.rotation.set(move === 'swipe' ? -wind * 0.2 : 0, 0, Math.sin(p.walk) * 0.05 * p.gait);
      armL.rotation.set(-raise + paddle, spread - reach, 0);
      armR.rotation.set(-raise - paddle, -spread + reach, 0);
      const bulge = move === 'erupt' && state === 'windup' ? smooth(k) : 0;
      const churn = p.calm || bulge ? 0 : Math.sin(p.time * 17) * 0.07;
      mound.scale.set(1 + bulge * 0.3 + churn, 1 + bulge * 0.7 - churn, 1 + bulge * 0.3);
      mound.rotation.z = p.calm ? 0 : Math.sin(p.time * 31) * 0.1 * bulge;
    },
  };
};

const pipspitter: RigBuilder = (body, t) => {
  const pod = t.group(body);
  pod.add(t.lit('pipspitter-pod', () => {
    // Two curled halves of a split pod, meeting at pointed ends.
    const g: THREE.BufferGeometry[] = [];
    const spine: [number, number, number][] = [[-0.82, 0.02, 0.6], [-0.45, 0.33, 0.27], [0, 0.45, 0.2], [0.4, 0.34, 0.27], [0.74, 0.03, 0.58]];
    for (const s of [1, -1]) {
      for (let i = 0; i + 1 < spine.length; i++) {
        const [z0, w0, y0] = spine[i]!, [z1, w1, y1] = spine[i + 1]!;
        const lip0: V3 = [s * (w0 + 0.16), y0 + 0.17, z0], lip1: V3 = [s * (w1 + 0.16), y1 + 0.17, z1];
        const low0: V3 = [s * w0 * 0.55, y0 - 0.14, z0], low1: V3 = [s * w1 * 0.55, y1 - 0.14, z1];
        const keel0: V3 = [0, y0 - 0.16, z0], keel1: V3 = [0, y1 - 0.16, z1];
        g.push(flat([lip0, low0, low1, lip0, low1, lip1], PAL.straw), flat([low0, keel0, keel1, low0, keel1, low1], PAL.wood));
        g.push(limb(lip0, lip1, 0.06, 0.06, PAL.paper, 3));
      }
    }
    g.push(limb([0, 0.55, -0.8], [0.05, 0.85, -1.02], 0.045, 0.02, PAL.wood));
    return g;
  }));
  const aphid = t.group(pod, [0, 0.42, -0.05]);
  aphid.add(t.lit('pipspitter-aphid', () => [
    blob([0, 0.17, -0.18], [0.41, 0.36, 0.42], APHID, 1, 0, 0.3),
    limb([0.17, 0.37, -0.38], [0.28, 0.6, -0.54], 0.07, 0.05, PAL.paper),
    limb([-0.17, 0.37, -0.38], [-0.28, 0.6, -0.54], 0.07, 0.05, PAL.paper),
  ]));
  const head = t.group(aphid, [0, 0.27, 0.16]);
  head.add(t.lit('pipspitter-head', () => [
    blob([0, 0.05, 0.08], [0.27, 0.25, 0.24], APHID),
    limb([0, 0, 0.24], [0, -0.02, 0.48], 0.085, 0.06, PAL.plum, 6),
    tube([0, -0.02, 0.5], 0.1, 0.1, 0.06, PAL.plum, [Math.PI / 2, 0, 0], 6),
    limb([0.1, 0.22, 0.1], [0.36, 0.55, -0.06], 0.022, 0.012, PAL.plum, 3),
    limb([-0.1, 0.22, 0.1], [-0.36, 0.55, -0.06], 0.022, 0.012, PAL.plum, 3),
  ]));
  head.add(t.lamp('pipspitter-eyes', () => [-1, 1].map((s) => blob([s * 0.15, 0.13, 0.25], [0.085, 0.09, 0.07], PAL.flame, 0, 0, 0))));
  const pip = t.group(head, [0, -0.02, 0.58]);
  pip.add(t.lit('pipspitter-pip', () => [blob([0, 0, 0], [0.11, 0.11, 0.15], PAL.wood)], false));
  const feet = t.lit('pipspitter-legs', () => [1, -1].flatMap((s) => legs(s as 1 | -1, [-0.26, 0.24], [0.2, 0.22, 0], [0.52, 0.24, 0], [0.6, 0, 0], 0.035, PAL.plum)), false);
  body.add(feet);
  body.scale.setScalar(1.15);
  return {
    height: 1.2, radius: 0.65,
    pose(p) {
      scuttle(feet, p);
      const { wind, hit, state } = p;
      const bob = Math.abs(Math.sin(p.walk)) * 0.05 * p.gait;
      pod.position.set(0, bob, -wind * 0.08 - (state === 'attack' ? hit * 0.14 : 0));
      pod.rotation.set(-wind * 0.22 + (state === 'attack' ? hit * 0.2 : 0), 0, Math.sin(p.walk * 0.7) * 0.08 * p.gait);
      // Swells with the seed, then squirts flat.
      const swell = state === 'windup' ? wind : 0;
      const puff = 1 + swell * 0.28 + Math.sin(p.time * 2.6 + p.foe.uid) * 0.03 - (state === 'attack' ? hit * 0.16 : 0);
      aphid.scale.set(puff, puff, 1 + swell * 0.1);
      head.rotation.set(-swell * 0.6 + (state === 'attack' ? hit * 0.15 : state === 'recover' ? hit * 0.35 : 0), Math.sin(p.time * 1.4) * 0.18 * (1 - wind), 0);
      pip.visible = state === 'windup' && p.k > 0.25;
      pip.scale.setScalar(0.4 + swell * 1.1);
      if (p.move === 'hedgerow' && state === 'windup') {
        // Rears to lob high, three swallows.
        pod.rotation.x = -wind * 0.55;
        head.rotation.x = -wind * 0.9 + Math.sin(p.k * Math.PI * 6) * 0.25;
      } else if (p.move === 'dewsquirt' && (state === 'windup' || state === 'attack')) {
        // Squats wide and nose-down.
        aphid.scale.set(1 + wind * 0.45, 1 - wind * 0.12, 1);
        head.rotation.x = wind * 0.45;
        pod.rotation.x = wind * 0.2;
        pip.visible = false;
      }
    },
  };
};

// ---------- Lady Rosewater ----------

const FLESH = 0xe0adb8;
const CAN_R = 1.05;

/** A point on the can's wall: angle 0 is the front. */
const on = (a: number, y: number, o = 0): V3 => [Math.sin(a) * (CAN_R + o), y, Math.cos(a) * (CAN_R + o)];

function can(): THREE.BufferGeometry[] {
  const g = [
    tube([0, 0.95, 0], CAN_R, CAN_R * 1.08, 1.9, PAL.china, [0, 0, 0], 12),
    tube([0, 0.06, 0], 1.18, 1.18, 0.16, PAL.chinaBlue, [0, 0, 0], 12),
    tube([0, 1.9, 0], 1.12, 1.12, 0.14, PAL.chinaBlue, [0, 0, 0], 12),
    tube([0, 0.62, 0], 1.1, 1.11, 0.12, PAL.chinaBlue, [0, 0, 0], 12),
    tube([0, 1.95, 0], 0.92, 0.92, 0.1, SOIL, [0, 0, 0], 12),
  ];
  // The handle: a high arch from the front rim over to the back.
  const arch: V3[] = [[0, 1.9, 0.75], [0, 2.75, 0.45], [0, 3.02, -0.25], [0, 2.75, -0.95], [0, 2.05, -1.45], [0, 1.2, -1.45], [0, 0.85, -1.02]];
  for (let i = 0; i + 1 < arch.length; i++) g.push(limb(arch[i]!, arch[i + 1]!, 0.11, 0.11, PAL.chinaBlue, 5));
  // Chips in the enamel.
  for (const [a, y, s] of [[1.1, 1.5, 0.13], [-2.2, 0.9, 0.17], [2.5, 1.65, 0.1]] as const) g.push(blob(on(a, y, -0.02), [s, s, s], PAL.woodDark));
  return g;
}

/** One rose: a cup of petals on leaves. */
function bloom(at: V3, r: number, colour: number): THREE.BufferGeometry[] {
  const [x, y, z] = at;
  const g = [blob(at, [r * 0.55, r * 0.6, r * 0.55], PAL.coal)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + x * 3;
    g.push(blob([x + Math.sin(a) * r * 0.6, y - r * 0.1, z + Math.cos(a) * r * 0.6], [r * 0.62, r * 0.42, r * 0.62], colour));
  }
  g.push(flat([[x, y - r * 0.5, z], [x + r * 1.7, y - r * 0.3, z + r * 0.4], [x + r * 0.6, y - r * 0.4, z - r * 0.9]], PAL.leaf));
  return g;
}

function bush(): THREE.BufferGeometry[] {
  const g: THREE.BufferGeometry[] = [blob([0, 2.05, -0.1], [0.72, 0.34, 0.72], PAL.moss, 0, 0.2)];
  const heads: [V3, number][] = [[[0.55, 2.48, 0.15], 0.3], [[-0.6, 2.38, 0.2], 0.27], [[-0.35, 2.75, -0.4], 0.33], [[0.45, 2.3, -0.65], 0.24]];
  heads.forEach(([at, r], i) => {
    g.push(limb([at[0] * 0.4, 1.95, at[2] * 0.4], at, 0.05, 0.04, PAL.moss));
    g.push(...bloom(at, r, i % 2 ? 0xd4848c : PAL.rose));
  });
  return g;
}

/** Thorny runners that creep over the can as she comes into bloom. */
function briars(seed: number, starts: number[]): THREE.BufferGeometry[] {
  const rand = rng(seed);
  const g: THREE.BufferGeometry[] = [];
  for (const start of starts) {
    let a = start, y = 1.95;
    for (let i = 0; i < 3; i++) {
      const na = a + (rand() - 0.4) * 0.8, ny = y - 0.4 - rand() * 0.2;
      const from = on(a, y, 0.09), to = on(na, ny, 0.09);
      g.push(limb(from, to, 0.07, 0.06, PAL.moss, 3));
      g.push(limb(to, on(na + (i % 2 ? 0.18 : -0.18), ny + 0.1, 0.34), 0.05, 0.005, PAL.paper, 3));
      if (i % 2) g.push(blob(on(na - 0.12, ny - 0.05, 0.14), [0.14, 0.14, 0.14], PAL.rose));
      a = na;
      y = ny;
    }
  }
  return g;
}

const rosewaterRig: RigBuilder = (body, t) => {
  // The foot: a long soft sole with a frilled edge and a trailing tail.
  const foot = t.group(body);
  foot.add(t.lit('rosewater-foot', () => {
    const g = [
      blob([0, 0.2, 0.2], [1.4, 0.34, 1.7], FLESH, 1, 0, 0.45),
      blob([0, 0.16, -1.4], [0.8, 0.24, 0.9], FLESH, 1),
      cone([0, 0.12, -2.2], 0.3, 0.8, FLESH, [-Math.PI / 2, 0, 0], 6),
    ];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.push(blob([Math.sin(a) * 1.37, 0.09, 0.2 + Math.cos(a) * 1.67], [0.24, 0.1, 0.24], PAL.plum));
    }
    return g;
  }));
  const shell = t.group(body, [0, 0.3, -0.45]);
  shell.add(t.lit('rosewater-can', can));
  const flowers = t.group(shell);
  flowers.add(t.lit('rosewater-bush', bush));
  const vinesA = t.group(shell), vinesB = t.group(shell);
  vinesA.add(t.lit('rosewater-briar-a', () => briars(4, [0.9, -1.4]), false));
  vinesB.add(t.lit('rosewater-briar-b', () => briars(12, [-0.6, 2.3, -2.6]), false));

  // Spout from the can's shoulder, carrying the rose head out past her ear.
  const spout = t.group(shell, [-0.75, 0.65, 0.55]);
  spout.add(t.lit('rosewater-spout', () => [
    limb([0, 0, 0], [-0.55, 0.75, 0.75], 0.27, 0.16, PAL.china, 7),
    limb([-0.55, 0.75, 0.75], [-0.75, 1.02, 1.02], 0.16, 0.15, PAL.china, 7),
    limb([-0.02, 0.55, 0.05], [-0.45, 0.66, 0.6], 0.05, 0.05, PAL.chinaBlue),
    blob([0, 0, 0], [0.32, 0.32, 0.32], PAL.chinaBlue),
  ]));
  const rose = t.group(spout, [-0.83, 1.12, 1.13]);
  rose.rotation.set(0.85, -0.55, 0, 'YXZ');
  rose.add(t.lit('rosewater-rose', () => {
    const g = [
      tube([0, 0, 0.02], 0.44, 0.17, 0.3, PAL.brass, [Math.PI / 2, 0, 0], 9),
      tube([0, 0, 0.19], 0.46, 0.46, 0.07, PAL.brassDark, [Math.PI / 2, 0, 0], 9),
    ];
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI * 2, r = i < 6 ? 0.26 : 0;
      g.push(box([Math.sin(a) * r, Math.cos(a) * r, 0.23], [0.09, 0.09, 0.03], PAL.soot));
    }
    return g;
  }));

  const neck = t.group(body, [0, 0.3, 0.95]);
  neck.add(t.lit('rosewater-neck', () => {
    const g = [
      limb([0, 0, 0], [0, 0.75, 0.55], 0.5, 0.34, FLESH, 8),
      blob([0, 0.9, 0.66], [0.47, 0.4, 0.43], FLESH, 1, 0, 0.3),
      // Lace collar and pearls.
      tube([0, 0.5, 0.36], 0.46, 0.66, 0.16, PAL.snow, [0.62, 0, 0], 10),
      // A small pursed mouth.
      blob([0, 0.76, 1.07], [0.16, 0.07, 0.06], PAL.coal),
    ];
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.45;
      g.push(blob([Math.sin(a) * 0.47, 0.62 - Math.cos(a) * 0.17, 0.42 + Math.cos(a) * 0.45], [0.085, 0.085, 0.085], PAL.paper));
    }
    for (const s of [1, -1]) g.push(limb([s * 0.2, 0.72, 0.98], [s * 0.34, 0.5, 1.28], 0.07, 0.03, FLESH, 5));
    return g;
  }));
  const stalk = (s: 1 | -1) => {
    const g = t.group(neck, [s * 0.24, 1.18, 0.7]);
    g.add(t.lit(`rosewater-stalk-${s}`, () => [
      limb([0, 0, 0], [s * 0.28, 0.62, 0.02], 0.13, 0.095, FLESH, 6),
      limb([s * 0.28, 0.62, 0.02], [s * 0.48, 1.18, 0.14], 0.095, 0.08, FLESH, 6),
      blob([s * 0.5, 1.26, 0.14], [0.26, 0.26, 0.24], FLESH),
      // Heavy lids and lashes.
      blob([s * 0.5, 1.43, 0.22], [0.26, 0.1, 0.2], PAL.plum),
      ...[0, 1, 2].map((i) => limb([s * (0.55 + i * 0.08), 1.44 - i * 0.05, 0.34], [s * (0.66 + i * 0.14), 1.62 - i * 0.1, 0.42], 0.035, 0.008, PAL.soot, 3)),
    ]));
    const eye = t.lamp('rosewater-eye', () => [blob([0, 0, 0], [0.19, 0.18, 0.12], PAL.flame, 0, 0, 0)]);
    eye.position.set(s * 0.5, 1.27, 0.34);
    g.add(eye);
    return { g, eye };
  };
  const left = stalk(1), right = stalk(-1);

  return {
    height: 3.6, radius: 1.8, flip: 0.45,
    pose(p) {
      const { move, state, k, wind, hit, time } = p;
      const phase = p.foe.phase;
      const dead = state === 'dying';
      const sway = Math.sin(p.walk * 0.6) * p.gait;
      const breathe = Math.sin(time * 1.6);
      const shake = (n: number) => (p.calm ? 0 : Math.sin(time * 33) * n);

      let shellY = 0.3 + breathe * 0.03, shellPitch = 0, shellRoll = sway * 0.05, shellYaw = 0;
      let neckZ = 0, neckPitch = 0, neckScale = 1, spoutPitch = 0, droop = 0, swell = 1, bushUp = 1, stretch = 1;
      if (!dead) switch (move) {
        case 'spout':
          // Can tips back and swings the spout round to one side, then whips it across.
          shellYaw = state === 'windup' ? -smooth(k) * 0.75 : state === 'attack' ? -0.75 + 1.6 * hit : 0.85 * hit;
          shellPitch = -wind * 0.18 + hit * 0.22;
          spoutPitch = -wind * 0.25 + hit * 0.45;
          neckZ = -wind * 0.25; neckPitch = -wind * 0.2;
          swell = 1 + wind * 0.2 + hit * 0.3;
          break;
        case 'sprinkle':
          shellPitch = -wind * 0.35 + (state === 'attack' ? 0.1 : 0);
          spoutPitch = -wind * 0.55 - (state === 'attack' ? 0.5 : 0);
          shellRoll += state === 'windup' ? shake(0.06 * k) : 0;
          swell = 1 + wind * 0.45;
          neckPitch = wind * 0.15;
          break;
        case 'briar':
          // Bows low, roses bristling, as the runners go out through the soil.
          neckPitch = wind * 0.45 + hit * 0.35;
          shellPitch = wind * 0.28 + hit * 0.12;
          bushUp = 1 + wind * 0.45 + hit * 0.2;
          shellRoll += state === 'windup' ? shake(0.03) : 0;
          break;
        case 'slide': {
          const run = state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          const back = state === 'windup' ? smooth(k) : 0;
          neckZ = -back * 0.45 + run * 0.35;
          neckPitch = -back * 0.35 + run * 0.6;
          shellPitch = -back * 0.25 + run * 0.3;
          stretch = 1 - back * 0.14 + run * 0.18;
          shellRoll += shake(0.04 * (back + run));
          break;
        }
        case 'withdraw': {
          const inside = state === 'windup' ? smooth(k * 1.8) : 0;
          neckScale = 1 - inside * 0.92;
          neckZ = -inside * 0.65;
          shellY -= inside * 0.28;
          shellRoll += state === 'windup' ? shake(0.09 * k * k) : 0;
          swell = 1 + inside * k * 0.5;
          if (state === 'attack') { shellY += Math.sin(Math.PI * k) * 0.55; neckScale = 0.3 + hit * 0.85; bushUp = 1.4; }
          break;
        }
        case 'trellis': {
          const up = state === 'windup' ? smooth(k) : 0;
          shellY += up * 0.42 - (state === 'attack' ? 0.15 : 0);
          neckPitch = -up * 0.35 + (state === 'attack' ? 0.5 : state === 'recover' ? hit * 0.5 : 0);
          bushUp = 1 + up * 0.55;
          spoutPitch = -up * 0.45;
          break;
        }
        case 'posy': {
          // Stretches tall, roses bristling, then nods as the middle blooms.
          const up = state === 'windup' ? smooth(k) : state === 'attack' ? 1 - smooth((k - 0.7) / 0.3) : 0;
          neckScale = 1 + up * 0.25;
          neckPitch = -up * 0.4 + (state === 'recover' ? hit * 0.35 : 0);
          bushUp = 1 + up * 0.7;
          shellY += up * 0.2;
          swell = 1 + up * 0.25;
          break;
        }
        case 'prune': {
          // Leans and aims the spout at the side about to be cut, then swings over for the other.
          const side = p.foe.mem.side ?? 1;
          const lean = state === 'windup' ? smooth(k * 1.6) : state === 'attack' ? 1 - 2 * smooth((k - 0.2) / 0.7) : -hit;
          shellYaw = side * lean * 0.85;
          shellRoll = -side * lean * 0.3;
          neckPitch = -wind * 0.2;
          spoutPitch = state === 'windup' ? -wind * 0.6 : 0.35 * (state === 'attack' ? 1 : hit);
          swell = 1 + wind * 0.3;
          break;
        }
        case 'roar':
          neckPitch = -Math.sin(Math.PI * k) * 0.5;
          bushUp = 1 + Math.sin(Math.PI * k) * 0.5;
          shellRoll += shake(0.05);
          break;
      }
      if (!dead && (state === 'stagger' || p.foe.stunned > 0)) { droop = 0.5; neckPitch = 0.45; }

      foot.scale.set(1 - (stretch - 1) * 0.5, 1 + breathe * 0.03, stretch + Math.sin(p.walk * 1.2) * 0.05 * p.gait);
      shell.position.set(0, shellY + Math.abs(sway) * 0.05, -0.45 - p.wind * (move === 'spout' ? 0.1 : 0));
      shell.rotation.set(shellPitch, shellYaw, shellRoll);
      neck.position.set(0, 0.3, 0.95 + neckZ + Math.sin(p.walk * 1.2) * 0.1 * p.gait);
      neck.rotation.x = neckPitch;
      neck.scale.setScalar(neckScale * 1.22);
      spout.rotation.set(spoutPitch, 0, 0);
      rose.scale.setScalar(swell);
      flowers.scale.set(bushUp, bushUp, bushUp);
      flowers.position.y = -(bushUp - 1) * 1.8;
      [left, right].forEach(({ g, eye }, i) => {
        const s = i ? -1 : 1;
        const glance = dead ? 0 : Math.sin(time * 1.1 + i * 2) * 0.14 * (1 - wind);
        g.rotation.set(glance + droop + wind * 0.2, 0, s * (droop * 0.6 - hit * 0.15));
        const anger = clamp01((phase - 1) / 2);
        eye.material.color.setRGB(1 + wind * 0.5, 1 - anger * 0.4, 1 - anger * 0.65).multiplyScalar(dead ? 1 - smooth(k * 2) : 1);
      });
      vinesA.visible = phase >= 2;
      vinesB.visible = phase >= 3;
    },
  };
};

export const garden = {
  trowelback: { rig: trowelback, shell: [PAL.rust, PAL.tin] },
  pipspitter: { rig: pipspitter, shell: [PAL.rose, PAL.leaf] },
  rosewater: { rig: rosewaterRig, shell: [PAL.china, PAL.chinaBlue] },
} satisfies Record<string, Look>;
