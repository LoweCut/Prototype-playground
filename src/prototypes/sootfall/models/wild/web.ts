/** Under the Stairs: a spider wearing an old light-pull, a silverfish with a needle nose, and the Meterman. */
import * as THREE from 'three';
import { PAL } from '../kit';
import { blob, box, cone, legs, limb, scuttle, tube, clamp01, out, smooth, type Look, type RigBuilder, type V3 } from '../shapes';

const UP = new THREE.Vector3(0, 1, 0);
const span = new THREE.Vector3();

/** Stretch a unit-tall mesh from a to b. */
function strut(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  span.subVectors(b, a);
  const length = span.length() || 0.001;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(UP, span.divideScalar(length));
  mesh.scale.set(1, length, 1);
}

const disc = (colour: number, sides = 10) => [tube([0, 0, 0], 1, 1, 0.02, colour, [0, 0, 0], sides)];

// ---------- Dangler ----------

const dangler: RigBuilder = (body, t) => {
  const bug = t.group(body);
  const hull = t.group(bug);
  hull.add(t.lit('dang-body', () => [
    blob([0, 0.45, -0.18], [0.4, 0.33, 0.42], PAL.rust, 1),
    blob([0, 0.37, 0.25], [0.24, 0.2, 0.22], PAL.copper),
    cone([0.09, 0.22, 0.43], 0.055, 0.2, PAL.paper, [Math.PI - 0.3, 0, 0]),
    cone([-0.09, 0.22, 0.43], 0.055, 0.2, PAL.paper, [Math.PI - 0.3, 0, 0]),
  ]));
  const eyes = t.lamp('dang-eyes', () => [-1, 1].map((s) => blob([s * 0.11, 0.47, 0.43], [0.085, 0.09, 0.065], PAL.flame, 0, 0, 0)));
  hull.add(eyes);
  // The turned wooden acorn off a light cord, worn like a hat.
  const acorn = t.group(hull, [0, 1.0, -0.2]);
  acorn.add(t.lit('dang-acorn', () => [
    tube([0, 0.19, 0], 0.25, 0.27, 0.18, PAL.wax, [0, 0, 0], 6),
    tube([0, -0.01, 0], 0.27, 0.12, 0.24, PAL.wax, [0, 0, 0], 6),
    cone([0, -0.19, 0], 0.09, 0.12, PAL.straw, [Math.PI, 0, 0], 6),
    tube([0, 0.34, 0], 0.17, 0.26, 0.13, PAL.wood, [0, 0, 0], 6),
    tube([0, 0.45, 0], 0.05, 0.13, 0.1, PAL.woodDark, [0, 0, 0], 6),
  ]));
  const cord = t.lit('dang-cord', () => [limb([0, 0, 0], [0, 1, 0], 0.038, 0.038, PAL.paper, 3)], false);
  body.add(cord);
  const side = (s: 1 | -1) => [-0.22, -0.04, 0.13, 0.27].flatMap((z, i) => {
    const fan = (i - 1.5) * 0.24;
    const knee: V3 = [s * 0.55, 0.72, z + fan * 0.6];
    return [
      limb([s * 0.18, 0.38, z], knee, 0.055, 0.07, PAL.wood, 3),
      limb(knee, [s * 0.78, 0, z + fan * 1.4], 0.07, 0.028, PAL.wood, 3),
    ];
  });
  const l = t.lit('dang-legs-l', () => side(1), false);
  const r = t.lit('dang-legs-r', () => side(-1), false);
  bug.add(l, r);
  const shadow = t.lamp('dang-shadow', () => disc(PAL.void, 8));
  const slack = t.lit('dang-slack', () => {
    const pts: V3[] = [];
    for (let i = 0; i <= 5; i++) {
      const a = i * 1.3, r2 = 0.3 + i * 0.08;
      pts.push([Math.sin(a) * r2 - 0.45, 0.04, Math.cos(a) * r2 - 0.45]);
    }
    return pts.slice(1).map((p, i) => limb(pts[i]!, p, 0.028, 0.028, PAL.paper, 3));
  }, false);
  body.add(shadow, slack);

  return {
    height: 1.55, radius: 0.7,
    pose(p) {
      const { state, move, k, time } = p;
      const gone = !!p.foe.mem.away && state !== 'dying';
      const dropping = gone && move === 'drop';
      // The last third of the warning, it comes back into view from above.
      const fall = dropping ? clamp01((k - 0.65) / 0.35) : 0;
      const climbing = state === 'windup' && move === 'climb';
      const limp = (state === 'recover' && move === 'drop') || (state === 'attack' && move === 'drop') || state === 'stagger';
      const up = climbing ? smooth((k - 0.4) / 0.6) : 0;
      const crouch = climbing ? Math.sin(Math.PI * clamp01(k / 0.5)) : 0;
      const slump = limp ? (state === 'recover' ? 1 - smooth((k - 0.75) * 4) : 1) : 0;

      bug.visible = !gone || fall > 0;
      bug.position.set(0, dropping ? (1 - fall * fall) * 4 : up * 2.2 - crouch * 0.12, 0);
      step2(l, r, p.walk, p.gait);
      const splay = 1 + slump * 0.3 - up * 0.35 - fall * 0.25;
      l.scale.set(splay, 1 - slump * 0.45, splay);
      r.scale.copy(l.scale);
      hull.position.set(0, -slump * 0.16 + Math.sin(time * 2.4) * 0.02, 0);
      hull.scale.set(1 + slump * 0.18, 1 - slump * 0.25, 1 + slump * 0.1);
      hull.rotation.set(-up * 0.5 - crouch * 0.2, 0, limp && !p.calm ? Math.sin(time * 5) * 0.1 * slump : 0);
      acorn.rotation.set(-slump * 0.5, 0, slump * 0.9 + Math.sin(p.walk * 0.5 + time) * 0.12);
      acorn.position.set(slump * 0.12, 1.0 - slump * 0.24, -0.2);

      cord.visible = !limp;
      if (gone && fall === 0) {
        cord.position.set(0, 2.2, 0);
        cord.scale.set(1.3, 6, 1.3);
        cord.rotation.set(0, 0, p.calm ? 0 : Math.sin(time * 2) * 0.02);
      } else {
        const long = climbing ? smooth(k * 2) : dropping ? 1 : 0;
        cord.position.set(0, 1.48 + bug.position.y, -0.2);
        cord.scale.set(1, 0.45 + long * 5, 1);
        cord.rotation.set(-0.8 * (1 - long), 0, Math.sin(time * 1.7) * 0.12 * (1 - long));
      }
      slack.visible = limp && state !== 'stagger';
      slack.scale.setScalar(slump * 0.9 + 0.1);
      shadow.visible = gone || climbing;
      shadow.position.y = 0.03;
      const size = dropping ? 0.55 + k * 0.45 : climbing ? 0.55 * k : 0.55;
      shadow.scale.set(size, 1, size);
      eyes.material.color.setScalar(limp ? 0.45 : 1 + p.wind * 0.6);

      // Swinging: hung from a taut cord, tipped back on the way in and forward on the way out.
      if (move === 'pendulum' && (state === 'windup' || state === 'attack')) {
        const u = state === 'attack' ? clamp01(p.foe.time / 0.55) : 0;
        const draw = state === 'windup' ? smooth(k * 1.4) : 1;
        hull.rotation.x = state === 'windup' ? -draw * 0.8 : -0.8 + u * 1.6;
        bug.position.y = draw * 0.45 * (state === 'windup' ? 1 : 1 - u);
        l.scale.set(1.15, 1 - draw * 0.3, 1.15);
        r.scale.copy(l.scale);
        cord.visible = true;
        cord.position.set(0, 1.4 + bug.position.y, -0.2);
        cord.scale.set(1.4, 5, 1.4);
        cord.rotation.set(0, 0, 0);
      }
      // Bobbing drops: up fast, down hard, in sight the whole way.
      if (move === 'yoyo' && gone) {
        const u = p.foe.mem.yoK ?? 0;
        const high = u < 0.35 ? out(u / 0.35) : 1 - ((u - 0.35) / 0.65) ** 2;
        bug.visible = true;
        bug.position.y = Math.max(0, high) * 2.6;
        l.scale.set(0.8, 1.2, 0.8);
        r.scale.copy(l.scale);
        cord.position.set(0, 1.48 + bug.position.y, -0.2);
        cord.scale.set(1.3, 5, 1.3);
        cord.rotation.set(0, 0, 0);
        shadow.scale.set(0.9 - high * 0.4, 1, 0.9 - high * 0.4);
      }
    },
  };
};

function step2(l: THREE.Object3D, r: THREE.Object3D, walk: number, gait: number): void {
  const s = Math.sin(walk), c = Math.cos(walk);
  l.position.set(0, Math.max(0, c) * 0.09 * gait, s * 0.09 * gait);
  r.position.set(0, Math.max(0, -c) * 0.09 * gait, -s * 0.09 * gait);
}

// ---------- Needler ----------

const needler: RigBuilder = (body, t) => {
  const fish = t.group(body);
  fish.scale.setScalar(1.3);
  const front = t.group(fish);
  front.add(t.lit('need-front', () => {
    const g = [
      blob([0, 0.23, 0.25], [0.24, 0.17, 0.23], PAL.china),
      blob([0, 0.25, 0.03], [0.32, 0.18, 0.2], PAL.snow),
      blob([0, 0.24, -0.15], [0.28, 0.17, 0.18], PAL.china),
      // The needle: eye at the root, long bright point.
      limb([0, 0.21, 0.42], [0, 0.21, 0.6], 0.055, 0.055, PAL.china),
      limb([0.055, 0.21, 0.58], [0.055, 0.21, 0.76], 0.022, 0.022, PAL.china),
      limb([-0.055, 0.21, 0.58], [-0.055, 0.21, 0.76], 0.022, 0.022, PAL.china),
      limb([0, 0.21, 0.74], [0, 0.21, 1.3], 0.065, 0.004, PAL.china),
      // Thread through the eye and back over the shoulders.
      limb([0.1, 0.2, 0.66], [-0.08, 0.25, 0.64], 0.028, 0.028, PAL.coal, 3),
      limb([-0.08, 0.25, 0.64], [-0.14, 0.38, 0.28], 0.028, 0.028, PAL.coal, 3),
      limb([-0.14, 0.38, 0.28], [0.12, 0.43, 0.04], 0.028, 0.028, PAL.coal, 3),
      limb([0.12, 0.43, 0.04], [-0.04, 0.39, -0.24], 0.028, 0.028, PAL.coal, 3),
    ];
    for (const s of [1, -1]) g.push(limb([s * 0.1, 0.32, 0.36], [s * 0.6, 0.48, 0.2], 0.024, 0.008, PAL.ash, 3));
    return g;
  }));
  const eyes = t.lamp('need-eyes', () => [-1, 1].map((s) => blob([s * 0.11, 0.33, 0.39], [0.065, 0.065, 0.055], PAL.flame, 0, 0, 0)));
  front.add(eyes);
  const rear = t.group(fish, [0, 0, -0.26]);
  rear.add(t.lit('need-rear', () => [
    blob([0, 0.22, -0.04], [0.22, 0.14, 0.17], PAL.snow),
    blob([0, 0.19, -0.23], [0.15, 0.11, 0.15], PAL.china),
    blob([0, 0.17, -0.39], [0.09, 0.07, 0.12], PAL.snow),
    ...[-1, 0, 1].map((s) => limb([0, 0.17, -0.44], [s * 0.24, 0.14, -0.78 + Math.abs(s) * 0.08], 0.022, 0.006, PAL.snow, 3)),
  ]));
  const tail = t.group(rear, [-0.04, 0.34, 0.02]);
  tail.add(t.lit('need-thread', () => {
    const pts: V3[] = [[0, 0.05, 0], [0.13, -0.12, -0.34], [-0.11, -0.3, -0.74], [0.08, -0.31, -1.1]];
    return pts.slice(1).map((q, i) => limb(pts[i]!, q, 0.03, 0.03, PAL.coal, 3));
  }, false));
  const feet = t.lit('need-legs', () => [1, -1].flatMap((s) => legs(s as 1 | -1, [-0.2, 0.02, 0.24], [0.16, 0.18, 0], [0.34, 0.24, 0], [0.45, 0, -0.04], 0.042, PAL.tin)), false);
  fish.add(feet);
  return {
    height: 0.8, radius: 0.7,
    pose(p) {
      const { state, time } = p;
      scuttle(feet, p);
      const dash = state === 'attack' && (p.move === 'dash' || p.move === 'back') ? 1 : 0;
      const swim = Math.sin(p.walk * 1.2) * p.gait * (1 - dash);
      const coil = state === 'windup' ? p.wind : 0;
      const quiver = p.calm ? 0 : Math.sin(time * 40) * coil * 0.03;
      const spent = state === 'recover' ? p.hit : 0;
      front.position.set(quiver, -spent * 0.05, -coil * 0.18 + dash * 0.1);
      front.rotation.set(coil * 0.14, swim * 0.12, 0);
      front.scale.set(1 + coil * 0.15 - dash * 0.15, 1, 1 - coil * 0.1 + dash * 0.15);
      rear.position.set(-quiver, -spent * 0.05, -0.26 - coil * 0.08);
      rear.rotation.set(-coil * 0.45, -swim * 0.35 + (state === 'windup' ? Math.sin(time * 14) * coil * 0.25 : 0), 0);
      tail.rotation.set(coil * 0.4, Math.sin(time * 3 + p.walk) * 0.25 * (1 - dash), 0);
      tail.scale.set(1 - dash * 0.6, 1, 1 + dash * 0.6);
      eyes.material.color.setScalar(state === 'recover' ? 0.55 : 1 + p.wind * 0.6);
      // Gone under the boards.
      fish.visible = !(p.foe.mem.away && state === 'attack');
      fish.position.y = 0;
      fish.rotation.set(0, 0, 0);
      if (p.move === 'hem' && state === 'windup') {
        // Nose down, tail up, and in.
        const dive = smooth(p.k);
        fish.rotation.x = dive * 0.9;
        fish.position.y = -dive * 0.25;
      } else if (p.move === 'crossstitch' && (state === 'windup' || state === 'attack')) {
        // Reared, needle up, sewing a cross in the air.
        const up = state === 'windup' ? smooth(p.k * 1.5) : 1 - p.hit;
        front.rotation.set(-up * 0.8, state === 'windup' && !p.calm ? Math.sin(p.k * Math.PI * 4) * 0.5 : 0, 0);
        front.position.set(0, up * 0.2, 0);
        rear.rotation.set(up * 0.15, 0, 0);
        tail.rotation.set(up * 1.3, state === 'windup' && !p.calm ? Math.cos(p.k * Math.PI * 4) * 0.8 : 0, 0);
      }
    },
  };
};

// ---------- The Meterman ----------

const HIP = 1.85;

/** A bony bakelite leg: hip, high knee, long shin, brass foot. */
function stilt(s: number, hipZ: number, knee: V3, foot: V3): THREE.BufferGeometry[] {
  return [
    limb([s * 0.68, HIP, hipZ], knee, 0.12, 0.1, PAL.brassDark, 5),
    blob(knee, [0.17, 0.17, 0.17], PAL.brass),
    limb(knee, foot, 0.1, 0.05, PAL.brassDark, 5),
    cone([foot[0], 0.14, foot[2]], 0.14, 0.28, PAL.brass, [0, 0, 0], 5),
  ];
}

/** A leg that is just frayed cloth flex, ending in bare copper. */
function wire(s: number, hipZ: number, knee: V3, foot: V3, cloth: number): THREE.BufferGeometry[] {
  const mid: V3 = [(knee[0] + foot[0]) / 2 + s * 0.22, knee[1] * 0.5, (knee[2] + foot[2]) / 2 - 0.12];
  const end: V3 = [foot[0], 0.34, foot[2]];
  return [
    limb([s * 0.68, HIP, hipZ], knee, 0.09, 0.09, cloth),
    limb(knee, mid, 0.09, 0.08, cloth),
    limb(mid, end, 0.08, 0.08, cloth),
    blob(mid, [0.11, 0.08, 0.11], PAL.paper),
    ...[-1, 0, 1].map((i) => limb(end, [foot[0] + i * 0.13, 0, foot[2] + (i ? -0.04 : 0.14)], 0.035, 0.015, PAL.copper, 3)),
  ];
}

const meterman: RigBuilder = (body, t) => {
  const all = t.group(body);
  const hull = t.group(all);
  hull.add(t.lit('meter-case', () => {
    const g = [
      box([0, 2.0, 0], [1.45, 1.55, 0.8], PAL.wood),
      box([0, 1.2, 0], [1.6, 0.16, 0.92], PAL.brass),
      box([0, 2.78, 0], [1.6, 0.14, 0.92], PAL.brass),
      // The back is what a fleeing hero sees most: rating plate, terminals, trailing flex.
      box([0, 2.42, -0.42], [1.05, 0.5, 0.05], PAL.paper),
      ...[0, 1, 2].map((i) => box([-0.05 * i, 2.56 - i * 0.13, -0.45], [0.75 - i * 0.12, 0.04, 0.02], PAL.soot)),
      box([0, 1.55, -0.45], [1.1, 0.42, 0.12], PAL.china),
      ...[-0.36, -0.12, 0.12, 0.36].map((x) => tube([x, 1.55, -0.54], 0.08, 0.08, 0.08, PAL.brass, [Math.PI / 2, 0, 0], 6)),
      limb([-0.36, 1.55, -0.55], [-0.5, 0.85, -0.75], 0.055, 0.04, PAL.coal),
      limb([0.12, 1.55, -0.55], [0.3, 0.95, -0.85], 0.055, 0.04, PAL.teal),
      // Register plate, coin box and its brass mouth.
      box([0, 2.45, 0.42], [1.18, 0.48, 0.05], PAL.paper),
      box([0, 2.45, 0.44], [1.26, 0.07, 0.04], PAL.brass),
      box([0, 1.55, 0.45], [0.95, 0.46, 0.12], PAL.brass),
      box([0, 1.55, 0.52], [0.66, 0.13, 0.03], PAL.void),
      box([0, 1.76, 0.54], [0.8, 0.09, 0.12], PAL.brassDark),
      box([0, 1.34, 0.54], [0.8, 0.09, 0.12], PAL.brassDark),
      tube([0, 1.96, 0.2], 0.09, 0.09, 0.3, PAL.brassDark),
    ];
    for (const x of [-0.63, 0.63]) for (const y of [1.35]) g.push(blob([x, y, 0.42], [0.08, 0.08, 0.05], PAL.brass));
    for (const s of [1, -1]) g.push(tube([s * 0.73, HIP, 0], 0.24, 0.24, 0.16, PAL.brassDark, [0, 0, Math.PI / 2], 8));
    return g;
  }));
  // Rounded bakelite crown; it comes off in the last phase.
  const lid = t.group(hull, [0, 2.85, 0]);
  lid.add(t.lit('meter-lid', () => [
    tube([0, 0, -0.02], 0.62, 0.62, 0.78, PAL.rust, [Math.PI / 2, 0, 0], 10),
    tube([0, 0, -0.02], 0.66, 0.66, 0.16, PAL.brass, [Math.PI / 2, 0, 0], 10),
    limb([0, 0.55, 0], [-0.16, 0.95, -0.1], 0.05, 0.04, PAL.rust),
    limb([-0.16, 0.95, -0.1], [-0.5, 0.9, -0.05], 0.04, 0.02, PAL.copper),
  ]));
  const coil = t.lamp('meter-coil', () => {
    const g = [tube([0, 2.98, 0], 0.16, 0.16, 0.34, PAL.rust)];
    for (let i = 0; i < 4; i++) g.push(tube([0, 2.86 + i * 0.09, 0], 0.3, 0.3, 0.04, i % 2 ? PAL.ember : PAL.coal));
    g.push(limb([-0.25, 2.8, 0], [-0.4, 3.4, 0.1], 0.04, 0.02, PAL.flame), limb([0.22, 2.8, 0], [0.45, 3.25, -0.1], 0.04, 0.02, PAL.flame));
    return g;
  });
  hull.add(coil);
  const wheels = t.group(hull, [0, 2.45, 0.36]);
  wheels.add(t.lit('meter-wheels', () => {
    const g: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.2;
      g.push(tube([x, 0, 0], 0.17, 0.17, 0.16, i === 4 ? PAL.coal : PAL.soot, [0, 0, Math.PI / 2], 8));
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2 + i * 1.3;
        g.push(box([x, Math.sin(a) * 0.165, Math.cos(a) * 0.165], [0.06, 0.1, 0.03], PAL.snow, [-a, 0, 0]));
      }
    }
    return g;
  }));
  // The dial: a flat aluminium disc poking out of the case, with one red mark to show it turning.
  const dial = t.group(hull, [0, 2.04, 0]);
  dial.add(t.lit('meter-dial', () => [
    tube([0, 0, 0], 0.98, 0.98, 0.09, PAL.china, [0, 0, 0], 12),
    tube([0, 0.05, 0], 0.14, 0.14, 0.05, PAL.brass),
    box([0, 0.06, 0.76], [0.3, 0.03, 0.44], PAL.coal),
    ...[1, 2, 3, 4, 5].map((i) => box([Math.sin(i * 1.05) * 0.82, 0.05, Math.cos(i * 1.05) * 0.82], [0.09, 0.02, 0.24], PAL.soot, [0, i * 1.05, 0])),
  ]));
  const slot = t.lamp('meter-slot', () => [box([0, 1.55, 0.545], [0.56, 0.07, 0.02], PAL.flame)]);
  hull.add(slot);
  // Two valve bulbs for eyes, filaments burning inside.
  const face = t.group(all);
  const eyes = t.lamp('meter-eyes', () => [-1, 1].flatMap((s) => [
    blob([s * 0.62, 3.5, 0.45], [0.16, 0.2, 0.16], PAL.ember, 0, 0, 0),
    limb([s * 0.53, 3.44, 0.64], [s * 0.62, 3.62, 0.64], 0.028, 0.028, PAL.flame, 3),
    limb([s * 0.62, 3.62, 0.64], [s * 0.71, 3.44, 0.64], 0.028, 0.028, PAL.flame, 3),
  ]));
  face.add(eyes);
  const glass = t.lamp('meter-glass', () => [
    ...[-1, 1].map((s) => blob([s * 0.62, 3.52, 0.45], [0.3, 0.36, 0.3], PAL.china, 0, 0, 0.1)),
  ]);
  glass.material.transparent = true;
  glass.material.opacity = 0.2;
  glass.material.depthWrite = false;
  hull.add(glass);
  const sockets = t.lit('meter-sockets', () => [-1, 1].flatMap((s) => [
    tube([s * 0.62, 3.2, 0.45], 0.2, 0.22, 0.22, PAL.brass),
    limb([s * 0.55, 2.8, 0.3], [s * 0.62, 3.15, 0.45], 0.08, 0.08, PAL.brassDark),
    box([s * 0.62, 3.88, 0.55], [0.42, 0.06, 0.16], PAL.brassDark, [0, 0, s * 0.35]),
  ]), false);
  face.add(sockets);
  const crackA = t.lamp('meter-crack-a', () => [
    limb([-0.55, 2.75, 0.56], [-0.3, 2.5, 0.56], 0.03, 0.025, PAL.flame, 3),
    limb([-0.3, 2.5, 0.56], [-0.42, 2.28, 0.56], 0.025, 0.02, PAL.flame, 3),
    limb([0.55, 1.95, 0.42], [0.68, 1.55, 0.42], 0.035, 0.025, PAL.ember, 3),
    limb([0.68, 1.55, 0.42], [0.55, 1.25, 0.45], 0.025, 0.015, PAL.ember, 3),
    limb([0.55, 2.75, -0.47], [0.3, 2.35, -0.47], 0.045, 0.035, PAL.flame, 3),
    limb([0.3, 2.35, -0.47], [0.55, 2.05, -0.47], 0.035, 0.025, PAL.flame, 3),
    limb([0.55, 2.05, -0.47], [0.35, 1.8, -0.47], 0.025, 0.015, PAL.ember, 3),
  ]);
  const crackB = t.lamp('meter-crack-b', () => [
    limb([0.15, 2.72, 0.56], [0.42, 2.5, 0.56], 0.04, 0.03, PAL.flame, 3),
    limb([0.42, 2.5, 0.56], [0.3, 2.22, 0.56], 0.03, 0.02, PAL.flame, 3),
    limb([-0.72, 2.6, 0.42], [-0.55, 2.0, 0.42], 0.04, 0.03, PAL.ember, 3),
    limb([-0.55, 2.0, 0.42], [-0.7, 1.4, 0.42], 0.03, 0.02, PAL.ember, 3),
    limb([-0.6, 2.7, -0.47], [-0.25, 2.2, -0.47], 0.05, 0.04, PAL.flame, 3),
    limb([-0.25, 2.2, -0.47], [-0.6, 1.8, -0.47], 0.04, 0.02, PAL.ember, 3),
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.74, 1.6, -0.1], [s * 1.1, 1.3, 0.15], 0.035, 0.025, PAL.flame, 3),
      limb([s * 1.1, 1.3, 0.15], [s * 0.95, 0.95, 0.05], 0.025, 0.012, PAL.flame, 3),
    ]),
  ]);
  hull.add(crackA, crackB);

  const legsL = t.lit('meter-legs-l', () => [
    ...stilt(1, 0.32, [1.5, 3.25, 0.95], [1.75, 0, 1.6]),
    ...wire(1, 0.1, [1.75, 3.05, 0.35], [2.3, 0, 0.55], PAL.teal),
    ...stilt(1, -0.1, [1.75, 3.15, -0.35], [2.3, 0, -0.55]),
    ...wire(1, -0.3, [1.4, 2.95, -0.95], [1.65, 0, -1.6], PAL.rust),
  ], false);
  const legsR = t.lit('meter-legs-r', () => [
    ...stilt(-1, 0.1, [-1.75, 3.15, 0.35], [-2.3, 0, 0.55]),
    ...wire(-1, -0.1, [-1.75, 3.05, -0.35], [-2.3, 0, -0.55], PAL.straw),
    ...stilt(-1, -0.3, [-1.4, 3.25, -0.95], [-1.65, 0, -1.6]),
  ], false);
  all.add(legsL, legsR);
  // The eighth leg is loose so it can reach out and stamp.
  const thigh = t.lit('meter-thigh', () => [limb([0, 0, 0], [0, 1, 0], 0.13, 0.11, PAL.brassDark, 5), blob([0, 1, 0], [0.2, 0.08, 0.2], PAL.brass)]);
  const shin = t.lit('meter-shin', () => [limb([0, 0, 0], [0, 1, 0], 0.11, 0.07, PAL.brassDark, 5), tube([0, 0.95, 0], 0.07, 0.22, 0.1, PAL.brass, [0, 0, 0], 6)]);
  all.add(thigh, shin);
  const shadow = t.lamp('meter-shadow', () => disc(PAL.void, 14));
  body.add(shadow);

  const hip = new THREE.Vector3(), knee = new THREE.Vector3(), foot = new THREE.Vector3();
  const rest = new THREE.Vector3(-1.75, 0, 1.6), target = new THREE.Vector3();
  let yaw = 0;

  return {
    height: 4, radius: 1.9, flip: 0.3,
    pose(p) {
      const { foe, move, state, k, wind, hit, time } = p;
      const phase = state === 'dying' ? 3 : foe.phase;
      const busy = state === 'windup' || state === 'attack';
      const jitter = (amount: number) => (p.calm ? 0 : Math.sin(time * 37) * amount);
      let y = Math.sin(time * 1.6) * 0.07 + Math.abs(Math.sin(p.walk * 0.6)) * 0.12 * p.gait;
      let z = 0, pitch = 0, roll = Math.sin(p.walk * 0.6) * 0.05 * p.gait, swell = 0, charge = 0;
      let spin = 1.4, turnTo = 0;

      switch (move) {
        case 'surge':
          z = -wind * 0.45 + hit * 0.6;
          pitch = -wind * 0.25 + hit * 0.3;
          y -= wind * 0.25;
          charge = wind + hit;
          swell = wind * 1.6 + hit * 2.2;
          break;
        case 'sparks':
          y -= wind * 0.55 - hit * 0.35;
          roll += busy ? jitter(0.05 * k) : 0;
          charge = wind + hit * 1.5;
          spin += wind * 6;
          break;
        case 'coins':
          pitch = -wind * 0.3 + hit * 0.22;
          y += wind * 0.2;
          charge = wind * 0.6 + hit;
          swell = hit * 2;
          break;
        case 'sweep':
        case 'tangle': {
          const low = state === 'windup' ? smooth(k) : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          y -= low * 0.45;
          if (busy) turnTo = Math.atan2(Math.sin((foe.mem.a ?? 0) - foe.facing), Math.cos((foe.mem.a ?? 0) - foe.facing));
          charge = low;
          spin += low * 7;
          break;
        }
        case 'blackout':
          y -= state === 'windup' ? smooth(k) * 0.6 : 0;
          roll += state === 'windup' ? jitter(0.06) : 0;
          break;
        case 'tally': {
          // Bent to read the floor, ticking over once for each step he notes.
          const low = state === 'windup' ? smooth(k) : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          const tick = state === 'attack' && foe.time < 2.1 ? 1 - clamp01((foe.time % 0.42) * 6) : 0;
          pitch = low * 0.3;
          y -= low * 0.2 + tick * 0.12;
          charge = low * 0.4 + tick;
          swell = tick * 1.8;
          spin += low * 10;
          break;
        }
        case 'breaker': {
          // Up on the tips of his legs, then everything thrown down at once, twice.
          const rise = state === 'windup' ? smooth(k) : 0;
          const again = state === 'attack' ? clamp01((foe.time - 0.7) / 0.35) : 1;
          const slam = state === 'attack' ? (again >= 1 ? 1 : 1 - Math.sin(Math.PI * again)) : state === 'recover' ? hit : 0;
          y += rise * 0.8 - slam * 0.55 + (state === 'attack' ? Math.sin(Math.PI * again) * 0.4 : 0);
          roll += busy ? jitter(0.04 * (rise + slam)) : 0;
          charge = rise * 1.2 + slam * 1.5;
          swell = rise * 1.4;
          spin += rise * 14;
          break;
        }
        case 'stamp':
          roll += wind * 0.12;
          pitch = -wind * 0.1 + hit * 0.12;
          break;
        case 'roar':
          y += Math.sin(Math.PI * k) * 0.35;
          roll += jitter(0.07);
          spin += 10;
          charge = 1;
          break;
      }
      // Slumped over after a move: the opening.
      if (state === 'recover' && move !== 'roar') { y -= out(k * 3) * (1 - smooth((k - 0.7) / 0.3)) * 0.4; spin = 0.4; }
      if (state === 'stagger' || foe.stunned > 0) y -= 0.4;
      if (state === 'dying') { y = z = pitch = roll = 0; turnTo = 0; }

      const gone = !!foe.mem.away && state !== 'dying';
      const fall = gone ? clamp01((foe.time - 1.85) / 0.25) : 0;
      all.visible = !gone || fall > 0;
      all.position.y = gone ? (1 - fall * fall) * 5 : 0;
      if (gone && fall === 0) {
        // Only the two filaments, low in the dark.
        all.visible = true;
        all.position.y = -1.9;
      }
      hull.visible = legsL.visible = legsR.visible = thigh.visible = shin.visible = sockets.visible = !gone || fall > 0;
      shadow.visible = gone;
      shadow.position.y = 0.03;
      shadow.scale.set(1.8, 1, 1.8);

      yaw += (turnTo - yaw) * (state === 'dying' ? 1 : 0.18);
      hull.position.set(0, y, z);
      hull.rotation.set(pitch, yaw, roll);
      face.position.copy(hull.position);
      face.rotation.copy(hull.rotation);
      const sway = Math.sin(p.walk * 0.6) * p.gait;
      legsL.position.set(0, Math.max(0, Math.cos(p.walk * 0.6)) * 0.22 * p.gait, sway * 0.22);
      legsR.position.set(0, Math.max(0, -Math.cos(p.walk * 0.6)) * 0.22 * p.gait, -sway * 0.22);
      // Feet stay planted while the body sinks or rises.
      legsL.scale.y = legsR.scale.y = 1 + Math.max(-0.25, y * 0.3);

      // The loose leg: rest, or lifted over the marked spot, or driven into it.
      hip.set(-0.68, HIP + y, 0.32 + z);
      foot.set(rest.x, Math.max(0, -Math.cos(p.walk * 0.6)) * 0.22 * p.gait, rest.z - sway * 0.22);
      const tangling = move === 'tangle' && state === 'attack' && !!foe.mem.sp;
      const stamping = move === 'stamp' && state !== 'dying';
      if (stamping || tangling) {
        const dx = (foe.mem.tx ?? foe.at.x) - foe.at.x, dz = (foe.mem.tz ?? foe.at.z) - foe.at.z;
        const s = Math.sin(foe.facing), c = Math.cos(foe.facing);
        const marked = tangling || state !== 'windup' || !!foe.mem.lock;
        target.set(marked ? dx * c - dz * s : -1.6, 0, marked ? dx * s + dz * c : 2.2);
        if (tangling || state === 'windup') {
          const u = tangling ? clamp01(1 - ((foe.mem.sl ?? 0) - foe.time) / 0.8) : k;
          const lift = smooth(u * 2);
          if (marked) foot.lerp(target, lift * 0.85);
          foot.y = lift * 3.6 - smooth((u - 0.86) / 0.14) * 1.2;
        } else if (state === 'attack') foot.copy(target);
        else if (state === 'recover') foot.lerpVectors(target, foot, smooth((k - 0.35) / 0.5));
      }
      knee.addVectors(hip, foot).multiplyScalar(0.5);
      knee.x -= 0.35;
      knee.y = Math.max(hip.y, foot.y) + 1.35;
      strut(thigh, hip, knee);
      strut(shin, knee, foot);

      dial.rotation.y = state === 'dying' ? 0 : time * (p.calm ? 1.2 : spin);
      wheels.rotation.x = p.calm ? 0 : Math.floor(time * spin) * 0.5 + smooth((time * spin) % 1) * 0.5;
      lid.visible = phase < 3 || state === 'dying';
      coil.visible = phase >= 3 && !gone;
      glass.visible = phase < 3 && !gone;
      crackA.visible = phase >= 2 && !gone;
      crackB.visible = phase >= 3 && !gone;

      const flicker = p.calm ? 0 : Math.sin(time * 13) * 0.1 + Math.sin(time * 31) * 0.06;
      const dead = state === 'dying' ? 1 - smooth(k) * 0.8 : 1;
      const dim = move === 'blackout' && state === 'windup' && !p.calm ? (Math.sin(time * 26) > 0 ? 1 : 0.15) : 1;
      eyes.material.color.setScalar((1 + wind * 0.7 + (phase - 1) * 0.15 + flicker) * dead * dim);
      slot.material.color.setRGB(1, 0.75, 0.5).multiplyScalar((0.35 + charge * 1.2 + flicker) * dead * dim);
      slot.scale.set(1, 1 + swell, 1);
      slot.position.y = -1.55 * swell;
      coil.material.color.setScalar((0.9 + charge * 0.7 + flicker * 2) * dead);
      crackA.material.color.setScalar((0.7 + charge * 0.6 + flicker * 3) * dead * dim);
      crackB.material.color.copy(crackA.material.color);
    },
  };
};

export const web = {
  dangler: { rig: dangler, shell: [PAL.rust, PAL.wax] },
  needler: { rig: needler, shell: [PAL.tin, PAL.coal] },
  meterman: { rig: meterman, shell: [PAL.woodDark, PAL.brass] },
} satisfies Record<string, Look>;
