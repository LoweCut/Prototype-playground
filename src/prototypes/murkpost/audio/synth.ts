/** A tiny offline synthesiser: every sample in the game is made here, at a low rate for the old-console grain. */
export const RATE = 22050;
export type Rand = () => number;

export function seeded(seed: number): Rand {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const buffer = (seconds: number) => new Float32Array(Math.ceil(seconds * RATE));

export interface Tone { at?: number; hz: number; to?: number; amp?: number; decay: number; attack?: number; shape?: 'sine' | 'tri' | 'square' }
/** A decaying oscillator, optionally gliding from `hz` to `to`. */
export function tone(out: Float32Array, o: Tone): void {
  const start = Math.floor((o.at ?? 0) * RATE), n = Math.min(out.length - start, Math.ceil(o.decay * 6 * RATE));
  const attack = o.attack ?? 0.002, amp = o.amp ?? 1;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const hz = o.to === undefined ? o.hz : o.to + (o.hz - o.to) * Math.exp(-t / (o.decay * 0.5));
    phase = (phase + hz / RATE) % 1;
    const s = o.shape === 'tri' ? 4 * Math.abs(phase - 0.5) - 1 : o.shape === 'square' ? (phase < 0.5 ? 0.6 : -0.6) : Math.sin(2 * Math.PI * phase);
    out[start + i]! += s * amp * Math.min(1, t / attack) * Math.exp(-t / o.decay);
  }
}

export interface Noise { at?: number; dur: number; hz: number; to?: number; q?: number; mode?: 'low' | 'band' | 'high'; amp?: number; attack?: number; decay?: number }
/** Filtered noise (state-variable filter), for whooshes, thuds, paper and air. */
export function noise(out: Float32Array, o: Noise, rand: Rand): void {
  const start = Math.floor((o.at ?? 0) * RATE), n = Math.min(out.length - start, Math.ceil(o.dur * RATE));
  const attack = o.attack ?? 0.002, decay = o.decay ?? o.dur / 3, amp = o.amp ?? 1, damp = 1 / (o.q ?? 1);
  let low = 0, band = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, k = i / n;
    const hz = Math.min(RATE / 7, o.to === undefined ? o.hz : o.hz * (o.to / o.hz) ** k);
    const f = 2 * Math.sin((Math.PI * hz) / RATE);
    low += f * band;
    const high = rand() * 2 - 1 - low - damp * band;
    band += f * high;
    const s = o.mode === 'high' ? high : o.mode === 'band' ? band * damp : low;
    const env = Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (n - i) / (0.008 * RATE));
    out[start + i]! += s * amp * env;
  }
}

/** Removes clicks at both ends. */
export function fades(out: Float32Array, head = 0.0015, tail = 0.012): void {
  const a = Math.min(out.length, Math.floor(head * RATE)), b = Math.min(out.length, Math.floor(tail * RATE));
  for (let i = 0; i < a; i++) out[i]! *= i / a;
  for (let i = 0; i < b; i++) out[out.length - 1 - i]! *= i / b;
}

/** Scales to a target loudness (the loudest 50 ms), so no sound is out of line, then quantises. */
export function level(out: Float32Array, target: number, peakCap = 0.85): Float32Array {
  const win = Math.floor(0.05 * RATE);
  let loud = 0, peak = 0, sum = 0;
  for (let i = 0; i < out.length; i++) {
    const v = out[i]!;
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
    if (i >= win) sum -= out[i - win]! ** 2;
    loud = Math.max(loud, sum / win);
  }
  if (peak < 1e-9) return out;
  const gain = Math.min(target / Math.sqrt(loud), peakCap / peak);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(out[i]! * gain * 512) / 512;
  return out;
}

/** Makes a loop seamless by folding its last `overlap` seconds into its start. */
export function loopable(src: Float32Array, overlap: number): Float32Array {
  const n = Math.floor(overlap * RATE), out = src.slice(0, src.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = src[i]! * Math.sqrt(k) + src[out.length + i]! * Math.sqrt(1 - k);
  }
  return out;
}

export function toAudio(ctx: BaseAudioContext, data: Float32Array): AudioBuffer {
  const b = ctx.createBuffer(1, data.length, RATE);
  b.getChannelData(0).set(data);
  return b;
}
