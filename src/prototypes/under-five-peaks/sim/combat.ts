/** Everything about blows in one place for other modules, and what kills set off. */
import type { State } from '../types';
import { gainFocus, mind, wears } from './mind';
import { stepAftermath } from './strikes';

export { castPower, stepDoubles } from './powers';
export { power, reachNow, roar, strikeFoe, stun, weaponOf } from './strikes';

/** After everyone has moved: read this step's events from `from` on for kills, then run what outlives a swing. */
export function stepCombat(s: State, dt: number, from: number): void {
  const h = s.hero;
  for (let i = from, end = s.events.length; i < end; i++) {
    const e = s.events[i]!;
    if (e.type !== 'kill') continue;
    gainFocus(s, 0.1);
    if (wears(s, 'magistrate', 2)) { const by = wears(s, 'magistrate', 3) ? 3 : 1; for (const k in h.cooldowns) { const p = k as keyof typeof h.cooldowns; h.cooldowns[p] = Math.max(0, h.cooldowns[p] - by); } }
    if (wears(s, 'paperflags', 2)) { h.flags = Math.min(4, h.flags + 1); h.buffs.flags = 12; }
    mind(h).poison.delete(e.foe);
  }
  stepAftermath(s, dt);
}
