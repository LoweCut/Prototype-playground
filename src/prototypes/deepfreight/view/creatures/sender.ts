/**
 * The Sender, in the middle of the last arena. Poses are targets worked out from its state alone; a little
 * smoothing per rig carries the hands between them, so no interrupted move ever makes them jump.
 */
import type { Enemy } from '../../types';
import { lights } from '../kit';
import type { Rig } from './build';
import { DRIPS, ENVELOPES, REST_L, REST_R, STRIPS, buildSender } from './sender-build';
import { clamp, easeOut, type Pose, type Species } from './species';

const smooth = (k: number) => { const t = clamp(k); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 before `a`, 1 after `b`, smooth between. */
const span = (v: number, a: number, b: number) => smooth((v - a) / (b - a));

/** The stamp hand (place, turn), the letter hand (place, turn), then the head, the back and the face. */
const HX = 0, HY = 1, HZ = 2, HRX = 3, HRY = 4, HRZ = 5, LX = 6, LY = 7, LZ = 8, LRX = 9, LRY = 10, LRZ = 11,
  PITCH = 12, YAW = 13, ROLL = 14, LEAN = 15, FAN = 16, BROW = 17, MAW = 18, GAZE = 19, HUNCH = 20, CHANNELS = 21;
interface State { now: Float32Array; want: Float32Array; t: number; aimX: number; aimZ: number }
const states = new WeakMap<Rig, State>();

function targets(w: Float32Array, st: State, e: Enemy, p: Pose): void {
  const { state, move } = e, { t, k } = p, breathe = Math.sin(t * 1.25);
  w.set([REST_R[0], REST_R[1] + Math.sin(t * 1.25 - 0.8) * 0.5, REST_R[2], 0, 0.25, 0.06,
    REST_L[0], REST_L[1] + Math.sin(t * 1.25 - 1.6) * 0.6, REST_L[2], 0, -0.25, -0.12 + Math.sin(t * 0.7) * 0.06,
    0.04 + breathe * 0.03, p.look * 0.45, Math.sin(t * 0.43) * 0.04, 0, 0.75, 0.16, 0, 0, breathe * 0.5]);
  const winding = state === 'windup', striking = state === 'attack', active = winding || striking;
  if (active) { st.aimX = e.aimX; st.aimZ = e.aimZ; }
  const since = e.t;
  // Where it's aiming, in its own space.
  const dx = st.aimX - e.x, dz = st.aimZ - e.z, s = Math.sin(e.heading), c = Math.cos(e.heading), ax = dx * c - dz * s, az = dx * s + dz * c;
  if (active) w[BROW] = -0.3;
  if (move === 0) {
    if (winding) {
      // Up on its own side, then over to hang above you.
      const up = easeOut(k * 1.8), over = span(k, 0.4, 0.92), shake = k > 0.75 ? Math.sin(t * 34) * 0.18 : 0;
      w[HX] = mix(REST_R[0] - 0.5, ax, over) + shake; w[HY] = mix(REST_R[1], 12.8, up) + Math.sin(over * Math.PI) * 2; w[HZ] = mix(REST_R[2], az, over);
      w[HRX] = -0.45 * up; w[HRY] = 0.25 * (1 - over); w[HRZ] = -0.2 * up * (1 - over);
      w[LEAN] = -0.07 * up; w[PITCH] = -0.1; w[YAW] = mix(p.look * 0.45, -0.35, up);
    } else if (striking) {
      const down = clamp(since / 0.16), lift = span(since, 0.75, 1.25);
      w[HX] = ax; w[HY] = down < 1 ? mix(12.8, 0, down * down) : lift * 6; w[HZ] = az; w[HRX] = -0.45 * (1 - down); w[HRY] = 0;  w[HRZ] = 0;
      w[LEAN] = 0.16; w[PITCH] = 0.16;
    }
  } else if (move === 1) {
    // A flick of the wrist for each curtain.
    const flick = striking ? Math.sin(clamp((since % 1.1) / 0.45) * Math.PI) - span(since % 1.1, 0.6, 1.05) * 0.7 : 0;
    if (winding) {
      const up = easeOut(k * 1.5);
      w[LX] = mix(REST_L[0], 9, up); w[LY] = mix(REST_L[1], 9, up); w[LZ] = mix(REST_L[2], 5, up);
      w[LRX] = -0.55 * up; w[LRY] = -0.25 + 0.7 * up; w[LRZ] = -0.55 * up; w[FAN] = mix(0.75, 1.25, up); w[YAW] = mix(p.look * 0.45, 0.4, up); w[LEAN] = -0.05;
    } else if (striking) {
      w[LX] = 10.4 - flick * 1.6; w[LY] = 6 + flick * 0.6; w[LZ] = 7.5;
      w[LRX] = 0.85 + flick * 0.25; w[LRY] = -0.45 - flick * 0.3; w[LRZ] = 0.2 + flick * 0.35; w[FAN] = 1.15; w[LEAN] = 0.08; w[YAW] = flick * 0.12;
    }
  } else if (move === 2) {
    if (winding) {
      const up = easeOut(k * 1.3), shake = k > 0.7 ? Math.sin(t * 30) * 0.15 : 0;
      w[HX] = mix(REST_R[0], -9.5, up) + shake; w[HY] = mix(REST_R[1], 11, up); w[HZ] = mix(REST_R[2], 3.5, up);
      w[LX] = mix(REST_L[0], 9.5, up) - shake; w[LY] = mix(REST_L[1], 12, up); w[LZ] = mix(REST_L[2], 3.5, up);
      w[HRX] = -0.4 * up; w[LRX] = -0.4 * up; w[HRZ] = -0.25 * up; w[LRZ] = 0.2 * up; w[FAN] = 0.35;
      w[LEAN] = -0.12 * up; w[PITCH] = -0.22 * up; w[HUNCH] = up * 1.3;
      // The first one lands as the windup ends.
      const down = span(k, 0.88, 1) ** 2;
      w[HX] = mix(w[HX]!, -8.8, down); w[HY] = mix(w[HY]!, 0, down); w[HZ] = mix(w[HZ]!, 7.5, down);
      w[LX] = mix(w[LX]!, 9.6, down); w[LY] = mix(w[LY]!, 4.2, down); w[LZ] = mix(w[LZ]!, 7.5, down); w[LRX] = mix(w[LRX]!, 0.95, down);
    } else if (striking) {
      // Then up and down again for every wave that leaves it.
      const beat = since % 1.15, up = since < e.dur - 1.15 ? span(beat, 0.35, 0.9) * (1 - clamp((beat - 0.98) / 0.17) ** 2) : 0;
      w[HX] = -8.8; w[HY] = up * 10; w[HZ] = 7.5 - up * 2; w[HRX] = -0.35 * up; w[HRY] = 0.2; w[HRZ] = 0;
      w[LX] = 9.6; w[LY] = 4.2 + up * 7.5; w[LZ] = 7.5 - up * 2; w[LRX] = 0.95 - up * 1.2; w[LRY] = -0.2; w[LRZ] = 0; w[FAN] = 0.35;
      w[LEAN] = 0.2 - up * 0.28; w[PITCH] = 0.18 - up * 0.3; w[HUNCH] = up * 1.6 - 0.8;
    }
  } else if (move === 3 && active) {
    const up = winding ? easeOut(k * 1.6) : 1;
    w[HX] = -11.5; w[HY] = 2.4; w[HZ] = mix(REST_R[2], 0.5, up);
    w[LX] = 11.5; w[LY] = 4.6; w[LZ] = mix(REST_L[2], 0.5, up); w[FAN] = 0.3; w[LRZ] = -0.5 * up;
    w[PITCH] = 0.1 * up; w[YAW] = 0; w[ROLL] = 0; w[LEAN] = 0.05 * up; w[BROW] = -0.42; w[GAZE] = striking ? 1 : span(k, 0.45, 1) * 0.3;
  } else if (move === 4 && active) {
    // The gulp at the end of it.
    const up = winding ? easeOut(k * 1.4) : 1, pull = striking ? Math.sin(since * 7) : 0, gulp = striking ? span(since, e.dur - 0.3, e.dur) : 0;
    w[HX] = mix(REST_R[0], -13.5, up) + pull * 0.5; w[HY] = mix(REST_R[1], 6.5, up); w[HZ] = mix(REST_R[2], 6, up);
    w[LX] = mix(REST_L[0], 13.5, up) - pull * 0.5; w[LY] = mix(REST_L[1], 10, up); w[LZ] = mix(REST_L[2], 6, up);
    w[HRZ] = -0.65 * up; w[HRY] = 0.5 * up; w[LRZ] = -0.7 * up; w[LRY] = -0.45 * up; w[FAN] = mix(0.75, 0.2, up);
    w[LEAN] = -0.1 * up; w[PITCH] = -0.14 * up + pull * 0.03; w[YAW] = p.look * 0.2; w[ROLL] = pull * 0.04; w[MAW] = up * (1 + pull * 0.12) * (1 - gulp); w[HUNCH] = 0.8 * up - gulp * 1.8;
    w[PITCH] = w[PITCH]! + gulp * 0.5; w[HX] = w[HX]! + gulp * 8; w[LX] = w[LX]! - gulp * 8; w[HZ] = w[HZ]! + gulp * 3; w[LZ] = w[LZ]! + gulp * 3;
  } else if (move === 5 && active) {
    // Arms crossed over itself, one in front of the other, and shaking. Then it beats time.
    const up = winding ? easeOut(k * 1.5) : 1, shake = Math.sin(t * 31) * 0.2 * up;
    // Each beat of the pattern lands 1.6 s after the last was marked: a hand lifts, and comes down with it.
    const at = striking ? since - 1.6 + 1.25 : 0, beat = (at % 1.25) / 1.25, lift = striking ? span(beat, 0.3, 0.8) * (1 - clamp((beat - 0.88) / 0.12) ** 2) : 0;
    const right = Math.floor(at / 1.25) % 2 === 0;
    w[HX] = mix(REST_R[0], 3.6, up) + shake; w[HY] = mix(REST_R[1], 0, up) + (right ? lift * 4 : 0); w[HZ] = mix(REST_R[2], 8, up);
    w[LX] = mix(REST_L[0], -3.6, up) - shake; w[LY] = mix(REST_L[1], 2.6, up) + (right ? 0 : lift * 4); w[LZ] = mix(REST_L[2], 11, up);
    w[HRZ] = -0.55 * up; w[LRZ] = 1.15 * up; w[FAN] = 0.3; w[HRY] = 0; w[LRY] = 0;
    w[PITCH] = 0.14 * up; w[ROLL] = shake * 0.25 + lift * (right ? 0.09 : -0.09); w[HUNCH] = 1.2 * up; w[BROW] = -0.45;
  } else if (move === 9 && state === 'recover') {
    // Takes hold of its own wrapping, and pulls.
    const grab = span(k, 0, 0.18), rip = span(k, 0.3, 0.42), back = span(k, 0.78, 1), shake = Math.sin(t * 33) * (k < 0.32 ? 0.22 : 0);
    const hold = (rest: number, chest: number, apart: number) => mix(mix(mix(rest, chest, grab), apart, rip), rest, back);
    w[HX] = hold(w[HX]!, -3.2, -12.5) + shake; w[HY] = hold(w[HY]!, 1, 9.5); w[HZ] = hold(w[HZ]!, 8.2, 4.5);
    w[LX] = hold(w[LX]!, 3.6, 12.5) - shake; w[LY] = hold(w[LY]!, 5, 12); w[LZ] = hold(w[LZ]!, 8.4, 4.5);
    w[HRZ] = hold(0.06, -0.3, -0.9); w[LRZ] = hold(-0.12, 0.3, -0.9); w[FAN] = 0.4;
    w[LEAN] = hold(0, 0.2, -0.16); w[PITCH] = hold(0.04, 0.45, -0.4); w[HUNCH] = hold(0, -1, 1.4); w[ROLL] = shake * 0.3; w[YAW] = 0;
    w[MAW] = span(k, 0.34, 0.46) * (1 - back); w[BROW] = 0.3;
  }
  if (state === 'arrive') {
    // Head down the whole way up; its face is the last thing to come.
    const face = span(k, 0.72, 1);
    w[PITCH] = mix(0.75, 0, face); w[YAW] = p.look * 0.45 * face; w[HUNCH] = 1 - face; w[BROW] = 0.16;
    w[HY] = w[HY]! - 3 * (1 - span(k, 0.5, 0.95)); w[LY] = w[LY]! - 3 * (1 - span(k, 0.6, 1));
  } else if (state === 'dying') {
    // It stops, and looks at you.
    const look = span(k, 0, 0.14), fold = span(k, 0.34, 0.62);
    w.set([mix(REST_R[0], -9, look), 0, mix(REST_R[2], 7, look), 0, 0.25, 0, mix(REST_L[0], 8.5, look), mix(REST_L[1], 3.2, look), 7, mix(0, 0.5, look), -0.25, -0.3,
      mix(0, -0.06, look) + fold * 0.7, p.look * 0.6 * (1 - fold), 0.12 * look, fold * 0.2, mix(0.75, 1.1, look), 0.3, 0, 0, -fold]);
  }
}

/** How quickly each channel gets there, in seconds. */
function pace(e: Enemy): number {
  if (e.state === 'attack') return e.move === 2 || (e.move === 0 && e.t < 0.3) ? 0.001 : 0.09;
  if (e.state === 'windup' && e.move === 2 && e.t > e.dur * 0.85) return 0.001;
  return e.state === 'windup' ? 0.1 : e.state === 'dying' ? 0.2 : 0.24;
}

function pose(rig: Rig, e: Enemy, p: Pose): void {
  let st = states.get(rig);
  const dt = st ? p.t - st.t : -1, fresh = !st || dt < 0 || dt > 0.5;
  if (!st) states.set(rig, (st = { now: new Float32Array(CHANNELS), want: new Float32Array(CHANNELS), t: 0, aimX: e.aimX, aimZ: e.aimZ }));
  st.t = p.t;
  const { want, now } = st, { state, move } = e, k = p.k;
  targets(want, st, e, p);
  const blend = fresh ? 1 : 1 - Math.exp(-dt / pace(e));
  for (let i = 0; i < CHANNELS; i++) now[i] = now[i]! + (want[i]! - now[i]!) * blend;
  const v = (i: number) => now[i]!, dying = state === 'dying' ? k : 0, tearing = state === 'recover' && move === 9;
  const phase = e.phase ?? 0;
  // How far each tear has got: they open as it pulls, and stay.
  const split = phase > 1 || (phase === 1 && !tearing) ? 1 : phase === 1 ? span(k, 0.3, 0.5) : 0;
  const open = phase > 2 || (phase === 2 && !tearing) ? 1 : phase === 2 ? span(k, 0.3, 0.55) : 0;

  // At the end it comes apart, piece by piece, and goes under.
  const apart = span(dying, 0.42, 0.8), sink = clamp((dying - 0.5) / 0.5) ** 2;

  // ---------- Body ----------
  const gap = split * 0.28 + open * 0.22 + apart * 2.2, hunch = v(HUNCH);
  for (const [name, s] of [['shL', 1], ['shR', -1]] as const) {
    rig.turn(name, v(LEAN) * 0.7 + apart * 0.2, 0, -s * (split * 0.035 + open * 0.02 + apart * 0.6) + s * hunch * 0.018);
    rig.shift(name, s * gap, hunch * 0.3 - sink * (s > 0 ? 11 : 13), 0);
  }
  rig.turn('lower', apart * -0.25);
  rig.shift('lower', 0, -sink * 9, 0);
  // The lamp goes out as it opens.
  const lit = split * (0.96 + Math.sin(p.t * 2.2) * 0.04) * (1 - span(dying, 0.3, 0.55));
  rig.size('core', lit, lit * (1 + open * 0.05), lit);
  for (const n of ['splitL', 'splitR', 'splitLow']) rig.size(n, split > 0.02 ? 1 : 0, split > 0.02 ? 1 : 0, split);
  rig.size('hole', open, open, open ? 1 : 0);
  for (const s of [-1, 1]) {
    const n = `seal${s}`;
    // Cracked by the first tear; thrown off by the second.
    rig.turn(n, 0, 0, -s * (split * 0.18 + open * 1.1));
    rig.shift(n, s * (split * 0.3 + open * 2.9), -open * 2.6 - sink * 4, open * 0.3);
    rig.size(n, 1 - open * 0.35);
  }
  for (let i = 0; i < STRIPS; i++) {
    const n = `strip${i}`, sway = Math.sin(p.t * 1.7 + i * 2.1);
    rig.size(n, open, open, open);
    rig.turn(n, sway * 0.09 - 0.03, 0, Math.sin(p.t * 1.1 + i) * 0.07 - apart * (i % 2 ? 0.8 : -0.8));
  }

  // ---------- Head ----------
  rig.turn('neck', v(LEAN), v(YAW) * 0.45);
  rig.turn('head', v(PITCH) - (e.sinceHurt < 0.2 && !dying ? (0.2 - e.sinceHurt) * 0.3 : 0), v(YAW) * 0.55, v(ROLL) + apart * 0.35);
  rig.shift('neck', 0, hunch * 0.15 - sink * 14, v(LEAN) * 3);
  rig.turn('cap', -apart * 0.3, 0, Math.sin(p.t * 1.25 - 2) * 0.035 + apart * 0.5);
  // The cap stays up a moment after its owner.
  const bob = span(dying, 0.45, 0.7);
  rig.shift('cap', bob * 1.6, sink * 11 - bob * 6.5 * (1 - span(dying, 0.75, 1)) - span(dying, 0.82, 1) * 4, bob * 2);
  const face = rig.bone('face');
  face.position.x += clamp(p.look - v(YAW), -0.6, 0.6) * 0.3;
  for (const s of [-1, 1]) {
    rig.turn(`brow${s}`, 0, 0, -s * v(BROW));
    rig.shift(`brow${s}`, 0, v(BROW) < 0 ? v(BROW) * 0.8 : 0, 0);
    rig.turn(`tache${s}`, 0, 0, s * (Math.sin(p.t * 1.25) * 0.03 + v(MAW) * 0.35 - (dying ? 0.12 : 0)));
  }
  const maw = v(MAW);
  rig.size('maw', maw * (1 + Math.sin(p.s * 9) * 0.04), maw, maw > 0.02 ? 1 : 0);
  rig.size('corner', 1, 1, 1);
  rig.turn('corner', -open * 0.5, 0, open * 0.95);
  rig.shift('corner', -open * 0.4, -open * 0.9, open * 0.2);
  rig.size('peek', open, open, open ? 1 : 0);
  rig.size('rear', split > 0.3 && dying < 0.35 ? split : 0);
  const gaze = v(GAZE);
  rig.size('gaze', gaze > 0.02 ? 1 : 0, gaze > 0.02 ? 1 : 0, gaze > 0.02 ? 1 : 0);
  if (gaze > 0.02 && gaze < 0.95) rig.size('gaze', gaze, gaze, gaze * 2);
  rig.size('gazeBack', split > 0.5 && gaze > 0.95 ? 1 : 0);
  // The beam's end stays on the water however the head is carried.
  rig.turn('gaze', -v(PITCH) - v(LEAN), 0, -v(ROLL));

  // ---------- Expressions ----------
  const shut = (state === 'arrive' && k < 0.86) || (tearing && k < 0.34) || dying > 0.5;
  const sad = dying > 0.1 && !shut;
  rig.express(shut ? 'shut' : sad ? 'idle' : state === 'windup' || state === 'attack' || tearing ? 'pin' : 'idle');
  rig.size('plead', sad ? 1 : 0);
  if (sad) rig.size('face:idle', 0);

  // ---------- Hands ----------
  const squash = state === 'attack' && (move === 0 || move === 2) && e.t > 0.14 && e.t < 0.45 ? Math.sin(((e.t - 0.14) / 0.31) * Math.PI) * 0.22 : 0;
  const hr = rig.bone('hr'), hl = rig.bone('hl');
  hr.position.set(v(HX) - apart * 1.5, v(HY) - sink * 10, v(HZ));
  hr.rotation.set(v(HRX) + apart * 0.3, v(HRY), v(HRZ) + apart * 0.7);
  hr.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
  hl.position.set(v(LX) + apart * 1.5, v(LY) - sink * 12, v(LZ));
  hl.rotation.set(v(LRX) + apart * 0.4, v(LRY), v(LRZ) - apart * 0.8);
  // Thrown letters leave the fan and are dealt back in.
  const thrown = move === 1 && state === 'attack';
  for (let i = 0; i < ENVELOPES; i++) {
    const n = `env${i}`, off = i - (ENVELOPES - 1) / 2, deal = thrown ? (e.t * 3.5 + i / ENVELOPES) % 1 : 0;
    const gone = span(dying, 0.3 + i * 0.03, 0.75 + i * 0.03);
    rig.turn(n, gone * (i % 3 - 1) * 2, gone * off, -off * v(FAN) * 0.26 + Math.sin(p.t * 1.9 + i) * 0.025 - gone * off * 0.5);
    if (deal) rig.shift(n, 0, deal * deal * 3, deal * 2);
    if (gone) rig.shift(n, off * gone * 2.2, gone * (6 + (i % 3) * 2.5), gone * (i % 2 ? 3 : -2));
    rig.size(n, (1 - deal * deal * 0.8) * (1 - span(gone, 0.6, 1)));
  }

  // ---------- Water off it ----------
  const rising = state === 'arrive' ? 1 - span(k, 0.85, 1) : 0;
  for (let i = 0; i < DRIPS; i++) {
    const n = `drip${i}`, fall = (p.t * 1.1 + i * 0.37) % 1;
    rig.size(n, rising * (1 - fall * 0.5));
    if (rising) rig.shift(n, 0, -fall * fall * 9, 0);
  }

  // ---------- Its own lamps: itself, and each hand ----------
  if (p.dark > 0.15 && state !== 'dying') {
    const s = Math.sin(e.heading), c = Math.cos(e.heading), at = (x: number, z: number, r: number, strength: number) => lights.add(e.x + x * c + z * s, e.z - x * s + z * c, r, strength);
    at(0, 4, 21, 0.6);
    at(v(HX), v(HZ), 9, 0.6);
    at(v(LX), v(LZ), 9, 0.6);
  }
}

export const sender: Species = { r: 7, ride: 0, mark: 7.2, own: true, build: buildSender, pose };
