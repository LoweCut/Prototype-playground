import * as THREE from 'three';
import { PALETTE } from '../data/world';
import type { GameView, StageId } from '../types';

const cache = new Map<StageId, Record<'dawn' | 'day' | 'dusk' | 'night', THREE.Color>>();
const goal = new THREE.Color();

/** The tint for this moment, eased from the hour rather than switched by phase. */
export function tintFor(view: GameView, out: THREE.Color): THREE.Color {
  let c = cache.get(view.stage.id);
  if (!c) {
    const t = PALETTE[view.stage.id].tint;
    cache.set(view.stage.id, (c = { dawn: new THREE.Color(t.dawn), day: new THREE.Color(t.day), dusk: new THREE.Color(t.dusk), night: new THREE.Color(t.night) }));
  }
  const h = view.hour;
  const span = (a: number, b: number) => THREE.MathUtils.smoothstep(h, a, b);
  // The last arena's one dawn is taken slowly, and by way of rose.
  if (view.stage.id === 'return' && h < 12) return out.copy(c.night).lerp(c.dusk, span(0, 3.5)).lerp(c.dawn, span(3, 6)).lerp(c.day, span(6.2, 8));
  if (h < 12) return out.copy(c.night).lerp(c.dawn, span(4.5, 6)).lerp(c.day, span(6.2, 8.5));
  return out.copy(c.day).lerp(c.dusk, span(16.5, 18.4)).lerp(c.night, span(18.8, 20.6));
}
export const easeColor = (color: THREE.Color, to: (out: THREE.Color) => THREE.Color, k: number): THREE.Color => color.lerp(to(goal), k);
