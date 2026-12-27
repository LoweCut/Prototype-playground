/** Fourteen sets, forty-two pieces. Each builds on the shared skeleton and mixes with any other. */
import type { ArmourId, Part, SetId } from '../../ids';
import type { ArmourModel } from '../rig';
import { Piece } from './parts';
import { bellman, magpie, porter, rainkeeper } from './tier1';
import { dunewalker, loesslion, magistrate, tombox } from './tier2';
import { hundredrung, mantis, moth } from './tier3';
import { emberheir, glazeguard, paperflags } from './tier4';

const SETS: Record<SetId, Record<Part, (piece: Piece) => void>> = {
  rainkeeper, porter, bellman, magpie, dunewalker, tombox, loesslion, magistrate, mantis, moth, hundredrung, paperflags, glazeguard, emberheir,
};
/** Hang `on[joint]` under each joint; drive the dangles; call dispose when it comes off. Textures are shared and look after themselves. */
export function buildArmour(id: ArmourId): ArmourModel {
  const [set, part] = id.split('.') as [SetId, Part], piece = new Piece(); SETS[set][part](piece); return piece.finish();
}
