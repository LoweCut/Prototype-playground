/** Poses move at 12 frames a second, positions every frame: the hand-animated look. `offset` stops creatures ticking together. */
export const step12 = (time: number, offset = 0): number => Math.floor((time + offset) * 12) / 12;
