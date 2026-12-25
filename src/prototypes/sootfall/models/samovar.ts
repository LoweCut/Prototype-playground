/** Old Samovar: a colossal crab living in a dented brass urn, grate lit, teapot on top. */
import * as THREE from 'three';
import { PAL, part, rng } from './kit';
import { blob, box, cone, limb, tube, clamp01, smooth, type RigBuilder, type V3 } from './shapes';

/** Urn outline, bottom to lid: [radius, height]. Cracks and fittings read it to sit on the surface. */
const PROFILE: [number, number][] = [[0.6, 0.62], [1.12, 0.85], [1.4, 1.35], [1.45, 2.0], [1.22, 2.6], [0.95, 2.92], [1.08, 3.05], [0.55, 3.35], [0.01, 3.4]];

function radiusAt(y: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1]!;
    const [r1, y1] = PROFILE[i]!;
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

/** A point on the urn: angle 0 is the front. */
const on = (a: number, y: number, out = 0): V3 => [Math.sin(a) * (radiusAt(y) + out), y, Math.cos(a) * (radiusAt(y) + out)];

function urn(): THREE.BufferGeometry[] {
  const g = new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const p = g.getAttribute('position');
  // A few dents, pushed in by position so the seam stays closed.
  const dents: V3[] = [on(0.9, 2.3), on(-1.3, 1.5), on(2.4, 2.0), on(-0.5, 2.7)];
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const dent of dents) {
      const near = Math.max(0, 1 - v.distanceTo(d.set(...dent)) / 0.8);
      v.x *= 1 - near * 0.2;
      v.z *= 1 - near * 0.2;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const parts = [part(g, PAL.brass, {}, 0.4)];
  const band = (y: number, h: number, colour: number) => parts.push(tube([0, y, 0], radiusAt(y + h / 2) + 0.07, radiusAt(y - h / 2) + 0.07, h, colour, [0, 0, 0], 12));
  band(1.05, 0.16, PAL.brassDark);
  band(2.62, 0.14, PAL.brassDark);
  band(3.04, 0.13, PAL.copper);
  for (const s of [1, -1]) {
    // Loop handles with wooden grips.
    const a: V3 = [s * 1.3, 2.5, 0], b: V3 = [s * 1.95, 2.42, 0], c: V3 = [s * 1.95, 1.82, 0], e: V3 = [s * 1.38, 1.72, 0];
    parts.push(limb(a, b, 0.12, 0.12, PAL.brassDark, 5), limb(b, c, 0.17, 0.17, PAL.wood, 6), limb(c, e, 0.12, 0.12, PAL.brassDark, 5));
  }
  // Chimney with a crown of points.
  parts.push(tube([0, 3.52, 0], 0.42, 0.52, 0.4, PAL.iron, [0, 0, 0], 8), tube([0, 3.72, 0], 0.58, 0.58, 0.12, PAL.brass, [0, 0, 0], 8));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    parts.push(cone([Math.sin(a) * 0.54, 3.92, Math.cos(a) * 0.54], 0.13, 0.34, PAL.brass));
  }
  // Tap nose with a little turnkey.
  parts.push(limb(on(0, 1.95, -0.05), [0, 1.98, 2.08], 0.21, 0.18, PAL.tin, 6), limb([0, 2.0, 2.02], [0, 1.6, 2.26], 0.19, 0.14, PAL.tin, 6), blob([0, 1.98, 2.08], [0.21, 0.21, 0.21], PAL.tin));
  parts.push(limb([0, 2.05, 1.74], [0, 2.4, 1.74], 0.09, 0.09, PAL.tin), box([0, 2.42, 1.74], [0.62, 0.15, 0.18], PAL.china));
  // Heavy brows over the eyes.
  for (const s of [1, -1]) {
    const [x, y, z] = on(s * 0.42, 2.66, 0.06);
    parts.push(box([x, y, z], [0.6, 0.13, 0.22], PAL.brassDark, [0, s * 0.36, s * 0.24]));
  }
  // Grate frame and bars.
  for (let i = -2; i <= 2; i++) parts.push(box(on(i * 0.21, 1.36, 0.1), [0.08, 0.62, 0.09], PAL.soot, [0, i * 0.21, 0]));
  for (const y of [1.04, 1.68]) for (let i = -2; i <= 2; i++) parts.push(box(on(i * 0.21, y, 0.1), [0.33, 0.1, 0.12], PAL.iron, [0, i * 0.21, 0]));
  // Steam vents.
  for (const a of [1.15, -1.15, 2.6]) parts.push(limb(on(a, 2.45, -0.1), on(a, 2.8, 0.38), 0.13, 0.13, PAL.copper, 6), limb(on(a, 2.8, 0.38), on(a, 2.93, 0.45), 0.19, 0.19, PAL.iron, 6));
  return parts;
}

/** Jagged glowing splits walking down the urn. */
function cracks(seed: number, starts: [number, number][]): THREE.BufferGeometry[] {
  const rand = rng(seed);
  const g: THREE.BufferGeometry[] = [];
  for (const [a0, y0] of starts) {
    let a = a0, y = y0;
    for (let i = 0; i < 4; i++) {
      const na = a + (rand() - 0.5) * 0.45, ny = y - 0.18 - rand() * 0.14;
      g.push(limb(on(a, y, 0.04), on(na, ny, 0.04), 0.065 - i * 0.008, 0.055 - i * 0.008, i % 2 ? PAL.ember : PAL.flame, 4));
      if (i === 1) g.push(limb(on(na, ny, 0.04), on(na + (rand() > 0.5 ? 0.25 : -0.25), ny - 0.05, 0.04), 0.045, 0.02, PAL.ember, 3));
      a = na;
      y = ny;
    }
  }
  return g;
}

export const samovarRig: RigBuilder = (body, t) => {
  const hull = t.group(body);
  const shell = t.group(hull);
  shell.add(t.lit('sam-urn', urn));
  const eyes = t.lamp('sam-eyes', () => [-1, 1].flatMap((s) => [
    blob(on(s * 0.42, 2.32, 0.1), [0.26, 0.23, 0.17], PAL.flame, 1, 0, 0),
  ]));
  const coals = t.lamp('sam-coals', () => {
    const rand = rng(11);
    const g: THREE.BufferGeometry[] = [];
    for (let i = -2; i <= 2; i++) g.push(box(on(i * 0.21, 1.36, 0.02), [0.34, 0.62, 0.06], PAL.coal, [0, i * 0.21, 0]));
    for (let i = 0; i < 14; i++) g.push(blob(on((rand() - 0.5) * 0.9, 1.1 + rand() * 0.3, 0.05), [0.13, 0.11, 0.09], rand() > 0.5 ? PAL.ember : PAL.flame, 0, 0, 0));
    return g;
  });
  const crackA = t.lamp('sam-crack-a', () => cracks(3, [[0.75, 2.55], [-0.95, 2.2], [2.2, 2.6]]));
  const crackB = t.lamp('sam-crack-b', () => cracks(8, [[-0.6, 2.95], [1.35, 2.0], [-2.3, 2.5], [0.55, 1.1], [3.1, 2.3]]));
  shell.add(eyes, coals, crackA, crackB);

  const pot = t.group(shell, [0, 3.72, 0]);
  pot.add(t.lit('sam-pot', () => [
    blob([0, 0.34, 0], [0.44, 0.35, 0.44], PAL.china, 1),
    tube([0, 0.32, 0], 0.455, 0.455, 0.1, PAL.chinaBlue, [0, 0, 0], 10),
    tube([0, 0.68, 0], 0.2, 0.26, 0.09, PAL.chinaBlue),
    blob([0, 0.79, 0], [0.1, 0.09, 0.1], PAL.china),
    limb([0.34, 0.26, 0], [0.62, 0.52, 0], 0.11, 0.065, PAL.china, 6),
    limb([0.62, 0.52, 0], [0.74, 0.7, 0], 0.065, 0.05, PAL.china, 6),
    limb([-0.38, 0.5, 0], [-0.68, 0.44, 0], 0.055, 0.055, PAL.chinaBlue),
    limb([-0.68, 0.44, 0], [-0.66, 0.18, 0], 0.055, 0.055, PAL.chinaBlue),
    limb([-0.66, 0.18, 0], [-0.38, 0.14, 0], 0.055, 0.055, PAL.chinaBlue),
  ]));

  // Claws: s = -1 is the giant one that grips the teacup.
  const claw = (s: 1 | -1) => {
    const big = s < 0 ? 1.45 : 0.95;
    const shoulder = t.group(hull, [s * 1.15, 1.25, 0.55]);
    const key = s < 0 ? 'sam-claw-big' : 'sam-claw-small';
    const wrist: V3 = [s * 0.85, -0.2, 1.05];
    shoulder.add(t.lit(key, () => {
      const [x, y, z] = wrist;
      return [
        limb([0, 0, 0], [s * 0.75, 0.3, 0.35], 0.2, 0.22, PAL.copper, 6),
        blob([s * 0.75, 0.3, 0.35], [0.27, 0.27, 0.27], PAL.rust),
        limb([s * 0.75, 0.3, 0.35], wrist, 0.2, 0.24, PAL.copper, 6),
        blob([x, y, z + 0.18 * big], [0.37 * big, 0.29 * big, 0.42 * big], PAL.coal, 1),
        cone([x, y - 0.1 * big, z + 0.72 * big], 0.2 * big, 0.72 * big, PAL.paper, [Math.PI / 2, 0, 0], 5),
      ];
    }));
    const jaw = t.group(shoulder, [wrist[0], wrist[1] + 0.14 * big, wrist[2] + 0.3 * big]);
    jaw.add(t.lit(`${key}-jaw`, () => [
      blob([0, 0.06 * big, 0.12 * big], [0.2 * big, 0.17 * big, 0.26 * big], PAL.coal),
      cone([0, 0.04 * big, 0.55 * big], 0.17 * big, 0.66 * big, PAL.paper, [Math.PI / 2 + 0.12, 0, 0], 5),
    ]));
    if (s < 0) {
      const cup = t.group(shoulder, [wrist[0], wrist[1] + 0.02, wrist[2] + 1.2]);
      cup.add(t.lit('sam-cup', () => [
        tube([0, 0, 0], 0.4, 0.27, 0.48, PAL.china, [0, 0, 0], 10),
        tube([0, 0.11, 0], 0.385, 0.36, 0.09, PAL.chinaBlue, [0, 0, 0], 10),
        tube([0, 0.245, 0], 0.33, 0.33, 0.02, PAL.wood, [0, 0, 0], 10),
        limb([-0.33, 0.12, 0], [-0.56, 0.06, 0], 0.05, 0.05, PAL.china), limb([-0.56, 0.06, 0], [-0.3, -0.14, 0], 0.05, 0.05, PAL.china),
      ]));
      return { shoulder, jaw, cup };
    }
    return { shoulder, jaw, cup: null };
  };
  const big = claw(-1), small = claw(1);

  const side = (s: 1 | -1) => [-1.05, -0.35, 0.35].flatMap((z, i) => {
    const knee: V3 = [s * 1.9, 1.3, z + (i - 1.2) * 0.35];
    return [
      limb([s * 0.8, 0.9, z * 0.7], knee, 0.17, 0.2, PAL.rust, 5),
      blob(knee, [0.23, 0.23, 0.23], PAL.coal),
      limb(knee, [s * 2.2, 0, z + (i - 1.2) * 0.65], 0.19, 0.06, PAL.copper, 5),
    ];
  });
  const legsL = t.lit('sam-legs-l', () => side(1), false);
  const legsR = t.lit('sam-legs-r', () => side(-1), false);
  body.add(legsL, legsR);

  // Steam puffs: hidden unless something's boiling.
  const puffs = [1.15, -1.15, 2.6, 0].map((a, i) => {
    const holder = t.group(shell, i === 3 ? [0, 4.75, 0] : on(a, 2.97, 0.5));
    const mesh = t.lamp('sam-puff', () => [
      blob([0, 0.15, 0], [0.2, 0.18, 0.2], PAL.snow, 1, 0.15, 0.2),
      blob([0.12, 0.42, 0.05], [0.27, 0.24, 0.27], PAL.china, 1, 0.15, 0.2),
      blob([-0.08, 0.76, -0.04], [0.35, 0.3, 0.35], PAL.snow, 1, 0.15, 0.2),
    ]);
    mesh.material.transparent = true;
    mesh.material.opacity = 0.75;
    mesh.material.depthWrite = false;
    holder.add(mesh);
    return { holder, a };
  });

  return {
    height: 4.6, radius: 2.2, flip: 0.45,
    pose(p) {
      const { move, state, k, wind, hit, time } = p;
      const busy = state === 'windup' || state === 'attack';
      const phase = clamp01((p.foe.phase - 1) / 2);
      const sway = Math.sin(p.walk * 0.7) * p.gait;
      const breathe = Math.sin(time * 1.8);
      const shake = (amount: number) => (p.calm ? 0 : Math.sin(time * 34) * amount);

      // Resting pose; moves add to it.
      let y = breathe * 0.04 + Math.abs(sway) * 0.1, z = 0, pitch = 0, roll = sway * 0.06, yaw = 0;
      // Per claw: lift (negative x rotation), out (spread), reach (forward), open (jaw).
      const b = { lift: 0.05 * breathe, out: 0, reach: 0, open: 0.25 + Math.max(0, Math.sin(time * 1.3)) * 0.1 };
      const s = { lift: -0.05 * breathe, out: 0, reach: 0, open: 0.25 + Math.max(0, Math.sin(time * 2.1)) * 0.2 };
      let rattle = p.gait * 0.08 + (p.foe.phase >= 3 ? 0.07 : 0), steam = p.foe.phase >= 3 ? 0.3 : 0, fire = 0, pour = 0;

      let lid = 0;
      const held = state === 'windup' ? smooth(k) : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
      switch (move) {
        case 'crown':
          // Squats, lid rattling, then coughs the coals up out of the chimney.
          y += state === 'windup' ? -held * 0.3 : held * 0.45;
          pitch = -held * 0.12;
          b.lift += -held * 0.8; s.lift += -held * 0.8;
          b.out = s.out = held * 0.5;
          lid = state === 'windup' ? held * 0.15 : hit * 1.2;
          rattle += state === 'windup' ? held * 0.5 : 0;
          fire = held * 1.3;
          steam = Math.max(steam, state === 'windup' ? 0 : held * 1.4);
          break;
        case 'backdraft':
          // Claws pulled in over its face while the back and sides boil.
          y -= held * 0.35;
          pitch = state === 'windup' ? held * 0.18 : -held * 0.1;
          b.out = s.out = -held * 0.35;
          b.reach = s.reach = -held * 0.3;
          b.open -= held * 0.25; s.open -= held * 0.25;
          roll += state === 'windup' ? shake(0.06 * k) : 0;
          fire = held * 1.6;
          rattle += held * 0.3;
          steam = Math.max(steam, state === 'windup' ? held * 0.8 : held * 2);
          break;
        case 'slam':
          y += wind * 0.55 - hit * 0.45;
          pitch = -wind * 0.22 + hit * 0.2;
          b.lift += -wind * 1.25 + hit * 0.35; s.lift += -wind * 1.35 + hit * 0.35;
          b.open += wind * 0.5; s.open += wind * 0.5;
          break;
        case 'steam':
          y -= busy ? (state === 'windup' ? smooth(k) * 0.4 : 0.4 - hit * 0.6) : 0;
          roll += busy ? shake(0.05 * (state === 'windup' ? k : 1)) : 0;
          b.out = s.out = wind * 0.35 + hit * 0.6;
          rattle += busy ? 0.2 : 0;
          steam = Math.max(steam, state === 'windup' ? k * 0.6 : state === 'attack' ? 1.7 : hit * 1.2);
          fire = wind + hit * 0.5;
          break;
        case 'pour':
          pitch = -wind * 0.12 + hit * 0.28;
          roll += wind * 0.2 - hit * 0.15;
          b.lift += -wind * 1.0 - hit * 0.45; b.reach = hit * 0.5;
          s.out = wind * 0.4;
          pour = state === 'attack' ? 1 : state === 'recover' ? hit : wind * 0.3;
          break;
        case 'spin': {
          const turning = -1.1 + p.foe.time * (p.calm ? 7 : 19);
          yaw = state === 'windup' ? -smooth(k) * 1.1 : state === 'attack' ? turning : 0;
          const wide = state === 'windup' ? smooth(k) * 0.6 : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          b.out = s.out = wide * 1.05;
          b.lift += -wide * 0.3; s.lift += -wide * 0.3;
          b.open += wide * 0.5; s.open += wide * 0.5;
          y -= wide * 0.15;
          break;
        }
        case 'whistle': {
          const up = state === 'windup' ? smooth(k) : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          y += up * 0.65;
          pitch = -up * 0.18;
          b.out = s.out = up * 0.3;
          b.lift += -up * 0.35; s.lift += -up * 0.35;
          rattle += up * 0.35;
          steam = Math.max(steam, up * 1.5);
          roll += busy ? shake(0.03) : 0;
          break;
        }
        case 'brood': case 'summon': {
          const up = state === 'windup' ? smooth(k) : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          // Drums its claws on the urn to call the little ones.
          const drum = busy ? Math.sin(time * 14) * 0.45 : 0;
          b.lift += -up * 0.7 + drum; s.lift += -up * 0.7 - drum;
          b.out = s.out = -up * 0.25;
          y += up * 0.15;
          fire = up;
          rattle += up * 0.15;
          break;
        }
        default:
          // 'pinch', and anything unknown: draw back with jaws wide, lunge, snap.
          z += -wind * 0.35 + hit * 0.55;
          pitch = -wind * 0.1 + hit * 0.12;
          b.lift += -wind * 0.4; s.lift += -wind * 0.4;
          b.out = wind * 0.6 - hit * 0.35; s.out = wind * 0.6 - hit * 0.35;
          b.reach = -wind * 0.35 + hit * 0.7; s.reach = -wind * 0.35 + hit * 0.7;
          b.open += wind * 0.8 - hit * 0.3; s.open += wind * 0.8 - hit * 0.3;
      }
      if (state === 'stagger' || p.foe.stunned > 0) { y -= 0.3; b.lift += 0.3; s.lift += 0.3; }

      hull.position.set(0, y, z);
      hull.rotation.set(pitch, yaw, roll);
      for (const [c, v, side] of [[big, b, -1], [small, s, 1]] as const) {
        c.shoulder.rotation.set(v.lift, side * v.out, 0);
        c.shoulder.position.set(side * 1.15, 1.25, 0.55 + v.reach);
        c.jaw.rotation.x = -Math.max(0, v.open);
      }
      if (big.cup) big.cup.rotation.set(pour * 1.7 - b.lift, 0, 0);
      legsL.position.set(0, Math.max(0, Math.cos(p.walk * 0.7)) * 0.2 * p.gait, sway * 0.18);
      legsR.position.set(0, Math.max(0, -Math.cos(p.walk * 0.7)) * 0.2 * p.gait, -sway * 0.18);
      legsL.rotation.y = legsR.rotation.y = yaw;

      pot.rotation.set(p.calm ? 0 : Math.sin(time * 23) * rattle * 0.5, 0, p.calm ? 0 : Math.sin(time * 29) * rattle);
      pot.position.y = 3.72 + lid + (p.calm ? 0 : Math.abs(Math.sin(time * 19)) * rattle * 0.6);

      puffs.forEach(({ holder, a }, i) => {
        const cycle = (time * 1.8 + i * 0.29) % 1;
        holder.visible = steam > 0.05;
        holder.scale.setScalar(steam * (0.45 + cycle * 0.8));
        holder.rotation.set(i === 3 ? 0 : Math.cos(a) * 0.7, 0, i === 3 ? 0 : -Math.sin(a) * 0.7);
      });

      const dying = state === 'dying' ? 1 - smooth(k) : 1;
      const flicker = p.calm ? 0 : Math.sin(time * 11) * 0.12 + Math.sin(time * 27) * 0.06;
      coals.material.color.setScalar((0.8 + phase * 0.6 + fire * 0.9 + flicker) * dying);
      crackA.visible = p.foe.phase >= 2 || state === 'dying';
      crackB.visible = p.foe.phase >= 3 || state === 'dying';
      // Hotter cracks push from orange towards white.
      const heat = 0.85 + phase * 0.7 + flicker * 1.5;
      crackA.material.color.setRGB(heat, heat * (0.8 + phase * 0.7), heat * (0.8 + phase)).multiplyScalar(dying);
      crackB.material.color.copy(crackA.material.color);
      eyes.material.color.setRGB(1, 1 - phase * 0.35, 1 - phase * 0.6).multiplyScalar(state === 'dying' ? dying : 1 + wind * 0.5);
    },
  };
};
