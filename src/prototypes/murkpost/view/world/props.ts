/** What each kind of room has in it. Everything stays behind the play lane (z < -0.9). */
import * as THREE from 'three';
import { Build } from './kit';
import type { RoomKind } from '../../types';

export interface Props {
  /** Moving pieces, added to the room as they are. */
  extra: THREE.Object3D[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  animate?: (dt: number, time: number) => void;
  openChest?: () => void;
  steam?: THREE.Vector3;
}

const CLOTH = [0x9c4a46, 0x3f6e72, 0x8a6a2c] as const;

/** A small merged object that can move on its own. */
function piece(props: Props, make: (b: Build) => void): THREE.Group {
  const group = new THREE.Group(), b = new Build();
  make(b);
  const made = b.finish(group);
  props.geometries.push(...made.geometries);
  props.materials.push(...made.materials);
  props.extra.push(group);
  return group;
}

function shop(b: Build, r: () => number, district: number, props: Props): void {
  const x = 1.7, z = -1.75, cloth = CLOTH[district as 0 | 1 | 2];
  b.box(2.3, 0.75, 0.6, 0x7a5a3a, 'plank', { x, y: 0.38, z });
  b.box(2.5, 0.1, 0.72, 0xa07c4c, 'plank', { x, y: 0.8, z });
  for (const s of [-1.15, 1.15]) b.box(0.1, 2.4, 0.1, 0x4c3a2c, 'plank', { x: x + s, y: 1.2, z: z - 0.35 });
  for (let i = 0; i < 9; i++) {
    const c = i % 2 ? cloth : 0xe2d6b6, sx = x - 1.2 + i * 0.3;
    b.box(0.3, 0.06, 0.95, c, 'weave', { x: sx, y: 2.45, z: z - 0.05, rx: 0.3 });
    b.cone(0.17, 0.2, 4, c, 'weave', { x: sx, y: 2.22, z: z + 0.4, rx: Math.PI, ry: Math.PI / 4, sz: 0.2 });
  }
  b.box(2.3, 1.4, 0.08, 0x243a40, 'weave', { x, y: 1.5, z: z - 0.55 });
  for (let i = 0; i < 6; i++) {
    const sx = x - 0.95 + i * 0.38;
    if (i % 3 === 0) b.cyl(0.09, 0.11, 0.24, 7, 0x6aa89c, 'speckle', { x: sx, y: 0.97, z });
    else if (i % 3 === 1) b.box(0.24, 0.16, 0.2, 0xb0855a, 'speckle', { x: sx, y: 0.93, z, ry: r() });
    else b.rock(0.13, 0xc9aa60, 'rust', { x: sx, y: 0.96, z });
  }
  b.glow(new THREE.BoxGeometry(0.16, 0.22, 0.16), 0xffd080, { x: x + 0.8, y: 1.98, z });
  b.light(0x8a5a1c, 0.8, 1, { x: x + 0.8, y: 1.98, z: z + 0.15 });

  // The moth who keeps the stall: fur ruff, big wings, a clerk's green eyeshade.
  const wings: THREE.Group[] = [];
  const moth = piece(props, (m) => {
    m.rock(0.32, 0xd8c8a8, 'fur', { y: 0, sy: 1.25 });
    m.rock(0.3, 0xf0e6d0, 'fur', { y: 0.33, sy: 0.5 });
    m.rock(0.28, 0xcbb690, 'fur', { y: 0.58 });
    for (const s of [-1, 1]) {
      m.rock(0.085, 0x1c1820, 'plain', { x: s * 0.11, y: 0.6, z: 0.23 });
      m.box(0.025, 0.36, 0.025, 0x6a5238, 'plain', { x: s * 0.15, y: 0.88, rz: -s * 0.5 });
      m.cone(0.07, 0.2, 4, 0xa88c60, 'fur', { x: s * 0.26, y: 1.08, rz: -s * 0.9, sz: 0.3 });
      m.box(0.1, 0.08, 0.3, 0xcbb690, 'fur', { x: s * 0.2, y: 0.02, z: 0.25, ry: s * 0.3 });
    }
    m.box(0.42, 0.05, 0.2, 0x3f8a6a, 'plain', { y: 0.79, z: 0.23, rx: 0.3 });
  });
  moth.position.set(x - 0.25, 1.12, z - 0.18);
  for (const s of [-1, 1]) {
    const wing = piece(props, (m) => {
      const shape = (points: [number, number][]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(([px, py]) => new THREE.Vector2(px * s, py))));
      m.add(shape([[0, 0], [0.34, 0.5], [0.74, 0.62], [0.66, 0.22], [0.4, 0.02]]), 0xe4d8c0, 'fur');
      m.add(shape([[0, -0.04], [0.5, -0.1], [0.54, -0.34], [0.28, -0.5], [0.1, -0.3]]), 0xc8b090, 'fur', { z: -0.02 });
      m.add(new THREE.CircleGeometry(0.085, 7), 0x8a3e3a, 'plain', { x: s * 0.52, y: 0.4, z: 0.02 });
    });
    wing.position.set(x - 0.25 + s * 0.12, 1.3, z - 0.34);
    wings.push(wing);
  }
  props.animate = (_dt, time) => {
    moth.position.y = 1.12 + Math.sin(time * 1.3) * 0.035;
    const flap = Math.max(0, Math.sin(time * 0.7)) ** 8;
    wings.forEach((w, i) => { w.position.y = moth.position.y + 0.18; w.rotation.y = (i ? 1 : -1) * (0.15 + flap * Math.abs(Math.sin(time * 14)) * 0.5); });
  };
}

function rest(b: Build, props: Props): void {
  const x = 0.35, z = -1.4;
  b.cyl(0.36, 0.4, 0.62, 9, 0x3a444a, 'rust', { x, y: 0.42, z });
  b.cyl(0.44, 0.44, 0.08, 9, 0x56646a, 'rust', { x, y: 0.77, z });
  for (const s of [-0.24, 0.24]) b.box(0.09, 0.14, 0.3, 0x2c3438, 'rust', { x: x + s, y: 0.06, z });
  b.glow(new THREE.BoxGeometry(0.3, 0.22, 0.04), 0xff9028, { x, y: 0.4, z: z + 0.39 });
  b.box(0.05, 0.24, 0.05, 0x2c3438, 'rust', { x, y: 0.4, z: z + 0.42 });
  b.light(0x8a4410, 0.9, 0, { x, y: 0.45, z: z + 0.5 });
  b.light(0x6a3008, 1.5, 0, { x, y: 0.018, z: z + 0.6 }, true, 0.75);
  b.cyl(0.07, 0.07, 3.4, 6, 0x3a444a, 'rust', { x: x - 0.22, y: 2.4, z: z - 0.2 });
  // Kettle.
  b.rock(0.2, 0x7fb0a8, 'speckle', { x: x + 0.05, y: 0.97, z, sy: 0.85 });
  b.cyl(0.03, 0.05, 0.3, 5, 0x7fb0a8, 'speckle', { x: x + 0.27, y: 1.02, z, rz: -0.9 });
  b.add(new THREE.TorusGeometry(0.13, 0.022, 3, 8, Math.PI), 0x3a2c24, 'plain', { x: x + 0.05, y: 1.11, z });
  // Bench with a folded blanket and two mugs.
  const bx = 2.05;
  b.box(1.5, 0.1, 0.45, 0x8a6238, 'plank', { x: bx, y: 0.45, z: z - 0.15 });
  b.box(1.5, 0.3, 0.08, 0x8a6238, 'plank', { x: bx, y: 0.9, z: z - 0.4 });
  for (const s of [-0.65, 0.65]) {
    b.box(0.08, 0.45, 0.4, 0x4c3a2c, 'plank', { x: bx + s, y: 0.22, z: z - 0.15 });
    b.box(0.07, 0.65, 0.07, 0x4c3a2c, 'plank', { x: bx + s, y: 0.78, z: z - 0.42 });
  }
  b.box(0.5, 0.14, 0.42, 0x9c4a46, 'weave', { x: bx + 0.4, y: 0.56, z: z - 0.13 });
  for (const s of [-0.45, -0.22]) b.cyl(0.065, 0.055, 0.13, 7, 0xe6dcc0, 'speckle', { x: bx + s, y: 0.57, z: z - 0.05 });
  // A rug.
  b.box(2.6, 0.015, 0.7, 0x8a4a48, 'weave', { x: 1.2, y: 0.01, z: -1.2 });
  props.steam = new THREE.Vector3(x + 0.4, 1.1, z);
}

function chest(b: Build, r: () => number, props: Props): void {
  const x = 1.25, z = -1.45;
  b.box(1.4, 0.7, 0.75, 0x3f6e72, 'plank', { x, y: 0.35, z });
  for (const s of [-0.5, 0.5]) b.box(0.14, 0.72, 0.78, 0xc9a352, 'rust', { x: x + s, y: 0.36, z });
  b.box(0.34, 0.24, 0.03, 0xe8dcb8, 'paper', { x, y: 0.34, z: z + 0.39 });
  b.cyl(0.07, 0.07, 0.04, 8, 0xa8362e, 'plain', { x: x + 0.1, y: 0.28, z: z + 0.41, rx: Math.PI / 2 });
  for (let i = 0; i < 5; i++) {
    const s = 0.22 + r() * 0.2, side = i % 2 ? 1 : -1;
    b.box(s * 1.3, s, s, 0xb89468, 'speckle', { x: x + side * (0.95 + r() * 0.4), y: s / 2, z: z - 0.1 - r() * 0.4, ry: r() - 0.5 });
  }
  const spill = piece(props, (m) => {
    m.glow(new THREE.BoxGeometry(1.2, 0.04, 0.6), 0xffd070);
    m.light(0x9a6a20, 1.2, 0, { y: 0.25, z: 0.3 });
  });
  spill.position.set(x, 0.71, z);
  spill.visible = false;
  const lid = piece(props, (m) => {
    m.box(1.44, 0.24, 0.79, 0x4a7e80, 'plank', { y: 0.12, z: 0.39 });
    for (const s of [-0.5, 0.5]) m.box(0.15, 0.27, 0.82, 0xc9a352, 'rust', { x: s, y: 0.12, z: 0.39 });
    m.box(0.16, 0.2, 0.05, 0xe0c060, 'rust', { y: 0.02, z: 0.81 });
  });
  lid.position.set(x, 0.7, z - 0.39);
  let opening = -1;
  props.openChest = () => { if (opening < 0) opening = 0; };
  props.animate = (dt) => {
    if (opening < 0) return;
    opening = Math.min(1, opening + dt / 0.55);
    const t = opening - 1, back = 1 + t * t * (2.7 * t + 1.7); // ease out, slightly past
    lid.rotation.x = -1.9 * back;
    spill.visible = true;
    spill.scale.set(1, 1, 1);
  };
}

function event(b: Build, district: number, props: Props): void {
  // A pillar box with far too many mouths, attended by candles.
  const x = 1.45, z = -1.8, red = [0xa8463c, 0x96682a, 0x6a6e86][district]!;
  b.cyl(0.72, 0.8, 0.22, 10, 0x5a666a, 'brick', { x, y: 0.11, z });
  b.cyl(0.4, 0.46, 1.9, 10, red, 'rust', { x, y: 1.15, z, rz: 0.04 });
  b.cyl(0.55, 0.5, 0.16, 10, red, 'rust', { x: x - 0.04, y: 2.15, z });
  b.add(new THREE.SphereGeometry(0.48, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2), red, 'rust', { x: x - 0.04, y: 2.2, z, sy: 0.7 });
  for (const [dx, y, w, a] of [[0, 1.75, 0.42, 0], [-0.14, 1.4, 0.3, 0.25], [0.16, 1.12, 0.32, -0.3], [-0.04, 0.78, 0.46, 0.08]] as [number, number, number, number][]) {
    b.box(w + 0.1, 0.17, 0.08, 0x2c2a30, 'rust', { x: x + dx, y, z: z + 0.42, rz: a });
    b.glow(new THREE.BoxGeometry(w, 0.055, 0.02), 0xffc860, { x: x + dx, y, z: z + 0.47, rz: a });
  }
  for (let i = 0; i < 7; i++) {
    const a = -0.2 + (i / 6) * (Math.PI + 0.4), cx = x + Math.cos(a) * 0.95, cz = z + Math.sin(a) * 0.55, h = 0.14 + (i % 3) * 0.08;
    b.cyl(0.04, 0.05, h, 5, 0xe8dcc0, 'plain', { x: cx, y: h / 2, z: cz });
    b.glow(new THREE.ConeGeometry(0.035, 0.11, 4), 0xffb848, { x: cx, y: h + 0.07, z: cz });
    b.light(0x5a3408, 0.25, (i % 2) as 0 | 1, { x: cx, y: h + 0.07, z: cz + 0.06 });
  }
  const letter = piece(props, (m) => {
    m.glow(new THREE.BoxGeometry(0.46, 0.3, 0.03), 0xf4ecd0);
    m.glow(new THREE.ConeGeometry(0.23, 0.16, 4), 0xd8ccA4, { y: 0.06, z: 0.03, rz: Math.PI, sz: 0.1 });
    m.glow(new THREE.CircleGeometry(0.055, 8), 0xc0463a, { y: -0.01, z: 0.05 });
    m.light(0x6a5020, 0.6, 1, { z: -0.05 });
  });
  letter.position.set(x, 2.95, z);
  props.animate = (_dt, time) => {
    letter.position.y = 2.95 + Math.sin(time * 1.1) * 0.12;
    letter.rotation.set(0, Math.sin(time * 0.6) * 0.8, Math.sin(time * 0.9) * 0.15);
  };
}

function stairs(b: Build, r: () => number, props: Props): void {
  // A freight lift waiting with its gate drawn back.
  const x = 2.2, z = -1.8;
  b.box(2.1, 0.14, 1.1, 0x4a5458, 'rust', { x, y: 0.07, z });
  b.box(1.9, 2.4, 0.1, 0x6a5a44, 'plank', { x, y: 1.33, z: z - 0.5 });
  b.box(2.2, 0.28, 1.2, 0x33444a, 'rust', { x, y: 2.65, z });
  for (const s of [-1.02, 1.02]) {
    b.box(0.14, 2.6, 0.14, 0x33444a, 'rust', { x: x + s, y: 1.3, z: z + 0.5 });
    b.box(0.14, 2.6, 0.14, 0x33444a, 'rust', { x: x + s, y: 1.3, z: z - 0.5 });
    b.box(0.05, 3, 0.05, 0x2a3034, 'plain', { x: x + s * 0.7, y: 4.2, z });
  }
  for (let i = 0; i < 4; i++) {
    const gx = x + 0.6 + i * 0.12;
    b.box(0.035, 2.3, 0.035, 0x9aa4a0, 'rust', { x: gx, y: 1.3, z: z + 0.55 });
    for (const y of [0.5, 1.2, 1.9]) b.box(0.035, 0.36, 0.035, 0x7a8480, 'rust', { x: gx + 0.06, y, z: z + 0.55, rz: i % 2 ? 0.6 : -0.6 });
  }
  b.glow(new THREE.BoxGeometry(0.5, 0.12, 0.2), 0xffd890, { x, y: 2.44, z });
  b.light(0x8a5a1c, 1.5, 1, { x, y: 1.9, z: z - 0.3 });
  b.light(0x5a380c, 1.3, 1, { x, y: 0.16, z: z + 0.6 }, true);
  b.cyl(0.24, 0.24, 0.1, 10, 0xc9a352, 'rust', { x: x - 0.7, y: 2.98, z, rx: Math.PI / 2 });
  // Chevrons pointing down.
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) {
    b.box(0.2, 0.05, 0.02, 0x2a2420, 'plain', { x: x - 0.7 + s * 0.065, y: 3.02 - i * 0.09, z: z + 0.07, rz: s * 0.7 });
  }
  b.box(0.5 + r() * 0.2, 0.5, 0.5, 0x9a7a52, 'plank', { x: x - 1.6, y: 0.25, z: z - 0.1, ry: 0.3 });
  const bulb = piece(props, (m) => m.glow(new THREE.IcosahedronGeometry(0.09, 0), 0x8affc0));
  bulb.position.set(x + 0.7, 2.9, z + 0.4);
  props.animate = (_dt, time) => { bulb.scale.setScalar(0.85 + 0.2 * Math.sin(time * 2.2)); };
}

function start(b: Build, r: () => number): void {
  // The hand-car Blot came in on, and a blank finger post.
  const x = -3.1, z = -1.25;
  b.box(1.3, 0.14, 0.6, 0x7a5a3a, 'plank', { x, y: 0.34, z });
  for (const s of [-0.45, 0.45]) for (const d of [-0.32, 0.32]) b.cyl(0.2, 0.2, 0.08, 8, 0x3a464c, 'rust', { x: x + s, y: 0.2, z: z + d, rx: Math.PI / 2 });
  b.box(0.1, 0.55, 0.1, 0x3a464c, 'rust', { x, y: 0.68, z });
  b.box(1.0, 0.07, 0.07, 0x8a3a34, 'rust', { x, y: 0.96, z, rz: 0.22 + r() * 0.1 });
  b.box(0.12, 1.9, 0.12, 0x5a4432, 'plank', { x: 2.9, y: 0.95, z: -1.3 });
  for (const [y, s, c] of [[1.75, 1, 0xd8cca8], [1.42, -1, 0x9ab8b0]] as [number, number, number][]) {
    b.box(0.72, 0.24, 0.07, c, 'paper', { x: 2.9 + s * 0.3, y, z: -1.22, rz: (r() - 0.5) * 0.16 });
    b.cone(0.12, 0.2, 3, c, 'paper', { x: 2.9 + s * 0.76, y, z: -1.22, rz: -s * Math.PI / 2, sz: 0.3 });
  }
}

/** Big things behind a boss: kept dim-to-mid in the middle so the boss stands out. */
function boss(b: Build, r: () => number, district: number, props: Props): void {
  for (const x of [-3.3, 4.9]) {
    b.cyl(0.1, 0.24, 1.0, 6, 0x3a3438, 'rust', { x, y: 0.5, z: -1.3 });
    b.cyl(0.36, 0.22, 0.26, 8, 0x5a4a44, 'rust', { x, y: 1.12, z: -1.3 });
    for (let i = 0; i < 4; i++) b.glow(new THREE.ConeGeometry(0.12, 0.32 + r() * 0.3, 5), i % 2 ? 0xffb030 : 0xf06018, { x: x + (i - 1.5) * 0.12, y: 1.42, z: -1.3 + (i % 2) * 0.08 });
    b.light(0x7a3408, 0.9, x < 0 ? 0 : 1, { x, y: 1.45, z: -1.1 });
    b.light(0x4a1c06, 1.4, x < 0 ? 0 : 1, { x, y: 0.02, z: -0.9 }, true, 0.7);
    // Hanging banners, torn.
    const c = CLOTH[district as 0 | 1 | 2];
    b.box(0.75, 1.7, 0.05, c, 'weave', { x: x * 0.86 + 0.1, y: 3.55, z: -2.05 });
    for (let i = 0; i < 3; i++) b.cone(0.125, 0.3 + r() * 0.35, 4, c, 'weave', { x: x * 0.86 - 0.15 + i * 0.25, y: 2.55, z: -2.05, rx: Math.PI, sz: 0.2 });
    b.box(0.9, 0.08, 0.1, 0x3a3438, 'rust', { x: x * 0.86 + 0.1, y: 4.45, z: -2 });
  }
  if (district === 0) {
    // The head of a ploughing engine, one lamp still lit.
    b.cyl(1.25, 1.25, 1.4, 12, 0x40585e, 'rust', { x: 1.9, y: 1.5, z: -3.1, rx: Math.PI / 2 });
    b.cyl(1.38, 1.38, 0.18, 12, 0x6a8288, 'rust', { x: 1.9, y: 1.5, z: -2.4, rx: Math.PI / 2 });
    b.cyl(0.3, 0.4, 0.9, 8, 0x33444a, 'rust', { x: 1.9, y: 3.0, z: -3.2 });
    b.glow(new THREE.CircleGeometry(0.28, 10), 0xffe6a8, { x: 1.9, y: 2.25, z: -2.28 });
    b.light(0x8a5a1c, 1.3, 0, { x: 1.9, y: 2.25, z: -2.2 });
    for (const s of [-1, 1]) b.box(1.7, 0.9, 0.25, 0x8a4a42, 'rust', { x: 1.9 + s * 0.75, y: 0.15, z: -2.15, ry: s * 0.45, rz: s * -0.1 });
    for (let i = 0; i < 7; i++) b.rock(0.4 + r() * 0.3, 0xe2ecee, 'snow', { x: -0.2 + i * 0.7, y: -0.3, z: -2.1, sy: 0.6, ry: r() * 6 });
  } else if (district === 1) {
    // A grandfather growth of fungus around a great tube mouth.
    for (const [x, y, s] of [[1.9, 2.9, 1.5], [0.6, 2.1, 0.9], [3.3, 1.8, 1.1], [2.9, 3.6, 0.7], [0.9, 3.4, 0.6]] as [number, number, number][]) {
      b.add(new THREE.SphereGeometry(s, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2), r() < 0.5 ? 0x9a7a30 : 0x6f8440, 'moss', { x, y, z: -2.9, sy: 0.5, sz: 0.55 });
      b.cyl(s, s * 0.2, s * 0.12, 9, 0x6a6448, 'plain', { x, y: y - s * 0.05, z: -2.9, sz: 0.55 });
      b.cyl(s * 0.15, s * 0.22, y, 6, 0xaaa47c, 'speckle', { x, y: y / 2, z: -3 });
      for (let i = 0; i < 4; i++) b.glow(new THREE.IcosahedronGeometry(0.05, 0), 0xc4e6a0, { x: x + (r() - 0.5) * s * 1.4, y: y + s * 0.3, z: -2.9 + s * 0.5 });
    }
    props.steam = new THREE.Vector3(1.9, 0.5, -2.2);
  } else {
    // The great furnace.
    b.box(4.2, 3.4, 0.5, 0x6a3c34, 'brick', { x: 1.9, y: 1.7, z: -3.2 });
    b.add(new THREE.CircleGeometry(1.45, 12, 0, Math.PI), 0x2a120e, 'plain', { x: 1.9, y: 1.3, z: -2.9 });
    b.box(2.9, 1.3, 0.05, 0x2a120e, 'plain', { x: 1.9, y: 0.65, z: -2.93 });
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      b.box(0.44, 0.4, 0.4, 0x8a8078, 'speckle', { x: 1.9 + Math.cos(a) * 1.6, y: 1.3 + Math.sin(a) * 1.6, z: -2.85, rz: a - Math.PI / 2 });
    }
    for (let i = 0; i < 11; i++) {
      const h = 0.5 + r() * 1.2;
      b.glow(new THREE.ConeGeometry(0.24, h, 5), i % 2 ? 0xd8581a : 0xb83c16, { x: 0.7 + i * 0.24, y: h / 2, z: -2.85 + (i % 3) * 0.03 });
      b.glow(new THREE.ConeGeometry(0.1, h * 0.5, 4), 0xffb040, { x: 0.7 + i * 0.24, y: h * 0.25, z: -2.65 });
    }
    for (let i = 0; i < 9; i++) b.box(0.07, 0.55, 0.07, 0x2c2428, 'rust', { x: 0.65 + i * 0.31, y: 0.27, z: -2.45 });
    b.light(0x7a2a08, 2.4, 1, { x: 1.9, y: 1.2, z: -2.5 });
  }
}

export function furnish(b: Build, kind: RoomKind, district: 0 | 1 | 2, r: () => number): Props {
  const props: Props = { extra: [], geometries: [], materials: [] };
  if (kind === 'shop') shop(b, r, district, props);
  else if (kind === 'rest') rest(b, props);
  else if (kind === 'chest') chest(b, r, props);
  else if (kind === 'event') event(b, district, props);
  else if (kind === 'stairs') stairs(b, r, props);
  else if (kind === 'start') start(b, r);
  else if (kind === 'boss') boss(b, r, district, props);
  else if (kind === 'elite') {
    // Two marker stakes with red rags: something bigger lives here.
    for (const x of [-2.9, 4.5]) {
      b.box(0.08, 1.7, 0.08, 0x3a2e2a, 'plank', { x, y: 0.85, z: -1.05, rz: (r() - 0.5) * 0.2 });
      b.box(0.42, 0.32, 0.03, 0xb04438, 'weave', { x: x + 0.2, y: 1.5, z: -1.05, rz: -0.2 });
      b.rock(0.14, 0xe0d8c0, 'speckle', { x, y: 1.78, z: -1.05 });
    }
  }
  return props;
}

