/** The four that wait at the Lift. Moves are listed at the top of sim/bosses.ts. */
import { sender } from './sender';
import * as THREE from 'three';
import type { Enemy } from '../../types';
import { CREAM, INK, NAVY, hash } from '../kit';
import type { Sign } from './atlas';
import { blob, box, frill, lathe, limb, place, rough, sheet, type Rig, type V3 } from './build';
import { clamp, type Species } from './species';

const TAU = Math.PI * 2;
const cone = (at: V3, r: number, h: number, sides = 5, rotation?: V3) => place(new THREE.ConeGeometry(r, h, sides), at, rotation);
const shaking = (e: Enemy, move: number) => (e.state === 'windup' || e.state === 'attack') && e.move === move;

const ARMS = 7;
const bellmother: Species = {
  r: 6.5, ride: 0.5, mark: 7,
  build(b) {
    b.bone('dome', 'root', 0, 1, 0);
    b.glass('dome', lathe([[6.3, 1.4], [6.75, 3.4], [6.4, 6.2], [5.2, 8.8], [3.2, 10.6], [1.5, 11.3], [0, 11.5]], 11), '#ffc4cf');
    for (const [x, y, s] of [[3.7, 6.3, 1], [4.75, 5.3, 0.55]] as const)
      b.glow('dome', place(sheet([[0, 0], [0.55, 0.05], [0.35, 2.2], [0, 1.9]]), [x, y, 5.1 - (x - 3.7) * 1.1], [-0.3, 0.62, 0.3], [s, s, 1]), '#fff3ee');
    b.body('dome', lathe([[6.4, 1], [7, 1.4], [6.5, 1.9]], 11), '#a8385c');
    // Under the glass: a dark bell, and a moon with a face, asleep.
    b.body('dome', lathe([[5.2, 1.2], [5.3, 3], [4.6, 6.2], [3.3, 8.6], [1.6, 9.9], [0, 10.2]], 10), (p) => (p.y > 7 ? '#8c3357' : p.y > 4 ? '#6d2348' : '#4a1736'));
    b.bone('moon', 'dome', 0, 5.2, 4);
    b.body('moon', blob([0, 5.2, 3.6], [3.5, 3.4, 2.1], 2), (p) => (p.z < 3.7 ? '#e8b7a6' : CREAM));
    for (const s of [-1, 1]) b.body('moon', place(new THREE.CircleGeometry(0.62, 8), [s * 2.15, 4.35, 5.42], [0.1, s * 0.55, 0], [1.2, 0.8, 1]), '#f79a92');
    b.face('face', 'moon', [0, 5.65, 5.95], { size: 1.9, gap: 1.35, yaw: 0.38, back: 0.4, idle: 'sleepy', pin: 'pin', mouth: 'm-smile', angry: 'm-open', mouthSize: 1.9, mouthY: 1.75, mouthZ: -0.12 });
    b.bone('skirt', 'root', 0, 1.2, 0);
    b.body('skirt', frill(6.6, 1.5, 8, 0.5, 14, 1), '#d65f7a');
    b.body('skirt', frill(6, 1.5, 7.2, 0, 14, 1), '#8c2b50');
    // A crown of candles; the tall one in the middle is the wick.
    b.bone('crown', 'dome', 0, 11, 0);
    b.body('crown', lathe([[2.9, 10.5], [3.1, 10.9], [2.8, 11.3], [0, 11.5]], 9), '#e69d00');
    b.bone('flames', 'crown', 0, 12.6, 0);
    const flame = (bone: string, x: number, y: number, z: number, s: number) => {
      b.glow(bone, lathe([[0, y], [0.42 * s, y + 0.4 * s], [0.3 * s, y + 0.95 * s], [0, y + 1.75 * s]], 6).translate(x, 0, z), '#ff9a2a');
      b.glow(bone, lathe([[0, y + 0.1 * s], [0.24 * s, y + 0.42 * s], [0, y + 1.1 * s]], 5).translate(x * 1.06, 0, z * 1.06 + 0.14 * s), '#fff0b8');
    };
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, x = Math.sin(a) * 2.5, z = Math.cos(a) * 2.5, h = 1.3 + ((i * 3) % 4) * 0.35;
      b.body('crown', limb([x, 11, z], [x * 1.04, 11 + h, z * 1.04], 0.36, 0.3, 6), (p) => (p.y > 11 + h * 0.6 ? '#fff6e6' : CREAM));
      b.body('crown', blob([x * 1.13, 11 + h * 0.62, z * 1.13], [0.14, 0.42, 0.14], 0), CREAM);
      flame('flames', x * 1.04, 11 + h, z * 1.04, 0.95);
    }
    b.body('crown', limb([0, 11.2, 0], [0, 14.2, 0], 0.85, 0.65, 7), CREAM);
    b.bone('wick', 'crown', 0, 14.2, 0);
    b.body('crown', limb([0, 14.1, 0], [0, 14.7, 0], 0.12, 0.1, 4), INK);
    flame('wick', 0, 14.4, 0, 2);
    for (let i = 0; i < ARMS; i++) {
      const a = ((i + 0.5) / ARMS) * TAU, s = Math.sin(a), c = Math.cos(a), at = (r: number, y: number): V3 => [s * r, y, c * r];
      const skin = (p: THREE.Vector3) => (p.x * s + p.z * c < 0 ? '#d65f7a' : '#a8385c');
      b.bone(`arm${i}`, 'root', ...(at(7.2, -0.5) as [number, number, number]));
      b.body(`arm${i}`, limb(at(7.2, -1.5), at(8.6, 2.2), 0.85, 0.68, 6), skin);
      b.bone(`elbow${i}`, `arm${i}`, ...(at(8.6, 2.2) as [number, number, number]));
      b.body(`elbow${i}`, limb(at(8.6, 2.1), at(9.1, 5), 0.68, 0.42, 6), skin);
      b.bone(`tip${i}`, `elbow${i}`, ...(at(9.1, 5) as [number, number, number]));
      b.body(`tip${i}`, limb(at(9.1, 4.9), at(8.3, 7), 0.42, 0.22, 5), skin);
      b.body(`tip${i}`, limb(at(8.3, 6.9), at(7.3, 7.1), 0.22, 0.08, 5), '#f79a92');
    }
  },
  pose(rig, e, p) {
    const inhale = shaking(e, 2), tolls = shaking(e, 1), breathe = Math.sin(p.t * 1.1) * 0.02;
    const w = p.wind, swell = 1 + breathe + (inhale ? w * 0.16 : tolls ? Math.abs(Math.sin(p.k * Math.PI * 3)) * 0.09 : w * 0.05);
    rig.size('dome', swell, 1 + (inhale ? w * 0.05 : 0) - breathe, swell);
    if (e.state === 'attack' && e.move === 2) rig.size('dome', 0.86, 1.12, 0.86);
    rig.turn('dome', p.droop * 0.14, 0, Math.sin(p.t * 0.7) * 0.03 + (tolls ? Math.sin(p.k * Math.PI * 6) * 0.13 : 0));
    rig.turn('moon', 0, p.look * 0.35);
    rig.size('skirt', swell, 1, swell);
    rig.turn('skirt', 0, p.t * 0.12);
    // Orbs: the crown flares. Inhale: every light goes in.
    const flare = shaking(e, 0) ? 1 + w * 0.9 + p.hit * 0.6 : 1, flick = 1 + Math.sin(p.s * 13) * 0.08;
    rig.size('flames', 1, inhale ? 0.12 : flare * flick, 1);
    rig.size('wick', inhale ? 0.35 : flare * 0.5 + 0.5, inhale ? 0.3 : flare * (2 - flick), inhale ? 0.35 : flare * 0.5 + 0.5);
    for (let i = 0; i < ARMS; i++) {
      const a = ((i + 0.5) / ARMS) * TAU, s = Math.sin(a), c = Math.cos(a);
      // Lean out (+) or curl in (-) along the spoke.
      const lean = (n: string, v: number) => rig.turn(n, c * v, 0, -s * v);
      const wave = Math.sin(p.t * 0.9 + i * 1.7), pull = inhale ? w : 0;
      lean(`arm${i}`, wave * 0.13 + pull * 0.45 - (tolls ? w * 0.4 : 0) + p.droop * 0.35);
      lean(`elbow${i}`, Math.sin(p.t * 0.9 + i * 1.7 - 0.8) * 0.24 + pull * 0.4 - (tolls ? w * 0.3 : 0));
      lean(`tip${i}`, Math.sin(p.t * 0.9 + i * 1.7 - 1.6) * 0.4 - pull * 0.9);
    }
  },
};

const breakwater: Species = {
  r: 5, ride: 0, mark: 5.6,
  build(b) {
    const stone = (p: THREE.Vector3, n: THREE.Vector3) => (n.y > 0.62 ? '#7d8a4a' : p.y < 1.4 ? '#7a6a72' : n.y < -0.35 ? '#9a8f92' : p.y > 5 ? '#e4dccb' : '#c9beb2');
    const rock = (bone: string, at: V3, size: V3, seed: number, turn?: V3) => b.body(bone, rough(blob(at, size, 1, turn), 0.5, seed), stone);
    b.bone('torso', 'root', 0, 1, 0);
    rock('torso', [0, 0.6, 0], [4.6, 2.6, 3.6], 1);
    rock('torso', [0.3, 3.9, 0], [3.9, 2.6, 3], 2);
    rock('torso', [-2.4, 6.4, -0.3], [2.5, 2, 2.3], 3);
    rock('torso', [2.5, 6.3, -0.3], [2.5, 2.1, 2.2], 4);
    rock('torso', [0, 6, -0.6], [2.3, 1.9, 2.2], 5);
    // A cottage on one shoulder, a nest on the other. Someone still has the light on.
    b.body('torso', box([3, 8.6, -0.5], [1.5, 1.1, 1.2], [0, 0.3, 0]), CREAM);
    b.body('torso', place(new THREE.CylinderGeometry(0.02, 1.25, 0.85, 4), [3, 9.55, -0.5], [0, 0.3 + Math.PI / 4, 0]), '#ac0029');
    b.glow('torso', place(new THREE.PlaneGeometry(0.4, 0.45), [2.98 + 0.18, 8.65, 0.13], [0, 0.3, 0]), '#ffd977');
    b.body('torso', lathe([[0, 8], [0.9, 8.1], [1.15, 8.6], [0.8, 8.55], [0, 8.3]], 8).translate(-2.9, 0, -0.4), '#6a4420');
    for (const [x, z] of [[-3.2, -0.3], [-2.65, -0.55]] as const) b.body('torso', blob([x, 8.75, z], [0.3, 0.4, 0.3], 1), '#d8eef0');
    // The neck was a lighthouse. The head still is.
    b.bone('neck', 'torso', 0, 6.8, 0.2);
    b.body('neck', lathe([[1.75, 6.6], [1.62, 7.7], [1.5, 8.8], [1.38, 9.9], [1.28, 10.8]], 9).translate(0, 0, 0.2), (p) => (p.y < 7.7 || (p.y > 8.8 && p.y < 9.9) ? '#c0102c' : CREAM));
    b.body('neck', lathe([[0, 10.75], [2.6, 10.8], [2.6, 11.15], [0, 11.2]], 9).translate(0, 0, 0.2), NAVY);
    b.bone('head', 'neck', 0, 11, 0.2);
    b.glow('head', lathe([[1.8, 11.1], [2.1, 12.3], [1.8, 13.6]], 9).translate(0, 0, 0.2), '#ffd977');
    b.face('face', 'head', [0, 12.3, 2.45], { size: 3.1, gap: 0, one: true, idle: 'focused' });
    b.bone('brow', 'head', 0, 13.6, 0.8);
    rock('brow', [0, 14.7, 0], [3.4, 1.4, 2.7], 6);
    b.body('brow', rough(box([-1.5, 13.95, 1.9], [3.2, 0.95, 1.5], [0.15, 0.1, -0.3]), 0.3, 7), stone);
    b.body('brow', rough(box([1.5, 13.95, 1.9], [3.2, 0.95, 1.5], [0.15, -0.1, 0.3]), 0.3, 8), stone);
    b.body('brow', limb([0.4, 15.6, -0.3], [0.5, 17, -0.3], 0.14, 0.1), '#3a2a1c');
    b.body('brow', cone([0.5, 17.4, -0.3], 1, 2.1, 6), '#445c36');
    for (const s of [-1, 1]) {
      b.bone(`arm${s}`, 'torso', s * 4.2, 6.4, 0);
      rock(`arm${s}`, [s * 5.1, 5.4, 0.3], [1.5, 1.9, 1.5], 10 + s);
      b.bone(`fore${s}`, `arm${s}`, s * 5.5, 4.4, 0.4);
      rock(`fore${s}`, [s * 5.9, 3.2, 1], [1.6, 1.9, 1.6], 13 + s);
      // Fists hang to the water.
      rock(`fore${s}`, [s * 6.1, 0.9, 1.7], [2.3, 1.7, 2.2], 16 + s);
      for (let i = 0; i < 3; i++) b.body(`fore${s}`, rough(blob([s * (4.8 + i * 1.25), 1.1, 3.45], [0.72, 0.85, 0.75], 1), 0.25, 20 + i), stone);
    }
  },
  pose(rig, e, p) {
    const laser = shaking(e, 0), rocks = shaking(e, 1), slam = shaking(e, 2), wade = shaking(e, 3);
    const rec = e.state === 'recover' ? e.move : -1;
    rig.turn('torso', p.droop * 0.16, 0, p.twitch(1) * 0.03);
    rig.turn('neck', 0, clamp(p.look, -0.9, 0.9));
    rig.turn('head', p.droop * 0.35 + (laser ? 0.12 : 0), 0, p.twitch(2) * 0.05);
    if (laser) { rig.turn('neck', 0, p.look * 0.4); rig.shift('brow', 0, -p.wind * 0.35, 0); if (p.wind) rig.turn('head', 0.12, Math.sin(p.s * 40) * 0.015); }
    else rig.shift('brow', 0, Math.sin(p.t * 0.8) * 0.08 + p.droop * -0.5, 0);
    for (const s of [-1, 1]) {
      let swing = p.twitch(s + 4) * 0.08, out = 0, fold = -0.1;
      if (slam) { swing = p.wind ? -2.7 * p.wind : -0.75 * p.hit; fold = -0.35 * p.wind; out = s * 0.25; }
      else if (rocks && s > 0) { swing = p.wind ? 1.1 * p.wind : -1.9 * p.hit; fold = p.wind ? -1.5 * p.wind : -0.1; }
      else if (rec === 2) swing = -0.75 * p.hit;
      else if (rec === 1 && s > 0) swing = -1.9 * p.hit;
      // Wade: arms flung wide, level with the shoulders, then brought down on the water.
      else if (wade) { swing = p.wind ? -0.35 * p.wind : 0; out = s * (p.wind ? 1.35 * p.wind : 0.25 * p.hit); fold = p.wind ? -1.3 * p.wind : -0.1; }
      rig.turn(`arm${s}`, swing, 0, out);
      rig.turn(`fore${s}`, fold);
    }
    if (slam) rig.turn('torso', p.wind * -0.16 + p.hit * 0.3);
    if (rocks) rig.turn('torso', p.wind * -0.06 + p.hit * 0.14, p.wind * -0.45 + p.hit * 0.35);
    // Rocking from foot to foot.
    if (wade) rig.turn('torso', p.hit * 0.22, 0, Math.sin(p.s * 7) * 0.24 * (p.wind || p.hit * 0.3));
  },
};

// ---------- Serpents: one bone per joint, placed in world space ----------

const d = new THREE.Vector3(), ahead = new THREE.Vector3();
/** Lay the segments along `body`. Bones are the group's children in effect, since the root never moves. */
function layBody(rig: Rig, e: Enemy, p: { t: number; k: number }, base: number, head: number): void {
  const body = e.body!;
  body.forEach((j, i) => {
    const prev = body[i - 1], next = body[i + 1] ?? body[i - 1]!, bone = rig.bone(`s${i}`);
    if (prev) d.set(prev.x - j.x, prev.y - j.y, prev.z - j.z);
    else { ahead.set(j.x - next.x, j.y - next.y, j.z - next.z); d.copy(ahead); }
    const flat = Math.hypot(d.x, d.z) || 0.001;
    const dying = e.state === 'dying' ? clamp(p.k * 1.6 - i * 0.05) : 0;
    bone.position.set(j.x, j.y - dying * dying * 5, j.z);
    // Segments face half way between their neighbours, so the armour laps over at bends.
    bone.rotation.set(-Math.atan2(d.y, flat), Math.atan2(d.x, d.z), dying * (hash(e.id, i) - 0.5) * 4 + Math.sin(p.t * 1.3 - i * 0.7) * 0.08);
    bone.scale.setScalar((j.r / base) * (i ? 1 : head));
  });
}

/** Pitch the head joint up (+) or down, lift it, and swing it. After `layBody`. */
function rearUp(rig: Rig, pitch: number, lift: number, yaw: number): void {
  const head = rig.bone('s0');
  head.rotation.x -= pitch;
  head.rotation.y += yaw;
  head.position.y += lift;
}

const kilnworm: Species = {
  r: 1.8, ride: 0, mark: 0,
  build(b, joints) {
    const plate = (p: THREE.Vector3) => (p.y > 0.9 ? '#5d5158' : p.y > -0.3 ? '#453a42' : '#2c242b');
    for (let i = joints - 1; i > 0; i--) {
      const s = b.bone(`s${i}`, 'root', 0, 0, 0), k = i > joints - 4 ? 1 - (i - joints + 4) * 0.2 : 1;
      b.glow(s, place(lathe([[1.25 * k, -1.7], [1.35 * k, 0], [1.25 * k, 1.7]], 8), [0, 0, 0], [Math.PI / 2, 0, 0]), (p) => (Math.abs(p.x) > 0.9 ? '#ff7a1c' : '#ffb03a'));
      // Two bands of armour with the fire showing between.
      for (const [z0, z1, r] of [[-1.35, -0.15, 1.72], [0.2, 1.3, 1.85]] as const)
        b.body(s, place(lathe([[r * k * 0.82, z0], [r * k, z0 + 0.25], [r * k * 0.94, z1], [r * k * 0.76, z1 + 0.05]], 8), [0, 0, 0], [Math.PI / 2, 0, 0]), plate);
      if (i % 3 === 1) {
        b.body(s, limb([0, 1.4 * k, -0.4], [0, 3.1 * k, -0.9], 0.42, 0.36, 6), '#8a3a24');
        b.body(s, limb([0, 2.9 * k, -0.84], [0, 3.25 * k, -0.95], 0.52, 0.52, 6), '#2c242b');
        b.glow(s, place(new THREE.CircleGeometry(0.36, 6), [0, 3.27 * k, -0.95], [-Math.PI / 2 - 0.28, 0, 0]), '#ffb03a');
      } else b.body(s, place(sheet([[-0.9, 0], [0.7, 0], [-0.9, 1.35]]), [0, 1.6 * k, 0], [0, -Math.PI / 2, 0]), '#8a3a24');
      for (const x of [-1, 1]) b.body(s, cone([x * 1.9 * k, 0.2, 0.3], 0.3, 1, 4, [0, 0, x * -1.9]), '#6b5a52');
    }
    // A furnace with a jaw.
    const h = b.bone('s0', 'root', 0, 0, 0);
    b.bone('skull', h, 0, 0.3, -0.6);
    b.body('skull', rough(box([0, 1.35, 0.7], [3.5, 1.7, 3.6]), 0.35, 3), plate);
    b.body('skull', rough(box([0, 1.95, 2.5], [2.8, 1, 1.4], [0.35, 0, 0]), 0.25, 4), '#5d5158');
    b.body(h, place(lathe([[1.3, -1.6], [1.9, -0.8], [1.8, 0]], 8), [0, 0.2, 0], [Math.PI / 2, 0, 0]), plate);
    b.glow('skull', box([0, 0.35, 1.2], [2.7, 0.7, 2.7]), (p) => (p.z > 2.3 ? '#fff0b0' : '#ff8a24'));
    for (let i = -2; i <= 2; i++) b.body('skull', cone([i * 0.62, 0.3, 2.85], 0.3, 1, 4, [Math.PI, 0, 0]), '#2c242b');
    b.bone('jaw', h, 0, -0.2, -0.6);
    b.body('jaw', rough(box([0, -0.65, 1], [3.1, 0.9, 3.7]), 0.3, 5), plate);
    b.glow('jaw', box([0, -0.18, 1.1], [2.5, 0.12, 3]), '#ff8a24');
    for (let i = -2; i <= 2; i++) b.body('jaw', cone([i * 0.6, 0.15, 2.7], 0.28, 0.95, 4), '#6b5a52');
    for (const x of [-1, 1]) {
      b.body('skull', limb([x * 1.3, 2, -0.3], [x * 2.1, 3.3, -1.5], 0.4, 0.3, 6), '#8a3a24');
      b.body('skull', limb([x * 2.1, 3.3, -1.5], [x * 1.9, 4.5, -2.1], 0.3, 0.08, 5), '#6b5a52');
    }
    b.face('face', 'skull', [0, 2.3, 3.5], { size: 1.35, gap: 0.95, yaw: 0.45, back: 0.3, pitch: -0.25, idle: 'shock', pin: 'pin' });
    b.hat = { bone: 'skull', at: [0, 2.2, 0], size: 1 };
  },
  pose(rig, e, p) {
    layBody(rig, e, p, 1.5, 1.25);
    const open = p.wind * (e.move === 1 ? 0.75 : 0.3) + p.hit * (e.move === 1 ? 0.25 : 0.5) + 0.06 + p.droop * 0.2;
    // Ring of fire: the head rears out of the water and sways, roaring.
    const ring = shaking(e, 3), rear = ring ? p.wind : 0, sway = Math.sin(p.s * 7);
    if (rear) rearUp(rig, rear * 0.95, rear * 2.6, sway * rear * 0.55);
    rig.turn('jaw', open + (ring ? 0.55 * (p.wind || p.hit) : 0));
    rig.turn('skull', -open * 0.55 - rear * 0.2, p.look * 0.25, sway * rear * 0.3);
  },
};

const BOXES = ['#a8321f', '#2f6f7a', '#d39a2a', '#4a5a72', '#8a3a4c', '#5a755a'];
const consignee: Species = {
  r: 2, ride: 0, mark: 0,
  build(b, joints) {
    const signs: Sign[] = ['you', 'late', 'fragile', 'sender', 'home', 'up'];
    for (let i = joints - 1; i > 0; i--) {
      const s = b.bone(`s${i}`, 'root', 0, 0, 0), paint = BOXES[i % BOXES.length]!, w = 3.3, l = 4.1;
      const dark = '#' + new THREE.Color(paint).multiplyScalar(0.55).getHexString();
      b.body(s, box([0, 0.35, 0], [w, 3.1, l]), paint);
      for (const x of [-1, 1]) {
        // Corrugations, corner posts, an address, and tape where it's been opened and shut again.
        for (let k = -3; k <= 3; k++) if (Math.abs(k) > 1) b.body(s, box([(x * w) / 2, 0.35, k * 0.55], [0.12, 2.7, 0.2]), dark);
        for (const z of [-1, 1]) b.body(s, box([(x * w) / 2, 0.35, (z * l) / 2], [0.3, 3.3, 0.3]), dark);
        b.decal('body', s, signs[(i + (x > 0 ? 0 : 2)) % signs.length]!, [x * (w / 2 + 0.05), 0.55, 0], 2.5, 1.7, (x * Math.PI) / 2);
      }
      b.decal('body', s, signs[(i + 1) % signs.length]!, [0, 1.95, 0], 2.9, 1.9, i % 2 ? Math.PI / 2 : -Math.PI / 2, -Math.PI / 2);
      if (i % 2) b.body(s, box([0, 0.38, i % 4 === 1 ? 1.2 : -1.3], [w + 0.14, 3.16, 0.42], [0, 0, 0]), '#d9b98a');
      if (i % 3 === 0) {
        // One has come ajar.
        b.body(s, box([0, 0.35, l / 2 + 0.02], [1.1, 2.6, 0.1]), INK);
        for (const x of [-1, 1]) b.decal('glow', s, 'hollow', [x * 0.28, 1, l / 2 + 0.1], 0.45, 0.45);
      }
      for (const x of [-0.9, 0.9]) b.body(s, limb([x, 0.6, l / 2], [x * 0.7, 0.6, l / 2 + 1.1], 0.16, 0.16, 4), '#3d4150');
      if (i === joints - 1) b.body(s, blob([0, 0.2, -2.9], [0.9, 0.8, 1.2], 1), '#d9b98a');
    }
    const h = b.bone('s0', 'root', 0, 0, 0);
    b.bone('skull', h, 0, 0.6, -1.2);
    // The prow it was bolted to.
    b.body('skull', limb([0, 0.2, -2.4], [0, 1.1, 1.2], 2, 1.2, 6), (p) => (p.y > 0.8 ? '#6a4420' : '#432904'));
    b.body('skull', lathe([[1.62, 1.35], [1.75, 1.6], [1.2, 1.85]], 8).translate(0, 0, 1.3), CREAM);
    b.body('skull', box([0, 1.7, -1.1], [0.3, 0.8, 3.2], [-0.24, 0, 0]), '#d9a441');
    // Her: shoulders, a head too large, carved hair streaming back into horns.
    b.body('skull', blob([0, 1.1, 1.3], [1.6, 1, 0.95], 1), '#2f6f7a');
    b.body('skull', limb([0, 1.4, 1.4], [0, 2.3, 1.7], 0.55, 0.5, 6), '#d3a970');
    b.bone('head', 'skull', 0, 2.2, 1.5);
    b.body('head', blob([0, 3.5, 1.7], [1.55, 1.75, 1.45], 1), '#d3a970');
    for (const x of [-1, 1]) {
      b.body('head', blob([x * 1.3, 3.5, 0.9], [0.75, 1.6, 1.1], 1, [0.3, 0, x * 0.15]), '#a8321f');
      b.body('head', limb([x * 1.1, 4.4, 0.6], [x * 1.9, 5, -1], 0.75, 0.5, 6), '#a8321f');
      b.body('head', limb([x * 1.9, 5, -1], [x * 1.7, 6.1, -2], 0.5, 0.1, 5), '#8a2616');
      const arm = b.bone(`arm${x}`, 'skull', x * 1.7, 1.2, 1.2);
      b.body(arm, limb([x * 1.6, 1.2, 1.2], [x * 2.5, 0.4, 2.4], 0.4, 0.28, 5), '#d3a970');
      b.body(arm, blob([x * 2.55, 0.4, 2.6], [0.4, 0.3, 0.5], 1), '#d3a970');
    }
    b.body('head', blob([0, 4.75, 1.2], [1.5, 0.75, 1.35], 1), '#a8321f');
    b.body('head', lathe([[1, 5.1], [1.25, 5.9], [0.85, 5.55], [0, 5.5]], 6).translate(0, 0, 1), '#d9a441');
    b.body('head', place(new THREE.CircleGeometry(1.12, 9), [0, 3.45, 3.06]), INK);
    b.face('face', 'head', [0, 3.45, 3.14], { size: 1.9, gap: 0, one: true, idle: 'hollow', pin: 'pin' });
    // Its parcel label, taped where a face goes. It lifts.
    b.bone('label', 'head', 0, 4.7, 3.2);
    b.decal('body', 'label', 'label', [0, 3.42, 3.3], 2.2, 2.65);
    b.body('label', box([0, 4.68, 3.28], [2.5, 0.3, 0.06], [0, 0, 0.05]), '#d9b98a');
    b.hat = { bone: 'head', at: [0, 5.5, 1], size: 1 };
  },
  pose(rig, e, p) {
    layBody(rig, e, p, 1.85, 1.3);
    // Wall: rears up, arms spread as wide as they go. Chain: head down like a bull, shaking.
    const wall = shaking(e, 4), chain = shaking(e, 5), w = p.wind || p.hit;
    const lift = chain ? 0.1 : p.wind * 1.9 + p.hit * 1.6 + Math.max(0, p.twitch(2) - 0.6) * 0.5;
    rig.turn('label', -lift, 0, Math.sin(p.s * (chain ? 22 : 6)) * (chain ? 0.25 : 0.04));
    if (wall) rearUp(rig, w * 0.5, w * 2.4, 0);
    else if (chain) rearUp(rig, -w * 0.45, -w * 0.5, Math.sin(p.s * 15) * w * 0.28);
    rig.turn('head', wall ? -w * 0.45 : chain ? w * 0.6 : -p.wind * 0.25 + p.hit * 0.15 + p.droop * 0.4, p.look * 0.45, p.twitch(1) * 0.16);
    rig.turn('skull', chain ? w * 0.2 : -p.wind * 0.12);
    for (const x of [-1, 1]) {
      if (wall) rig.turn(`arm${x}`, -w * 0.5, 0, x * w * 1.9);
      else if (chain) rig.turn(`arm${x}`, w * 1.2, -x * w * 0.4);
      else rig.turn(`arm${x}`, -p.wind * 1.7 + p.hit * 0.3, x * p.wind * 0.5);
    }
  },
};

export const BOSSES = { sender, bellmother, breakwater, kilnworm, consignee };
