/** The four regions, in the order they're climbed. */
import type { Region } from '../common';
import { grove } from './grove';
import { lake } from './lake';
import { stairs } from './stairs';
import { temple } from './temple';

export const REGIONS: readonly [Region, Region, Region, Region] = [grove, stairs, temple, lake];
export const region = { grove, stairs, temple, lake };
