import type { Settings } from './ui/menus';
import type { Save } from './types';

const KEY = 'unrung-bell';
export interface Stored { game: Save | null; settings: Settings; hints: string[] }

export function load(): Stored {
  const fresh: Stored = { game: null, settings: { sound: true, shake: true, sensitivity: 1, invertY: false }, hints: [] };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
    return { game: kept?.game?.version === 1 ? kept.game : null, settings: { ...fresh.settings, ...kept?.settings }, hints: kept?.hints ?? [] };
  } catch {
    return fresh;
  }
}

/** Private windows can refuse storage: the climb still works, it just isn't kept. */
export function store(state: Stored): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* nothing to do */ }
}
