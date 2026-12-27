/** Tier 2: off the Yellow Hem and out of the Loess Court. Dust cloth, grave bone, gate lions, and paperwork. */
import type { V3 } from '../kit';
import { flare, hips, knob, legSkirt, painted, shins, shoes, tex, thighs, torso, type Piece } from './parts';

const SAND = '#e2cd9e', SAND_DARK = '#b08c58', BRICK = '#c2572f', TEAL = '#4fb3a4';
export const dunewalker = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    b.box({ at: [0, 0.48, -0.04], size: [0.88, 0.2, 0.84], from: 'base', color: SAND, patch: tex.wrap() }).box({ at: [0, 0.66, -0.1], size: [0.86, 0.32, 0.86], from: 'base', taper: 0.7, lean: [0, -0.1], color: SAND, patch: tex.wrap() })
      .box({ at: [0, -0.02, -0.06], size: [0.86, 0.5, 0.72], from: 'base', color: SAND_DARK, patch: tex.wrap() });
    // Goggles pushed up on the wrap.
    for (const s of [1, -1]) b.lathe({ at: [s * 0.2, 0.62, 0.36], rot: [Math.PI / 2, 0, 0], sides: 6, profile: [[0.21, 0], [0.21, 0.16], [0.14, 0.18], [0.13, 0.13], [0.01, 0.13]], color: '#8a6a34', colors: ['#8a6a34', '#e0b85c', '#5b4226', TEAL] });
    b.box({ at: [0, 0.62, -0.02], size: [0.92, 0.09, 0.88], color: '#5b4226' }); knob(b, [0.1, 0.52, -0.54], 0.12, BRICK);
    for (const s of [1, -1]) { const top = p.hang('head', [0.1 + s * 0.09, 0.5, -0.58], { rest: [1.0, 0, s * 0.12], loose: 0.6, settle: 0.22, lift: 0.7 }, (d) => d.box({ at: [0, 0, 0], size: [0.28, 0.78, 0.07], from: 'top', color: BRICK, patch: tex.cloth() })); p.hang(top, [0, -0.76, 0], { rest: [s > 0 ? -0.35 : 0.1, 0, 0], loose: 0.9, settle: 0.32, lift: 0.3 }, (d) => d.box({ at: [0, 0, 0], size: [0.32, s > 0 ? 0.84 : 0.6, 0.07], from: 'top', taper: 0.86, color: '#d8703f', patch: tex.cloth() })); }
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: '#6d4d38', patch: tex.weave() }); const b = p.on('chest');
    const rug = painted('rug', 20, 20, (q) => { q.fill(SAND).rect(0, 15, 20, 3, BRICK).rect(0, 14, 20, 1, '#6d4d38').rect(0, 18, 20, 1, '#6d4d38').rect(0, 19, 20, 1, '#e8d2a2').rect(0, 7, 20, 1, SAND_DARK).rect(0, 4, 20, 2, TEAL).rect(0, 3, 20, 1, '#6d4d38'); for (let x = 1; x < 20; x += 4) q.dot(x, 10, BRICK).rect(x - 1, 11, 3, 1, BRICK).dot(x, 12, BRICK).rect(x, 15, 1, 3, '#e8d2a2'); });
    // One shoulder: a rug slung from right shoulder to left hip, wide on the right where people see it.
    const drape = (z: number, foot: number) => b.poly({ patch: rug, points: [[0.36, -0.3, z + foot * 0.4], [-0.8, -0.48, z + foot], [-0.46, 0.68, z * 0.92], [0.3, 0.6, z]] });
    drape(0.27, 0.18); drape(-0.27, -0.38); b.poly({ patch: rug, points: [[-0.8, -0.48, 0.45], [-0.8, -0.48, -0.65], [-0.46, 0.68, -0.25], [-0.46, 0.68, 0.25]] });
    b.poly({ patch: tex.weave(), color: SAND_DARK, points: [[0.3, 0.6, 0.27], [-0.46, 0.68, 0.25], [-0.46, 0.68, -0.25], [0.3, 0.6, -0.27]] });
    p.both('arm', (a, s) => { if (s < 0) flare(a, { y: [0.18, -0.44], top: [0.2, 0.24], bottom: [0.4, 0.46], x: -0.06, patch: rug }); else a.box({ at: [0, 0.05, 0], size: [0.25, 0.14, 0.25], from: 'top', color: '#8a6a4c', patch: tex.wrap() }); });
    p.both('fore', (a) => a.box({ at: [0, -0.06, 0], size: [0.25, 0.32, 0.25], from: 'top', color: SAND, patch: tex.wrap() }));
    const buckle = (at: V3, rot: V3) => b.lathe({ at, rot, sides: 7, profile: [[0.22, 0], [0.2, 0.09], [0.1, 0.1], [0.08, 0.05], [0.01, 0.05]], color: '#e0b85c', colors: ['#a87a2c', '#f0cd74', '#8a5f22', TEAL] });
    buckle([0.2, 0.5, 0.27], [Math.PI / 2, 0, 0]);
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: BRICK, patch: tex.wrap() }, 0.09); thighs(p, { color: SAND, patch: tex.cloth() }, 0.62, 0.6);
    p.both('shin', (b) => { b.box({ at: [0, 0.08, 0], size: [0.32, 0.27, 0.34], from: 'top', taper: 1.98, color: SAND_DARK, patch: tex.cloth() }); b.box({ at: [0, -0.17, 0], size: [0.27, 0.12, 0.29], from: 'top', color: BRICK, patch: tex.wrap() }); });
    shoes(p, { color: '#6d4d38', sole: '#e8d2a2', width: 0.31, length: 0.5 }); p.both('foot', (b) => b.box({ at: [0, -0.02, 0.32], rot: [0.65, 0, 0], size: [0.18, 0.24, 0.12], from: 'base', taper: 0.3, color: '#6d4d38' }));
    p.hang('hips', [-0.32, 0.12, 0.08], { rest: [0, 0, -0.2], loose: 0.8, settle: 0.28, lift: 0.5 }, (d) => d.box({ at: [0, 0, 0], size: [0.07, 0.62, 0.22], from: 'top', taper: 0.7, color: BRICK, patch: tex.cloth() }));
    // The sash ends trail a long way behind, and lift at a run.
    for (const s of [1, -1]) { const top = p.hang('hips', [s * 0.14, 0.1, -0.3], { rest: [0.85, 0, s * 0.16], loose: 0.7, settle: 0.3, lift: 0.5 }, (d) => d.box({ at: [0, 0, 0], size: [0.3, 0.54, 0.08], from: 'top', taper: 1.15, color: BRICK, patch: tex.cloth() })); p.hang(top, [0, -0.52, 0], { rest: [0.35, 0, 0], loose: 0.9, settle: 0.35 }, (d) => d.box({ at: [0, 0, 0], size: [0.34, s > 0 ? 0.56 : 0.4, 0.07], from: 'top', taper: 0.8, color: '#d8703f', patch: tex.cloth() })); }
  },
};

const BONE = '#d8c9a4', OLD_BONE = '#a8946c', GRAVE = '#4a3f3e', BLOOD = '#a23a2c';
export const tombox = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    const brow = painted('skull', 16, 12, (q) => q.fill('#e6d9b6').rect(1, 4, 5, 5, '#3a2f30').rect(10, 4, 5, 5, '#3a2f30').rect(2, 3, 3, 1, '#a8946c').rect(11, 3, 3, 1, '#a8946c').rect(7, 0, 1, 7, '#a8946c').rect(8, 6, 1, 5, '#7d6a4c').rect(0, 11, 16, 1, '#a8946c').rect(3, 7, 2, 1, '#e0823a').rect(11, 7, 2, 1, '#e0823a'));
    b.box({ at: [0, 0.52, -0.02], size: [0.88, 0.44, 0.8], from: 'base', taper: [0.8, 0.86], color: BONE, patch: tex.bone(), faces: { front: brow } }).box({ at: [0, 0.6, 0.3], rot: [Math.PI / 2 + 0.3, 0, 0], size: [0.56, 0.5, 0.26], from: 'base', taper: 0.72, color: BONE, patch: tex.bone() })
      .box({ at: [0, 0.4, 0.74], rot: [0.3, 0, 0], size: [0.34, 0.1, 0.1], color: '#3a2f30' }).box({ at: [0, 0.05, -0.28], size: [0.8, 0.5, 0.26], from: 'base', color: GRAVE, patch: tex.weave() });
    for (const s of [1, -1]) b.tube({ sides: 5, points: [[s * 0.36, 0.78, 0], [s * 0.76, 0.76, 0.04], [s * 1.1, 0.98, 0.18], [s * 1.12, 1.36, 0.36]], radii: [0.15, 0.13, 0.09, 0.02], color: '#7a6450', colors: ['#e6d9b6', '#a08a68', '#5f4a40'] });
    b.box({ at: [0, 0.97, -0.02], size: [0.2, 0.1, 0.7], color: BLOOD, patch: tex.wrap() });
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: GRAVE }); const b = p.on('chest');
    b.box({ at: [0, 0.32, 0.28], size: [0.13, 0.66, 0.1], color: BONE, patch: tex.bone() });
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) b.tube({ points: [[s * 0.04, 0.56 - i * 0.18, 0.31], [s * 0.36, 0.52 - i * 0.19, 0.26], [s * 0.42, 0.55 - i * 0.18, -0.16]], radii: [0.055, 0.065, 0.05], color: i ? BONE : '#e6d9b6' });
    p.both('arm', (a, s) => a.box({ at: [s * 0.1, 0.0, 0], rot: [0, 0, -s * 0.14], size: [0.62, 0.42, 0.66], from: 'base', taper: 0.7, color: BONE, patch: tex.bone() }).box({ at: [s * 0.1, -0.08, 0], size: [0.54, 0.1, 0.58], from: 'base', color: OLD_BONE }).box({ at: [s * 0.26, 0.32, 0], rot: [0, 0, -s * 0.45], size: [0.19, 0.4, 0.22], from: 'base', taper: 0.15, color: '#e6d9b6' }).box({ at: [0, -0.08, 0], size: [0.24, 0.2, 0.24], from: 'top', color: GRAVE }));
    p.both('fore', (a) => a.box({ at: [0, -0.08, 0], size: [0.29, 0.28, 0.29], from: 'top', taper: 1.1, color: BONE, patch: tex.bone() }).box({ at: [0, -0.2, 0], size: [0.31, 0.06, 0.31], color: BLOOD }));
    // Spine: three knuckles standing off the back.
    for (let i = 0; i < 3; i++) b.box({ at: [0, 0.62 - i * 0.22, -0.22], rot: [-1.0, 0, 0], size: [0.26, 0.42 - i * 0.06, 0.2], from: 'base', taper: 0.3, color: i % 2 ? OLD_BONE : BONE });
  },
  legs(p: Piece): void {
    p.hide('skirt', 'tail'); hips(p, { color: GRAVE }); thighs(p, { color: GRAVE }); const b = p.on('hips');
    // Shoulder blades of something large, worn on the hips and standing well out.
    for (const s of [1, -1]) b.box({ at: [s * 0.4, 0.1, -0.02], rot: [0, 0, s * 2.15], size: [0.22, 0.66, 0.5], from: 'base', taper: [0.3, 0.6], color: BONE, patch: tex.bone() }).box({ at: [s * 0.84, -0.2, -0.02], rot: [0, 0, s * 2.7], size: [0.1, 0.3, 0.16], from: 'base', taper: 0.15, color: '#e6d9b6' });
    // And its tail: vertebrae out behind, each with a spur.
    for (let i = 0; i < 5; i++) { const z = -0.3 - i * 0.24, y = 0.1 - i * 0.07 + (i > 2 ? (i - 2) * 0.12 : 0), w = 0.3 - i * 0.04; b.box({ at: [0, y, z], rot: [0.25 - i * 0.14, 0, 0], size: [w, w * 0.8, 0.2], color: i % 2 ? '#e6d9b6' : BONE, patch: tex.bone() }).box({ at: [0, y + w * 0.3, z], rot: [-0.45, 0, 0], size: [0.07, 0.26 - i * 0.03, 0.1], from: 'base', taper: 0.2, color: '#e6d9b6' }); }
    b.box({ at: [0, 0.13, 0], size: [0.66, 0.13, 0.5], color: BLOOD, patch: tex.wrap() }); knob(b, [0, 0.12, 0.28], 0.1, '#e6d9b6');
    const slab = painted('tasset', 12, 26, (q) => { q.fill('#574a47').rect(0, 0, 12, 1, '#7a6a62').rect(0, 0, 1, 26, '#352c30').rect(11, 0, 1, 26, '#352c30'); for (const y of [2, 8, 14]) q.rect(1, y, 10, 4, '#cdbd96').rect(1, y, 10, 1, '#efe4c4').rect(1, y + 4, 10, 1, '#352c30').dot(2, y + 2, '#7d6a4c').dot(9, y + 2, '#7d6a4c'); q.rect(1, 20, 10, 3, '#a23a2c').rect(1, 23, 10, 3, '#d8c9a4').rect(5, 20, 1, 3, '#d8c9a4'); });
    // Two long tails a side, split at the hip, swinging with the thigh.
    p.both('leg', (l, s) => { const x = (v: number) => s * v - s * 0.16; for (const f of [1, -1]) l.poly({ patch: slab, points: [[x(0.05), -0.66, f * 0.38], [x(0.5), -0.66, f * 0.38], [x(0.34), 0.1, f * 0.25], [x(0.03), 0.1, f * 0.25]] }).poly({ patch: slab, points: [[x(0.62), -0.66, f * 0.4], [x(0.62), -0.62, f * 0.05], [x(0.35), 0.1, f * 0.02], [x(0.35), 0.1, f * 0.24]] }); });
    shins(p, { color: OLD_BONE, patch: tex.bone() }, 0.26, 1.15); p.both('foot', (f) => { f.box({ at: [0, -0.12, 0.02], size: [0.36, 0.22, 0.36], from: 'base', taper: 0.75, color: GRAVE, patch: tex.fur() }); for (const s of [1, -1]) f.box({ at: [s * 0.1, -0.125, 0.22], size: [0.17, 0.19, 0.26], from: 'base', taper: [0.8, 0.5], lean: [0, -0.06], color: '#2c262c' }); });
  },
};

const STONE = '#c8a765', STONE_DARK = '#8d7040', CURL = '#3f8d78', CURL_LIGHT = '#62b397', TONGUE = '#c03c32';
const curl = () => painted('curl', 8, 8, (q) => q.fill('#e8efe8').rows(0, 0, { k: '#6d7c80', a: '#ffffff' }, ['kkkkkkkk', 'kaaaaaak', 'kakkkkak', 'kakaakak', 'kakkakak', 'kaaaakak', 'kkkkkkak', 'aaaaaaak']));
export const loesslion = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head'), C = curl();
    // The mane: a great ball behind the face with a ring of tight curls.
    b.lathe({ at: [0, 0.44, -0.2], rot: [Math.PI / 2, 0, 0], sides: 8, profile: [[0.02, -0.46], [0.5, -0.38], [0.74, -0.08], [0.62, 0.2]], color: CURL, patch: tex.fur() });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.31; b.box({ at: [Math.sin(a) * 0.68, 0.46 + Math.cos(a) * 0.68, -0.02 - (i % 2) * 0.12], rot: [0, 0, -a], size: [0.42, 0.36, 0.4], color: i % 2 ? CURL : CURL_LIGHT, patch: C }); }
    b.box({ at: [0, 0.6, 0.08], size: [0.8, 0.26, 0.62], from: 'base', taper: [0.8, 0.8], color: STONE, patch: tex.bone() }).box({ at: [0, 0.56, 0.44], size: [0.4, 0.22, 0.22], from: 'base', taper: 0.8, color: STONE, patch: tex.bone() }).box({ at: [0, 0.68, 0.55], size: [0.3, 0.13, 0.1], color: TONGUE });
    for (const s of [1, -1]) b.box({ at: [s * 0.27, 0.84, 0.36], size: [0.2, 0.2, 0.16], color: '#f0d782' }).box({ at: [s * 0.28, 0.83, 0.42], size: [0.09, 0.1, 0.09], color: '#2c262c' });
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: STONE, patch: tex.bone() }); const b = p.on('chest'), C = curl();
    flare(b, { y: [0.72, 0.42], top: [0.34, 0.28], bottom: [0.5, 0.42], patch: tex.furEdge(), color: CURL }); for (const [x, z] of [[-0.3, 0.32], [0.3, 0.32], [-0.3, -0.36], [0.3, -0.36], [0, -0.42]] as const) b.box({ at: [x, 0.54, z], size: [0.28, 0.25, 0.22], color: CURL_LIGHT, patch: C });
    b.box({ at: [0, 0.38, 0.38], size: [0.34, 0.34, 0.28], rot: [0, 0, 0], taper: 0.75, color: '#e3b84c', patch: tex.plate() }).box({ at: [0, 0.27, 0.53], size: [0.18, 0.06, 0.04], color: '#3a2f30' }); p.on('chest').box({ at: [0, 0.02, 0], size: [0.7, 0.12, 0.52], from: 'base', color: TONGUE, patch: tex.wrap() });
    // Stone paws sit on the shoulders, toes out.
    p.both('arm', (a, s) => { a.box({ at: [s * 0.12, -0.08, 0], rot: [0, 0, -s * 0.2], size: [0.62, 0.48, 0.72], from: 'base', taper: 0.74, color: STONE, patch: tex.bone() }); for (const z of [-0.25, 0, 0.25]) a.box({ at: [s * 0.46, -0.16, z], size: [0.24, 0.28, 0.21], from: 'base', taper: 0.75, color: '#e2c68a' }).box({ at: [s * 0.59, -0.22, z], size: [0.1, 0.16, 0.1], from: 'base', color: '#3a2f30' }); a.box({ at: [0, -0.06, 0], size: [0.24, 0.2, 0.24], from: 'top', color: STONE_DARK }); });
    p.both('fore', (a) => flare(a, { y: [0, -0.3], top: [0.12, 0.12], bottom: [0.22, 0.22], patch: tex.furEdge(), color: CURL }));
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: TONGUE, patch: tex.wrap() }); thighs(p, { color: STONE_DARK, patch: tex.cloth() }, 0.32); const C = curl();
    p.both('leg', (b, s) => b.box({ at: [s * 0.18, -0.08, -0.04], size: [0.22, 0.3, 0.34], color: CURL, patch: C }));
    p.both('shin', (b) => { flare(b, { y: [0.12, -0.14], top: [0.17, 0.18], bottom: [0.38, 0.42], patch: tex.furEdge(), color: CURL_LIGHT }); flare(b, { y: [-0.04, -0.26], top: [0.24, 0.25], bottom: [0.42, 0.48], patch: tex.furEdge(), color: CURL }); });
    p.both('foot', (b) => { b.box({ at: [0, -0.125, 0.08], size: [0.42, 0.22, 0.46], from: 'base', taper: 0.85, color: STONE, patch: tex.bone() }); for (const x of [-1, 0, 1]) b.box({ at: [x * 0.14, -0.125, 0.32], size: [0.13, 0.17, 0.18], from: 'base', taper: 0.75, color: '#e2c68a' }); });
    p.hang('hips', [0, 0.02, 0.24], { loose: 0.6, settle: 0.25 }, (d) => { d.box({ at: [0, 0, 0], size: [0.06, 0.2, 0.05], from: 'top', color: TONGUE }); knob(d, [0, -0.26, 0], 0.1, '#e3b84c', 0, tex.plate()); });
  },
};

const CRIMSON = '#9c2b2c', INK = '#2e2b38', JADE = '#6fc09a', GILT = '#d9a441';
export const magistrate = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    const gauze = painted('gauze', 14, 12, (q) => { q.fill('#3a3646'); for (let y = 0; y < 12; y++) for (let x = (y % 2); x < 14; x += 2) q.dot(x, y, '#2a2733'); q.rect(0, 0, 14, 1, '#5d576c').rect(0, 11, 14, 1, '#1d1a24'); });
    b.box({ at: [0, 0.52, -0.02], size: [0.88, 0.38, 0.84], from: 'base', taper: [0.8, 0.74], patch: gauze }).box({ at: [0, 0.62, -0.2], size: [0.78, 0.74, 0.46], from: 'base', taper: [0.72, 0.8], patch: gauze }).box({ at: [0, 0.52, -0.02], size: [0.9, 0.07, 0.86], color: CRIMSON }).box({ at: [0, 0.68, 0.42], size: [0.2, 0.2, 0.06], color: JADE }).box({ at: [0, 0.12, -0.31], size: [0.76, 0.44, 0.18], from: 'base', patch: gauze });
    // The wings turn about the z axis, so lag makes them flap.
    for (const s of [1, -1]) p.hang(p.frame('head', [s * 0.3, 0.72, -0.36], [0, s * Math.PI / 2, 0]), [0, 0, 0], { rest: [-0.16, s * -0.3, 0], loose: 0.35, settle: 0.4 }, (d) => d.box({ at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], size: [0.07, 0.72, 0.07], from: 'base', color: GILT }).box({ at: [0, 0, 0.62], rot: [Math.PI / 2, 0, 0], size: [0.07, 0.26, 0.14], from: 'base', taper: [1, 2.3], color: INK }).box({ at: [0, 0, 0.88], rot: [Math.PI / 2, 0, 0], size: [0.07, 0.42, 0.322], from: 'base', color: INK, patch: gauze }).box({ at: [0, 0, 1.3], rot: [Math.PI / 2, 0, 0], size: [0.07, 0.18, 0.322], from: 'base', taper: [1, 0.45], color: INK }));
  },
  body(p: Piece): void {
    p.hide('scarf', 'skirt', 'tail'); torso(p, { color: CRIMSON, patch: tex.weave() }, 0.08); const b = p.on('chest');
    const badge = painted('badge', 12, 12, (q) => q.fill('#d9a441').rect(1, 1, 10, 10, '#35506b').rows(2, 2, { w: '#efe6d2', r: '#c9483a', g: '#d9a441' }, ['......g.', '..ww.gg.', '.wwww...', 'rwwwwww.', '..wwwwww', '...www..', 'g..w.w.g', 'gg....gg']));
    const robe = painted('robe', 16, 20, (q) => q.fill('#a53030').rect(0, 0, 1, 20, '#5e1c26').rect(15, 0, 1, 20, '#5e1c26').rect(4, 0, 1, 15, '#7f2329').rect(10, 2, 1, 13, '#7f2329').rect(6, 1, 1, 12, '#bd4238').rect(0, 14, 16, 1, '#d9a441').rect(0, 15, 16, 4, '#35506b').rect(1, 17, 3, 1, '#efe6d2').rect(6, 16, 3, 1, '#efe6d2').rect(11, 17, 3, 1, '#efe6d2').rect(0, 19, 16, 1, '#d9a441'));
    b.box({ at: [0, 0.4, 0.28], size: [0.4, 0.38, 0.05], patch: badge }).box({ at: [0, 0.66, 0], size: [0.6, 0.12, 0.5], color: '#efe6d2' });
    legSkirt(p, { y: [0.22, -0.5], top: [0.38, 0.28], bottom: [0.68, 0.6], patch: robe }); p.on('hips').box({ at: [0, -0.04, 0], size: [0.68, 0.28, 0.54], from: 'base', color: CRIMSON });
    // Office belt: a hoop far too big for him.
    p.on('hips').lathe({ at: [0, 0.2, 0.02], rot: [0.1, 0, 0], sides: 10, squash: 0.9, profile: [[0.76, -0.08], [0.82, 0], [0.76, 0.09]], color: JADE, patch: tex.rivets() }).lathe({ at: [0, 0.2, 0.02], rot: [0.1, 0, 0], sides: 10, squash: 0.9, profile: [[0.7, 0.09], [0.7, -0.08]], color: '#3b6d5c' });
    p.both('arm', (a) => a.box({ at: [0, 0.1, 0], size: [0.34, 0.5, 0.36], from: 'top', color: CRIMSON, patch: tex.cloth() }));
    // Square sleeves, open at the wrist, deep behind.
    p.both('fore', (a) => a.box({ at: [0, 0.06, -0.18], size: [0.4, 0.48, 0.94], from: 'top', taper: [0.85, 0.4], lean: [0, 0.16], patch: robe }));
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: '#efe6d2' }); thighs(p, { color: '#efe6d2', patch: tex.cloth() }, 0.32); p.on('hips').box({ at: [0, 0.13, 0], size: [0.62, 0.12, 0.48], color: CRIMSON });
    p.both('shin', (b) => b.box({ at: [0, 0.12, 0], size: [0.32, 0.4, 0.34], from: 'top', taper: 1.32, color: INK, patch: tex.weave() }).box({ at: [0, 0.13, 0], size: [0.45, 0.08, 0.47], from: 'top', color: GILT }));
    p.both('foot', (b) => b.box({ at: [0, 0, 0.1], size: [0.38, 0.18, 0.6], from: 'base', taper: [0.85, 0.6], lean: [0, -0.1], color: INK, patch: tex.plate() }).box({ at: [0, -0.125, 0.1], size: [0.44, 0.15, 0.66], from: 'base', color: '#f3ecdc', faces: { bottom: '#a8a098' } }).box({ at: [0, 0.02, 0.37], size: [0.24, 0.22, 0.1], from: 'base', taper: 0.6, lean: [0, 0.06], color: INK }));
    for (const s of [1, -1]) p.hang('hips', [s * 0.36, 0.1, 0.1], { rest: [0, 0, s * 0.18], loose: 0.8, settle: 0.3, lift: 0.4 }, (d) => d.box({ at: [0, 0, 0], size: [0.05, 0.22, 0.05], from: 'top', color: GILT }).box({ at: [0, -0.2, 0], size: [0.08, 0.16, 0.18], from: 'top', color: JADE }).box({ at: [0, -0.36, 0], size: [0.09, 0.22, 0.13], from: 'top', taper: 0.6, color: CRIMSON, patch: tex.cloth() }));
  },
};
