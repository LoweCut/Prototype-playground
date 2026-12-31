/** Seeded randomness whose whole state is one number, so it saves with the run. */
export interface Rng { rng: number }
export function rand(s: Rng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (s: Rng, lo: number, hi: number): number => lo + Math.floor(rand(s) * (hi - lo + 1));
export const pick = <T>(s: Rng, list: readonly T[]): T => list[Math.floor(rand(s) * list.length)]!;
export function shuffle<T>(s: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [list[i], list[j]] = [list[j]!, list[i]!]; }
  return list;
}
export function weighted<T>(s: Rng, list: readonly T[], weight: (t: T) => number): T {
  let total = 0;
  const w = list.map((t) => { const v = Math.max(0, weight(t)); total += v; return v; });
  let r = rand(s) * total;
  for (let i = 0; i < list.length; i++) { r -= w[i]!; if (r < 0) return list[i]!; }
  return list[list.length - 1]!;
}
