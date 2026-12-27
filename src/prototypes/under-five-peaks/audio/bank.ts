/** The world, the hero and the interface: every one-shot, synthesised on first use. */
import { finish, flute, noise, partial, pluck, rand, voice } from './dsp';
import { FOE_SOUNDS } from './bank-foes';
import { MUSIC_SOUNDS, musicRecipe } from './bank-music';
import { note } from './scale';
import { bell, blank, boom, bowl, creak, drum, fish, gong, grains, make, thud, ting, whoosh, wood, type Recipe } from './shapes';

/** A little tune on plucked silk and stone chimes: [seconds, degree]. */
const sting = (o: Float32Array, notes: readonly (readonly [number, number])[], shine: number, decay = 1.4) => {
  for (const [at, d] of notes) { pluck(o, note(d), 0.6, { at, decay, bright: 0.6, damp: 0.35 }); if (shine) bowl(o, note(d + 5), 0.12 * shine, decay * 0.35, at); }
};

const SOUNDS: Record<string, Recipe> = {
  // ---- feet. The quietest things in the game, and the most often heard.
  step_earth: make(-37, 0.14, (o) => { partial(o, rand(140, 170), 0.8, 0.022, { to: 90 }); noise(o, 0.07, 1, 0.014, 700); grains(o, 2, 0.04, 0.4, 1600, 0.02); }, 5),
  step_grass: make(-37, 0.16, (o) => { partial(o, 140, 0.5, 0.02, { to: 90 }); noise(o, 0.11, 0.9, 0.03, 1500, { type: 'band', q: 0.7, attack: 0.012 }); grains(o, 3, 0.07, 0.3, 3000, 0.01); }, 5),
  step_snow: make(-35, 0.18, (o) => { for (let i = 0; i < 5; i++) noise(o, 0.05, rand(0.5, 1), 0.012, rand(900, 1500), { at: i * 0.018, type: 'band', q: 1.6, attack: 0.004 }); partial(o, 190, 0.4, 0.03, { to: 120 }); }, 5),
  step_sand: make(-38, 0.18, (o) => noise(o, 0.15, 1, 0.035, 1900, { type: 'band', q: 0.6, to: 900, attack: 0.02 }), 4),
  step_stone: make(-37, 0.12, (o) => { wood(o, rand(380, 450), 0.6, 0, 0.012); noise(o, 0.04, 1, 0.008, 1800); partial(o, 180, 0.5, 0.018); }, 5),
  step_wood: make(-35, 0.16, (o) => { partial(o, rand(180, 215), 1, 0.03); partial(o, 420, 0.4, 0.014); noise(o, 0.03, 0.8, 0.007, 1200); }, 5),
  step_ice: make(-38, 0.14, (o) => { ting(o, rand(1100, 1300), 0.25, 0.016); noise(o, 0.04, 1, 0.008, 2400, { type: 'band', q: 1 }); partial(o, 210, 0.4, 0.02); }, 4),
  step_web: make(-38, 0.14, (o) => noise(o, 0.1, 1, 0.025, 600, { type: 'band', q: 2, to: 1300, attack: 0.02 }), 3),
  jump: make(-31, 0.2, (o) => { noise(o, 0.16, 1, 0.04, 500, { type: 'band', q: 1.2, to: 1300, attack: 0.03 }); partial(o, 190, 0.35, 0.04, { to: 290, glide: 0.05 }); }, 3),
  airjump: make(-27, 0.4, (o) => { noise(o, 0.34, 1, 0.08, 600, { type: 'band', q: 1.4, to: 1700, attack: 0.05 }); partial(o, note(5), 0.22, 0.09, { to: note(8), glide: 0.06, attack: 0.01 }); }, 2),
  land: make(-29, 0.22, (o) => thud(o, 0.15), 4),
  landhard: make(-19, 0.6, (o) => { thud(o, 1); grains(o, 7, 0.2, 0.4, 1400, 0.03); }, 2),
  splash: make(-23, 0.8, (o) => { noise(o, 0.6, 1, 0.13, 1300, { type: 'band', q: 0.6, to: 500, attack: 0.01 }); for (let i = 0; i < 6; i++) partial(o, rand(420, 900), 0.18, 0.03, { at: rand(0.08, 0.45), to: 1300, glide: 0.05 }); thud(o, 0.4, 0, 0.5); }, 2),
  sizzle: make(-20, 1.1, (o) => { noise(o, 1, 1, 0.3, 3200, { type: 'band', q: 0.5, to: 1400 }); thud(o, 0.5); grains(o, 14, 0.7, 0.5, 2600, 0.05); }, 2),

  // ---- the pick. Up to eight a second for half an hour: short, dull and a little different each time.
  chip_earth: make(-27, 0.18, (o) => { partial(o, rand(200, 235), 1, 0.028, { to: 125, glide: 0.03 }); noise(o, 0.09, 1.1, 0.018, 850); grains(o, 3, 0.07, 0.35, 1500, 0.02); }, 5),
  chip_snow: make(-28, 0.18, (o) => { partial(o, rand(230, 260), 0.6, 0.02, { to: 160 }); for (let i = 0; i < 4; i++) noise(o, 0.05, 0.8, 0.012, rand(1000, 1700), { at: i * 0.014, type: 'band', q: 1.4, attack: 0.003 }); }, 4),
  chip_sand: make(-28, 0.2, (o) => { partial(o, 210, 0.6, 0.025, { to: 130 }); noise(o, 0.16, 1, 0.035, 1700, { to: 700, attack: 0.004 }); }, 4),
  chip_stone: make(-26, 0.2, (o) => { wood(o, rand(520, 640), 0.55, 0, 0.018); partial(o, rand(235, 270), 0.9, 0.026, { to: 180 }); noise(o, 0.05, 1.2, 0.007, 2600, { type: 'band', q: 0.8 }); grains(o, 4, 0.09, 0.45, 2300, 0.015); }, 5),
  chip_metal: make(-26, 0.5, (o, v) => { ting(o, note(10), 0.35, 0.11); partial(o, 260 + v * 9, 0.8, 0.024, { to: 190 }); noise(o, 0.03, 1, 0.005, 3000, { type: 'band', q: 1 }); }, 3),
  chip_glass: make(-27, 0.45, (o, v) => { bowl(o, note(13), 0.3, 0.12); partial(o, 280 + v * 11, 0.6, 0.02); noise(o, 0.03, 0.9, 0.005, 3600, { type: 'band', q: 1.2 }); grains(o, 3, 0.08, 0.3, 4200, 0.02); }, 3),
  chip_wood: make(-26, 0.2, (o) => { wood(o, rand(270, 320), 1, 0, 0.03); noise(o, 0.05, 0.8, 0.01, 1300); }, 5),
  chip_bamboo: make(-26, 0.24, (o) => { fish(o, rand(400, 470), 0.9, 0, 0.032); partial(o, 210, 0.4, 0.03); }, 4),
  chip_clay: make(-26, 0.22, (o) => { ting(o, rand(640, 760), 0.35, 0.022); partial(o, 250, 0.7, 0.024); noise(o, 0.05, 1, 0.009, 1900, { type: 'band', q: 0.7 }); }, 4),
  chip_web: make(-30, 0.2, (o) => { noise(o, 0.13, 1, 0.03, 900, { type: 'band', q: 2, to: 2200, attack: 0.02 }); pluck(o, rand(190, 240), 0.5, { decay: 0.12, damp: 0.7 }); }, 3),
  tough: make(-23, 0.6, (o) => { ting(o, rand(880, 930), 0.5, 0.12); ting(o, 1391, 0.2, 0.05); partial(o, 240, 0.7, 0.03); noise(o, 0.03, 1.4, 0.004, 3400, { type: 'band', q: 1 }); }, 3),
  break_earth: make(-22, 0.42, (o) => { thud(o, 0.35); noise(o, 0.24, 0.9, 0.05, 900, { to: 400, at: 0.01 }); grains(o, 9, 0.26, 0.5, 1300, 0.03); }, 5),
  break_snow: make(-24, 0.4, (o) => { thud(o, 0.2, 0, 0.7); noise(o, 0.3, 1, 0.06, 1600, { to: 600, type: 'band', q: 0.6 }); grains(o, 8, 0.2, 0.4, 2000, 0.02); }, 4),
  break_sand: make(-24, 0.5, (o) => { thud(o, 0.2, 0, 0.6); noise(o, 0.45, 1, 0.1, 2100, { to: 600, attack: 0.012 }); }, 4),
  break_stone: make(-20.5, 0.55, (o) => { noise(o, 0.05, 1.6, 0.01, 2400, { type: 'band', q: 0.7 }); thud(o, 0.45); wood(o, rand(330, 390), 0.4, 0, 0.03); grains(o, 11, 0.36, 0.7, 1900, 0.02); }, 5),
  break_ore: make(-19, 1.1, (o, v) => { noise(o, 0.05, 1.4, 0.009, 2600, { type: 'band', q: 0.7 }); thud(o, 0.4); ting(o, note(10), 0.3, 0.2); bowl(o, note(15), 0.2, 0.3, 0.05); bowl(o, note(17 + (v % 2)), 0.16, 0.35, 0.11); grains(o, 7, 0.3, 0.5, 2300, 0.02); }, 3),
  break_glass: make(-21, 0.9, (o) => { noise(o, 0.04, 1.3, 0.007, 3800, { type: 'band', q: 0.8 }); thud(o, 0.2, 0, 0.7); for (let i = 0; i < 8; i++) bowl(o, rand(1100, 2900), 0.16, 0.07, rand(0, 0.28)); }, 4),
  break_wood: make(-21.5, 0.45, (o) => { wood(o, rand(210, 250), 1, 0, 0.05); noise(o, 0.07, 1.4, 0.014, 1700, { type: 'band', q: 0.6 }); wood(o, rand(330, 420), 0.5, 0.06); wood(o, rand(280, 360), 0.35, 0.13); grains(o, 5, 0.2, 0.4, 1800, 0.02); }, 4),
  break_clay: make(-21, 0.6, (o) => { noise(o, 0.05, 1.5, 0.01, 2100, { type: 'band', q: 0.6 }); thud(o, 0.3, 0, 0.8); for (let i = 0; i < 7; i++) ting(o, rand(700, 1500), 0.22, 0.02, 0.02 + rand(0, 0.3)); }, 4),
  break_web: make(-27, 0.4, (o) => { noise(o, 0.24, 1, 0.06, 800, { type: 'band', q: 1.5, to: 2800, attack: 0.03 }); pluck(o, 220, 0.4, { decay: 0.2, damp: 0.7 }); pluck(o, 294, 0.3, { at: 0.05, decay: 0.2, damp: 0.7 }); }, 3),
  place: make(-26, 0.2, (o) => { partial(o, rand(230, 260), 1, 0.03, { to: 170 }); noise(o, 0.05, 0.9, 0.01, 1300); }, 4),
  place_wood: make(-26, 0.24, (o) => { wood(o, rand(240, 275), 1); wood(o, rand(380, 420), 0.4, 0.045); }, 4),
  place_thing: make(-23, 0.4, (o) => { wood(o, 180, 1, 0, 0.05); wood(o, 255, 0.6, 0.09, 0.04); noise(o, 0.1, 0.6, 0.02, 900); }, 3),
  light: make(-25, 0.6, (o) => { noise(o, 0.5, 1, 0.12, 500, { type: 'band', q: 0.9, to: 1500, attack: 0.05 }); grains(o, 7, 0.4, 0.4, 2600, 0.08); }, 2),

  // ---- things
  bamboofall: make(-18, 1.6, (o) => { creak(o, 320, 0.6, 0.3); noise(o, 1, 0.9, 0.3, 1700, { type: 'band', q: 0.6, attack: 0.3, at: 0.15 }); [0.05, 0.5, 0.66, 0.78, 0.92, 1.0, 1.1].forEach((at) => fish(o, rand(330, 620), 0.7, at, 0.04)); thud(o, 0.5, 0.62, 0.8); }, 3),
  treefall: make(-15, 2.3, (o) => { creak(o, 190, 1, 0.75); noise(o, 1.4, 1, 0.35, 1100, { type: 'band', q: 0.5, attack: 0.5, at: 0.4 }); boom(o, 0.6, 1.02, 0.8); thud(o, 1, 1.02); [1.08, 1.17, 1.31].forEach((at) => wood(o, rand(180, 300), 0.6, at, 0.04)); grains(o, 14, 0.6, 0.4, 1900, 1.08); }, 2),
  potsmash: make(-18, 0.7, (o) => { noise(o, 0.05, 1.7, 0.011, 2300, { type: 'band', q: 0.6 }); partial(o, 330, 0.9, 0.04, { to: 230 }); for (let i = 0; i < 9; i++) ting(o, rand(800, 2000), 0.28, 0.025, 0.01 + i * 0.03 + rand(0, 0.04)); }, 4),
  woodbreak: make(-18, 0.7, (o) => { wood(o, 170, 1, 0, 0.07); noise(o, 0.09, 1.5, 0.018, 1500, { type: 'band', q: 0.6 }); for (let i = 0; i < 5; i++) wood(o, rand(210, 420), 0.5, 0.05 + i * 0.06 + rand(0, 0.03)); }, 3),
  cocoon: make(-18, 0.8, (o) => { noise(o, 0.3, 1.2, 0.06, 500, { type: 'band', q: 1.4, to: 2400, attack: 0.05 }); partial(o, 300, 0.9, 0.05, { to: 120, at: 0.05 }); noise(o, 0.4, 0.6, 0.1, 600, { at: 0.1 }); for (let i = 0; i < 4; i++) partial(o, rand(300, 500), 0.4, 0.02, { at: 0.12 + i * 0.07, to: 180 }); }, 3),
  bellknock: make(-22, 2.4, (o, v) => { bell(o, note(5), 0.5, 1, 0, v); wood(o, 230, 0.6); }, 2),
  dooropen: make(-25, 0.6, (o) => { wood(o, 260, 0.7, 0, 0.02); creak(o, 240, 0.5, 0.3, 0.04); }, 3),
  doorshut: make(-22, 0.4, (o) => { wood(o, 190, 1, 0.02, 0.06); wood(o, 320, 0.5, 0.075, 0.03); noise(o, 0.12, 0.7, 0.03, 600, { at: 0.02 }); }, 2),
  chestopen: make(-20, 1.3, (o) => { ting(o, 900, 0.25, 0.04); wood(o, 300, 0.5, 0.05); creak(o, 170, 0.8, 0.42, 0.1); wood(o, 160, 0.9, 0.55, 0.06); bowl(o, note(15), 0.12, 0.3, 0.6); bowl(o, note(18), 0.1, 0.35, 0.7); }, 2),
  chestshut: make(-22, 0.4, (o) => { wood(o, 165, 1, 0, 0.07); ting(o, 820, 0.2, 0.03, 0.06); }, 2),

  // ---- the staff
  swing0: make(-31, 0.2, (o) => whoosh(o, 0), 4),
  swing1: make(-28.5, 0.3, (o) => whoosh(o, 0.35), 4),
  swing2: make(-26, 0.38, (o) => whoosh(o, 0.7), 3),
  swing3: make(-23, 0.5, (o) => { whoosh(o, 1); partial(o, 170, 0.3, 0.1, { to: 260, attack: 0.1 }); }, 3),
  spin: make(-25, 0.6, (o) => { whoosh(o, 0.3); whoosh(o, 0.4, 0.13); whoosh(o, 0.55, 0.26); }, 3),
  stab: make(-24, 0.35, (o) => { noise(o, 0.2, 1, 0.045, 900, { type: 'band', q: 1.5, to: 2800, attack: 0.05 }); noise(o, 0.14, 0.7, 0.03, 380, { attack: 0.03 }); }, 3),
  plant: make(-19, 0.7, (o) => { thud(o, 0.8); wood(o, 215, 0.8, 0, 0.09); partial(o, 430, 0.35, 0.16, { to: 445 }); whoosh(o, 0.6, 0.08, 0.6); }, 2),
  w_rattle: make(-29, 0.35, (o) => { for (let i = 0; i < 6; i++) ting(o, rand(1700, 2600), 0.3, 0.03, i * 0.035 + rand(0, 0.02)); }, 4),
  w_reed: make(-29, 0.4, (o) => flute(o, note(12), 1, 0.3, { breath: 0.9, scoop: 0.25, vib: 0.02 }), 3),
  w_chain: make(-29, 0.3, (o) => grains(o, 9, 0.2, 1, 2400, 0, 5), 4),
  w_fire: make(-28, 0.45, (o) => { noise(o, 0.4, 1, 0.1, 420, { type: 'band', q: 0.9, to: 1200, attack: 0.08 }); grains(o, 5, 0.25, 0.4, 2700, 0.05); }, 3),
  w_thunder: make(-25, 0.7, (o) => { grains(o, 8, 0.14, 1, 3000); noise(o, 0.6, 1, 0.15, 300, { at: 0.04, to: 150 }); }, 3),
  w_silk: make(-29, 0.35, (o) => noise(o, 0.25, 1, 0.06, 1300, { type: 'band', q: 3, to: 3300, attack: 0.08 }), 3),
  chargeready: make(-22, 0.7, (o) => { bowl(o, note(10), 0.5, 0.2); wood(o, 290, 0.5); }, 1),
  focus1: make(-24, 1.1, (o) => { bowl(o, note(10), 0.5, 0.3); fish(o, note(5), 0.5); }, 1),
  focus2: make(-23, 1.2, (o) => { bowl(o, note(12), 0.5, 0.33); fish(o, note(7), 0.5); }, 1),
  focus3: make(-21, 1.8, (o) => { bowl(o, note(15), 0.5, 0.5); bowl(o, note(13), 0.3, 0.4, 0.03); fish(o, note(10), 0.5); }, 1),

  // ---- blows. Three weights, plus a second voice for what was struck.
  hit0: make(-20.5, 0.28, (o) => { thud(o, 0.15); wood(o, rand(330, 390), 0.4); }, 5),
  hit1: make(-18, 0.36, (o) => { thud(o, 0.5); wood(o, rand(270, 320), 0.55, 0, 0.04); grains(o, 3, 0.06, 0.5, 1700, 0.01); }, 4),
  hit2: make(-14, 0.7, (o) => { thud(o, 1); partial(o, 330, 0.7, 0.07, { to: 170, glide: 0.05 }); wood(o, rand(200, 235), 0.7, 0, 0.06); noise(o, 0.06, 1.3, 0.012, 2300, { type: 'band', q: 0.7 }); grains(o, 7, 0.16, 0.5, 1500, 0.02); }, 4),
  crit: make(-21, 0.4, (o) => { noise(o, 0.04, 1.4, 0.007, 3300, { type: 'band', q: 1 }); ting(o, note(13), 0.3, 0.05); partial(o, 420, 0.7, 0.04, { to: 260 }); }, 3),
  on_flesh: make(-27, 0.18, (o) => noise(o, 0.12, 1, 0.025, 900, { type: 'band', q: 0.7, to: 400 }), 4),
  on_shell: make(-24, 0.2, (o) => { wood(o, rand(620, 760), 1, 0, 0.016); grains(o, 4, 0.06, 0.6, 2600, 0.008); }, 4),
  on_bone: make(-24, 0.22, (o) => { fish(o, rand(520, 640), 1, 0, 0.025); fish(o, rand(700, 820), 0.5, 0.035, 0.02); }, 4),
  on_clay: make(-24, 0.3, (o) => { ting(o, rand(540, 640), 0.7, 0.03); noise(o, 0.05, 1, 0.01, 1700, { type: 'band', q: 0.7 }); }, 4),
  on_paper: make(-25, 0.2, (o) => { noise(o, 0.09, 1, 0.018, 2300, { type: 'band', q: 0.6 }); partial(o, 260, 0.6, 0.03, { to: 150 }); }, 4),
  clank: make(-17.5, 0.9, (o) => { ting(o, rand(610, 660), 0.6, 0.16); ting(o, 1130, 0.25, 0.08); partial(o, 235, 0.9, 0.05); noise(o, 0.03, 1.4, 0.005, 3000, { type: 'band', q: 1 }); }, 3),
  crack: make(-13.5, 1.4, (o) => { noise(o, 0.07, 1.8, 0.014, 2600, { type: 'band', q: 0.6 }); thud(o, 1); partial(o, 390, 0.7, 0.09, { to: 180, glide: 0.06 }); for (let i = 0; i < 14; i++) ting(o, rand(600, 2200), 0.24, 0.03, 0.02 + rand(0, 0.6)); }, 2),
  kill: make(-17, 0.8, (o) => { thud(o, 0.7); noise(o, 0.5, 0.9, 0.12, 1500, { type: 'band', q: 0.6, to: 350, attack: 0.02 }); fish(o, note(2), 0.6, 0, 0.09); }, 4),
  killelite: make(-14.5, 1.6, (o) => { thud(o, 1); drum(o, 95, 0.8, 0.2); noise(o, 0.8, 0.8, 0.2, 1500, { to: 300 }); bowl(o, note(5), 0.3, 0.6, 0.05); }, 2),
  hurt: make(-15.5, 0.6, (o) => { thud(o, 0.7); voice(o, 300, 0.6, 0.16, 'e', { to: 190, rough: 0.6, size: 1.15, at: 0.01 }); noise(o, 0.3, 0.6, 0.07, 700, { to: 200 }); }, 3),
  hurtbig: make(-13, 1, (o) => { boom(o, 0.5); thud(o, 1); voice(o, 330, 0.8, 0.28, 'a', { to: 160, rough: 0.8, size: 1.15, at: 0.02 }); }, 2),
  heart: make(-25, 0.5, (o) => { drum(o, 78, 0.9, 0.05); partial(o, 156, 0.6, 0.04); drum(o, 70, 0.7, 0.05, 0.17); partial(o, 140, 0.4, 0.04, { at: 0.17 }); }, 1),
  dodge: make(-27, 0.32, (o) => { noise(o, 0.28, 1, 0.06, 700, { type: 'band', q: 1.1, to: 1900, attack: 0.05 }); noise(o, 0.14, 0.6, 0.04, 350); }, 4),
  perfect: make(-16.5, 3, (o, v) => { bell(o, note(10), 0.42, 1.1, 0, v); bowl(o, note(15), 0.2, 1, 0.01); noise(o, 0.4, 0.4, 0.12, 2600, { type: 'band', q: 1.5, to: 700 }); partial(o, 220, 0.4, 0.06, { to: 146 }); }, 2),
  sip: make(-23, 0.9, (o) => { fish(o, 520, 0.5, 0, 0.02); [0.12, 0.27, 0.42].forEach((at, i) => { partial(o, 260 + i * 30, 0.9, 0.035, { at, to: 480 + i * 40, glide: 0.04, attack: 0.008 }); noise(o, 0.06, 0.5, 0.015, 700, { at, type: 'band', q: 2 }); }); noise(o, 0.22, 0.35, 0.07, 900, { at: 0.6, type: 'band', q: 1, attack: 0.05 }); }, 2),
  heal: make(-25, 1.2, (o) => { bowl(o, note(8), 0.4, 0.35); bowl(o, note(10), 0.4, 0.4, 0.09); }, 1),
  dying: make(-14, 3.5, (o) => { gong(o, 73, 1, 0.9); drum(o, 62, 0.9, 0.3); pluck(o, note(0), 0.8, { at: 0.5, decay: 2.4, slide: 0.84, slideAt: 0.5, damp: 0.6 }); }, 1),
  respawn: make(-21, 2.4, (o) => { sting(o, [[0, 0], [0.25, 5], [0.5, 7]], 0.6, 1.8); noise(o, 1.2, 0.3, 0.4, 500, { type: 'band', q: 1, to: 1300, attack: 0.3 }); }, 1),

  // ---- powers
  bind: make(-16, 2, (o) => { bell(o, note(5), 0.35, 0.8); noise(o, 0.5, 0.8, 0.12, 3000, { type: 'band', q: 2, to: 500 }); [0, 0.05, 0.1, 0.15].forEach((at, i) => bowl(o, note(15 - i), 0.2, 0.3, at)); }, 1),
  cloudstep: make(-18, 0.9, (o) => { noise(o, 0.24, 1.2, 0.05, 2400, { type: 'band', q: 1, to: 500 }); thud(o, 0.4, 0, 0.7); noise(o, 0.6, 0.7, 0.16, 600, { at: 0.1, type: 'band', q: 1, to: 1600, attack: 0.1 }); partial(o, note(10), 0.3, 0.15, { to: note(5), glide: 0.08 }); }, 2),
  firering: make(-16, 1.8, (o) => { noise(o, 1.5, 1.2, 0.35, 350, { type: 'band', q: 0.8, to: 1400, attack: 0.1 }); boom(o, 0.5, 0, 0.7); grains(o, 18, 1.1, 0.5, 2400, 0.1); bowl(o, note(7), 0.2, 0.6, 0.05); }, 1),
  hairs: make(-18, 1, (o) => { [0, 0.09, 0.18].forEach((at, i) => { pluck(o, note(10 + i * 2), 0.6, { at, decay: 0.3, bright: 0.8, bend: 0.2 }); noise(o, 0.14, 0.9, 0.03, 1500 + i * 300, { at: at + 0.12, to: 500, type: 'band', q: 0.8 }); partial(o, 260 + i * 40, 0.7, 0.04, { at: at + 0.12, to: 180 }); }); }, 2),
  boulder: make(-14.5, 1.1, (o) => { thud(o, 1); boom(o, 0.5); noise(o, 0.7, 0.9, 0.18, 380, { attack: 0.03 }); grains(o, 12, 0.5, 0.6, 1500, 0.02); }, 1),
  blast: make(-12.5, 1.9, (o) => { boom(o, 1.1); noise(o, 0.04, 1.4, 0.008, 3000, { type: 'high' }); grains(o, 18, 0.7, 0.45, 1700, 0.05); }, 3),
  zone_fire: make(-24, 0.9, (o) => { noise(o, 0.8, 1, 0.2, 420, { type: 'band', q: 0.8, to: 1100, attack: 0.08 }); grains(o, 8, 0.6, 0.4, 2500, 0.05); }, 3),
  zone_shock: make(-17, 0.9, (o) => { thud(o, 1); noise(o, 0.8, 1, 0.2, 220, { type: 'band', q: 0.9, to: 900, attack: 0.05 }); }, 2),
  zone_wind: make(-22, 1.4, (o) => noise(o, 1.3, 1, 0.35, 400, { type: 'band', q: 1.4, to: 900, attack: 0.3 }), 2),
  zone_thread: make(-24, 0.7, (o) => { pluck(o, note(13), 0.7, { decay: 0.5, bright: 0.9, damp: 0.15, bend: 0.1 }); noise(o, 0.2, 0.5, 0.05, 1800, { type: 'band', q: 3, to: 4000, attack: 0.05 }); }, 4),
  zone_bloom: make(-24, 1, (o) => [0, 0.06, 0.13].forEach((at, i) => bowl(o, note(10 + i * 2), 0.4, 0.25, at)), 2),
  zone_pillar: make(-18, 0.9, (o) => { thud(o, 0.8); noise(o, 0.6, 1, 0.15, 500, { attack: 0.05 }); wood(o, 190, 0.8, 0.04, 0.08); }, 2),

  // ---- getting things
  pickup: make(-29, 0.4, (o) => { pluck(o, note(10), 1, { decay: 0.28, bright: 0.55, damp: 0.4 }); partial(o, note(5), 0.3, 0.03); }, 3),
  will: make(-31, 0.4, (o, v) => { bowl(o, note(15) * (1 + v * 0.004), 0.4, 0.09); bowl(o, note(18), 0.25, 0.08, 0.035); }, 3),
  full: make(-24, 0.4, (o) => { wood(o, 230, 1); wood(o, 172, 1, 0.11, 0.04); }, 1),
  fresh0: make(-22, 1.2, (o) => sting(o, [[0, 5], [0.09, 7]], 0.3, 0.8), 1),
  fresh1: make(-21, 1.6, (o) => sting(o, [[0, 5], [0.09, 7], [0.18, 9]], 0.6, 1.1), 1),
  fresh2: make(-20, 2.2, (o) => sting(o, [[0, 5], [0.08, 7], [0.16, 9], [0.28, 12]], 1, 1.4), 1),
  fresh3: make(-18, 3, (o) => { sting(o, [[0, 5], [0.08, 7], [0.16, 10], [0.24, 12], [0.4, 15]], 1.3, 1.7); bell(o, note(5), 0.2, 1, 0.4); drum(o, 110, 0.6, 0.1, 0.4); }, 1),
  fresh4: make(-16, 4.5, (o) => { drum(o, 82, 1, 0.2); sting(o, [[0.05, 5], [0.13, 7], [0.21, 10], [0.29, 12], [0.37, 15], [0.6, 17]], 1.5, 2.2); bell(o, note(0), 0.5, 1.6, 0.6); drum(o, 82, 1, 0.25, 0.6); gong(o, note(-5), 0.3, 1.2, 0.6); }, 1),
  craft: make(-19, 0.9, (o) => [0, 0.17, 0.34].forEach((at, i) => { ting(o, [740, 760, 880][i]!, 0.4 + i * 0.12, 0.09 + i * 0.03, at); partial(o, 240, 0.8, 0.035, { at, to: 180 }); noise(o, 0.03, 1, 0.005, 2600, { at, type: 'band', q: 1 }); }), 3),
  craft_wood: make(-20, 0.7, (o) => [0, 0.14, 0.28].forEach((at, i) => { wood(o, 250 + i * 35, 0.9, at, 0.035); partial(o, 180, 0.4, 0.03, { at }); }), 3),
  craft_cloth: make(-22, 0.8, (o) => { noise(o, 0.2, 1, 0.05, 1500, { type: 'band', q: 1, to: 2800, attack: 0.06 }); noise(o, 0.2, 1, 0.05, 1700, { type: 'band', q: 1, to: 3000, attack: 0.06, at: 0.2 }); wood(o, 380, 0.7, 0.42); pluck(o, note(7), 0.5, { at: 0.44, decay: 0.4 }); }, 2),
  craft_brew: make(-22, 1, (o) => { for (let i = 0; i < 9; i++) partial(o, rand(260, 520), 0.6, 0.03, { at: i * 0.07 + rand(0, 0.04), to: rand(600, 900), glide: 0.04, attack: 0.006 }); fish(o, 480, 0.5, 0.72, 0.03); }, 2),
  equip_cloth: make(-24, 0.5, (o) => { noise(o, 0.16, 1, 0.04, 900, { type: 'band', q: 0.8, to: 1900, attack: 0.04 }); noise(o, 0.2, 0.8, 0.05, 1600, { type: 'band', q: 0.8, to: 700, at: 0.13, attack: 0.03 }); thud(o, 0.1, 0.2, 0.4); }, 3),
  equip_metal: make(-22, 0.7, (o) => { noise(o, 0.12, 0.6, 0.03, 1200, { type: 'band', q: 0.8, attack: 0.03 }); for (const at of [0.05, 0.13, 0.2]) ting(o, rand(700, 1300), 0.3, 0.05, at); thud(o, 0.3, 0.2, 0.7); }, 3),
  equip_weapon: make(-21, 0.8, (o) => { whoosh(o, 0.3); wood(o, 245, 0.9, 0.16, 0.06); ting(o, 940, 0.18, 0.12, 0.16); }, 3),
  set: make(-18, 2.6, (o) => { drum(o, 98, 0.8, 0.12); sting(o, [[0.05, 5], [0.05, 9], [0.22, 12]], 1.2, 1.6); drum(o, 98, 0.9, 0.16, 0.22); }, 1),
  learn: make(-18, 3.6, (o) => { noise(o, 1, 0.4, 0.3, 500, { type: 'band', q: 1.5, to: 2200, attack: 0.4 }); [0.1, 0.32, 0.54, 0.9].forEach((at, i) => bowl(o, note([5, 7, 8, 12][i]!), 0.4, 0.8, at)); bell(o, note(2), 0.25, 1.4, 0.9); }, 1),
  relic: make(-16, 4, (o) => { bell(o, note(0), 0.5, 1.6); sting(o, [[0.2, 5], [0.35, 8], [0.5, 10], [0.7, 13]], 1.2, 2); drum(o, 73, 1, 0.3); }, 1),
  goal: make(-22, 1.6, (o) => { fish(o, note(5), 0.5); fish(o, note(7), 0.5, 0.12); sting(o, [[0.24, 10]], 1, 1.2); }, 1),
  goalnew: make(-28, 1, (o) => pluck(o, note(5), 1, { decay: 1, bend: 0.03, damp: 0.6 }), 1),
  arrive: make(-20, 2.4, (o) => { fish(o, 420, 0.7); fish(o, 420, 0.7, 0.16); fish(o, 420, 0.5, 0.32); sting(o, [[0.55, 7], [0.7, 9], [0.85, 12]], 0.6, 1.4); }, 1),
  housed: make(-20, 2.2, (o) => { wood(o, 190, 1, 0, 0.07); wood(o, 300, 0.5, 0.06); sting(o, [[0.3, 5], [0.44, 9], [0.58, 10], [0.58, 7]], 0.7, 1.5); }, 1),

  // ---- the hours
  dawn: make(-23, 2.6, (o) => {
    // A cock some way off, a little out of condition.
    voice(o, 480, 1, 0.16, 'o', { to: 640, size: 1.5, rough: 0.3 }); voice(o, 620, 1, 0.14, 'o', { to: 700, size: 1.5, rough: 0.3, at: 0.24 });
    voice(o, 660, 1.2, 0.75, 'o', { to: 430, end: 'u', size: 1.5, rough: 0.35, at: 0.44, curve: 2.5, vib: 0.01 }); bowl(o, note(10), 0.03, 0.8, 1.3);
  }, 1),
  dusk: make(-18, 4, (o) => [0, 0.75, 1.35, 1.8, 2.12, 2.34, 2.5].forEach((at, i) => { drum(o, 80, 1 - i * 0.09, 0.16, at); partial(o, 190, 0.5 - i * 0.05, 0.05, { at, to: 150 }); }), 1),
  duskred: make(-14.5, 5, (o) => { [0, 0.5, 0.9, 1.2].forEach((at) => drum(o, 66, 1, 0.22, at)); gong(o, 69, 0.8, 1.5, 1.5); gong(o, 97.5, 0.5, 1.2, 1.5); }, 1),
  won: make(-13, 8, (o) => {
    [0, 1.1, 2.2].forEach((at, i) => { bell(o, note(-5), 0.55, 2.4, at, i); drum(o, 73, 0.6, 0.3, at); });
    sting(o, [[2.3, 5], [2.55, 7], [2.8, 9], [3.05, 10], [3.45, 12], [3.7, 14], [4.1, 15]], 1.1, 2.6); flute(o, note(15), 0.16, 2.6, { at: 4.2 }); flute(o, note(12), 0.12, 2.8, { at: 4.3 });
  }, 1),

  // ---- interface
  ui_hover: make(-42, 0.06, (o) => partial(o, note(15), 1, 0.008), 1),
  ui_press: make(-30, 0.12, (o) => fish(o, note(8), 1, 0, 0.014), 2),
  ui_move: make(-30, 0.16, (o) => { wood(o, 330, 0.8, 0, 0.014); noise(o, 0.05, 0.5, 0.01, 1300); }, 3),
  ui_tab: make(-30, 0.18, (o) => { noise(o, 0.12, 1, 0.025, 1500, { type: 'band', q: 0.8, to: 2600, attack: 0.02 }); fish(o, note(7), 0.3, 0.03, 0.014); }, 2),
  ui_open: make(-27, 0.35, (o) => { noise(o, 0.24, 1, 0.05, 900, { type: 'band', q: 0.7, to: 2300, attack: 0.05 }); wood(o, 245, 0.6, 0.02); }, 2),
  ui_close: make(-28, 0.3, (o) => { noise(o, 0.18, 1, 0.04, 2000, { type: 'band', q: 0.7, to: 800, attack: 0.02 }); wood(o, 200, 0.7, 0.07); }, 2),
  ui_deny: make(-26, 0.25, (o) => { wood(o, 196, 1, 0, 0.03); wood(o, 185, 0.8, 0.08, 0.03); }, 1),
  ui_coin: make(-25, 0.5, (o) => { ting(o, 1250, 0.4, 0.05); ting(o, 1480, 0.4, 0.07, 0.06); }, 3),
  ui_on: make(-29, 0.25, (o) => { fish(o, note(5), 1, 0, 0.02); fish(o, note(8), 1, 0.06, 0.02); }, 1),
  ui_off: make(-29, 0.25, (o) => { fish(o, note(8), 1, 0, 0.02); fish(o, note(5), 1, 0.06, 0.02); }, 1),
};

const ALL: Record<string, Recipe> = { ...SOUNDS, ...FOE_SOUNDS, ...MUSIC_SOUNDS };
export const NAMES = Object.keys(ALL);
export const has = (name: string): boolean => name in ALL;
export function recipe(name: string): Recipe { const r = ALL[name] ?? musicRecipe(name); if (!r) throw new Error(`No sound called ${name}`); return r; }
export function render(name: string, v: number): Float32Array { const r = recipe(name), out = blank(r); r.draw(out, v); return finish(out, r.level, 0.8, Math.min(0.25, r.seconds * 0.15)); }
