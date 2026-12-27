/** Instruments and weather. Tuned ones are named by kind and scale degree: `qin_5`, `xiao_12`. */
import { flute, noise, partial, pluck, rand, voice } from './dsp';
import { note } from './scale';
import { bell, bowl, creak, drum, fish, gong, grains, make, thud, ting, wood, type Recipe } from './shapes';

export const MUSIC_SOUNDS: Record<string, Recipe> = {
  m_taiko: make(-17, 1.2, (o) => { drum(o, 58, 1, 0.22); drum(o, 117, 0.55, 0.12); partial(o, 190, 0.35, 0.05); }, 3),
  m_low: make(-20, 0.7, (o) => { drum(o, 82, 1, 0.12); partial(o, 165, 0.5, 0.06); }, 3),
  m_ban: make(-25, 0.2, (o) => { wood(o, 640, 1, 0, 0.014); noise(o, 0.05, 1, 0.008, 1800, { type: 'band', q: 1 }); partial(o, 330, 0.5, 0.02); }, 4),
  m_rim: make(-28, 0.16, (o) => { wood(o, 470, 1, 0, 0.014); }, 3),
  m_fish: make(-26, 0.35, (o) => fish(o, note(7), 1, 0, 0.055), 3), m_fishlow: make(-25, 0.4, (o) => fish(o, note(4), 1, 0, 0.075), 3),
  m_gong: make(-20, 5, (o) => gong(o, note(-4), 1, 1.9), 1), m_smallgong: make(-25, 1.2, (o) => { gong(o, 330, 0.7, 0.28); partial(o, 300, 0.5, 0.2, { to: 410, glide: 0.1 }); }, 2),
  m_bell: make(-22, 6, (o) => bell(o, note(-5), 0.7, 2.6), 1), m_anvil: make(-23, 0.9, (o) => { ting(o, 587, 0.5, 0.17); partial(o, 220, 0.6, 0.04); }, 3),
  m_clack: make(-26, 0.25, (o) => { wood(o, 380, 1, 0, 0.018); wood(o, 520, 0.7, 0.05, 0.015); }, 3),

  a_cricket: make(-37, 0.7, (o) => { const f = rand(2700, 3300); for (let c = 0; c < 3; c++) for (let i = 0; i < 5; i++) partial(o, f, 0.5, 0.008, { at: c * 0.19 + i * 0.021, attack: 0.004 }); }, 5),
  a_frogs: make(-38, 0.6, (o) => { for (let i = 0; i < 6; i++) voice(o, 210 + i * 3, 1, 0.04, 'o', { at: i * 0.07, rough: 0.2 }); }, 3),
  a_owl: make(-35, 1.6, (o) => { flute(o, 330, 0.8, 0.28, { breath: 0.4, scoop: 0.1 }); flute(o, 311, 0.9, 0.7, { at: 0.5, breath: 0.4, scoop: 0.08, vib: 0.012 }); }, 2),
  a_bird: make(-37, 0.8, (o, v) => { const f = note(16 + v); [0, 0.12, 0.22, 0.42].forEach((at, i) => partial(o, f * [1, 1.12, 1.33, 1][i]!, 0.6, 0.035, { at, to: f * [1.15, 1.3, 1.2, 0.85][i]!, glide: 0.04, attack: 0.012 })); }, 4),
  a_bamboo: make(-35, 0.9, (o) => { [0, rand(0.1, 0.2), rand(0.3, 0.5)].forEach((at) => fish(o, rand(300, 520), rand(0.4, 1), at, 0.045)); }, 5),
  a_drip: make(-34, 0.7, (o) => { const f = rand(560, 980); partial(o, f, 1, 0.05, { to: f * 1.5, glide: 0.05, attack: 0.002 }); partial(o, f * 0.8, 0.4, 0.06, { at: rand(0.12, 0.3), to: f * 1.3, glide: 0.05 }); }, 6),
  a_rumble: make(-30, 3, (o) => { noise(o, 2.8, 1, 0.9, 130, { attack: 0.9, to: 90 }); partial(o, 62, 0.4, 0.9, { attack: 0.8, to: 48 }); grains(o, 6, 1.6, 0.1, 900, 0.8); }, 2),
  a_pebbles: make(-36, 0.9, (o) => { let t = 0; for (let i = 0; i < 7; i++) { wood(o, rand(500, 900), 1 - i * 0.1, t, 0.012); t += rand(0.04, 0.14); } }, 5),
  a_sand: make(-36, 1.6, (o) => noise(o, 1.5, 1, 0.5, 2300, { type: 'band', q: 0.8, to: 1500, attack: 0.4 }), 3),
  a_skitter: make(-37, 0.6, (o) => { for (let i = 0; i < 11; i++) wood(o, rand(800, 1200), rand(0.3, 1), i * 0.035 + rand(0, 0.01), 0.007); }, 5),
  a_thread: make(-35, 2, (o, v) => { pluck(o, note(8 + v), 0.8, { decay: 1.8, bright: 0.7, damp: 0.2, bend: 0.12, vib: 0.01 }); creak(o, 300, 0.12, 0.3, 0.1); }, 4),
  a_sigh: make(-37, 2.6, (o, v) => voice(o, note(5 + v), 1, 2.4, 'u', { to: note(5 + v) * 0.94, breath: 0.8, vib: 0.015, attack: 0.8, end: 'o' }), 2),
  a_crackle: make(-35, 0.7, (o) => grains(o, 8, 0.55, 1, 2200), 6),
  a_clank: make(-35, 1.4, (o) => { ting(o, rand(360, 520), 0.6, 0.2); ting(o, rand(360, 520), 0.4, 0.2, rand(0.3, 0.6)); }, 4),
  a_blow: make(-29, 2.4, (o) => { noise(o, 2.2, 1, 0.6, 240, { type: 'band', q: 1, to: 520, attack: 0.5 }); grains(o, 8, 1.3, 0.12, 2000, 0.5); }, 3),
  a_gust: make(-33, 3.6, (o) => { noise(o, 3.4, 1, 1.2, 420, { type: 'band', q: 3.5, to: 640, attack: 1.3 }); noise(o, 3, 0.5, 1, 900, { type: 'band', q: 6, to: 700, attack: 1.4, at: 0.3 }); }, 3),
  a_belldistant: make(-36, 6, (o) => bell(o, note(0), 0.7, 2.2), 1),
};

/** Tuned instruments, made for whichever degree is asked. */
const TUNED: Record<string, (d: number) => Recipe> = {
  // Guqin: seven silk strings, low, round, with a finger that keeps moving after the note is struck.
  qin: (d) => make(-24, 3.4, (o) => { pluck(o, note(d), 1, { decay: 3.2 - d * 0.06, damp: 0.62, bright: 0.34, bend: 0.012 }); partial(o, note(d) / 2, 0.07, 0.6, { attack: 0.02 }); thud(o, 0, 0, 0.05); }, 2),
  qinup: (d) => make(-24, 3.4, (o) => { pluck(o, note(d - 1), 1, { decay: 3.2, damp: 0.6, bright: 0.36, slide: note(d) / note(d - 1), slideAt: 0.2, vib: 0.004 }); noise(o, 0.14, 0.06, 0.05, 900, { at: 0.2, type: 'band', q: 1.5, attack: 0.05 }); }, 1),
  harm: (d) => make(-28, 2.6, (o) => { partial(o, note(d), 1, 0.7, { attack: 0.003 }); partial(o, note(d) * 2, 0.35, 0.4); partial(o, note(d) * 3, 0.12, 0.2); noise(o, 0.02, 0.25, 0.004, 1500, { type: 'band', q: 1 }); }, 1),
  xiao: (d) => make(-28, 1.5, (o) => flute(o, note(d), 1, 1.45, { breath: 0.42, scoop: 0.045 }), 2),
  xiaolong: (d) => make(-28, 3.4, (o) => flute(o, note(d), 1, 3.3, { breath: 0.38, scoop: 0.06, vib: 0.007, fall: 0.03 }), 1),
  pipa: (d) => make(-25, 0.8, (o) => { pluck(o, note(d), 1, { decay: 0.75, damp: 0.3, bright: 0.75, bend: 0.01 }); wood(o, 700, 0.08); }, 3),
  bass: (d) => make(-20, 1, (o) => { pluck(o, note(d), 1, { decay: 0.9, damp: 0.5, bright: 0.6 }); partial(o, note(d), 0.35, 0.18); partial(o, note(d) * 2, 0.25, 0.12); }, 2),
  suona: (d) => make(-25, 0.6, (o) => voice(o, note(d), 1, 0.55, 'e', { size: 1.25, vib: 0.012, breath: 0.08, attack: 0.03, to: note(d) * 1.004 }), 2),
  horn: (d) => make(-23, 2.8, (o) => { voice(o, note(d), 1, 2.6, 'u', { size: 0.75, breath: 0.12, attack: 0.25, end: 'o' }); voice(o, note(d) * 1.005, 0.7, 2.5, 'o', { size: 0.7, attack: 0.4 }); }, 1),
  chime: (d) => make(-28, 1.8, (o) => bowl(o, note(d), 1, 0.55), 1),
};
export function musicRecipe(name: string): Recipe | null { const i = name.indexOf('_'); return TUNED[name.slice(0, i)]?.(Number(name.slice(i + 1))) ?? null; }
