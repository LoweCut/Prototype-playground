/** The Tide-Gaoler: a drowned jailer under a cage of a helm, grown over with barnacle and coral, swinging an anchor. */
import * as THREE from 'three';
import { atlas, Body } from './body';
import type { Rect, Ring, Skin, V3 } from './build';
import { arm, band, foot, hand, hoop, leg, meander, rod, sign, stroke } from './parts';
import { Beat, glow, link } from './parts-bosses';
import { HARD } from '../shade';

const IRON = '#262040', IRON_LIT = '#4e418a', VERD = '#22b896', VERD_DEEP = '#0d6a60', BRASS = '#e2a836', BRONZE = '#9a6428', CORAL = '#ff5a24', SHELL = '#d8f0c0', FLESH = '#2f6a5a', CLOTH = '#32186a', INKED = '#0c0818', LIGHT = '#b8ffd8', CORE = '#effff4';
const PLATE: Rect = { x: 0, y: 0, w: 96, h: 56 }, SKIRT: Rect = { x: 0, y: 56, w: 40, h: 56 };

function paintSheet(c: CanvasRenderingContext2D): void {
  // Riveted iron under a skin of verdigris that has run downwards.
  c.save(); c.beginPath(); c.rect(0, 0, 96, 56); c.clip();
  c.fillStyle = IRON_LIT; c.fillRect(0, 0, 96, 56);
  for (let i = 0; i < 18; i++) {
    const x = (i * 29) % 94, len = 14 + ((i * 17) % 30);
    stroke(c, i % 3 ? VERD_DEEP : VERD, [x, 0], [x + 4, len * 0.5], [x + 1, len], 9 - (i % 4) * 1.5);
  }
  for (const y of [15, 34]) {
    c.fillStyle = INKED; c.fillRect(0, y, 96, 4.5);
    c.fillStyle = BRONZE; c.fillRect(0, y + 4.5, 96, 2);
    for (let x = 4; x < 96; x += 10) { c.fillStyle = INKED; c.beginPath(); c.arc(x, y + 2, 2.6, 0, 7); c.fill(); c.fillStyle = BRASS; c.beginPath(); c.arc(x - 0.5, y + 1.6, 1.5, 0, 7); c.fill(); }
  }
  for (const x of [20, 48, 76]) stroke(c, INKED, [x, 0], [x - 6, 28], [x + 2, 56], 4);
  c.fillStyle = INKED; c.fillRect(0, 46, 96, 10);
  meander(c, BRASS, 0.8, 47.6, 6, 14);
  c.restore();
  // Waterlogged cloth with a wave scroll at the hem.
  c.save(); c.beginPath(); c.rect(0, 56, 40, 56); c.clip();
  c.fillStyle = CLOTH; c.fillRect(0, 56, 40, 56);
  for (const x of [8, 21, 33]) { stroke(c, '#160a38', [x, 56], [x - 3, 84], [x + 1, 112], 7); stroke(c, '#543a9c', [x + 6, 60], [x + 4, 84], [x + 7, 108], 4); }
  c.fillStyle = INKED; c.fillRect(0, 96, 40, 10);
  meander(c, VERD, 1, 97.4, 6.4, 5);
  c.restore();
}

/** Where the loose end wants to be, in the body's own space. */
const want = new THREE.Vector3(), mid = new THREE.Vector3(), at = new THREE.Vector3(), tan = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

/** A run of links between a hand and a weight, drooping by whatever length it has to spare. */
class Rope {
  readonly end = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private fresh = true;
  private links: THREE.Object3D[];
  private weight: THREE.Object3D;
  private length: number;
  private size: number;
  constructor(links: THREE.Object3D[], weight: THREE.Object3D, length: number, size: number) {
    this.links = links; this.weight = weight; this.length = length; this.size = size;
  }
  step(hand: THREE.Vector3, goal: THREE.Vector3, rate: number, dt: number, show: number): void {
    if (this.fresh || this.end.distanceToSquared(hand) > 64) { this.end.copy(goal); this.fresh = false; }
    this.vel.copy(this.end);
    this.end.lerp(goal, 1 - Math.exp(-rate * dt));
    this.vel.sub(this.end).multiplyScalar(dt > 1e-4 ? 0.035 / dt : 0).clampLength(0, 1.2);
    const slack = Math.max(0, this.length - hand.distanceTo(this.end));
    // The middle sags, and trails the way the weight has come.
    mid.addVectors(hand, this.end).multiplyScalar(0.5).add(this.vel);
    mid.y -= slack * 0.75;
    const n = this.links.length;
    let arc = 0;
    at.copy(hand);
    for (let i = 1; i <= 8; i++) { point(hand, this.end, i / 8, tan); arc += tan.distanceTo(at); at.copy(tan); }
    // Bunched links are thinned out, so a short run never turns into a club.
    const thin = arc / n < this.size * 0.9;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.6) / (n + 0.6), bone = this.links[i]!;
      point(hand, this.end, t, bone.position);
      point(hand, this.end, Math.min(1, t + 0.04), tan).sub(point(hand, this.end, Math.max(0, t - 0.04), at)).normalize();
      bone.quaternion.setFromUnitVectors(Z, tan);
      bone.scale.setScalar(show * (thin && i % 4 > 1 ? 0.001 : 1));
      bone.position.y = Math.max(0.07, bone.position.y);
    }
    this.weight.position.copy(this.end);
    point(hand, this.end, 0.92, at).sub(this.end).normalize();
    this.weight.quaternion.setFromUnitVectors(Y, at);
    this.weight.scale.setScalar(show);
  }
  reset(): void { this.fresh = true; }
}
function point(a: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3): THREE.Vector3 {
  const s = 1 - t;
  out.set(s * s * a.x + 2 * s * t * mid.x + t * t * b.x, s * s * a.y + 2 * s * t * mid.y + t * t * b.y, s * s * a.z + 2 * s * t * mid.z + t * t * b.z);
  out.y = Math.max(0.07, out.y);
  return out;
}

const orbit = (angle: number, radius: number, height: number): void => { want.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius); };
/** In the upright plane ahead: 0 is level in front, a quarter turn is overhead. */
const tumble = (angle: number, radius: number): void => { want.set(-0.25, Math.max(0.42, 1.9 + Math.sin(angle) * radius), Math.cos(angle) * radius); };
const ease = (t: number): number => { const k = THREE.MathUtils.clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const lerp = THREE.MathUtils.lerp;

/**
 * The anchor's path for each blow. It is drawn back through the wind-up and lands, at full stretch, the moment the
 * blow does. Returns how hard the rope should chase it.
 */
function swing(beat: Beat, time: number): number {
  const { anim, phase, t, left } = beat;
  const lead = anim === 'spin' ? 0.42 : 0.26;
  /** 0-1 across the swing itself, then on into the follow-through. */
  const s = phase === 'w' ? ease(1 - left / lead) : 1;
  const on = phase === 'a' ? ease(t / 0.22) : 0;
  const fast = phase === 'a' || (phase === 'w' && left < lead);
  if (anim === 'slashR' || anim === 'sweep' || anim === 'slashL') {
    const side = anim === 'slashL' ? 1 : -1, low = anim === 'sweep';
    const R = low ? 5 : 4.3;
    orbit(side * (lerp(2.35, -0.05, s) - on * (low ? 2.1 : 1.7)), R * lerp(0.6, 1, s), low ? lerp(0.9, 0.45, s) : lerp(2.1, 1.25, s) - on * 0.3);
    return fast ? 40 : 9;
  }
  if (anim === 'spin') {
    orbit(-lerp(0.6, -5.9, s) - 6.28 - on * 1.8, lerp(2.4, 4.6, s), 1.2);
    return fast ? 40 : 9;
  }
  if (anim === 'overhead' || anim === 'slam' || anim === 'leap' || anim === 'cast') {
    const R = anim === 'cast' ? 2.6 : anim === 'leap' ? 4 : 4.8;
    tumble(lerp(2.35, -0.55, s), lerp(2.3, R, s));
    return fast ? 40 : 8;
  }
  if (anim === 'rise') { tumble(lerp(-2.6, 0.45, s) + on * 0.9, lerp(2.4, 4.4, s)); return fast ? 40 : 8; }
  if (anim === 'thrust' || anim === 'grab' || anim === 'charge') {
    const R = anim === 'thrust' ? 5.6 : 3;
    want.set(lerp(-1.3, -0.1, s), lerp(1.7, 1.25, s), lerp(-1.5, R, s));
    return fast ? 40 : 7;
  }
  if (anim === 'throw' || anim === 'shoot' || anim === 'roar') {
    const a = time * (anim === 'roar' ? 7 : 11);
    want.set(-0.6 + Math.sin(a) * 1.5, 3.6 + Math.sin(a * 0.5) * 0.15, Math.cos(a) * 1.5);
    return 30;
  }
  want.set(-1.3, 0.45, 0.95);
  return 8;
}

export function gaoler(): Body {
  const body = new Body(3.0, { thigh: 0.66, shin: 0.64, ankle: 0.17, hipWidth: 0.6, hipsToSpine: 0.18, spineToChest: 0.32, chestToNeck: 0.46, neckToHead: 0.06, shoulderWidth: 1.16, shoulderUp: 0.29, upperArm: 0.56, foreArm: 0.56 },
    { hold: 'blade', weight: 0.9, hunch: 0.55, armSpread: 0.2 });
  body.shade = 1.1;
  const map = atlas('gaoler', paintSheet);
  const hips = body.at('hips'), spine = body.at('spine'), chest = body.at('chest'), neck = body.at('neck'), head = body.at('head');
  const k = body.skin;

  const torso = (y: number, rx: number, rz: number, s: Skin, z = 0): Ring => ({ p: [0, y, z], r: [rx, rz], s });
  k.loft('#ffffff', [
    torso(neck[1] + 0.06, 0.26, 0.2, 'chest', -0.04),
    torso(neck[1] - 0.08, 0.6, 0.38, 'chest', -0.05),
    torso(chest[1] + 0.2, 0.62, 0.45, 'chest'),
    torso(chest[1] - 0.02, 0.47, 0.37, 'chest', 0.02),
    torso(spine[1] + 0.06, 0.36, 0.3, ['spine', 'chest', 0.4]),
    torso(hips[1] + 0.08, 0.42, 0.34, 'hips'),
  ], { sides: 18, rect: PLATE, twist: -Math.PI });
  k.loft(IRON, [torso(hips[1] - 0.26, 0.3, 0.24, 'hips'), torso(hips[1] + 0.12, 0.4, 0.33, 'hips')], { sides: 12 });
  band(body, IRON, [0, hips[1] + 0.12, 0], 0.45, 0.37, 0.16, 'hips', 18);
  band(body, BRASS, [0, hips[1] + 0.2, 0], 0.455, 0.375, 0.035, 'hips', 18);
  // A lock for a buckle.
  k.ball(BRASS, [0, hips[1] + 0.1, 0.37], [0.13, 0.14, 0.06], 'hips', { sides: 10, rows: 4 });
  k.ball(INKED, [0, hips[1] + 0.12, 0.425], [0.032, 0.032, 0.012], 'hips', { sides: 6, rows: 3 });
  k.tri(INKED, [-0.028, hips[1] + 0.05, 0.43], [0.028, hips[1] + 0.05, 0.43], [0, hips[1] + 0.11, 0.432], 'hips');
  // The collar: a broad iron yoke the helm is bolted to.
  k.loft(IRON_LIT, [torso(neck[1] - 0.07, 0.47, 0.37, 'chest', -0.01), torso(neck[1] + 0.05, 0.42, 0.34, 'chest', 0), torso(neck[1] + 0.13, 0.3, 0.27, 'chest', 0.02)], { sides: 16, along: HARD });
  band(body, BRASS, [0, neck[1] - 0.05, -0.01], 0.475, 0.375, 0.035, 'chest', 18);
  for (let i = -3; i <= 3; i++) k.ball(BRASS, [Math.sin(i * 0.42) * 0.45, neck[1] + 0.005, Math.cos(i * 0.42) * 0.355], [0.028, 0.028, 0.028], 'chest', { sides: 6, rows: 3 });

  // The helm: a cage, with something pale burning in it.
  const hy = head[1] + 0.27, hz = 0.1;
  k.ball(INKED, [0, hy - 0.03, hz - 0.02], [0.17, 0.2, 0.16], 'head', { sides: 10, rows: 6 });
  k.loft(FLESH, [{ p: [0, neck[1], 0], r: 0.17, s: 'chest' }, { p: [0, hy - 0.12, hz], r: 0.12, s: 'head' }], { sides: 8 });
  for (const s of [-1, 1]) body.glow.tri(CORE, [s * 0.03, hy, hz + 0.18], [s * 0.15, hy + 0.06, hz + 0.13], [s * 0.11, hy - 0.05, hz + 0.165], 'head');
  body.glow.ball(LIGHT, [0, hy - 0.14, hz + 0.13], [0.07, 0.1, 0.07], 'head', { sides: 8, rows: 5 });
  body.glow.ball(CORE, [0, hy - 0.14, hz + 0.19], [0.032, 0.05, 0.025], 'head', { sides: 6, rows: 3 });
  const R = 0.36;
  const bar = (a: number, y: number, r: number): V3 => [Math.sin(a) * r, hy + y, hz + Math.cos(a) * r];
  const profile: (readonly [number, number])[] = [[-0.26, R * 0.92], [-0.1, R], [0.13, R * 0.98], [0.33, R * 0.78], [0.45, R * 0.42], [0.5, 0.04]];
  const door = body.add('door', 'head', bar(0.95, 0, R)).name;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const on = Math.cos(a) > 0.6 ? door : 'head';
    rod(body, i % 3 ? IRON_LIT : VERD, profile.map(([y, r]) => bar(a, y, r)), [0.03, 0.03, 0.028, 0.025, 0.022, 0.02], on, { sides: 4 });
  }
  for (const [y, r, t] of [[-0.26, R * 0.93, 0.05], [0.13, R, 0.033], [0.4, R * 0.62, 0.026]] as const) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2;
      const on = y > -0.2 && Math.cos((a + b) / 2) > 0.6 ? door : 'head';
      rod(body, y < 0 ? BRASS : IRON_LIT, [bar(a, y, r), bar(b, y, r)], [t], on, { sides: 4 });
    }
  }
  // Hasp and lock on the little door.
  k.ball(BRASS, bar(0, 0.13, R + 0.035), [0.07, 0.085, 0.035], door, { sides: 8, rows: 4 });
  k.ball(INKED, bar(0, 0.14, R + 0.07), [0.018, 0.026, 0.008], door, { sides: 6, rows: 3 });
  // Spikes at the brow line and the great ring it was hauled about by.
  for (const s of [-1, 1]) {
    k.spike(IRON, [s * R * 0.95, hy + 0.14, hz], [s * (R + 0.34), hy + 0.33, hz - 0.08], 0.075, 'head', 4, VERD);
    k.spike(IRON, [s * R * 0.7, hy + 0.34, hz - 0.1], [s * (R + 0.08), hy + 0.62, hz - 0.2], 0.055, 'head', 4, VERD);
  }
  k.ball(BRASS, [0, hy + 0.52, hz], [0.09, 0.07, 0.09], 'head', { sides: 8, rows: 4 });
  hoop(body, BRASS, [0, hy + 0.7, hz], 0.15, 0.04, 'z', 'head', { segments: 12 });
  // What spills out once the door is torn open.
  const spill = body.add('spill', 'head', [0, hy, hz + 0.1]).name;
  body.hidden.push(spill);
  body.glow.ball(LIGHT, [0, hy, hz + 0.08], [0.16, 0.2, 0.14], spill, { sides: 10, rows: 6 });
  body.glow.ball(CORE, [0, hy + 0.02, hz + 0.21], [0.09, 0.13, 0.07], spill, { sides: 8, rows: 5 });
  for (const [ax, ay, len] of [[-0.9, 0.55, 0.75], [-0.35, 0.95, 0.55], [0.3, 0.85, 0.85], [0.95, 0.3, 0.6], [0.75, -0.55, 0.5], [-0.8, -0.4, 0.62], [0.05, -0.9, 0.45]] as const) {
    const n = Math.hypot(ax, ay), dx = ax / n, dy = ay / n;
    body.glow.tri(LIGHT, [dx * 0.12 - dy * 0.05, hy + dy * 0.12 + dx * 0.05, hz + 0.24], [dx * 0.12 + dy * 0.05, hy + dy * 0.12 - dx * 0.05, hz + 0.24], [dx * len, hy + dy * len, hz + 0.45], spill);
  }

  for (const side of ['L', 'R'] as const) {
    const x = sign(side), sh = body.at(`arm${side}`), el = body.at(`fore${side}`), wr = body.at(`hand${side}`);
    const fore = `fore${side}`, shin = `shin${side}`;
    const joint: Skin = ['chest', `arm${side}`, 0.55];
    arm(body, side, { color: FLESH, r: [0.19, 0.18, 0.11, 0.15, 0.1], sides: 10 });
    hand(body, side, FLESH, 0.23);
    // Bracer with a snapped shackle.
    k.loft(IRON_LIT, [{ p: [wr[0], el[1] - 0.1, 0], r: 0.165, s: fore }, { p: [wr[0], el[1] - 0.27, 0], r: 0.18, s: fore }, { p: [wr[0], wr[1] + 0.07, 0], r: 0.13, s: fore }], { sides: 10, along: HARD });
    for (const [dy, r] of [[el[1] - 0.12 - wr[1], 0.175], [0.09, 0.14]] as const) band(body, BRASS, [wr[0], wr[1] + dy, 0], r, r, 0.045, fore, 10);
    for (let i = 0; i < 2; i++) hoop(body, IRON_LIT, [wr[0] + x * 0.17, wr[1] + 0.05 - i * 0.14, -0.04], 0.08, 0.025, i ? 'z' : 'x', fore, { segments: 7 });
    // Shoulder: the jailed side carries a reef, the other a plain dome.
    k.ball(side === 'L' ? VERD_DEEP : VERD, [sh[0] + x * 0.05, sh[1] + 0.06, 0], [0.32, 0.27, 0.34], joint, { sides: 12, rows: 6 });
    band(body, BRASS, [sh[0] + x * 0.07, sh[1] - 0.04, 0], 0.325, 0.345, 0.05, joint, 14);
    band(body, IRON, [sh[0] + x * 0.11, sh[1] - 0.14, 0], 0.27, 0.3, 0.11, joint, 14);
    if (side === 'R') for (const [dx, dy, dz] of [[-0.16, 0.28, 0.12], [-0.27, 0.12, 0.02], [-0.18, 0.24, -0.16]] as const) k.spike(IRON_LIT, [sh[0] + dx * 0.7, sh[1] + dy * 0.8, dz], [sh[0] + dx * 1.8, sh[1] + dy * 1.6, dz * 1.6], 0.085, joint, 4, BRASS);

    leg(body, side, { color: CLOTH, r: [0.24, 0.23, 0.15, 0.17, 0.11], sides: 10 });
    const kn = body.at(shin), an = body.at(`foot${side}`);
    k.loft(IRON_LIT, [
      { p: [an[0], kn[1] + 0.14, 0.04], r: [0.09, 0.1], s: shin }, { p: [an[0], kn[1] - 0.04, 0.03], r: [0.19, 0.2], s: shin }, { p: [an[0], kn[1] - 0.3, 0], r: [0.17, 0.18], s: shin },
      { p: [an[0], an[1] + 0.12, 0], r: [0.15, 0.16], s: shin }, { p: [an[0], an[1], 0], r: [0.2, 0.21], s: shin },
    ], { sides: 10, along: HARD });
    for (const y of [kn[1] - 0.04, an[1] + 0.1]) band(body, BRASS, [an[0], y, 0.015], 0.195, 0.205, 0.045, shin, 10);
    k.spike(VERD, [an[0], kn[1], 0.17], [an[0] + x * 0.07, kn[1] + 0.2, 0.36], [0.08, 0.06], shin, 4);
    foot(body, side, IRON, 0.2, 0.46);
  }
  const barnacle = (p: V3, out: V3, r: number, s: Skin): void => {
    const q: V3 = [p[0] + out[0] * r * 1.25, p[1] + out[1] * r * 1.25, p[2] + out[2] * r * 1.25];
    k.loft(SHELL, [{ p, r: r, s }, { p: q, r: r * 0.55, s }], { sides: 7, open: true });
    k.loft(INKED, [{ p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], r: r * 0.62, s }, { p: [q[0] - out[0] * 0.01, q[1] - out[1] * 0.01, q[2] - out[2] * 0.01], r: r * 0.5, s }], { sides: 6 });
  };
  const sl = body.at('armL'), jl: Skin = ['chest', 'armL', 0.55];
  for (const [x, y, z, r] of [[0.2, 0.28, 0.12, 0.11], [0.32, 0.15, -0.05, 0.09], [0.08, 0.32, -0.12, 0.085], [0.28, 0.06, 0.22, 0.065], [0.12, 0.2, 0.28, 0.055]] as const) {
    const n = Math.hypot(x, y + 0.05, z);
    barnacle([sl[0] + x, sl[1] + y, z], [x / n, (y + 0.05) / n, z / n], r, jl);
  }
  for (const [x, y, z, r] of [[-0.33, chest[1] + 0.02, 0.33, 0.08], [-0.4, chest[1] - 0.14, 0.22, 0.055], [0.22, spine[1] + 0.02, 0.29, 0.06]] as const) barnacle([x, y, z], [x * 1.4, 0.1, 0.8], r, 'chest');
  for (const [x, y, z, r] of [[0.2, 0.2, -0.4, 0.12], [-0.05, 0.3, -0.42, 0.1], [0.12, -0.02, -0.4, 0.08]] as const) barnacle([x, chest[1] + y, z], [x, 0.2, -0.95], r, 'chest');
  // Coral, crowding up behind the right shoulder.
  const branch = (pts: readonly V3[], r: number, s: Skin): void => rod(body, CORAL, pts, pts.map((_, i) => r * 1.25 * (1 - (i / pts.length) * 0.75)), s, { sides: 5, colors: ['#9a2c24', CORAL, CORAL, '#ff9a5c'] });
  const sr = body.at('armR'), jr: Skin = ['chest', 'armR', 0.5];
  const c0: V3 = [sr[0] + 0.14, sr[1] + 0.2, -0.18];
  branch([[c0[0] - 0.1, c0[1] - 0.02, 0.06], [c0[0] - 0.42, c0[1] + 0.14, 0.1], [c0[0] - 0.6, c0[1] + 0.38, 0.12]], 0.07, jr);
  branch([c0, [c0[0] - 0.14, c0[1] + 0.26, -0.26], [c0[0] - 0.2, c0[1] + 0.5, -0.25], [c0[0] - 0.33, c0[1] + 0.68, -0.22]], 0.085, jr);
  branch([[c0[0] - 0.14, c0[1] + 0.26, -0.26], [c0[0] - 0.4, c0[1] + 0.33, -0.3], [c0[0] - 0.52, c0[1] + 0.52, -0.3]], 0.055, jr);
  branch([[c0[0] - 0.2, c0[1] + 0.48, -0.25], [c0[0] - 0.08, c0[1] + 0.66, -0.3], [c0[0] - 0.09, c0[1] + 0.82, -0.34]], 0.045, jr);
  branch([c0, [c0[0] + 0.18, c0[1] + 0.24, -0.34], [c0[0] + 0.13, c0[1] + 0.45, -0.42]], 0.055, jr);
  branch([[sr[0] - 0.1, sr[1] + 0.2, 0], [sr[0] - 0.34, sr[1] + 0.34, -0.02], [sr[0] - 0.38, sr[1] + 0.55, 0.02]], 0.06, jr);

  // Skirt of sodden cloth between iron tassets, on springs.
  const flaps = [[0, 0.33], [0.36, 0.05], [-0.36, 0.05], [0, -0.3]] as const;
  flaps.forEach(([fx, fz], i) => {
    const side = Math.abs(fx) > 0.1;
    const names = body.chain(`flap${i}`, 'hips', [[fx, hips[1] + 0.02, fz], [fx * 1.15, hips[1] - 0.34, fz * 1.18], [fx * 1.25, hips[1] - 0.72, fz * 1.25]], { stiff: 0.5, gravity: 3 });
    const w = side ? 0.16 : 0.25;
    const row = (y: number, out: number, wide: number, drop: number): V3[] => [-1, -0.5, 0, 0.5, 1].map((u, c) => {
      const py = y + (c % 2 ? drop : 0);
      return side ? [fx * out, py, fz + u * wide] : [fx + u * wide, py, fz * out];
    });
    k.sheet('#ffffff', [row(hips[1] + 0.04, 1, w, 0), row(hips[1] - 0.34, 1.16, w * 1.15, 0), row(hips[1] - (side ? 0.62 : 0.78), 1.28, w * 1.22, 0.13)], (r) => (r === 0 ? 'hips' : names[r - 1]!), SKIRT);
  });
  // The keys: a hoop as wide as a shield with every cell's key on it.
  const ringAt: V3 = [0.5, hips[1] - 0.02, 0.18];
  const keys = body.chain('keys', 'hips', [ringAt, [0.56, hips[1] - 0.6, 0.22]], { stiff: 0.25, gravity: 5, damp: 0.92 })[0]!;
  hoop(body, BRASS, [ringAt[0] + 0.05, ringAt[1] - 0.2, ringAt[2]], 0.22, 0.036, 'x', keys, { segments: 12 });
  for (const [dz, lean, len] of [[-0.17, -0.3, 0.42], [-0.04, -0.06, 0.56], [0.1, 0.16, 0.48], [0.19, 0.42, 0.36]] as const) {
    const a: V3 = [ringAt[0] + 0.07, ringAt[1] - 0.34, ringAt[2] + dz];
    const b: V3 = [a[0] + 0.03, a[1] - len, a[2] + lean * len * 0.6];
    hoop(body, BRASS, [a[0], a[1] - 0.04, a[2]], 0.055, 0.022, 'x', keys, { segments: 8 });
    rod(body, BRASS, [[a[0], a[1] - 0.08, a[2] + lean * 0.03], b], [0.028], keys, { sides: 5 });
    for (const [t, w] of [[0.72, 0.13], [0.94, 0.1]] as const) {
      const p: V3 = [a[0] + 0.03 * t, a[1] - len * t, a[2] + lean * len * 0.6 * t];
      rod(body, BRASS, [p, [p[0], p[1] + 0.01, p[2] + w]], [0.03, 0.022], keys, { sides: 4 });
    }
  }

  // The haft in the right hand.
  const w = body.weapon;
  w.loft(IRON, [{ p: [0, 0, -0.34], r: 0.06, s: 'root' }, { p: [0, 0, 0.55], r: 0.06, s: 'root' }], { sides: 8, along: HARD });
  for (const [z, r] of [[-0.34, 0.095], [-0.14, 0.078], [0.14, 0.078], [0.48, 0.09]] as const) w.loft(BRASS, [{ p: [0, 0, z], r, s: 'root' }, { p: [0, 0, z + 0.07], r, s: 'root' }], { sides: 8, along: HARD });
  hoop(body, BRASS, [0, 0, 0.64], 0.09, 0.03, 'x', 'root', { weapon: true, segments: 10 });

  // The chain and the anchor, moved by hand each frame. They hang on the root so their space is the body's.
  const chain = (name: string, count: number, size: number): THREE.Object3D[] => Array.from({ length: count }, (_, i) => {
    const p: V3 = [-1.5, 1, 0];
    const bone = body.add(`${name}${i}`, 'root', p);
    link(k, i % 2 ? IRON_LIT : BRONZE, p, size * 0.64, size * 0.4, size * 0.19, i % 2 === 1, bone.name);
    return bone;
  });
  const links = chain('link', 20, 0.25);
  const home: V3 = [-1.5, 1, 0];
  const anchor = body.add('anchor', 'root', home);
  const A = anchor.name;
  const p = (x: number, y: number, z = 0): V3 => [home[0] + x, home[1] + y, home[2] + z];
  hoop(body, BRASS, p(0, 0.5), 0.12, 0.038, 'z', A, { segments: 10 });
  k.loft(IRON_LIT, [{ p: p(0, 0.42), r: 0.085, s: A }, { p: p(0, 0.05), r: 0.11, s: A }, { p: p(0, -0.34), r: 0.14, s: A }], { sides: 8, along: HARD });
  k.loft(VERD, [{ p: p(-0.36, 0.26), r: 0.05, s: A }, { p: p(0, 0.28), r: 0.075, s: A }, { p: p(0.36, 0.26), r: 0.05, s: A }], { sides: 6, along: HARD });
  for (const s of [-1, 1]) {
    k.ball(BRASS, p(s * 0.38, 0.26), [0.07, 0.07, 0.07], A, { sides: 6, rows: 3 });
    // The flukes: thick arms curling up into broad barbs.
    k.loft(IRON_LIT, [
      { p: p(0, -0.34), r: [0.13, 0.13], s: A }, { p: p(s * 0.27, -0.44), r: [0.11, 0.11], s: A }, { p: p(s * 0.5, -0.29), r: [0.09, 0.09], s: A }, { p: p(s * 0.58, -0.02), r: [0.07, 0.07], s: A },
    ], { sides: 6 });
    k.loft(VERD, [{ p: p(s * 0.57, -0.1), r: [0.17, 0.06], s: A }, { p: p(s * 0.62, 0.1), r: [0.1, 0.045], s: A }, { p: p(s * 0.55, 0.34), r: 0.004, s: A, c: SHELL }], { sides: 4, along: HARD });
    k.spike(BRASS, p(s * 0.44, -0.38), p(s * 0.72, -0.56), 0.08, A, 4);
    k.spike(BRASS, p(s * 0.1, -0.02), p(s * 0.34, 0.05), 0.05, A, 4);
    k.spike(BRASS, p(0, -0.3, s * 0.1), p(0, -0.42, s * 0.42), 0.07, A, 4);
  }
  k.spike(BRASS, p(0, -0.4), p(0, -0.74), 0.11, A, 4);
  for (const s of [-1, 1]) body.glow.ball(LIGHT, p(0, -0.19, s * 0.12), [0.055, 0.08, 0.04], A, { sides: 8, rows: 4 });
  const hot = body.add('hot', A, p(0, -0.2)).name;
  body.hidden.push(hot);
  for (const s of [-1, 1]) {
    body.glow.ball(CORE, p(0, -0.19, s * 0.14), [0.1, 0.15, 0.045], hot, { sides: 8, rows: 4 });
    rod(body, LIGHT, [p(0, -0.34, s * 0.11), p(s * 0.27, -0.44, s * 0.115), p(s * 0.5, -0.29, s * 0.095), p(s * 0.58, -0.04, s * 0.075)], [0.03, 0.035, 0.028, 0.012], hot, { glow: true, sides: 4 });
    rod(body, LIGHT, [p(s * 0.66, -0.05), p(s * 0.69, 0.11), p(s * 0.55, 0.34)], [0.022, 0.025, 0.004], hot, { glow: true, sides: 4 });
  }
  // The point that hits, and where the ribbon starts.
  body.tip.position.set(0, -0.6, 0);
  anchor.add(body.tip);
  links[13]!.add(body.base);
  // The other end of the chain: a hooked bolt that stays clipped to the belt until the door breaks.
  const links2 = chain('tail', 9, 0.2);
  const bolt = body.add('bolt', 'root', home);
  k.ball(IRON_LIT, home, [0.19, 0.19, 0.19], bolt.name, { sides: 10, rows: 6 });
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.6, -0.6, 0.6], [-0.6, -0.6, -0.6], [0.6, 0.6, -0.5], [-0.6, 0.6, 0.5]] as const) k.spike(BRASS, p(x * 0.14, y * 0.14, z * 0.14), p(x * 0.36, y * 0.36, z * 0.36), 0.06, bolt.name, 4);
  body.glow.ball(LIGHT, p(0, 0.02, 0.17), [0.05, 0.07, 0.04], bolt.name, { sides: 6, rows: 3 });

  const butt = new THREE.Object3D();
  butt.position.set(0, 0, 0.68);
  body.rig.grip.add(butt);
  const rope = new Rope(links, anchor, 3.0, 0.25), rope2 = new Rope(links2, bolt, 1.7, 0.2);
  const beat = new Beat();
  const hold = new THREE.Vector3(), rest = new THREE.Vector3();
  const handL = body.bone('handL'), doorBone = body.bone(door), spillBone = body.bone(spill), hotBone = body.bone(hot);
  let opened = 0, gone = 0, life = 0;
  body.extra = (pose) => {
    const { dt, state, phase, time, stateTime, reduced, speed } = pose;
    // A clock that runs backwards means the body has been handed to a new fight.
    if (time < life - 1) { rope.reset(); rope2.reset(); opened = 0; }
    life = time;
    if (state === 'held') return;
    const broken = phase > 1 && (state !== 'shift' || stateTime > 1);
    opened += ((broken ? 1 : 0) - opened) * (1 - Math.exp(-9 * dt));
    if (!broken) opened = 0;
    beat.step(pose);
    // The door is torn back on one hinge and hangs askew.
    doorBone.rotation.set(opened * 0.35, opened * 2.1, -opened * 0.3);
    const flicker = reduced ? 0 : Math.sin(time * 13) * 0.05 + Math.sin(time * 7.3) * 0.04;
    spillBone.scale.setScalar(Math.max(0.001, opened * (1 + flicker)));
    hotBone.scale.setScalar(broken ? 1 : 0.001);
    glow(body, broken ? 1.45 + flicker * 2 : 1 + flicker);

    body.group.updateWorldMatrix(true, true);
    body.group.worldToLocal(butt.getWorldPosition(hold));
    const down = state === 'dying' || state === 'dead' || state === 'toppled' || state === 'down';
    let rate = 7;
    if (down) want.set(-1.3, 0.4, 0.9);
    else if (beat.phase === 'w' || beat.phase === 'a') rate = swing(beat, time);
    else {
      // Dragged behind when he walks.
      want.set(-1.3, 0.45, 0.95 - Math.min(2, speed * 0.6));
      rate = beat.phase === 'r' ? 4.5 : 7;
      if (state === 'shift' || state === 'intro') { const a = time * 6; want.set(-0.5 + Math.sin(a) * 1.7, 3.5, Math.cos(a) * 1.7); rate = 9; }
    }
    // A thrown anchor is the shot itself, so the one in hand is gone until it is hauled back.
    const thrown = beat.anim === 'throw' && (beat.phase === 'a' || (beat.phase === 'r' && beat.t < 0.45));
    gone += ((thrown ? 0 : 1) - gone) * (1 - Math.exp(-(thrown ? 60 : 12) * dt));
    rest.copy(want);
    rope.step(hold, rest, rate, dt, Math.max(0.001, gone));

    body.group.worldToLocal(handL.getWorldPosition(hold));
    hold.y -= 0.12;
    if (broken && !down) {
      // Once the door is gone he works both ends: the bolt answers the anchor from the far side.
      if (beat.phase === 'w' || beat.phase === 'a') rest.set(-rope.end.x * 0.5, Math.max(0.6, 3 - rope.end.y), -rope.end.z * 0.45);
      else { const a = time * 5.5; rest.set(hold.x + Math.sin(a) * 1.05, hold.y + 0.35, hold.z + Math.cos(a) * 1.05); }
      rope2.step(hold, rest, 20, dt, 1);
    } else {
      rest.set(hold.x + 0.12, Math.max(0.25, hold.y - 0.85), hold.z + 0.05);
      rope2.step(hold, rest, 10, dt, 1);
    }
  };
  return body.finish(map);
}
