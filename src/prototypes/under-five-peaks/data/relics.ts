/** One of three from each boss, kept for good. Carried out in `sim/`; `stats` are added in refresh(). */
import type { BossId, RelicId } from '../ids';
import type { Stats } from '../types';

export interface RelicInfo { name: string; boss: BossId; text: string; lore: string; stats?: Partial<Stats> }
const r = (boss: BossId, name: string, text: string, lore: string, stats?: Partial<Stats>): RelicInfo => ({ name, boss, text, lore, stats });
export const RELICS: Record<RelicId, RelicInfo> = {
  bellheart: r('cinderpaw', 'Heart of the Bell', 'Sipping from the gourd throws foes back.', 'Still warm. It beats on the hour.'),
  bellears: r('cinderpaw', 'Ears of the Bell', 'A perfect dodge gives one whole extra focus.', 'He heard everything and did nothing about it.'),
  belltongue: r('cinderpaw', 'Tongue of the Bell', 'Heavies at full focus ring out in a wave of fire.', 'The abbot had it removed for telling the time.'),
  sandseal: r('magistrate', 'Seal of the Court', 'Slowed, bound or staggered foes take 30% more damage.', 'Anything it is pressed on becomes true.'),
  sandhat: r('magistrate', 'One Wing of the Hat', 'Dodges cost a third less stamina.', 'He leaned to the other side from then on.'),
  sandgavel: r('magistrate', "The Gavel's Echo", 'Smashes land a second time, half as hard.', 'The verdict, and then the verdict.'),
  loomeye: r('loom', 'Ninth Eye', '10% more criticals, and criticals give focus.', 'It was the one she kept shut.', { crit: 0.1 }),
  loomthread: r('loom', 'Red Thread', 'Light hits give back 3% of their damage as health.', 'It joins two people. One of them is always supper.'),
  loomwing: r('loom', 'Unspun Wing', 'One more jump in the air.', 'She was going to be a moth. She changed her mind late.'),
  kilncore: r('oldkiln', 'Coal of the First Fire', 'Light hits burn.', 'It has never been out. It has never been told it could.'),
  kilnglaze: r('oldkiln', 'Second Skin', 'A killing blow leaves you on 1 health. Once every 2 minutes.', 'Three coats, and one for luck.'),
  kilntear: r('oldkiln', "The King's Tear", 'Powers come back 25% sooner.', 'It was fired as it fell. It is the only finished part of him.'),
};
