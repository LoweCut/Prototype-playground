/** The four bosses' bodies. FoeBodies (view/foes/index.ts) builds them on demand and keeps them pooled. */
import type { BossId } from '../../ids';
import type { FoeModel } from '../foes/model';
import { Cinderpaw } from './cinderpaw';
import { Loom } from './loom';
import { Magistrate } from './magistrate';
import { OldKiln } from './oldkiln';

export function buildBoss(id: BossId): FoeModel {
  switch (id) {
    case 'cinderpaw': return new Cinderpaw();
    case 'magistrate': return new Magistrate();
    case 'loom': return new Loom();
    case 'oldkiln': return new OldKiln();
  }
}
