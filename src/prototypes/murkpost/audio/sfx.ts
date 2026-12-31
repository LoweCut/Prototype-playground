/** One recipe per sound name. `r` varies each take, so no two are quite alike. */
import type { Kind } from '../types';
import { buffer, fades, level, noise, tone, type Rand } from './synth';

export type SoundName =
  | 'swing' | 'hit' | 'block' | 'guard' | 'heal' | 'venom' | 'chill' | 'might' | 'thorns' | 'stun' | 'mend' | 'energy'
  | 'foe-attack' | 'foe-spell' | 'hurt' | 'die' | 'boss-die' | 'step' | 'coin' | 'level' | 'unlock' | 'pick' | 'place'
  | 'rotate' | 'deny' | 'tap' | 'open' | 'eat' | 'curse' | 'turn' | 'lift';

export type Material = 'tin' | 'wood' | 'paper' | 'glass' | 'wool';
const MATERIAL: Record<Kind, Material> = {
  blade: 'tin', heavy: 'tin', helm: 'tin', shield: 'tin', reach: 'wood', bow: 'wood', boots: 'wood', ammo: 'paper',
  food: 'paper', trinket: 'glass', lamp: 'glass', armour: 'wool', cloak: 'wool', gloves: 'wool', curse: 'wool',
};
export const materialOf = (kind?: Kind): Material | undefined => (kind ? MATERIAL[kind] : undefined);

/** The sound of handling or striking something made of `m`, mixed into `out`. */
function material(out: Float32Array, m: Material, r: Rand, at = 0, amp = 1): void {
  const j = 0.92 + r() * 0.16;
  if (m === 'tin') {
    for (const [hz, a, d] of [[430, 1, 0.09], [1130, 0.6, 0.07], [1870, 0.45, 0.05], [2950, 0.25, 0.03]] as const) tone(out, { at, hz: hz * j * (0.97 + r() * 0.06), amp: a * amp * 0.5, decay: d });
    noise(out, { at, dur: 0.02, hz: 2600, mode: 'band', amp: amp * 0.6 }, r);
  } else if (m === 'wood') {
    tone(out, { at, hz: 240 * j, to: 190, amp, decay: 0.035 });
    tone(out, { at, hz: 610 * j, amp: amp * 0.45, decay: 0.022 });
    noise(out, { at, dur: 0.03, hz: 1200, mode: 'band', q: 3, amp: amp * 0.7 }, r);
  } else if (m === 'paper') {
    for (let i = 0; i < 5; i++) noise(out, { at: at + i * 0.018 + r() * 0.012, dur: 0.035, hz: 1800 + r() * 1400, mode: 'high', amp: amp * (0.25 + r() * 0.3), attack: 0.006 }, r);
  } else if (m === 'glass') {
    for (const [hz, a] of [[1760, 1], [2793, 0.5], [3720, 0.25]] as const) tone(out, { at, hz: hz * j, amp: a * amp * 0.45, decay: 0.08 });
    tone(out, { at: at + 0.025, hz: 2217 * j, amp: amp * 0.2, decay: 0.05 });
  } else {
    noise(out, { at, dur: 0.11, hz: 520 * j, amp: amp * 1.2, attack: 0.012, decay: 0.035 }, r);
    tone(out, { at, hz: 160 * j, to: 110, amp: amp * 0.5, decay: 0.03 });
  }
}

interface Recipe { len: number; loud: number; /** Pitch jitter, ± fraction. */ vary: number; rank: number; make(out: Float32Array, r: Rand, m: Material | undefined, s: number): void }
/** Small tunes for the rewards: semitones above a base, one struck note each. */
function chime(out: Float32Array, base: number, notes: readonly number[], gap: number, decay: number): void {
  notes.forEach((n, i) => {
    const hz = base * 2 ** (n / 12);
    tone(out, { at: i * gap, hz, amp: 0.7, decay });
    tone(out, { at: i * gap, hz: hz * 1.006, amp: 0.4, decay: decay * 0.8 });
    tone(out, { at: i * gap, hz: hz * 3.01, amp: 0.15, decay: decay * 0.25 });
  });
}

const R = (len: number, loud: number, vary: number, rank: number, make: Recipe['make']): Recipe => ({ len, loud, vary, rank, make });

export const RECIPES: Record<SoundName, Recipe> = {
  swing: R(0.24, 0.13, 0.07, 2, (o, r, m, s) => {
    noise(o, { dur: 0.2, hz: 420 - s * 180 + r() * 100, to: 2400 - s * 1200, mode: 'band', q: 2.2, attack: 0.07, decay: 0.09 }, r);
    if (m) material(o, m, r, 0.01, 0.12);
  }),
  hit: R(0.34, 0.3, 0.07, 4, (o, r, m, s) => {
    tone(o, { hz: 210 - s * 60 + r() * 20, to: 70, amp: 1, decay: 0.05 + s * 0.05 });
    noise(o, { dur: 0.09, hz: 1300 - s * 500, amp: 0.9, decay: 0.025 }, r);
    noise(o, { dur: 0.05, hz: 330, mode: 'band', q: 2, amp: 0.8 }, r);
    if (m) material(o, m, r, 0.008, 0.55);
  }),
  block: R(0.3, 0.25, 0.06, 4, (o, r, m) => {
    material(o, m ?? 'wood', r, 0, 0.9);
    tone(o, { hz: 180, to: 140, amp: 0.7, decay: 0.05 });
  }),
  guard: R(0.34, 0.14, 0.05, 3, (o, r, m) => {
    noise(o, { dur: 0.13, hz: 300, to: 900, attack: 0.05, amp: 0.7 }, r);
    material(o, m ?? 'tin', r, 0.1, 0.55);
  }),
  heal: R(0.75, 0.11, 0.025, 3, (o, r) => {
    chime(o, 392 * (1 + r() * 0.01), [0, 4, 9, 11], 0.085, 0.13);
    noise(o, { dur: 0.5, hz: 1500, to: 3200, mode: 'band', q: 3, amp: 0.1, attack: 0.2 }, r);
  }),
  venom: R(0.45, 0.11, 0.08, 3, (o, r) => {
    for (let i = 0; i < 6; i++) tone(o, { at: i * 0.045 + r() * 0.02, hz: 260 + r() * 420, to: 700 + r() * 500, amp: 0.6, decay: 0.022, attack: 0.006 });
    noise(o, { dur: 0.4, hz: 3000, to: 1200, mode: 'band', q: 2, amp: 0.2, attack: 0.08 }, r);
  }),
  chill: R(0.55, 0.1, 0.05, 3, (o, r) => {
    for (let i = 0; i < 7; i++) tone(o, { at: i * 0.04, hz: 2900 - i * 210 + r() * 300, amp: 0.35, decay: 0.06 });
    noise(o, { dur: 0.45, hz: 2900, to: 1500, mode: 'band', q: 6, amp: 0.4, attack: 0.1 }, r);
  }),
  might: R(0.45, 0.15, 0.04, 3, (o, r) => {
    tone(o, { hz: 120, to: 330, amp: 0.7, decay: 0.14, attack: 0.05, shape: 'tri' });
    tone(o, { at: 0.02, hz: 181, to: 494, amp: 0.45, decay: 0.12, attack: 0.05, shape: 'tri' });
    noise(o, { dur: 0.3, hz: 200, to: 1400, mode: 'band', amp: 0.35, attack: 0.12 }, r);
  }),
  thorns: R(0.26, 0.14, 0.08, 3, (o, r) => {
    for (let i = 0; i < 4; i++) {
      const at = i * 0.028 + r() * 0.01;
      tone(o, { at, hz: 900 + r() * 700, to: 500, amp: 0.5, decay: 0.014, shape: 'tri' });
      noise(o, { at, dur: 0.018, hz: 3000, mode: 'high', amp: 0.35 }, r);
    }
  }),
  stun: R(0.6, 0.14, 0.04, 4, (o) => {
    for (let i = 0; i < 4; i++) tone(o, { at: i * 0.11, hz: i % 2 ? 540 : 690, to: i % 2 ? 610 : 600, amp: 0.7 - i * 0.12, decay: 0.07, attack: 0.008 });
    tone(o, { hz: 120, to: 80, amp: 0.8, decay: 0.07 });
  }),
  mend: R(0.6, 0.11, 0.03, 3, (o, r) => {
    chime(o, 330, [0, 7, 12], 0.1, 0.11);
    for (let i = 0; i < 3; i++) noise(o, { at: 0.05 + i * 0.12, dur: 0.06, hz: 900 + r() * 400, mode: 'band', q: 4, amp: 0.25, attack: 0.02 }, r);
  }),
  energy: R(0.4, 0.13, 0.03, 3, (o, r) => {
    tone(o, { hz: 440, to: 880 + r() * 30, amp: 0.6, decay: 0.09, attack: 0.02 });
    chime(o, 880, [0, 6], 0.075, 0.07);
  }),
  'foe-attack': R(0.38, 0.25, 0.1, 5, (o, r) => {
    tone(o, { hz: 130 + r() * 50, to: 70, amp: 0.7, decay: 0.09, attack: 0.02, shape: 'square' });
    noise(o, { dur: 0.25, hz: 250, to: 1200, mode: 'band', q: 2.5, amp: 0.9, attack: 0.09 }, r);
  }),
  'foe-spell': R(0.8, 0.14, 0.06, 5, (o, r) => {
    const base = 170 + r() * 60;
    for (const [mul, a] of [[1, 0.6], [1.414, 0.4], [2.03, 0.3]] as const) tone(o, { hz: base * mul, to: base * mul * 1.35, amp: a, decay: 0.2, attack: 0.18 });
    noise(o, { dur: 0.6, hz: 600, to: 2200, mode: 'band', q: 8, amp: 0.3, attack: 0.25 }, r);
  }),
  hurt: R(0.4, 0.28, 0.06, 6, (o, r, _m, s) => {
    tone(o, { hz: 160, to: 55, amp: 1, decay: 0.08 + s * 0.04 });
    // A wet inky splat.
    noise(o, { dur: 0.16, hz: 900, to: 180, q: 3, amp: 1, attack: 0.006 }, r);
    tone(o, { at: 0.03, hz: 420 + r() * 60, to: 210, amp: 0.35, decay: 0.07, shape: 'tri' });
  }),
  die: R(0.65, 0.17, 0.09, 5, (o, r) => {
    tone(o, { hz: 340 + r() * 80, to: 60, amp: 0.7, decay: 0.16, shape: 'tri' });
    noise(o, { dur: 0.5, hz: 1800, to: 150, amp: 0.7, attack: 0.02, decay: 0.14 }, r);
    for (let i = 0; i < 3; i++) material(o, 'wood', r, 0.18 + i * 0.09 + r() * 0.03, 0.25 - i * 0.06);
  }),
  'boss-die': R(2.6, 0.22, 0.02, 9, (o, r) => {
    for (const [hz, a, d] of [[73, 1, 0.8], [110.5, 0.6, 0.6], [156, 0.45, 0.45], [207, 0.3, 0.35], [311, 0.2, 0.25]] as const) tone(o, { hz, amp: a, decay: d });
    noise(o, { dur: 2.2, hz: 900, to: 90, amp: 0.9, attack: 0.01, decay: 0.55 }, r);
    for (let i = 0; i < 7; i++) material(o, i % 2 ? 'tin' : 'wood', r, 0.15 + i * 0.16 + r() * 0.08, 0.4 - i * 0.045);
  }),
  step: R(0.11, 0.065, 0.1, 0, (o, r) => {
    noise(o, { dur: 0.08, hz: 600 + r() * 500, amp: 1, attack: 0.008, decay: 0.022 }, r);
    tone(o, { hz: 120 + r() * 30, to: 80, amp: 0.4, decay: 0.018 });
  }),
  coin: R(0.45, 0.12, 0.04, 2, (o, r) => {
    for (let i = 0; i < 3; i++) {
      const at = i * 0.05 + r() * 0.02;
      tone(o, { at, hz: 1976 + r() * 90, amp: 0.5, decay: 0.06 });
      tone(o, { at, hz: 2960 + r() * 140, amp: 0.3, decay: 0.04 });
    }
  }),
  level: R(1.3, 0.15, 0, 7, (o) => chime(o, 294, [0, 5, 9, 14, 16], 0.12, 0.2)),
  unlock: R(0.5, 0.15, 0.04, 5, (o, r) => {
    material(o, 'tin', r, 0, 0.5);
    material(o, 'wood', r, 0.07, 0.8);
    chime(o.subarray(Math.floor(0.12 * 22050)), 659, [0], 0, 0.09);
  }),
  pick: R(0.18, 0.15, 0.07, 2, (o, r, m) => {
    material(o, m ?? 'wool', r, 0, 0.8);
    tone(o, { hz: 320, to: 520, amp: 0.3, decay: 0.035, attack: 0.008 });
  }),
  lift: R(0.18, 0.14, 0.07, 2, (o, r, m) => {
    noise(o, { dur: 0.1, hz: 500, to: 1500, mode: 'band', amp: 0.6, attack: 0.04 }, r);
    material(o, m ?? 'wool', r, 0.035, 0.5);
  }),
  place: R(0.22, 0.19, 0.06, 3, (o, r, m) => {
    tone(o, { hz: 150, to: 95, amp: 0.7, decay: 0.035 });
    material(o, m ?? 'wool', r, 0.004, 0.8);
  }),
  rotate: R(0.14, 0.09, 0.07, 1, (o, r, m) => {
    material(o, m ?? 'wood', r, 0, 0.45);
    material(o, m ?? 'wood', r, 0.045, 0.6);
  }),
  deny: R(0.26, 0.12, 0.03, 3, (o) => {
    tone(o, { hz: 196, amp: 0.8, decay: 0.035, shape: 'square' });
    tone(o, { at: 0.09, hz: 147, amp: 0.8, decay: 0.05, shape: 'square' });
  }),
  tap: R(0.08, 0.08, 0.06, 1, (o, r) => {
    tone(o, { hz: 700 + r() * 80, to: 500, amp: 0.8, decay: 0.012 });
    noise(o, { dur: 0.012, hz: 2500, mode: 'band', amp: 0.4 }, r);
  }),
  open: R(0.42, 0.11, 0.05, 2, (o, r) => {
    noise(o, { dur: 0.25, hz: 250, to: 1100, mode: 'band', q: 3, amp: 0.7, attack: 0.1 }, r);
    material(o, 'paper', r, 0.12, 0.7);
    material(o, 'wood', r, 0.23, 0.4);
  }),
  eat: R(0.5, 0.13, 0.08, 3, (o, r) => {
    for (let i = 0; i < 3; i++) {
      const at = i * 0.13 + r() * 0.02;
      noise(o, { at, dur: 0.07, hz: 900 + r() * 900, mode: 'band', q: 2, amp: 0.9 - i * 0.15, attack: 0.004 }, r);
      tone(o, { at, hz: 210 + r() * 60, to: 140, amp: 0.3, decay: 0.02 });
    }
  }),
  curse: R(1.1, 0.16, 0.04, 6, (o, r) => {
    for (const [hz, a] of [[98, 0.8], [104, 0.6], [139, 0.45]] as const) tone(o, { hz, to: hz * 0.8, amp: a, decay: 0.3, attack: 0.12, shape: 'tri' });
    noise(o, { dur: 0.9, hz: 1400, to: 200, mode: 'band', q: 5, amp: 0.4, attack: 0.3 }, r);
  }),
  turn: R(0.4, 0.1, 0.025, 2, (o, r) => {
    material(o, 'wood', r, 0, 0.6);
    tone(o, { at: 0.02, hz: 587, amp: 0.4, decay: 0.07 });
    tone(o, { at: 0.02, hz: 591, amp: 0.3, decay: 0.07 });
  }),
};

/** `strength` 0–1 makes swings and hits heavier. */
export function render(name: SoundName, r: Rand, m: Material | undefined, strength: number): Float32Array {
  const recipe = RECIPES[name], out = buffer(recipe.len);
  recipe.make(out, r, m, strength);
  fades(out);
  return level(out, recipe.loud);
}
