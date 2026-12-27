/** Tier 3: shed skins from the Silk Hollow. Green blades, dusty wings, far too many legs. */
import type { V3 } from '../kit';
import { blade, flare, hips, legSkirt, painted, shins, shoes, sleeves, tex, thighs, torso, type Piece } from './parts';

const GREEN = '#8fae4c', LEAF = '#5f8240', DEEP = '#33483a', PINK = '#d9607a';
export const mantis = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    // Upside-down triangle: broad across the eyes, pointed over the nose.
    b.box({ at: [0, 0.5, 0.02], size: [0.78, 0.38, 0.78], from: 'base', taper: [1.42, 0.8], color: GREEN, patch: tex.plate() }).box({ at: [0, 0.88, 0], size: [1.1, 0.12, 0.62], from: 'base', taper: 0.6, color: LEAF }).box({ at: [0, 0.74, 0.3], rot: [2.55, 0, 0], size: [0.44, 0.46, 0.14], from: 'base', taper: 0.18, color: '#b9cf6e', patch: tex.plate() }).box({ at: [0, 0.08, -0.29], size: [0.78, 0.46, 0.2], from: 'base', color: DEEP, patch: tex.segment() });
    for (const s of [1, -1]) {
      b.lathe({ at: [s * 0.56, 0.76, 0.16], rot: [0.5, 0, -s * 0.5], sides: 6, profile: [[0.02, -0.24], [0.19, -0.1], [0.19, 0.1], [0.02, 0.26]], color: PINK, colors: ['#a8405c', PINK, '#f0a0a8'] });
      const root = p.hang('head', [s * 0.14, 0.94, 0.16], { rest: [0.35, 0, -s * 0.38], loose: -0.35, settle: 0.2, lift: -0.25 }, (d) => d.tube({ points: [[0, 0, 0], [0, 0.4, 0.04], [0, 0.68, -0.1]], radii: [0.06, 0.05, 0.045], color: LEAF }));
      p.hang(root, [0, 0.67, -0.09], { loose: -0.6, settle: 0.26, lift: -0.3 }, (d) => d.tube({ points: [[0, 0, 0], [0, 0.2, -0.3], [0, 0.12, -0.72]], radii: [0.045, 0.045, 0.03], color: GREEN }));
    }
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: DEEP, patch: tex.segment() }, -0.02); const b = p.on('chest');
    b.box({ at: [0, 0.1, 0.12], size: [0.4, 0.6, 0.36], from: 'base', taper: [1.5, 0.9], color: GREEN, patch: tex.plate() }).box({ at: [0, 0.5, -0.02], size: [0.78, 0.26, 0.56], from: 'base', taper: 0.8, color: LEAF, patch: tex.plate() });
    sleeves(p, { color: DEEP, patch: tex.segment() }, 0.4, 0.24);
    // Folded raptor arms: the blade runs back past the elbow and hooks.
    p.both('fore', (a, s) => { a.box({ at: [0, 0, 0], size: [0.27, 0.4, 0.28], from: 'top', color: GREEN, patch: tex.plate() }); blade(a, s * 0.12, 0.09, [[0.1, -0.4], [-0.14, -0.46], [-0.66, -0.06], [-0.84, 0.62], [-0.38, 0.22]], '#b9cf6e', LEAF); blade(a, s * 0.12, 0.1, [[-0.42, 0.24], [-0.84, 0.62], [-0.6, 0.06]], PINK, PINK); for (const [z, y] of [[0.1, -0.14], [0.1, -0.3]] as const) a.box({ at: [0, y, z], rot: [1.9, 0, 0], size: [0.09, 0.18, 0.09], from: 'base', taper: 0.1, color: '#e8e3b0' }); });
    const wing = painted('elytra', 14, 30, (q) => { for (let y = 0; y < 30; y++) { const w = y < 4 ? 4 : y < 22 ? 6 : Math.max(0, 6 - Math.floor((y - 21) * 0.75)); q.rect(7 - w, y, w * 2, 1, y > 20 ? '#7c9c46' : '#8fae4c').dot(7 - w, y, '#4e6c38').dot(6 + w, y, '#4e6c38'); if (y % 5 === 2) q.rect(8 - w, y, w - 1, 1, '#6d8c3f').rect(8, y + 1, Math.max(0, w - 2), 1, '#6d8c3f'); q.dot(7, y, '#c4d67c'); } q.rect(5, 14, 4, 4, '#33483a').rect(6, 15, 2, 2, '#d9607a'); });
    for (const s of [1, -1]) p.hang('chest', [s * 0.12, 0.56, -0.28], { rest: [0.38, s * 0.2, s * 0.2], loose: 0.4, settle: 0.24, lift: 0.5 }, (d) => { d.poly({ patch: wing, points: [[-0.26, -1.36, -0.02], [0.26, -1.36, -0.02], [0.26, 0, 0], [-0.26, 0, 0]] }); blade(d, 0, 0.05, [[0.04, 0], [0.02, -1.3], [-0.16, -0.7], [-0.12, -0.1]], '#c4d67c', LEAF); });
  },
  legs(p: Piece): void {
    p.hide('skirt', 'tail'); hips(p, { color: DEEP, patch: tex.segment() });
    // The long abdomen, carried out behind and tipped up.
    p.on('hips').tube({ sides: 6, points: [[0, 0.08, -0.16], [0, -0.02, -0.55], [0, -0.04, -0.98], [0, 0.14, -1.36], [0, 0.42, -1.58]], radii: [0.17, 0.3, 0.27, 0.16, 0.03], color: GREEN, colors: [GREEN, LEAF, GREEN, '#e8e3b0'], patch: tex.segment() });
    p.both('leg', (b, s) => { b.box({ at: [s * 0.03, 0.1, 0], size: [0.24, 0.5, 0.28], from: 'top', taper: [1.5, 1.8], color: GREEN, patch: tex.plate() }); blade(b, s * 0.03, 0.1, [[0.15, -0.2], [0.58, 0.02], [0.17, -0.42]], '#e8e3b0'); });
    shins(p, { color: LEAF, patch: tex.segment() }, 0.21, 1.1);
    p.both('shin', (b) => { blade(b, 0, 0.09, [[-0.1, 0.02], [-0.6, 0.24], [-0.1, -0.14]], '#e8e3b0'); blade(b, 0, 0.09, [[-0.1, -0.14], [-0.46, -0.02], [-0.1, -0.28]], PINK); });
    p.both('foot', (b) => b.box({ at: [0, -0.125, 0.12], size: [0.27, 0.17, 0.6], from: 'base', taper: [0.8, 0.6], lean: [0, -0.1], color: GREEN, patch: tex.plate() }).box({ at: [0, -0.1, -0.12], rot: [-1.0, 0, 0], size: [0.1, 0.32, 0.1], from: 'base', taper: 0.1, color: '#e8e3b0' }));
  },
};

const DUST = '#d9ccb4', PLUM = '#6b4a63', MAUVE = '#a5839a', AMBER = '#e2a03c';
export const moth = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    b.box({ at: [0, 0.48, -0.03], size: [0.9, 0.4, 0.86], from: 'base', taper: 0.72, color: DUST, patch: tex.fur() }); flare(b, { y: [0.62, 0.38], top: [0.44, 0.42], bottom: [0.54, 0.5], z: -0.03, patch: tex.furEdge(), color: '#efe6d2' }).box({ at: [0, 0.05, -0.28], size: [0.84, 0.46, 0.26], from: 'base', color: DUST, patch: tex.fur() });
    for (const s of [1, -1]) b.box({ at: [s * 0.3, 0.7, 0.35], size: [0.26, 0.24, 0.18], rot: [-0.2, s * 0.3, 0], color: AMBER }).box({ at: [s * 0.31, 0.69, 0.42], size: [0.11, 0.12, 0.1], rot: [-0.2, s * 0.3, 0], color: '#33263a' });
    const comb = painted('comb', 17, 26, (q) => { for (let y = 0; y < 26; y++) { const w = y < 3 ? 3 : y < 14 ? 8 : y < 21 ? 6 : 2; if (y % 3 !== 2) q.rect(8 - w, y, w * 2 + 1, 1, y % 3 ? '#a5839a' : '#e6d6c4'); q.rect(7, y, 3, 1, '#6b4a63'); } });
    for (const s of [1, -1]) p.hang('head', [s * 0.24, 0.84, 0.12], { rest: [0.12, 0, -s * 0.62], loose: -0.4, settle: 0.24, lift: -0.35 }, (d) => d.poly({ patch: comb, points: [[-0.3, 0, 0], [0.3, 0, 0], [0.3, 0.98, -0.04], [-0.3, 0.98, -0.04]] }).poly({ patch: comb, points: [[0, 0, 0.3], [0, 0, -0.3], [0, 0.98, -0.34], [0, 0.98, 0.26]] }));
  },
  body(p: Piece): void {
    p.hide('scarf', 'tail'); torso(p, { color: PLUM, patch: tex.fur() }); const b = p.on('chest');
    flare(b, { y: [0.74, 0.4], top: [0.3, 0.26], bottom: [0.54, 0.46], patch: tex.furEdge(), color: '#efe6d2' }); flare(b, { y: [0.56, 0.24], top: [0.36, 0.28], bottom: [0.48, 0.4], patch: tex.furEdge(), color: MAUVE });
    sleeves(p, { color: PLUM, patch: tex.fur() }, 0.36, 0.26); p.both('fore', (a) => flare(a, { y: [-0.1, -0.38], top: [0.12, 0.12], bottom: [0.2, 0.2], patch: tex.furEdge(), color: '#efe6d2' }));
    // Root at the top left, tip to the right; an eye on each.
    const wing = (name: string, w: number, h: number, edge: (y: number) => number, eye: [number, number, number]) => painted(name, w, h, (q) => {
      for (let y = 0; y < h; y++) { const e = Math.max(1, Math.round(edge(y / (h - 1)) * w)); q.rect(0, y, e, 1, '#cdbb9f').rect(Math.max(0, e - 5), y, 3, 1, '#a5839a').rect(Math.max(0, e - 2), y, 2, 1, '#6b4a63'); if (y > h - 3) q.rect(0, y, e, 1, '#6b4a63'); if (y % 4 === 1) q.rect(1, y, Math.max(0, e - 7), 1, '#b7a288'); }
      const [ex, ey, r] = eye; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r + 0.2) q.dot(ex + x, ey + y, d > r - 1 ? '#4a3148' : d > r - 2.4 ? '#efe6d2' : d > r - 4 ? '#e2a03c' : '#2a1f33'); } q.dot(ex - 1, ey - 1, '#fff6e0');
    });
    const upper = wing('mothUpper', 26, 24, (t) => t < 0.12 ? 0.6 + t * 3 : t < 0.45 ? 1 : 1 - (t - 0.45) * 0.75, [15, 9, 6]), lower = wing('mothLower', 20, 24, (t) => t < 0.6 ? 0.72 + t * 0.45 : 1 - (t - 0.6) * 1.7, [11, 12, 5]);
    for (const s of [1, -1]) {
      p.hang('chest', [s * 0.06, 0.34, -0.3], { rest: [0.12, s * 0.3, 0], loose: 0.35, settle: 0.3, lift: 0.45 }, (d) => d.poly({ patch: lower, points: [[0, -1.12, -0.12], [s * 1.0, -1.12, -0.3], [s * 0.9, 0.05, -0.1], [0, 0.05, 0]] }));
      p.hang('chest', [s * 0.06, 0.66, -0.34], { rest: [0.1, s * 0.42, s * 0.08], loose: 0.25, settle: 0.22, lift: 0.35 }, (d) => d.poly({ patch: upper, points: [[0, -0.98, -0.08], [s * 1.36, -0.92, -0.24], [s * 1.36, 0.2, -0.16], [0, 0.12, 0]] }));
    }
  },
  legs(p: Piece): void {
    p.hide('skirt'); hips(p, { color: PLUM, patch: tex.fur() }); shins(p, { color: PLUM, patch: tex.fur() }, 0.23); shoes(p, { color: '#4a3148', sole: '#33263a', width: 0.28 });
    legSkirt(p, { y: [0.14, -0.2], top: [0.3, 0.23], bottom: [0.54, 0.44], patch: tex.furEdge(), color: MAUVE }); legSkirt(p, { y: [-0.1, -0.52], top: [0.38, 0.32], bottom: [0.7, 0.58], patch: tex.furEdge(), color: '#efe6d2' });
    p.on('hips').box({ at: [0, 0.15, 0], size: [0.62, 0.1, 0.48], color: AMBER });
  },
};

const SHELL = '#5a2f3a', SHELL_LIGHT = '#85434a', SHELL_DARK = '#35202c', PRONG = '#e8772e';
/** Curved foot of a centipede, out to one side and down. */
const prong = (b: ReturnType<Piece['on']>, s: number, at: V3, size: number, sweep = -0.1) => b.box({ at, rot: [sweep, 0, -s * 1.15], size: [0.09, 0.3 * size, 0.1], from: 'base', color: PRONG }).box({ at: [at[0] + s * 0.26 * size, at[1] + 0.1 * size, at[2] + sweep * 0.12], rot: [sweep, 0, -s * 2.5], size: [0.09, 0.32 * size, 0.09], from: 'base', taper: 0.15, color: '#f0a050' });
export const hundredrung = {
  head(p: Piece): void {
    p.hide('hair', 'ears'); const b = p.on('head');
    b.box({ at: [0, 0.5, 0.1], size: [0.92, 0.2, 0.86], from: 'base', taper: [0.9, 0.84], color: SHELL_LIGHT, patch: tex.segment() }).box({ at: [0, 0.6, -0.16], size: [1.0, 0.22, 0.6], from: 'base', taper: [0.8, 0.8], color: SHELL, patch: tex.segment() }).box({ at: [0, 0.1, -0.32], rot: [0.12, 0, 0], size: [0.94, 0.52, 0.26], from: 'base', color: SHELL, patch: tex.segment() });
    for (const s of [1, -1]) {
      b.tube({ points: [[s * 0.44, 0.5, 0.2], [s * 0.62, 0.44, 0.56], [s * 0.4, 0.36, 0.9], [s * 0.1, 0.34, 0.98]], radii: [0.12, 0.13, 0.09, 0.02], color: PRONG, colors: [SHELL_LIGHT, PRONG, '#f0a050'] }).box({ at: [s * 0.3, 0.66, 0.48], size: [0.14, 0.1, 0.12], color: '#ffd070', glow: 0.8 });
      p.hang('head', [s * 0.3, 0.76, 0.3], { rest: [-0.5, 0, -s * 0.42], loose: -0.5, settle: 0.24, lift: -0.3 }, (d) => d.tube({ points: [[0, 0, 0], [0, 0.34, -0.12], [0, 0.42, -0.56], [0, 0.18, -0.95]], radii: [0.055, 0.05, 0.045, 0.03], color: PRONG, colors: [SHELL_LIGHT, PRONG, '#f0a050'] }));
    }
  },
  body(p: Piece): void {
    p.hide('scarf'); torso(p, { color: SHELL_DARK, patch: tex.segment() }); const b = p.on('chest');
    for (let i = 0; i < 3; i++) b.box({ at: [0, 0.06 + i * 0.19, 0.25], size: [0.5 + i * 0.05, 0.17, 0.1], from: 'base', taper: 0.9, color: i % 2 ? '#c9a06a' : '#dcb880' });
    // A hunched back of overlapping shells, a rung of legs under each.
    const arc: [number, number, number, number][] = [[1.02, -0.36, 0.35, 0.8], [0.84, -0.66, 0.9, 0.98], [0.5, -0.8, 1.45, 1.0], [0.16, -0.74, 1.85, 0.9]];
    for (const [i, [y, z, r, w]] of arc.entries()) { b.box({ at: [0, y, z], rot: [r - Math.PI / 2, 0, 0], size: [w, 0.24, 0.48], taper: [0.72, 0.9], color: i % 2 ? SHELL : SHELL_LIGHT, patch: tex.segment() }); for (const s of [1, -1]) prong(b, s, [s * w * 0.42, y - 0.06, z + 0.06], 1.05); }
    b.box({ at: [0, 0.5, -0.4], size: [0.6, 0.9, 0.5], color: SHELL_DARK });
    p.both('arm', (a, s) => a.box({ at: [s * 0.04, -0.06, 0], rot: [0, 0, -s * 0.2], size: [0.36, 0.24, 0.42], from: 'base', taper: 0.7, color: SHELL_LIGHT, patch: tex.segment() }).box({ at: [0, 0, 0], size: [0.25, 0.4, 0.25], from: 'top', color: SHELL_DARK, patch: tex.segment() }));
    p.both('fore', (a) => a.box({ at: [0, -0.04, 0], size: [0.29, 0.34, 0.29], from: 'top', taper: 0.85, color: SHELL, patch: tex.segment() }));
  },
  legs(p: Piece): void {
    p.hide('skirt', 'tail'); hips(p, { color: SHELL_DARK, patch: tex.segment() }, 0.05); thighs(p, { color: SHELL, patch: tex.segment() }, 0.32); shins(p, { color: SHELL_DARK, patch: tex.segment() }, 0.25, 1.15); shoes(p, { color: SHELL_LIGHT, patch: tex.segment(), sole: PRONG, width: 0.33 });
    p.on('hips').box({ at: [0, 0.14, 0], size: [0.68, 0.12, 0.52], color: PRONG, patch: tex.rivets() });
    let at: Parameters<Piece['hang']>[0] = 'hips';
    for (let i = 0; i < 4; i++) { const w = 0.72 - i * 0.12; at = p.hang(at, i ? [0, 0, -0.33] : [0, 0.06, -0.2], { rest: [i ? 0.14 : -0.75, 0, 0], loose: 0.22, settle: 0.2 + i * 0.04, lift: i ? 0 : 0.35 }, (d) => { d.box({ at: [0, 0, -0.17], size: [w, 0.19, 0.38], taper: [0.76, 0.9], color: i % 2 ? SHELL : SHELL_LIGHT, patch: tex.segment() }); for (const s of [1, -1]) if (i < 3) prong(d, s, [s * w * 0.42, -0.02, -0.17], 0.9); else d.tube({ points: [[s * 0.1, 0, -0.3], [s * 0.26, 0.04, -0.52], [s * 0.2, 0.12, -0.86]], radii: [0.07, 0.06, 0.015], color: PRONG }); }); }
  },
};
