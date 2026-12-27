/** A voice for everything that breathes, and some that don't. `tell_` comes before a blow, `die_` after the last one, `syl_` is people talking. */
import type { FoeKind, NpcId } from '../ids';
import { flute, noise, partial, pluck, rand, voice, type Vowel } from './dsp';
import { note } from './scale';
import { bell, boom, bowl, creak, drum, fish, gong, grains, make, thud, ting, wood, type Recipe } from './shapes';

type Out = Float32Array;
/** A frog's croak: a throat opened and shut quickly. */
const croak = (o: Out, f: number, beats: number, at = 0, amp = 1) => { for (let i = 0; i < beats; i++) voice(o, f * (1 + i * 0.03), amp, 0.045, 'o', { at: at + i * 0.05, rough: 0.4, end: 'a' }); };
const rasp = (o: Out, f: number, length: number, at = 0, to = f * 0.8) => { voice(o, f, 1, length, 'a', { at, to, rough: 1, breath: 0.35, size: 1.25 }); };
const flutter = (o: Out, count: number, every: number, f: number, at = 0) => { for (let i = 0; i < count; i++) noise(o, 0.05, 0.6 + 0.4 * Math.sin((i / count) * 3), 0.012, f + i * 40, { at: at + i * every, type: 'band', q: 1.2, attack: 0.008 }); };
const clicks = (o: Out, count: number, every: number, f: number, at = 0) => { for (let i = 0; i < count; i++) wood(o, f * rand(0.9, 1.12), 0.7, at + i * every, 0.01); };

export const FOE_SOUNDS: Record<string, Recipe> = {
  tell_frog: make(-22, 0.32, (o) => croak(o, 135, 4)), die_frog: make(-21, 0.4, (o) => { voice(o, 230, 1, 0.26, 'o', { to: 90, rough: 0.5 }); partial(o, 420, 0.4, 0.03, { at: 0.2, to: 700, glide: 0.03 }); }),
  tell_rat: make(-23, 0.3, (o) => { voice(o, 540, 1, 0.09, 'i', { to: 700, size: 1.35, rough: 0.3 }); voice(o, 620, 1, 0.1, 'e', { at: 0.13, to: 480, size: 1.35, rough: 0.4 }); }),
  die_rat: make(-21, 0.45, (o) => voice(o, 760, 1, 0.34, 'i', { to: 300, size: 1.35, rough: 0.6, end: 'u' })),
  tell_crow: make(-22, 0.36, (o) => { rasp(o, 390, 0.2, 0, 330); flutter(o, 3, 0.05, 900, 0.16); }), die_crow: make(-21, 0.5, (o) => { rasp(o, 430, 0.32, 0, 200); flutter(o, 5, 0.05, 1200, 0.1); }),
  tell_wolf: make(-20, 0.5, (o) => voice(o, 92, 1, 0.42, 'o', { to: 125, rough: 0.9, breath: 0.25, size: 0.95, end: 'a' })), die_wolf: make(-20, 0.6, (o) => { voice(o, 210, 1, 0.16, 'a', { to: 260, rough: 0.6 }); voice(o, 300, 0.8, 0.34, 'u', { at: 0.17, to: 120, rough: 0.4 }); }),
  tell_lantern: make(-23, 0.7, (o) => { flute(o, note(8), 0.8, 0.55, { breath: 1, scoop: -0.12, vib: 0.02 }); noise(o, 0.5, 0.6, 0.15, 420, { type: 'band', q: 1.2, to: 1300, attack: 0.1 }); }), die_lantern: make(-21, 0.9, (o) => { noise(o, 0.3, 1, 0.07, 1500, { to: 300, type: 'band', q: 0.7 }); flute(o, note(10), 0.6, 0.6, { at: 0.06, breath: 1.2, fall: 0.6, vib: 0.03 }); }),
  tell_bat: make(-26, 0.22, (o) => { for (let i = 0; i < 4; i++) partial(o, rand(1700, 2300), 0.7, 0.012, { at: i * 0.04, to: 1200, glide: 0.02 }); flutter(o, 4, 0.04, 700); }), die_bat: make(-24, 0.35, (o) => { partial(o, 2300, 0.7, 0.07, { to: 700, glide: 0.09 }); flutter(o, 4, 0.05, 900, 0.06); }),
  tell_archer: make(-22, 0.55, (o) => { creak(o, 330, 0.8, 0.32); voice(o, 480, 0.7, 0.1, 'e', { at: 0.34, to: 420, size: 1.3, rough: 0.3 }); }), die_archer: make(-21, 0.45, (o) => voice(o, 660, 1, 0.36, 'e', { to: 230, size: 1.25, rough: 0.7, end: 'u' })),
  tell_worm: make(-19, 0.7, (o) => { voice(o, 62, 1.2, 0.6, 'u', { to: 105, rough: 1, breath: 0.4, size: 0.8, end: 'o' }); grains(o, 10, 0.5, 0.4, 900); }), die_worm: make(-19, 0.8, (o) => { voice(o, 130, 1, 0.6, 'o', { to: 50, rough: 1, size: 0.8 }); grains(o, 14, 0.5, 0.5, 1100, 0.1); }),
  tell_ox: make(-17, 0.8, (o) => { voice(o, 88, 1.2, 0.65, 'u', { to: 118, rough: 0.5, size: 0.7, end: 'o' }); noise(o, 0.2, 0.6, 0.06, 500, { type: 'band', q: 1, attack: 0.05 }); }), die_ox: make(-16, 1.2, (o) => { voice(o, 130, 1, 0.8, 'o', { to: 55, rough: 0.7, size: 0.7, end: 'u' }); thud(o, 1, 0.62); fish(o, 420, 0.5, 0.7, 0.03); fish(o, 520, 0.4, 0.82, 0.03); }),
  tell_spider: make(-24, 0.4, (o) => { clicks(o, 6, 0.045, 760); noise(o, 0.3, 0.6, 0.1, 2700, { type: 'band', q: 2, attack: 0.06 }); }), die_spider: make(-21, 0.6, (o) => { noise(o, 0.35, 0.8, 0.09, 2600, { type: 'band', q: 1.4, to: 800 }); partial(o, 290, 0.9, 0.05, { to: 130 }); clicks(o, 5, 0.07, 620, 0.12); }),
  tell_moth: make(-25, 0.4, (o) => flutter(o, 7, 0.045, 420)), die_moth: make(-23, 0.6, (o) => { flutter(o, 5, 0.06, 700); noise(o, 0.4, 0.7, 0.1, 1200, { type: 'band', q: 0.7, to: 500, at: 0.08 }); }),
  tell_mantis: make(-21, 0.5, (o) => { noise(o, 0.36, 1, 0.12, 1900, { type: 'band', q: 7, to: 4200, attack: 0.08 }); ting(o, 1240, 0.14, 0.09, 0.05); clicks(o, 2, 0.06, 900); }), die_mantis: make(-20, 0.7, (o) => { clicks(o, 4, 0.05, 700); voice(o, 420, 0.7, 0.35, 'i', { to: 170, rough: 1, breath: 0.4, at: 0.05 }); thud(o, 0.4, 0.35, 0.7); }),
  tell_imp: make(-21, 0.5, (o) => { [0, 0.09, 0.17, 0.24].forEach((at, i) => voice(o, 330 + i * 55, 0.9, 0.06, 'a', { at, size: 1.3, rough: 0.5 })); noise(o, 0.3, 0.6, 0.08, 500, { type: 'band', q: 1, to: 1500, at: 0.14, attack: 0.06 }); }), die_imp: make(-20, 0.7, (o) => { voice(o, 560, 1, 0.3, 'a', { to: 210, size: 1.3, rough: 0.7 }); noise(o, 0.5, 0.8, 0.12, 2800, { type: 'band', q: 0.7, to: 900, at: 0.14 }); }),
  tell_golem: make(-17, 0.8, (o) => { noise(o, 0.6, 1, 0.22, 260, { type: 'band', q: 1.5, to: 420, attack: 0.1 }); creak(o, 130, 0.8, 0.55); ting(o, 430, 0.3, 0.08, 0.5); }), die_golem: make(-14, 1.7, (o) => { boom(o, 0.6); thud(o, 1); for (let i = 0; i < 16; i++) ting(o, rand(360, 1500), 0.28, 0.035, 0.03 + i * 0.05 + rand(0, 0.05)); thud(o, 0.6, 0.5, 0.6); }, 2),
  tell_spiderling: make(-29, 0.2, (o) => clicks(o, 3, 0.035, 1250)), die_spiderling: make(-27, 0.25, (o) => { wood(o, 900, 1, 0, 0.012); partial(o, 500, 0.6, 0.03, { to: 240 }); }),

  // The abbot: a burnt bear with a bell round his neck.
  tell_cinderpaw: make(-15.5, 0.9, (o) => { voice(o, 74, 1.3, 0.75, 'o', { to: 100, rough: 0.9, breath: 0.2, size: 0.68, end: 'a' }); bell(o, note(0), 0.14, 0.4, 0.04); }, 3),
  enter_cinderpaw: make(-12.5, 5, (o) => { bell(o, note(-5), 0.8, 2.6); drum(o, 60, 1, 0.3); voice(o, 60, 1.4, 1.6, 'u', { at: 0.9, to: 104, end: 'a', rough: 0.9, breath: 0.2, size: 0.65, curve: 0.6 }); boom(o, 0.8, 1.5, 0.7); }, 1),
  die_cinderpaw: make(-12.5, 6, (o) => { voice(o, 120, 1.2, 1.5, 'a', { to: 48, end: 'u', rough: 0.8, size: 0.65 }); boom(o, 1.1, 1.3); bell(o, note(-5), 0.7, 2.6, 1.35); bell(o, note(0), 0.3, 1.6, 2.2); }, 1),
  // The magistrate: a dry throat, a gavel, and sand for a gown.
  tell_magistrate: make(-16.5, 0.9, (o) => { wood(o, 240, 1, 0, 0.05); wood(o, 240, 1, 0.15, 0.05); voice(o, 118, 1, 0.5, 'e', { at: 0.22, to: 92, rough: 0.6, breath: 0.7, size: 0.9, end: 'u' }); }, 3),
  enter_magistrate: make(-13, 4.5, (o) => { [0, 0.42, 0.75, 1.0, 1.18, 1.3, 1.4].forEach((at) => { wood(o, 215, 1, at, 0.06); thud(o, 0.4, at, 0.4); }); gong(o, 110, 0.8, 1.3, 1.6); noise(o, 2.4, 0.9, 0.7, 700, { at: 1.2, type: 'band', q: 0.7, to: 1800, attack: 0.6 }); voice(o, 96, 1.4, 1.2, 'e', { at: 1.75, to: 82, rough: 0.5, breath: 0.8, size: 0.85, end: 'o' }); }, 1),
  die_magistrate: make(-13, 5, (o) => { wood(o, 215, 1, 0, 0.08); voice(o, 150, 1, 1.2, 'e', { at: 0.1, to: 60, rough: 0.8, breath: 0.9, size: 0.9, end: 'u' }); noise(o, 3.4, 1.1, 0.9, 2300, { at: 0.6, to: 300, attack: 0.5 }); gong(o, 82, 0.5, 1.4, 0.9); }, 1),
  // Madam Ninefold: a soprano behind a loom, too many hands on the shuttle.
  tell_loom: make(-17.5, 0.9, (o) => { [0, 0.06, 0.12, 0.18].forEach((at) => wood(o, rand(500, 620), 0.6, at, 0.015)); voice(o, note(8), 0.8, 0.6, 'a', { at: 0.12, to: note(9), vib: 0.02, breath: 0.25, size: 1.1, end: 'i' }); pluck(o, note(5), 0.4, { decay: 0.5, bright: 0.9, damp: 0.2 }); }, 3),
  enter_loom: make(-14, 5.5, (o) => { for (let i = 0; i < 16; i++) wood(o, i % 2 ? 420 : 560, 0.5, i * 0.13 * (1 - i * 0.018), 0.02); [0.2, 0.5, 0.8, 1.1].forEach((at, i) => pluck(o, note([0, 4, 5, 9][i]!), 0.7, { at, decay: 2.4, bright: 0.9, damp: 0.2, bend: 0.06 })); voice(o, note(9), 0.9, 2.6, 'a', { at: 1.7, to: note(10), vib: 0.025, breath: 0.2, size: 1.1, curve: 0.2, attack: 0.4 }); voice(o, note(11), 0.4, 2.2, 'o', { at: 2.1, to: note(11) * 0.985, vib: 0.02, size: 1.1, attack: 0.5 }); gong(o, 131, 0.3, 1.2, 1.7); }, 1),
  die_loom: make(-14, 5.5, (o) => { voice(o, note(12), 0.9, 1.5, 'a', { to: note(4), vib: 0.03, rough: 0.3, breath: 0.4, size: 1.1, end: 'u', curve: 2 }); for (let i = 0; i < 9; i++) pluck(o, note(12 - i), 0.5, { at: 0.5 + i * 0.13, decay: 0.8, bright: 0.95, damp: 0.15, bend: 0.2 }); thud(o, 1, 1.8); bowl(o, note(5), 0.3, 1.4, 2); }, 1),
  // Old Kiln: a furnace door, a chimney's breath and a crack somewhere inside.
  tell_oldkiln: make(-15, 1.1, (o) => { noise(o, 0.9, 1.2, 0.3, 170, { type: 'band', q: 1.4, to: 480, attack: 0.25 }); voice(o, 52, 1.2, 0.9, 'u', { to: 70, rough: 0.7, breath: 0.5, size: 0.55, end: 'o' }); ting(o, 370, 0.3, 0.1, 0.05); partial(o, 220, 0.4, 0.3, { to: 262, attack: 0.2 }); }, 3),
  enter_oldkiln: make(-12, 6, (o) => { ting(o, 260, 0.8, 0.3); thud(o, 1); boom(o, 1.2, 0.7); noise(o, 3.4, 1.3, 1, 160, { at: 0.6, type: 'band', q: 1, to: 620, attack: 0.9 }); voice(o, 46, 1.6, 2.6, 'u', { at: 1, to: 74, rough: 0.7, breath: 0.4, size: 0.5, end: 'a', attack: 0.4 }); voice(o, 92, 0.8, 2.4, 'o', { at: 1.1, to: 147, rough: 0.5, size: 0.6, attack: 0.5 }); gong(o, 73, 0.5, 1.8, 0.7); }, 1),
  die_oldkiln: make(-11.5, 7, (o) => { voice(o, 120, 1.2, 2, 'a', { to: 40, rough: 0.9, size: 0.55, end: 'u' }); for (let i = 0; i < 22; i++) ting(o, rand(300, 1500), 0.3, 0.05, 0.4 + i * 0.09 + rand(0, 0.06)); boom(o, 1.3, 2.3); boom(o, 0.9, 1.2, 0.7); noise(o, 3, 0.8, 0.9, 1500, { at: 2.3, to: 200 }); bell(o, note(-5), 0.4, 2.4, 2.9); }, 1),

  // What foes let fly.
  shot_arrow: make(-22, 0.4, (o) => { pluck(o, 165, 0.9, { decay: 0.16, bright: 0.8, damp: 0.5 }); noise(o, 0.2, 0.9, 0.04, 1300, { type: 'band', q: 1.5, to: 2800, attack: 0.02 }); }),
  shot_fire: make(-22, 0.6, (o) => { noise(o, 0.45, 1, 0.11, 380, { type: 'band', q: 0.9, to: 1300, attack: 0.03 }); partial(o, 260, 0.4, 0.07, { to: 160 }); }),
  shot_web: make(-23, 0.35, (o) => { voice(o, 210, 0.7, 0.08, 'u', { to: 330, rough: 0.8, breath: 0.6 }); noise(o, 0.2, 0.9, 0.05, 900, { type: 'band', q: 2, to: 2600, attack: 0.02 }); }),
  shot_dust: make(-26, 0.5, (o) => noise(o, 0.45, 1, 0.12, 1500, { type: 'band', q: 0.7, to: 700, attack: 0.05 })),
  shot_wind: make(-22, 0.5, (o) => { noise(o, 0.4, 1, 0.09, 700, { type: 'band', q: 2.2, to: 2300, attack: 0.05 }); noise(o, 0.2, 0.5, 0.05, 350); }),
  shot_wave: make(-17, 1.6, (o) => { bell(o, note(0), 0.4, 0.6); noise(o, 0.6, 0.6, 0.15, 300, { type: 'band', q: 1, to: 900, attack: 0.03 }); }, 2),
  shot_gavel: make(-19, 0.5, (o) => { wood(o, 200, 1, 0, 0.06); noise(o, 0.4, 0.8, 0.1, 500, { type: 'band', q: 1.4, to: 1200, attack: 0.06 }); }),
  shot_needle: make(-26, 0.3, (o) => { pluck(o, rand(800, 1100), 0.8, { decay: 0.14, bright: 0.9, damp: 0.3 }); noise(o, 0.12, 0.6, 0.03, 2200, { type: 'band', q: 2, to: 4200, attack: 0.01 }); }, 5),
  shot_shard: make(-23, 0.35, (o) => { ting(o, rand(700, 1100), 0.6, 0.04); noise(o, 0.2, 0.7, 0.05, 1100, { type: 'band', q: 1.4, to: 2400, attack: 0.02 }); }, 4),
  shot_spark: make(-26, 0.3, (o) => { grains(o, 7, 0.12, 1, 2800); partial(o, 500, 0.3, 0.03, { to: 250 }); }),
  land_arrow: make(-24, 0.35, (o) => { wood(o, rand(320, 380), 1, 0, 0.02); pluck(o, 120, 0.5, { decay: 0.2, bright: 0.7 }); }),
  land_fire: make(-21, 0.6, (o) => { thud(o, 0.35, 0, 0.8); noise(o, 0.4, 1, 0.09, 1700, { type: 'band', q: 0.7, to: 500 }); grains(o, 6, 0.3, 0.4, 2500, 0.03); }),
  land_soft: make(-25, 0.35, (o) => { partial(o, 270, 0.8, 0.035, { to: 150 }); noise(o, 0.2, 0.9, 0.04, 900, { to: 400 }); }),
  land_hard: make(-21, 0.4, (o) => { thud(o, 0.4); ting(o, rand(600, 900), 0.3, 0.03); grains(o, 5, 0.18, 0.5, 2000, 0.02); }, 4),
  ...speech({
    keeper: { f: 98, size: 0.86, rough: 0.75, breath: 0.3, length: 0.15 },
    pedlar: { f: 205, size: 1.18, rough: 0.12, breath: 0.1, length: 0.085 },
    smith: { f: 126, size: 0.92, rough: 0.35, breath: 0.12, length: 0.11 },
    brewer: { f: 262, size: 1.22, rough: 0.6, breath: 0.25, length: 0.1 },
    tailor: { f: 392, size: 1.12, rough: 0, breath: 0.22, length: 0.2, vib: 0.02 },
  }),
};

interface Throat { f: number; size: number; rough: number; breath: number; length: number; vib?: number }
/** Mumbled syllables, ten each, with lips and tongue but no words. */
function speech(people: Record<NpcId, Throat>): Record<string, Recipe> {
  const vowels: Vowel[] = ['a', 'o', 'e', 'u', 'o', 'a', 'i', 'e', 'u', 'm'];
  return Object.fromEntries(Object.entries(people).map(([id, p]) => [`syl_${id}`, make(-26, p.length * 1.5 + 0.02, (o, v) => {
    const lips = v % 3, a = vowels[v]!;
    if (lips === 1) noise(o, 0.02, 0.22, 0.005, 2100, { type: 'band', q: 1 }); else if (lips === 2) partial(o, p.f * 1.5, 0.12, 0.012);
    voice(o, p.f * (1 + ((v * 7) % 5) * 0.03), 1, p.length * (1 + (v % 4) * 0.12), a, { at: lips === 1 ? 0.012 : 0, end: vowels[(v + 3) % 6]!, to: p.f * (0.93 + ((v * 3) % 4) * 0.03), attack: lips ? 0.012 : 0.03, ...p });
  }, 10)]));
}

/** What it's made of, for the second half of a hit. */
export const FLESH: Record<FoeKind, 'flesh' | 'shell' | 'bone' | 'clay' | 'paper'> = {
  frog: 'flesh', rat: 'flesh', crow: 'flesh', wolf: 'flesh', lantern: 'paper', bat: 'flesh', archer: 'flesh', worm: 'clay', ox: 'bone', spider: 'shell', moth: 'paper', mantis: 'shell', imp: 'flesh', golem: 'clay', spiderling: 'shell',
  cinderpaw: 'flesh', magistrate: 'bone', loom: 'shell', oldkiln: 'clay',
};
