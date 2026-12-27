/** The shapes of foe data. A move is one strike; a string is moves with gaps between them; a kind is stats plus strings. */
import type { HazardKind, ShotKind, StrikeAnim } from '../../types';

export interface Volley {
  kind: ShotKind; speed: number; damage: number; radius: number; homing?: number; force: number;
  /** Seconds after the active phase begins, one per shot. Keep them 0.32 s or more apart so each can be parried. */
  at: number[];
  /** Lobbed: the throw is raised so it still comes down on the hero. */
  gravity?: number;
}

export interface GroundSpec {
  kind: HazardKind; where: 'self' | 'hero';
  radius: number; warn: number; life: number; damage: number;
  /** Metres in front of the caster: where a hammer or weight comes down. */
  ahead?: number;
  /** Extra copies scattered round the point. */
  extra?: number;
}

export interface Move {
  name: string; anim: StrikeAnim;
  windup: number; active: number;
  /** Melee reach from the body's centre; 0 for shots and casts. */
  reach: number;
  /** Nothing closer than this is touched: a weight on a chain swings past you. */
  inner?: number;
  /** Half angle of the strike. */
  arc: number;
  damage: number; force: number; fury?: boolean; push?: number; down?: boolean;
  /** Close up to `dist` metres over the last `lead` seconds of the wind-up, stopping `stop` short of the hero. `air`: height of a leap. */
  lunge?: { dist: number; lead: number; stop?: number; air?: number };
  /** Run forward at this speed while active. */
  rush?: number;
  volley?: Volley;
  ground?: GroundSpec[];
  /** Vanish as the active phase starts and reappear this far from the hero. */
  blink?: number;
  /** Skip this many metres back as the active phase starts. */
  hop?: number;
  /** Crane: come down into staff reach for this strike. */
  dive?: boolean;
}

export interface Step {
  move: Move;
  /** Pause after this strike before the next wind-up. Ignored on the last. */
  gap: number;
}

export interface Strung {
  id: string; steps: Step[];
  /** Distance to the hero it is chosen at. */
  min: number; max: number;
  weight: number;
  /** Recovery after the last strike: the opening. */
  opening: number;
  /** Only in this phase; both if absent. */
  phase?: 1 | 2;
  /** Good against a drinking hero. */
  punish?: boolean;
  /** Good when the hero is behind. */
  turn?: boolean;
}

export interface KindSpec {
  name: string; health: number; radius: number; height: number; head: number; worth: number;
  boss: boolean;
  /** Thread pulls it in, and a parry or heavy blow knocks it out of its string. */
  light: boolean;
  speed: number;
  /** Where it likes to stand. */
  range: number;
  /** Scales incoming poise. */
  poiseMul: number;
  /** Holds its ground rather than closing when this near or further. */
  shy?: number;
  /** Cruising height off the ground. */
  hover?: number;
  /** Carries a shield that turns light blows from the front while it isn't committed to anything. */
  shield?: boolean;
  /** Turn rate on the move (rad/s); slow enough can be walked round. */
  turnRate?: number;
  /** Seconds between noticing and acting. */
  noticeTime?: number;
  /** Hit-and-run: where it backs off to between turns. */
  retreat?: number;
  /** A duel: a fatal blow takes a large bite instead of ending it. */
  elite?: boolean;
  /** Scales the wait between turns (regulars). */
  rest?: number;
  strings: Strung[];
}

type Extra = Partial<Omit<Move, 'name' | 'anim' | 'windup' | 'reach' | 'damage'>>;
/** Name, pose, wind-up, reach, damage, then whatever differs from a plain cut. */
export const move = (name: string, anim: StrikeAnim, windup: number, reach: number, damage: number, extra: Extra = {}): Move =>
  ({ name, anim, windup, reach, damage, active: 0.14, arc: 1.15, force: 0.35, ...extra });
export const step = (m: Move, gap = 0.18): Step => ({ move: m, gap });
export const string = (id: string, min: number, max: number, weight: number, opening: number, steps: Step[], extra: Partial<Strung> = {}): Strung =>
  ({ id, min, max, weight, opening, steps, ...extra });
