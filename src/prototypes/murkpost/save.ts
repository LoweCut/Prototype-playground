const KEY = 'murkpost:save';
export interface Saved { game: string | null; sound: boolean; shake: boolean }

export function load(): Saved {
  const fresh: Saved = { game: null, sound: true, shake: true };
  try {
    const got = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    if (!got) return fresh;
    return { game: typeof got.game === 'string' ? got.game : null, sound: got.sound !== false, shake: got.shake !== false };
  } catch {
    return fresh;
  }
}
export function store(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch { /* Private browsing: the run just isn't kept. */ }
}
