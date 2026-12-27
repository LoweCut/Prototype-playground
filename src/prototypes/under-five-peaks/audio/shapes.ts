/** The struck, scraped and blown things every sound is built from. Bodies sit at 150-400 Hz so phone speakers keep the weight. */
import { buffer, noise, partial, rand } from './dsp';

type Out = Float32Array;
export interface Recipe { /** loudest 100 ms in dBFS: these numbers are the mix */ level: number; variants: number; seconds: number; draw: (out: Out, v: number) => void }
export const make = (level: number, seconds: number, draw: Recipe['draw'], variants = 3): Recipe => ({ level, seconds, draw, variants });

/** Cast bronze, struck. Pairs a few hertz apart are what makes it shimmer. */
const BELL: readonly (readonly [ratio: number, amp: number, tau: number])[] = [[0.5, 0.45, 1.5], [1, 0.9, 1], [1.2, 0.45, 0.8], [1.5, 0.25, 0.5], [2, 0.9, 0.75], [2.52, 0.28, 0.35], [3.01, 0.22, 0.25], [4.17, 0.18, 0.15], [5.43, 0.13, 0.08]];
export function bell(out: Out, f: number, amp: number, ring: number, at = 0, v = 0): void {
  BELL.forEach(([r, a, tau], i) => {
    partial(out, f * r, amp * a * 0.62, tau * ring, { at, attack: 0.001, phase: i + v });
    partial(out, f * r + 0.6 + ((i * 7 + v * 3) % 5) * 0.5, amp * a * 0.38, tau * ring * 0.85, { at, attack: 0.001, phase: i * 2.3 });
  });
}
/** A small brass bowl or a hung stone chime: few, wide partials. */
export function bowl(out: Out, f: number, amp: number, ring: number, at = 0): void {
  for (const [r, a, tau] of [[1, 1, 1], [2.76, 0.4, 0.45], [5.4, 0.16, 0.16]] as const) {
    partial(out, f * r, amp * a * 0.6, tau * ring, { at, attack: 0.002 }); partial(out, f * r * 1.0016 + 0.7, amp * a * 0.4, tau * ring, { at, attack: 0.002, phase: 1 });
  }
}
/** Great gong: nothing in a tidy ratio, and the pitch sags. */
export function gong(out: Out, f: number, amp: number, ring: number, at = 0): void {
  [1, 1.48, 2.09, 2.56, 3.41, 4.27, 5.9].forEach((r, i) => {
    partial(out, f * r, amp / (1 + i * 0.45), ring / (1 + i * 0.35), { at, attack: 0.008 + i * 0.006, to: f * r * 0.985, glide: ring });
    partial(out, f * r * 1.007, (amp * 0.6) / (1 + i * 0.45), ring / (1 + i * 0.4), { at, attack: 0.02, phase: i });
  });
  noise(out, 0.5, amp * 0.6, 0.12, 900, { at, to: 200 });
}
export function wood(out: Out, f: number, amp: number, at = 0, tau = 0.03): void {
  partial(out, f, amp, tau, { at, attack: 0.001 }); partial(out, f * 2.71, amp * 0.4, tau * 0.4, { at, attack: 0.001 });
  noise(out, 0.02, amp * 0.8, 0.004, f * 3, { at, type: 'band', q: 1.5 });
}
/** Muyu, the wooden fish: hollow, with a little drop. */
export function fish(out: Out, f: number, amp: number, at = 0, tau = 0.06): void {
  partial(out, f * 1.06, amp, tau, { at, to: f, glide: 0.012, attack: 0.001 }); partial(out, f * 1.52, amp * 0.3, tau * 0.5, { at, attack: 0.001 });
  noise(out, 0.012, amp * 0.5, 0.003, f * 4, { at, type: 'band', q: 1 });
}
export function drum(out: Out, f: number, amp: number, tau: number, at = 0): void {
  partial(out, f * 1.7, amp, tau, { at, to: f, glide: 0.03, attack: 0.001 }); partial(out, f * 2.9, amp * 0.4, tau * 0.4, { at, to: f * 2.3, glide: 0.03 });
  noise(out, 0.08, amp * 0.9, 0.018, f * 9, { at });
}
/** Air pushed aside: heavier is lower and longer. */
export function whoosh(out: Out, weight: number, at = 0, amp = 1): void {
  const length = 0.13 + weight * 0.22, f = 1450 - weight * 1000;
  noise(out, length, amp, length * 0.3, f * 0.6, { at, type: 'band', q: 1.6, to: f * 1.5, attack: length * 0.45 });
  noise(out, length, amp * 0.6 * weight, length * 0.35, 280, { at, attack: length * 0.4 });
}
export function thud(out: Out, weight: number, at = 0, amp = 1): void {
  partial(out, 220 - weight * 60, amp, 0.04 + weight * 0.07, { at, to: 80 - weight * 20, glide: 0.05 });
  partial(out, 350 - weight * 70, amp * 0.65, 0.035 + weight * 0.03, { at, to: 190, glide: 0.03 });
  noise(out, 0.1 + weight * 0.1, amp * 1.2, 0.016 + weight * 0.025, 1900 - weight * 800, { at });
}
export function boom(out: Out, size: number, at = 0, amp = 1): void {
  partial(out, 105, amp, 0.28 * size, { at, to: 42, glide: 0.2, attack: 0.004 }); partial(out, 230, amp * 0.6, 0.14 * size, { at, to: 90, glide: 0.08 });
  noise(out, 1.4 * size, amp * 1.7, 0.16 * size, 2400, { at, to: 140, attack: 0.002 });
}
/** Bits falling, skittering, crackling. */
export function grains(out: Out, count: number, span: number, amp: number, freq: number, at = 0, q = 1.4): void {
  for (let i = 0; i < count; i++) noise(out, 0.02, amp * rand(0.35, 1) * (1 - (0.5 * i) / count), 0.004, freq * rand(0.7, 1.4), { at: at + (span * i) / count + rand(0, span / count), type: 'band', q });
}
/** Metal on something that won't ring for long. */
export function ting(out: Out, f: number, amp: number, tau: number, at = 0): void {
  for (const [r, a, t] of [[1, 1, 1], [1.58, 0.6, 0.7], [2.24, 0.5, 0.5], [3.4, 0.35, 0.3], [4.9, 0.2, 0.18]] as const) partial(out, f * r, amp * a, tau * t, { at, attack: 0.0008, phase: r });
}
/** Dry fibres giving way, slower then faster. */
export function creak(out: Out, f: number, amp: number, length: number, at = 0): void {
  let t = 0;
  while (t < length) {
    const k = t / length;
    partial(out, f * (0.85 + k * 0.4 + rand(0, 0.08)), amp * Math.sin(Math.PI * Math.min(0.95, k + 0.1)), 0.009, { at: at + t, attack: 0.001 });
    noise(out, 0.012, amp * 0.5, 0.003, f * 4, { at: at + t, type: 'band', q: 2 });
    t += rand(0.012, 0.022) * (1.5 - k * 0.7);
  }
}
export const blank = (r: Recipe): Out => buffer(r.seconds);
