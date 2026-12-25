/** The nine that come for you in ordinary weather. Metres, facing +Z, waterline at y = 0. */
import { CREAM, INK, NAVY } from '../kit';
import { blob, box, frill, lathe, limb, place, rough, sheet, type V3 } from './build';
import * as THREE from 'three';
import type { Species } from './species';

const TAU = Math.PI * 2;
const around = (n: number, f: (sin: number, cos: number, i: number, a: number) => void, from = 0, span = TAU): void => {
  for (let i = 0; i < n; i++) { const a = from + (i / n) * span; f(Math.sin(a), Math.cos(a), i, a); }
};
const cone = (at: V3, r: number, h: number, sides = 4, rotation?: V3) => place(new THREE.ConeGeometry(r, h, sides), at, rotation);
const disc = (at: V3, r: number, sides = 9, rotation?: V3) => place(new THREE.CircleGeometry(r, sides), at, rotation);

const lampwisp: Species = {
  r: 1.1, ride: 0.4, mark: 0.9,
  build(b) {
    const paper: [number, number][] = [[0.5, -0.86], [0.88, -0.55], [0.8, -0.47], [1.08, -0.1], [0.98, 0], [1.08, 0.1], [0.8, 0.47], [0.88, 0.55], [0.5, 0.86]];
    b.body('root', lathe(paper, 8), (p) => (Math.abs(p.y) < 0.1 || Math.abs(Math.abs(p.y) - 0.51) < 0.06 ? '#8a4a24' : '#b36a34'));
    b.bone('shine', 'root', 0, 0, 0);
    b.glow('shine', place(lathe(paper, 8), [0, 0, 0], [0, 0, 0], [1.03, 1.02, 1.03]), (p) => (Math.abs(p.y) < 0.1 || Math.abs(Math.abs(p.y) - 0.51) < 0.06 ? '#e07b28' : Math.abs(p.y) > 0.5 ? '#f0983a' : '#ffc65c'));
    for (const s of [-1, 1]) b.body('root', lathe([[0, s * 1.02], [0.5, s * 1.0], [0.58, s * 0.82], [0, s * 0.8]], 8), '#3a2e4f');
    // A crook on top, like the hook it was stolen from.
    b.bone('crook', 'root', 0, 1, 0);
    b.body('crook', limb([0, 1, 0], [0, 1.45, -0.1], 0.09, 0.07), '#3a2e4f');
    b.body('crook', limb([0, 1.45, -0.1], [0, 1.72, 0.2], 0.07, 0.06), '#3a2e4f');
    b.body('crook', limb([0, 1.72, 0.2], [0, 1.6, 0.52], 0.06, 0.05), '#3a2e4f');
    for (const [n, s] of [['finL', 1], ['finR', -1]] as const) {
      b.bone(n, 'root', s * 0.95, 0.1, -0.1);
      const fin = sheet([[0, -0.3], [0.75, -0.75], [0.85, -0.25], [1.3, -0.15], [1.05, 0.25], [1.35, 0.75], [0.7, 0.62], [0, 0.35]]);
      b.body(n, place(fin, [s * 0.95, 0.1, -0.1], [0, s > 0 ? 0.45 : Math.PI - 0.45, 0]), '#5a3566');
      for (const [x, y] of [[0.8, -0.65], [1.2, -0.12], [1.2, 0.66]] as const) b.body(n, limb([s * 0.95, 0.1, -0.1], [s * (0.95 + x * 0.9), 0.1 + y, -0.1 - x * 0.43], 0.05, 0.03, 4), '#c9772a');
    }
    b.bone('tail', 'root', 0, 0.2, -0.95);
    b.body('tail', place(sheet([[0, -0.25], [0.6, -0.6], [0.75, 0], [1.15, 0.7], [0.5, 0.6], [0, 0.3]]), [0, 0.2, -0.95], [0, Math.PI / 2, 0]), '#5a3566');
    around(4, (s, c, i) => {
      const n = b.bone(`leg${i}`, 'root', s * 0.36, -0.95, c * 0.36);
      b.body(n, limb([s * 0.36, -0.9, c * 0.36], [s * 0.42, -1.45, c * 0.42], 0.045, 0.045, 4), '#3a2e4f');
      b.body(n, blob([s * 0.42, -1.48, c * 0.42], [0.11, 0.1, 0.11], 0), '#c9772a');
      b.body(n, lathe([[0.07, -1.5], [0.17, -1.95]], 5).translate(s * 0.42, 0, c * 0.42), '#ac0029');
    }, Math.PI / 4);
    b.bone('iris', 'root', 0, 0.12, 1.12);
    b.glow('iris', disc([0, 0.12, 1.12], 0.8, 12), '#fff3c9');
    b.bone('spark', 'root', 0, 0.12, 1.3);
    b.glow('spark', blob([0, 0.12, 1.3], [0.2, 0.2, 0.2], 1), '#ffffff');
    b.face('face', 'root', [0, 0.14, 1.15], { size: 0.62, gap: 0.4, yaw: 0.36, back: 0.16, idle: 'plead', mouth: 'm-w', angry: 'm-open', mouthSize: 0.6, mouthY: 0.42 });
    b.hat = { bone: 'root', at: [0, 1, 0], size: 0.62 };
  },
  pose(rig, e, p) {
    rig.group.position.y += Math.sin(p.t * 1.7) * 0.16;
    const flap = Math.sin(p.s * 5) * 0.22;
    rig.turn('finL', p.wind * 0.3, -flap - p.wind * 0.9, p.wind * 0.6 + p.droop * -0.6);
    rig.turn('finR', p.wind * 0.3, flap + p.wind * 0.9, -p.wind * 0.6 + p.droop * 0.6);
    rig.turn('tail', 0, Math.sin(p.s * 3) * 0.35);
    rig.turn('crook', p.twitch(3) * 0.2);
    for (let i = 0; i < 4; i++) rig.turn(`leg${i}`, Math.sin(p.s * 2.4 + i) * 0.16 + p.wind * 0.5 - p.hit * 0.9, 0, Math.cos(p.s * 2 + i * 2) * 0.14);
    // The whole glow drains into one point between its eyes.
    const lit = p.wind > 0 || p.droop > 0.55 || e.state === 'dying';
    rig.size('shine', lit ? 0.9 : 1);
    rig.size('iris', p.wind > 0 ? 1.25 - p.wind * 1.1 : 0);
    rig.size('spark', p.wind > 0 ? 0.4 + p.wind * 0.9 : p.hit > 0.3 ? 1.3 * p.hit : 0);
    rig.group.rotation.x += p.wind * -0.25 + p.hit * 0.45 + p.droop * 0.25;
    rig.group.rotation.z += p.twitch(1) * 0.1;
  },
};

const buoyling: Species = {
  r: 1.1, ride: -1, mark: 1.35,
  build(b) {
    b.body('root', lathe([[0.7, -0.6], [1.12, -0.15], [1.18, 0.25], [0.98, 0.5]], 9), (p) => (p.y > 0.2 ? CREAM : '#c4321f'));
    b.body('root', disc([0, 0.4, 0], 1, 9, [-Math.PI / 2, 0, 0]), '#3a0b14');
    b.body('root', place(sheet([[-0.35, -0.5], [-0.42, 0.4], [-0.18, 0.75], [0.18, 0.75], [0.42, 0.4], [0.35, -0.5]]), [0, 0.5, 0.3], [Math.PI / 2 - 0.1, 0, 0]), '#f6856a');
    around(11, (s, c, i) => b.body('root', cone([s * 0.86, 0.66, c * 0.86], 0.17, 0.5 + (i % 2) * 0.12, 4), CREAM));
    b.bone('top', 'root', 0, 0.5, -0.85);
    b.body('top', lathe([[1.06, 0.4], [1.04, 0.72], [0.8, 0.95], [0.62, 1.35], [0.46, 1.75], [0.32, 2.05], [0, 2.05]], 9), (p) => (p.y < 0.7 ? '#8f1f1b' : p.y > 1.4 && p.y < 1.7 ? CREAM : '#d8452e'));
    b.body('top', disc([0, 0.55, 0], 1, 9, [Math.PI / 2, 0, 0]), '#3a0b14');
    around(9, (s, c, i) => b.body('top', cone([s * 0.84, 0.32, c * 0.84], 0.17, 0.5 + (i % 2) * 0.14, 4, [Math.PI, 0, 0]), CREAM), 0.2);
    // The lamp, which is not a lamp.
    b.bone('lamp', 'top', 0, 2.3, 0);
    b.glow('lamp', blob([0, 2.32, 0], [0.27, 0.27, 0.27], 1), '#ffe9b8');
    b.glow('lamp', disc([0, 2.34, 0.265], 0.14, 7), INK);
    around(4, (s, c) => b.body('top', limb([s * 0.3, 2.02, c * 0.3], [s * 0.26, 2.62, c * 0.26], 0.04, 0.04, 4), '#5b1819'), Math.PI / 4);
    b.body('top', cone([0, 2.76, 0], 0.4, 0.3, 7), '#5b1819');
    b.face('face', 'top', [0, 1.14, 0.75], { size: 0.56, gap: 0.33, yaw: 0.45, back: 0.13, pitch: -0.4, idle: 'shut' });
    b.hat = { bone: 'top', at: [0, 2.7, 0], size: 0.6 };
  },
  pose(rig, e, p) {
    const hunting = e.state === 'chase', open = p.wind * 1.15 + p.hit * 0.15 + (hunting ? 0.16 + p.twitch(2) * 0.08 : 0) + p.droop * 0.3;
    rig.turn('top', -open, 0, p.twitch(1) * (hunting ? 0.12 : 0.03));
    if (p.wind > 0) rig.turn('top', -open + Math.sin(p.s * 40) * 0.05 * p.wind, 0, 0);
    rig.turn('lamp', 0, p.look);
    rig.group.rotation.x += -p.wind * 0.35 + p.hit * 0.55 + p.droop * 0.15;
    if (e.state === 'attack') rig.group.position.y += Math.sin(p.k * Math.PI) * 1.3;
    if (e.state === 'roam') { rig.express(null); rig.turn('lamp', 0, 0.8); }
  },
};

const bellmaw: Species = {
  r: 1.4, ride: 1, mark: 1.5,
  build(b) {
    b.bone('dome', 'root', 0, 0.3, 0);
    const glass: [number, number][] = [[1.42, 0.35], [1.52, 0.9], [1.4, 1.6], [1.02, 2.2], [0.45, 2.55], [0, 2.62]];
    b.glass('dome', lathe(glass, 9), '#aef0e6');
    // Highlights drawn as shapes, the way a cartoon does glass.
    b.glow('dome', place(sheet([[0, 0], [0.2, 0], [0.16, 0.7], [0.02, 0.6]]), [0.72, 1.2, 1.26], [-0.12, 0.5, 0.12]), '#f2fffb');
    b.glow('dome', place(sheet([[0, 0], [0.12, 0], [0.1, 0.3], [0.01, 0.26]]), [1.05, 1.15, 1.02], [-0.12, 0.75, 0.12]), '#f2fffb');
    b.body('dome', lathe([[1.5, 0.28], [1.6, 0.42], [1.5, 0.56]], 9), '#2f6f7a');
    b.body('dome', lathe([[0.42, 2.5], [0.34, 2.75], [0.16, 2.8], [0.2, 3.02], [0, 3.12]], 7), '#274b5a');
    b.bone('skirt', 'root', 0, 0.35, 0);
    b.body('skirt', frill(1.5, 0.4, 1.95, 0.12, 9, 0.35), '#3f93a0');
    b.body('skirt', frill(1.35, 0.42, 1.7, 0.02, 9, 0.3), '#274b5a');
    b.bone('clapper', 'dome', 0, 2.5, 0);
    b.body('clapper', limb([0, 2.5, 0], [0, 1.4, 0], 0.09, 0.13), '#14202e');
    b.body('clapper', blob([0, 1.15, 0], [0.86, 0.8, 0.84], 1), '#14202e');
    b.face('face', 'clapper', [0, 1.42, 0.92], { size: 0.8, gap: 0.42, yaw: 0.36, back: 0.08, pitch: -0.3, idle: 'plead', mouth: 'm-smile', angry: 'm-open', mouthSize: 0.66, mouthY: 0.5, mouthZ: 0.1 });
    b.hat = { bone: 'dome', at: [0, 2.95, 0], size: 0.7 };
  },
  pose(rig, e, p) {
    const breathe = Math.sin(p.s * 2.2) * 0.04;
    let swell = 1 + breathe, swing = Math.sin(p.s * 2.2) * 0.22;
    if (e.state === 'windup') {
      // Three tolls, each bigger. The clapper strikes at the start of each.
      const toll = Math.min(2, Math.floor(p.k * 3)), since = p.k * 3 - toll;
      swell = 1.08 + toll * 0.16 + Math.exp(-since * 5) * 0.2;
      swing = Math.cos(since * Math.PI * 2) * (0.4 + toll * 0.04) * (toll % 2 ? -1 : 1);
    }
    if (e.state === 'dying') { swell = 1.55 + p.k * 0.8; rig.group.rotation.z = 0; }
    rig.size('dome', swell, swell * (e.state === 'windup' ? 1.02 : 1), swell);
    rig.turn('clapper', 0, 0, swing);
    rig.turn('face', 0, p.look * 0.5);
    rig.size('skirt', swell, 1 - breathe * 4, swell);
    rig.turn('skirt', 0, Math.sin(p.s * 1.1) * 0.2);
  },
};

const slatejaw: Species = {
  r: 2, ride: 0.25, mark: 2.3,
  build(b) {
    const slate = (p: THREE.Vector3, n: THREE.Vector3) => (n.y > 0.55 ? (p.x + p.z > 0.4 ? '#8b8f3a' : '#9a9a9c') : n.y < -0.4 ? '#474b57' : p.y > 1.9 ? '#7d828c' : '#686d7a');
    b.bone('slab', 'root', 0, 1.3, -0.4);
    b.body('slab', rough(place(lathe([[0, 1.25], [1.55, 1.3], [2.15, 1.75], [1.9, 2.25], [1.2, 2.55], [0, 2.6]], 8), [0, 0, 0], [0.08, 0.2, 0.05], [1.12, 1, 0.92]), 0.3, 4), slate);
    b.bone('jaw', 'root', 0, 1.1, -0.9);
    b.body('jaw', rough(lathe([[0, 0.55], [1.2, 0.62], [1.75, 0.95], [1.6, 1.15], [0, 1.15]], 8), 0.2, 8), (_, n) => (n.y > 0.5 ? '#3a0b14' : '#565b68'));
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.3, s = Math.sin(a), c = Math.cos(a);
      b.body('jaw', cone([s * 1.55, 1.25, c * 1.5], 0.17, 0.42 + (i & 1) * 0.14, 4), CREAM);
    }
    b.body('slab', blob([0, 1.72, 1.45], [0.95, 0.72, 0.62], 1), '#2f323d');
    b.face('face', 'slab', [0, 1.72, 2.12], { size: 1.35, gap: 0, one: true, idle: 'focused' });
    // Its brow, and the garden it doesn't know about.
    b.body('slab', rough(box([0, 2.42, 1.72], [2, 0.34, 0.75], [0.25, 0, 0.06]), 0.16, 3), slate);
    b.body('slab', limb([-1.1, 2.4, -0.2], [-1.3, 3.2, -0.3], 0.16, 0.12), '#f6856a');
    b.body('slab', limb([-1.25, 2.9, -0.27], [-1.75, 3.45, -0.1], 0.12, 0.08), '#f6856a');
    b.body('slab', limb([-1.28, 3, -0.28], [-1.05, 3.6, -0.5], 0.12, 0.08), '#f6856a');
    b.body('slab', limb([-0.75, 2.4, -0.95], [-0.8, 2.95, -1], 0.22, 0.27, 6), '#e69d00');
    b.body('slab', limb([-0.35, 2.4, -1.15], [-0.35, 2.78, -1.2], 0.17, 0.21, 6), '#e69d00');
    b.body('slab', lathe([[0.46, 2.35], [0.42, 2.7], [0.38, 3.05], [0.34, 3.4], [0.31, 3.7]], 7).translate(0.75, 0, -0.5), (p) => (Math.floor((p.y - 2.35) / 0.35) % 2 ? CREAM : '#c0102c'));
    b.body('slab', lathe([[0, 3.68], [0.5, 3.7], [0.5, 3.8], [0, 3.82]], 7).translate(0.75, 0, -0.5), NAVY);
    b.glow('slab', lathe([[0.23, 3.8], [0.23, 4.1]], 6).translate(0.75, 0, -0.5), '#ffdf8a');
    b.body('slab', cone([0.75, 4.28, -0.5], 0.38, 0.36, 7), NAVY);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const z = 0.75 - i * 0.9, n = b.bone(`leg${s}${i}`, 'root', s * 1.5, 1.4, z), out = s * (3 - Math.abs(i - 1) * 0.25), zz = z + (1 - i) * 0.7;
      b.body(n, limb([s * 1.4, 1.35, z], [out * 0.88, 2.05, zz * 0.9], 0.24, 0.19), '#e45b3c');
      b.body(n, limb([out * 0.88, 2.05, zz * 0.9], [out * 1.08, -0.6, zz * 1.15], 0.21, 0.08), '#b8402a');
      b.body(n, blob([out * 0.88, 2.07, zz * 0.9], [0.27, 0.25, 0.27], 0), '#e45b3c');
    }
    b.hat = { bone: 'slab', at: [-0.3, 2.6, 0.55], size: 0.8 };
  },
  pose(rig, e, p) {
    const moving = Math.hypot(e.vx, e.vz) > 0.4 && !p.wind;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const step = moving ? Math.sin(p.s * 7 + i * 2.1 + (s > 0 ? Math.PI : 0)) : p.twitch(i + s * 5) * 0.25;
      rig.turn(`leg${s}${i}`, 0, step * 0.22, s * (Math.max(0, step) * 0.22 + p.wind * -0.22 + p.droop * 0.12));
    }
    rig.group.position.y += p.wind * 0.55 - p.droop * 0.35 - p.hit * 0.3;
    rig.turn('slab', -p.wind * 0.3 - p.hit * 0.12 + p.droop * 0.12, p.wind ? Math.sin(p.s * 50) * 0.02 * p.wind : p.twitch(7) * 0.05);
    rig.turn('jaw', p.wind * 0.35 + p.hit * 0.1 + p.droop * 0.15);
    rig.turn('face', 0, p.wind ? 0 : p.look * 0.35);
    // Recoil.
    rig.shift('slab', 0, 0, p.hit * -0.6);
    // The eye strains out of its socket.
    rig.shift('face', 0, 0, p.wind * 0.18);
  },
};

const THREAD = 6;
const stitcher: Species = {
  r: 1.2, ride: 0.8, mark: 1,
  build(b) {
    const skin = (p: THREE.Vector3, n: THREE.Vector3) => (n.y > 0.6 ? '#8da0ae' : n.y < -0.3 ? '#8a5a68' : p.y > 0.4 ? '#c7d3da' : '#e6edf0');
    b.bone('head', 'root', 0, 0.5, 0.6);
    b.body('head', limb([0, 0.55, 1.6], [0, 0.6, 4.1], 0.24, 0.03, 5), '#e9f1f4');
    b.body('head', limb([0, 0.5, 0.5], [0, 0.55, 1.75], 0.78, 0.24, 7), skin);
    b.bone('mid', 'root', 0, 0.5, 0.6);
    b.body('mid', limb([0, 0.45, -1], [0, 0.5, 0.55], 0.64, 0.78, 7), skin);
    b.bone('tail', 'mid', 0, 0.45, -1);
    b.body('tail', limb([0, 0.55, -2.5], [0, 0.45, -0.95], 0.18, 0.64, 7), skin);
    // The needle's eye, and what goes through it.
    b.body('tail', place(new THREE.TorusGeometry(0.42, 0.11, 5, 9), [0, 0.75, -2.95], [0, Math.PI / 2, 0], [1, 1, 1.35]), '#c7d3da');
    for (const [n, z, h] of [['head', 0.75, 0.85], ['mid', 0.05, 1.6], ['mid', -0.65, 1.3], ['tail', -1.35, 0.7]] as const)
      b.body(n, place(sheet([[-0.35, 0], [0.4, 0], [-0.45, h]]), [0, 1.1 - (n === 'tail' ? 0.12 : 0), z], [0, -Math.PI / 2, 0]), '#4f6474');
    for (const s of [-1, 1]) for (const [n, z, w] of [['mid', 0.2, 0.76], ['mid', -0.45, 0.72], ['tail', -1.3, 0.58]] as const) for (const r of [-0.6, 0.6])
      b.glow(n, box([s * w, 0.55, z], [0.05, 0.5, 0.09], [r, 0, 0]), '#e0123c');
    b.face('face', 'head', [0, 0.92, 0.95], { size: 0.92, gap: 0.54, yaw: 0.95, back: 0, pitch: -0.42, idle: 'blank' });
    b.bone('thread0', 'tail', 0, 0.75, -2.95);
    for (let i = 0; i < THREAD; i++) {
      const z = -2.95 - i * 0.75;
      if (i) b.bone(`thread${i}`, `thread${i - 1}`, 0, 0.75, z);
      b.glow(`thread${i}`, limb([0, 0.75, z], [0, 0.75, z - 0.78], 0.075, 0.075, 4), '#e0123c');
    }
    b.glow('thread0', blob([0, 0.75, -2.95], [0.14, 0.2, 0.14], 0), '#ff0031');
    b.hat = { bone: 'head', at: [0, 1.05, 0.55], size: 0.55 };
  },
  pose(rig, e, p) {
    const speed = e.state === 'attack' ? 0.25 : 1, wave = (i: number) => Math.sin(p.s * 6 - i * 0.9) * 0.22 * speed * (1 - p.wind * 0.9);
    rig.turn('head', -p.wind * 0.15, wave(0) * 0.7, 0);
    rig.turn('mid', 0, -wave(1), 0);
    rig.turn('tail', p.wind * -0.5, wave(2) * 1.6, 0);
    // The thread sags and trails, and snaps straight as it takes aim.
    const taut = Math.max(p.wind, p.hit);
    for (let i = 0; i < THREAD; i++) rig.turn(`thread${i}`, (i ? 0.06 : -0.28) * (1 - taut), Math.sin(p.s * 4 - i * 0.8) * 0.3 * (1 - taut), 0);
    rig.group.rotation.x += -p.wind * 0.34 + p.hit * 0.08;
    rig.group.position.y += p.wind * 0.35 + p.hit * 0.15 - p.droop * 0.3;
    rig.group.rotation.z += p.droop * 0.5;
    const back = p.wind * -0.9;
    rig.group.position.x += Math.sin(e.heading) * back;
    rig.group.position.z += Math.cos(e.heading) * back;
  },
};

const hullmite: Species = {
  r: 0.6, ride: 1, mark: 0.75,
  build(b) {
    b.bone('shell', 'root', 0, 0.35, 0);
    b.body('shell', blob([0, 0.4, 0.2], [0.55, 0.44, 0.5], 1), '#1d1a26');
    b.body('shell', blob([0, 0.45, -0.2], [0.68, 0.48, 0.46], 1), '#2b2636');
    b.body('shell', blob([0, 0.36, -0.6], [0.52, 0.36, 0.4], 1), '#1d1a26');
    for (const [z, h] of [[0.05, 0.95], [-0.35, 0.96], [-0.72, 0.74]] as const) b.body('shell', cone([0, h, z], 0.1, 0.3, 4, [-0.5, 0, 0]), '#4a3f5e');
    for (const s of [-1, 1]) {
      const n = b.bone(`feeler${s}`, 'shell', s * 0.2, 0.7, 0.5);
      b.body(n, limb([s * 0.2, 0.7, 0.5], [s * 0.5, 1.15, 0.85], 0.04, 0.03, 4), '#2b2636');
      b.body(n, blob([s * 0.5, 1.17, 0.87], [0.08, 0.08, 0.08], 0), '#e23b3b');
      for (let i = 0; i < 3; i++) {
        const z = 0.35 - i * 0.42, m = b.bone(`arm${s}${i}`, 'shell', s * 0.45, 0.35, z), x = s * 1.02, zz = z + (1 - i) * 0.25 + 0.08;
        b.body(m, limb([s * 0.4, 0.35, z], [s * 0.82, 0.52, zz * 0.95], 0.09, 0.08), '#1d1a26');
        // Mittens. Somebody's.
        b.body(m, blob([x, 0.42, zz], [0.2, 0.13, 0.23], 1), '#e6b598');
        b.body(m, limb([x - s * 0.08, 0.44, zz + 0.05], [x - s * 0.2, 0.48, zz + 0.27], 0.075, 0.06), '#e6b598');
        b.body(m, limb([s * 0.78, 0.5, zz * 0.95], [s * 0.9, 0.46, zz], 0.12, 0.13, 6), CREAM);
      }
    }
    b.face('face', 'shell', [0, 0.52, 0.7], { size: 0.32, gap: 0.2, yaw: 0.35, back: 0.05, pitch: -0.15, idle: 'plead', mouth: 'm-human', mouthSize: 0.52, mouthY: 0.27, mouthZ: 0.04 });
    b.hat = { bone: 'shell', at: [0, 0.85, 0.1], size: 0.4 };
  },
  pose(rig, e, p) {
    const on = e.state === 'attached';
    for (const s of [-1, 1]) {
      rig.turn(`feeler${s}`, p.twitch(s + 2) * 0.4, p.twitch(s + 7) * 0.4);
      for (let i = 0; i < 3; i++) {
        const row = Math.sin(p.s * 11 + i * 1.9 + (s > 0 ? 1.6 : 0));
        // Aboard, the front pairs drum on the planks.
        rig.turn(`arm${s}${i}`, 0, row * (on ? 0.2 : 0.55), s * (on ? 0.25 + Math.max(0, row) * 0.8 : row * 0.3 + 0.1));
      }
    }
    if (on) {
      rig.turn('shell', 0.35 + Math.abs(Math.sin(p.s * 9)) * 0.25);
      rig.size('shell', 1, 1 + Math.sin(p.s * 18) * 0.05);
    } else rig.turn('shell', p.wind * -0.5 + Math.sin(p.s * 9) * 0.06);
  },
};

const tarpot: Species = {
  r: 1.6, ride: 0.9, mark: 1.9,
  build(b) {
    const planks = (p: THREE.Vector3) => (Math.round((Math.atan2(p.x, p.z) / TAU) * 10) & 1 ? '#7d4a24' : '#92592c');
    b.bone('barrel', 'root', 0, 0.2, -0.2);
    b.body('barrel', lathe([[1.05, -0.4], [1.38, 0.25], [1.48, 0.85], [1.36, 1.5], [1.08, 2]], 10).translate(0, 0, -0.2), planks);
    for (const [r, y] of [[1.44, 0.32], [1.4, 1.42]] as const) b.body('barrel', lathe([[r, y - 0.1], [r + 0.08, y], [r, y + 0.1]], 10).translate(0, 0, -0.2), '#3d4150');
    b.glow('barrel', disc([0, 1.9, -0.2], 1.04, 10, [-Math.PI / 2, 0, 0]), '#ff9a2a');
    around(5, (s, c, i) => {
      const drop = 0.35 + ((i * 7) % 4) * 0.2;
      b.body('barrel', limb([s * 1.12, 1.98, c * 1.12 - 0.2], [s * 1.46, 1.75 - drop, c * 1.46 - 0.2], 0.2, 0.15, 5), INK);
      b.body('barrel', blob([s * 1.47, 1.72 - drop, c * 1.47 - 0.2], [0.2, 0.26, 0.2], 0), INK);
    }, 0.5);
    around(7, (s, c, i) => {
      const y = 0.45 + ((i * 5) % 7) * 0.13, r = 0.14 + (i % 3) * 0.05;
      b.body('barrel', place(new THREE.CylinderGeometry(r * 0.45, r, r * 1.3, 6), [s * 1.5, y, c * 1.5 - 0.2], [Math.PI / 2, Math.atan2(s, c), 0]), i % 2 ? CREAM : '#c9b8a4');
    }, 1.1);
    b.bone('lid', 'barrel', 0, 2, -0.2);
    b.body('lid', lathe([[1.16, 1.96], [1.2, 2.14], [0.95, 2.26], [0, 2.3]], 10).translate(0, 0, -0.2), (p) => (p.y > 2.16 ? '#92592c' : '#3d4150'));
    b.body('lid', limb([0, 2.25, -0.2], [0, 2.5, -0.2], 0.16, 0.24, 6), '#3d4150');
    b.bone('head', 'root', 0, 0.55, 1);
    b.body('head', limb([0, 0.3, 0.9], [0, 0.85, 1.75], 0.4, 0.34, 6), '#6f8a5c');
    b.body('head', blob([0, 1.1, 1.95], [0.8, 0.68, 0.74], 1), '#7f9a66');
    b.body('head', cone([0, 0.92, 2.72], 0.3, 0.46, 5, [Math.PI / 2 + 0.35, 0, 0]), '#e69d00');
    b.face('face', 'head', [0, 1.4, 2.56], { size: 0.72, gap: 0.45, yaw: 0.55, back: 0.18, pitch: -0.35, idle: 'sleepy' });
    for (const s of [-1, 1]) for (const [n, z, l] of [['front', 0.75, 1.25], ['back', -0.95, 0.95]] as const) {
      const bone = b.bone(`${n}${s}`, 'root', s * 1.1, 0.15, z);
      b.body(bone, blob([s * (1.1 + l * 0.55), 0.12, z + 0.1], [l * 0.75, 0.14, 0.42], 1, [0, s * -0.35, 0]), '#6f8a5c');
    }
    b.body('root', cone([0, 0.25, -1.85], 0.24, 0.8, 5, [-Math.PI / 2 + 0.4, 0, 0]), '#6f8a5c');
    b.hat = { bone: 'lid', at: [0, 2.35, -0.2], size: 0.75 };
  },
  pose(rig, _e, p) {
    for (const s of [-1, 1]) {
      const row = Math.sin(p.s * 3.4 + (s > 0 ? 0.5 : 0));
      rig.turn(`front${s}`, 0, s * row * 0.45, s * (0.25 + row * 0.25 + p.wind * 0.5));
      rig.turn(`back${s}`, 0, -s * row * 0.35, s * (0.1 - row * 0.2));
    }
    // Lid: a mutter at rest, frantic in the windup, off in the shot.
    const rattle = Math.floor(p.s * 12) % 2 ? 1 : -1;
    rig.turn('lid', p.hit * -1.1, 0, rattle * (p.wind * 0.22 + (p.twitch(4) > 0.75 ? 0.05 : 0)));
    rig.shift('lid', 0, p.wind * (0.18 + (rattle > 0 ? 0.16 : 0)) + p.hit * 0.9, p.hit * -0.5);
    rig.size('barrel', 1 + p.wind * 0.12 - p.hit * 0.1, 1 - p.wind * 0.16 + p.hit * 0.18, 1 + p.wind * 0.12 - p.hit * 0.1);
    rig.turn('barrel', -p.wind * 0.12 + p.hit * 0.2, 0, p.twitch(1) * 0.03);
    rig.turn('head', p.droop * 0.35 - p.hit * 0.3, p.wind ? 0 : p.look * 0.5);
    rig.shift('head', 0, 0, -p.wind * 0.55 + p.hit * 0.2);
  },
};

/** Hull stations, bow last: z, half width, gunwale height. */
const HULL: readonly (readonly [number, number, number])[] = [[-2.9, 0.95, 1.35], [-1.6, 1.3, 1.15], [0, 1.4, 1.1], [1.5, 1.1, 1.3], [2.6, 0.5, 1.65], [3.3, 0.04, 2]];
function hullShape(): THREE.BufferGeometry {
  const v: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < HULL.length; i++) {
    const [z1, w1, h1] = HULL[i]!, [z2, w2, h2] = HULL[i + 1]!;
    for (const s of [-1, 1]) {
      quad([s * w1, h1, z1], [s * w1 * 0.92, h1 * 0.5, z1], [s * w2 * 0.92, h2 * 0.5, z2], [s * w2, h2, z2]);
      quad([s * w1 * 0.92, h1 * 0.5, z1], [s * w1 * 0.6, -0.7, z1], [s * w2 * 0.6, -0.7, z2], [s * w2 * 0.92, h2 * 0.5, z2]);
      quad([s * w1 * 0.95, 0.75, z1], [0, 0.75, z1], [0, 0.75, z2], [s * w2 * 0.95, 0.75, z2]);
    }
  }
  const [z, w, h] = HULL[0]!;
  quad([-w, h, z], [w, h, z], [w * 0.6, -0.7, z], [-w * 0.6, -0.7, z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}
const trawler: Species = {
  r: 2.4, ride: 1, mark: 2.7,
  build(b) {
    b.body('root', hullShape(), (p) => (p.y > 0.74 && p.y < 0.76 ? '#6d7c88' : p.y < 0.45 ? '#7f909c' : '#dfe8ea'));
    // A bow that grins.
    for (const s of [-1, 1]) {
      b.decal('body', 'root', 'm-jaws', [s * 0.72, 0.98, 2.35], 2.1, 1, s * 1.05, 0, 0, s < 0);
      for (const [z, w] of [[-1.9, 1.24], [-0.6, 1.4]] as const) b.body('root', place(sheet([[-0.3, -0.2], [0.05, -0.32], [0.34, 0.02], [0.1, 0.3], [-0.22, 0.2]]), [s * w, 0.75, z], [0, (s * Math.PI) / 2, 0]), NAVY);
    }
    b.body('root', box([0, 1.75, -1.7], [1.5, 1.9, 1.3]), (_, n) => (n.y > 0.5 ? '#8fa0aa' : '#cdd9dc'));
    b.body('root', box([0.08, 2.78, -1.62], [1.9, 0.18, 1.7], [0, 0, -0.07]), '#8fa0aa');
    for (const [at, size] of [[[0, 2.1, -1.04], [1.05, 0.6, 0.05]], [[0.76, 2.1, -1.7], [0.05, 0.6, 0.8]], [[-0.76, 2.1, -1.7], [0.05, 0.6, 0.8]]] as [V3, V3][]) b.body('root', box(at, size), INK);
    b.body('root', limb([0, 2.6, -2.2], [0.12, 5.2, -2.3], 0.1, 0.06), '#a9b8bf');
    b.body('root', limb([-0.8, 4.1, -2.25], [0.95, 4.3, -2.25], 0.05, 0.05, 4), '#a9b8bf');
    b.bone('rag', 'root', 0.05, 4.2, -2.25);
    b.body('rag', place(sheet([[-0.75, 0], [0.85, 0.12], [0.7, -0.9], [0.45, -0.55], [0.2, -1.4], [-0.1, -0.8], [-0.4, -1.25], [-0.62, -0.6]]), [0.05, 4.18, -2.25]), '#b9c6ca');
    // A lamp just like yours, held out over the bow.
    b.body('root', limb([0, 1.5, 2.3], [0, 3, 2.5], 0.07, 0.06), '#a9b8bf');
    b.body('root', limb([0, 3, 2.5], [0, 2.95, 3.3], 0.06, 0.05), '#a9b8bf');
    b.bone('lamp', 'root', 0, 2.92, 3.25);
    b.glow('lamp', lathe([[0.14, 2.2], [0.25, 2.35], [0.25, 2.65], [0.14, 2.78]], 6).translate(0, 0, 3.25), '#ffe2ae');
    b.body('lamp', cone([0, 2.88, 3.25], 0.3, 0.24, 6), NAVY);
    // The captain, who looks like you from here.
    b.bone('captain', 'root', 0, 0.75, 0.3);
    b.body('captain', limb([0, 0.75, 0.3], [0, 1.65, 0.3], 0.36, 0.24, 6), NAVY);
    b.bone('head', 'captain', 0, 1.6, 0.3);
    b.body('head', blob([0, 2.12, 0.3], [0.72, 0.62, 0.6], 1), NAVY);
    for (const s of [-1, 1]) {
      const arm = b.bone(`arm${s}`, 'captain', s * 0.25, 1.45, 0.3);
      b.body(arm, limb([s * 0.25, 1.45, 0.3], [s * 0.5, 1.05, 0.75], 0.09, 0.08), NAVY);
      for (const [kind, g] of [
        ['cat', cone([s * 0.44, 2.78, 0.3], 0.27, 0.72, 4, [0, 0, s * -0.22])],
        ['dog', blob([s * 0.72, 2.3, 0.25], [0.17, 0.5, 0.26], 1, [0, 0, s * 0.3])],
        ['frog', blob([s * 0.38, 2.68, 0.35], [0.27, 0.27, 0.27], 1)],
      ] as const) {
        if (s < 0) b.bone(kind, 'head', 0, 2.3, 0.3);
        b.body(kind, g, NAVY);
      }
    }
    b.face('face', 'head', [0, 2.05, 0.95], { size: 0.5, gap: 0.32, yaw: 0.3, back: 0.08, pitch: -0.15, idle: 'blank', mouth: 'm-human', mouthSize: 0.72, mouthY: 0.3, mouthZ: -0.02 });
    b.hat = { bone: 'head', at: [0, 2.7, 0.3], size: 0.6 };
  },
  pose(rig, _e, p) {
    for (const k of ['cat', 'dog', 'frog'] as const) rig.size(k, k === p.captain ? 1 : 0);
    rig.group.rotation.x += -p.wind * 0.3 + p.hit * 0.16;
    rig.group.rotation.z += p.twitch(1) * 0.05 + p.droop * 0.12;
    rig.turn('rag', Math.sin(p.s * 2) * 0.2 - p.hit * 0.6, Math.sin(p.s * 1.3) * 0.15);
    rig.turn('lamp', Math.sin(p.s * 2.1) * 0.2, 0, Math.cos(p.s * 1.7) * 0.2);
    // It never looks where it's going. It looks at you, and tilts its head too far.
    rig.turn('head', 0, p.look * 1.1, p.twitch(2) * 0.45 + p.wind * 0.9);
    for (const s of [-1, 1]) rig.turn(`arm${s}`, -p.wind * 2.2 + (s > 0 ? p.twitch(5) * 0.3 : 0), 0, s * p.wind * 0.4);
  },
};

const hush: Species = {
  r: 2, ride: 0.5, mark: 2,
  build(b) {
    const skin = (p: THREE.Vector3, n: THREE.Vector3) => (Math.abs(p.x) < 1.2 && n.z > 0.5 ? '#432360' : Math.abs(p.x) > 2.2 ? '#7a3f9a' : '#57307a');
    // The hood, a cowl leaning over a hole.
    b.bone('hood', 'root', 0, 0.2, -0.3);
    b.body('hood', rough(place(lathe([[1.15, 0], [1.3, 0.7], [1.22, 1.5], [0.92, 2.25], [0.42, 2.9], [0, 3.15]], 9), [0, 0, -0.25], [0.1, 0, 0]), 0.08, 5), (p, n) => (n.z > 0.7 ? '#432360' : p.y > 2.2 ? '#7a3f9a' : '#57307a'));
    const hole: [number, number][] = [[-0.85, 0.2], [-0.95, 0.9], [-0.8, 1.65], [-0.42, 2.3], [0, 2.6], [0.42, 2.3], [0.8, 1.65], [0.95, 0.9], [0.85, 0.2]];
    const rim = place(sheet(hole.map(([x, y]) => [x * 1.2, y * 1.07])), [0, -0.05, 1.26], [-0.12, 0, 0]);
    b.body('hood', rim, '#f07bd8');
    b.glow('hood', place(sheet(hole), [0, 0, 1.33], [-0.12, 0, 0]), '#07031a');
    for (const [x, y, r] of [[-0.55, 0.55, 0.05], [0.6, 0.8, 0.045], [0.12, 0.42, 0.055], [-0.3, 2, 0.05], [0.32, 1.95, 0.04], [0.02, 2.3, 0.05], [-0.65, 1.5, 0.04], [0.62, 1.55, 0.055], [-0.15, 0.85, 0.035]] as const)
      b.glow('hood', place(new THREE.CircleGeometry(r, 4), [x, y, 1.38 - y * 0.12]), x > 0 ? '#ffd9f4' : '#ffffff');
    b.face('face', 'hood', [0, 1.35, 1.24], { size: 0.85, gap: 0.42, yaw: 0, back: 0, pitch: -0.12, idle: 'shock' });
    for (const s of [-1, 1]) {
      const wing = b.bone(`wing${s}`, 'root', s * 0.9, 0.2, 0), tip = b.bone(`tip${s}`, wing, s * 2, 0.25, 0);
      const plate = (pts: V3[]) => {
        const g = new THREE.BufferGeometry(), v: number[] = [];
        for (let i = 1; i + 1 < pts.length; i++) v.push(...pts[0]!, ...pts[i]!, ...pts[i + 1]!);
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        return g;
      };
      b.body(wing, plate([[s * 0.4, 0.45, 0], [s * 0.85, 0.05, 1.5], [s * 2, 0.35, 1.05], [s * 2, 0.4, -0.7], [s * 1.2, 0.15, -1.5], [s * 0.3, 0.2, -1.7]]), skin);
      b.body(tip, plate([[s * 2, 0.38, 0.2], [s * 2, 0.35, 1.05], [s * 3.3, 0.55, 0.3], [s * 3.9, 0.95, -0.9], [s * 2.8, 0.35, -0.75], [s * 2, 0.4, -0.7]]), skin);
    }
    b.bone('tail', 'root', 0, 0.3, -1.4);
    b.body('tail', limb([0, 0.35, -1.3], [0, 0.35, -2.8], 0.22, 0.1), '#57307a');
    b.bone('tail2', 'tail', 0, 0.35, -2.8);
    b.body('tail2', limb([0, 0.35, -2.8], [0, 0.7, -4.4], 0.1, 0.02), '#7a3f9a');
    b.hat = { bone: 'hood', at: [0, 2.95, 0.05], size: 0.75 };
  },
  pose(rig, e, p) {
    const flap = Math.sin(p.s * 2.2);
    for (const s of [-1, 1]) {
      rig.turn(`wing${s}`, 0, 0, s * (0.28 + flap * 0.2 + p.wind * 0.7 - p.hit * 0.5 - p.droop * 0.2));
      rig.turn(`tip${s}`, 0, 0, s * (Math.sin(p.s * 2.2 - 0.9) * 0.4 + 0.2 + p.wind * 0.6 - p.hit * 0.7));
    }
    rig.turn('tail', p.wind * -0.5, Math.sin(p.s * 1.8) * 0.4);
    rig.turn('tail2', 0, Math.sin(p.s * 1.8 - 1) * 0.6);
    rig.turn('hood', -p.wind * 0.3 + p.hit * 0.35 + p.droop * 0.2, p.look * 0.4, p.twitch(1) * 0.08);
    // The hole stays empty until it's sure of you.
    if (e.state === 'arrive' || (e.state === 'chase' && e.t < 0.9)) rig.express(null);
    if (e.state === 'dying') {
      const pull = p.k < 0.75 ? 1 + Math.sin(p.k * 70) * 0.05 - p.k * 0.35 : Math.max(0, (1 - p.k) * 3);
      rig.group.scale.multiplyScalar(pull);
      rig.group.rotation.set(0, e.heading + p.k * p.k * 9, 0);
      for (const s of [-1, 1]) { rig.turn(`wing${s}`, 0, 0, s * p.k * 1.7); rig.turn(`tip${s}`, 0, 0, s * p.k * 1.5); }
      rig.group.position.y += p.k * 1.2;
    }
  },
};

export const SMALL = { lampwisp, buoyling, bellmaw, slatejaw, stitcher, hullmite, tarpot, trawler, hush };
