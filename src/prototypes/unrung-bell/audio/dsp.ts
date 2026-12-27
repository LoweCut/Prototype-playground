/** Sample-level synthesis into Float32Arrays, so every effect has exact envelopes and can be measured. */

export const RATE = 32000;
export const buffer = (seconds: number): Float32Array => new Float32Array(Math.ceil(seconds * RATE));
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const db = (d: number): number => 10 ** (d / 20);

export interface Partial { at?: number; attack?: number; /** end frequency, reached exponentially */ to?: number; /** glide time constant */ glide?: number; phase?: number }
/** A decaying sine. `tau` is the time to fall to 1/e. */
export function partial(out: Float32Array, freq: number, amp: number, tau: number, o: Partial = {}): void {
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
      const t = x * c - y * d;
      y = x * d + y * c;
      x = t;
    }
    return;
  }
  let env = amp, phase = o.phase ?? 0, f = freq;
  for (let i = start, n = 0; i < end; i++, n++) {
    out[i]! += Math.sin(phase) * env * Math.min(1, n / attack);
    phase += (2 * Math.PI * f) / RATE;
    f += (o.to - f) * pull;
    env *= fall;
  }
}

export interface Noise { at?: number; attack?: number; type?: 'low' | 'band' | 'high'; to?: number; q?: number; /** hold before the decay */ hold?: number }
/** Filtered noise with a decaying envelope; the cutoff can sweep from `freq` to `to` over the sound. */
export function noise(out: Float32Array, length: number, amp: number, tau: number, freq: number, o: Noise = {}): void {
  const start = Math.floor((o.at ?? 0) * RATE), n = Math.min(out.length - start, Math.floor(length * RATE));
  const attack = Math.max(1, (o.attack ?? 0.001) * RATE), hold = (o.hold ?? 0) * RATE, k = 1 / (o.q ?? 0.8);
  const fall = Math.exp(-1 / (tau * RATE));
  let env = amp, a = 0, b = 0, g = 0;
  for (let i = 0; i < n; i++) {
    if (!(i & 31)) {
      const f = o.to ? freq * (o.to / freq) ** (i / n) : freq;
      g = Math.tan((Math.PI * Math.min(f, RATE * 0.45)) / RATE);
    }
    // State variable filter: stable while the cutoff moves.
    const x = Math.random() * 2 - 1, hi = (x - (k + g) * a - b) / (1 + g * (g + k));
    const band = g * hi + a, low = g * band + b;
    a = g * hi + band; b = g * band + low;
    const y = o.type === 'high' ? hi : o.type === 'band' ? band * k : low;
    out[start + i]! += y * env * Math.min(1, i / attack) * Math.min(1, (n - i) / 160);
    if (i > hold + attack) env *= fall;
  }
}

/** Karplus-Strong: a plucked silk string. `damp` 0-1 is how quickly the brightness dies. */
export function pluck(out: Float32Array, freq: number, amp: number, o: { at?: number; decay?: number; damp?: number; bright?: number; bend?: number } = {}): void {
  const period = RATE / freq, size = Math.ceil(period * 1.1) + 4, line = new Float32Array(size);
  const bright = o.bright ?? 0.5;
  let prev = 0;
  for (let i = 0; i < Math.ceil(period) + 1; i++) { prev += ((Math.random() * 2 - 1) - prev) * bright; line[i] = prev; }
  const start = Math.floor((o.at ?? 0) * RATE), damp = o.damp ?? 0.5, loss = 0.001 ** (1 / ((o.decay ?? 2) * freq));
  let w = Math.ceil(period) + 1, last = 0;
  for (let i = start, n = 0; i < out.length; i++, n++) {
    // The string's slide: the note arrives from slightly below.
    const d = period * (1 + (o.bend ?? 0) * Math.exp(-n / (RATE * 0.09))) - damp * 0.5;
    const r = (w - d + size * 2) % size, j = Math.floor(r), frac = r - j;
    const x = line[j]! * (1 - frac) + line[(j + 1) % size]! * frac;
    const y = (x * (1 - damp * 0.5) + last * damp * 0.5) * loss;
    last = x;
    line[w] = y;
    w = (w + 1) % size;
    out[i]! += y * amp;
  }
}

/** Loudest 100 ms (RMS), the figure the mix is balanced by. */
export function loudness(data: Float32Array, rate = RATE): number {
  const win = Math.floor(rate * 0.1), hop = Math.floor(win / 4);
  let best = 0;
  for (let s = 0; s < data.length; s += hop) {
    let sum = 0;
    for (let i = s; i < Math.min(data.length, s + win); i++) sum += data[i]! * data[i]!;
    best = Math.max(best, sum / win);
  }
  return Math.sqrt(best);
}

/** Remove DC, round off both ends so nothing clicks, then set the loudness (never past `peak`). */
export function finish(channels: Float32Array[], level: number, peak = 0.8, tail = 0.03): Float32Array[] {
  let top = 0, loud = 0;
  for (const d of channels) {
    let x1 = 0, y1 = 0;
    const r = 1 - (2 * Math.PI * 18) / RATE;
    for (let i = 0; i < d.length; i++) { const x = d[i]!; y1 = x - x1 + r * y1; x1 = x; d[i] = y1; }
    const inN = Math.min(d.length, 24), outN = Math.min(d.length, Math.floor(tail * RATE));
    for (let i = 0; i < inN; i++) d[i]! *= i / inN;
    for (let i = 0; i < outN; i++) d[d.length - 1 - i]! *= i / outN;
    for (const v of d) top = Math.max(top, Math.abs(v));
    loud = Math.max(loud, loudness(d));
  }
  if (!top) return channels;
  const gain = db(level) / loud;
  // Too peaky for the loudness wanted: round the peaks over rather than turn the whole sound down.
  for (const d of channels) for (let i = 0; i < d.length; i++) {
    const v = (d[i]! * gain) / peak;
    d[i] = peak * (Math.abs(v) < 0.6 ? v : Math.sign(v) * (0.6 + 0.4 * Math.tanh((Math.abs(v) - 0.6) / 0.4)));
  }
  return channels;
}
