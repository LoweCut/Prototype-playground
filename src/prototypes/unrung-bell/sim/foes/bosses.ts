import { move, step, string, type GroundSpec, type KindSpec, type Volley } from './data';

const lunge = (dist: number, lead = 0.22, air?: number) => ({ dist, lead, air });
const wave = (radius: number, warn: number, damage: number): GroundSpec => ({ kind: 'shockwave', where: 'self', radius, warn, life: 0.8, damage });

// ---- The Threadbare General: the parry teacher. Clean beats, one held blow, one red thrust.

const gR = move('cutR', 'slashR', 0.55, 2.8, 14, { lunge: lunge(1.8) });
const gL = move('cutL', 'slashL', 0.55, 2.8, 14, { lunge: lunge(1.8) });
const gRq = move('quickR', 'slashR', 0.38, 2.8, 13, { lunge: lunge(1.5, 0.2) });
const gLq = move('quickL', 'slashL', 0.38, 2.8, 13, { lunge: lunge(1.5, 0.2) });
const gPoke = move('poke', 'thrust', 0.6, 3.4, 14, { arc: 0.6, lunge: lunge(2.0) });
const gPokeQ = move('pokeQ', 'thrust', 0.38, 3.4, 13, { arc: 0.6, lunge: lunge(1.6, 0.2) });
const gHeld = move('heldChop', 'overhead', 0.95, 3.0, 22, { force: 0.7, down: true, lunge: lunge(2.2, 0.25) });
const gHeldRise = move('heldRise', 'rise', 0.9, 3.0, 20, { force: 0.7, lunge: lunge(2.2, 0.25) });
const gSweep = move('bannerSweep', 'sweep', 0.7, 3.2, 17, { arc: 2.0, lunge: lunge(1.4) });
const gSweepQ = move('sweepQ', 'sweep', 0.45, 3.2, 16, { arc: 2.0, lunge: lunge(1.4, 0.2) });
const gRed = move('redThrust', 'thrust', 1.05, 3.6, 30, { fury: true, force: 1, down: true, arc: 0.55, lunge: lunge(4, 0.25) });
const gRedSweep = move('redSweep', 'sweep', 0.95, 3.3, 28, { fury: true, force: 0.9, down: true, arc: 2.0, lunge: lunge(2, 0.25) });
const gLeap = move('leap', 'leap', 0.85, 3.0, 20, { force: 0.7, push: 1.5, lunge: lunge(11, 0.5, 1.8) });
const gSpin = move('wheel', 'spin', 0.55, 3.0, 15, { arc: Math.PI, push: 1 });

export const general: KindSpec = {
  name: 'The Threadbare General', health: 2300, radius: 0.55, height: 2.1, head: 0.26, worth: 500, boss: true, light: false,
  speed: 3.6, range: 3.0, poiseMul: 0.4,
  strings: [
    string('pair', 0, 4.5, 3, 1.3, [step(gL, 0.25), step(gRq)]),
    string('reap', 0, 4.5, 3, 1.6, [step(gR, 0.18), step(gLq, 0.18), step(gHeld)]),
    string('march', 1.5, 6, 2, 1.7, [step(gPoke, 0.18), step(gPokeQ, 0.18), step(gRq, 0.18), step(gHeldRise)]),
    string('banner', 1, 5.5, 1.5, 1.6, [step(gSweep, 0.2), step(gHeld)]),
    string('pierce', 1, 7, 1.5, 1.8, [step(gR, 0.2), step(gRed)], { punish: true }),
    string('vault', 4.5, 30, 3, 1.3, [step(gLeap, 0.25), step(gLq)], { punish: true }),
    string('wheel', 0, 3.5, 0.5, 1.3, [step(gSpin, 0.2), step(gRq)], { turn: true }),
    string('five', 0, 5, 4, 2.0, [step(gR, 0.15), step(gLq, 0.15), step(gRq, 0.15), step(gPokeQ, 0.15), step(gHeld)], { phase: 2 }),
    string('skyfall', 4, 30, 3, 1.6, [step(gLeap, 0.2), step(gSweepQ, 0.2), step(gHeldRise)], { phase: 2, punish: true }),
    string('redTide', 0, 6, 2.5, 1.7, [step(gPoke, 0.18), step(gLq, 0.2), step(gRedSweep)], { phase: 2 }),
  ],
};

// ---- The Faceless Abbot: beads to send back, ground to keep off, a short censer staff up close.

const beads = (at: number[]): Volley => ({ kind: 'bead', speed: 9, damage: 14, radius: 0.22, homing: 1.1, force: 0.3, at });
const volley = (name: string, windup: number, at: number[]) => move(name, 'cast', windup, 0, 0, { active: at[at.length - 1]! + 0.2, volley: beads(at) });
const aThree = volley('threeAndOne', 0.8, [0, 0.45, 0.9, 1.75]);
const aPairs = volley('pairs', 0.75, [0, 0.35, 1.25, 1.6]);
const aTwo = volley('parting', 0.55, [0, 0.55]);
const aSeven = volley('seven', 0.9, [0, 0.36, 0.72, 1.5, 1.86, 2.22, 3.1]);
const aFive = volley('five', 0.8, [0, 0.5, 1.0, 1.5, 2.45]);
const aR = move('censerR', 'slashR', 0.65, 3.0, 22, { lunge: lunge(1.6, 0.25) });
const aL = move('censerL', 'slashL', 0.45, 3.0, 22, { lunge: lunge(1.6) });
const aChop = move('censerDrop', 'overhead', 1.0, 3.2, 31, { force: 0.8, down: true, lunge: lunge(2, 0.25) });
const aWheel = move('censerWheel', 'spin', 0.5, 3.0, 23, { arc: Math.PI, push: 1.5 });
const aPoke = move('censerPoke', 'thrust', 0.9, 3.5, 26, { arc: 0.6, lunge: lunge(2.5, 0.25) });
const ash: GroundSpec = { kind: 'ash', where: 'self', radius: 3.0, warn: 1.0, life: 2.5, damage: 11 };
const aAsh = move('ashSleeve', 'sweep', 0.65, 3.0, 17, { arc: 1.8, push: 2, ground: [ash] });
const aFire = move('pyre', 'cast', 0.9, 0, 0, { active: 0.3, ground: [{ kind: 'fire', where: 'hero', radius: 1.6, warn: 1.0, life: 2, damage: 22, extra: 3 }] });
const aShove = move('shove', 'kick', 0.55, 2.4, 13, { push: 3 });
const aBlinkIn = move('veilIn', 'cast', 0.55, 0, 0, { active: 0.15, blink: 3.0 });
const aBlinkOut = move('veilOut', 'cast', 0.45, 0, 0, { active: 0.15, blink: 9 });
const aGrab = move('embrace', 'grab', 1.1, 2.8, 44, { fury: true, force: 1, down: true, arc: 0.8, lunge: lunge(5, 0.3) });

export const abbot: KindSpec = {
  name: 'The Faceless Oracle', health: 2900, radius: 0.7, height: 3.0, head: 0.34, worth: 700, boss: true, light: false,
  speed: 2.6, range: 6, poiseMul: 0.45,
  strings: [
    string('threeAndOne', 4, 30, 3, 1.5, [step(aThree)], { phase: 1, punish: true }),
    string('pairs', 3.5, 30, 2.5, 1.5, [step(aPairs)]),
    string('censer', 0, 5, 3, 1.7, [step(aR, 0.2), step(aL, 0.18), step(aChop)]),
    string('sleeve', 0, 4.5, 2, 1.5, [step(aAsh, 0.3), step(aPoke)]),
    string('pyre', 3, 30, 1.5, 1.2, [step(aFire, 0.9), step(aTwo)]),
    string('veil', 4.5, 30, 2, 1.6, [step(aBlinkIn, 0.05), step(aR, 0.2), step(aL)], { punish: true }),
    string('retreat', 0, 4, 2.5, 1.2, [step(aShove, 0.15), step(aBlinkOut, 0.1), step(aTwo)]),
    string('seven', 3.5, 30, 4, 1.8, [step(aSeven)], { phase: 2, punish: true }),
    string('embrace', 0, 7, 3, 1.9, [step(aL, 0.2), step(aGrab)], { phase: 2 }),
    string('procession', 3, 30, 3, 1.7, [step(aBlinkIn, 0.05), step(aChop, 0.2), step(aWheel, 0.2), step(aPoke)], { phase: 2 }),
    string('rosary', 4, 30, 2, 1.6, [step(aFive)], { phase: 2 }),
  ],
};

// ---- Old Bell-Eater: weight first, then the cracked bell's long rhythms.

const bR = move('pawR', 'slashR', 0.75, 3.6, 23, { push: 1, lunge: lunge(2.0, 0.28) });
const bL = move('pawL', 'slashL', 0.48, 3.6, 23, { push: 1, lunge: lunge(2.0, 0.25) });
const bRq = move('quickPawR', 'slashR', 0.42, 3.6, 22, { lunge: lunge(1.8, 0.22) });
const bLq = move('quickPawL', 'slashL', 0.42, 3.6, 22, { lunge: lunge(1.8, 0.22) });
const bChop = move('hammer', 'overhead', 0.8, 3.6, 28, { force: 0.6, lunge: lunge(1.8, 0.28) });
const bSlam = move('heldSlam', 'slam', 1.1, 3.8, 35, { force: 0.9, down: true, lunge: lunge(2.5, 0.3), ground: [wave(8, 0.45, 22)] });
const bSweep = move('lowSweep', 'sweep', 0.5, 3.8, 23, { arc: 2.0, lunge: lunge(1.6, 0.25) });
const bPounce = move('pounce', 'leap', 1.0, 3.4, 31, { force: 0.8, down: true, arc: 1.6, lunge: lunge(14, 0.6, 2.5), ground: [wave(7, 0.25, 18)] });
const bSpin = move('roll', 'spin', 0.65, 3.6, 23, { arc: Math.PI, push: 2 });
const bToll = move('toll', 'roar', 1.0, 0, 0, { active: 1.0, ground: [wave(11, 0, 22), wave(11, 0.85, 22)] });
const disc = (at: number[]): Volley => ({ kind: 'ring', speed: 10, damage: 22, radius: 0.5, homing: 0.5, force: 0.4, at });
const discs = (name: string, windup: number, at: number[]) => move(name, 'throw', windup, 0, 0, { active: at[at.length - 1]! + 0.2, volley: disc(at) });
const bDiscs = discs('discs', 0.85, [0, 0.6, 1.7]);
const bCarillon = discs('carillon', 0.95, [0, 0.45, 0.9, 1.35, 2.4]);
const bCharge = move('charge', 'charge', 1.15, 2.6, 42, { fury: true, force: 1, down: true, arc: 1.2, active: 0.8, rush: 14, push: 3 });
const bRedSlam = move('knell', 'slam', 1.1, 3.9, 42, { fury: true, force: 1, down: true, lunge: lunge(3, 0.3), ground: [wave(9, 0.5, 22)] });

export const belleater: KindSpec = {
  name: 'Old Bell-Eater', health: 3800, radius: 1.3, height: 3.6, head: 0.55, worth: 1200, boss: true, light: false,
  speed: 3.2, range: 3.6, poiseMul: 0.5,
  strings: [
    string('paws', 0, 5.5, 3, 1.8, [step(bR, 0.2), step(bL, 0.25), step(bSlam)]),
    string('hammer', 0, 5.5, 2, 1.8, [step(bChop, 0.25), step(bSlam)]),
    string('toll', 3, 11, 1.5, 1.6, [step(bToll)], { phase: 1 }),
    string('discs', 5.5, 30, 3, 1.3, [step(bDiscs)], { phase: 1, punish: true }),
    string('pounce', 5.5, 30, 3, 1.5, [step(bPounce, 0.5), step(bL)], { punish: true }),
    string('roll', 0, 4.5, 1, 1.5, [step(bSpin, 0.25), step(bL)], { turn: true }),
    string('peal', 0, 6, 4, 2.4, [step(bR, 0.15), step(bLq, 0.15), step(bRq, 0.15), step(bLq, 0.15), step(bSlam)], { phase: 2 }),
    string('stampede', 5, 30, 3, 2.2, [step(bCharge, 0.4), step(bChop)], { phase: 2, punish: true }),
    string('carillon', 5.5, 30, 2.5, 1.9, [step(bCarillon)], { phase: 2 }),
    string('knell', 0, 6.5, 3, 2.4, [step(bChop, 0.2), step(bSweep, 0.25), step(bRedSlam)], { phase: 2 }),
  ],
};

// ---- stand-ins until their own strings are written

export const gaoler: KindSpec = { ...general, name: 'The Tide-Gaoler', health: 2500, radius: 0.9, height: 3.0, worth: 600 };
export const smith: KindSpec = { ...belleater, name: 'Brasshand', health: 3000, radius: 1.0, height: 3.2, worth: 750 };
export const huntress: KindSpec = { ...general, name: 'The Marble Huntress', health: 3000, radius: 0.5, height: 2.2, worth: 850 };
