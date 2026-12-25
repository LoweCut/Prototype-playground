/** Tinderside's own bugs: an earwig with a candle-snuffer for a lance, and a woodlouse of clinker. */
import * as THREE from 'three';
import { PAL, part } from '../kit';
import { blob, box, legs, limb, out, smooth, step, tube, type Look, type RigBuilder, type V3 } from '../shapes';
import { fold } from '../smooth';

const snuffer: RigBuilder = (body, t) => {
  body.scale.setScalar(1.22);
  const bug = t.group(body);
  const tail = t.group(bug, [0, 0.3, -0.12]);
  // Banded abdomen, curling up to the forceps that say "earwig".
  tail.add(t.lit('snuffer-tail', () => [
    tube([0, 0, -0.04], 0.19, 0.16, 0.18, PAL.copper, [Math.PI / 2, 0, 0], 6),
    tube([0, 0.01, -0.21], 0.17, 0.14, 0.17, PAL.rust, [Math.PI / 2 + 0.15, 0, 0], 6),
    tube([0, 0.05, -0.36], 0.15, 0.1, 0.16, PAL.copper, [Math.PI / 2 + 0.35, 0, 0], 6),
  ]));
  const pincers = t.group(tail, [0, 0.09, -0.42]);
  pincers.add(t.lit('snuffer-pincers', () => [1, -1].flatMap((s) => [
    limb([s * 0.07, 0, 0], [s * 0.25, 0.14, -0.2], 0.055, 0.045, PAL.woodDark),
    limb([s * 0.25, 0.14, -0.2], [s * 0.2, 0.32, -0.32], 0.045, 0.03, PAL.copper),
    limb([s * 0.2, 0.32, -0.32], [s * 0.03, 0.44, -0.33], 0.03, 0.008, PAL.paper),
  ])));
  const chest = t.group(bug, [0, 0.34, -0.08]);
  chest.add(t.lit('snuffer-chest', () => [
    blob([0, 0.08, 0.08], [0.17, 0.19, 0.2], PAL.rust),
    box([0.09, 0.24, 0.02], [0.15, 0.07, 0.27], PAL.straw, [-0.45, 0, -0.35]),
    box([-0.09, 0.24, 0.02], [0.15, 0.07, 0.27], PAL.straw, [-0.45, 0, 0.35]),
    // Arms reaching to the handle.
    limb([0.12, 0.08, 0.16], [0.27, 0.06, 0.28], 0.045, 0.035, PAL.woodDark),
    limb([-0.08, 0.02, 0.2], [0.2, 0.01, 0.46], 0.04, 0.03, PAL.woodDark),
  ]));
  const head = t.group(chest, [-0.03, 0.27, 0.23]);
  head.add(t.lit('snuffer-head', () => [
    blob([0, 0, 0], [0.19, 0.16, 0.17], PAL.copper, 1),
    ...[1, -1].flatMap((s) => [
      limb([s * 0.08, 0.11, 0.06], [s * 0.24, 0.38, 0.1], 0.022, 0.018, PAL.woodDark, 3),
      limb([s * 0.24, 0.38, 0.1], [s * 0.44, 0.38, 0.0], 0.018, 0.012, PAL.woodDark, 3),
    ]),
  ]));
  head.add(t.lamp('snuffer-eyes', () => [-1, 1].map((s) => blob([s * 0.1, 0.05, 0.14], [0.075, 0.08, 0.055], PAL.flame, 0, 0, 0))));
  // The snuffer: a long brass stick with a wooden grip and a bell at the end, mouth down and forward.
  const lance = t.group(bug, [0.3, 0.45, 0.2]);
  lance.add(t.lit('snuffer-lance', () => {
    const bell = (g: THREE.BufferGeometry) => g.rotateX(-0.75).translate(0, -0.03, 0.95);
    return [
      limb([0, 0, -0.34], [0, 0, 0.14], 0.045, 0.045, PAL.woodDark, 5),
      limb([0, 0, 0.14], [0, 0.03, 0.9], 0.03, 0.03, PAL.brass, 4),
      blob([0, 0, -0.37], [0.065, 0.065, 0.065], PAL.brass),
      bell(part(new THREE.CylinderGeometry(0.07, 0.24, 0.34, 8, 1, true), PAL.brass, {}, 0.3)),
      bell(part(new THREE.CylinderGeometry(0.26, 0.27, 0.05, 8, 1, true), PAL.flame, { at: [0, -0.18, 0] }, 0.1)),
      bell(part(new THREE.CircleGeometry(0.22, 8), PAL.soot, { at: [0, -0.13, 0], turn: [Math.PI / 2, 0, 0] }, 0)),
      bell(part(new THREE.CircleGeometry(0.07, 8), PAL.brass, { at: [0, 0.17, 0], turn: [-Math.PI / 2, 0, 0] }, 0)),
      bell(blob([0, 0.21, 0], [0.055, 0.055, 0.055], PAL.flame)),
    ];
  }));
  const zs = [-0.2, 0.0, 0.18];
  const l = t.lit('snuffer-legs-l', () => legs(1, zs, [0.12, 0.28, 0], [0.36, 0.38, 0], [0.45, 0, 0], 0.035, PAL.straw), false);
  const r = t.lit('snuffer-legs-r', () => legs(-1, zs, [0.12, 0.28, 0], [0.36, 0.38, 0], [0.45, 0, 0], 0.035, PAL.straw), false);
  body.add(l, r);
  return {
    height: 1.2, radius: 0.68,
    pose(p) {
      step(l, r, p, 0.09);
      const thrust = p.state === 'attack' ? out(p.k * 3) : 0;
      // Stuck out at full stretch just after the lunge: the moment to hit back.
      const spent = p.state === 'recover' ? 1 - smooth((p.k - 0.6) / 0.4) : 0;
      const wind = p.state === 'windup' ? smooth(p.k * 1.6) : 0;
      const shy = p.move === 'skitter' && p.state === 'chase' ? 1 : 0;
      const reel = p.state === 'stagger' || p.foe.stunned > 0 ? 1 : 0;
      const shake = p.calm ? 0 : Math.sin(p.time * 34) * wind * 0.015;
      const breath = Math.sin(p.time * 3 + p.foe.uid) * 0.02;
      bug.position.set(shake, Math.abs(Math.sin(p.walk)) * 0.035 * p.gait - wind * 0.07, -wind * 0.22 + thrust * 0.2 + spent * 0.1);
      bug.scale.set(1, 1 - thrust * 0.12, 1 + thrust * 0.18);
      chest.position.set(0, 0.34 + breath - spent * 0.08, -0.08);
      chest.rotation.set(-wind * 0.35 + thrust * 0.45 + spent * 0.4 - shy * 0.25, 0, 0);
      head.rotation.set(wind * 0.25 - thrust * 0.35 - spent * 0.1, Math.sin(p.time * 1.6) * 0.15 * (1 - wind) * (1 - thrust), reel * 0.4);
      tail.rotation.set(wind * 0.55 - thrust * 0.3 + shy * 0.3, Math.sin(p.walk * 0.7) * 0.2 * p.gait, 0);
      const gape = wind * 0.45 + shy * (0.25 + (p.calm ? 0 : Math.sin(p.time * 14) * 0.2)) - spent * 0.2;
      pincers.scale.x = 1 + gape * 0.9;
      // Guard: tip raised. Wind-up: drawn back and levelled. Spent: bell on the floor.
      const level = Math.max(wind, thrust);
      lance.position.set(0.3 - level * 0.14, 0.45 + breath + level * 0.06 - spent * 0.1, 0.2 - wind * 0.3 + thrust * 0.22 + spent * 0.14);
      lance.rotation.set(-0.28 * (1 - level) * (1 - spent) + spent * 0.3 - shy * 0.2 + reel * 0.6, -0.04 * (1 - level), 0);
      if (p.move === 'snuffdown' && p.state !== 'chase') {
        // Lifted high overhead, then clapped to the floor in front.
        const up = p.state === 'windup' ? wind : 0;
        const down = p.state === 'attack' ? 1 : p.state === 'recover' ? spent : 0;
        lance.position.set(0.16, 0.45 + up * 0.55 - down * 0.12, 0.2 - up * 0.2 + down * 0.3);
        lance.rotation.set(-up * 1.25 + down * 0.45, 0, 0);
        chest.rotation.x = -up * 0.55 + down * 0.5;
      } else if (p.move === 'wicksweep' && p.state !== 'chase') {
        // Wound right round to one side, then dragged across the front.
        const swing = p.state === 'windup' ? wind * 1.6 : p.state === 'attack' ? 1.6 - out(p.k * 2) * 3 : -1.4 * spent;
        lance.rotation.set(0.15, swing, 0);
        bug.rotation.y = swing * 0.3;
      }
      if (p.move !== 'wicksweep' || p.state === 'chase') bug.rotation.y = 0;
    },
  };
};

/** A lumpy half-drum lying along z: one armour plate of the clinker. */
function arch(z: number, r: number, len: number, colour: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, 7, 2, false, Math.PI / 2, Math.PI);
  g.rotateX(Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), d = p.getZ(i);
    // Bulge each plate's middle so the back is knobbly and round, not a stack of discs.
    const k = (Math.abs(d) < 0.01 ? 1.09 : 0.91) + 0.17 * Math.sin(x * 17 + z * 23) * Math.cos(y * 13 + d * 31 + z * 7);
    p.setXYZ(i, x * k, y * k, d);
  }
  return part(fold(g, 62), colour, { at: [0, 0, z], scale: [1, 0.9, 1] }, 0.3);
}

const PLATES: [number, number][] = [[-0.47, 0.4], [-0.24, 0.53], [0.01, 0.58], [0.26, 0.5]]; // z, radius

const clinker: RigBuilder = (body, t) => {
  body.scale.setScalar(1.08);
  const louse = t.group(body);
  const shell = t.group(louse, [0, 0.14, 0]);
  shell.add(t.lit('clinker-plates', () => [
    ...PLATES.map(([z, r], i) => arch(z, r, 0.18, i % 2 ? PAL.iron : PAL.slate)),
    ...([[0.2, 0.47, -0.24], [-0.24, 0.45, 0.04], [0.1, 0.53, 0.0], [-0.14, 0.33, -0.46], [0.22, 0.38, 0.27]] as V3[])
      .map((at, i) => blob(at, [0.11, 0.09, 0.09], i % 2 ? PAL.ash : PAL.smoke, 0, 0.2)),
  ]));
  // Hot insides showing between the plates.
  const seams = t.lamp('clinker-seams', () => PLATES.slice(1).map(([z, r], i) => {
    const prev = PLATES[i]!;
    return arch((z + prev[0]) / 2, Math.min(r, prev[1]) * 0.94, 0.12, PAL.coal);
  }));
  shell.add(seams);
  const head = t.group(louse, [0, 0.3, 0.46]);
  head.add(t.lit('clinker-head', () => [
    blob([0, 0, 0.04], [0.31, 0.23, 0.22], PAL.slate, 1, 0.1),
    ...[1, -1].flatMap((s) => [
      limb([s * 0.14, 0.1, 0.14], [s * 0.34, 0.24, 0.3], 0.035, 0.025, PAL.ash, 3),
      limb([s * 0.34, 0.24, 0.3], [s * 0.48, 0.12, 0.42], 0.025, 0.015, PAL.ash, 3),
    ]),
  ]));
  head.add(t.lamp('clinker-eyes', () => [-1, 1].map((s) => blob([s * 0.14, 0.07, 0.24], [0.1, 0.1, 0.07], PAL.flame, 0, 0, 0))));
  const zs = [-0.34, -0.05, 0.24];
  const l = t.lit('clinker-legs-l', () => legs(1, zs, [0.38, 0.2, 0], [0.64, 0.22, 0], [0.69, 0, 0], 0.055, PAL.ash), false);
  const r = t.lit('clinker-legs-r', () => legs(-1, zs, [0.38, 0.2, 0], [0.64, 0.22, 0], [0.69, 0, 0], 0.055, PAL.ash), false);
  body.add(l, r);
  // Curled: plates run across the roll axis so the spin reads.
  const ball = t.group(body, [0, 0.6, 0]);
  ball.add(t.lit('clinker-ball', () => {
    const g: THREE.BufferGeometry[] = [];
    // Orange-peel slices of one round back, the glow showing in the cuts.
    for (let i = 0; i < 6; i++) {
      const slice = new THREE.SphereGeometry(0.62, 2, 5, (i * Math.PI) / 3, Math.PI / 3 - 0.17);
      g.push(part(slice, i % 2 ? PAL.iron : PAL.slate, { turn: [0, 0, Math.PI / 2] }, 0.1));
      const a = i * 1.047 + 0.5;
      g.push(blob([(i % 3 - 1) * 0.22, Math.sin(a) * 0.54, Math.cos(a) * 0.54], [0.13, 0.12, 0.12], i % 2 ? PAL.ash : PAL.smoke, 0, 0.3));
    }
    return g;
  }));
  const core = t.lamp('clinker-core', () => [blob([0, 0, 0], [0.55, 0.55, 0.55], PAL.coal, 1, 0, 0)]);
  ball.add(core);
  return {
    height: 1.25, radius: 0.8,
    pose(p) {
      step(l, r, p, 0.07);
      const rolling = p.move === 'roll';
      const curled = rolling && (p.state === 'attack' || (p.state === 'windup' && p.k > 0.3));
      louse.visible = l.visible = r.visible = !curled;
      ball.visible = curled;
      // Before it curls: nose tucks under and the back humps.
      const tuck = rolling && p.state === 'windup' ? smooth(p.k / 0.3) : 0;
      const dizzy = (rolling && p.state === 'recover') || p.state === 'stagger' || p.foe.stunned > 0 ? 1 : 0;
      const sway = dizzy && !p.calm ? Math.sin(p.time * 7) * (p.state === 'recover' ? 1 - p.k * 0.6 : 1) : 0;
      louse.position.set(sway * 0.05, -dizzy * 0.07, 0);
      louse.rotation.set(0, 0, sway * 0.1 + Math.sin(p.walk * 0.5) * 0.05 * p.gait);
      shell.scale.set(1 + dizzy * 0.06, 1 + tuck * 0.3 - dizzy * 0.08 + Math.sin(p.time * 2) * 0.015, 1 - tuck * 0.25);
      head.position.set(0, 0.3 - tuck * 0.17 - dizzy * 0.08, 0.46 - tuck * 0.18 + dizzy * 0.04);
      head.rotation.set(tuck * 0.9 + dizzy * 0.2, sway * 0.5, sway * 0.35);
      l.scale.x = r.scale.x = 1 + dizzy * 0.12;
      const shake = curled && p.state === 'windup' && !p.calm ? Math.sin(p.time * 32) * 0.035 * p.k : 0;
      ball.position.set(shake, 0.6, p.state === 'windup' ? -p.wind * 0.2 : 0);
      ball.rotation.x = p.state === 'attack' ? p.foe.time * (p.calm ? 5 : 13) : p.state === 'windup' ? -p.wind * 0.7 : 0;
      // The glow swells out through the joints as it heats up.
      const heat = p.state === 'windup' ? smooth(p.k) : p.state === 'attack' ? 1 : 0;
      core.scale.setScalar(1 + heat * 0.09);
      if (p.move === 'heatpop' && (p.state === 'windup' || p.state === 'attack')) {
        // Plates lift and the whole back puffs up with heat.
        const swell = p.state === 'windup' ? smooth(p.k) : 1 - p.k;
        shell.position.y = 0.14 + swell * 0.28;
        shell.scale.set(1 + swell * 0.3, 1 + swell * 0.45, 1 + swell * 0.15);
        head.rotation.x = -swell * 0.5;
      } else shell.position.y = 0.14;
      if (p.move === 'coalshake' && p.state === 'windup' && !p.calm) {
        louse.rotation.z = Math.sin(p.time * 24) * 0.22 * p.k;
        shell.position.y = 0.14 + p.k * 0.1;
      }
    },
  };
};

export const town = {
  snuffer: { rig: snuffer, shell: [PAL.rust, PAL.brass] },
  clinker: { rig: clinker, shell: [PAL.smoke, PAL.coal] },
} satisfies Record<string, Look>;
