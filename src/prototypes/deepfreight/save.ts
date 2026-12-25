import type { CaptainId } from './types';

const KEY = 'deepfreight';

export interface Best { outcome: 'won' | 'sunk'; stage: number; time: number; fish: number; kills: number }
export interface Saved {
  version: 1;
  captain: CaptainId;
  sound: boolean;
  shake: boolean;
  best: Best | null;
  /** First-time hints already learned. */
  learned: string[];
}

export function load(): Saved {
  const blank: Saved = { version: 1, captain: 'cat', sound: true, shake: true, best: null, learned: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    return saved?.version === 1 ? { ...blank, ...saved } : blank;
  } catch {
    return blank;
  }
}
export function store(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private browsing: it lasts for this visit.
  }
}
/** Further is better; then a win; then faster if won, longer if not. */
export function beats(a: Best, b: Best | null): boolean {
  if (!b) return true;
  if (a.outcome !== b.outcome) return a.outcome === 'won';
  if (a.stage !== b.stage) return a.stage > b.stage;
  return a.outcome === 'won' ? a.time < b.time : a.time > b.time;
}
