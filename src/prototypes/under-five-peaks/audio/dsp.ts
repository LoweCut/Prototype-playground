/** Sample-level synthesis into Float32Arrays, so every sound has exact envelopes and can be measured. No WebAudio here: it also runs in a worker. */

export const RATE = 32000;
export const buffer = (seconds: number): Float32Array => new Float32Array(Math.ceil(seconds * RATE));
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const db = (d: number): number => 10 ** (d / 20);
type Out = Float32Array;

export interface Partial { at?: number; attack?: number; /** end frequency, reached exponentially */ to?: number; /** glide time constant */ glide?: number; phase?: number }
/** A decaying sine. `tau` is the time to fall to 1/e. */
export function partial(out: Out, freq: number, amp: number, tau: number, o: Partial = {}): void {
  if (freq >= RATE * 0.45) return;
  const start = Math.floor((o.at ?? 0) * RATE), attack = Math.max(1, (o.attack ?? 0.002) * RATE);
  const end = Math.min(out.length, start + Math.ceil(tau * 7 * RATE + attack));
  const fall = Math.exp(-1 / (tau * RATE)), pull = o.to ? 1 - Math.exp(-1 / ((o.glide ?? tau) * RATE)) : 0;
  if (!o.to) {
    // A steady tone is a turning phasor: several times cheaper than a sine a sample, which long bells need.
    const w = (2 * Math.PI * freq) / RATE, c = Math.cos(w) * fall, d = Math.sin(w) * fall;
    let x = Math.cos(o.phase ?? 0) * amp, y = Math.sin(o.phase ?? 0) * amp;
    for (let i = start, n = 0; i < end; i++, n++) {
      out[i]! += n < attack ? (y * n) / attack : y;
      const t = x * c - y * d; y = x * d + y * c; x = t;
    }
    return;
  }
  let env = amp, phase = o.phase ?? 0, f = freq;
  for (let i = start, n = 0; i < end; i++, n++) {
    out[i]! += Math.sin(phase) * env * Math.min(1, n / attack);
    phase += (2 * Math.PI * f) / RATE; f += (o.to - f) * pull; env *= fall;
  }
}

export interface Noise { at?: number; attack?: number; type?: 'low' | 'band' | 'high'; to?: number; q?: number; /** hold before the decay */ hold?: number }
/** Filtered noise with a decaying envelope; the cutoff can sweep from `freq` to `to` over the sound. */
export function noise(out: Out, length: number, amp: number, tau: number, freq: number, o: Noise = {}): void {
  const start = Math.floor((o.at ?? 0) * RATE), n = Math.min(out.length - start, Math.floor(length * RATE));
  const attack = Math.max(1, (o.attack ?? 0.001) * RATE), hold = (o.hold ?? 0) * RATE, k = 1 / (o.q ?? 0.8), fall = Math.exp(-1 / (tau * RATE));
  let env = amp, a = 0, b = 0, g = 0;
  for (let i = 0; i < n; i++) {
    if (!(i & 31)) g = Math.tan((Math.PI * Math.min(o.to ? freq * (o.to / freq) ** (i / n) : freq, RATE * 0.45)) / RATE);
    // State variable filter: stable while the cutoff moves.
    const x = Math.random() * 2 - 1, hi = (x - (k + g) * a - b) / (1 + g * (g + k)), band = g * hi + a, low = g * band + b;
    a = g * hi + band; b = g * band + low;
    out[start + i]! += (o.type === 'high' ? hi : o.type === 'band' ? band * k : low) * env * Math.min(1, i / attack) * Math.min(1, (n - i) / 160);
    if (i > hold + attack) env *= fall;
  }
}

/** Karplus-Strong: a plucked silk string. `damp` 0-1 is how quickly the brightness dies. `slide`: a finger moves along the string to this ratio. */
export function pluck(out: Out, freq: number, amp: number, o: { at?: number; decay?: number; damp?: number; bright?: number; bend?: number; slide?: number; slideAt?: number; vib?: number } = {}): void {
  const period = RATE / freq, size = Math.ceil(period * 1.5) + 6, line = new Float32Array(size), bright = o.bright ?? 0.5;
  let prev = 0, mean = 0;
  const fill = Math.ceil(period) + 1;
  for (let i = 0; i < fill; i++) { prev += (Math.random() * 2 - 1 - prev) * bright; line[i] = prev; mean += prev / fill; }
  for (let i = 0; i < fill; i++) line[i]! -= mean;
  const start = Math.floor((o.at ?? 0) * RATE), damp = o.damp ?? 0.5, loss = 0.001 ** (1 / ((o.decay ?? 2) * freq)), slide = o.slide ?? 1, slideAt = (o.slideAt ?? 0.25) * RATE;
  let w = fill, last = 0;
  for (let i = start, n = 0; i < out.length; i++, n++) {
    const s = n > slideAt ? 1 + (1 / slide - 1) * (1 - Math.exp(-(n - slideAt) / (RATE * 0.05))) : 1;
    const vib = o.vib ? 1 + o.vib * Math.sin((n / RATE) * 33) * Math.min(1, n / (RATE * 0.5)) : 1;
    const d = period * s * vib * (1 + (o.bend ?? 0) * Math.exp(-n / (RATE * 0.09))) - damp * 0.5;
    const r = (w - d + size * 2) % size, j = Math.floor(r), frac = r - j, x = line[j]! * (1 - frac) + line[(j + 1) % size]! * frac;
    const y = (x * (1 - damp * 0.5) + last * damp * 0.5) * loss;
    last = x; line[w] = y; w = (w + 1) % size;
    out[i]! += y * amp;
  }
}

/** An end-blown bamboo flute: nearly a sine, breath round it, a scoop into the note and a late shake. */
export function flute(out: Out, freq: number, amp: number, length: number, o: { at?: number; breath?: number; vib?: number; scoop?: number; fall?: number } = {}): void {
  const start = Math.floor((o.at ?? 0) * RATE), n = Math.min(out.length - start, Math.floor(length * RATE)), breath = o.breath ?? 0.3;
  const g = Math.tan((Math.PI * Math.min(freq * 1.5, 9000)) / RATE), k = 0.35;
  let phase = 0, a = 0, b = 0, drift = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, env = Math.min(1, t / 0.09) * Math.min(1, (length - t) / Math.min(0.35, length * 0.5));
    if (!(i & 255)) drift += (rand(-1, 1) - drift) * 0.1;
    const vib = Math.sin(t * 31 + drift) * Math.min(1, Math.max(0, t - 0.35) * 2) * (o.vib ?? 0.006);
    const f = freq * (1 - (o.scoop ?? 0.05) * Math.exp(-t / 0.05) + vib - (o.fall ?? 0) * Math.max(0, t - length + 0.3) * 3);
    phase += (2 * Math.PI * f) / RATE;
    const x = Math.random() * 2 - 1, hi = (x - (k + g) * a - b) / (1 + g * (g + k)), band = g * hi + a;
    b = g * band + (g * band + b); a = g * hi + band;
    const swell = 0.8 + 0.2 * Math.sin(t * 31 + drift);
    out[start + i]! += amp * env * swell * (Math.sin(phase) + 0.18 * Math.sin(phase * 2) + 0.09 * Math.sin(phase * 3) + breath * band * (0.5 + 1.2 * Math.exp(-t / 0.05)));
  }
}

export type Vowel = 'a' | 'o' | 'u' | 'e' | 'i' | 'm';
const FORMANTS: Record<Vowel, readonly [number, number, number]> = { a: [760, 1250, 2500], o: [480, 880, 2400], u: [330, 700, 2200], e: [470, 1750, 2500], i: [300, 2150, 2900], m: [250, 900, 2100] };
export interface Throat {
  at?: number; to?: number; attack?: number; /** vowel it ends on */ end?: Vowel; /** throat length: >1 small creature, <1 big */ size?: number;
  /** 0-1: uneven, growling */ rough?: number; breath?: number; vib?: number; /** 0-1: how fast the pitch gets to `to`, by share of the length */ curve?: number;
}
/** A throat: buzzing folds through three resonances. Mumbles, growls, squeaks, caws. */
export function voice(out: Out, freq: number, amp: number, length: number, vowel: Vowel, o: Throat = {}): void {
  const start = Math.floor((o.at ?? 0) * RATE), n = Math.min(out.length - start, Math.floor(length * RATE)), size = o.size ?? 1, rough = o.rough ?? 0;
  const from = FORMANTS[vowel], end = FORMANTS[o.end ?? vowel], g = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], level = [1, 0.6, 0.25], k = [0.14, 0.11, 0.1];
  let phase = 0, wobble = 1, hit = 1, lip = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if (!(i & 31)) for (let j = 0; j < 3; j++) g[j] = Math.tan((Math.PI * Math.min(RATE * 0.45, (from[j]! + (end[j]! - from[j]!) * t) * size)) / RATE);
    const f = freq * ((o.to ?? freq) / freq) ** (t ** (o.curve ?? 1)) * wobble * (1 + (o.vib ?? 0) * Math.sin((i / RATE) * 36));
    phase += f / RATE;
    if (phase >= 1) { phase -= 1; wobble = 1 + rand(-1, 1) * rough * 0.18; hit = 1 - Math.random() * rough * 0.8; }
    // Folds: a soft ramp and a quick close.
    const folds = (phase < 0.7 ? (phase / 0.7) ** 2 : 1 - (phase - 0.7) / 0.3) - 0.38;
    const x = folds * hit + (Math.random() * 2 - 1) * (o.breath ?? 0.06);
    let y = 0;
    for (let j = 0; j < 3; j++) {
      const hi = (x - (k[j]! + g[j]!) * a[j]! - b[j]!) / (1 + g[j]! * (g[j]! + k[j]!)), band = g[j]! * hi + a[j]!;
      b[j] = g[j]! * band + (g[j]! * band + b[j]!); a[j] = g[j]! * hi + band;
      y += band * level[j]!;
    }
    lip += (y - lip) * 0.55;
    out[start + i]! += lip * amp * Math.min(1, i / ((o.attack ?? 0.012) * RATE)) * Math.min(1, (1 - t) * 4);
  }
}

/** Loudest 100 ms (RMS), the figure the mix is balanced by. */
export function loudness(data: Out, rate = RATE): number {
  const win = Math.floor(rate * 0.1), hop = Math.floor(win / 4);
  let best = 0;
  for (let s = 0; s < data.length; s += hop) { let sum = 0; for (let i = s; i < Math.min(data.length, s + win); i++) sum += data[i]! * data[i]!; best = Math.max(best, sum / win); }
  return Math.sqrt(best);
}
/** Remove DC, round off both ends so nothing clicks, then set the loudness (never past `peak`). */
export function finish(d: Out, level: number, peak = 0.8, tail = 0.03): Out {
  let x1 = 0, y1 = 0;
  const r = 1 - (2 * Math.PI * 25) / RATE, outN = Math.min(d.length, Math.floor(tail * RATE));
  for (let i = 0; i < d.length; i++) { const x = d[i]!; y1 = x - x1 + r * y1; x1 = x; d[i] = y1; }
  for (let i = 0; i < 24 && i < d.length; i++) d[i]! *= i / 24;
  for (let i = 0; i < outN; i++) d[d.length - 1 - i]! *= i / outN;
  const loud = loudness(d);
  if (!loud) return d;
  const gain = db(level) / loud;
  // Too peaky for the loudness wanted: round the peaks over rather than turn the whole sound down.
  for (let i = 0; i < d.length; i++) { const v = (d[i]! * gain) / peak, a = Math.abs(v); d[i] = peak * (a < 0.6 ? v : Math.sign(v) * (0.6 + 0.4 * Math.tanh((a - 0.6) / 0.4))); }
  return d;
}
