/** What stays in the browser between visits: one world, and the settings. */
import type { Settings } from './ui/ui';

const GAME = 'under-five-peaks', SETTINGS = 'under-five-peaks-settings';
export function loadGame(): string | null { try { return localStorage.getItem(GAME); } catch { return null; } }
export function keepGame(save: string | null): void { try { if (save === null) localStorage.removeItem(GAME); else localStorage.setItem(GAME, save); } catch { /* private window, or full */ } }
export function loadSettings(): Settings { try { return { sound: true, shake: true, ...(JSON.parse(localStorage.getItem(SETTINGS) ?? '{}') as Partial<Settings>) }; } catch { return { sound: true, shake: true }; } }
export function keepSettings(s: Settings): void { try { localStorage.setItem(SETTINGS, JSON.stringify(s)); } catch { /* private window */ } }
