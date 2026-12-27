/** Tier 4: from the Kiln Heart. A stage general in paper, a suit of cracked pottery, and the fire's own heir. */
import type { V3 } from '../kit';
import { blade, hips, knob, legSkirt, painted, shins, shoes, sleeves, tex, thighs, torso, type Piece } from './parts';

const VERMILION = '#c93d2c', PAPER = '#f0e6cd', BLUE = '#3f6f9e', GILT = '#e0b048', INK = '#2b2733';
export const paperflags = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    const band = painted('opera', 18, 10, (q) => { q.fill('#3f6f9e').rect(0, 0, 18, 1, '#e0b048').rect(0, 8, 18, 2, '#e0b048').rect(0, 7, 18, 1, '#2b2733'); for (let x = 1; x < 18; x += 6) q.rect(x, 3, 3, 3, '#f0e6cd').dot(x + 1, 4, '#c93d2c').dot(x + 4, 2, '#e0b048').dot(x + 4, 5, '#7fb0c8'); });
    b.box({ at: [0, 0.52, -0.01], size: [0.9, 0.24, 0.86], from: 'base', patch: band }).box({ at: [0, 0.76, -0.04], size: [0.7, 0.34, 0.66], from: 'base', taper: 0.86, color: VERMILION, patch: tex.scales() }).box({ at: [0, 1.1, -0.04], size: [0.46, 0.3, 0.44], from: 'base', taper: 0.7, patch: band }).box({ at: [0, 1.4, -0.04], size: [0.16, 0.34, 0.16], from: 'base', taper: 0.3, color: GILT })
      .box({ at: [0, 0.1, -0.31], size: [0.8, 0.44, 0.2], from: 'base', color: BLUE, patch: tex.cloth() });
    // Pom-poms on wires, stage-front.
    const pom = (at: V3, r: number, c: string, i: number) => p.hang('head', [at[0] * 0.6, 0.78, at[2] * 0.7], { loose: -0.25, settle: 0.14 + i * 0.03 }, (d) => { d.tube({ sides: 3, points: [[0, 0, 0], [at[0] * 0.4, at[1] - 0.78, at[2] * 0.3]], radii: 0.03, color: GILT }); knob(d, [at[0] * 0.4, at[1] - 0.78, at[2] * 0.3], r, c, 0, tex.fur()); });
    pom([0.5, 1.12, 0.34], 0.15, VERMILION, 0); pom([-0.5, 1.12, 0.34], 0.15, VERMILION, 1); pom([0, 1.2, 0.56], 0.17, '#f0a53c', 2); pom([0.56, 1.06, -0.3], 0.13, '#f0a53c', 3); pom([-0.56, 1.06, -0.3], 0.13, '#f0a53c', 4);
    for (const s of [1, -1]) p.hang('head', [s * 0.5, 0.56, 0.12], { loose: 0.8, settle: 0.26, lift: 0.3 }, (d) => { d.box({ at: [0, 0.04, 0], size: [0.1, 0.12, 0.18], color: GILT }); for (let i = 0; i < 4; i++) d.box({ at: [0, -0.08 - i * 0.12, 0], size: [0.09, 0.09, 0.09], color: i % 2 ? PAPER : VERMILION }); d.box({ at: [0, -0.5, 0], size: [0.12, 0.24, 0.12], from: 'top', taper: 0.5, color: BLUE, patch: tex.cloth() }); });
  },
  body(p: Piece): void {
    torso(p, { color: BLUE, patch: tex.scales() }); const b = p.on('chest'); p.hide('scarf');
    const tiger = painted('tiger', 18, 16, (q) => q.fill('#f0a53c').rect(0, 0, 18, 1, '#8a4a22').rect(0, 15, 18, 1, '#8a4a22').rows(0, 1, { k: '#2b2733', w: '#fff6e0', r: '#c93d2c', o: '#c97a28' }, ['k...kkkkkkkkk...k', 'kk.....kkk.....kk', '..k..o..k..o..k..', '.kkkk.......kkkk.', 'kkwwwk.k.k.kwwwkk', '..wkkw..k..wkkw..', 'k.wwww.o.o.wwww.k', 'kk....kkkkk....kk', '..o...kkkkk...o..', 'k..www..k..www..k', '..wwwwkkkkkwwww..', '.krrrrrrrrrrrrrk.', '.krwrwrrrrrwrwrk.', '..kkkkkkkkkkkkk..']));
    b.box({ at: [0, 0.0, 0.02], size: [0.8, 0.5, 0.72], from: 'base', taper: [0.84, 0.76], color: '#d98f34', patch: tex.scales(), faces: { front: '#f0a53c' } }).poly({ at: [0, 0, 0.012], patch: tiger, points: [[-0.39, 0.01, 0.385], [0.39, 0.01, 0.385], [0.33, 0.49, 0.3], [-0.33, 0.49, 0.3]] });
    b.box({ at: [0, 0.6, 0], size: [0.76, 0.12, 0.54], from: 'base', color: VERMILION, patch: tex.rivets() });
    p.both('arm', (a, s) => a.box({ at: [s * 0.06, -0.12, 0], rot: [0, 0, -s * 0.24], size: [0.42, 0.34, 0.46], from: 'base', taper: 0.66, color: VERMILION, patch: tex.scales() }).box({ at: [s * 0.26, -0.02, 0], size: [0.1, 0.16, 0.2], color: GILT }).box({ at: [0, 0, 0], size: [0.25, 0.42, 0.25], from: 'top', color: PAPER, patch: tex.cloth() }));
    p.both('fore', (a) => a.box({ at: [0, 0, 0], size: [0.33, 0.44, 0.33], from: 'top', taper: 0.8, color: PAPER, patch: tex.cloth() }));
    b.box({ at: [0, 0.48, -0.32], size: [0.6, 0.18, 0.18], color: GILT, patch: tex.rivets() });
    const flag = painted('flag', 20, 16, (q) => { for (let x = 0; x < 20; x++) { const h = Math.max(1, Math.round(16 - x * 0.72)), y0 = Math.floor(x * 0.12); q.rect(x, y0, 1, h, '#c93d2c').rect(x, y0, 1, 1, '#f0e6cd').rect(x, y0 + h - 2, 1, 2, x % 3 ? '#f0e6cd' : '#e0b048'); } q.rect(0, 0, 2, 16, '#f0e6cd').rect(5, 5, 5, 5, '#e0b048').rect(6, 6, 3, 3, '#3f6f9e').rect(12, 5, 3, 1, '#e0b048'); });
    // Four poles in a fan: seen from the side they spread back, from the front they spread out.
    for (const s of [1, -1]) for (const [i, [x, l, back, out]] of ([[0.12, 1.7, -0.26, 0.3], [0.26, 1.42, -0.85, 0.75]] as const).entries())
      p.hang('chest', [s * x, 0.5, -0.34], { rest: [back - (s > 0 ? 0.24 : 0), 0, -s * out], loose: -0.12, settle: 0.16 + i * 0.05, lift: -0.12 }, (d) => d.box({ at: [0, 0, 0], size: [0.07, l, 0.07], from: 'base', color: GILT }).box({ at: [0, l, 0], size: [0.12, 0.2, 0.12], from: 'base', taper: 0.1, color: PAPER }).poly({ patch: flag, points: [[0, l - 0.68, 0], [s * 0.36, l - 0.68, -0.72], [s * 0.36, l, -0.72], [0, l, 0]] }));
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: INK }); thighs(p, { color: PAPER, patch: tex.cloth() }, 0.3); p.on('hips').box({ at: [0, 0.13, 0], size: [0.7, 0.14, 0.52], color: GILT, patch: tex.rivets() });
    const apron = painted('apron', 20, 26, (q) => { q.fill('#3f6f9e').rect(0, 0, 20, 2, '#e0b048').rect(0, 0, 2, 26, '#c93d2c').rect(18, 0, 2, 26, '#c93d2c').rect(2, 2, 1, 20, '#e0b048').rect(17, 2, 1, 20, '#e0b048').rect(0, 18, 20, 4, '#f0e6cd').rect(0, 22, 20, 1, '#2b2733'); for (let x = 0; x < 20; x += 4) q.rect(x, 19, 2, 1, '#3f6f9e').rect(x + 1, 18, 2, 1, '#3f6f9e'); for (let x = 0; x < 20; x++) q.rect(x, 23, 1, 3, x % 2 ? '#e0b048' : '#c93d2c'); q.rows(6, 5, { g: '#e0b048', w: '#f0e6cd', r: '#c93d2c' }, ['..gggg..', '.gwwwwg.', 'gwwrrwwg', 'gwrrrrwg', 'gwwrrwwg', '.gwwwwg.', '..gggg..']); });
    // Broad stiff boards at front, back and side, standing clear of the leg.
    p.both('leg', (b, s) => { const x = (v: number) => s * (v - 0.16); for (const f of [1, -1]) b.poly({ patch: apron, points: [[x(0.01), -0.6, f * 0.44], [x(0.56), -0.6, f * 0.44], [x(0.36), 0.12, f * 0.27], [x(0.01), 0.12, f * 0.27]] }); b.poly({ patch: apron, points: [[x(0.82), -0.54, 0.42], [x(0.82), -0.54, -0.42], [x(0.38), 0.12, -0.25], [x(0.38), 0.12, 0.25]] }); });
    shins(p, { color: INK, patch: tex.cloth() }, 0.27, 1.1); p.both('foot', (b) => b.box({ at: [0, -0.01, 0.09], size: [0.34, 0.14, 0.52], from: 'base', taper: [0.85, 0.7], color: VERMILION, patch: tex.plate() }).box({ at: [0, -0.125, 0.1], size: [0.4, 0.13, 0.58], from: 'base', color: PAPER }));
  },
};

const CLAY = '#a35c3c', CLAY_DARK = '#6b3a30', GLAZE = '#3fa39a', GLAZE_LIGHT = '#8ad0bd', HOT = '#ff9a45';
/** Glaze running down over bare clay. */
const drip = () => painted('drip', 24, 16, (q) => { q.fill('#a35c3c'); for (let i = 0; i < 9; i++) q.rect((i * 7) % 24, 9 + (i * 5) % 6, 2, 1, '#8a4a34'); for (let x = 0; x < 24; x++) { const h = [6, 7, 11, 12, 11, 7, 5, 6, 9, 10, 8, 6][x % 12]!; q.rect(x, 0, 1, h, '#3fa39a').dot(x, h, '#256a6a').dot(x, h - 1, '#8ad0bd'); } q.rect(0, 0, 24, 1, '#c6ecd8').rect(3, 2, 1, 6, '#8ad0bd').rect(15, 2, 1, 4, '#8ad0bd').rect(20, 3, 1, 3, '#8ad0bd').rect(0, 15, 24, 1, '#6b3a30'); });
const crack = () => painted('crack', 14, 14, (q) => q.rows(0, 0, { h: '#ff9a45', y: '#ffe08a' }, ['......h.......', '......hh......', '.....hyh...h..', '.....yh...hh..', '....hy...hy...', '...hyyhhhyh...', '..hh..yyh.....', 'hhh...hyh.....', '.......hyh....', '......hh.hhh..', '.....hy....hh.', '....hh........', '....h.........', '...h..........']));
export const glazeguard = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    b.lathe({ at: [0, 0.48, -0.03], sides: 9, profile: [[0.58, 0], [0.74, 0.16], [0.68, 0.38], [0.4, 0.58]], patch: drip() }).lathe({ at: [0, 0.48, -0.03], sides: 9, profile: [[0.38, 0.56], [0.48, 0.7], [0.4, 0.73], [0.02, 0.62]], color: GLAZE, patch: tex.plate() }).lathe({ at: [0, 0.48, -0.03], sides: 9, profile: [[0.36, 0.05], [0.58, 0]], color: CLAY_DARK });
    b.box({ at: [0, 0.02, -0.28], size: [0.84, 0.5, 0.28], from: 'base', color: CLAY, patch: tex.rivets() }); for (const s of [1, -1]) b.box({ at: [s * 0.43, 0.02, 0.0], size: [0.1, 0.48, 0.42], from: 'base', color: CLAY, patch: tex.plate() });
    for (const s of [1, -1]) b.box({ at: [s * 0.21, 0.67, 0.64], rot: [0, s * 0.33, s * 0.25], size: [0.22, 0.1, 0.1], color: HOT, glow: 1 });
    // Crooked spout, with its own small weather.
    b.tube({ sides: 6, points: [[0, 1.0, -0.12], [0, 1.34, -0.2], [0.04, 1.44, -0.46], [0.04, 1.66, -0.56]], radii: [0.2, 0.17, 0.16, 0.2], color: CLAY, colors: [CLAY, GLAZE, CLAY] }).box({ at: [0.04, 1.66, -0.56], size: [0.26, 0.06, 0.26], color: HOT, glow: 1 });
    const puff = p.hang('head', [0.04, 1.72, -0.58], { rest: [-0.25, 0, 0], loose: -0.7, settle: 0.4, lift: -0.5 }, (d) => knob(d, [0, 0.12, 0], 0.13, '#b9b2b0', 0.2)); p.hang(puff, [0, 0.24, 0], { rest: [-0.4, 0, 0], loose: -0.9, settle: 0.5, lift: -0.4 }, (d) => { knob(d, [0.03, 0.16, 0], 0.17, '#9a9498', 0.1); knob(d, [-0.04, 0.42, -0.06], 0.11, '#7e7a82'); });
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: CLAY_DARK }); const b = p.on('chest');
    b.lathe({ at: [0, -0.06, 0.02], sides: 8, squash: 0.86, profile: [[0.44, 0], [0.52, 0.2], [0.5, 0.52], [0.38, 0.68]], patch: drip() });
    b.box({ at: [0, 0.2, 0.46], size: [0.34, 0.32, 0.1], color: CLAY_DARK, patch: tex.rivets() }).box({ at: [0, 0.2, 0.5], size: [0.22, 0.2, 0.06], color: HOT, glow: 1 }); for (const x of [-0.05, 0.05]) b.box({ at: [x, 0.2, 0.54], size: [0.04, 0.22, 0.03], color: CLAY_DARK });
    p.both('arm', (a, s) => {
      a.lathe({ at: [s * 0.18, -0.16, 0], rot: [0, 0, -s * 0.3], sides: 8, profile: [[0.44, -0.04], [0.52, 0.16], [0.44, 0.38], [0.2, 0.54], [0.02, 0.56]], patch: drip() });
      for (const f of [1, -1]) a.poly({ patch: crack(), glow: 1, points: [[s * 0.18 - 0.2, -0.1, f * 0.51], [s * 0.18 + 0.2, -0.16, f * 0.51], [s * 0.18 + 0.24, 0.24, f * 0.43], [s * 0.18 - 0.12, 0.28, f * 0.43]] }); a.poly({ patch: crack(), glow: 1, points: [[s * 0.71, -0.26, 0.24], [s * 0.71, -0.26, -0.24], [s * 0.66, 0.2, -0.2], [s * 0.66, 0.2, 0.2]] });
      a.box({ at: [0, -0.06, 0], size: [0.24, 0.34, 0.24], from: 'top', color: CLAY_DARK });
    });
    p.both('fore', (a) => a.lathe({ at: [0, -0.38, 0], sides: 6, profile: [[0.24, 0], [0.19, 0.16], [0.16, 0.34]], patch: drip() }));
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: CLAY_DARK }); thighs(p, { color: CLAY_DARK }); p.on('hips').box({ at: [0, 0.13, 0], size: [0.7, 0.14, 0.54], color: CLAY, patch: tex.rivets() });
    legSkirt(p, { y: [0.1, -0.16], top: [0.33, 0.25], bottom: [0.62, 0.52], patch: tex.tiles(), color: GLAZE }); legSkirt(p, { y: [-0.08, -0.4], top: [0.42, 0.34], bottom: [0.78, 0.66], patch: tex.tiles(), color: '#2f8080' });
    // Eaves: the corners kick up like a roof.
    p.both('leg', (b, s) => { for (const f of [1, -1]) { b.box({ at: [s * 0.59, -0.42, f * 0.64], rot: [f * 0.9, 0, -s * 0.9], size: [0.15, 0.36, 0.15], from: 'base', taper: 0.2, color: GLAZE_LIGHT }); b.box({ at: [s * 0.43, -0.18, f * 0.5], rot: [f * 0.9, 0, -s * 0.9], size: [0.12, 0.26, 0.12], from: 'base', taper: 0.2, color: GLAZE_LIGHT }); } });
    p.both('shin', (b) => b.lathe({ at: [0, -0.3, 0], sides: 6, profile: [[0.17, 0], [0.24, 0.12], [0.2, 0.34]], patch: drip() })); shoes(p, { color: CLAY, patch: tex.plate(), sole: CLAY_DARK, width: 0.36, length: 0.52, high: 0.18 });
  },
};

const GOLD = '#dba63f', GOLD_LIGHT = '#f4d683', FLAME = '#ff8a3c', CRIMSON = '#a3262c', COAL = '#3a2430';
export const emberheir = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    b.box({ at: [0, 0.5, -0.01], size: [0.88, 0.16, 0.84], from: 'base', color: GOLD, patch: tex.rivets() }).box({ at: [0, 0.64, -0.05], size: [0.8, 0.22, 0.76], from: 'base', taper: 0.7, color: CRIMSON, patch: tex.scales() }).box({ at: [0, 0.05, -0.3], size: [0.8, 0.48, 0.2], from: 'base', color: CRIMSON, patch: tex.scales() });
    // The crown burns forwards, as if he were always running backwards.
    const tongue = (x: number, big: number, c: string, lean: number) => { const T = (z: number, y: number): [number, number] => [z * big + 0.02 + y * big * lean, 0.6 + y * big]; blade(b, x, 0.13, [T(-0.42, 0), T(-0.3, 0.5), T(0.12, 0.86), T(0.3, 0.42), T(0.34, 0)], c); blade(b, x, 0.1, [T(-0.02, 0.74), T(0.72, 1.12), T(0.24, 0.52)], FLAME, FLAME, 0.9); };
    tongue(0, 1.0, GOLD, 0.05); tongue(0.3, 0.72, GOLD_LIGHT, 0.1); tongue(-0.3, 0.72, GOLD_LIGHT, 0.1); b.box({ at: [0, 0.62, 0.44], size: [0.17, 0.2, 0.1], color: FLAME, glow: 1 });
    // One plume, far longer than is sensible.
    const plume = (from: string, to: string, w: number) => (d: ReturnType<Piece['on']>): void => { d.box({ at: [0, 0, 0], size: [0.12, 0.66, w], from: 'base', taper: [1, 1.05], color: from, patch: tex.weave() }).box({ at: [0, 0.06, 0], size: [0.14, 0.5, 0.06], from: 'base', color: to }); };
    let at = p.hang('head', [0, 0.8, -0.34], { rest: [-0.65, 0, 0], loose: -0.25, settle: 0.18, lift: -0.35 }, plume(CRIMSON, GOLD, 0.2)); at = p.hang(at, [0, 0.62, 0], { rest: [-0.55, 0, 0], loose: -0.4, settle: 0.24, lift: -0.15 }, plume('#c63a2c', GOLD, 0.26)); at = p.hang(at, [0, 0.62, 0], { rest: [-0.6, 0, 0], loose: -0.5, settle: 0.3 }, plume('#e25f30', GOLD_LIGHT, 0.28));
    p.hang(at, [0, 0.62, 0], { rest: [-0.45, 0, 0], loose: -0.6, settle: 0.36 }, (d) => { d.box({ at: [0, 0, 0], size: [0.12, 0.6, 0.3], from: 'base', taper: [0.7, 0.15], color: FLAME, glow: 0.6 }); });
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: GOLD, patch: tex.scales() }, 0.03); const b = p.on('chest');
    b.box({ at: [0, 0.0, 0], size: [0.72, 0.16, 0.54], from: 'base', color: CRIMSON, patch: tex.wrap() }).box({ at: [0, 0.32, 0.27], size: [0.26, 0.26, 0.08], rot: [0, 0, 0.785], color: GOLD_LIGHT, patch: tex.plate() }).box({ at: [0, 0.32, 0.31], size: [0.12, 0.12, 0.06], rot: [0, 0, 0.785], color: FLAME, glow: 1 });
    sleeves(p, { color: COAL }, 0.42); p.both('fore', (a) => a.box({ at: [0, -0.02, 0], size: [0.29, 0.38, 0.29], from: 'top', taper: 1.12, color: GOLD, patch: tex.plate() }));
    // Right shoulder, nearest the viewer: a whole bonfire, on the chest so it stays upright. Left shoulder: nothing but cloak.
    const a = p.on('armR'); a.lathe({ at: [-0.12, -0.1, 0], rot: [0, 0, 0.3], sides: 7, profile: [[0.44, -0.04], [0.48, 0.14], [0.34, 0.36], [0.02, 0.44]], color: GOLD, patch: tex.scales() });
    const flameAt = (x: number, z: number, h: number, w: number, lean: number) => { const up = (list: [number, number][]) => list.map(([a, c]) => [a, c + 0.56] as const); blade(b, x - 0.38, 0.12, up([[z + w, 0.02], [z + w * 1.05, h * 0.36], [z + w * 0.25, h * 0.62], [z + lean, h], [z - w * 1.0, h * 0.42], [z - w, 0.02]]), CRIMSON, '#d9512e'); blade(b, x - 0.38, 0.16, up([[z + w * 0.5, 0.1], [z + lean * 0.4, h * 0.68], [z - w * 0.6, 0.1]]), FLAME, FLAME, 0.9); };
    flameAt(-0.34, -0.06, 0.92, 0.42, -0.42); flameAt(-0.1, -0.4, 0.66, 0.32, -0.5); flameAt(-0.2, 0.3, 0.5, 0.26, -0.02);
    const cloak = painted('cloak', 24, 30, (q) => { for (let x = 0; x < 24; x++) { const n = x % 8, cut = Math.abs(n - 3) * 2 + (x < 8 ? 6 : x < 16 ? 2 : 0), h = 30 - cut; q.rect(x, 0, 1, h, x % 6 === 2 ? '#7c1d28' : x % 6 === 4 ? '#bb3530' : '#a3262c').rect(x, Math.max(0, h - 7), 1, 7, '#d9512e').rect(x, Math.max(0, h - 3), 1, 3, '#ffb04c'); } q.rect(0, 0, 24, 2, '#dba63f').rect(0, 2, 24, 1, '#5a1420'); });
    p.hang('chest', [0.06, 0.66, -0.28], { rest: [0.2, 0, 0], loose: 0.55, settle: 0.3, lift: 0.6 }, (d) => d.poly({ patch: cloak, points: [[-0.36, -1.24, -0.2], [0.66, -1.32, -0.24], [0.42, 0.02, 0], [-0.38, 0.02, 0]] }).poly({ patch: cloak, points: [[0.66, -1.32, -0.24], [0.74, -1.12, 0.26], [0.48, 0.02, 0.2], [0.42, 0.02, 0]] }));
    b.box({ at: [0.06, 0.66, -0.02], size: [0.86, 0.1, 0.56], color: GOLD, patch: tex.rivets() });
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: COAL }); thighs(p, { color: COAL, patch: tex.cloth() }, 0.31); p.on('hips').box({ at: [0, 0.13, 0], size: [0.68, 0.13, 0.52], color: GOLD, patch: tex.rivets() });
    const lick = painted('lick', 16, 20, (q) => { for (let x = 0; x < 16; x++) { const cut = [9, 5, 2, 0, 3, 7, 10, 8, 6, 3, 1, 4, 7, 9, 11, 13][x]!, h = 20 - cut; q.rect(x, 0, 1, h, x % 5 === 2 ? '#7c1d28' : '#a3262c').rect(x, h - 5, 1, 5, '#d9512e').rect(x, h - 2, 1, 2, '#ffb04c'); } });
    legSkirt(p, { y: [0.1, -0.42], top: [0.33, 0.25], bottom: [0.62, 0.54], patch: lick });
    p.both('shin', (b, s) => { b.box({ at: [0, 0.06, 0], size: [0.26, 0.36, 0.28], from: 'top', taper: 1.3, color: GOLD, patch: tex.plate() }); blade(b, 0, 0.14, [[0.14, -0.16], [0.56, 0.44], [-0.02, 0.12]], GOLD_LIGHT, GOLD); blade(b, s * 0.12, 0.1, [[-0.08, -0.24], [-0.68, 0.34], [-0.12, 0.1]], FLAME, FLAME, 0.7); });
    p.both('foot', (b) => { b.box({ at: [0, -0.125, 0.04], size: [0.34, 0.2, 0.4], from: 'base', taper: 0.85, color: GOLD, patch: tex.plate() }); for (const x of [-1, 0, 1]) b.box({ at: [x * 0.12, -0.09, 0.18], rot: [Math.PI / 2 - 0.1, 0, -x * 0.2], size: [0.12, 0.4, 0.14], from: 'base', taper: 0.2, color: GOLD_LIGHT }); b.box({ at: [0, -0.05, -0.12], rot: [-1.1, 0, 0], size: [0.12, 0.3, 0.12], from: 'base', taper: 0.15, color: GOLD_LIGHT }); });
  },
};
