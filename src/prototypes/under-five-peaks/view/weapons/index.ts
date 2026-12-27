/**
 * Sixteen weapons, five picks, four gourds. The grip point is the origin and +Y runs to the tip. Long ones have about a
 * tile of shaft below the grip, so they can stand on the ground beside the hero.
 */
import type { Group } from 'three';
import type { GourdId, PickId, WeaponId } from '../../ids';
import type { WeaponModel } from '../rig';
import type { V3 } from '../kit';
import { curve, Forge, ring } from './parts';

const BUTT = -1.0, { PI, sin, cos } = Math;

const WEAPON: Record<WeaponId, () => WeaponModel> = {
  /** A clothes pole with a crossbar, and somebody's shirt still pegged to it. */
  laundrypole() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 2.35, 0.085, p.bamboo); f.band(0, 0.4, 0.11, p.cord);
    b.tube({ points: [[0, 1.98, -0.5], [0, 2.06, 0.55]], radii: 0.06, sides: 5, patch: p.wood }).box({ at: [0, 2.0, 0], size: [0.2, 0.16, 0.2], color: '#c9b48a' }).tube({ points: [[0, 2.32, 0], [0, 2.52, 0.16]], radii: [0.075, 0.05], patch: p.bamboo }).tube({ points: [[0, 2.32, 0], [0, 2.46, -0.15]], radii: [0.07, 0.04], patch: p.bamboo });
    const cloth = f.loose([0, 2.02, -0.25], [0, PI / 2, 0], 1, 0.7, (c) => c.box({ size: [0.52, 0.4, 0.06], from: 'top', taper: 1, faces: { front: { ...p.cloth, v0: (p.cloth.v0 + p.cloth.v1) / 2 }, back: { ...p.cloth, v0: (p.cloth.v0 + p.cloth.v1) / 2 } }, color: '#d8cdb4' }).box({ at: [-0.2, 0.03, 0], size: [0.07, 0.17, 0.12], color: '#8a5a3a' }).box({ at: [0.2, 0.03, 0], size: [0.07, 0.17, 0.12], color: '#8a5a3a' }));
    f.loose([0, -0.38, 0], [0.1, 0, 0], 1, 0.9, (c) => c.box({ size: [0.52, 0.42, 0.05], from: 'top', patch: { ...p.cloth, v1: (p.cloth.v0 + p.cloth.v1) / 2 } }), cloth);
    return f.model(2.45);
  },
  /** Living bamboo, a little bent, and still in leaf. */
  greennode() {
    const f = new Forge(), { p, b } = f; b.tube({ points: [[0, BUTT, -0.02], [0, 0, 0], [0, 1.1, 0.02], [0, 2.0, -0.06], [0, 2.6, -0.24]], radii: [0.11, 0.1, 0.095, 0.085, 0.05], sides: 6, patch: p.green });
    for (const [y, r, z] of [[-0.62, 0.15, 0], [0.42, 0.14, 0], [1.1, 0.14, 0.02], [1.72, 0.125, -0.02]] as const) b.lathe({ at: [0, y, z], profile: [[r * 0.65, -0.05], [r, 0], [r * 0.65, 0.05]], sides: 6, color: '#5a6a3c' });
    const leaf = (at: V3, rx: number, ry: number, s: number, l = 0.45): void => { f.loose(at, [rx, ry, 0], l, 0.4, (c) => { c.poly({ points: [[-0.11 * s, 0, 0], [0.11 * s, 0, 0], [0.13 * s, 0.62 * s, 0.05], [-0.13 * s, 0.62 * s, 0.05]], patch: p.leaf }).poly({ points: [[0, 0, -0.08 * s], [0, 0, 0.08 * s], [0, 0.6 * s, 0.13 * s], [0, 0.6 * s, -0.03 * s]], patch: p.leaf }); }); };
    leaf([0, 2.5, -0.2], 1.5, 0.3, 1.0); leaf([0, 2.55, -0.22], 0.35, -0.4, 1.0); leaf([0, 2.42, -0.18], -1.3, 0.3, 1.05); leaf([0, 2.28, -0.13], 2.15, -0.2, 0.85); leaf([0, 1.12, 0.06], 0.95, 0.2, 0.8); leaf([0, 2.3, -0.16], -2.1, 0.1, 0.8);
    return f.model(2.65);
  },
  /** A monk's staff: one big ring, six small ones, all of them loose. */
  almsrattle() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 1.62, 0.075, p.darkwood); f.band(0, 0.44, 0.1, p.wrap); f.band(BUTT + 0.08, 0.18, 0.11, p.bronze); f.band(1.5, 0.22, 0.13, p.bronze);
    b.tube({ points: ring(10, 0.46, [0, 2.02, 0]), radii: 0.075, sides: 5, patch: p.bronze }).tube({ points: [[0, 1.55, 0], [0, 2.36, 0]], radii: [0.07, 0.06], patch: p.bronze }).lathe({ at: [0, 2.46, 0], profile: [[0.06, 0], [0.15, 0.12], [0.03, 0.36]], sides: 5, patch: p.gilt }).lathe({ at: [0, 1.96, 0], profile: [[0.05, -0.1], [0.14, 0], [0.05, 0.12]], sides: 5, patch: p.gilt });
    for (const [i, a] of [-0.5, -0.05, 0.45, PI + 0.5, PI + 0.05, PI - 0.45].entries()) f.loose([0, 2.02 + sin(a) * 0.46, cos(a) * 0.46], [0, 0, i % 2 ? 0.15 : -0.1], 0.9, 0.22, (c) => c.tube({ points: ring(6, 0.13, [0, -0.13, 0]), radii: 0.042, sides: 4, patch: p.gilt }));
    f.loose([0, 1.44, -0.08], [0.2, 0, 0], 0.9, 0.5, (c) => c.box({ size: [0.1, 0.5, 0.1], taper: 0.5, from: 'top', color: '#b5382e' }));
    return f.model(2.75);
  },
  /** A whip that was a tongue, rolled up at the end, tacky. */
  frogtongue() {
    const f = new Forge(), { p, b } = f; f.pole(-0.85, 0.72, 0.09, p.toad, b, 0.13); f.band(-0.85, 0.2, 0.14, p.toad); f.band(0, 0.36, 0.125, p.cord);
    b.lathe({ at: [0, 0.68, 0], profile: [[0.12, 0], [0.24, 0.16], [0.26, 0.3], [0.13, 0.36]], sides: 6, squash: 1.15, patch: p.toad }); for (const x of [-1, 1]) b.box({ at: [x * 0.17, 1.0, 0.02], size: [0.12, 0.13, 0.13], color: '#d9b04a' }).box({ at: [x * 0.225, 1.0, 0.03], size: [0.03, 0.07, 0.06], color: '#1c1614' });
    const pts: V3[] = [[0, 0.98, 0], [0, 1.3, 0.1], [0, 1.62, 0.05], [0, 1.92, -0.12], [0, 2.24, -0.16]]; for (let i = 0; i <= 11; i++) { const a = PI + 0.2 - i * 0.62, r = 0.4 - i * 0.026; pts.push([0, 2.42 + sin(a) * r, 0.2 + cos(a) * r]); }
    b.tube({ points: pts, radii: pts.map((_, i) => (i < 5 ? 0.095 : 0.09 - i * 0.0015)), sides: 5, patch: p.tongue }).lathe({ at: [0, pts.at(-1)![1], pts.at(-1)![2]], profile: [[0.03, -0.12], [0.15, 0], [0.03, 0.12]], sides: 6, color: '#d9707a' });
    return f.model(2.8);
  },
  /** Half a jaw on a stick. The teeth do the work. */
  jawbone() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 1.35, 0.085, p.wood); f.band(0, 0.44, 0.12, p.wrap); f.band(1.05, 0.4, 0.15, p.cord);
    // the hinge end runs up the shaft, then the jaw sweeps forwards
    const top = curve(7, (t) => [-0.18 + t * 1.12, 1.55 + sin(t * 2.4) * 0.62 + t * 0.04]), low = curve(7, (t) => [0.0 + t * 0.94, 1.02 + sin(t * 2.2) * 0.55 + t * 0.36]);
    f.blade(low, top, 0.26, { face: '#cfc0a0', sharp: '#b7a57e', back: '#e2d6ba' });
    b.box({ at: [0, 1.78, -0.26], rot: [-0.5, 0, 0], size: [0.24, 0.62, 0.24], taper: 0.55, patch: p.bone }).box({ at: [0, 1.28, -0.08], size: [0.3, 0.52, 0.32], taper: 0.8, patch: p.bone });
    for (let i = 0; i < 6; i++) { const t = 0.24 + i * 0.145, q = low[0]!, y = 1.02 + sin(t * 2.2) * 0.55 + t * 0.36; b.box({ at: [0, y + 0.01, q[0] + t * 0.94], rot: [0.35 - t * 0.9, 0, 0], size: [0.15, i === 5 ? 0.36 : 0.22, 0.12], taper: 1.0, from: 'top', color: i % 2 ? '#efe6cc' : '#e0d2ac' }).box({ at: [0, y - 0.2, q[0] + t * 0.94], rot: [0.35 - t * 0.9, 0, 0], size: [0.08, 0.1, 0.06], taper: 2, from: 'top', color: '#9f8d6c' }); }
    return f.model(2.25);
  },
  /** An hourglass the size of a head. It never quite runs out. */
  sandglass() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 1.4, 0.08, p.darkwood); f.band(0, 0.4, 0.11, p.cord); f.band(BUTT + 0.08, 0.16, 0.11, p.bronze); f.band(1.3, 0.16, 0.14, p.bronze);
    for (const [y, w] of [[1.42, 0.66], [2.42, 0.6]] as const) b.lathe({ profile: [[0, y], [w / 2 + 0.06, y], [w / 2 + 0.06, y + 0.11], [0, y + 0.12]], sides: 8, patch: p.darkwood, color: '#ffe8d8' });
    b.lathe({ profile: [[0.26, 1.54], [0.27, 1.72], [0.07, 1.96]], sides: 8, patch: p.sand }).lathe({ profile: [[0.07, 1.96], [0.2, 2.13]], sides: 8, patch: p.sand }).lathe({ profile: [[0.2, 2.13], [0.27, 2.24], [0.26, 2.42]], sides: 8, patch: p.glass });
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; b.box({ at: [sin(a) * 0.31, 1.98, cos(a) * 0.31], size: [0.075, 0.9, 0.075], color: '#76572e' }); }
    b.lathe({ at: [0, 2.54, 0], profile: [[0.09, 0], [0.13, 0.08], [0.02, 0.28]], sides: 5, patch: p.gilt });
    const sand = f.node([0, 1.96, 0], (c) => c.box({ size: [0.05, 0.36, 0.05], from: 'top', color: '#eccb88', glow: 0.3 }));
    return f.model(2.7, (focus, time) => { sand.scale.set(1, 1, 1 + focus * 0.4); sand.rotation.y = time * 3; });
  },
  /** A spade for the travellers, a moon for the wolves. */
  crescent() {
    const f = new Forge(), { p, b } = f; f.pole(-0.68, 1.75, 0.08, p.wood); f.band(0, 0.44, 0.11, p.wrap); f.band(1.66, 0.26, 0.14, p.iron); f.band(-0.6, 0.2, 0.14, p.iron);
    const arc = (r: number, y: number, half: number) => curve(8, (t) => { const a = -PI / 2 - half + t * half * 2; return [cos(a) * r, y + sin(a) * r]; });
    f.blade(arc(0.72, 2.34, 1.75), curve(8, (t) => { const a = -PI / 2 - 1.95 + t * 3.9; return [cos(a) * 0.5, 2.5 + sin(a) * 0.5]; }), 0.13, { face: '#8d949c', sharp: '#767d86', back: '#dfe4e2' });
    b.lathe({ at: [0, 1.72, 0], profile: [[0.12, -0.1], [0.16, 0], [0.1, 0.12]], sides: 6, patch: p.gilt });
    const L = [[0.13, -0.66], [0.28, -0.74], [0.27, -1.0], [0, -1.1]] as const, R = L.map(([z, y]) => [-z, y] as const); f.blade(L, R, 0.12, { face: '#6a6f78', sharp: '#a4abb4', back: '#a4abb4' });
    f.loose([0, 1.58, -0.1], [0.2, 0, 0], 0.9, 0.5, (c) => c.box({ size: [0.09, 0.46, 0.1], taper: 0.5, from: 'top', color: '#7e4a30' }));
    return f.model(2.7);
  },
  /** A long dry leaf of a blade with three finger holes. */
  whistlereed() {
    const f = new Forge(), { p, b } = f; f.pole(-0.72, 0.5, 0.085, p.bamboo); f.band(0, 0.6, 0.11, p.wrap); b.box({ at: [0, 0.55, 0], size: [0.16, 0.13, 0.5], taper: 0.8, patch: p.bronze });
    const at: V3[] = [[0, 0.6, -0.17], [0, 0.6, 0.2], [0, 2.75, 0.34], [0, 2.4, -0.08]];
    for (const x of [-0.05, 0.05]) b.poly({ points: at.map(([, y, z]) => [x, y, z] as V3), patch: { ...p.reed, u0: p.reed.u1, u1: p.reed.u0 } });
    for (const [i, j, c] of [[1, 2, '#ece6bc'], [2, 3, '#ece6bc'], [3, 0, '#8b8455']] as const) { const a = at[i]!, d = at[j]!; b.poly({ points: [[-0.06, a[1], a[2]], [0.06, a[1], a[2]], [0.06, d[1], d[2]], [-0.06, d[1], d[2]]], color: c }); }
    for (const [z, l, r] of [[0.02, 0.62, 0.3], [-0.04, 0.5, -0.1]] as const) f.loose([0, -0.7, z], [r, 0, 0], 0.95, 0.5, (c) => c.box({ size: [0.07, l, 0.13], taper: 1.5, from: 'top', color: r > 0 ? '#a8653a' : '#7e4a30' }));
    return f.model(2.75);
  },
  /** A spindle full of thread, and the thread has somewhere to be. */
  silkspindle() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 1.4, 0.07, p.darkwood); f.band(0, 0.4, 0.1, p.silk); b.lathe({ profile: [[0, 1.24], [0.33, 1.27], [0.33, 1.36], [0, 1.4]], sides: 8, patch: p.gilt, color: '#cbb6a0' });
    b.lathe({ profile: [[0.12, 1.38], [0.36, 1.72], [0.31, 1.95], [0.09, 2.3]], sides: 8, patch: p.silk }).lathe({ profile: [[0.09, 2.28], [0.075, 2.5], [0, 2.92]], sides: 5, patch: p.black }).lathe({ at: [0, -0.92, 0], profile: [[0.05, 0.06], [0.17, 0], [0.04, -0.14]], sides: 6, patch: p.gilt });
    let at = f.loose([0, 1.62, -0.3], [0.9, 0, 0], 0.8, 0.5, (c) => c.box({ size: [0.075, 0.44, 0.075], from: 'top', color: '#d8d0dc' }));
    for (let i = 0; i < 3; i++) at = f.loose([0, -0.42, 0], [-0.12, 0, 0], 1, 0.6 + i * 0.12, (c) => { c.box({ size: [0.07, 0.42, 0.07], from: 'top', color: i % 2 ? '#d8d0dc' : '#a596b4' }); if (i === 2) c.box({ at: [0, -0.42, 0], rot: [0.7, 0, 0], size: [0.14, 0.16, 0.14], color: '#b59a4e' }); }, at);
    return f.model(2.9);
  },
  /** A folded forelimb: long shin, toothed scythe. */
  mantishook() {
    const f = new Forge(), { p, b } = f; b.tube({ points: [[0, -0.95, 0.1], [0, 0, 0], [0, 1.0, -0.04], [0, 1.72, -0.18]], radii: [0.06, 0.085, 0.1, 0.13], sides: 5, patch: p.mantis }); f.band(0, 0.44, 0.115, p.wrap); b.lathe({ at: [0, 1.76, -0.17], profile: [[0.08, -0.14], [0.2, 0], [0.08, 0.16]], sides: 6, patch: p.mantis });
    const back = curve(7, (t) => { const a = 2.15 - t * 2.35; return [0.33 + cos(a) * 0.94, 1.34 + sin(a) * 0.8 + 0.02]; }), edge = curve(7, (t) => { const a = 2.15 - t * 2.35; return [0.33 + cos(a) * (0.6 + t * 0.34), 1.32 + sin(a) * (0.5 + t * 0.28)]; });
    f.blade(edge, back, 0.15, { face: '#8a9a58', sharp: '#dfe3b6', back: '#5d6b46' });
    for (let i = 1; i < 6; i++) { const q = edge[i]!; b.box({ at: [0, q[1], q[0]], rot: [0.9 + i * 0.36, 0, 0], size: [0.1, 0.17, 0.1], taper: 0.2, from: 'base', color: '#efe6cc' }); }
    b.box({ at: [0, 0.8, -0.08], rot: [-1.0, 0, 0], size: [0.1, 0.26, 0.1], taper: 0.2, from: 'base', color: '#5d6b46' }).box({ at: [0, 1.2, -0.12], rot: [-1.0, 0, 0], size: [0.1, 0.3, 0.1], taper: 0.2, from: 'base', color: '#5d6b46' });
    return f.model(2.2);
  },
  /** A lamp for the drowned. The bud opens as focus builds. */
  lotuslantern() {
    const f = new Forge(), { p, b } = f; b.tube({ points: [[0, BUTT, 0], [0, 0, 0], [0, 1.1, 0.03], [0, 1.72, 0]], radii: [0.08, 0.075, 0.075, 0.1], sides: 6, patch: p.jade }); f.band(0, 0.4, 0.105, p.cord);
    b.lathe({ profile: [[0.08, 1.62], [0.28, 1.76], [0.17, 1.86]], sides: 6, color: '#3f7d6e' }); for (const s of [1, -1]) b.poly({ points: [[0, 1.3, s * 0.05], [0.17 * s, 1.42, s * 0.3], [0, 1.52, s * 0.56], [-0.17 * s, 1.42, s * 0.3]], color: '#5f9a80' });
    const core = f.node([0, 2.08, 0], (c) => c.lathe({ profile: [[0.04, -0.24], [0.2, -0.04], [0.16, 0.14], [0.02, 0.3]], sides: 6, color: '#ffdf9a', glow: 1 })), petals = [0, 1].flatMap((row) => Array.from({ length: 5 }, (_, i) => { const spin = f.node([0, 1.82, 0]); spin.rotation.y = ((i + row * 0.5) / 5) * PI * 2; const leaf = f.node([0, 0, row ? 0.17 : 0.13], (c) => c.poly({ points: [[-0.2, 0, 0], [0.2, 0, 0], [0.24, 0.4, 0.17], [-0.24, 0.4, 0.17]], patch: { ...p.petal, v1: (p.petal.v0 + p.petal.v1) / 2 }, glow: 0.35 }).poly({ points: [[-0.24, 0.4, 0.17], [0.24, 0.4, 0.17], [0.09, 0.86, -0.06], [-0.09, 0.86, -0.06]], patch: { ...p.petal, v0: (p.petal.v0 + p.petal.v1) / 2 }, glow: 0.35 }), spin); return { leaf, row }; }));
    f.loose([0, 1.62, -0.12], [0.2, 0, 0], 0.9, 0.5, (c) => c.box({ size: [0.05, 0.3, 0.06], from: 'top', color: '#d9a441' }).box({ at: [0, -0.32, 0], size: [0.13, 0.17, 0.13], color: '#b5382e' }));
    let open = 0;
    const model = f.model(2.75, (focus, time, charge) => { open += (Math.min(1, focus / 3 + charge * 0.4) - open) * 0.12; const beat = 1 + sin(time * 3) * 0.05 + open * 0.55; core.scale.set(beat, beat, beat); for (const { leaf, row } of petals) leaf.rotation.x = -0.02 + row * 0.1 + open * (0.6 + row * 0.45) + sin(time * 1.4 + row) * 0.025; });
    model.update!(0, 0, 0); return model;
  },
  /** Joints all the way up, and every one has legs. The far half moves by itself. */
  centipede() {
    const f = new Forge(), { p, b } = f; f.pole(-0.85, 0.4, 0.085, p.darkwood); f.band(0, 0.44, 0.115, p.wrap); b.tube({ points: [[0, -0.82, 0], [0, -1.02, 0.12]], radii: [0.09, 0.03], color: '#7e4a30' }).tube({ points: [[0, -0.82, 0], [0, -1.02, -0.12]], radii: [0.09, 0.03], color: '#7e4a30' });
    const seg = (c: typeof b, y: number, s: number): void => { c.lathe({ at: [0, y, 0], profile: [[0.07 * s, 0], [0.2 * s, 0.08], [0.17 * s, 0.26], [0.08 * s, 0.33]], sides: 6, squash: 0.95, patch: p.chitin }); for (const z of [-1, 1]) c.tube({ points: [[0, y + 0.16, z * 0.14 * s], [0, y + 0.3, z * 0.36 * s], [0, y + 0.14, z * 0.48 * s]], radii: [0.055, 0.055, 0.02], color: '#d38b4a' }); };
    for (let i = 0; i < 4; i++) seg(b, 0.42 + i * 0.32, 0.9 + (i % 2) * 0.08);
    let at = f.group, y = 1.7; for (let i = 0; i < 4; i++) { at = f.loose([0, y, 0], [0.13, 0, 0], 0.3, 0.22, (c) => { seg(c, 0, 0.98 - i * 0.05); if (i === 3) { c.lathe({ at: [0, 0.32, 0], profile: [[0.08, 0], [0.23, 0.12], [0.18, 0.3], [0.05, 0.36]], sides: 6, color: '#b5382e' }); for (const z of [-1, 1]) c.tube({ points: [[0, 0.5, z * 0.14], [0, 0.72, z * 0.26], [0, 0.86, z * 0.08]], radii: [0.065, 0.055, 0.02], color: '#efe6cc' }).box({ at: [0.17, 0.5, z * 0.08], size: [0.05, 0.07, 0.07], color: '#ffc46b', glow: 0.8 }); } }, at); y = 0.32; }
    return f.model(3.4);
  },
  /** Five hundred years in the same fire, and it has not cooled since. */
  kilnpoker() {
    const f = new Forge(), { p, b } = f; f.pole(-0.8, 1.05, 0.08, p.black); f.band(0, 0.5, 0.115, p.cord); b.tube({ points: ring(8, 0.19, [0, -0.92, 0]), radii: 0.055, patch: p.iron }); f.band(1.0, 0.14, 0.13, p.iron);
    b.tube({ points: [[0, 1.0, 0], [0, 1.4, 0], [0, 1.8, 0], [0, 2.2, 0], [0, 2.62, 0.02], [0, 2.86, 0.16]], radii: [0.085, 0.09, 0.095, 0.1, 0.1, 0.03], sides: 5, glow: 0.92, colors: ['#8a2f22', '#c8481f', '#ff8a3c', '#ffc46b', '#fff0c4'] });
    b.tube({ points: [[0, 2.2, 0], [0, 2.42, -0.3], [0, 2.24, -0.52], [0, 2.0, -0.5]], radii: [0.095, 0.09, 0.075, 0.03], sides: 5, glow: 0.95, colors: ['#ffc46b', '#ffd98c', '#ff8a3c'] }); f.blade([[0.36, 2.0], [0.5, 2.24], [0.34, 2.5]], [[0.06, 2.08], [0.08, 2.24], [0.06, 2.42]], 0.12, { face: '#ff8a3c', sharp: '#ffe2a0', back: '#c8481f' }, 0.95);
    return f.model(2.9);
  },
  /** Vertebrae, biggest in the middle, in an order nobody would choose. */
  dragonspine() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 0.75, 0.1, p.jade); f.band(0, 0.5, 0.135, p.wrap); f.band(BUTT + 0.1, 0.24, 0.16, p.bone); f.band(0.66, 0.2, 0.17, p.gilt);
    const size = [0.72, 1.0, 0.84, 1.18, 1.0, 0.86, 0.62]; let y = 0.78;
    size.forEach((s, i) => { const h = 0.21 + s * 0.09, tint = i % 2 ? '#fff4e0' : '#e6dcc6'; b.box({ at: [0, y, 0], rot: [i % 2 ? 0.07 : -0.05, i * 0.5, 0], size: [0.4 * s, h, 0.4 * s], taper: 0.82, from: 'base', patch: p.bone, color: tint }).box({ at: [0, y + h * 0.4, -0.16 * s], rot: [-1.15, 0, 0], size: [0.15, 0.44 * s, 0.17], taper: 0.25, from: 'base', color: '#cfc0a0' }).box({ at: [0, y + h * 0.45, 0.15 * s], rot: [1.3, 0, 0], size: [0.14, 0.28 * s, 0.15], taper: 0.3, from: 'base', color: '#b7a57e' }); for (const x of [-1, 1]) b.box({ at: [x * 0.16 * s, y + h * 0.5, 0], rot: [0, 0, x * -1.2], size: [0.13, 0.24 * s, 0.14], taper: 0.35, from: 'base', color: '#b7a57e' }); b.box({ at: [0, y + h, 0], size: [0.17, 0.08, 0.17], color: '#3f7d6e' }); y += h + 0.05; });
    b.tube({ points: [[0, y - 0.05, 0], [0, y + 0.22, 0.03], [0, y + 0.5, 0.2]], radii: [0.13, 0.1, 0.02], sides: 5, patch: p.bone });
    return f.model(y + 0.45);
  },
  /** A temple drum with weather in it. */
  thunderhead() {
    const f = new Forge(), { p, b } = f; f.pole(BUTT, 1.5, 0.09, p.darkwood); f.band(0, 0.46, 0.12, p.wrap); f.band(BUTT + 0.08, 0.18, 0.13, p.gilt);
    b.lathe({ at: [0, 1.95, 0], rot: [PI / 2, 0, 0], profile: [[0.36, -0.5], [0.47, -0.2], [0.47, 0.2], [0.36, 0.5]], sides: 9, patch: p.lacquer }); for (const s of [1, -1]) b.poly({ points: [[-0.35 * s, 1.6, s * 0.505], [0.35 * s, 1.6, s * 0.505], [0.35 * s, 2.3, s * 0.505], [-0.35 * s, 2.3, s * 0.505]], patch: p.skin });
    // a small cloud gathers round it
    for (const [x, y, z, s, c] of [[0.1, 2.46, -0.16, 0.34, '#8794a8'], [-0.08, 2.52, 0.14, 0.4, '#aab4c2'], [0.06, 2.4, 0.4, 0.26, '#8794a8'], [-0.1, 1.44, -0.24, 0.26, '#5c6878'], [0.08, 1.42, 0.22, 0.3, '#8794a8']] as const) b.box({ at: [x, y, z], rot: [0.2, x * 5, 0.15], size: [s, s * 0.72, s * 1.2], taper: 0.72, color: c });
    const bolt = f.node([0, 2.6, 0], (c) => { for (const z of [-0.28, 0.24]) c.tube({ points: [[0, 0, z], [0, 0.2, z + 0.13], [0, 0.22, z - 0.04], [0, 0.46, z + 0.1]], radii: [0.05, 0.055, 0.055, 0.015], color: '#dfeaff', glow: 1 }); });
    const model = f.model(2.55, (focus, time, charge) => { const on = sin(time * 23) + sin(time * 7.3) > 1.75 - focus * 0.75 - charge * 1.4; bolt.visible = on; if (on) bolt.scale.z = sin(time * 91) > 0 ? 1 : -1; }); model.update!(0, 0, 0); return model;
  },
  /** Thin, red, banded in gold at both ends. It gets longer if you mean it. */
  thepin() {
    const f = new Forge(), { p } = f, rod = f.node([0, 0, 0], (c) => c.lathe({ profile: [[0, 0], [0.07, 0.001], [0.07, 1], [0, 1.001]], sides: 6, patch: p.pin })), foot = f.node([0, BUTT, 0], (c) => c.lathe({ profile: [[0, 0], [0.11, 0.02], [0.12, 0.3], [0.085, 0.36]], sides: 6, patch: p.gilt })), tip = f.node([0, 0, 0], (c) => c.lathe({ profile: [[0.085, -0.4], [0.12, -0.34], [0.12, -0.04], [0.085, 0], [0, 0.42]], sides: 6, patch: p.gilt }).lathe({ profile: [[0.09, -0.62], [0.11, -0.58], [0.11, -0.52], [0.09, -0.48]], sides: 6, patch: p.gilt }));
    rod.position.y = BUTT; let grown = 0;
    const model: WeaponModel = f.model(2.3, (focus, time, charge) => { grown += (focus - grown) * 0.2; const l = 1.95 + grown * 0.42 + charge * 0.12, w = 1 + grown * 0.14 + (focus >= 3 ? sin(time * 9) * 0.03 : 0); model.length = l + 0.4; rod.scale.set(w, l - BUTT, w); tip.position.y = l; tip.scale.set(w, 1, w); foot.scale.set(w, 1, w); });
    model.update!(0, 0, 0); return model;
  },
};
export const buildWeapon = (id: WeaponId): WeaponModel => WEAPON[id]();

/** Picks: haft along +Y, point along +Z. Each one is plainly better made than the last. */
const PICK: Record<PickId, (f: Forge) => void> = {
  pick0({ b, p }) { b.box({ at: [0, 0.98, 0.1], rot: [0.12, 0, 0.05], size: [0.24, 0.27, 0.62], taper: [0.7, 0.8], patch: p.stone }).box({ at: [0, 0.97, 0.5], rot: [PI / 2 + 0.25, 0, 0], size: [0.18, 0.3, 0.2], taper: 0.2, patch: p.stone }).box({ at: [0, 0.97, 0], rot: [0.5, 0, 0], size: [0.29, 0.1, 0.34], color: '#c9b48a' }).box({ at: [0, 0.97, 0], rot: [-0.5, 0, 0], size: [0.28, 0.1, 0.34], color: '#94805a' }); },
  pick1(f) { head(f, 0.66, 0.4, { face: '#a9834a', sharp: '#d6b878', back: '#76572e' }); f.band(1.02, 0.28, 0.15, f.p.bronze); },
  pick2(f) { head(f, 0.76, 0.62, { face: '#c98f3e', sharp: '#f2cf7e', back: '#7e4a30' }); f.b.lathe({ at: [0, 1.04, 0], rot: [0, 0, PI / 2], profile: [[0, -0.15], [0.2, -0.14], [0.2, 0.14], [0, 0.15]], sides: 8, patch: f.p.gilt }); for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; f.b.box({ at: [0, 1.04 + cos(a) * 0.2, sin(a) * 0.2], rot: [a, 0, 0], size: [0.12, 0.2, 0.09], taper: 0.2, from: 'base', color: '#f2cf7e' }); } },
  pick3(f) { head(f, 0.84, 0.78, { face: '#5f9a80', sharp: '#bfe0c4', back: '#3c6e5c' }); f.band(1.04, 0.3, 0.16, f.p.gilt); f.loose([0, 0.86, -0.09], [0.2, 0, 0], 0.9, 0.4, (c) => c.box({ size: [0.07, 0.34, 0.08], taper: 0.5, from: 'top', color: '#b5382e' })); },
  pick4(f) { head(f, 0.9, 0.6, { face: '#2c2a30', sharp: '#ff8a3c', back: '#4a4650' }, 0.0); f.b.box({ at: [0, 1.05, 0], size: [0.3, 0.32, 0.34], taper: 0.85, patch: f.p.basalt, glow: 0.4 }); f.blade([[0.62, 0.92], [0.9, 0.72], [1.0, 0.52]], [[0.6, 1.02], [0.82, 0.86], [1.0, 0.54]], 0.16, { face: '#ff8a3c', sharp: '#ffe2a0', back: '#c8481f' }, 0.95); },
};
function head(f: Forge, front: number, back: number, colors: { face: string; sharp: string; back: string }, glow = 0): void { const at = (z: number, n: number): number => 1.05 - 0.42 * (z / n) ** 2 * (n / 0.8); f.blade(curve(6, (t) => { const z = -back + (front + back) * t; return [z, at(z, z < 0 ? back : front) - 0.13 * (1 - Math.abs(z / (z < 0 ? back : front)))]; }), curve(6, (t) => { const z = -back + (front + back) * t, n = z < 0 ? back : front; return [z, at(z, n) + 0.12 * (1 - Math.abs(z / n)) + 0.02]; }), 0.17, colors, glow); }
export function buildPick(id: PickId): WeaponModel { const f = new Forge(); f.pole(-0.4, 1.2, 0.07, id === 'pick4' ? f.p.black : id === 'pick3' ? f.p.darkwood : f.p.wood); f.band(0, 0.3, 0.095, id === 'pick0' ? f.p.cord : f.p.wrap); PICK[id](f); return f.model(1.2); }

/** Hangs from the origin by its cord, about 0.45 tall. Call `disposeGourd` when done. */
export function buildGourd(id: GourdId): Group {
  const f = new Forge(), { p, b } = f, tier = Number(id.slice(5)), s = 1 + tier * 0.06, // each gourd has its own colour, so they can't be mistaken for one another: dry, bronze-bound, red lacquer, jade
    body = tier === 3 ? { patch: p.jade } : tier === 2 ? { patch: p.gourd, color: '#e0685a' } : { patch: p.gourd, ...(tier === 1 ? { color: '#a8b890' } : {}) };
  b.lathe({ at: [0, -0.5 * s, 0], profile: [[0.06, 0], [0.18 * s, 0.05], [0.19 * s, 0.17], [0.08 * s, 0.27], [0.125 * s, 0.35], [0.05, 0.44]], sides: 7, ...body }).box({ at: [0, -0.05, 0], size: [0.09, 0.12, 0.09], color: tier === 3 ? '#d9a441' : '#6e4d36' });
  b.lathe({ at: [0, -0.24 * s, 0], profile: [[0.09 * s, -0.035], [0.12 * s, 0], [0.09 * s, 0.035]], sides: 7, color: tier ? '#d9a441' : '#b5382e' }); if (tier === 1 || tier === 3) b.lathe({ at: [0, -0.42 * s, 0], profile: [[0.19 * s, -0.06], [0.23 * s, 0], [0.19 * s, 0.06]], sides: 7, patch: tier === 1 ? p.bronze : p.gilt }); if (tier === 2) b.box({ at: [0, -0.38 * s, 0.17 * s], size: [0.13, 0.13, 0.05], color: '#b5382e' }).box({ at: [0, -0.38 * s, -0.17 * s], size: [0.13, 0.13, 0.05], color: '#b5382e' });
  b.box({ at: [0.07, -0.26, 0.05], rot: [0, 0, 0.25], size: [0.06, 0.26, 0.05], from: 'top', color: '#b5382e' });
  const g = f.finish(); g.userData.dispose = (): void => f.dispose(); return g;
}
export function disposeGourd(g: Group): void { (g.userData.dispose as (() => void) | undefined)?.(); }
