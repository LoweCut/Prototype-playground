import { move, step, string, type KindSpec, type Volley } from './data';

const lunge = (dist: number, lead = 0.2) => ({ dist, lead });

// ---- howler: two or three cuts, the last one held back

const hR = move('cut', 'slashR', 0.55, 2.0, 12, { lunge: lunge(1.4) });
const hL = move('backcut', 'slashL', 0.38, 2.0, 12, { lunge: lunge(1.2) });
const hLate = move('late', 'overhead', 0.9, 2.1, 17, { force: 0.6, lunge: lunge(1.6, 0.22) });
const hOpen = move('feelCut', 'slashL', 0.5, 2.0, 12, { lunge: lunge(1.2) });
const hHook = move('hook', 'rise', 0.9, 2.1, 16, { force: 0.6, lunge: lunge(1.6, 0.22) });
const hPounce = move('pounce', 'thrust', 0.75, 2.1, 14, { lunge: { dist: 4.5, lead: 0.3 } });

export const howler: KindSpec = {
  name: 'Wretch', health: 80, radius: 0.4, height: 1.7, head: 0.22, worth: 40, boss: false, light: true,
  speed: 3.6, range: 2.0, poiseMul: 1.3,
  strings: [
    string('twice', 0, 3.2, 3, 1.3, [step(hR, 0.2), step(hLate)]),
    string('thrice', 0, 3.0, 2, 1.4, [step(hOpen, 0.15), step(hR, 0.15), step(hHook)]),
    string('pounce', 3.0, 7, 2, 1.3, [step(hPounce, 0.2), step(hL)]),
  ],
};

// The first one met: slow, one or two cuts, each plainly announced.
const hSlow = move('feelCut', 'slashL', 0.8, 2.0, 10, { lunge: lunge(1.2, 0.25) });
const hSlowR = move('cut', 'slashR', 0.8, 2.0, 10, { lunge: lunge(1.4, 0.25) });
const hSlowLate = move('late', 'overhead', 1.15, 2.1, 14, { force: 0.6, lunge: lunge(1.6, 0.25) });

export const firstHowler: KindSpec = {
  ...howler, speed: 2.8,
  strings: [
    string('one', 0, 3.2, 2, 1.8, [step(hSlow)]),
    string('two', 0, 3.2, 3, 1.8, [step(hSlowR, 0.5), step(hSlowLate)]),
    string('pounceOne', 3.0, 7, 2, 1.8, [step(hPounce)]),
  ],
};

// ---- lantern: slow embers to send back

const ember = (at: number[]): Volley => ({ kind: 'lantern', speed: 8, damage: 12, radius: 0.28, homing: 0.9, force: 0.4, at });
const lOne = move('ember', 'cast', 0.9, 0, 0, { active: 0.25, volley: ember([0]) });
const lTwo = move('embers', 'cast', 0.95, 0, 0, { active: 1.0, volley: ember([0, 0.8]) });
const lSwat = move('swat', 'slashR', 0.7, 1.6, 8);

export const lantern: KindSpec = {
  name: 'Brazier Shade', health: 65, radius: 0.4, height: 1.7, head: 0.3, worth: 45, boss: false, light: true,
  speed: 2.2, range: 8, shy: 5, poiseMul: 1.4,
  strings: [
    string('ember', 2.5, 15, 3, 1.4, [step(lOne)]),
    string('embers', 3.5, 15, 2, 1.6, [step(lTwo)]),
    string('swat', 0, 2.2, 3, 1.5, [step(lSwat)]),
  ],
};

// ---- crane: feathers in twos, and a swoop that brings it within reach

const feathers: Volley = { kind: 'feather', speed: 11, damage: 8, radius: 0.18, force: 0.25, at: [0, 0.36] };
const cFeathers = move('feathers', 'throw', 0.75, 0, 0, { active: 0.5, volley: feathers });
const cSwoop = move('swoop', 'thrust', 0.95, 1.7, 14, { active: 0.2, dive: true, lunge: { dist: 9, lead: 0.4, stop: 1.0 } });

export const crane: KindSpec = {
  name: 'Bronze Harpy', health: 45, radius: 0.6, height: 0.8, head: 0.3, worth: 35, boss: false, light: true,
  speed: 3.4, range: 6.5, shy: 3.5, poiseMul: 1.5, hover: 3,
  strings: [
    string('feathers', 2, 14, 3, 1.0, [step(cFeathers)]),
    string('swoop', 0, 10, 2, 1.3, [step(cSwoop)]),
  ],
};

// ---- drummer: slow, long, heavy

const wave = (radius: number, warn: number, damage: number) => ({ kind: 'shockwave' as const, where: 'self' as const, radius, warn, life: 0.7, damage });
const dClub = move('club', 'overhead', 0.85, 2.8, 20, { force: 0.6, push: 1.5, lunge: lunge(1.2, 0.25) });
const dBoom = move('boom', 'slam', 1.1, 2.6, 24, { force: 0.8, down: true, arc: 1.0, ground: [wave(5, 0.4, 14)] });
const dSwing = move('swing', 'sweep', 0.8, 2.9, 17, { arc: 1.9, push: 1.5, lunge: lunge(1.2, 0.25) });
const dBack = move('return', 'slashL', 0.6, 2.9, 17, { arc: 1.7, push: 1.5, lunge: lunge(1.4, 0.25) });
const dFury = move('split', 'slam', 1.15, 3.1, 32, { fury: true, force: 1, down: true, arc: 0.9, lunge: { dist: 2.5, lead: 0.3 } });
const dBeat = move('beat', 'roar', 1.0, 0, 0, { active: 0.3, ground: [wave(7, 0, 15)] });

export const drummer: KindSpec = {
  name: 'Drumbearer', health: 300, radius: 0.8, height: 1.5, head: 0.3, worth: 120, boss: false, light: false,
  speed: 2.0, range: 2.8, poiseMul: 0.8,
  strings: [
    string('club', 0, 4, 3, 1.6, [step(dClub, 0.2), step(dBoom)]),
    string('swings', 0, 3.8, 2, 1.4, [step(dSwing, 0.15), step(dBack)]),
    string('split', 1.5, 5, 1.5, 1.8, [step(dFury)]),
    string('beat', 3, 7, 1.5, 1.6, [step(dBeat)]),
  ],
};

// ---- warden: behind its shield until it strikes, so its strikes and their recovery are the openings

const wJab = move('jab', 'thrust', 0.65, 3.0, 14, { arc: 0.55, lunge: lunge(1.5) });
const wJabQ = move('jabAgain', 'thrust', 0.4, 3.0, 13, { arc: 0.55, lunge: lunge(1.3) });
const wBash = move('bash', 'kick', 0.6, 2.0, 10, { push: 2.5, arc: 1.0, lunge: lunge(1.6, 0.25) });
const wSweep = move('chainSweep', 'sweep', 0.85, 3.0, 17, { arc: 1.9, lunge: lunge(1.0, 0.25) });
const wHigh = move('highSpear', 'overhead', 1.0, 3.0, 19, { force: 0.6, lunge: lunge(1.6, 0.25) });
const wCharge = move('shieldRush', 'thrust', 0.85, 2.4, 15, { push: 2, lunge: lunge(4.5, 0.35) });

export const warden: KindSpec = {
  name: 'Chain Warden', health: 170, radius: 0.5, height: 1.9, head: 0.24, worth: 80, boss: false, light: false,
  speed: 2.2, range: 2.4, poiseMul: 1.1, shield: true, turnRate: 2.6, rest: 0.8,
  strings: [
    string('jabs', 0, 3.4, 3, 1.5, [step(wJab, 0.2), step(wJabQ)]),
    string('bash', 0, 2.8, 2, 1.6, [step(wBash, 0.25), step(wJabQ)]),
    string('sweep', 0, 3.2, 2, 1.7, [step(wSweep)]),
    string('held', 0, 3.4, 1.5, 1.8, [step(wJab, 0.3), step(wHigh)]),
    string('rush', 3.2, 7, 2, 1.6, [step(wCharge)]),
  ],
};

// ---- hound: in, bite, out again

const dSnap = move('snap', 'thrust', 0.55, 1.7, 9, { arc: 0.9, lunge: lunge(2.4) });
const dSnapQ = move('snapAgain', 'slashL', 0.36, 1.7, 8, { lunge: lunge(1.4) });
const dSnapOut = move('tear', 'slashR', 0.46, 1.7, 10, { lunge: lunge(1.4), hop: 2.2 });
const dLeap = move('spring', 'leap', 0.8, 1.8, 14, { force: 0.5, arc: 1.3, lunge: { dist: 6, lead: 0.35, air: 0.9 } });

export const hound: KindSpec = {
  name: 'Cinder Hound', health: 55, radius: 0.45, height: 1.0, head: 0.24, worth: 40, boss: false, light: true,
  speed: 5.2, range: 2.6, poiseMul: 1.5, turnRate: 9, noticeTime: 0.7, retreat: 5.5, rest: 1.1,
  strings: [
    string('bite', 0, 3.0, 3, 0.9, [step(dSnapOut)]),
    string('worry', 0, 3.2, 2, 1.2, [step(dSnap, 0.15), step(dSnapQ, 0.15), step(dSnapOut)]),
    string('spring', 2.8, 7, 3, 1.2, [step(dLeap)]),
  ],
};

// ---- archer: a statue until neared, then slow heavy arrows that are worth sending back

const arrow = (at: number[]): Volley => ({ kind: 'arrow', speed: 12, damage: 18, radius: 0.22, homing: 0.5, force: 0.55, at });
const shaft = (name: string, windup: number, at: number[]) => move(name, 'shoot', windup, 0, 0, { active: at[at.length - 1]! + 0.25, volley: arrow(at) });
const mOne = shaft('loose', 1.0, [0]);
const mTwo = shaft('brace', 1.05, [0, 0.55]);
const mHeld = shaft('patient', 1.1, [0, 0.45, 1.35]);
const mSwipe = move('bowSwipe', 'slashR', 0.65, 2.0, 12, { push: 2, lunge: lunge(0.8) });
const mBack = move('bowBack', 'slashL', 0.45, 2.0, 11, { push: 2, hop: 2.5 });

export const archer: KindSpec = {
  name: 'Marble Archer', health: 110, radius: 0.45, height: 2.0, head: 0.24, worth: 70, boss: false, light: false,
  speed: 2.3, range: 9, shy: 5, poiseMul: 1.2, noticeTime: 0.85,
  strings: [
    string('loose', 3, 18, 3, 1.3, [step(mOne)]),
    string('brace', 3.5, 18, 2, 1.5, [step(mTwo)]),
    string('patient', 4.5, 18, 1.5, 1.8, [step(mHeld)]),
    string('swipe', 0, 2.5, 4, 1.5, [step(mSwipe, 0.15), step(mBack)]),
  ],
};

// ---- oarsman: a duel of long, wide, unhurried strokes, one of them held and one red

const oPull = move('pull', 'sweep', 0.95, 3.8, 21, { arc: 2.2, push: 1.5, lunge: lunge(1.6, 0.3) });
const oBack = move('backstroke', 'slashL', 0.65, 3.6, 20, { arc: 1.8, push: 1.5, lunge: lunge(1.6, 0.25) });
const oHeld = move('heldStroke', 'overhead', 1.3, 3.6, 33, { force: 0.8, down: true, arc: 0.8, lunge: lunge(2.2, 0.3) });
const oButt = move('pole', 'thrust', 0.75, 4.2, 18, { arc: 0.45, push: 2, lunge: lunge(1.4) });
const oChop = move('blade', 'slashR', 0.55, 3.6, 20, { arc: 1.5, lunge: lunge(1.4) });
const oTurn = move('eddy', 'spin', 0.75, 3.6, 17, { arc: Math.PI, push: 1.5 });
const oFury = move('floodStroke', 'sweep', 1.2, 4.0, 36, { fury: true, force: 1, down: true, arc: 2.4, lunge: lunge(2.5, 0.3) });
const oFar = move('wade', 'leap', 0.95, 3.6, 20, { force: 0.6, down: true, lunge: { dist: 7, lead: 0.45, air: 0.8 } });

export const oarsman: KindSpec = {
  name: 'The Oarsman', health: 1300, radius: 0.6, height: 2.6, head: 0.3, worth: 200, boss: false, light: false,
  speed: 2.2, range: 3.2, poiseMul: 0.65, turnRate: 4, rest: 0.45, elite: true,
  strings: [
    string('tide', 0, 4.5, 3, 1.8, [step(oPull, 0.3), step(oBack)]),
    string('held', 0, 4.5, 2, 1.7, [step(oHeld)]),
    string('crossing', 0, 4.5, 2, 2.0, [step(oPull, 0.25), step(oBack, 0.4), step(oHeld)]),
    string('pole', 1.5, 5, 2, 1.5, [step(oButt, 0.25), step(oChop)]),
    string('flood', 0, 4.8, 1, 2.2, [step(oFury)]),
    string('wade', 4.5, 10, 2, 1.6, [step(oFar)]),
    string('eddy', 0, 3.6, 0.6, 1.5, [step(oTurn)], { turn: true }),
  ],
};
