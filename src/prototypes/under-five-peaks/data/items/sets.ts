/** Fourteen sets. Bonuses are carried out in `sim/hero.ts` and `sim/combat.ts`; the plain-number ones in `sim/bag.ts`. */
import type { SetId } from '../../ids';
import type { SetInfo, Stats } from '../../types';

const set = (id: SetId, tier: 1 | 2 | 3 | 4, name: string, two: string, three: string): SetInfo => ({ id, tier, name, two, three });
export const SETS: Record<SetId, SetInfo> = {
  rainkeeper: set('rainkeeper', 1, 'The Rainkeeper', 'Hold jump to fall slowly.', "Falls don't hurt, and fire goes out at once."),
  porter: set('porter', 1, 'The Seven Pass Porter', 'Dig from two tiles further away.', 'Dig 25% faster.'),
  bellman: set('bellman', 1, 'The Bellman', 'Perfect dodges are easier to time.', 'A perfect dodge rings out and stuns foes nearby.'),
  magpie: set('magpie', 1, 'The Magpie Bride', 'Move and strike 12% faster.', 'Foes drop far better things.'),
  dunewalker: set('dunewalker', 2, 'The Dunewalker', 'Dodging leaves a cloud of sand that slows foes.', 'Dodges cost half the stamina.'),
  tombox: set('tombox', 2, 'The Tomb Ox', 'Nothing knocks you back.', 'Thrusts break the tiles in front of you.'),
  loesslion: set('loesslion', 2, 'The Loess Lion', 'Heavies roar, and foes nearby stagger.', 'Heavies hit 30% harder.'),
  magistrate: set('magistrate', 2, 'The Magistrate', 'Each kill takes 1 second off your powers.', 'Each kill takes 3 seconds off your powers.'),
  mantis: set('mantis', 3, 'The Mantis Regent', 'Your first hit after a dodge is critical.', 'Every hit for 2 seconds after a dodge is critical.'),
  moth: set('moth', 3, 'The Lamp Moth', 'Hold jump to glide a long way.', 'One more jump in the air, and you glow.'),
  hundredrung: set('hundredrung', 3, 'The Hundred Rung', 'Cling to walls and climb them.', 'Your hits poison.'),
  paperflags: set('paperflags', 4, 'The Paper General', 'Each kill raises a flag. Up to four, each worth 6% damage.', 'With four flags up, the end of a combo throws them.'),
  glazeguard: set('glazeguard', 4, 'The Glaze Guard', 'A skin of glaze soaks up one hit. Back in 14 seconds.', 'Back in 8 seconds, and it bursts when it breaks.'),
  emberheir: set('emberheir', 4, 'The Ember Heir', 'Your light hits burn.', 'At full focus, powers cost half their wait.'),
};
/** The set bonuses that are only numbers. */
export const SET_STATS: Partial<Record<SetId, { two?: Partial<Stats>; three?: Partial<Stats> }>> = {
  porter: { three: { dig: 0.25 } },
  magpie: { two: { speed: 0.12 }, three: { luck: 0.5 } },
};
