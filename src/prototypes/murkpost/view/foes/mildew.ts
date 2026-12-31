/** Mildew Exchange. */
import * as THREE from 'three';
import { mat, ramp, fall, bump, sin, PI, type Build, type V3 } from './kit';

const paper = () => mat(0xefe4c6, 'paper', { double: true });
const wood = () => mat(0x8a6238, 'plank');
const brass = () => mat(0xe0ae45, 'plain', { glow: 0.3 });

const clerk: Build = (k, body) => {
  const skin = mat(0x8f86b8, 'speckle'), dark = mat(0x4c4670, 'chitin'), cap = mat(0xc9822c, 'speckle'), gill = mat(0xe2c48a, 'plank'), red = mat(0xb23c33, 'weave');
  const hop = k.node(body);
  const trunk = k.node(hop, 0, 0.27, 0);
  k.ball(trunk, skin, [0.18, 0.2, 0.18], [0, 0.05, 0]);
  k.ball(trunk, dark, [0.14, 0.11, 0.14], [0.13, -0.04, 0], 7);
  k.box(trunk, mat(0x3f5c50, 'weave'), [0.02, 0.2, 0.16], [-0.175, 0.04, 0], [0, 0, -0.1]);
  const tail = k.node(trunk, 0.2, -0.1, 0);
  [0.05, -0.05].forEach((z) => k.limb(tail, dark, [[0, 0, z], [0.16, -0.05, z], [-0.02, -0.12, z * 2.6]], 0.035, 0.012));
  const head = k.node(trunk, -0.04, 0.27, 0);
  k.ball(head, skin, [0.17, 0.15, 0.18]);
  k.eye(head, [-0.13, 0.01, 0.1], 0.075, 0xd6ff6a, dark, -0.1, 0.45);
  k.eye(head, [-0.13, 0.01, -0.08], 0.065, 0xd6ff6a, dark, -0.1, 0.45);
  const hat = k.node(head, 0.02, 0.11, 0);
  k.cyl(hat, gill, 0.3, 0.14, 0.07, [0, 0.01, 0], undefined, 11);
  k.dome(hat, cap, [0.31, 0.22, 0.31], [0, 0.045, 0], 11);
  ([[-0.17, 0.2, 0.12], [0.05, 0.26, 0.08], [0.17, 0.17, 0.18], [-0.06, 0.18, 0.24], [-0.22, 0.13, -0.08]] as [number, number, number][]).forEach((p, i) => k.ball(hat, mat(0xf2e3a0, 'speckle'), [0.055, 0.035, 0.055], p, 6, [p[2], 0, -p[0]]).scale.multiplyScalar(i % 2 ? 0.8 : 1.1));
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, -0.12, -0.02, s * 0.13);
    k.limb(a, dark, [[0, 0, 0], [-0.14, -0.02, s * 0.1], [-0.22, 0.09, s * 0.13]], 0.018);
    k.ball(a, mat(0xd6ff6a, 'plain', { glow: 0.6 }), 0.028, [-0.22, 0.09, s * 0.13], 5);
    return a;
  });
  const arms = [1, -1].map((s) => {
    const a = k.node(trunk, -0.02, 0.13, s * 0.17);
    k.limb(a, dark, [[0, 0, 0], [-0.08, -0.12, s * 0.09], [-0.22, -0.08, s * 0.01]], 0.035, 0.028);
    k.ring(a, red, 0.042, 0.018, [-0.05, -0.075, s * 0.056], [PI / 2 - s * 0.5, -0.5, 0], 8);
    return a;
  });
  const folder = k.node(arms[0]!, -0.24, -0.14, 0.04);
  k.box(folder, mat(0xc7a25c, 'paper'), [0.04, 0.24, 0.18], [0, 0, 0], [0, 0.3, 0.15]);
  k.box(folder, paper(), [0.02, 0.22, 0.16], [0.035, 0.03, 0], [0, 0.3, 0.05]);
  const legs = [1, -1].map((s) => {
    const l = k.node(hop, 0, 0.19, s * 0.1);
    k.limb(l, dark, [[0, 0, 0], [-0.04, -0.09, s * 0.05], [-0.02, -0.17, s * 0.06]], 0.045, 0.035);
    k.box(l, dark, [0.13, 0.045, 0.08], [-0.06, -0.165, s * 0.06]);
    return l;
  });
  const spores = [0, 1, 2, 3, 4].map(() => {
    const p = k.node(body, -0.2, 0.6, 0);
    k.rock(p, mat(0xd6ff6a, 'plain', { glow: 0.8 }), 0.045);
    p.visible = false;
    return p;
  });
  return {
    height: 0.9,
    idle(t) {
      const bounce = bump(t % 1.9, 0, 0.3);
      hop.position.y = bounce * 0.07;
      tail.rotation.z = -bounce * 0.5;
      trunk.scale.y = 1 + sin(t * 3) * 0.025;
      hat.rotation.z = sin(t * 3 - 1) * 0.04;
      feelers.forEach((f, i) => (f.rotation.y = sin(t * 6 + i * 2) * 0.2));
      arms[1]!.rotation.z = sin(t * 4) * 0.15;
    },
    attack: {
      wind: 0.25, hit: 0.52, end: 0.85, reach: 0.85,
      pose({ t, wind, go }) {
        hop.position.y = bump(t, 0.25, 0.75) * 0.4;
        hop.scale.y = 1 - wind * 0.22;
        tail.rotation.z = wind * 0.5 - go * 1.1;
        trunk.rotation.z = go * 0.5;
        arms[0]!.rotation.z = -wind * 1.6 + go * 0.5;
      },
    },
    guard(g) { hat.position.y -= 0.11 * g; hat.scale.setScalar(1 + 0.15 * g); hat.rotation.z = 0.25 * g; },
    spell(c, t) {
      trunk.rotation.z = -c * 0.2 + (t > 0.35 && t < 0.55 ? 0.45 : 0);
      spores.forEach((p, i) => {
        const f = ramp(t, 0.36 + i * 0.03, 0.85);
        p.visible = f > 0 && f < 1;
        p.position.x -= f * (0.45 + (i % 2) * 0.2);
        p.position.y += sin(i * 2.4) * f * 0.3;
        p.position.z += sin(i * 4.1) * f * 0.2;
        p.scale.setScalar(0.5 + f);
      });
    },
    die(d) {
      trunk.position.y -= fall(d, 0.1, 0.45) * 0.13;
      trunk.rotation.z = -ramp(d, 0.1, 0.5) * 1.3;
      legs.forEach((l) => (l.rotation.z = -ramp(d, 0.1, 0.5) * 1.3));
      hat.position.x -= ramp(d, 0.05, 0.6) * 0.1;
      hat.position.y += bump(d, 0, 0.5) * 0.35;
      hat.position.z += ramp(d, 0.05, 0.6) * 0.2;
      hat.rotation.z = ramp(d, 0.05, 0.65) * 1.5;
    },
  };
};

const silverfish: Build = (k, body) => {
  const scale = mat(0x9fb8c8, 'chitin', { glow: 0.08 }), deep = mat(0x6b86a0, 'chitin'), dark = mat(0x34475c);
  const spine = [] as ReturnType<typeof k.node>[];
  const R = [0.17, 0.2, 0.19, 0.16, 0.13, 0.095, 0.065];
  let x = -0.46;
  R.forEach((r, i) => {
    const s = k.node(body, x, 0.23 + Math.max(0, 1 - i) * 0.1, 0);
    k.ball(s, i % 2 ? deep : scale, [0.13, r * 0.85, r], [0, 0, 0], 9);
    if (i > 0 && i < 6) [1, -1].forEach((z) => k.limb(s, dark, [[0, -0.05, z * r * 0.7], [-0.03, -0.08, z * (r + 0.1)], [0.03, -0.22, z * (r + 0.13)]], 0.022, 0.01));
    spine.push(s);
    x += 0.15 - i * 0.004;
  });
  const head = spine[0]!;
  k.eye(head, [-0.09, 0.06, 0.11], 0.07, 0xffb03a, deep, 0.4);
  k.eye(head, [-0.09, 0.06, -0.09], 0.062, 0xffb03a, deep, 0.4);
  [1, -1].forEach((s) => k.limb(head, dark, [[-0.11, -0.05, s * 0.05], [-0.2, -0.09, s * 0.08], [-0.22, -0.1, s * 0.01]], 0.025, 0.008));
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, -0.05, 0.13, s * 0.08);
    k.limb(a, dark, [[0, 0, 0], [-0.12, 0.24, s * 0.08], [-0.02, 0.38, s * 0.17], [0.22, 0.42, s * 0.22]], 0.018, 0.006);
    return a;
  });
  const bristles = k.node(spine[6]!, 0.07, 0, 0);
  ([[0.36, 0.2, 0], [0.34, 0.07, 0.2], [0.34, 0.07, -0.2]] as [number, number, number][]).forEach((p) => k.limb(bristles, dark, [[0, 0, 0], [p[0] * 0.5, p[1] * 0.3, p[2] * 0.5], p], 0.016, 0.005));
  const scraps = [1, 2, 3, 4, 5].map((i, n) => {
    const p = k.node(spine[i]!, 0.02, R[i]! * 0.8, (n % 2 ? -1 : 1) * 0.05);
    const c = n % 2 ? mat(0xe3cfa0, 'paper', { double: true }) : paper();
    k.flat(p, c, [[0, 0], [0.08, 0.13], [0.2, 0.2], [0.34, 0.18 + (n % 3) * 0.04], [0.27, 0.13], [0.33, 0.09], [0.16, 0.08]], [0, -0.01, 0], [(n % 2 ? -1 : 1) * 0.4, 0, 0]);
    if (n === 2) k.ball(p, mat(0xa83a30), 0.03, [0.16, 0.14, 0.03], 6);
    return p;
  });
  const wave = (t: number, rate: number, amount: number) => spine.forEach((s, i) => (s.position.z += sin(t * rate - i * 0.9) * amount * (0.3 + i / 6)));
  return {
    height: 0.7,
    arrive: 'scuttle',
    idle(t) {
      wave(t, 3.5, 0.035);
      scraps.forEach((p, i) => (p.rotation.z = sin(t * 4 + i * 1.4) * 0.16));
      feelers.forEach((f, i) => (f.rotation.x = sin(t * 3 + i * 3) * 0.2));
      bristles.rotation.y = sin(t * 2.6) * 0.25;
    },
    attack: {
      wind: 0.24, hit: 0.48, end: 0.82, reach: 0.95,
      pose({ t, wind, go }) {
        spine.forEach((s) => (s.position.x *= 1 - wind * 0.25 + go * 0.12));
        spine[0]!.position.y += wind * 0.18 - go * 0.02;
        spine[1]!.position.y += wind * 0.09;
        wave(t, 30, 0.07 * ramp(t, 0.2, 0.35) * (1 - ramp(t, 0.55, 0.8)));
        scraps.forEach((p, i) => (p.rotation.z = -go * 0.3 + sin(t * 35 + i) * 0.4 * go));
        bristles.rotation.z = go * 0.4;
      },
    },
    guard(g) { spine.forEach((s, i) => { s.position.x *= 1 - 0.3 * g; s.position.y += sin((i / 6) * PI) * 0.16 * g; }); },
    die(d) {
      const f = fall(d, 0.05, 0.45);
      spine.forEach((s, i) => { s.rotation.x = -PI * ramp(d, 0.05 + i * 0.03, 0.4 + i * 0.03); s.position.y += bump(d, i * 0.03, 0.4 + i * 0.03) * 0.2; s.position.z += sin(i * 1.3) * f * 0.09; });
      scraps.forEach((p, i) => {
        p.position.y -= ramp(d, 0.1, 0.7) * (0.02 + i * 0.01);
        p.position.z += ramp(d, 0.1, 0.75) * (i % 2 ? -0.35 : 0.4);
        p.position.x += ramp(d, 0.1, 0.75) * sin(i * 2) * 0.3;
        p.rotation.x = ramp(d, 0.1, 0.7) * (PI / 2) * 1.6;
      });
      feelers.forEach((a) => (a.rotation.z = ramp(d, 0.4, 0.8) * 0.8));
    },
  };
};

const slug: Build = (k, body) => {
  const flesh = mat(0xa9a83e, 'speckle'), under = mat(0xd1c96a, 'speckle'), spot = mat(0x6d6a24, 'speckle'), tin = mat(0x8d9a9c, 'rust');
  const glue = mat(0xf6edc8, 'plain', { glow: 0.2, opacity: 0.9 });
  const pot = k.node(body, 0.12, 0, 0);
  k.cyl(pot, tin, 0.42, 0.34, 0.5, [0, 0.25, 0], undefined, 12);
  [0.05, 0.47].forEach((y) => k.ring(pot, mat(0x596468, 'rust'), y > 0.2 ? 0.425 : 0.35, 0.025, [0, y, 0], [PI / 2, 0, 0], 12));
  k.cyl(pot, mat(0xc2573a, 'paper'), 0.405, 0.385, 0.2, [0, 0.27, 0], undefined, 12, true);
  k.box(pot, paper(), [0.02, 0.12, 0.2], [-0.33, 0.27, 0.23], [0, 0.62, 0]);
  k.cyl(pot, glue, 0.39, 0.39, 0.05, [0, 0.5, 0], undefined, 12);
  k.ring(pot, mat(0x596468), 0.44, 0.015, [0, 0.4, 0], [0.5, 0, 0], 14, PI).rotation.set(2.6, 0, 0);
  const brush = k.node(pot, 0.27, 0.52, 0.02);
  k.rod(brush, wood(), [0, 0, 0], [0.24, 0.45, 0], 0.045, 0.035);
  k.ball(brush, mat(0xa83a30), 0.055, [0.24, 0.46, 0], 6);
  ([[-0.2, 0.3], [0.05, 0.4], [-0.38, 0.05]] as [number, number][]).forEach(([x, z], i) => k.ball(pot, glue, [0.06, 0.09 + i * 0.03, 0.05], [x, 0.44 - i * 0.04, z], 6));
  const neck = k.node(body, 0.08, 0.48, 0);
  k.ball(neck, flesh, [0.32, 0.22, 0.3], [0, 0.04, 0], 10);
  const mid = k.node(neck, -0.12, 0.17, 0);
  k.ball(mid, flesh, [0.23, 0.25, 0.23], [0, 0, 0], 10);
  k.ball(mid, under, [0.14, 0.2, 0.17], [-0.12, -0.03, 0], 8);
  const head = k.node(mid, -0.12, 0.2, 0);
  k.ball(head, flesh, [0.24, 0.19, 0.23], [0, 0, 0], 10);
  ([[0.08, 0.14, 0.14], [0.16, 0.06, 0.1], [0.02, 0.17, -0.05]] as [number, number, number][]).forEach((p) => k.ball(head, spot, 0.05, p, 6));
  const mouth = k.node(head, -0.2, -0.06, 0.06);
  k.ball(mouth, mat(0x4a2a22), [0.05, 0.035, 0.11], [0, 0, 0], 8);
  k.ball(mouth, under, [0.06, 0.03, 0.13], [0, 0.04, 0], 8);
  const stalks = [1, -1].map((s) => {
    const a = k.node(head, -0.08, 0.12, s * 0.12);
    const tip: V3 = [-0.1, s > 0 ? 0.28 : 0.2, s * 0.07];
    k.limb(a, flesh, [[0, 0, 0], [-0.02, tip[1]! * 0.6, s * 0.05], tip], 0.055, 0.04);
    k.eye(a, tip, s > 0 ? 0.085 : 0.075, 0xffc04a, spot, s > 0 ? -0.25 : 0.2, 0.4);
    return a;
  });
  const drips = [[-0.34, 0.42, 0.2], [-0.05, 0.46, 0.42], [-0.45, 0.45, -0.05]].map((p) => {
    const d = k.node(body, ...(p as [number, number, number]));
    k.ball(d, glue, [0.04, 0.065, 0.04], [0, 0, 0], 6);
    return d;
  });
  const puddle = k.node(body, -0.05, 0.01, 0.1);
  k.cyl(puddle, glue, 0.5, 0.55, 0.02, [0, 0, 0], undefined, 11);
  puddle.scale.set(0.5, 1, 0.5);
  return {
    height: 1.25,
    idle(t) {
      mid.rotation.z = sin(t * 1.3) * 0.08;
      mid.scale.y = 1 + sin(t * 2.6) * 0.05;
      head.position.y += sin(t * 2.6 - 0.7) * 0.02;
      stalks.forEach((s, i) => { s.rotation.z = sin(t * 1.7 + i * 2.4) * 0.16; s.rotation.x = sin(t * 2.3 + i) * 0.1; });
      drips.forEach((d, i) => {
        const f = (t * 0.6 + i / 3) % 1;
        d.position.y -= fall(f, 0.35, 1) * (d.position.y - 0.03);
        d.scale.setScalar(ramp(f, 0, 0.35) * 0.9 + 0.1);
      });
    },
    attack: {
      wind: 0.34, hit: 0.58, end: 0.95, reach: 0.45,
      pose({ wind, go, after }) {
        neck.position.y += wind * 0.14 - go * 0.04;
        mid.scale.y = 1 + wind * 0.5;
        neck.rotation.z = -wind * 0.45 + go * 0.68;
        neck.position.y += go * 0.14;
        neck.position.x -= go * 0.06;
        neck.scale.x = 1 + go * 0.12;
        head.rotation.z = -wind * 0.3 + go * 0.35;
        head.scale.set(1 + go * 0.2, 1 - bump(after, -0.04, 0.2) * 0.35, 1 + bump(after, -0.04, 0.2) * 0.45);
        stalks.forEach((s) => (s.rotation.z = go * -0.7));
        brush.rotation.z = -go * 0.3;
      },
    },
    guard(g) { neck.position.y -= 0.26 * g; mid.position.x += 0.1 * g; stalks.forEach((s) => s.scale.setScalar(1 - 0.6 * g)); },
    spell(c, t) { mid.scale.set(1 + c * 0.2, 1 + sin(t * 18) * 0.12 * c, 1 + c * 0.2); puddle.scale.setScalar(0.5 + c * 0.5); },
    die(d) {
      const f = ramp(d, 0.1, 0.7);
      neck.position.y -= f * 0.06;
      neck.position.x -= f * 0.22;
      neck.scale.set(1 + f * 0.3, 1 - f * 0.55, 1 + f * 0.3);
      neck.rotation.z = f * 0.62;
      head.rotation.z = f * 0.15;
      stalks.forEach((s, i) => (s.rotation.x = (i ? -1 : 1) * f * 1.1));
      pot.rotation.z = -bump(d, 0, 0.5) * 0.18;
      puddle.scale.set(0.5 + f * 0.6, 1, 0.5 + f * 0.6);
      drips.forEach((x) => (x.visible = d < 0.3));
    },
  };
};

const crab: Build = (k, body) => {
  const shell = mat(0xc0603c, 'speckle'), dark = mat(0x6e2f24, 'chitin'), under = mat(0xe0a070, 'speckle');
  const enamel = mat(0x2f6a66, 'speckle'), steel = mat(0xcfd8dc, 'rust'), black = mat(0x1d1f22);
  const trunk = k.node(body, 0.14, 0.43, 0);
  k.dome(trunk, shell, [0.37, 0.27, 0.42], [0, 0, 0], 12);
  k.ball(trunk, under, [0.34, 0.14, 0.38], [0, 0, 0], 10);
  ([[0.05, 0.24, 0.12], [0.2, 0.19, -0.1], [-0.14, 0.21, -0.15]] as [number, number, number][]).forEach((p) => k.cone(trunk, dark, 0.06, 0.1, p, [p[2], 0, -p[0]], 5));
  const stalks = [0.13, -0.13].map((z) => {
    const a = k.node(trunk, -0.27, 0.12, z);
    k.rod(a, shell, [0, 0, 0], [-0.07, 0.22, z * 0.3], 0.045, 0.035);
    k.eye(a, [-0.07, 0.25, z * 0.3], 0.085, 0xffd35a, dark, z > 0 ? 0.45 : 0.15);
    return a;
  });
  const mouth = k.node(trunk, -0.35, -0.02, 0);
  [-0.07, 0, 0.07].forEach((z) => k.box(mouth, black, [0.03, 0.08, 0.04], [0, 0, z]));
  // the stapler claw
  const arm = k.node(trunk, -0.2, -0.02, 0.32);
  k.limb(arm, shell, [[0, 0, 0], [-0.04, -0.02, 0.24], [-0.22, 0.04, 0.25]], 0.09, 0.075);
  const stapler = k.node(arm, -0.14, 0.02, 0.26);
  const base = k.node(stapler), top = k.node(stapler, 0.02, 0.02, 0);
  k.box(base, enamel, [0.56, 0.09, 0.2], [-0.27, -0.06, 0]);
  k.box(base, black, [0.6, 0.035, 0.22], [-0.27, -0.12, 0]);
  k.box(base, steel, [0.1, 0.02, 0.12], [-0.47, -0.01, 0]);
  k.cyl(stapler, black, 0.07, 0.07, 0.23, [0, 0, 0], [PI / 2, 0, 0], 8);
  k.box(top, enamel, [0.54, 0.13, 0.19], [-0.27, 0.07, 0]);
  k.cyl(top, enamel, 0.095, 0.095, 0.19, [-0.53, 0.04, 0], [PI / 2, 0, 0], 10);
  k.box(top, steel, [0.46, 0.04, 0.13], [-0.3, -0.01, 0]);
  k.box(top, steel, [0.36, 0.02, 0.05], [-0.26, 0.145, 0]);
  [0.04, -0.04].forEach((z) => k.box(top, steel, [0.025, 0.07, 0.02], [-0.56, -0.04, z]));
  const staples = [0, 1, 2].map(() => {
    const s = k.node(body, -0.55, 0.4, 0.55);
    const m = mat(0xf4fbff, 'plain', { glow: 0.9 });
    k.box(s, m, [0.14, 0.025, 0.025]);
    [-0.06, 0.06].forEach((x) => k.box(s, m, [0.025, 0.08, 0.025], [x, -0.04, 0]));
    s.visible = false;
    return s;
  });
  const small = k.node(trunk, -0.24, -0.02, -0.3);
  k.limb(small, shell, [[0, 0, 0], [-0.1, -0.02, -0.18], [-0.22, 0.02, -0.14]], 0.07, 0.05);
  const pinch = k.node(small, -0.25, 0.03, -0.13);
  k.cone(pinch, shell, 0.07, 0.22, [-0.08, 0.05, 0], [0, 0, 1.25]);
  k.cone(small, dark, 0.05, 0.19, [-0.32, -0.02, -0.13], [0, 0, 1.75]);
  const legs = [-0.08, 0.14, 0.34].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.4, s * 0.32);
    k.limb(l, dark, [[0, 0, 0], [i * 0.08 - 0.04, 0.14, s * 0.24], [i * 0.15 - 0.08, -0.39, s * 0.38]], 0.055, 0.02);
    return l;
  }));
  return {
    height: 1.0,
    arrive: 'scuttle',
    idle(t) {
      trunk.position.y += sin(t * 2.4) * 0.018;
      trunk.position.z = sin(t * 1.2) * 0.025;
      top.rotation.z = -0.22 - bump(t % 2.2, 0, 0.3) * 0.2;
      pinch.rotation.z = -Math.abs(sin(t * 3.3)) * 0.35;
      stalks.forEach((s, i) => (s.rotation.z = sin(t * 2.1 + i * 2) * 0.14));
      mouth.scale.y = 1 + sin(t * 14) * 0.25;
      legs.forEach((l, i) => (l.rotation.x = Math.max(0, sin(t * 4 + i * 2.1)) * 0.06));
    },
    attack: {
      wind: 0.3, hit: 0.48, end: 0.95, reach: 0.45,
      pose({ t, wind, go }) {
        arm.rotation.z = -wind * 0.55;
        trunk.rotation.z = -wind * 0.12 + go * 0.14;
        stapler.position.x -= go * 0.16;
        // chunk, chunk, chunk
        const chomp = (at: number) => bump(t, at - 0.07, at + 0.07);
        const c = chomp(0.48) + chomp(0.62) + chomp(0.76);
        top.rotation.z = t < 0.41 ? -0.22 - wind * 0.7 : -0.55 * (1 - Math.min(1, c)) - 0.02;
        stapler.position.x -= c * 0.09;
        stapler.position.y -= c * 0.03;
        staples.forEach((s, i) => {
          const at = 0.48 + i * 0.14, f = (t - at) / 0.13;
          s.visible = f >= 0 && f < 1;
          s.position.x -= f * 0.45;
          s.position.y += (i - 1) * 0.1;
        });
      },
    },
    guard(g) { arm.position.y += 0.18 * g; arm.rotation.y = -0.7 * g; top.rotation.z = -0.22 + 0.2 * g; trunk.position.y -= 0.06 * g; },
    spell(c, t) { top.rotation.z = -0.22 - c * 0.8 * Math.abs(sin(t * 13)); arm.rotation.z = -c * 0.6; },
    die(d) {
      const f = fall(d, 0.15, 0.5);
      trunk.position.y -= f * 0.24;
      trunk.rotation.x = -ramp(d, 0.2, 0.6) * 0.2;
      trunk.rotation.z = -bump(d, 0, 0.3) * 0.3;
      top.rotation.z = -ramp(d, 0.1, 0.55) * 1.7;
      arm.rotation.x = f * 0.25;
      stalks.forEach((s, i) => (s.rotation.z = ramp(d, 0.35, 0.75) * (i ? 1.5 : 1.9)));
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * f * 0.75; l.position.y -= f * 0.18; });
    },
  };
};

const widow: Build = (k, body) => {
  const hide = mat(0x6a3a6e, 'fur'), dark = mat(0x3a2440, 'chitin'), band = mat(0xd8a02c, 'fur'), rim = brass();
  const rack = k.node(body, 0.38, 0.42, 0);
  const W = 0.78, H = 1.14, D = 0.92;
  const cabinet = k.node(rack, 0, H / 2, 0);
  cabinet.rotation.y = -0.6; // the holes turn to the camera
  k.box(cabinet, mat(0x4a3422, 'plank'), [W - 0.06, H - 0.06, D - 0.36]);
  [-H / 2, -H / 6, H / 6, H / 2].forEach((y) => k.box(cabinet, wood(), [W, 0.07, D], [0, y, 0]));
  [-W / 2, -W / 6, W / 6, W / 2].forEach((x) => k.box(cabinet, wood(), [0.055, H, D], [x, 0, 0]));
  const letters = ([[0, 0, 0.1], [1, 0, -0.16], [2, 1, 0.14], [0, 2, -0.1], [2, 2, 0.2], [1, 1, 0.06]] as [number, number, number][]).map(([i, j, r], n) => {
    const l = k.node(cabinet, (i - 1) * (W / 3), (j - 1) * (H / 3) - 0.07, D / 2 - 0.04);
    k.box(l, n % 2 ? paper() : mat(0xd9c188, 'paper'), [0.17, 0.2 + (n % 3) * 0.02, 0.05], [0, 0, 0], [-0.15, 0, r]);
    k.ball(l, mat(0xa83a30), 0.028, [0, 0.02, 0.04], 5);
    return l;
  });
  k.box(cabinet, rim, [0.3, 0.09, 0.03], [0, H / 2 + 0.08, D / 2]);
  const trunk = k.node(body, -0.28, 0.78, 0.06);
  k.ball(trunk, hide, [0.27, 0.24, 0.27], [0.06, 0, 0], 10);
  k.ball(trunk, hide, [0.3, 0.3, 0.3], [0.32, 0.08, 0], 9);
  k.cone(trunk, mat(0xc03a34, 'weave'), 0.17, 0.25, [-0.1, -0.02, 0], [0, 0, 1.2], 6);
  const head = k.node(trunk, -0.34, 0.16, 0.08);
  head.scale.setScalar(1.18);
  k.ball(head, mat(0x9a5a92, 'fur'), [0.23, 0.22, 0.24], [0, 0, 0], 10);
  const bun = k.node(head, 0.08, 0.22, 0);
  k.ball(bun, mat(0xb9b0c4, 'fur'), 0.13);
  [1, -1].forEach((s) => k.rod(bun, wood(), [-0.16 * s, -0.04, 0.05], [0.18 * s, 0.14, 0], 0.014));
  const specs = k.node(head, -0.25, 0.01, 0);
  [1, -1].forEach((s) => {
    k.eye(head, [-0.16, 0.04, s * 0.1], 0.08, 0xff5a6a, dark, -0.05, 0.6);
    k.eye(head, [-0.14, 0.17, s * 0.07], 0.04, 0xff5a6a, dark, 0, 0.6);
    k.ring(specs, rim, 0.098, 0.016, [-0.01, -0.02, s * 0.11], [0, PI / 2 - s * 0.25, 0], 12);
    k.cyl(specs, mat(0xbfe8f5, 'plain', { opacity: 0.25 }), 0.09, 0.09, 0.008, [-0.01, -0.02, s * 0.11], [0, -s * 0.25, PI / 2], 10);
  });
  k.rod(specs, rim, [-0.01, 0, -0.02], [-0.01, 0, 0.02], 0.012);
  k.limb(specs, rim, [[0, -0.02, 0.2], [0.14, -0.12, 0.25], [0.25, 0.02, 0.2]], 0.007, 0.007);
  const fangs = [1, -1].map((s) => {
    const f = k.node(head, -0.18, -0.13, s * 0.07);
    k.limb(f, dark, [[0, 0, 0], [-0.07, -0.1, s * 0.02], [-0.04, -0.19, -s * 0.03]], 0.04, 0.006);
    return f;
  });
  const legs: ReturnType<typeof k.node>[] = [];
  for (const s of [1, -1]) {
    // [hip x, knee, foot] in body space
    const rows: [number, V3, V3][] = [
      [-0.22, [-0.66, 0.66, 0.66], [-0.98, 0.02, 0.72]],
      [-0.1, [-0.22, 1.3, 0.62], [-0.5, 0.02, 0.92]],
      [-0.04, [0.15, 1.16, 0.86], [0.1, 0.02, 1.02]],
      [0.08, [0.86, 1.1, 0.68], [0.98, 0.02, 0.78]],
    ];
    rows.forEach(([hx, knee, foot]) => {
      const l = k.node(body, hx, 0.66, s * 0.18);
      const rel = (p: V3, kz = 1): V3 => [p[0] - hx, p[1] - 0.66, s * (p[2] * kz - 0.18)];
      const shin: V3 = [(knee[0] + foot[0]) / 2 + (foot[0] - knee[0]) * 0.1, (knee[1] + foot[1]) / 2 + 0.08, (knee[2] + foot[2]) / 2 + 0.05];
      k.limb(l, dark, [[0, 0, 0], rel(knee, 0.85), rel(shin, 0.85), rel(foot, 0.85)], 0.06, 0.018);
      k.ball(l, band, 0.08, rel(knee, 0.85), 6);
      k.ball(l, band, 0.05, rel(shin, 0.85), 5);
      legs.push(l);
    });
  }
  const thread = k.node(trunk, -0.12, -0.16, 0.2);
  k.rod(thread, mat(0xe8e2d0), [0, 0, 0], [0, -0.3, 0], 0.006);
  k.box(thread, paper(), [0.03, 0.14, 0.2], [0, -0.36, 0], [0.2, 0.5, 0]);
  return {
    height: 1.8,
    idle(t) {
      trunk.position.y += sin(t * 1.7) * 0.035;
      head.rotation.y = sin(t * 0.7) * 0.25;
      head.rotation.z = sin(t * 1.7 - 1) * 0.05;
      specs.position.y += bump(t % 3.4, 0, 0.5) * 0.04;
      fangs.forEach((f, i) => (f.rotation.x = (i ? -1 : 1) * Math.max(0, sin(t * 4)) * 0.2));
      thread.rotation.x = sin(t * 2) * 0.15;
      legs.forEach((l, i) => (l.rotation.z = Math.max(0, sin(t * 1.9 + i * 2.3) - 0.75) * 0.5));
      letters[1]!.position.z += bump(t % 4.2, 1, 1.6) * 0.08;
    },
    attack: {
      wind: 0.38, hit: 0.6, end: 1, reach: 0.45,
      pose({ wind, go, after }) {
        for (const i of [0, 4]) {
          legs[i]!.rotation.z = -wind * 1.05 + go * 0.15;
          legs[i]!.position.x += -go * 0.35;
          legs[i]!.position.y += wind * 0.18 + go * 0.04;
        }
        trunk.position.x += wind * 0.14 - go * 0.28;
        trunk.position.y += wind * 0.2 - go * 0.14;
        trunk.rotation.z = -wind * 0.35 + go * 0.22;
        fangs.forEach((f, i) => (f.rotation.x = (i ? -1 : 1) * wind * 0.7));
        rack.rotation.z = -go * 0.1 + bump(after, 0, 0.3) * 0.07;
      },
    },
    guard(g) { legs[0]!.rotation.y = -0.55 * g; legs[4]!.rotation.y = 0.55 * g; legs[0]!.rotation.z = legs[4]!.rotation.z = -0.5 * g; trunk.position.x += 0.15 * g; trunk.position.y -= 0.12 * g; },
    spell(c, t) {
      letters.forEach((l, i) => { l.position.z += c * (0.1 + Math.abs(sin(t * 9 + i * 2)) * 0.16); l.rotation.z = c * sin(t * 11 + i) * 0.4; });
      legs[0]!.rotation.z = -c * (0.6 + sin(t * 20) * 0.2);
      legs[4]!.rotation.z = -c * (0.6 - sin(t * 20) * 0.2);
    },
    die(d) {
      const f = fall(d, 0.1, 0.55);
      trunk.position.y -= f * 0.45;
      trunk.rotation.z = -bump(d, 0, 0.3) * 0.3 + ramp(d, 0.35, 0.7) * 0.4;
      legs.forEach((l, i) => { const s = i < 4 ? 1 : -1; l.scale.set(1 - f * 0.12, 1 - f * 0.55, 1); l.rotation.x = s * f * 0.3; l.position.y -= f * 0.38; });
      rack.position.y -= fall(d, 0.25, 0.6) * 0.4;
      rack.rotation.z = -fall(d, 0.3, 0.75) * 0.3;
      letters.forEach((l, i) => { const g = fall(d, 0.3 + i * 0.04, 0.7 + i * 0.04); l.position.z += g * 0.3; l.position.y -= g * (0.15 + Math.floor(i / 2) * 0.1); l.rotation.x = g * 1.4; });
      specs.position.y -= ramp(d, 0.3, 0.6) * 0.1;
      specs.rotation.x = ramp(d, 0.3, 0.6) * 0.4;
    },
  };
};

const registrar: Build = (k, body) => {
  const worm = mat(0xb9707e, 'chitin'), worm2 = mat(0x99546a, 'chitin'), fold = mat(0x6d3a4c), steel = mat(0x7d8a6a, 'rust'), steel2 = mat(0x94a07c, 'speckle');
  const dark = mat(0x22271e), rim = brass(), rubber = mat(0xb23428, 'speckle'), visor = mat(0x3f9a6a, 'plain', { opacity: 0.85, glow: 0.2, double: true });
  body.scale.setScalar(0.93);
  const cab = k.node(body, 0.55, 0, 0);
  const cabinet = k.node(cab, 0, 0.72, 0);
  cabinet.rotation.y = 0.3;
  k.box(cabinet, steel, [0.82, 1.44, 0.86]);
  k.box(cabinet, dark, [0.7, 0.05, 0.74], [0, 0.73, 0]);
  const drawers = [-0.47, 0, 0.47].map((y, i) => {
    const d = k.node(cabinet, 0, y, 0.45);
    k.box(d, steel2, [0.72, 0.42, 0.06]);
    k.box(d, rim, [0.22, 0.05, 0.05], [0, -0.02, 0.05]);
    k.box(d, paper(), [0.2, 0.09, 0.02], [0, 0.11, 0.04]);
    if (i === 1) {
      k.box(d, steel, [0.68, 0.36, 0.34], [0, -0.02, -0.2]);
      for (let n = 0; n < 4; n++) k.box(d, n % 2 ? paper() : mat(0xd9b45c, 'paper'), [0.5, 0.2, 0.03], [(n % 2) * 0.05, 0.18, -0.07 - n * 0.07], [0, 0, (n - 1.5) * 0.08]);
      d.position.z += 0.26;
    }
    return d;
  });
  const seg = (parent: Parameters<typeof k.node>[0], p: V3, r: number, i: number) => {
    const s = k.node(parent, ...p);
    k.ball(s, i % 2 ? worm : worm2, r, [0, 0, 0], 10);
    k.ring(s, fold, r * 0.93, r * 0.09, [0, 0, 0], [PI / 2, 0, 0], 9);
    return s;
  };
  // tail coiling out of the back and round the base
  const tail = ([[0.25, 1.52, 0.1], [0.55, 1.68, 0], [0.82, 1.5, 0.05], [0.9, 1.17, 0.22], [0.8, 0.84, 0.4], [0.72, 0.52, 0.55], [0.62, 0.28, 0.68], [0.42, 0.16, 0.82], [0.18, 0.11, 0.86]] as V3[])
    .map((p, i) => seg(cab, p, 0.27 - i * 0.022, i));
  // the neck rises out of the top drawer and over towards the desk
  const neck = k.node(body, 0.45, 1.44, 0.02);
  const path: [V3, number][] = [[[0, 0.06, 0], 0.34], [[-0.19, 0.29, 0.02], 0.33], [[-0.41, 0.46, 0.04], 0.32], [[-0.66, 0.5, 0.05], 0.31], [[-0.9, 0.42, 0.06], 0.3]];
  const coils = path.map(([p, r], i) => seg(neck, p, r, i));
  const head = k.node(neck, -1.18, 0.34, 0.08);
  head.scale.setScalar(1.12);
  k.ball(head, mat(0xd8909a, 'speckle'), [0.42, 0.38, 0.4], [0, 0, 0], 12);
  k.cyl(head, paper(), 0.3, 0.46, 0.16, [0.3, -0.04, 0], [0, 0, -1.25], 10, true);
  const lid = mat(0x8a4a5c);
  k.eye(head, [-0.3, 0.09, 0.2], 0.14, 0xffd060, lid, 0.3, 0.55);
  k.eye(head, [-0.34, 0.09, -0.15], 0.11, 0xffd060, lid, 0.3, 0.55);
  const monocle = k.node(head, -0.45, 0.08, 0.28);
  k.ring(monocle, rim, 0.135, 0.025, [0, 0, 0], [0, PI / 2 - 0.6, 0], 14);
  const chain = k.node(monocle, 0.02, -0.13, 0);
  k.limb(chain, rim, [[0, 0, 0], [0.04, -0.2, 0.06], [0.22, -0.3, 0.1]], 0.012, 0.012);
  const jaw = k.node(head, -0.22, -0.17, 0);
  k.ball(jaw, fold, [0.22, 0.09, 0.26], [-0.08, -0.04, 0], 10);
  [-0.14, -0.04, 0.06, 0.16].forEach((z) => k.box(jaw, mat(0xe6c46a, 'plank'), [0.05, 0.08, 0.06], [-0.27, 0.02, z]));
  [1, -1].forEach((s) => k.limb(head, mat(0xd9d2c4, 'fur'), [[-0.37, -0.09, s * 0.08], [-0.42, -0.14, s * 0.25], [-0.32, -0.3, s * 0.36]], 0.065, 0.012));
  const shade = k.node(head, -0.05, 0.3, 0);
  k.ring(shade, dark, 0.34, 0.035, [0.02, -0.02, 0], [PI / 2, 0, 0], 14);
  const brim = new THREE.CylinderGeometry(0.33, 0.54, 0.1, 9, 1, true, -PI / 2 - 1.2, 2.4);
  k.geometries.push(brim);
  k.add(shade, brim, visor, [-0.04, -0.02, 0]);
  const quill = k.node(head, 0.2, 0.34, -0.12);
  k.flat(quill, paper(), [[0, 0], [0.02, 0.2], [0.16, 0.42], [0.3, 0.48], [0.22, 0.28], [0.08, 0.08]]);
  // rubber stamps for legs
  const stampAt = (parent: Parameters<typeof k.node>[0], x: number, y: number, z: number, len: number) => {
    const s = k.node(parent, x, y, z);
    k.rod(s, rim, [0, 0, 0], [0, -len * 0.45, 0], 0.045);
    k.cyl(s, wood(), 0.05, 0.11, len * 0.4, [0, -len * 0.55, 0], undefined, 9);
    k.ball(s, wood(), [0.11, 0.07, 0.11], [0, -len * 0.36, 0], 8);
    k.box(s, wood(), [0.3, 0.13, 0.24], [0, -len + 0.13, 0]);
    k.box(s, rubber, [0.33, 0.08, 0.27], [0, -len + 0.04, 0]);
    return s;
  };
  const stamps = [
    stampAt(neck, -0.85, 0.24, 0.3, 1.66), stampAt(neck, -0.95, 0.24, -0.26, 1.66),
    stampAt(neck, -0.3, 0.2, 0.34, 1.62), stampAt(neck, -0.36, 0.2, -0.28, 1.62),
  ];
  const sheets = [0, 1, 2, 3].map((i) => {
    const s = k.node(body, -0.9 - i * 0.15, 0.015 + i * 0.008, 0.3 - i * 0.22);
    k.box(s, paper(), [0.3, 0.01, 0.38], [0, 0, 0], [0, i * 1.3, 0]);
    return s;
  });
  return {
    height: 2.75,
    idle(t) {
      neck.position.y += sin(t * 1.3) * 0.03;
      coils.forEach((c, i) => c.scale.setScalar(1 + sin(t * 2.6 - i * 0.9) * 0.04));
      head.position.y += sin(t * 1.3 - 0.8) * 0.045;
      head.rotation.z = sin(t * 0.9) * 0.07;
      jaw.rotation.z = Math.max(0, sin(t * 5)) * 0.14 * (sin(t * 0.8) > 0 ? 1 : 0);
      tail.forEach((s, i) => (s.position.z += sin(t * 2 - i * 0.6) * 0.012 * i));
      stamps[0]!.position.y += bump(t % 2.4, 0, 0.4) * 0.14;
      stamps[3]!.position.y += bump(t % 2.4, 1.2, 1.6) * 0.12;
      chain.rotation.x = sin(t * 2) * 0.15;
      quill.rotation.z = sin(t * 2.2) * 0.1;
    },
    attack: {
      wind: 0.55, hit: 0.82, end: 1.25, reach: 0.4,
      pose({ t, wind, go, after }) {
        neck.rotation.z = -wind * 0.5 + go * 0.46;
        neck.position.x += wind * 0.2 - go * 0.25;
        head.rotation.z = -wind * 0.25 - go * 0.2;
        jaw.rotation.z = wind * 0.6 + bump(after, 0.02, 0.3) * 0.3;
        stamps.forEach((s, i) => { s.position.y += wind * (i < 2 ? 0.34 : 0.2); s.rotation.z = -neck.rotation.z; s.scale.y = 1 + bump(t, 0.6, 0.82) * 0.1; });
        sheets.forEach((s, i) => { s.position.y += bump(after, 0, 0.35) * (0.25 + i * 0.1); s.rotation.x = bump(after, 0, 0.35) * (i - 1.5); });
      },
    },
    guard(g) { neck.position.x += 0.25 * g; neck.rotation.z = -0.15 * g; drawers[2]!.position.z += 0.34 * g; head.rotation.z = 0.3 * g; },
    spell(c, t) {
      drawers.forEach((d, i) => (d.position.z += c * Math.abs(sin(t * 10 + i * 2)) * 0.25));
      jaw.rotation.z = c * 0.5;
      sheets.forEach((s, i) => { s.position.y += c * (0.7 + i * 0.3 + sin(t * 8 + i) * 0.1); s.position.x += sin(t * 6 + i * 2) * c * 0.3; s.rotation.z = c * (t * 4 + i); });
    },
    die(d) {
      const f = fall(d, 0.15, 0.65);
      neck.rotation.z = -bump(d, 0, 0.35) * 0.4 + f * 0.3;
      neck.position.y -= f * 0.55;
      neck.position.x -= f * 0.05;
      head.position.y -= f * 0.72;
      head.position.x += f * 0.08;
      head.rotation.z = f * 0.1;
      coils.forEach((c, i) => (c.position.y -= f * [0.02, 0.15, 0.32, 0.48, 0.62][i]!));
      jaw.rotation.z = ramp(d, 0.3, 0.6) * 0.45;
      stamps.forEach((s, i) => { s.rotation.z = (i < 2 ? -1 : 1) * f * 1.3 - neck.rotation.z; s.scale.y = 1 - f * 0.55; });
      drawers.forEach((x, i) => (x.position.z += ramp(d, 0.2 + i * 0.1, 0.6 + i * 0.1) * 0.22));
      monocle.position.y -= fall(d, 0.5, 0.75) * 0.25;
      cab.rotation.z = -ramp(d, 0.3, 0.7) * 0.08;
    },
  };
};

export const mildew = { 'spore-clerk': clerk, 'paper-silverfish': silverfish, 'glue-slug': slug, 'stapler-crab': crab, 'pigeonhole-widow': widow, 'the-registrar': registrar };
