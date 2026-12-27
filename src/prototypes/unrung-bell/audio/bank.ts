/** Every one-shot sound, synthesised on first use. `level` is its loudest 100 ms in dBFS: that table is the mix. */
import { RATE, buffer, finish, noise, partial, pluck, rand } from './dsp';
import { note, CHAIN } from './scale';

interface Recipe { level: number; variants?: number; render: (v: number) => Float32Array[] }

/**
 * A struck bronze bell. Ratios are to the strike note: hum, prime, tierce, quint, nominal and the clang above.
 * Each is a pair a few hertz apart, which is what makes bronze shimmer.
 */
const BELL: readonly (readonly [ratio: number, amp: number, tau: number])[] = [
  [0.5, 0.5, 1.5], [1, 0.85, 1.0], [1.19, 0.5, 0.8], [1.5, 0.3, 0.5], [2, 1, 0.75],
  [2.51, 0.3, 0.35], [2.67, 0.22, 0.3], [3.01, 0.25, 0.25], [4.17, 0.2, 0.15], [5.43, 0.16, 0.08], [6.8, 0.12, 0.05],
];
function bell(out: Float32Array, f: number, amp: number, ring: number, v: number, at = 0): void {
  BELL.forEach(([r, a, tau], i) => {
    const beat = 0.6 + ((i * 7 + v * 3) % 5) * 0.55;
    partial(out, f * r, amp * a * 0.62, tau * ring, { at, attack: 0.001, phase: i + v });
    partial(out, f * r + beat, amp * a * 0.38, tau * ring * 0.85, { at, attack: 0.001, phase: i * 2.3 });
  });
}
function chime(out: Float32Array, f: number, v: number, top: boolean): void {
  // Striker on bronze, then the metal, then the weight under it.
  noise(out, 0.02, 1.6, 0.004, 4200 + v * 500, { type: 'band', q: 1.2 });
  bell(out, f, 0.5, top ? 1.35 : 1, v);
  partial(out, f * 5.43, 0.2, 0.025);
  partial(out, 210, 0.75, 0.05, { to: 130, glide: 0.04 });
  if (top) bell(out, f * 2, 0.16, 0.6, v + 1, 0.04);
}

/** A great gong or temple drum's worth of partials, none of them in a tidy ratio. */
function gong(out: Float32Array, f: number, amp: number, ring: number, at = 0): void {
  [1, 1.48, 2.09, 2.56, 3.41, 4.27, 5.9].forEach((r, i) => {
    partial(out, f * r, amp / (1 + i * 0.45), ring / (1 + i * 0.35), { at, attack: 0.008 + i * 0.006, to: f * r * 0.985, glide: ring });
    partial(out, f * r * 1.007, (amp * 0.6) / (1 + i * 0.45), ring / (1 + i * 0.4), { at, attack: 0.02, phase: i });
  });
  noise(out, 0.5, amp * 0.6, 0.12, 900, { at, to: 200 });
}
function wood(out: Float32Array, f: number, amp: number, at = 0, tau = 0.03): void {
  partial(out, f, amp, tau, { at, attack: 0.001 });
  partial(out, f * 2.71, amp * 0.4, tau * 0.4, { at, attack: 0.001 });
  noise(out, 0.02, amp * 0.8, 0.004, f * 3, { at, type: 'band', q: 1.5 });
}
/** A skin drum: the pitch drops as the head settles. */
function drum(out: Float32Array, f: number, amp: number, tau: number, at = 0): void {
  partial(out, f * 1.7, amp, tau, { at, to: f, glide: 0.03, attack: 0.001 });
  partial(out, f * 2.9, amp * 0.35, tau * 0.35, { at, to: f * 2.3, glide: 0.03 });
  noise(out, 0.08, amp * 0.9, 0.018, f * 9, { at });
}
/** Staff through air: heavier is lower and longer. */
function whoosh(out: Float32Array, weight: number, at = 0): void {
  const length = 0.14 + weight * 0.2, f = 1500 - weight * 1000;
  noise(out, length, 1, length * 0.3, f * 0.6, { at, type: 'band', q: 1.6, to: f * 1.5, attack: length * 0.45 });
  noise(out, length, 0.5 * weight, length * 0.35, 260, { at, attack: length * 0.4 });
}
function thud(out: Float32Array, weight: number, at = 0): void {
  partial(out, 170 - weight * 50, 1, 0.04 + weight * 0.08, { at, to: 55, glide: 0.05 });
  partial(out, 310 - weight * 60, 0.6, 0.035 + weight * 0.03, { at, to: 170, glide: 0.03 });
  noise(out, 0.1 + weight * 0.1, 1.3, 0.016 + weight * 0.025, 2000 - weight * 800, { at });
}
function boom(out: Float32Array, size: number, at = 0): void {
  partial(out, 90, 1, 0.3 * size, { at, to: 36, glide: 0.2, attack: 0.004 });
  partial(out, 180, 0.55, 0.14 * size, { at, to: 70, glide: 0.08 });
  noise(out, 1.4 * size, 1.8, 0.16 * size, 2600, { at, to: 140, attack: 0.002 });
  noise(out, 0.03, 1.2, 0.006, 3500, { at, type: 'high' });
}
function grains(out: Float32Array, count: number, span: number, amp: number, freq: number, at = 0): void {
  for (let i = 0; i < count; i++) noise(out, 0.02, amp * rand(0.4, 1), 0.004, freq * rand(0.7, 1.4), { at: at + rand(0, span), type: 'band', q: 1.4 });
}
/** Loose iron links knocking together. */
function links(out: Float32Array, count: number, span: number, amp: number, f: number, at = 0): void {
  for (let i = 0; i < count; i++) {
    const t = at + (span * i) / count + rand(0, 0.015), g = f * rand(0.8, 1.25);
    partial(out, g, amp * 0.7, 0.025, { at: t, attack: 0.001 });
    partial(out, g * 2.76, amp * 0.45, 0.012, { at: t, attack: 0.001 });
    noise(out, 0.015, amp * 0.8, 0.003, g * 2.2, { at: t, type: 'band', q: 2 });
  }
}
/** Iron on an anvil: hard, bright and untuned. */
function anvil(out: Float32Array, f: number, amp: number, ring: number, at = 0): void {
  [1, 2.32, 3.87, 5.19].forEach((r, i) => partial(out, f * r, amp / (1 + i * 0.6), ring / (1 + i * 0.5), { at, attack: 0.001, phase: i }));
  noise(out, 0.02, amp * 1.4, 0.004, 3600, { at, type: 'high' });
}
const mono = (seconds: number, draw: (out: Float32Array) => void): Float32Array[] => { const out = buffer(seconds); draw(out); return [out]; };
const make = (level: number, seconds: number, draw: (out: Float32Array, v: number) => void, variants = 3): Recipe =>
  ({ level, variants, render: (v) => mono(seconds, (out) => draw(out, v)) });

const bells = Object.fromEntries(CHAIN.map((d, i) => [`parry${i}`, make(-11.5, i === 5 ? 3.6 : 2.8, (o, v) => chime(o, note(d), v, i === 5), 2)]));

export const RECIPES: Record<string, Recipe> = {
  ...bells,
  // Fury answered: the temple bell underneath the small one.
  deepbell: make(-13.5, 5.5, (o) => { bell(o, note(0), 0.6, 3, 0); partial(o, note(-5), 0.5, 1.6, { attack: 0.006 }); thud(o, 1); }, 1),
  // A plain guard: wood and iron, stopped dead. No partial lives past a twentieth of a second.
  guard: make(-17, 0.22, (o, v) => {
    noise(o, 0.07, 1.6, 0.012, 1500 + v * 150, { type: 'band', q: 0.7 });
    partial(o, 196 + v * 11, 0.9, 0.028); partial(o, 523 + v * 17, 0.5, 0.018); partial(o, 1187, 0.3, 0.01);
    noise(o, 0.1, 1, 0.02, 420);
  }),
  guardbreak: make(-12.5, 0.9, (o) => { wood(o, 180, 1, 0, 0.05); thud(o, 0.8); grains(o, 14, 0.35, 0.9, 2200, 0.03); partial(o, 420, 0.5, 0.25, { to: 90, glide: 0.2 }); }, 2),

  swingLight: make(-27, 0.24, (o) => whoosh(o, 0.15)),
  swingMid: make(-25, 0.34, (o) => whoosh(o, 0.5)),
  swingHeavy: make(-22.5, 0.46, (o) => whoosh(o, 1)),
  hitLight: make(-20, 0.3, (o) => { thud(o, 0.2); wood(o, rand(330, 390), 0.5); }, 4),
  hitHeavy: make(-15, 0.55, (o) => { thud(o, 1); wood(o, rand(200, 240), 0.7, 0, 0.05); grains(o, 5, 0.08, 0.6, 1600, 0.01); }),
  hitWeak: make(-22, 0.2, (o) => { noise(o, 0.04, 1, 0.008, 3800, { type: 'band', q: 2 }); partial(o, 1760, 0.4, 0.035); }),
  hitSoft: make(-25, 0.16, (o) => { noise(o, 0.08, 1, 0.014, 1400); partial(o, 240, 0.7, 0.025, { to: 120 }); }),
  hurt: make(-14, 0.7, (o) => { thud(o, 0.7); noise(o, 0.35, 0.8, 0.08, 700, { to: 150 }); partial(o, 233, 0.4, 0.12, { to: 150, glide: 0.1 }); }),
  hurtBig: make(-12, 1.1, (o) => { boom(o, 0.6); thud(o, 1); partial(o, 196, 0.5, 0.25, { to: 98, glide: 0.2 }); }, 2),

  // A plucked hair and a dry snap.
  needle: make(-27, 0.22, (o, v) => { pluck(o, rand(820, 1180) + v * 90, 1, { decay: 0.12, bright: 0.9, damp: 0.25 }); noise(o, 0.02, 1.2, 0.003, 5200, { type: 'high' }); }, 5),
  lanceFire: make(-12, 1.5, (o) => { boom(o, 0.85); partial(o, 620, 0.35, 0.09, { to: 90, glide: 0.08 }); grains(o, 8, 0.2, 0.5, 2600, 0.02); }, 2),
  threadFire: make(-21, 0.4, (o) => { noise(o, 0.2, 1, 0.06, 700, { type: 'band', q: 3, to: 3600, attack: 0.09 }); noise(o, 0.03, 2, 0.005, 3000, { at: 0.17, type: 'high' }); pluck(o, note(5), 0.5, { at: 0.17, decay: 0.3, bright: 0.8 }); }),
  threadPull: make(-20, 0.5, (o) => { pluck(o, note(0), 1, { decay: 0.45, bright: 0.9, damp: 0.2, bend: 0.3 }); noise(o, 0.3, 0.7, 0.09, 2400, { type: 'band', q: 2, to: 500, attack: 0.04 }); }, 2),
  lanternShot: make(-23, 0.5, (o) => { noise(o, 0.45, 1, 0.14, 420, { type: 'band', q: 1.2, to: 1100, attack: 0.08 }); partial(o, 330, 0.3, 0.12, { to: 262 }); }),
  featherShot: make(-25, 0.24, (o) => { grains(o, 9, 0.12, 1, 3600); noise(o, 0.12, 0.5, 0.04, 2000, { type: 'band', q: 2, to: 4500, attack: 0.03 }); }),
  beadShot: make(-22, 0.25, (o) => { wood(o, rand(620, 700), 1, 0, 0.035); partial(o, 210, 0.5, 0.03); }),
  ringShot: make(-21, 0.8, (o) => { gong(o, 165, 0.6, 0.3); noise(o, 0.5, 0.5, 0.15, 300, { type: 'band', q: 2, to: 900, attack: 0.1 }); }, 2),
  impact: make(-26, 0.25, (o) => { noise(o, 0.12, 1, 0.025, 1800, { to: 400 }); wood(o, rand(250, 420), 0.4); grains(o, 4, 0.08, 0.5, 2500, 0.02); }),
  blast: make(-11, 2.2, (o) => { boom(o, 1.25); grains(o, 22, 0.7, 0.5, 1800, 0.05); }, 2),
  shock: make(-14, 1.2, (o) => { partial(o, 130, 1, 0.22, { to: 48, glide: 0.2, attack: 0.012 }); noise(o, 1.1, 1.3, 0.28, 180, { type: 'band', q: 1, to: 900, attack: 0.08 }); thud(o, 0.6); }, 2),

  // Wind-ups. Each kind has its own shape, so a rhythm can be parried by ear.
  tell_howler: make(-19.5, 0.36, (o) => { for (const at of [0, 0.11]) { partial(o, 520, 1, 0.05, { at, to: 930, glide: 0.04, attack: 0.012 }); partial(o, 1040, 0.3, 0.04, { at, to: 1860, glide: 0.04 }); noise(o, 0.07, 0.4, 0.025, 1500, { at, type: 'band', q: 3, attack: 0.02 }); } }, 2),
  tell_lantern: make(-20, 0.45, (o) => { for (const [at, f] of [[0, note(14)], [0.13, note(17)]] as const) { partial(o, f, 0.7, 0.09, { at, attack: 0.015 }); partial(o, f * 2.76, 0.2, 0.05, { at }); } noise(o, 0.35, 0.5, 0.12, 2800, { type: 'band', q: 1, attack: 0.12 }); }, 2),
  tell_crane: make(-20, 0.4, (o) => { for (let i = 0; i < 6; i++) noise(o, 0.04, 0.5 + i * 0.14, 0.012, 2600 + i * 260, { at: i * 0.052, type: 'band', q: 1.8, attack: 0.008 }); }, 2),
  tell_drummer: make(-17, 0.5, (o) => { wood(o, 310, 0.8); wood(o, 310, 0.9, 0.12); drum(o, 92, 0.8, 0.09, 0.24); }, 2),
  tell_general: make(-18.5, 0.42, (o) => { noise(o, 0.32, 1, 0.12, 2200, { type: 'band', q: 9, to: 5200, attack: 0.07 }); partial(o, 1240, 0.25, 0.11, { to: 1900, glide: 0.1, attack: 0.05 }); partial(o, 1867, 0.18, 0.1, { to: 2800, attack: 0.06 }); }, 2),
  tell_abbot: make(-19, 0.55, (o) => { partial(o, note(15), 1, 0.2, { to: note(12), glide: 0.18, attack: 0.09 }); partial(o, note(15) * 3, 0.12, 0.1, { to: note(12) * 3, attack: 0.09 }); noise(o, 0.5, 0.8, 0.18, 1200, { type: 'band', q: 5, to: 780, attack: 0.1 }); }, 2),
  tell_belleater: make(-16, 0.55, (o) => { for (let i = 0; i < 11; i++) { partial(o, 88 + i, 0.75, 0.025, { at: i * 0.038 }); noise(o, 0.035, 0.9, 0.012, 420 + i * 25, { at: i * 0.038, type: 'band', q: 2 }); } grains(o, 8, 0.3, 0.4, 2900); }, 2),
  // Shield rim dragged, then a chain settles.
  tell_warden: make(-18.5, 0.5, (o) => { noise(o, 0.26, 1, 0.12, 700, { type: 'band', q: 6, to: 1500, attack: 0.1 }); partial(o, 196, 0.5, 0.1, { at: 0.02, to: 247, attack: 0.05 }); links(o, 4, 0.14, 0.8, 1500, 0.26); }, 2),
  // A short growl and a snap of teeth.
  tell_hound: make(-19, 0.4, (o) => { for (let i = 0; i < 12; i++) { partial(o, 92 + i * 5, 0.8, 0.014, { at: i * 0.02 }); noise(o, 0.02, 0.8, 0.008, 380 + i * 30, { at: i * 0.02, type: 'band', q: 2 }); } wood(o, 1250, 1, 0.28, 0.014); wood(o, 1500, 0.8, 0.31, 0.012); }, 2),
  // The bow creaks as it's drawn, higher and tighter.
  tell_archer: make(-20, 0.55, (o) => { for (let i = 0; i < 9; i++) wood(o, 420 + i * 70, 0.3 + i * 0.07, i * i * 0.0048, 0.009); partial(o, 392, 0.35, 0.2, { to: 784, glide: 0.3, attack: 0.28 }); }, 2),
  // Old timber and the lantern swinging on its hook.
  tell_oarsman: make(-17.5, 0.6, (o) => { partial(o, 78, 1, 0.16, { to: 116, glide: 0.25, attack: 0.1 }); noise(o, 0.45, 0.9, 0.2, 240, { type: 'band', q: 5, to: 430, attack: 0.2 }); partial(o, 1318, 0.2, 0.1, { at: 0.3 }); partial(o, 1975, 0.12, 0.07, { at: 0.3 }); wood(o, 150, 0.7, 0.36, 0.05); }, 2),
  tell_gaoler: make(-16.5, 0.65, (o) => { links(o, 9, 0.38, 0.8, 900); partial(o, 73.4, 1, 0.2, { attack: 0.12 }); partial(o, 146.8 * 1.47, 0.35, 0.18, { at: 0.2 }); noise(o, 0.4, 0.6, 0.15, 320, { at: 0.15, type: 'band', q: 2, to: 800, attack: 0.15 }); }, 2),
  // Two taps to find the anvil.
  tell_smith: make(-17, 0.55, (o) => { anvil(o, 587, 0.55, 0.09); anvil(o, 587, 0.9, 0.16, 0.16); partial(o, 98, 0.6, 0.12, { at: 0.16 }); noise(o, 0.3, 0.4, 0.1, 1400, { at: 0.18, type: 'band', q: 1, attack: 0.04 }); }, 2),
  // Marble blades drawn across each other: glassy and quick.
  tell_huntress: make(-19, 0.42, (o) => { noise(o, 0.2, 1, 0.07, 3200, { type: 'band', q: 10, to: 7000, attack: 0.05 }); for (const [at, d] of [[0.02, 20], [0.11, 23]] as const) { partial(o, note(d), 0.6, 0.11, { at }); partial(o, note(d) * 2.76, 0.18, 0.05, { at }); } }, 2),

  // Seen you. One voice each.
  notice_warden: make(-22, 0.6, (o) => { noise(o, 0.3, 0.8, 0.1, 500, { type: 'band', q: 4, to: 340, attack: 0.05 }); partial(o, 147, 0.8, 0.15, { to: 196, attack: 0.05 }); links(o, 5, 0.25, 0.5, 1300, 0.2); }, 2),
  notice_hound: make(-21, 0.8, (o) => { for (let i = 0; i < 24; i++) { partial(o, 80 + (i % 5) * 7 + i, 0.7, 0.02, { at: i * 0.024 }); noise(o, 0.03, 0.5 + i * 0.02, 0.012, 300 + i * 20, { at: i * 0.024, type: 'band', q: 1.6 }); } links(o, 3, 0.2, 0.3, 2100, 0.5); }, 2),
  notice_archer: make(-23, 0.8, (o) => { grains(o, 14, 0.25, 0.9, 1700); wood(o, 230, 0.7, 0.02, 0.05); pluck(o, note(7), 0.8, { at: 0.28, decay: 0.5, bright: 0.8 }); }, 2),
  notice_oarsman: make(-21, 1.2, (o) => { partial(o, 98, 1, 0.4, { to: 73.4, glide: 0.6, attack: 0.2 }); noise(o, 1, 0.6, 0.35, 380, { type: 'band', q: 4, to: 220, attack: 0.3 }); partial(o, 1318, 0.14, 0.25, { at: 0.5 }); }, 2),
  notice_gaoler: make(-19, 1.3, (o) => { links(o, 14, 0.9, 0.6, 750); partial(o, 65, 1, 0.45, { to: 55, attack: 0.25 }); noise(o, 1.1, 0.8, 0.4, 260, { type: 'band', q: 3, attack: 0.3 }); }, 1),
  notice_smith: make(-19, 1.3, (o) => { noise(o, 0.7, 1, 0.3, 200, { type: 'band', q: 1.2, to: 900, attack: 0.3 }); anvil(o, 392, 0.8, 0.3, 0.45); anvil(o, 392, 0.8, 0.3, 0.72); }, 1),
  notice_huntress: make(-20, 1.1, (o) => { [15, 18, 20].forEach((d, i) => pluck(o, note(d), 0.7, { at: i * 0.09, decay: 0.8, bright: 0.9 })); noise(o, 0.5, 0.4, 0.16, 4200, { type: 'band', q: 6, attack: 0.15 }); }, 1),

  // Nothing else in the game rises backwards like this: a red strike is coming.
  fury: {
    level: -15,
    render: () => mono(0.6, (o) => {
      const struck = buffer(0.6);
      gong(struck, 233, 1, 0.3);
      noise(struck, 0.55, 0.5, 0.2, 3000, { type: 'band', q: 1 });
      // Read the struck gong back to front, faster and faster, so it climbs as it swells.
      let p = struck.length - 1;
      for (let i = 0; i < o.length && p >= 0; i++) { o[i] = struck[Math.floor(p)]!; p -= 0.8 + 0.7 * (i / o.length); }
    }),
  },

  // Posture broken: something cracks, then a low bell is struck and choked.
  reel: make(-12, 1.1, (o) => {
    noise(o, 0.04, 2.6, 0.007, 3200, { type: 'high' });
    wood(o, 170, 1, 0, 0.07);
    grains(o, 14, 0.09, 1.2, 2100, 0.005);
    for (const [r, a] of [[0.5, 0.9], [1, 1], [1.19, 0.7], [2, 0.45], [2.67, 0.2]] as const) partial(o, note(0) * r, a, 0.3, { at: 0.09, attack: 0.001, to: note(0) * r * 0.93, glide: 0.4 });
    noise(o, 0.25, 0.7, 0.05, 500, { at: 0.09 });
    // The hand on the bronze.
    for (let i = Math.floor(0.55 * RATE); i < o.length; i++) o[i]! *= Math.exp(-(i / RATE - 0.55) * 11);
  }, 2),
  // Weight arriving: knee, then the whole body, then dust.
  topple: make(-12.5, 1.4, (o) => { thud(o, 0.6); boom(o, 0.55, 0.14); drum(o, 52, 1, 0.24, 0.14); noise(o, 0.9, 0.8, 0.24, 800, { at: 0.16, to: 150 }); grains(o, 14, 0.45, 0.45, 1400, 0.18); links(o, 4, 0.2, 0.2, 1100, 0.2); }, 2),

  // A tower shield turns a blow: dull hide-and-bronze, no ring at all to mistake for a parry.
  block: make(-17, 0.3, (o, v) => { noise(o, 0.05, 1.8, 0.008, 900 + v * 90, { type: 'band', q: 1.4 }); partial(o, 142 + v * 9, 1, 0.05, { to: 110 }); partial(o, 371, 0.55, 0.03); partial(o, 938 + v * 23, 0.45, 0.022); noise(o, 0.2, 0.5, 0.05, 2400, { at: 0.02, type: 'band', q: 7, to: 1300 }); }),
  peal: make(-14, 2.4, (o) => { bell(o, note(5), 0.45, 1, 0); bell(o, note(10), 0.3, 0.8, 1, 0.07); bell(o, note(13), 0.22, 0.6, 2, 0.14); noise(o, 0.7, 0.9, 0.2, 600, { type: 'band', q: 1, to: 3200, attack: 0.08 }); thud(o, 0.6); }, 1),
  secondwind: make(-15, 2.2, (o) => { thud(o, 0.4); thud(o, 0.5, 0.26); noise(o, 1.1, 0.9, 0.35, 500, { at: 0.45, type: 'band', q: 1.6, to: 2600, attack: 0.45 }); [5, 10, 13].forEach((d, i) => pluck(o, note(d), 0.6, { at: 0.5 + i * 0.12, decay: 1.4, bright: 0.4 })); partial(o, note(0), 0.4, 0.5, { at: 0.45, to: note(5), attack: 0.3 }); }, 1),

  // Shots.
  arrowShot: make(-21, 0.4, (o) => { pluck(o, note(2), 1, { decay: 0.18, bright: 0.9, damp: 0.3, bend: 0.08 }); wood(o, 300, 0.5); noise(o, 0.3, 0.9, 0.08, 3800, { at: 0.03, type: 'band', q: 3, to: 1400, attack: 0.04 }); }, 3),
  hookShot: make(-19, 0.8, (o) => { noise(o, 0.6, 1, 0.22, 240, { type: 'band', q: 1.5, to: 900, attack: 0.18 }); links(o, 12, 0.55, 0.8, 1000, 0.05); partial(o, 98, 0.5, 0.15, { to: 70 }); }, 2),
  slagShot: make(-20, 0.7, (o) => { partial(o, 120, 1, 0.09, { to: 320, glide: 0.08, attack: 0.02 }); noise(o, 0.55, 1, 0.18, 800, { type: 'band', q: 1, to: 300, attack: 0.05 }); grains(o, 14, 0.45, 0.5, 2800, 0.05); }, 2),
  wheelThrow: make(-19, 0.75, (o) => { for (let i = 0; i < 6; i++) noise(o, 0.08, 1 - i * 0.11, 0.03, 900, { at: i * 0.095, type: 'band', q: 2.5, to: 2000, attack: 0.03 }); partial(o, 523, 0.3, 0.25); partial(o, 527, 0.3, 0.25); }, 2),
  wheelCatch: make(-20, 0.3, (o) => { wood(o, 250, 1, 0, 0.03); partial(o, 523, 0.6, 0.05); partial(o, 1244, 0.35, 0.03); noise(o, 0.03, 1.2, 0.005, 2400, { type: 'band' }); }, 2),
  arrowHit: make(-24, 0.3, (o) => { wood(o, 210, 1, 0, 0.04); partial(o, 92, 0.5, 0.05, { at: 0.02 }); noise(o, 0.15, 0.3, 0.05, 1800, { at: 0.02, type: 'band', q: 8 }); }, 2),
  hookHit: make(-19, 0.6, (o) => { thud(o, 0.8); links(o, 7, 0.25, 0.7, 950, 0.02); }, 2),
  slagHit: make(-19, 0.8, (o) => { thud(o, 0.5); noise(o, 0.7, 1, 0.2, 3000, { to: 500 }); grains(o, 20, 0.5, 0.6, 2600, 0.03); }, 2),

  // Spirits of the new three: each swells until the sim lands it. The blow's own blast is the sim's to sound.
  spirit_gaoler: make(-14.5, 1.6, (o) => { links(o, 12, 0.34, 0.7, 850); noise(o, 0.4, 1, 0.3, 200, { type: 'band', q: 1.4, to: 1500, attack: 0.32 }); gong(o, 73.4, 0.7, 0.7, 0.35); links(o, 10, 0.3, 0.9, 1100, 0.35); }, 1),
  spirit_smith: make(-14, 1.8, (o) => { noise(o, 0.46, 1, 0.3, 400, { type: 'band', q: 1.2, to: 2400, attack: 0.42 }); anvil(o, 294, 1, 0.5, 0.45); grains(o, 24, 0.8, 0.45, 2500, 0.55); }, 1),
  // A hunting call over the seven arrows, which twang for themselves.
  spirit_huntress: make(-16.5, 1.4, (o) => { gong(o, 196, 0.2, 0.5); [12, 15, 17].forEach((d, i) => pluck(o, note(d), 0.7, { at: i * 0.07, decay: 1, bright: 0.95 })); noise(o, 0.7, 0.4, 0.25, 4200, { type: 'band', q: 7, attack: 0.2 }); }, 1),

  fatalBlow: make(-10.5, 3.5, (o) => { boom(o, 1.5); drum(o, 55, 1, 0.45); gong(o, 73.4, 0.6, 1.4); noise(o, 0.1, 2, 0.02, 3000, { type: 'band', q: 0.6 }); grains(o, 18, 0.25, 0.7, 2100); }, 1),
  still: make(-16, 0.5, (o) => wood(o, note(10), 1, 0, 0.07), 1),
  hush: make(-33, 3, (o) => { partial(o, note(20), 1, 1.1, { attack: 0.35 }); partial(o, note(20) + 2.5, 0.8, 1, { attack: 0.5 }); }, 1),
  stretch: make(-19, 1.3, (o) => {
    noise(o, 0.5, 1, 0.2, 700, { type: 'band', q: 1.4, to: 2400, attack: 0.16 });
    noise(o, 0.9, 0.6, 0.3, 1900, { at: 0.3, type: 'band', q: 2, to: 300, attack: 0.15 });
    partial(o, note(10), 0.35, 0.4, { to: note(5), glide: 0.4, attack: 0.08 });
  }, 2),
  dodge: make(-25, 0.32, (o) => { noise(o, 0.28, 1, 0.08, 600, { type: 'band', q: 1, to: 1600, attack: 0.07 }); grains(o, 5, 0.18, 0.4, 2000, 0.05); }),
  drink: make(-21, 1.1, (o) => { for (const [at, f] of [[0.1, 300], [0.36, 340], [0.62, 390]] as const) { partial(o, f, 1, 0.045, { at, to: f * 1.8, glide: 0.05, attack: 0.01 }); noise(o, 0.07, 0.4, 0.02, 700, { at }); } noise(o, 0.35, 0.35, 0.1, 1400, { at: 0.72, type: 'band', q: 1, attack: 0.1 }); }, 2),
  empty: make(-27, 0.25, (o) => { wood(o, 150, 1); wood(o, 126, 0.8, 0.09); }, 1),
  tick: make(-31, 0.08, (o) => wood(o, 900, 1, 0, 0.012), 2),
  // The beat before a blow lands: one dry clack, unlike any tell.
  cue: make(-22, 0.1, (o) => { wood(o, 1500, 1, 0, 0.016); noise(o, 0.02, 0.5, 0.004, 3800, { type: 'band', q: 2 }); }, 2),
  tool: make(-26, 0.2, (o) => { wood(o, 420, 0.8); wood(o, 640, 0.7, 0.06); }, 1),
  ready: make(-23, 0.45, (o) => { wood(o, note(17), 0.7, 0, 0.09); partial(o, note(17) * 2.01, 0.3, 0.1); }, 1),
  focus: make(-24, 0.7, (o) => { partial(o, note(5), 0.8, 0.22, { to: note(10), glide: 0.15, attack: 0.08 }); noise(o, 0.5, 0.4, 0.16, 500, { type: 'band', q: 2, to: 2500, attack: 0.15 }); }, 1),
  notice: make(-22, 0.5, (o) => { partial(o, 185, 1, 0.12, { to: 277, glide: 0.1, attack: 0.05 }); noise(o, 0.35, 0.7, 0.1, 900, { type: 'band', q: 3, attack: 0.06 }); }),
  // A foe comes apart: ash and breath going up.
  kill: make(-19, 1.3, (o) => { thud(o, 0.3); noise(o, 1.1, 0.9, 0.35, 600, { type: 'band', q: 1.5, to: 3400, attack: 0.15 }); grains(o, 16, 0.8, 0.35, 3200, 0.1); partial(o, note(10), 0.3, 0.35, { to: note(12), attack: 0.2 }); }, 2),
  bossdown: make(-12, 6, (o) => { gong(o, 73.4, 1, 2.4); boom(o, 1.2); noise(o, 4, 0.5, 1.2, 500, { at: 0.3, type: 'band', q: 1.4, to: 3000, attack: 1 }); }, 1),
  gong: make(-15, 4.5, (o) => gong(o, 98, 1, 1.6), 1),
  gateShut: make(-16, 1.4, (o) => { thud(o, 1); noise(o, 0.9, 1, 0.25, 320, { to: 120, attack: 0.02 }); wood(o, 110, 0.6, 0.02, 0.12); }, 1),
  gateOpen: make(-20, 1.8, (o) => { noise(o, 1.7, 1, 0.8, 260, { type: 'band', q: 1.5, to: 420, attack: 0.3 }); grains(o, 40, 1.4, 0.25, 700, 0.1); }, 1),
  shrine: make(-18, 3.2, (o) => { [5, 8, 10, 12].forEach((d, i) => pluck(o, note(d), 0.7, { at: i * 0.17, decay: 2.6, bright: 0.35 })); wood(o, note(5), 0.5); noise(o, 1.6, 0.25, 0.5, 700, { attack: 0.4 }); }, 1),
  shrineRest: make(-22, 2.4, (o) => { pluck(o, note(5), 1, { decay: 2, bright: 0.3 }); pluck(o, note(8), 0.7, { at: 0.25, decay: 2, bright: 0.3 }); }, 1),
  pickup: make(-19, 1.6, (o) => [10, 12, 13, 15].forEach((d, i) => pluck(o, note(d), 0.8, { at: i * 0.075, decay: 1.1, bright: 0.6 })), 1),
  spiritgain: make(-17, 3.5, (o) => { [0, 5, 8, 10, 13].forEach((d, i) => pluck(o, note(d), 0.7, { at: i * 0.14, decay: 3, bright: 0.4 })); gong(o, 147, 0.2, 1.4); }, 1),
  spirit: make(-14, 1.8, (o) => { gong(o, 147, 0.7, 0.7); noise(o, 0.9, 1, 0.3, 300, { type: 'band', q: 1.3, to: 2600, attack: 0.25 }); partial(o, note(0), 0.6, 0.5, { to: note(5), attack: 0.1 }); }, 1),
  embers: make(-28, 0.45, (o) => { grains(o, 7, 0.2, 0.8, 4200); partial(o, note(rand(0, 1) > 0.5 ? 20 : 22), 0.5, 0.08, { attack: 0.01 }); }, 3),
  embersBack: make(-19, 1.6, (o) => { [10, 13, 15, 18].forEach((d, i) => pluck(o, note(d), 0.7, { at: i * 0.06, decay: 1 })); grains(o, 24, 0.9, 0.35, 3800); }, 1),

  // Footsteps by ground.
  step_grove: make(-37, 0.18, (o) => { noise(o, 0.12, 1, 0.03, 1100, { to: 500, attack: 0.006 }); grains(o, 3, 0.07, 0.5, 2600, 0.01); partial(o, rand(280, 420), 0.35, 0.02, { to: 700 }); }, 4),
  step_stairs: make(-37, 0.18, (o) => { grains(o, 14, 0.09, 0.8, 1900); noise(o, 0.1, 0.5, 0.03, 700); }, 4),
  step_temple: make(-38, 0.18, (o) => { noise(o, 0.13, 1, 0.032, 480, { attack: 0.006 }); partial(o, 160, 0.4, 0.02); }, 4),
  step_lake: make(-37, 0.14, (o) => { wood(o, rand(290, 340), 0.6, 0, 0.012); noise(o, 0.05, 0.8, 0.012, 2200, { type: 'band' }); }, 4),

  // Death: the music goes, and a bell is struck that will not ring.
  deadbell: make(-15, 1.8, (o) => {
    noise(o, 0.03, 1.4, 0.006, 1800, { type: 'band' });
    for (const [r, a] of [[0.5, 0.8], [1, 0.9], [1.14, 0.7], [1.93, 0.6], [2.71, 0.3]] as const) partial(o, note(0) * r, a, 0.07 + 0.03 * r, { to: note(0) * r * 0.92, glide: 0.1 });
    thud(o, 0.9);
    noise(o, 1.2, 0.3, 0.4, 240, { at: 0.2, attack: 0.3 });
  }, 1),
  // The great bell. Stereo, two slightly different strikes, so it surrounds.
  greatbell: {
    level: -8,
    render: () => [0, 1].map((side) => {
      const o = buffer(15), f = note(0);
      bell(o, f, 0.55, 6.5, side * 2);
      bell(o, f / 2, 0.45, 5, side + 1);
      partial(o, f / 4, 0.3, 5, { attack: 0.05 });
      // Upper partials held up, so a phone speaker still hears it ringing.
      for (const [r, a, tau] of [[2, 0.35, 4.5], [3.01, 0.18, 2.8], [4.17, 0.1, 1.8]] as const) partial(o, f * r + side * 0.7, a, tau, { attack: 0.01 });
      boom(o, 1.1);
      noise(o, 0.05, 1.5, 0.01, 2600, { type: 'band' });
      return o;
    }),
  },

  // Music instruments that are cheaper as samples than as live nodes.
  m_dum: make(-20, 0.5, (o) => drum(o, 82, 1, 0.11), 2),
  m_tek: make(-28, 0.18, (o) => { noise(o, 0.07, 1, 0.012, 1900, { type: 'band', q: 1.2 }); partial(o, 390, 0.4, 0.02); }, 3),
  m_taiko: make(-16.5, 1.2, (o) => { drum(o, 58, 1, 0.24); drum(o, 117, 0.45, 0.12); }, 2),
  m_wood: make(-27, 0.2, (o) => wood(o, 760, 1, 0, 0.025), 2),
  m_block: make(-24, 0.4, (o) => wood(o, note(8), 1, 0, 0.07), 2),
  m_gong: make(-21, 5, (o) => gong(o, note(-2), 1, 2), 1),
  m_anvil: make(-23, 0.45, (o) => anvil(o, 523, 1, 0.12), 2),
  m_chain: make(-27, 0.3, (o) => links(o, 4, 0.1, 1, 1200), 3),
  m_clash: make(-26, 1.2, (o) => { noise(o, 1.1, 1, 0.3, 3800, { type: 'band', q: 1.1 }); gong(o, 392, 0.2, 0.35); }, 1),
  chain: make(-34, 0.9, (o) => { for (let i = 0; i < 5; i++) partial(o, rand(1300, 2600), 0.7, 0.05, { at: i * rand(0.05, 0.1), attack: 0.001 }); grains(o, 7, 0.4, 0.5, 3200); }, 3),
  crackle: make(-34, 0.6, (o) => { grains(o, 12, 0.45, 1, 2600); noise(o, 0.3, 0.5, 0.08, 300, { attack: 0.03 }); }, 4),
  moan: make(-35, 2.2, (o) => { partial(o, rand(150, 190), 1, 0.7, { to: rand(105, 125), glide: 0.8, attack: 0.5 }); noise(o, 1.8, 0.4, 0.5, 420, { type: 'band', q: 3, to: 240, attack: 0.5 }); }, 3),
};

/** A short, bright lyre string, one per degree, made as the music asks for it. */
export function stringRecipe(degree: number): Recipe {
  return make(-24, 3.4, (o) => {
    const f = note(degree);
    pluck(o, f, 1, { decay: 1.1, bright: 0.8, damp: 0.3, bend: 0.012 });
    partial(o, f, 0.12, 0.5, { attack: 0.004 });
  }, 2);
}

export function render(name: string, variant: number): Float32Array[] {
  if (!known(name)) return [buffer(0.01)];
  const recipe = name.startsWith('s_') ? stringRecipe(Number(name.slice(2))) : RECIPES[name]!;
  const channels = recipe.render(variant);
  const seconds = channels[0]!.length / RATE;
  return finish(channels, recipe.level, name === 'greatbell' || name === 'fatalBlow' ? 0.85 : 0.75, name === 'greatbell' ? 5 : Math.min(0.8, seconds * 0.18));
}
/** Whether there's a recipe for it. */
export const known = (name: string): boolean => /^s_-?\d+$/.test(name) || Object.prototype.hasOwnProperty.call(RECIPES, name);
export const variants = (name: string): number => (name.startsWith('s_') ? 2 : (RECIPES[name]?.variants ?? 1));
