/**
 * One five-note set for the whole game (D F G A C), so a parry is in tune with whatever is playing.
 * Each area only moves which of the five feels like home.
 */
const STEPS = [0, 3, 5, 7, 10];
/** Scale degree to Hz; degree 0 is D3, five degrees to the octave. */
export function note(degree: number): number {
  const octave = Math.floor(degree / 5);
  return 146.83 * 2 ** (octave + STEPS[degree - octave * 5]! / 12);
}
/** The parry's climb: D F G A C, then home an octave up, where it stays. */
export const CHAIN = [10, 11, 12, 13, 14, 15] as const;
