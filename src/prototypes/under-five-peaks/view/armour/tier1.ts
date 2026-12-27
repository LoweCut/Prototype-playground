/** Tier 1: what a village leaves out in the rain. Straw, wicker, a stolen bell, feathers. */
import type { V3 } from '../kit';
import { flare, hips, knob, legSkirt, painted, shins, shoes, sleeves, tex, thighs, torso, type Piece } from './parts';

const STRAW = '#c9a663', STRAW_DARK = '#94743f', RED = '#b5382e';
export const rainkeeper = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const hat = p.frame('head', [0, 0.52, 0], [0.1, 0, 0.07]);
    p.on(hat).lathe({ sides: 9, profile: [[0.93, 0], [0.5, 0.27], [0.09, 0.62]], color: STRAW, patch: tex.straw(), colors: [STRAW, '#d9ba78'] })
      .lathe({ sides: 9, profile: [[0.3, 0.07], [0.93, 0]], color: '#6d5530' })                       // the dark underside frames the face
      .lathe({ sides: 5, profile: [[0.1, 0.58], [0.13, 0.66], [0.04, 0.78]], color: RED });
    for (const s of [1, -1]) p.hang('head', [s * 0.4, 0.5, 0.1], { loose: 0.7, settle: 0.25 }, (b) => b.box({ at: [0, 0, 0], size: [0.05, 0.42, 0.05], from: 'top', color: RED }).box({ at: [0, -0.38, 0], size: [0.13, 0.17, 0.13], from: 'top', taper: 0.5, color: RED, patch: tex.cloth() }));
  },
  body(p: Piece): void {
    p.hide('scarf', 'skirt'); torso(p, { color: '#8a6d42', patch: tex.straw() });
    const b = p.on('chest');
    flare(b, { y: [0.68, 0.36], top: [0.3, 0.2], bottom: [0.42, 0.36], z: 0.02, patch: tex.thatch(), color: '#dcbf80' });
    // Back tiers step outwards into a triangle; the lowest swings.
    flare(b, { y: [0.6, 0.12], top: [0.36, 0.26], bottom: [0.7, 0.64], z: -0.04, sides: 'b', patch: tex.thatch(), color: STRAW });
    flare(b, { y: [0.6, 0.12], top: [0.36, 0.2], bottom: [0.7, 0.64], z: -0.04, sides: 'lr', patch: tex.thatch(), color: STRAW_DARK });
    p.hang('chest', [0, 0.24, -0.44], { loose: 0.6, settle: 0.3, lift: 0.5 }, (d) => {
      flare(d, { y: [0, -0.42], top: [0.56, 0.05], bottom: [0.84, 0.44], sides: 'b', patch: tex.thatch(), color: STRAW_DARK });
      flare(d, { y: [-0.26, -0.82], top: [0.6, 0.16], bottom: [0.96, 0.6], sides: 'b', patch: tex.thatch(), color: STRAW });
      flare(d, { y: [0, -0.42], top: [0.56, 0.05], bottom: [0.84, 0.44], sides: 'lr', patch: tex.thatch(), color: STRAW });
    });
    p.both('arm', (a) => { flare(a, { y: [0.12, -0.22], top: [0.13, 0.13], bottom: [0.34, 0.34], patch: tex.thatch(), color: '#dcbf80' }); flare(a, { y: [-0.08, -0.42], top: [0.15, 0.15], bottom: [0.27, 0.27], patch: tex.thatch(), color: STRAW_DARK }); });
    b.box({ at: [0, 0.6, 0.27], size: [0.16, 0.12, 0.08], color: RED });
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: '#7a6040', patch: tex.straw() });
    legSkirt(p, { y: [0.12, -0.3], top: [0.3, 0.23], bottom: [0.64, 0.5], patch: tex.thatch(), color: STRAW });
    p.on('hips').box({ at: [0, 0.14, 0], size: [0.62, 0.09, 0.48], color: RED });
    p.both('shin', (b) => { b.box({ at: [0, -0.02, 0], size: [0.27, 0.07, 0.29], color: RED }); b.box({ at: [0, -0.25, 0], size: [0.25, 0.05, 0.27], color: STRAW_DARK }); });
    p.both('foot', (b) => { b.box({ at: [0, -0.125, 0.1], size: [0.36, 0.09, 0.56], from: 'base', color: STRAW, patch: tex.straw() }); b.box({ at: [0, -0.02, 0.2], size: [0.29, 0.06, 0.08], color: STRAW_DARK }); b.box({ at: [0, 0.0, 0.0], size: [0.29, 0.07, 0.1], color: STRAW_DARK }); });
  },
};

const WICKER = '#a5834f', MUSTARD = '#d29a35', SLATE = '#56606b', ROPE = '#cbb58a';
export const porter = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head'), dotted = painted('dotted', 14, 12, (q) => { q.fill('#d29a35').rect(0, 0, 14, 1, '#e8b957').rect(0, 11, 14, 1, '#7d5420').rect(4, 5, 5, 1, '#a87626').rect(9, 8, 4, 1, '#a87626'); for (const [x, y] of [[2, 2], [7, 2], [12, 2], [4, 8], [1, 6], [11, 5]] as const) q.rect(x, y, 2, 2, '#f3ead6'); });
    b.box({ at: [0, 0.5, -0.02], size: [0.84, 0.18, 0.8], from: 'base', color: '#f3ead6', patch: tex.weave() }).box({ at: [0, 0.66, -0.03], size: [0.8, 0.26, 0.76], from: 'base', taper: 0.7, patch: dotted })
      .box({ at: [0, 0.2, -0.33], size: [0.78, 0.34, 0.14], from: 'base', color: '#a87626', patch: tex.weave() });
    // The knot sits high on the right, the side people see.
    knob(b, [-0.4, 0.8, 0.08], 0.13, '#a87626');
    p.hang('head', [-0.44, 0.84, 0.08], { loose: -0.35, settle: 0.2 }, (d) => d.box({ at: [-0.12, 0.02, 0.09], rot: [0.5, 0, 0.5], size: [0.13, 0.46, 0.2], from: 'base', taper: [1, 1.4], patch: dotted }).box({ at: [-0.1, 0.02, -0.09], rot: [-0.75, 0, 0.35], size: [0.12, 0.4, 0.18], from: 'base', taper: [1, 1.4], patch: dotted }));
    p.hang('head', [-0.46, 0.76, 0.02], { loose: 0.8, settle: 0.25, lift: 0.5 }, (d) => d.box({ at: [-0.06, 0, 0], size: [0.07, 0.46, 0.18], from: 'top', taper: 0.7, patch: dotted }));
  },
  body(p: Piece): void {
    torso(p, { color: '#7d7f78' }); const b = p.on('chest');
    b.box({ at: [0, 0.0, 0], size: [0.68, 0.14, 0.5], from: 'base', color: MUSTARD, patch: tex.wrap() });
    for (const s of [1, -1]) b.box({ at: [s * 0.2, 0.36, 0.25], size: [0.1, 0.66, 0.06], rot: [0, 0, s * 0.08], color: '#4a3526' });
    sleeves(p, { color: '#7d7f78', patch: tex.cloth() }, 0.3, 0.28);
    // The load: two bent poles, a basket, a mat, a pot, and a lantern on a stick behind it all.
    for (const s of [1, -1]) b.tube({ points: [[s * 0.33, -0.12, -0.36], [s * 0.35, 0.8, -0.42], [s * 0.35, 1.6, -0.5]], radii: 0.045, color: '#5b4128' });
    b.box({ at: [0, 0.02, -0.66], size: [0.74, 0.82, 0.56], from: 'base', taper: 1.2, color: WICKER, patch: tex.wicker() }).box({ at: [0, 0.84, -0.66], size: [0.92, 0.12, 0.72], from: 'base', taper: 0.8, color: '#7f6238', patch: tex.weave() });
    b.tube({ sides: 6, points: [[-0.68, 1.14, -0.66], [0.68, 1.14, -0.66]], radii: 0.2, color: '#93a06a', patch: tex.wrap() }).box({ at: [0.3, 1.14, -0.66], size: [0.07, 0.42, 0.42], color: ROPE }).box({ at: [-0.3, 1.14, -0.66], size: [0.07, 0.42, 0.42], color: ROPE });
    b.box({ at: [0, 1.32, -0.64], size: [0.6, 0.3, 0.42], from: 'base', taper: 0.7, color: SLATE, patch: tex.cloth() });
    b.tube({ points: [[0.1, 1.2, -0.72], [0.02, 1.74, -1.0], [0, 1.74, -1.5]], radii: 0.05, color: '#5b4128' });
    p.hang('chest', [0, 1.74, -1.46], { loose: 0.9, settle: 0.35 }, (d) => d.box({ at: [0, 0, 0], size: [0.03, 0.14, 0.03], from: 'top', color: ROPE }).box({ at: [0, -0.12, 0], size: [0.2, 0.06, 0.2], from: 'top', color: '#4a3526' }).lathe({ at: [0, -0.53, 0], sides: 6, profile: [[0.12, 0], [0.22, 0.1], [0.22, 0.25], [0.12, 0.36]], color: '#ffb457', glow: 1 }).box({ at: [0, -0.53, 0], size: [0.2, 0.05, 0.2], from: 'top', color: '#4a3526' }));
    p.hang('chest', [-0.5, 0.78, -0.66], { loose: 0.8, settle: 0.25 }, (d) => d.box({ at: [0, 0, 0], size: [0.04, 0.16, 0.04], from: 'top', color: ROPE }).lathe({ at: [-0.04, -0.46, 0], sides: 6, profile: [[0.08, 0], [0.19, 0.08], [0.17, 0.26], [0.21, 0.3]], color: '#3d3a40', patch: tex.plate() }));
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: SLATE, patch: tex.weave() }, 0.04); thighs(p, { color: SLATE, patch: tex.cloth() }, 0.44, 0.76);
    p.both('leg', (b) => b.box({ at: [0, -0.35, 0], size: [0.54, 0.17, 0.56], color: '#7c8792', patch: tex.wrap() }));
    shins(p, { color: '#d8cdb8', patch: tex.wrap() }, 0.23, 1.1); shoes(p, { color: '#39343c', sole: '#d8cdb8', width: 0.31 });
    // Coil of rope on the right hip.
    p.on('hips').lathe({ at: [-0.38, -0.05, 0.02], rot: [0, 0, 1.25], sides: 7, profile: [[0.18, -0.09], [0.36, -0.06], [0.36, 0.06], [0.18, 0.09]], color: ROPE, patch: tex.wrap() }).box({ at: [0, 0.17, 0], size: [0.62, 0.08, 0.48], color: MUSTARD });
    // A bedroll tied across the small of the back, sticking out past both hips.
    p.on('hips').tube({ sides: 7, points: [[-0.66, 0.02, -0.44], [0.66, 0.02, -0.44]], radii: 0.21, color: '#93a06a', patch: tex.wrap() }).box({ at: [-0.36, 0.02, -0.44], size: [0.08, 0.45, 0.45], color: ROPE }).box({ at: [0.36, 0.02, -0.44], size: [0.08, 0.45, 0.45], color: ROPE });
  },
};

const BRONZE = '#9a7b45', PALE_BRONZE = '#c2a262', VERDIGRIS = '#4f9480';
export const bellman = {
  head(p: Piece): void {
    p.hide('hair', 'ears');
    const cast = painted('bell', 24, 16, (q) => { q.fill('#b08d50').rect(0, 0, 24, 2, '#d7b877').rect(0, 5, 24, 1, '#5f4a30').rect(0, 11, 24, 1, '#5f4a30').rect(0, 13, 24, 3, '#d7b877').rect(0, 15, 24, 1, '#5f4a30'); for (let x = 1; x < 24; x += 4) q.rect(x, 7, 2, 2, '#e2c98c').rect(x, 9, 2, 1, '#6d5535'); q.rect(6, 1, 1, 9, VERDIGRIS).rect(7, 4, 2, 8, VERDIGRIS).rect(17, 6, 1, 9, VERDIGRIS).rect(18, 10, 1, 3, '#77b39c'); });
    p.on('head').lathe({ at: [0, 0.44, 0.02], sides: 10, profile: [[0.78, -0.05], [0.62, 0.08], [0.54, 0.2], [0.51, 0.58], [0.4, 0.76], [0.02, 0.84]], patch: cast })
      .lathe({ at: [0, 0.44, 0.02], sides: 10, profile: [[0.4, 0.06], [0.78, -0.05]], color: '#4a3a2c' })
      .tube({ points: [[-0.2, 1.22, 0.02], [-0.19, 1.46, 0.02], [0, 1.56, 0.02], [0.19, 1.46, 0.02], [0.2, 1.22, 0.02]], radii: 0.065, color: PALE_BRONZE });
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: '#5b4034', patch: tex.weave() }); const b = p.on('chest');
    b.lathe({ at: [0, 0, 0.05], sides: 9, squash: 0.94, profile: [[0.42, -0.14], [0.62, 0.02], [0.66, 0.24], [0.5, 0.46], [0.3, 0.52]], color: BRONZE, patch: tex.rivets() });
    b.lathe({ at: [0, 0.23, 0.66], rot: [Math.PI / 2, 0, 0], sides: 8, profile: [[0.24, 0], [0.2, 0.07], [0.02, 0.1]], color: PALE_BRONZE, colors: [PALE_BRONZE, VERDIGRIS] });
    b.lathe({ at: [0, 0.6, 0], rot: [0.12, 0, 0], sides: 10, squash: 0.92, profile: [[0.44, -0.04], [0.74, 0.04], [0.74, 0.15], [0.46, 0.18]], color: PALE_BRONZE, patch: tex.plate() });
    sleeves(p, { color: '#5b4034' }, 0.3); p.both('fore', (a) => a.box({ at: [0, -0.1, 0], size: [0.31, 0.24, 0.31], from: 'top', taper: 0.8, color: BRONZE, patch: tex.rivets() }));
    p.hang('chest', [0, -0.02, -0.56], { loose: 0.9, settle: 0.4, lift: 0.4 }, (d) => { d.box({ at: [0, 0.05, -0.02], size: [0.06, 0.42, 0.06], from: 'top', color: RED }); d.box({ at: [0, -0.32, -0.02], size: [0.14, 0.26, 0.14], from: 'top', taper: 0.6, color: BRONZE }); knob(d, [0, -0.64, -0.02], 0.12, PALE_BRONZE, 0, tex.plate()); });
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: '#5b4034' }); thighs(p, { color: '#5b4034' }); p.on('hips').box({ at: [0, 0.14, 0], size: [0.64, 0.12, 0.5], color: PALE_BRONZE, patch: tex.rivets() });
    legSkirt(p, { y: [0.12, -0.14], top: [0.32, 0.25], bottom: [0.6, 0.48], patch: tex.rivets(), color: BRONZE });
    legSkirt(p, { y: [-0.08, -0.33], top: [0.5, 0.38], bottom: [0.82, 0.7], patch: tex.rivets(), color: '#6aa892' });
    shins(p, { color: BRONZE, patch: tex.rivets() }, 0.27, 1.12); shoes(p, { color: '#4a3a34', sole: BRONZE, width: 0.33 });
  },
};

const BLACK = '#33323f', WHITE = '#e9e4da', SHEEN = '#3c7fb0';
/** A long tail feather: near-black with a blue eye and a white tip. */
const tailFeather = () => painted('magpieTail', 11, 40, (q) => { for (let y = 0; y < 40; y++) { const w = y < 4 ? 1 : y < 12 ? 3 : y < 34 ? 5 : y < 37 ? 4 : y < 39 ? 2 : 1; q.rect(5 - w, y, 2 * w + 1, 1, y > 33 ? WHITE : y > 30 ? SHEEN : '#3a3a49'); if (w > 2 && y < 31) { q.dot(5 - w, y, '#25242f').dot(5 + w, y, '#25242f'); if (y % 4 === 0) q.rect(2, y, 2, 1, SHEEN).rect(7, y, 2, 1, '#565a70'); } q.dot(5, y, y > 33 ? '#a8a2a0' : '#8b8898'); } });
export const magpie = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    b.box({ at: [0, 0.5, -0.03], size: [0.86, 0.36, 0.8], from: 'base', taper: 0.74, color: BLACK, patch: tex.scales() }).box({ at: [0, 0.02, -0.27], size: [0.84, 0.5, 0.3], from: 'base', color: BLACK, patch: tex.plumage() });
    for (const s of [1, -1]) b.box({ at: [s * 0.4, 0.06, -0.06], size: [0.07, 0.46, 0.36], from: 'base', color: WHITE, patch: tex.weave() });
    // The beak: heavy, over the brow, dipping at the tip.
    b.box({ at: [0, 0.6, 0.3], rot: [Math.PI / 2 + 0.12, 0, 0], size: [0.46, 0.44, 0.28], from: 'base', taper: [0.6, 0.72], color: '#d8a23e', patch: tex.plate() }).box({ at: [0, 0.55, 0.72], rot: [Math.PI / 2 + 0.65, 0, 0], size: [0.276, 0.34, 0.2], from: 'base', taper: 0.14, color: '#b97f2c' });
    for (const s of [1, -1]) b.box({ at: [s * 0.36, 0.67, 0.27], size: [0.13, 0.14, 0.14], color: WHITE }).box({ at: [s * 0.39, 0.67, 0.31], size: [0.1, 0.08, 0.09], color: '#1d1b26' });
    p.hang('head', [0, 0.84, -0.16], { loose: -0.3, settle: 0.18 }, (d) => { for (const [i, a] of [-0.35, -0.8, -1.25].entries()) d.box({ at: [(i - 1) * 0.05, 0, 0], rot: [a, 0, (i - 1) * 0.18], size: [0.1, 0.5 - i * 0.04, 0.16], from: 'base', taper: 0.25, color: i === 1 ? SHEEN : BLACK }); });
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: WHITE, patch: tex.scales() }); const b = p.on('chest');
    flare(b, { y: [0.7, 0.3], top: [0.3, 0.22], bottom: [0.5, 0.42], patch: tex.plumage(), color: BLACK }); flare(b, { y: [0.74, 0.52], top: [0.26, 0.2], bottom: [0.44, 0.38], patch: tex.plumage(), color: WHITE });
    b.box({ at: [0, 0.54, 0.4], size: [0.15, 0.15, 0.08], rot: [0, 0, 0.785], color: SHEEN });
    p.both('arm', (a) => { flare(a, { y: [0.13, -0.3], top: [0.13, 0.13], bottom: [0.22, 0.25], patch: tex.plumage(), color: BLACK }); });
    // Pinions along the back of the forearms.
    p.both('fore', (a, s) => { a.box({ at: [0, 0, 0], size: [0.25, 0.36, 0.25], from: 'top', color: BLACK, patch: tex.wrap() }); for (let i = 0; i < 3; i++) a.box({ at: [s * 0.04, -0.04 - i * 0.11, -0.1], rot: [2.05 + i * 0.12, 0, 0], size: [0.06, 0.6 - i * 0.12, 0.16], from: 'base', taper: [1, 0.35], color: i === 1 ? WHITE : BLACK }); });
    ([[-0.2, 0.02, 1.35], [0, 0, 1.7], [0.2, 0.02, 1.35]] as V3[]).forEach(([x, y, l], i) => p.hang('chest', [x, y + 0.06, -0.26], { rest: [0.95, 0, (i - 1) * 0.16], loose: 0.45, settle: 0.3 + i * 0.04, lift: 0.3 }, (d) => d.poly({ points: [[-0.2, -l, 0.03], [0.2, -l, 0.03], [0.2, 0, 0], [-0.2, 0, 0]], patch: tailFeather() }).poly({ points: [[0, -l, -0.11], [0, -l, 0.16], [0, 0, 0.1], [0, 0, -0.1]], patch: tailFeather() })));
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: BLACK }); thighs(p, { color: BLACK, patch: tex.scales() }, 0.34, 0.95); shins(p, { color: '#b9b2ae', patch: tex.wrap() }, 0.22);
    p.both('leg', (b) => { flare(b, { y: [-0.14, -0.44], top: [0.15, 0.17], bottom: [0.32, 0.4], patch: tex.plumage(), color: WHITE }); });
    p.both('foot', (b) => { b.box({ at: [0, -0.06, 0.02], size: [0.25, 0.15, 0.3], from: 'base', color: '#d8a23e', patch: tex.plate() }); for (const x of [-1, 0, 1]) b.box({ at: [x * 0.1, -0.07, 0.1], rot: [Math.PI / 2, 0, -x * 0.3], size: [0.11, 0.52, 0.12], from: 'base', taper: 0.35, color: '#d8a23e' }); b.box({ at: [0, -0.06, -0.08], rot: [-Math.PI / 2 + 0.3, 0, 0], size: [0.11, 0.36, 0.11], from: 'base', taper: 0.2, color: '#b97f2c' }); });
    p.on('hips').box({ at: [0, 0.15, 0], size: [0.62, 0.1, 0.48], color: SHEEN });
  },
};
