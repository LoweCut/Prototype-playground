/** What every kind provides, and the motion they share. */
import type { CaptainId, Enemy } from '../../types';
import { hash } from '../kit';
import type { Builder, Rig } from './build';

export interface Pose {
  /** Animation clock, offset per creature. `t` runs smoothly, `s` in 12 fps steps. */
  t: number; s: number;
  /** 0-1 through the state. */
  k: number;
  /** Big anticipation, 0-1, during a windup. */
  wind: number;
  /** 1 through an attack, then falling away over the first part of recovery. */
  hit: number;
  /** Tired: up and down over recovery, held while stunned. */
  droop: number;
  /** Where the boat is, relative to the way it faces; clamped to ±1. */
  look: number;
  /** Holds still, then snaps somewhere new: -1 to 1. Give each limb its own index. */
  twitch(i: number): number;
  captain: CaptainId;
  dark: number;
}
export interface Species {
  /** Body radius the model was built at. */
  r: number;
  /** 0-1: how much it rides the swell; negative goes against it. */
  ride: number;
  /** Radius of the foam or shadow on the water; 0 for none. */
  mark: number;
  /** Poses its own arrival, hurt and death: no squash or topple, and never culled (parts of it travel far). */
  own?: boolean;
  build(b: Builder, joints: number): void;
  pose(rig: Rig, e: Enemy, p: Pose): void;
}

/** Mostly frozen. Every 0.7 to 1.2 s it jerks to a new pose in two frames at 6 fps, overshooting on the way. */
export function twitch(t: number, seed: number): number {
  const beat = 0.7 + hash(seed, 9) * 0.5, i = Math.floor(t / beat), frame = Math.floor((t - i * beat) * 6);
  const from = hash(seed, i - 1) * 2 - 1, to = hash(seed, i) * 2 - 1;
  return frame === 0 ? from + (to - from) * 1.25 : to;
}
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const easeOut = (k: number): number => 1 - (1 - clamp(k)) ** 3;
