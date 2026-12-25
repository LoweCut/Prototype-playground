import type { Progress } from './sim/game';
import type { Settings } from './ui/ui';

const KEY = 'sootfall';

export interface Saved {
  version: 1;
  progress: Progress | null;
  /** Depth of the next run, from 1. */ threat: number;
  /** Fastest win in seconds. */ best: number | null;
  settings: Settings;
}

export function load(): Saved {
  const blank: Saved = { version: 1, progress: null, threat: 1, best: null, settings: { sound: true, shake: true } };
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
    // Private browsing: progress just lasts for this visit.
  }
}
