/** Frost Cellars. */
import { Kit, mat, ramp, fall, bump, sin, PI, type Build, type V3 } from './kit';

const snow = () => mat(0xe8f1f6, 'snow');

const snowLouse: Build = (k, body) => {
  const shell = mat(0x6e7f9a, 'chitin'), rim = mat(0x3d4a63, 'chitin'), belly = mat(0x8a6a62);
  const ball = k.node(body, 0, 0.34, 0);
  const roll = k.node(ball);
  const plates = [-0.26, -0.11, 0.05, 0.21, 0.34].map((x, i) => {
    const s = k.node(roll, x, -0.08, 0), r = [0.3, 0.37, 0.4, 0.37, 0.27][i]!;
    k.ball(s, i % 2 ? shell : mat(0x7c8da8, 'chitin'), [0.13, r, r * 1.02], [0, 0.02, 0], 10);
    k.ring(s, rim, r * 0.95, 0.028, [0.06, 0.02, 0], [0, PI / 2, 0], 10, PI);
    return s;
  });
  const cap = k.node(roll, 0.05, 0.27, 0);
  k.dome(cap, snow(), [0.36, 0.17, 0.33], [0, 0, 0], 9);
  k.ball(cap, snow(), [0.17, 0.13, 0.17], [0.14, 0.08, 0.06], 6);
  k.ball(cap, snow(), [0.13, 0.1, 0.13], [-0.14, 0.07, -0.08], 6);
  const head = k.node(roll, -0.4, -0.08, 0);
  k.ball(head, belly, [0.18, 0.18, 0.22]);
  k.ball(head, mat(0xc4766a), [0.07, 0.05, 0.09], [-0.17, -0.04, 0.02], 6);
  const lid = mat(0x56627c, 'chitin');
  k.eye(head, [-0.12, 0.06, 0.13], 0.085, 0xffc24a, lid, 0.05);
  k.eye(head, [-0.12, 0.06, -0.11], 0.07, 0xffc24a, lid, 0.05);
  const feelers = [0.12, -0.12].map((z) => {
    const a = k.node(head, -0.07, 0.13, z);
    k.limb(a, rim, [[0, 0, 0], [-0.1, 0.15, z * 0.4], [-0.25, 0.14, z * 0.9]], 0.022);
    k.ball(a, snow(), 0.035, [-0.25, 0.14, z * 0.9], 5);
    return a;
  });
  const legs = [-0.22, 0.02, 0.26].flatMap((x) => [1, -1].map((s) => {
    const l = k.node(ball, x, -0.14, s * 0.25);
    k.limb(l, rim, [[0, 0, 0], [-0.03, -0.06, s * 0.12], [-0.07, -0.19, s * 0.15]], 0.045, 0.028);
    return l;
  }));
  return {
    height: 0.8,
    idle(t) {
      roll.scale.y = 1 + sin(t * 2.6) * 0.03;
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 7 + i * 2) * 0.12 * (sin(t * 1.3 + i) > 0.3 ? 1 : 0.2)));
      legs.forEach((l, i) => (l.rotation.z = Math.max(0, sin(t * 3 + i * 1.7)) * 0.12));
    },
    attack: {
      wind: 0.22, hit: 0.5, end: 0.9, reach: 0.95,
      pose({ t, wind, go }) {
        const curl = ramp(t, 0.02, 0.2) * (1 - ramp(t, 0.66, 0.84));
        ball.position.y += curl * 0.06 + bump(t, 0.56, 0.78) * 0.2;
        roll.rotation.z = -wind * 0.5 + ramp(t, 0.22, 0.82) * PI * 4;
        plates.forEach((p, i) => { p.position.x *= 1 - 0.45 * curl; p.rotation.z = (2 - i) * 0.5 * curl; p.position.y += curl * (i - 2) ** 2 * -0.015; });
        head.position.x += 0.2 * curl;
        head.scale.setScalar(1 - 0.35 * curl);
        legs.forEach((l) => l.scale.setScalar(1 - 0.85 * curl));
        roll.scale.x = 1 + go * 0.06;
      },
    },
    guard(g) { head.position.x += 0.18 * g; head.position.y -= 0.08 * g; plates.forEach((p, i) => (p.rotation.z = (2 - i) * 0.2 * g)); },
    die(d) {
      roll.rotation.x = -PI * fall(d, 0.05, 0.45);
      ball.position.y += bump(d, 0.05, 0.45) * 0.3;
      ball.position.y -= ramp(d, 0.45, 0.7) * 0.02;
      cap.position.y -= fall(d, 0.1, 0.5) * 0.1;
      cap.position.z += ramp(d, 0.1, 0.6) * 0.45;
      // legs end up waving in the air
      const up = ramp(d, 0.1, 0.45);
      legs.forEach((l, i) => { l.position.y += up * 0.46; l.scale.setScalar(1 + up * 0.35); l.rotation.x = up * (PI + (i % 2 ? 1 : -1) * (0.3 + bump(d, 0.5, 0.95) * 0.4)); });
    },
  };
};

const lampGnat: Build = (k, body) => {
  const skin = mat(0x8d9c4c, 'chitin'), dark = mat(0x3b4030, 'chitin'), brass = mat(0xb58a3c, 'rust');
  const fly = k.node(body, 0, 0.56, 0);
  const bulb = k.node(fly, -0.1, -0.22, 0.02);
  const glass = k.own(0xffd27a, 'plain', { glow: 0.55, opacity: 0.6, double: true });
  k.ball(bulb, glass, 0.2);
  [-0.11, -0.03, 0.06, 0.13].forEach((x, i) => k.cone(bulb, glass, 0.05, 0.12 + (i % 2) * 0.07, [x, 0.17, (i % 2) * 0.08 - 0.04], [0, 0, x * 1.5], 3));
  k.cyl(bulb, brass, 0.09, 0.1, 0.09, [0.19, -0.05, 0], [0, 0, 1.15]);
  k.ring(bulb, mat(0x5d4a2a), 0.096, 0.012, [0.19, -0.05, 0], [PI / 2, 1.15, 0]);
  const spark = k.node(bulb, 0, 0.02, 0);
  k.rock(spark, mat(0xfff0b0, 'plain', { glow: 1 }), 0.065);
  const thorax = k.ball(fly, skin, [0.13, 0.13, 0.12], [0.07, 0.08, 0], 8);
  thorax.rotation.z = -0.4;
  const tail = k.node(fly, 0.15, 0.08, 0);
  [0, 1, 2, 3].forEach((i) => k.ball(tail, i % 2 ? dark : skin, [0.08, 0.09 - i * 0.014, 0.09 - i * 0.014], [0.07 + i * 0.1, -i * i * 0.018 - i * 0.02, 0], 7, [0, 0, -0.3 - i * 0.12]));
  const head = k.node(fly, -0.1, 0.18, 0);
  k.ball(head, skin, 0.12);
  k.eye(head, [-0.07, 0.04, 0.09], 0.09, 0xff7a3a, dark, 0.15, 0.7);
  k.eye(head, [-0.07, 0.04, -0.09], 0.075, 0xff7a3a, dark, 0.15, 0.7);
  const needle = k.node(head, -0.1, -0.06, 0);
  k.rod(needle, dark, [0, 0, 0], [-0.3, -0.07, 0.02], 0.03, 0.006);
  [0.06, -0.06].forEach((z) => k.limb(head, dark, [[0, 0.09, z], [0.02, 0.22, z * 2], [-0.1, 0.27, z * 2.6]], 0.014));
  const wings = [1, -1].map((s) => {
    const w = k.node(fly, 0.09, 0.18, s * 0.08), pivot = k.node(w);
    k.flat(pivot, mat(0xbfe0e0, 'paper', { opacity: 0.55, double: true }), [[0, 0], [0.12, 0.16], [0.34, 0.22], [0.46, 0.13], [0.34, 0.03], [0.14, -0.01]], [0, 0, 0], [s * 1.0, 0, 0.15]);
    k.rod(pivot, dark, [0, 0, 0], [0.36, 0.1, s * 0.12], 0.008);
    return pivot;
  });
  const legs: ReturnType<Kit['node']>[] = [];
  for (const s of [1, -1]) {
    const arm = k.node(fly, 0.02, 0.02, s * 0.1);
    k.limb(arm, dark, [[0, 0, 0], [-0.1, -0.1, s * 0.16], [-0.18, -0.26, s * 0.1]], 0.025, 0.014);
    const leg = k.node(fly, 0.12, 0.0, s * 0.08);
    k.limb(leg, dark, [[0, 0, 0], [0.16, -0.12, s * 0.12], [0.02, -0.3, s * 0.08], [-0.05, -0.42, s * 0.1]], 0.025, 0.012);
    legs.push(arm, leg);
  }
  return {
    height: 0.9,
    idle(t) {
      fly.position.y += sin(t * 3.1) * 0.05;
      fly.position.x = sin(t * 1.7) * 0.03;
      wings.forEach((w, i) => (w.rotation.x = sin(t * 47) * 0.55 * (i ? -1 : 1)));
      tail.rotation.z = sin(t * 3.1 + 1) * 0.12;
      spark.scale.setScalar(sin(t * 19) * sin(t * 7.3) > 0.45 ? 0.3 : 1);
      legs.forEach((l, i) => (l.rotation.z = sin(t * 3.1 + i) * 0.05));
    },
    attack: {
      wind: 0.25, hit: 0.46, end: 0.78, reach: 0.9,
      pose({ wind, go, t }) {
        fly.position.y += wind * 0.22 + go * 0.04;
        fly.rotation.z = -wind * 0.35 + go * 0.4;
        needle.scale.x = 1 + go * 0.7 + bump(t, 0.52, 0.62) * 0.3;
        tail.rotation.z = -go * 0.5;
      },
    },
    guard(g) { bulb.position.x -= 0.12 * g; bulb.position.y += 0.14 * g; bulb.scale.setScalar(1 + 0.2 * g); },
    spell(c, t) { spark.scale.setScalar(1 + c * (1.5 + sin(t * 40))); bulb.scale.setScalar(1 + 0.25 * c); },
    die(d) {
      const f = fall(d, 0.1, 0.55);
      fly.position.y -= f * 0.17;
      fly.rotation.z = 0.5 * f;
      wings.forEach((w, i) => (w.rotation.x = (i ? -1 : 1) * 1.2 * f));
      spark.scale.setScalar(1 - ramp(d, 0.3, 0.7) * 0.95);
      head.rotation.z = ramp(d, 0.55, 0.85) * 0.6;
      tail.rotation.z = -f * 0.3;
    },
  };
};

const coalMite: Build = (k, body) => {
  const hide = mat(0xb0543a, 'chitin'), dark = mat(0x4d241d, 'chitin'), coal = mat(0x24262e, 'speckle'), ember = mat(0xff7a22, 'plain', { glow: 0.9 });
  const trunk = k.node(body, 0, 0.42, 0);
  k.box(trunk, hide, [0.62, 0.34, 0.54], [0.02, 0, 0]);
  k.box(trunk, dark, [0.66, 0.08, 0.58], [0.02, 0.12, 0]);
  k.box(trunk, mat(0xc98a62, 'speckle'), [0.5, 0.08, 0.44], [0.02, -0.18, 0]);
  const load = k.node(trunk, 0.08, 0.18, 0);
  k.rock(load, coal, [0.4, 0.34, 0.37], [0.02, 0.24, 0], [0.4, 0.3, 0.1]);
  k.rock(load, coal, 0.22, [0.25, 0.14, 0.14], [1, 0.2, 0]);
  k.rock(load, coal, 0.19, [-0.2, 0.36, -0.1], [0.3, 1, 0.5]);
  k.rock(load, coal, 0.16, [0.14, 0.52, -0.04], [0.8, 0, 0.5]);
  const embers = [[-0.2, 0.2, 0.3], [0.1, 0.36, 0.34], [-0.34, 0.32, 0.08], [0.3, 0.3, 0.26]].map((p, i) => {
    const e = k.node(load, ...(p as [number, number, number]));
    k.box(e, ember, [0.09, 0.025, 0.02], [0, 0, 0], [0, 0, i * 1.3 - 0.6]);
    k.box(e, ember, [0.025, 0.07, 0.02], [0.03, -0.03, 0], [0, 0, i * 0.7]);
    return e;
  });
  const rope = mat(0xd8b878, 'weave');
  k.ring(load, rope, 0.36, 0.028, [-0.02, 0.18, 0], [0, PI / 2 + 0.15, 0], 9, PI);
  k.ring(load, rope, 0.34, 0.028, [0.2, 0.14, 0], [0, PI / 2 - 0.1, 0], 9, PI);
  const head = k.node(trunk, -0.36, 0, 0);
  head.scale.setScalar(1.25);
  k.box(head, hide, [0.24, 0.28, 0.36], [-0.05, 0, 0]);
  const brow = mat(0x2e1713);
  k.eye(head, [-0.17, 0.08, 0.1], 0.085, 0xffd35a, dark, 0.35);
  k.eye(head, [-0.17, 0.08, -0.11], 0.075, 0xffd35a, dark, 0.35);
  const jaws = [0.1, -0.1].map((z) => {
    const j = k.node(head, -0.17, -0.1, z);
    k.limb(j, brow, [[0, 0, 0], [-0.12, -0.02, z * 0.5], [-0.15, -0.04, -z * 0.4]], 0.04, 0.012);
    return j;
  });
  const legs = [-0.24, 0.26].flatMap((x) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.34, s * 0.25);
    k.limb(l, dark, [[0, 0, 0], [-0.05, 0.02, s * 0.2], [-0.08, -0.3, s * 0.22]], 0.08, 0.055);
    k.box(l, brow, [0.15, 0.07, 0.11], [-0.11, -0.31, s * 0.22]);
    return l;
  }));
  return {
    height: 1.15,
    arrive: 'scuttle',
    idle(t) {
      const puff = sin(t * 2.2);
      trunk.position.y += puff * 0.018;
      load.rotation.z = sin(t * 2.2 - 0.8) * 0.03;
      jaws.forEach((j, i) => (j.rotation.y = (i ? -1 : 1) * Math.max(0, sin(t * 5)) * 0.25));
      embers.forEach((e, i) => e.scale.setScalar(0.85 + sin(t * 4 + i * 2) * 0.3));
      legs[1]!.rotation.z = Math.max(0, sin(t * 1.9)) * 0.1;
    },
    attack: {
      wind: 0.32, hit: 0.56, end: 0.95, reach: 0.65,
      pose({ wind, go, after }) {
        trunk.rotation.z = -wind * 0.4 + go * 0.38;
        trunk.position.y += wind * 0.08 - go * 0.06;
        load.position.x += wind * 0.1 - go * 0.3;
        load.position.y += go * 0.12 + bump(after, 0.02, 0.22) * 0.14;
        load.rotation.z += go * 0.5;
        jaws.forEach((j, i) => (j.rotation.y = (i ? -1 : 1) * wind * 0.7));
      },
    },
    guard(g) { head.position.x += 0.14 * g; load.rotation.z = 0.35 * g; load.position.x -= 0.14 * g; load.position.y -= 0.06 * g; },
    die(d) {
      load.position.x += ramp(d, 0.1, 0.75) * 0.45;
      load.position.y -= fall(d, 0.15, 0.55) * 0.5;
      load.position.z += ramp(d, 0.1, 0.7) * 0.25;
      load.rotation.z = -ramp(d, 0.1, 0.75) * 2.2;
      trunk.position.y -= fall(d, 0.1, 0.45) * 0.2;
      trunk.rotation.z = bump(d, 0, 0.4) * -0.15 + ramp(d, 0.3, 0.6) * 0.12;
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * fall(d, 0.1, 0.45) * 0.9; l.position.y -= fall(d, 0.1, 0.45) * 0.14; });
      embers.forEach((e) => e.scale.setScalar(1 - ramp(d, 0.4, 0.9) * 0.9));
    },
  };
};

const ticketTick: Build = (k, body) => {
  const hide = mat(0x93535f, 'speckle'), dark = mat(0x42252c, 'chitin'), coat = mat(0x2d4a73, 'weave'), brass = mat(0xe0ae45, 'plain', { glow: 0.3 });
  const steel = mat(0xc3ced4, 'rust'), cap = mat(0x1f2f4c, 'weave');
  const trunk = k.node(body, 0, 0.56, 0);
  k.ball(trunk, hide, [0.4, 0.4, 0.4], [0.08, 0, 0], 12);
  k.ball(trunk, hide, [0.25, 0.27, 0.3], [0.33, 0.1, 0], 9);
  k.cyl(trunk, coat, 0.34, 0.405, 0.4, [0.04, -0.07, 0], undefined, 12);
  k.ring(trunk, brass, 0.405, 0.02, [0.04, -0.26, 0], [PI / 2, 0, 0], 12);
  [0.04, -0.09, -0.21].forEach((y) => k.ball(trunk, brass, 0.035, [-0.3, y, 0.2], 6));
  k.flat(trunk, mat(0xf0e6cf, 'paper', { double: true }), [[-0.07, 0.09], [0.07, 0.09], [0, -0.09]], [-0.34, 0.1, 0.13], [0, -1.05, 0]);
  const chain = k.node(trunk, -0.2, -0.13, 0.32);
  k.ring(chain, brass, 0.1, 0.012, [0, 0, 0], [0, -0.5, PI], 7, PI);
  const head = k.node(trunk, -0.22, 0.32, 0);
  k.ball(head, dark, [0.21, 0.18, 0.21]);
  const lid = mat(0x6b3c45);
  k.eye(head, [-0.16, 0.04, 0.11], 0.07, 0xffcc55, lid, 0.4);
  k.eye(head, [-0.16, 0.04, -0.09], 0.062, 0xffcc55, lid, 0.4);
  const tache = [1, -1].map((s) => {
    const m = k.node(head, -0.2, -0.05, s * 0.02);
    k.limb(m, mat(0xd9d2c4, 'fur'), [[0, 0, 0], [-0.01, -0.02, s * 0.12], [0.01, 0.06, s * 0.2]], 0.042, 0.015);
    return m;
  });
  const hat = k.node(head, 0.01, 0.15, 0);
  k.cyl(hat, cap, 0.19, 0.17, 0.15, [0, 0.07, 0], undefined, 10);
  k.cyl(hat, brass, 0.176, 0.174, 0.04, [0, 0.03, 0], undefined, 10);
  k.box(hat, dark, [0.16, 0.025, 0.26], [-0.19, 0.0, 0], [0, 0, 0.18]);
  k.ball(hat, brass, [0.03, 0.045, 0.045], [-0.185, 0.085, 0], 6);
  // the punch arm
  const arm = k.node(trunk, -0.22, 0.02, 0.3);
  k.limb(arm, dark, [[0, 0, 0], [-0.1, -0.14, 0.12], [-0.32, -0.02, 0.1]], 0.06, 0.045);
  const punch = k.node(arm, -0.34, 0, 0.1);
  const jawTop = k.node(punch), jawLow = k.node(punch);
  k.box(jawTop, steel, [0.24, 0.05, 0.08], [-0.09, 0.055, 0]);
  k.box(jawTop, steel, [0.07, 0.08, 0.09], [-0.2, 0.035, 0]);
  k.box(jawTop, mat(0xa8342c), [0.22, 0.05, 0.07], [0.1, 0.02, 0], [0, 0, -0.2]);
  k.box(jawLow, steel, [0.24, 0.05, 0.08], [-0.09, -0.055, 0]);
  k.box(jawLow, mat(0xa8342c), [0.22, 0.05, 0.07], [0.1, -0.05, 0], [0, 0, 0.2]);
  k.cyl(punch, brass, 0.035, 0.035, 0.11, [0, 0, 0], [PI / 2, 0, 0]);
  const other = k.node(trunk, -0.2, 0.0, -0.3);
  k.limb(other, dark, [[0, 0, 0], [-0.12, -0.14, -0.1], [-0.26, -0.1, 0]], 0.06, 0.04);
  const legs = [-0.14, 0.14, 0.37].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.3 + i * 0.04, s * 0.22);
    k.limb(l, dark, [[0, 0, 0], [-0.04 + i * 0.05, 0.02, s * 0.2], [-0.1 + i * 0.09, -0.27 - i * 0.04, s * 0.24]], 0.055, 0.035);
    return l;
  }));
  return {
    height: 1.2,
    arrive: 'scuttle',
    idle(t) {
      trunk.scale.set(1 + sin(t * 2) * 0.02, 1 + sin(t * 2) * 0.03, 1 + sin(t * 2) * 0.02);
      const snip = bump(t % 2.6, 0, 0.18) + bump(t % 2.6, 0.24, 0.42);
      jawTop.rotation.z = -0.3 * (1 - snip);
      jawLow.rotation.z = 0.3 * (1 - snip);
      tache.forEach((m, i) => (m.rotation.x = sin(t * 4 + i) * 0.1));
      head.rotation.y = sin(t * 0.8) * 0.2;
      chain.rotation.z = sin(t * 2.4) * 0.15;
    },
    attack: {
      wind: 0.28, hit: 0.5, end: 0.85, reach: 0.55,
      pose({ t, wind, go }) {
        const open = ramp(t, 0.05, 0.28) * (t < 0.5 ? 1 : 0);
        jawTop.rotation.z = -open * 0.75;
        jawLow.rotation.z = open * 0.75;
        arm.position.x += wind * 0.2 - go * 0.3;
        arm.position.y += go * 0.18;
        punch.scale.setScalar(1 + go * 0.55);
        trunk.rotation.z = -wind * 0.18 + go * 0.2;
        hat.position.y += bump(t, 0.5, 0.75) * 0.12;
      },
    },
    guard(g) { arm.position.y += 0.2 * g; other.position.y += 0.22 * g; head.position.y -= 0.08 * g; hat.rotation.z = 0.25 * g; },
    spell(c, t) { hat.position.y += c * 0.16; hat.rotation.y = c * sin(t * 12) * 0.4; jawTop.rotation.z = -Math.abs(sin(t * 18)) * 0.5 * c; },
    die(d) {
      trunk.position.y -= fall(d, 0.15, 0.5) * 0.18;
      trunk.scale.set(1 + ramp(d, 0.3, 0.7) * 0.2, 1 - ramp(d, 0.3, 0.7) * 0.35, 1 + ramp(d, 0.3, 0.7) * 0.2);
      trunk.rotation.z = -bump(d, 0, 0.3) * 0.3 + ramp(d, 0.3, 0.6) * 0.2;
      hat.position.y += bump(d, 0, 0.55) * 0.5 - fall(d, 0.2, 0.55) * 0.75;
      hat.position.x -= ramp(d, 0, 0.55) * 0.4;
      hat.rotation.z = ramp(d, 0, 0.6) * 1.4;
      arm.position.y -= ramp(d, 0.3, 0.6) * 0.1;
      legs.forEach((l, i) => (l.rotation.x = (i % 2 ? 1 : -1) * ramp(d, 0.15, 0.5) * 0.7));
    },
  };
};

const porter: Build = (k, body) => {
  const hide = mat(0x2f6b68, 'chitin'), dark = mat(0x17353a, 'chitin'), belly = mat(0x8aa59a, 'chitin'), brass = mat(0xe0ae45, 'plain', { glow: 0.3 });
  const red = mat(0xb0382e, 'weave'), ice = mat(0xbfe8f5, 'snow', { opacity: 0.7, glow: 0.15 }), strap = mat(0x2c1e16, 'weave');
  const trunk = k.node(body, 0, 0.7, 0);
  k.ball(trunk, hide, [0.3, 0.43, 0.34], [0.03, 0.2, 0], 10);
  k.ball(trunk, belly, [0.22, 0.34, 0.27], [-0.11, 0.16, 0], 8);
  [0.05, 0.2, 0.35].forEach((y) => k.ball(trunk, brass, 0.035, [-0.33, y, 0.08], 6));
  const stack = k.node(trunk, 0.34, 0.22, 0);
  const cases = ([[0x8a5a33, 0.44, 0.34, 0.62, 0, 0, 0], [0x4d6b52, 0.4, 0.28, 0.54, 0.03, 0.31, 0.12], [0xa8763f, 0.32, 0.26, 0.44, -0.04, 0.58, -0.14]] as [number, number, number, number, number, number, number][]).map(([c, w, h, d, x, y, r]) => {
    const n = k.node(stack, x, y, 0);
    n.rotation.y = r;
    k.box(n, mat(c, 'plank'), [w, h, d]);
    [-d * 0.3, d * 0.3].forEach((z) => k.box(n, strap, [w + 0.03, h + 0.03, 0.05], [0, 0, z]));
    k.box(n, brass, [0.04, 0.06, 0.1], [w / 2 + 0.01, 0.04, 0]);
    return n;
  });
  k.dome(cases[2]!, mat(0xe8f1f6, 'snow'), [0.2, 0.1, 0.26], [0, 0.13, 0], 8);
  const head = k.node(trunk, -0.1, 0.68, 0);
  k.ball(head, dark, [0.21, 0.19, 0.23]);
  const lid = mat(0x3b7d78);
  k.eye(head, [-0.16, 0.02, 0.12], 0.08, 0x9fe8ff, lid, 0.1, 0.35);
  k.eye(head, [-0.16, 0.02, -0.11], 0.072, 0x9fe8ff, lid, 0.1, 0.35);
  [1, -1].forEach((s) => k.limb(head, dark, [[-0.17, -0.1, s * 0.08], [-0.28, -0.17, s * 0.1], [-0.3, -0.2, s * 0.01]], 0.045, 0.015));
  k.cone(head, ice, 0.035, 0.16, [-0.24, -0.25, 0.09], [PI, 0, 0], 4);
  k.cyl(head, red, 0.2, 0.19, 0.16, [0.02, 0.21, 0], undefined, 10);
  k.cyl(head, brass, 0.205, 0.205, 0.03, [0.02, 0.16, 0], undefined, 10);
  k.box(head, strap, [0.16, 0.03, 0.28], [-0.18, 0.14, 0], [0, 0, 0.2]);
  const feelers = [1, -1].map((s) => {
    const a = k.node(head, 0.02, 0.27, s * 0.14);
    k.limb(a, dark, [[0, 0, 0], [0.06, 0.2, s * 0.14], [-0.14, 0.34, s * 0.24], [-0.3, 0.28, s * 0.26]], 0.025, 0.012);
    k.cone(a, ice, 0.025, 0.11, [-0.3, 0.21, s * 0.26], [PI, 0, 0], 4);
    return a;
  });
  const legs = [1, -1].map((s) => {
    const l = k.node(body, 0, 0.62, s * 0.2);
    k.limb(l, dark, [[0, 0, 0], [-0.14, -0.26, s * 0.12], [-0.06, -0.55, s * 0.16]], 0.12, 0.09);
    k.box(l, dark, [0.3, 0.1, 0.18], [-0.12, -0.57, s * 0.16]);
    k.rock(l, ice, [0.2, 0.2, 0.17], [-0.09, -0.47, s * 0.16], [0.4, s, 0.3]);
    k.cone(l, ice, 0.07, 0.3, [0.07, -0.42, s * 0.24], [0, 0, -0.3], 4);
    return l;
  });
  [1, -1].forEach((s) => k.cone(trunk, ice, 0.09, 0.34, [0.04, 0.55, s * 0.3], [s * 0.5, 0, -0.2], 4));
  // the trunk he swings
  const arms = k.node(trunk, -0.04, 0.4, 0);
  [1, -1].forEach((s) => k.limb(arms, hide, [[0, 0, s * 0.3], [-0.14, -0.28, s * 0.44], [-0.38, -0.34, s * 0.24]], 0.085, 0.065));
  const held = k.node(arms, -0.45, -0.38, 0);
  k.box(held, mat(0x8c3f35, 'plank'), [0.28, 0.34, 0.5]);
  [-0.14, 0.14].forEach((z) => k.box(held, strap, [0.31, 0.37, 0.05], [0, 0, z]));
  k.ring(held, brass, 0.08, 0.02, [0, 0.18, 0], [0, PI / 2, 0], 7, PI);
  [[-0.15, 0.17, 0.25], [0.15, -0.17, 0.25], [-0.15, -0.17, 0.25], [0.15, 0.17, 0.25]].forEach((p) => k.box(held, brass, [0.07, 0.07, 0.03], p as unknown as V3));
  return {
    height: 1.85,
    idle(t) {
      trunk.position.y += sin(t * 1.6) * 0.018;
      stack.rotation.x = sin(t * 1.6 - 1) * 0.035;
      stack.rotation.z = sin(t * 1.1) * 0.025;
      // a shiver against the cold
      trunk.position.z = sin(t * 38) * 0.008 * Math.max(0, sin(t * 1.4) - 0.6) * 2;
      feelers.forEach((f, i) => (f.rotation.z = sin(t * 2 + i * 1.5) * 0.08));
    },
    attack: {
      wind: 0.4, hit: 0.66, end: 1, reach: 0.55,
      pose({ wind, go, after }) {
        arms.rotation.z = wind * -2.3 + go * 0.25;
        arms.position.y += wind * 0.14;
        arms.position.x -= go * 0.1;
        trunk.rotation.z = -wind * 0.25 + go * 0.3;
        stack.rotation.z = wind * 0.1 - go * 0.2 + bump(after, 0, 0.3) * 0.15;
        head.rotation.z = -wind * 0.2 + go * 0.15;
      },
    },
    guard(g) { arms.position.y += 0.1 * g; arms.position.x -= 0.08 * g; held.scale.setScalar(1 + 0.3 * g); head.position.y -= 0.1 * g; },
    die(d) {
      cases.forEach((c, i) => {
        const f = fall(d, 0.05 + (2 - i) * 0.08, 0.6 + (2 - i) * 0.08);
        c.position.x += f * (0.2 + i * 0.22);
        c.position.y -= f * (0.55 + i * 0.3);
        c.rotation.z -= f * (1 + i * 0.5);
      });
      arms.rotation.z = ramp(d, 0, 0.3) * 0.2;
      held.position.y -= fall(d, 0.1, 0.45) * 0.34;
      trunk.position.y -= fall(d, 0.25, 0.65) * 0.38;
      trunk.rotation.z = -bump(d, 0, 0.35) * 0.2 + ramp(d, 0.3, 0.7) * 0.55;
      legs.forEach((l, i) => { l.rotation.z = -ramp(d, 0.25, 0.65) * (1 - i * 0.3); l.position.y -= ramp(d, 0.25, 0.65) * 0.35; });
    },
  };
};

const plough: Build = (k, body) => {
  const hide = mat(0x35605c, 'chitin'), dark = mat(0x1d3134, 'chitin'), iron = mat(0x3a3f46, 'rust'), rust = mat(0xb4622f, 'rust'), steel = mat(0xaab4b8, 'rust');
  const brass = mat(0xc79a48, 'rust'), white = mat(0xe8f1f6, 'snow');
  const lamp = k.own(0xffc14a, 'plain', { glow: 1 }), dead = mat(0x4a3a22, 'speckle');
  const hull = k.node(body, 0.12, 0.62, 0);
  // wing cases and engine
  k.dome(hull, hide, [0.82, 1.02, 0.76], [0.25, 0.18, 0], 16);
  k.ball(hull, dark, [0.8, 0.36, 0.72], [0.25, 0.2, 0], 12);
  k.ring(hull, brass, 0.99, 0.028, [0.25, 0.19, 0], [0, 0, 0], 12, PI).scale.set(0.83, 1.03, 1);
  [-0.42, 0.42].forEach((z) => k.ring(hull, iron, 0.91, 0.035, [0.25, 0.18, z], [0, 0, 0], 12, PI).scale.set(0.77, 1.01, 1));
  for (const x of [-0.25, 0.05, 0.4, 0.72]) k.ball(hull, brass, 0.045, [x + 0.05, 0.26, 0.74 - Math.abs(x - 0.25) * 0.28], 6);
  const grille = k.node(hull, 0.55, 0.52, 0.62);
  k.box(grille, iron, [0.36, 0.3, 0.14]);
  [-0.09, 0, 0.09].forEach((y) => k.box(grille, mat(0xff6a1e, 'plain', { glow: 0.9 }), [0.28, 0.035, 0.02], [0, y, 0.075]));
  const stack = k.node(hull, 0.5, 1.02, 0);
  k.cyl(stack, iron, 0.15, 0.18, 0.62, [0, 0.22, 0], undefined, 9);
  k.cyl(stack, rust, 0.2, 0.17, 0.13, [0, 0.56, 0], undefined, 9);
  k.ring(stack, brass, 0.165, 0.025, [0, 0.3, 0], [PI / 2, 0, 0], 9);
  const puffs = [0, 1, 2].map(() => {
    const p = k.node(stack, 0, 0.66, 0);
    k.rock(p, mat(0xc8d2d8, 'snow', { opacity: 0.75 }), 0.15);
    return p;
  });
  const head = k.node(hull, -0.62, 0.5, 0.06);
  k.ball(head, dark, [0.36, 0.36, 0.42], [0, 0, 0], 12);
  k.cyl(head, brass, 0.29, 0.25, 0.2, [-0.3, 0.1, 0.05], [0, -0.3, PI / 2], 12);
  const eyeball = k.ball(head, lamp, [0.12, 0.25, 0.25], [-0.4, 0.1, 0.09], 12);
  eyeball.rotation.y = 0.3;
  k.nodes.push(eyeball); // the spell swells it
  const iris = k.node(head, -0.51, 0.09, 0.13);
  k.ball(iris, mat(0x6a2c10), [0.03, 0.09, 0.08], [0, 0, 0], 8);
  k.ball(iris, mat(0xfff6d8, 'plain', { glow: 1 }), 0.028, [-0.025, 0.05, 0.03], 5);
  const lid = k.node(head, -0.33, 0.1, 0.07);
  k.box(lid, iron, [0.34, 0.08, 0.56], [-0.08, 0.29, 0.03], [0.06, 0.25, 0.24]);
  const horns = [1, -1].map((s) => {
    const h = k.node(head, -0.05, 0.3, s * 0.24);
    k.limb(h, iron, [[0, 0, 0], [-0.06, 0.25, s * 0.16], [-0.3, 0.33, s * 0.24]], 0.055, 0.02);
    k.ball(h, rust, 0.07, [-0.3, 0.33, s * 0.24], 6);
    return h;
  });
  // the plough: a V-shaped mouldboard
  const blade = k.node(body, -0.98, 0.3, 0);
  for (const s of [1, -1]) {
    const wing = k.node(blade, 0, 0, 0);
    wing.rotation.y = s * 0.6;
    k.box(wing, rust, [0.09, 0.5, 0.82], [0.02, 0, s * 0.39], [0, 0, -0.22]);
    k.box(wing, steel, [0.11, 0.09, 0.86], [-0.04, -0.27, s * 0.39]);
    k.box(wing, rust, [0.18, 0.08, 0.84], [-0.01, 0.27, s * 0.39], [0, 0, 0.3]);
    [0.2, 0.5, 0.74].forEach((z) => k.ball(wing, brass, 0.035, [-0.05, 0.14, s * z], 5));
    k.rock(wing, white, [0.14, 0.11, 0.24], [-0.07, -0.26, s * (s > 0 ? 0.62 : 0.45)], [0.3, 0.2, 0]);
  }
  k.box(blade, steel, [0.1, 0.62, 0.1], [-0.02, 0, 0], [0, 0, -0.22]);
  [0.4, -0.4].forEach((z) => k.rod(blade, iron, [0.3, 0, z * 0.5], [0.75, 0.3, z], 0.06));
  const wheels = [1, -1].map((s) => {
    const w = k.node(body, 0.68, 0.32, s * 0.7);
    k.cyl(w, iron, 0.31, 0.31, 0.13, [0, 0, 0], [PI / 2, 0, 0], 12);
    k.ring(w, rust, 0.3, 0.035, [0, 0, s * 0.07], [0, 0, 0], 12);
    [0, PI / 3, -PI / 3].forEach((a) => k.box(w, brass, [0.5, 0.05, 0.02], [0, 0, s * 0.08], [0, 0, a]));
    return w;
  });
  const rodL = k.node(body, 0.5, 0.36, 0.82);
  k.rod(rodL, steel, [-0.4, 0.14, 0], [0.18, 0, 0], 0.04);
  const legs = [-0.4, 0.14].flatMap((x, i) => [1, -1].map((s) => {
    const l = k.node(body, x, 0.62, s * 0.55);
    k.limb(l, dark, [[0, 0, 0], [-0.16 - (1 - i) * 0.08, 0.02, s * 0.34], [-0.24 + i * 0.1, -0.54, s * 0.34]], 0.13, 0.08);
    k.box(l, iron, [0.24, 0.1, 0.16], [-0.28 + i * 0.1, -0.57, s * 0.34]);
    return l;
  }));
  const steam = (t: number, rate: number, size: number) => puffs.forEach((p, i) => {
    const f = (t * rate + i / 3) % 1;
    p.position.y += f * 0.6;
    p.position.x += f * f * 0.45;
    p.scale.setScalar(Math.max(0.01, size * (0.5 + f) * (1 - f) * 1.8));
  });
  return {
    height: 2.4,
    idle(t) {
      hull.position.y += sin(t * 9) * 0.008 + sin(t * 1.5) * 0.02;
      steam(t, 0.55, 0.8);
      horns.forEach((h, i) => (h.rotation.z = sin(t * 2.3 + i * 2) * 0.09));
      iris.scale.setScalar(1 + sin(t * 1.9) * 0.1);
      blade.position.y += sin(t * 9 + 1) * 0.006;
      legs[0]!.rotation.z = Math.max(0, sin(t * 1.2) - 0.7) * 0.4;
    },
    attack: {
      wind: 0.55, hit: 0.85, end: 1.3, reach: 0.95,
      pose({ t, wind, go }) {
        hull.rotation.z = -wind * 0.1 + go * 0.1;
        blade.rotation.z = wind * 0.12 - bump(t, 0.82, 1.1) * 0.5;
        blade.position.y += bump(t, 0.82, 1.1) * 0.18;
        head.rotation.z = go * 0.2;
        wheels.forEach((w) => (w.rotation.z = -wind * 3 + ramp(t, 0.5, 1.3) * 9));
        steam(t, 2.4, 0.8 + wind + go * 0.5);
        legs.forEach((l, i) => (l.rotation.z = sin(t * 30 + i * 2) * 0.22 * ramp(t, 0.5, 0.65) * (1 - ramp(t, 0.9, 1.2))));
      },
    },
    guard(g) { blade.position.y += 0.22 * g; blade.scale.setScalar(1 + 0.1 * g); head.position.x += 0.14 * g; lid.rotation.z = 0.35 * g; },
    spell(c, t) { steam(t, 2, 0.8 + c * 1.2); eyeball.scale.multiplyScalar(1 + 0.25 * c); hull.position.y += sin(t * 45) * 0.025 * c; },
    die(d) {
      if (d > 0.55 || (d > 0.2 && sin(d * 80) > 0)) eyeball.material = dead;
      lid.rotation.z = ramp(d, 0.4, 0.8) * 0.75;
      iris.visible = d < 0.55;
      puffs.forEach((p, i) => { p.position.y += bump(d, i * 0.1, i * 0.1 + 0.5) * 0.8; p.scale.setScalar(Math.max(0.01, bump(d, i * 0.1, i * 0.1 + 0.6) * 1.7)); });
      hull.position.y -= fall(d, 0.25, 0.65) * 0.36;
      hull.rotation.z = -bump(d, 0, 0.3) * 0.08 + ramp(d, 0.3, 0.7) * 0.14;
      hull.rotation.x = ramp(d, 0.3, 0.7) * 0.12;
      blade.position.y -= fall(d, 0.35, 0.6) * 0.14;
      blade.position.x -= ramp(d, 0.35, 0.6) * 0.18;
      blade.rotation.z = ramp(d, 0.35, 0.65) * 0.55;
      stack.rotation.z = -fall(d, 0.4, 0.75) * 0.8;
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * fall(d, 0.25, 0.65) * 0.7; l.position.y -= fall(d, 0.25, 0.65) * 0.3; });
    },
  };
};

export const frost = { 'snow-louse': snowLouse, 'lamp-gnat': lampGnat, 'coal-mite': coalMite, 'ticket-tick': ticketTick, 'icebound-porter': porter, 'plough-beetle': plough };
