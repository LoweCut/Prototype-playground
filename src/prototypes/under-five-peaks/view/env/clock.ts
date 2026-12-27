/** What the hour does to the sky and to the light that falls from it. */
import { DAY } from '../../data/tune';
import type { State } from '../../types';
import { mixRgb, rgb, type RGB } from '../kit';
import { smooth } from './noise';

export interface Hour { /** top, middle and horizon of the sky */ top: RGB; mid: RGB; low: RGB; /** sky light on the tiles */ light: RGB; /** colour far things fade to */ fog: RGB; /** 0-1 */ stars: number; night: number; dusk: number; red: number }
const look = (top: string, mid: string, low: string, light: RGB, fog: string) => ({ top: rgb(top), mid: rgb(mid), low: rgb(low), light, fog: rgb(fog) });
const DAWN = look('#4c5a70', '#8c8a90', '#c9a68c', [0.72, 0.64, 0.6], '#97918f');
const NOON = look('#66788a', '#8f9ca6', '#b4bbbb', [0.94, 0.95, 0.95], '#9aa5aa');
const DUSK = look('#38415a', '#7c6468', '#c98a55', [0.86, 0.6, 0.42], '#8f7468');
const NIGHT = look('#0a0f1a', '#131c2c', '#24304a', [0.17, 0.215, 0.33], '#1d2739');
const RED = look('#16090d', '#34141a', '#5c2426', [0.4, 0.15, 0.14], '#3a1a1e');
type Look = typeof DAWN;
const blend = (a: Look, b: Look, t: number): Look => ({ top: mixRgb(a.top, b.top, t), mid: mixRgb(a.mid, b.mid, t), low: mixRgb(a.low, b.low, t), light: mixRgb(a.light, b.light, t), fog: mixRgb(a.fog, b.fog, t) });

export function hourOf(s: Pick<State, 'clock' | 'redMoon' | 'night'>): Hour {
  const c = s.clock, D = DAY.dayPart, dark = s.redMoon ? RED : NIGHT; let l: Look;
  if (c < 0.05) l = blend(dark, DAWN, smooth(0, 0.05, c)); else if (c < 0.14) l = blend(DAWN, NOON, smooth(0.05, 0.14, c));
  else if (c < D - 0.11) l = NOON; else if (c < D - 0.03) l = blend(NOON, DUSK, smooth(D - 0.11, D - 0.03, c)); else if (c < D + 0.04) l = blend(DUSK, dark, smooth(D - 0.03, D + 0.04, c)); else l = dark;
  const night = c < 0.05 ? 1 - smooth(0, 0.05, c) : smooth(D - 0.02, D + 0.04, c);
  return { ...l, stars: night * (s.redMoon ? 0.35 : 1), night, dusk: smooth(D - 0.11, D - 0.03, c) * (1 - night), red: s.redMoon ? night : 0 };
}
