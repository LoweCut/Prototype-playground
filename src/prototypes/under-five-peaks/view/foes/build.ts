import type { SmallFoe } from '../../ids';
import { Golem, Ox } from './brutes';
import { Spider, Spiderling, Worm } from './crawlers';
import { Bat, Crow, LanternGhost, Moth } from './flyers';
import { Frog } from './frog';
import { Imp } from './imp';
import { Mantis } from './mantis';
import type { FoeModel } from './model';
import type { FoeKit } from './puppet';
import { Archer, Rat } from './rats';
import { Wolf } from './wolf';

const MAKERS: Record<SmallFoe, new (kit: FoeKit, elite: boolean) => FoeModel> = {
  frog: Frog, rat: Rat, crow: Crow, wolf: Wolf, lantern: LanternGhost, bat: Bat, archer: Archer, worm: Worm, ox: Ox, spider: Spider, moth: Moth, mantis: Mantis, imp: Imp, golem: Golem, spiderling: Spiderling,
};
export const buildFoe = (kit: FoeKit, kind: SmallFoe, elite: boolean): FoeModel => new MAKERS[kind](kit, elite);
