/** The Kilnworks. */
import * as THREE from 'three';
import { mat, ramp, fall, bump, sin, PI, type Build, type V3 } from './kit';

const fire = () => mat(0xff7a22, 'plain', { glow: 0.95 });
const hot = () => mat(0xffc04a, 'plain', { glow: 1 });
const iron = () => mat(0x444650, 'rust');
const brick = () => mat(0xb35a3a, 'brick');
const brass = () => mat(0xe0ae45, 'plain', { glow: 0.3 });

const moth: Build = (k, body) => {
  const fur = mat(0x8a6a5a, 'fur'), dark = mat(0x3c2a26, 'fur'), ruff = mat(0xc9a27a, 'fur');
  const wingA = mat(0x8c4a34, 'speckle', { double: true }), wingB = mat(0x5a3430, 'speckle', { double: true });
  const fly = k.node(body, 0.02, 0.52, 0);
  k.ball(fly, fur, [0.15, 0.14, 0.13], [0, 0, 0], 9);
  k.ball(fly, ruff, [0.11, 0.16, 0.16], [-0.09, 0.01, 0], 8);
  const tail = k.node(fly, 0.1, -0.02, 0);
  k.ball(tail, dark, [0.2, 0.11, 0.11], [0.13, -0.05, 0], 9, [0, 0, -0.35]);
  k.ring(tail, fire(), 0.095, 0.012, [0.16, -0.06, 0], [0, PI / 2 - 0.2, 0], 9);
  const head = k.node(fly, -0.2, 0.07, 0);
  k.ball(head, fur, [0.12, 0.12, 0.13]);
  k.eye(head, [-0.08, 0.01, 0.09], 0.08, 0xffa63a, dark, 0.3, 0.5);
  k.eye(head, [-0.08, 0.01, -0.08], 0.068, 0xffa63a, dark, 0.3, 0.5);
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, -0.04, 0.1, s * 0.06);
    const tip: V3 = [-0.18, 0.25, s * 0.17];
    k.rod(a, dark, [0, 0, 0], tip, 0.014);
    for (let i = 1; i <= 4; i++) k.box(a, ruff, [0.11 - i * 0.012, 0.018, 0.018], [tip[0] * i / 4, tip[1] * i / 4, tip[2] * i / 4], [0, 0, 0.62]);
    return a;
  });
  const burn: ReturnType<typeof k.node>[] = [];
  const wings = [1, -1].map((s) => {
    const w = k.node(fly, 0, 0.07, s * 0.1);
    const plane = k.node(w);
    plane.rotation.x = s * 0.65;
    const edge = (pts: [number, number][], from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const [ax, ay] = pts[i]!, [bx, by] = pts[i + 1]!;
        k.rod(plane, i % 2 ? fire() : hot(), [ax, ay, 0.004 * s], [bx, by, 0.004 * s], 0.017, 0.017);
        const e = k.node(plane, (ax + bx) / 2, (ay + by) / 2, 0);
        k.cone(e, fire(), 0.025, 0.08, [0.01, 0.04, 0], [0, 0, -0.4], 3);
        burn.push(e);
      }
    };
    const fore: [number, number][] = [[-0.06, 0], [-0.14, 0.24], [-0.08, 0.46], [0.09, 0.44], [0.16, 0.48], [0.26, 0.38], [0.23, 0.3], [0.36, 0.24], [0.1, 0.03]];
    const hind: [number, number][] = [[0.05, -0.01], [0.24, 0.13], [0.45, 0.14], [0.5, 0.02], [0.42, -0.02], [0.45, -0.14], [0.26, -0.17], [0.08, -0.08]];
    k.flat(plane, wingA, fore);
    k.flat(plane, wingB, hind, [0, 0, -0.012 * s]);
    edge(fore, 1, 7);
    edge(hind, 1, 6);
    ([[0.04, 0.3], [0.33, 0.04]] as [number, number][]).forEach(([x, y]) => { k.ring(plane, hot(), 0.05, 0.013, [x, y, 0.008 * s], [0, 0, 0], 8); k.ball(plane, dark, [0.03, 0.03, 0.01], [x, y, 0.006 * s], 5); });
    return w;
  });
  const legs = [-0.06, 0.04].flatMap((x) => [1, -1].map((s) => {
    const l = k.node(fly, x, -0.08, s * 0.08);
    k.limb(l, dark, [[0, 0, 0], [-0.05, -0.1, s * 0.08], [-0.04, -0.22, s * 0.07]], 0.022, 0.01);
    return l;
  }));
  const sparks = [0, 1, 2, 3, 4, 5].map((i) => {
    const p = k.node(body, 0.1 + (i % 3) * 0.14, 0.55, (i % 2 ? -1 : 1) * 0.2);
    k.rock(p, i % 2 ? hot() : fire(), 0.022);
    return p;
  });
  const drift = (t: number) => sparks.forEach((p, i) => {
    const f = (t * 0.7 + i / 6) % 1;
    p.position.y -= f * 0.45;
    p.position.x += f * 0.15 + sin(t * 5 + i) * 0.03;
    p.scale.setScalar(1 - f * 0.8);
  });
  const flap = (a: number) => wings.forEach((w, i) => (w.rotation.x = (i ? -1 : 1) * a));
  return {
    height: 1.0,
    idle(t) {
      fly.position.y += sin(t * 3.4) * 0.06;
      flap(sin(t * 10) * 0.42);
      tail.rotation.z = sin(t * 3.4 + 1) * 0.14;
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 4 + i * 2) * 0.12));
      burn.forEach((e, i) => e.scale.setScalar(Math.max(0.15, 0.7 + sin(t * 13 + i * 2.3) * 0.6)));
      drift(t);
    },
    attack: {
      wind: 0.28, hit: 0.52, end: 0.88, reach: 0.9,
      pose({ wind, go, after }) {
        fly.position.y += wind * 0.25 - go * 0.05;
        fly.rotation.z = -wind * 0.4 + go * 0.45;
        flap(wind * -0.5 + go * 0.75);
        burn.forEach((e) => e.scale.setScalar(1 + go * 1.4));
        sparks.forEach((p, i) => { const b = bump(after, -0.02, 0.3); p.position.x -= b * (0.5 + (i % 3) * 0.1); p.position.y += sin(i * 2) * b * 0.2; p.scale.setScalar(1 + b * 2); });
      },
    },
    guard(g) { flap(1.15 * g); wings.forEach((w) => { w.position.x -= 0.2 * g; w.rotation.z = 0.5 * g; }); legs.forEach((l) => (l.rotation.z = -0.6 * g)); },
    spell(c, t) { flap(sin(t * 34) * 0.6 * c); burn.forEach((e) => e.scale.setScalar(1 + c * 1.6)); sparks.forEach((p, i) => { p.position.x -= c * 0.4 * ((t * 3 + i / 6) % 1); p.scale.setScalar(1 + c * 1.5); }); },
    die(d) {
      const f = fall(d, 0.12, 0.6);
      fly.position.y -= f * 0.4;
      fly.rotation.z = ramp(d, 0.1, 0.5) * 0.3;
      wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * f * 0.85; w.scale.setScalar(1 - ramp(d, 0.3, 0.95) * 0.55); });
      burn.forEach((e) => e.scale.setScalar(Math.max(0.01, 1 + bump(d, 0, 0.8) * 1.5 - d)));
      sparks.forEach((p) => (p.visible = d < 0.7));
      legs.forEach((l) => (l.rotation.z = -f * 1.2));
    },
  };
};

const bellows: Build = (k, body) => {
  const shell = mat(0x5f8a4a, 'chitin'), dark = mat(0x2f4228, 'chitin'), leather = mat(0x8a4a2a, 'weave'), crease = mat(0x4d2616), wood = mat(0xa8763f, 'plank'), rim = brass();
  const trunk = k.node(body, 0.02, 0.26, 0);
  const outline: [number, number][] = [[-0.36, -0.14], [-0.36, 0.14], [-0.1, 0.36], [0.2, 0.33], [0.46, 0], [0.2, -0.33], [-0.1, -0.36]];
  const board = (parent: Parameters<typeof k.node>[0], m: typeof shell, y: number, s: number) => {
    const p = k.node(parent, 0, y, 0);
    p.scale.set(s, 1, s);
    for (const [dy, c] of [[0.03, m], [-0.03, m]] as const) k.flat(p, c, outline, [0, dy, 0], [-PI / 2, 0, 0]).material = m;
    outline.forEach(([x, z], i) => { const [bx, bz] = outline[(i + 1) % outline.length]!; k.rod(p, rim, [x, 0, z], [bx, 0, bz], 0.035); });
    return p;
  };
  board(trunk, mat(0x2f4228, 'chitin', { double: true }), 0.02, 1);
  const folds = [0, 1, 2].map((i) => {
    const f = k.node(trunk, 0.02, 0.09 + i * 0.1, 0);
    k.cyl(f, leather, 0.24, 0.34, 0.055, [0, 0.025, 0], undefined, 9);
    k.cyl(f, leather, 0.34, 0.24, 0.055, [0, -0.028, 0], undefined, 9);
    k.ring(f, crease, 0.34, 0.012, [0, 0, 0], [PI / 2, 0, 0], 9);
    return f;
  });
  const top = k.node(trunk, 0.4, 0.38, 0);
  const lid = k.node(top, -0.4, 0, 0);
  board(lid, mat(0x5f8a4a, 'chitin', { double: true }), 0, 1.02);
  k.dome(lid, shell, [0.34, 0.14, 0.3], [0.02, 0.02, 0], 10);
  k.box(lid, dark, [0.6, 0.03, 0.03], [0.05, 0.16, 0]);
  ([[0.12, 0.13, 0.15], [-0.14, 0.11, 0.16], [0.24, 0.1, -0.1]] as [number, number, number][]).forEach((p) => k.ball(lid, mat(0xd8c24a), 0.04, p, 6));
  const handle = k.node(lid, 0.36, 0.05, 0);
  k.rod(handle, wood, [0, 0, 0], [0.24, 0.17, 0], 0.04);
  k.ball(handle, wood, 0.065, [0.25, 0.18, 0], 6);
  const head = k.node(trunk, -0.42, 0.13, 0);
  k.ball(head, shell, [0.16, 0.15, 0.19]);
  k.eye(head, [-0.07, 0.08, 0.13], 0.08, 0xffcc44, dark, -0.15, 0.5);
  k.eye(head, [-0.07, 0.08, -0.12], 0.07, 0xffcc44, dark, -0.15, 0.5);
  const nozzle = k.node(head, -0.13, -0.05, 0);
  k.cyl(nozzle, rim, 0.095, 0.04, 0.24, [-0.1, -0.02, 0], [0, 0, PI / 2 + 0.2 + PI], 8);
  k.ring(nozzle, iron(), 0.092, 0.018, [-0.22, -0.045, 0], [0, PI / 2, 0], 8);
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, -0.04, 0.14, s * 0.07);
    k.limb(a, dark, [[0, 0, 0], [-0.06, 0.2, s * 0.1], [-0.22, 0.2, s * 0.2]], 0.018, 0.01);
    k.ball(a, rim, 0.03, [-0.22, 0.2, s * 0.2], 5);
    return a;
  });
  const legs = [-0.24, 0.02, 0.26].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.27, s * 0.28);
    k.limb(l, dark, [[0, 0, 0], [(i - 1) * 0.08, 0.04, s * 0.17], [(i - 1) * 0.14, -0.25, s * 0.22]], 0.045, 0.025);
    return l;
  }));
  const puffs = [0, 1, 2, 3].map(() => {
    const p = k.node(body, -0.78, 0.33, 0.1);
    k.rock(p, mat(0xb8b0a4, 'speckle', { opacity: 0.7 }), 0.1);
    p.visible = false;
    return p;
  });
  const squeeze = (s: number) => {
    folds.forEach((f, i) => { f.scale.y = s; f.position.y -= (1 - s) * (0.05 + i * 0.1); });
    top.position.y -= (1 - s) * 0.3;
  };
  const blow = (t: number, from: number, size: number) => puffs.forEach((p, i) => {
    const f = (t - from - i * 0.04) / 0.32;
    p.visible = f > 0 && f < 1;
    p.position.x -= f * 0.65;
    p.position.y += sin(i * 2.6) * f * 0.25;
    p.position.z += sin(i * 4) * f * 0.2;
    p.scale.setScalar(Math.max(0.01, size * (0.4 + f) * (1 - f * f)));
  });
  return {
    height: 0.85,
    arrive: 'scuttle',
    idle(t) {
      const breath = sin(t * 2.8);
      squeeze(0.92 + breath * 0.14);
      top.rotation.z = -breath * 0.05 - 0.06;
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 3.7 + i * 2) * 0.15));
      nozzle.scale.setScalar(1 - breath * 0.06);
    },
    attack: {
      wind: 0.34, hit: 0.54, end: 0.9, reach: 0.45,
      pose({ t, wind, go }) {
        squeeze(1 + wind * 0.55 - go * 0.6);
        top.rotation.z = -wind * 0.3;
        head.position.x -= go * 0.1;
        nozzle.scale.setScalar(1 + go * 0.5);
        trunk.rotation.z = -go * 0.1;
        blow(t, 0.5, 1.4);
      },
    },
    guard(g) { head.position.x += 0.16 * g; lid.position.y -= 0.08 * g; },
    spell(c, t) {
      const pump = Math.abs(sin(t * 11));
      squeeze(1 + c * (pump * 0.8 - 0.3));
      handle.rotation.z = c * pump * 0.3;
      blow(t, 0.3, 1.2);
    },
    die(d) {
      squeeze(1 + bump(d, 0, 0.3) * 0.4 - ramp(d, 0.3, 0.7) * 0.75);
      trunk.position.y -= fall(d, 0.25, 0.6) * 0.16;
      top.rotation.z = ramp(d, 0.3, 0.6) * 0.1 - bump(d, 0.5, 0.85) * 0.25;
      head.rotation.z = ramp(d, 0.3, 0.6) * 0.45;
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * ramp(d, 0.25, 0.6) * 0.9; l.position.y -= ramp(d, 0.25, 0.6) * 0.1; });
      blow(d, 0.3, 1.1);
    },
  };
};

const earwig: Build = (k, body) => {
  const hide = mat(0xa4502c, 'chitin'), dark = mat(0x552416, 'chitin'), belly = mat(0xd48a4a, 'chitin'), black = iron();
  const trunk = k.node(body, 0, 0.34, 0);
  k.ball(trunk, dark, [0.24, 0.17, 0.23], [-0.18, 0.02, 0], 10);
  k.ball(trunk, hide, [0.22, 0.15, 0.24], [0.02, 0, 0], 10);
  k.box(trunk, belly, [0.03, 0.03, 0.4], [0.02, 0.15, 0]);
  // the abdomen arches up and over, carrying the tongs
  const tail: ReturnType<typeof k.node>[] = [];
  let at = k.node(trunk, 0.2, 0.01, 0);
  const bends = [0.25, 0.5, 0.65, 0.65, 0.55];
  bends.forEach((bend, i) => {
    at.rotation.z = bend;
    const r = 0.18 - i * 0.02;
    k.ball(at, i % 2 ? dark : hide, [0.14, r * 0.85, r], [0.08, 0, 0], 9);
    k.ring(at, belly, r * 0.8, 0.018, [0.14, 0, 0], [0, PI / 2, 0], 9);
    tail.push(at);
    at = k.node(at, 0.18, 0, 0);
  });
  const jawA = k.node(at, 0, 0, 0), jawB = k.node(at, 0, 0, 0);
  jawA.scale.setScalar(1.2);
  jawB.scale.setScalar(1.2);
  for (const [j, s] of [[jawA, 1], [jawB, -1]] as const) {
    k.limb(j, black, [[0, s * 0.03, 0], [0.16, s * 0.15, 0], [0.34, s * 0.17, 0]], 0.042, 0.036);
    k.rod(j, fire(), [0.32, s * 0.17, 0], [0.47, s * 0.11, 0], 0.042, 0.036);
    k.rod(j, hot(), [0.47, s * 0.11, 0], [0.54, s * 0.02, 0], 0.036, 0.012);
    k.rod(j, black, [0, 0, s * 0.04], [-0.14, -s * 0.11, s * 0.04], 0.034);
  }
  k.ball(at, brass(), 0.075, [0.01, 0, 0], 7);
  const head = k.node(trunk, -0.45, 0.03, 0);
  k.ball(head, hide, [0.18, 0.16, 0.2]);
  k.eye(head, [-0.11, 0.07, 0.12], 0.075, 0xffe05a, dark, 0.45);
  k.eye(head, [-0.11, 0.07, -0.11], 0.065, 0xffe05a, dark, 0.45);
  const mandibles = [1, -1].map((s) => {
    const m = k.node(head, -0.15, -0.07, s * 0.08);
    k.limb(m, black, [[0, 0, 0], [-0.13, -0.03, s * 0.06], [-0.18, -0.04, -s * 0.05]], 0.035, 0.008);
    return m;
  });
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, -0.09, 0.13, s * 0.06);
    k.limb(a, dark, [[0, 0, 0], [-0.17, 0.2, s * 0.14], [-0.4, 0.2, s * 0.22], [-0.48, 0.08, s * 0.24]], 0.022, 0.009);
    return a;
  });
  const legs = [-0.26, -0.04, 0.16].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.31, s * 0.17);
    k.limb(l, dark, [[0, 0, 0], [(i - 1) * 0.14 - 0.03, 0.08, s * 0.23], [(i - 1) * 0.24 - 0.05, -0.29, s * 0.32]], 0.048, 0.022);
    return l;
  }));
  const gape = (g: number) => { jawA.rotation.z = g; jawB.rotation.z = -g; };
  return {
    height: 1.25,
    arrive: 'scuttle',
    idle(t) {
      tail.forEach((s, i) => (s.rotation.z += sin(t * 2.2 - i * 0.6) * 0.035));
      gape(0.06 + bump(t % 2.1, 0, 0.3) * 0.25);
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 3.3 + i * 2.5) * 0.14));
      mandibles.forEach((m, i) => (m.rotation.y = (i ? 1 : -1) * Math.max(0, sin(t * 4.3)) * 0.3));
      trunk.position.y += sin(t * 2.2) * 0.012;
    },
    attack: {
      wind: 0.36, hit: 0.58, end: 0.96, reach: 0.35,
      pose({ t, wind, go }) {
        tail.forEach((s, i) => (s.rotation.z += wind * -0.14 + go * [0.45, 0.18, 0.22, 0.1, 0.05][i]!));
        gape(t < 0.55 ? wind * 0.65 + go * 0.5 : -0.1);
        at.scale.setScalar(1 + go * 0.2);
        tail[0]!.scale.setScalar(1 + go * 0.2);
        trunk.rotation.z = -wind * 0.1 + go * 0.16;
        head.position.y -= go * 0.05;
      },
    },
    guard(g) { tail.forEach((s, i) => (s.rotation.z += g * [0.2, 0.15, 0.2, 0.25, 0.3][i]!)); head.position.x += 0.1 * g; gape(0.7 * g); },
    spell(c, t) { tail.forEach((s, i) => (s.rotation.z -= c * [0, 0.05, 0.1, 0.1, 0.1][i]!)); gape(c * (0.3 + Math.abs(sin(t * 14)) * 0.35)); at.scale.setScalar(1 + c * 0.3); },
    die(d) {
      trunk.position.y -= fall(d, 0.1, 0.45) * 0.18;
      tail.forEach((s, i) => (s.rotation.z += bump(d, 0, 0.35) * 0.15 - fall(d, 0.25, 0.7) * [0.25, 0.5, 0.65, 0.62, 0.45][i]!));
      gape(ramp(d, 0.4, 0.7) * 0.5);
      head.rotation.z = ramp(d, 0.3, 0.6) * 0.3;
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * ramp(d, 0.1, 0.5) * 0.85; l.position.y -= ramp(d, 0.1, 0.5) * 0.17; });
      feelers.forEach((f) => (f.rotation.z = ramp(d, 0.4, 0.8) * 0.9));
    },
  };
};

const hauler: Build = (k, body) => {
  const hide = mat(0x7a8a90, 'speckle'), dark = mat(0x3c464c, 'chitin'), soot = mat(0x2a2422, 'speckle'), mortar = mat(0x8a3f2a, 'brick'), pale = mat(0xc97a4c, 'brick');
  const trunk = k.node(body, 0.08, 0.36, 0);
  k.ball(trunk, hide, [0.42, 0.24, 0.36], [0, 0, 0], 11);
  const oven = k.node(trunk, 0.12, 0.1, 0);
  // courses of bricks, stepping in like a beehive kiln
  const bricks: { n: ReturnType<typeof k.node>; row: number; a: number }[] = [];
  ([[0.42, 9, 0.02], [0.4, 8, 0.19], [0.33, 7, 0.36], [0.22, 5, 0.52]] as [number, number, number][]).forEach(([r, count, y], row) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * PI * 2 + row * 0.35;
      const n = k.node(oven, Math.cos(a) * r, y + 0.04, Math.sin(a) * r);
      n.rotation.y = -a;
      k.box(n, [brick(), mortar, pale][(i + row) % 3]!, [0.16, 0.155, ((PI * 2 * r) / count) * 0.94]);
      bricks.push({ n, row, a });
    }
  });
  const core = k.node(oven, 0, 0.28, 0);
  k.cyl(core, soot, 0.2, 0.36, 0.56, [0, 0, 0], undefined, 9);
  const cap = k.node(oven, 0, 0.66, 0);
  k.dome(cap, mortar, [0.2, 0.13, 0.2], [0, 0, 0], 9);
  k.cyl(cap, iron(), 0.07, 0.085, 0.24, [0.04, 0.17, 0], undefined, 8);
  k.cyl(cap, fire(), 0.05, 0.05, 0.02, [0.04, 0.3, 0], undefined, 8);
  const door = k.node(oven, -0.19, 0.18, 0.41);
  door.rotation.y = -0.45;
  k.box(door, iron(), [0.3, 0.27, 0.05]);
  k.ring(door, iron(), 0.15, 0.028, [0, 0.11, 0], [0, 0, 0], 9, PI);
  const glow = k.node(door, 0, 0, 0.035);
  k.box(glow, fire(), [0.22, 0.2, 0.02]);
  [-0.055, 0.055].forEach((x) => k.box(door, iron(), [0.03, 0.24, 0.02], [x, 0, 0.05]));
  const head = k.node(trunk, -0.43, 0.04, 0);
  k.ball(head, hide, [0.2, 0.19, 0.22], [0, 0, 0], 10);
  const snout = k.node(head, -0.14, -0.03, 0);
  k.limb(snout, dark, [[0, 0, 0], [-0.18, 0.01, 0], [-0.32, -0.12, 0]], 0.085, 0.06);
  k.ball(snout, soot, 0.075, [-0.33, -0.13, 0], 7);
  k.eye(head, [-0.11, 0.11, 0.13], 0.085, 0xffb53a, dark, 0.3, 0.4);
  k.eye(head, [-0.11, 0.11, -0.12], 0.075, 0xffb53a, dark, 0.3, 0.4);
  k.box(head, pale, [0.22, 0.09, 0.3], [0.02, 0.23, 0], [0, 0, 0.12]);
  const feelers = [1, -1].map((s) => {
    const a = k.node(snout, -0.17, 0.02, s * 0.07);
    k.limb(a, dark, [[0, 0, 0], [0.0, 0.08, s * 0.18], [-0.14, 0.17, s * 0.23]], 0.022, 0.014);
    k.ball(a, dark, 0.045, [-0.14, 0.17, s * 0.23], 6);
    return a;
  });
  const legs = [-0.22, 0.06, 0.34].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.33, s * 0.3);
    k.limb(l, dark, [[0, 0, 0], [(i - 1) * 0.08 - 0.02, 0.03, s * 0.2], [(i - 1) * 0.13 - 0.03, -0.29, s * 0.23]], 0.075, 0.05);
    return l;
  }));
  return {
    height: 1.3,
    idle(t) {
      trunk.position.y += sin(t * 1.8) * 0.014;
      oven.rotation.z = sin(t * 1.8 - 1) * 0.015;
      glow.scale.set(1, 0.85 + sin(t * 7) * 0.1 + sin(t * 3.1) * 0.08, 1);
      head.rotation.z = sin(t * 1.3) * 0.08;
      snout.rotation.y = sin(t * 2.1) * 0.12;
      feelers.forEach((f, i) => (f.rotation.x = sin(t * 5 + i * 3) * 0.2));
    },
    attack: {
      wind: 0.4, hit: 0.64, end: 1, reach: 0.75,
      pose({ t, wind, go, after }) {
        head.rotation.z = -wind * 0.35 + go * 0.5;
        head.position.x += wind * 0.08 - go * 0.04;
        trunk.rotation.z = -wind * 0.14 + go * 0.16;
        legs.forEach((l, i) => (l.rotation.z = sin(t * 26 + i * 2.2) * 0.35 * bump(t, 0.3, 0.75) + (i < 2 ? wind * 0.3 : 0)));
        cap.position.y += bump(after, 0, 0.25) * 0.18;
        bricks.forEach((b) => (b.n.position.y += bump(after, 0.02 + b.row * 0.03, 0.2 + b.row * 0.03) * 0.06 * b.row));
      },
    },
    guard(g) { head.position.x += 0.24 * g; head.position.y -= 0.06 * g; trunk.position.y -= 0.12 * g; legs.forEach((l) => l.scale.setScalar(1 - 0.3 * g)); },
    die(d) {
      bricks.forEach((b, i) => {
        const f = fall(d, 0.08 + (3 - b.row) * 0.07, 0.5 + (3 - b.row) * 0.07);
        const spread = 0.18 + (i % 4) * 0.09;
        b.n.position.x += Math.cos(b.a) * f * spread;
        b.n.position.z += Math.sin(b.a) * f * spread;
        b.n.position.y -= f * (b.n.position.y + 0.34 - (i % 3) * 0.05);
        b.n.rotation.x = f * ((i % 5) - 2) * 0.5;
        b.n.rotation.z = f * ((i % 3) - 1) * 0.9;
      });
      cap.position.y -= fall(d, 0.1, 0.55) * 0.55;
      cap.rotation.z = -fall(d, 0.1, 0.55) * 0.6;
      core.scale.y = 1 - fall(d, 0.15, 0.6) * 0.65;
      core.position.y -= fall(d, 0.15, 0.6) * 0.2;
      door.position.y -= fall(d, 0.1, 0.5) * 0.35;
      door.position.z += ramp(d, 0.1, 0.5) * 0.12;
      door.rotation.x = -ramp(d, 0.3, 0.6) * 1.2;
      glow.scale.setScalar(1 - ramp(d, 0.3, 0.8) * 0.9);
      trunk.position.y -= fall(d, 0.3, 0.6) * 0.14;
      head.rotation.z = ramp(d, 0.3, 0.65) * 0.3;
      legs.forEach((l, i) => (l.rotation.x = (i % 2 ? 1 : -1) * ramp(d, 0.2, 0.55) * 0.9));
    },
  };
};

const matron: Build = (k, body) => {
  const hide = mat(0x9a3028, 'chitin'), dark = mat(0x561a1a, 'chitin'), apron = mat(0xb4aea4, 'speckle', { double: true }), black = iron(), rim = brass();
  const cloth = mat(0x3f7a74, 'weave');
  const hips = k.node(body, 0.06, 0.66, 0);
  const stove = k.node(hips, 0.46, 0.14, 0);
  k.ball(stove, black, [0.42, 0.45, 0.44], [0, 0, 0], 14);
  [-0.22, 0.22].forEach((y) => k.ring(stove, rim, 0.37, 0.025, [0, y, 0], [PI / 2, 0, 0], 14));
  const door = k.node(stove, 0.03, -0.02, 0.43);
  k.cyl(door, black, 0.21, 0.21, 0.06, [0, 0, 0], [PI / 2, 0, 0], 12);
  const flames = k.node(door, 0, 0, 0.035);
  k.cyl(flames, fire(), 0.16, 0.16, 0.01, [0, 0, 0], [PI / 2, 0, 0], 12);
  k.cone(flames, hot(), 0.08, 0.18, [-0.03, -0.01, 0.008], undefined, 5).scale.z = 0.2;
  k.cone(flames, hot(), 0.05, 0.12, [0.07, -0.04, 0.009], undefined, 5).scale.z = 0.2;
  [-0.09, 0, 0.09].forEach((x) => k.box(door, black, [0.025, 0.34, 0.025], [x, 0, 0.055]));
  k.ring(door, rim, 0.2, 0.025, [0, 0, 0.035], [0, 0, 0], 14);
  const pipe = k.node(stove, 0.14, 0.4, 0);
  k.cyl(pipe, black, 0.1, 0.11, 0.34, [0, 0.14, 0], undefined, 9);
  k.cyl(pipe, black, 0.14, 0.14, 0.07, [0, 0.33, 0], undefined, 9);
  const smoke = [0, 1, 2].map(() => {
    const p = k.node(pipe, 0, 0.42, 0);
    k.rock(p, mat(0x6a6460, 'speckle', { opacity: 0.7 }), 0.09);
    return p;
  });
  const chest = k.node(hips, -0.08, 0.16, 0);
  k.ball(chest, hide, [0.2, 0.34, 0.25], [-0.02, 0.18, 0], 10);
  k.ball(chest, dark, 0.14, [0.08, -0.05, 0], 8);
  const skirt = k.node(hips, -0.14, 0.1, 0);
  k.add(skirt, new THREE.CylinderGeometry(0.21, 0.4, 0.62, 10, 1, true, -PI / 2 - 1.35, 2.7), apron, [0, -0.16, 0]);
  k.geometries.push((skirt.children[0] as THREE.Mesh).geometry);
  k.ring(skirt, cloth, 0.22, 0.04, [0, 0.14, 0], [PI / 2, 0, 0], 12);
  ([[-0.29, -0.3, 0.14], [-0.34, -0.14, -0.06], [-0.24, -0.02, 0.15]] as [number, number, number][]).forEach((p) => k.ball(skirt, mat(0x55504a, 'speckle'), [0.06, 0.07, 0.07], p, 6));
  const head = k.node(chest, -0.1, 0.6, 0);
  k.ball(head, hide, [0.23, 0.2, 0.22], [0, 0, 0], 11);
  k.eye(head, [-0.16, 0.04, 0.13], 0.085, 0xffc040, dark, 0.45, 0.45);
  k.eye(head, [-0.17, 0.04, -0.09], 0.075, 0xffc040, dark, 0.45, 0.45);
  k.dome(head, cloth, [0.245, 0.21, 0.24], [0.02, 0.07, 0], 11, [0, 0, -0.22]);
  [1, -1].forEach((s) => k.cone(head, cloth, 0.06, 0.2, [0.25, 0.07, s * 0.07], [s * 0.9, 0, -1.9], 4));
  const jaws = [1, -1].map((s) => {
    const j = k.node(head, -0.18, -0.1, s * 0.09);
    k.limb(j, black, [[0, 0, 0], [-0.14, -0.06, s * 0.08], [-0.17, -0.11, -s * 0.05]], 0.05, 0.012);
    return j;
  });
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, -0.08, 0.22, s * 0.1);
    k.limb(a, dark, [[0, 0, 0], [-0.02, 0.24, s * 0.17], [-0.29, 0.19, s * 0.28]], 0.03, 0.016);
    k.ball(a, dark, 0.045, [-0.29, 0.19, s * 0.28], 6);
    return a;
  });
  const arm = k.node(chest, -0.04, 0.16, 0.27);
  k.limb(arm, hide, [[0, 0, 0], [-0.1, -0.18, 0.2], [-0.33, -0.08, 0.16]], 0.075, 0.055);
  const ladle = k.node(arm, -0.33, -0.08, 0.17);
  k.rod(ladle, black, [0.08, -0.1, 0], [-0.25, 0.34, 0], 0.035);
  k.add(ladle, new THREE.SphereGeometry(0.16, 9, 5, 0, PI * 2, PI / 2, PI / 2), mat(0x444650, 'rust', { double: true }), [-0.31, 0.42, 0]);
  k.geometries.push((ladle.children[ladle.children.length - 1] as THREE.Mesh).geometry);
  k.cyl(ladle, fire(), 0.15, 0.15, 0.02, [-0.31, 0.415, 0], undefined, 9);
  k.ball(ladle, hot(), 0.06, [-0.33, 0.44, 0.03], 6);
  const other = k.node(chest, -0.04, 0.28, -0.25);
  k.limb(other, hide, [[0, 0, 0], [0.0, -0.22, -0.2], [-0.2, -0.3, -0.1]], 0.075, 0.05);
  const legs = [-0.08, 0.2].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.6, s * 0.18);
    k.limb(l, dark, [[0, 0, 0], [(i ? 0.24 : -0.16), 0.04 - (i ? 0 : 0.2), s * 0.24], [(i ? 0.42 : -0.18), -0.56, s * 0.3]], 0.075, 0.04);
    k.box(l, black, [0.2, 0.06, 0.12], [i ? 0.39 : -0.23, -0.57, s * 0.3]);
    return l;
  }));
  const cinders = [0, 1, 2, 3].map(() => {
    const p = k.node(body, -0.6, 1.5, 0.4);
    k.rock(p, fire(), 0.06);
    p.visible = false;
    return p;
  });
  return {
    height: 1.9,
    idle(t) {
      hips.position.y += sin(t * 1.6) * 0.018;
      chest.rotation.z = sin(t * 1.6 - 0.8) * 0.035;
      flames.scale.set(1 + sin(t * 9) * 0.05, 1 + sin(t * 13) * 0.08, 1);
      smoke.forEach((p, i) => { const f = (t * 0.45 + i / 3) % 1; p.position.y += f * 0.45; p.position.x += f * f * 0.25; p.scale.setScalar(Math.max(0.01, (0.4 + f) * (1 - f) * 1.6)); });
      ladle.rotation.z = sin(t * 2.4) * 0.14;
      ladle.rotation.x = sin(t * 1.2) * 0.1;
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 2.3 + i * 2) * 0.1));
      jaws.forEach((j, i) => (j.rotation.y = (i ? 1 : -1) * Math.max(0, sin(t * 3.2)) * 0.2));
    },
    attack: {
      wind: 0.42, hit: 0.66, end: 1, reach: 0.5,
      pose({ wind, go, after }) {
        arm.rotation.z = -wind * 1.5 + go * 0.7;
        arm.position.x -= go * 0.08;
        ladle.rotation.z = -wind * 0.7 + go * 0.5;
        chest.rotation.z = -wind * 0.3 + go * 0.38;
        head.rotation.z = -wind * 0.1 + go * 0.1;
        other.rotation.z = wind * 0.7;
        flames.scale.setScalar(1 + go * 0.25);
        cinders.forEach((p, i) => {
          const f = after / 0.28;
          p.visible = f > 0 && f < 1;
          p.position.set(-0.75 - f * (0.25 + i * 0.08), 0.85 + f * (i - 1.5) * 0.25 - f * f * 0.5, 0.4 + (i - 1.5) * 0.12);
        });
      },
    },
    guard(g) { other.rotation.z = -0.9 * g; arm.position.y -= 0.05 * g; arm.rotation.z = 0.2 * g; head.position.y -= 0.1 * g; },
    spell(c, t) {
      flames.scale.setScalar(1 + c * 0.35);
      door.scale.setScalar(1 + c * 0.2);
      arm.rotation.z = c * (0.3 + sin(t * 16) * 0.3);
      smoke.forEach((p, i) => { const f = (t * 2 + i / 3) % 1; p.position.y += f * 0.4 * c; p.scale.setScalar(1 + c * 1.2 * (1 - f)); });
    },
    die(d) {
      const f = fall(d, 0.15, 0.6);
      hips.position.y -= f * 0.3;
      chest.rotation.z = -bump(d, 0, 0.35) * 0.35 + ramp(d, 0.3, 0.75) * 1.15;
      head.rotation.z = ramp(d, 0.4, 0.8) * 0.3;
      stove.rotation.z = -ramp(d, 0.2, 0.6) * 0.2;
      pipe.position.x += ramp(d, 0.25, 0.65) * 0.3;
      pipe.position.y -= fall(d, 0.25, 0.65) * 0.55;
      pipe.rotation.z = -ramp(d, 0.25, 0.65) * 1.7;
      flames.scale.setScalar(Math.max(0.01, 1 - ramp(d, 0.3, 0.8)));
      smoke.forEach((p) => (p.visible = d < 0.5));
      arm.rotation.z = ramp(d, 0.2, 0.55) * 0.7;
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * f * 0.8; l.position.y -= f * 0.3; });
    },
  };
};

const returnAddress: Build = (k, body) => {
  const flesh = mat(0xc8563a, 'speckle'), deep = mat(0x7a2c24, 'chitin'), under = mat(0xe39a68, 'speckle'), wax = mat(0xc4202c, 'plain', { glow: 0.35 });
  const stone = mat(0x7a7480, 'brick'), stone2 = mat(0x5c5662, 'brick'), char = mat(0x2a2428, 'plank'), roofing = mat(0x3f6a70, 'rust'), rim = brass();
  const dark = mat(0x2a2026, 'speckle');
  const windowsAll: THREE.Mesh[] = [];
  body.scale.setScalar(0.96);
  const shellNode = k.node(body, 0.42, 0.42, -0.05);
  const tower = k.node(shellNode);
  tower.rotation.y = 0.2;
  const window = (parent: Parameters<typeof k.node>[0], x: number, y: number, z: number, side = false) => {
    const w = k.node(parent, x, y, z);
    if (side) w.rotation.y = -PI / 2;
    k.box(w, char, [0.19, 0.27, 0.04]);
    k.cyl(w, char, 0.095, 0.095, 0.04, [0, 0.135, 0], [PI / 2, 0, 0], 8);
    windowsAll.push(k.box(w, (windowsAll.length * 5) % 3 ? hot() : fire(), [0.13, 0.22, 0.02], [0, 0, 0.022]), k.cyl(w, hot(), 0.065, 0.065, 0.02, [0, 0.12, 0.022], [PI / 2, 0, 0], 8));
    k.nodes.push(...windowsAll.slice(-2)); // posed by the spell, so rested like any node
    k.box(w, char, [0.02, 0.27, 0.02], [0, 0.04, 0.04]);
    k.box(w, stone2, [0.23, 0.05, 0.09], [0, -0.16, 0.01]);
  };
  // ground floor, upper floor, turret: a burnt office
  const lower = k.node(tower);
  k.box(lower, stone, [1.3, 0.82, 1.1], [0, 0.41, 0]);
  k.box(lower, stone2, [1.4, 0.1, 1.2], [0, 0.85, 0]);
  [-0.4, 0, 0.4].forEach((x) => window(lower, x, 0.45, 0.56));
  [-0.25, 0.25].forEach((z) => window(lower, -0.66, 0.5, z, true));
  const upper = k.node(tower, 0.08, 0.9, -0.04);
  k.box(upper, stone, [0.98, 0.68, 0.88], [0, 0.34, 0]);
  k.box(upper, stone2, [1.08, 0.09, 0.98], [0, 0.71, 0]);
  [-0.24, 0.24].forEach((x) => window(upper, x, 0.32, 0.45));
  window(upper, -0.5, 0.34, 0.05, true);
  k.box(upper, rim, [0.62, 0.11, 0.03], [0, 0.6, 0.46]);
  const turret = k.node(upper, 0.1, 0.75, 0);
  k.cyl(turret, stone, 0.3, 0.34, 0.55, [0, 0.27, 0], undefined, 10);
  k.cyl(turret, stone2, 0.38, 0.38, 0.08, [0, 0.56, 0], undefined, 10);
  const clock = k.node(turret, -0.08, 0.3, 0.33);
  k.cyl(clock, rim, 0.17, 0.17, 0.04, [0, 0, 0], [PI / 2, 0, 0], 12);
  k.cyl(clock, mat(0xf0e2b8, 'paper', { glow: 0.45 }), 0.135, 0.135, 0.02, [0, 0, 0.02], [PI / 2, 0, 0], 12);
  const hands = k.node(clock, 0, 0, 0.04);
  k.box(hands, char, [0.02, 0.11, 0.01], [0, 0.045, 0]);
  k.box(hands, char, [0.08, 0.02, 0.01], [0.03, 0, 0]);
  window(turret, -0.33, 0.27, 0, true);
  const roof = k.node(turret, 0, 0.6, 0);
  k.cone(roof, roofing, 0.45, 0.46, [0, 0.22, 0], [0, 0.3, 0], 8);
  k.rod(roof, rim, [0, 0.42, 0], [0, 0.66, 0], 0.02);
  const flag = k.node(roof, 0, 0.62, 0);
  k.flat(flag, mat(0xc4202c, 'weave', { double: true }), [[0, 0.05], [0.28, 0.01], [0.2, -0.05], [0.26, -0.11], [0, -0.09]]);
  const chimneys = [[0.45, 0.9, -0.2], [-0.5, 0.95, -0.3]].map((p) => {
    const c = k.node(tower, ...(p as [number, number, number]));
    k.box(c, mat(0x9a4a34, 'brick'), [0.18, 0.42, 0.18], [0, 0.18, 0]);
    k.box(c, char, [0.22, 0.07, 0.22], [0, 0.42, 0]);
    return c;
  });
  ([[-0.56, 0.9, 0.45, 0.5], [0.6, 0.95, 0.3, -0.6], [-0.42, 1.6, 0.25, 0.9]] as [number, number, number, number][]).forEach(([x, y, z, a]) => {
    k.box(tower, char, [0.07, 0.55, 0.07], [x, y + 0.12, z], [0, 0, a]);
    k.cone(tower, fire(), 0.035, 0.11, [x - Math.sin(a) * 0.28, y + 0.14 + Math.cos(a) * 0.28, z], undefined, 4);
  });
  const smoke = chimneys.flatMap((c, n) => [0, 1].map((i) => {
    const p = k.node(c, 0, 0.55, 0);
    k.rock(p, mat(0x8a8288, 'speckle', { opacity: 0.65 }), 0.11);
    p.userData.phase = i / 2 + n * 0.23;
    return p;
  }));
  // the crab
  const trunk = k.node(body, -0.42, 0.56, 0.05);
  k.ball(trunk, flesh, [0.45, 0.33, 0.45], [0, 0, 0], 12);
  k.ball(trunk, under, [0.36, 0.2, 0.37], [-0.12, -0.13, 0], 10);
  ([[-0.1, 0.3, 0.14], [0.12, 0.3, -0.1], [-0.25, 0.26, -0.15]] as [number, number, number][]).forEach((p) => k.cone(trunk, deep, 0.08, 0.16, p, [p[2], 0, -p[0] * 1.5], 5));
  const stalks = [1, -1].map((s) => {
    const a = k.node(trunk, -0.3, 0.2, s * 0.2);
    const tip: V3 = [-0.22, 0.5, s * 0.08];
    k.limb(a, flesh, [[0, 0, 0], [-0.05, 0.28, s * 0.05], tip], 0.09, 0.07);
    k.ring(a, wax, 0.085, 0.035, [-0.05, 0.28, s * 0.05], [PI / 2, 0.2, 0], 9);
    k.eye(a, tip, s > 0 ? 0.17 : 0.14, 0xffd060, deep, 0.3, 0.45);
    return a;
  });
  const feelers = [1, -1].map((s) => {
    const a = k.node(trunk, -0.4, 0.06, s * 0.08);
    k.limb(a, deep, [[0, 0, 0], [-0.35, 0.2, s * 0.15], [-0.55, -0.02, s * 0.22]], 0.028, 0.01);
    return a;
  });
  const mouth = k.node(trunk, -0.43, -0.12, 0);
  [-0.12, -0.04, 0.04, 0.12].forEach((z) => k.cone(mouth, deep, 0.035, 0.18, [0, -0.04, z], [PI, 0, 0], 4));
  const claws = [1, -1].map((s) => {
    const big = s > 0 ? 1 : 0.82;
    const arm = k.node(trunk, -0.14, -0.08, s * 0.38);
    k.limb(arm, flesh, [[0, 0, 0], [-0.08, 0.14, s * 0.3], [-0.4, 0.02, s * 0.3]], 0.14 * big, 0.12 * big);
    k.ball(arm, wax, 0.15 * big, [-0.08, 0.14, s * 0.3], 9);
    k.ball(arm, wax, 0.11 * big, [0, 0, 0], 8);
    const claw = k.node(arm, -0.42, 0.01, s * 0.3);
    claw.scale.setScalar(big);
    k.ball(claw, flesh, [0.29, 0.22, 0.18], [-0.14, 0, 0], 11);
    k.ring(claw, wax, 0.13, 0.05, [0.08, 0, 0], [0, PI / 2, 0], 10);
    k.cone(claw, under, 0.11, 0.4, [-0.53, -0.09, 0], [0, 0, PI / 2 - 0.12]);
    const pincer = k.node(claw, -0.3, 0.09, 0);
    k.cone(pincer, flesh, 0.12, 0.46, [-0.21, 0.02, 0], [0, 0, PI / 2 + 0.1]);
    [-0.4, -0.52].forEach((x) => k.cone(claw, deep, 0.035, 0.08, [x, -0.02, 0], undefined, 4));
    return { arm, claw, pincer };
  });
  const legs = [-0.12, 0.3].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x - 0.1, 0.5, s * 0.4);
    const knee: V3 = [(i ? 0.28 : -0.1), 0.18, s * 0.42], foot: V3 = [(i ? 0.38 : -0.14), -0.48, s * 0.55];
    k.limb(l, flesh, [[0, 0, 0], knee, foot], 0.13, 0.05);
    k.ball(l, wax, 0.12, knee, 8);
    return l;
  }));
  const letters = [0, 1, 2, 3, 4].map(() => {
    const p = k.node(body, -0.2, 2.3, 0.6);
    k.box(p, mat(0xefe4c6, 'paper'), [0.24, 0.16, 0.02]);
    k.ball(p, wax, [0.035, 0.035, 0.02], [0, 0, 0.015], 5);
    p.visible = false;
    return p;
  });
  const puff = (t: number, rate: number, size: number) => smoke.forEach((p) => {
    const f = (t * rate + (p.userData.phase as number)) % 1;
    p.position.y += f * 0.55;
    p.position.x += f * f * 0.3;
    p.scale.setScalar(Math.max(0.01, size * (0.4 + f) * (1 - f) * 1.6));
  });
  return {
    height: 3.05,
    idle(t) {
      shellNode.position.y += sin(t * 1.1) * 0.025;
      shellNode.rotation.z = sin(t * 1.1 - 0.6) * 0.018;
      trunk.position.y += sin(t * 1.1 + 0.8) * 0.025;
      stalks.forEach((s, i) => { s.rotation.z = sin(t * 1.5 + i * 2) * 0.12; s.rotation.x = sin(t * 0.9 + i) * 0.1; });
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 3 + i * 2.2) * 0.16));
      claws.forEach((c, i) => (c.pincer.rotation.z = -0.15 - bump((t + i * 1.4) % 2.8, 0, 0.5) * 0.3));
      mouth.scale.y = 1 + sin(t * 9) * 0.2;
      flag.rotation.y = sin(t * 4) * 0.4;
      hands.rotation.z = -Math.floor(t) * (PI / 6);
      puff(t, 0.4, 0.9);
    },
    attack: {
      wind: 0.55, hit: 0.84, end: 1.3, reach: 0.55,
      pose({ wind, go, after }) {
        claws.forEach((c, i) => {
          c.arm.rotation.z = -wind * (1.25 - i * 0.2) + go * 0.32;
          c.arm.position.x -= go * 0.22;
          c.arm.position.y += wind * 0.3;
          c.claw.scale.multiplyScalar(1 + wind * 0.2 + go * 0.3);
          c.pincer.rotation.z = -wind * 0.8;
        });
        trunk.rotation.z = -wind * 0.18 + go * 0.14;
        shellNode.rotation.z = -wind * 0.09 + go * 0.07 + sin(after * 40) * 0.03 * bump(after, 0, 0.3);
        roof.position.y += bump(after, 0, 0.3) * 0.16;
        stalks.forEach((s) => (s.rotation.z = wind * 0.3 - go * 0.25));
      },
    },
    guard(g) {
      claws.forEach((c, i) => { c.arm.position.y += 0.18 * g; c.arm.position.x -= 0.05 * g; c.arm.rotation.y = (i ? 0.7 : -0.7) * g; c.pincer.rotation.z = 0; });
      trunk.position.x += 0.22 * g;
      stalks.forEach((s) => (s.rotation.z = -0.6 * g));
    },
    spell(c, t) {
      windowsAll.forEach((w, i) => w.scale.multiplyScalar(1 + c * 0.28 * Math.abs(sin(t * 9 + i))));
      hands.rotation.z = t * 20;
      puff(t, 1.8, 1 + c * 0.8);
      letters.forEach((p, i) => {
        const f = ramp(t, 0.25 + i * 0.05, 0.75 + i * 0.03);
        p.visible = f > 0 && f < 1;
        p.position.x -= f * (0.7 + i * 0.12);
        p.position.y += sin(f * PI) * 0.5 - f * (i * 0.3);
        p.rotation.set(f * 5, f * 3 + i, f * 4);
      });
    },
    die(d) {
      // the lamps go out, window by window, then the whole office sags
      windowsAll.forEach((w, i) => { if (d > 0.08 + (((i >> 1) * 7) % 13) * 0.035) w.material = dark; });
      puff(d, 0.6, 1.2 * (1 - d));
      const f = fall(d, 0.35, 0.8);
      shellNode.position.y -= f * 0.3;
      shellNode.rotation.z = -f * 0.1;
      turret.position.x += ramp(d, 0.4, 0.8) * 0.25;
      turret.position.y -= f * 0.22;
      turret.rotation.z = -ramp(d, 0.4, 0.85) * 0.55;
      upper.rotation.z = f * 0.1;
      roof.rotation.z = -ramp(d, 0.5, 0.9) * 0.4;
      chimneys.forEach((c, i) => (c.rotation.z = (i ? 1 : -1) * ramp(d, 0.4, 0.8) * 0.9));
      trunk.position.y -= f * 0.3;
      stalks.forEach((s, i) => (s.rotation.z = ramp(d, 0.45, 0.85) * (i ? 1.5 : 1.7)));
      claws.forEach((c, i) => { c.arm.position.y -= f * 0.06; c.arm.rotation.z = -bump(d, 0, 0.4) * 0.5 + ramp(d, 0.4, 0.7) * 0.18; c.arm.rotation.x = (i ? -1 : 1) * f * 0.15; });
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * f * 0.6; l.position.y -= f * 0.28; });
    },
  };
};

export const kiln = { 'cinder-moth': moth, 'ash-tick': bellows, 'tongs-earwig': earwig, 'brick-hauler': hauler, 'furnace-matron': matron, 'the-return-address': returnAddress };
