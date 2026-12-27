/**
 * One five-note set for the whole game (D F G A C), so bells, pickups and stings are in tune with whatever is
 * playing. Places and bosses only move which of the five feels like home.
 */
const STEPS = [0, 3, 5, 7, 10];
/** Scale degree to Hz: degree 0 is D3, five degrees to the octave. */
export function note(degree: number): number {
  const octave = Math.floor(degree / 5);
  return 146.83 * 2 ** (octave + STEPS[degree - octave * 5]! / 12);
}
