import { move, step, string, type GroundSpec, type KindSpec, type Move, type Volley } from './data';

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

// ---- The Tide-Gaoler: a weight on a long chain. Worst at four to seven metres; inside the chain's circle it has only shoves and elbows.

const INNER = 2.5;
const chain = (name: string, anim: 'sweep' | 'slashL' | 'slashR', windup: number, damage: number, extra: Partial<Move> = {}): Move =>
  move(name, anim, windup, 6.4, damage, { arc: 1.7, inner: INNER, push: 1, lunge: lunge(1.2, 0.25), ...extra });
const tR = chain('lashR', 'sweep', 0.8, 27);
const tL = chain('lashL', 'slashL', 0.52, 26);
const tRq = chain('flickR', 'slashR', 0.4, 24);
const tDrop = move('anchorDrop', 'overhead', 1.05, 6.2, 40, { force: 0.8, down: true, arc: 0.45, inner: INNER, ground: [{ ...wave(3.5, 0, 18), ahead: 5 }] });
const tHeld = move('heldAnchor', 'slam', 1.3, 6.0, 43, { force: 0.9, down: true, arc: 0.6, inner: INNER, ground: [wave(9, 0.45, 27)] });
const tWheel = move('chainWheel', 'spin', 0.75, 6.0, 27, { push: 1, arc: Math.PI, inner: 2 });
const tRed = chain('drowningArc', 'sweep', 1.15, 45, { fury: true, force: 1, down: true, arc: 2.2, lunge: lunge(2, 0.3) });
const tShove = move('keys', 'kick', 0.7, 2.6, 14, { push: 3.5, arc: 1.0 });
const tElbow = move('elbow', 'slashR', 0.7, 2.5, 18, { lunge: lunge(0.8) });
/** Elbows him clear and back to where the chain can swing. */
const tAway = move('stepOff', 'kick', 0.55, 2.6, 17, { push: 2.5, arc: 1.0, hop: 3 });
const tElbowL = move('elbowBack', 'slashL', 0.55, 2.5, 18, { lunge: lunge(0.8) });
const hook = (at: number[]): Volley => ({ kind: 'hook', speed: 13, damage: 27, radius: 0.42, homing: 0.5, force: 0.55, at });
const hooks = (name: string, windup: number, at: number[]) => move(name, 'throw', windup, 0, 0, { active: at[at.length - 1]! + 0.3, volley: hook(at) });
const tHook = hooks('hook', 0.85, [0]);
const tPair = hooks('twoHooks', 0.85, [0, 0.6]);
const tStorm = hooks('hookStorm', 0.9, [0, 0.45, 0.9, 1.8]);
const tFlood = move('flood', 'slam', 1.15, 0, 0, { active: 0.3, ground: [wave(11, 0.1, 26)] });
const tFloodQ = move('backwash', 'roar', 0.65, 0, 0, { active: 0.3, ground: [wave(11, 0.1, 26)] });

export const gaoler: KindSpec = {
  name: 'The Tide-Gaoler', health: 3300, radius: 0.9, height: 3.0, head: 0.36, worth: 600, boss: true, light: false,
  speed: 2.4, range: 5.2, poiseMul: 0.45, turnRate: 4.5,
  strings: [
    string('lashes', 2.2, 7.5, 3, 1, [step(tR, 0.3), step(tL)]),
    string('reel', 2.5, 7.5, 3, 1.3, [step(tL, 0.25), step(tRq, 0.45), step(tDrop)]),
    string('anchor', 2.5, 7.5, 2, 1.5, [step(tHeld)]),
    string('cast', 5, 30, 3, 0.6, [step(tHook)], { punish: true }),
    string('haul', 5.5, 30, 2.5, 1, [step(tPair, 0.5), step(tR)], { punish: true }),
    string('flood', 0, 8, 2, 1.05, [step(tFlood)]),
    string('keys', 0, 3, 3, 0.75, [step(tShove)]),
    string('elbows', 0, 3, 3, 0.95, [step(tElbow, 0.3), step(tElbowL)]),
    string('stepOff', 0, 3.2, 3, 0.25, [step(tAway, 0.2), step(tR)]),
    string('turnKey', 0, 6, 0.6, 0.9, [step(tWheel)], { turn: true }),
    string('bothEnds', 0, 7.5, 4, 1.3, [step(tR, 0.15), step(tElbowL, 0.15), step(tRq, 0.15), step(tWheel, 0.3), step(tDrop)], { phase: 2 }),
    string('tides', 0, 9, 2, 1.5, [step(tFlood, 0.6), step(tFloodQ)], { phase: 2 }),
    string('drowning', 2.2, 7.5, 2.5, 1.5, [step(tL, 0.25), step(tRed)], { phase: 2 }),
    string('storm', 5, 30, 3, 1, [step(tStorm, 0.35), step(tR)], { phase: 2, punish: true }),
  ],
};

// ---- Brasshand: a smith's rhythm, three quick beats and one held, with the floor left burning.

const sBeat = move('beat', 'overhead', 0.65, 3.6, 12, { lunge: lunge(1.6, 0.25) });
const sBeatL = move('beatBack', 'slashL', 0.4, 3.5, 10, { lunge: lunge(1.4) });
const sBeatR = move('beatOn', 'slashR', 0.4, 3.5, 10, { lunge: lunge(1.4) });
const coal = (radius: number, damage: number, extra = 0): GroundSpec => ({ kind: 'fire', where: 'self', radius, warn: 0.9, life: 2.5, damage, ahead: 2.6, extra });
const sHeld = move('heldBeat', 'slam', 1.2, 3.8, 20, { force: 0.9, down: true, lunge: lunge(2, 0.3), ground: [wave(6, 0.4, 10)] });
/** The same held blow once the head is white: it leaves coals where it lands. */
const sWhite = move('whiteBeat', 'slam', 1.2, 3.8, 21, { force: 0.9, down: true, lunge: lunge(2, 0.3), ground: [wave(6, 0.4, 10), coal(1.3, 10)] });
const sPunch = move('brassFist', 'thrust', 0.7, 3.4, 15, { arc: 0.6, push: 2.5, lunge: lunge(2.8, 0.25) });
const sHand = move('backhand', 'slashL', 0.5, 3.4, 12, { arc: 1.9, push: 2, lunge: lunge(1.4) });
const sSpin = move('tongs', 'spin', 0.7, 3.5, 12, { arc: Math.PI, push: 1.5 });
const sLeap = move('bellows', 'leap', 0.95, 3.4, 18, { force: 0.8, down: true, arc: 1.6, lunge: lunge(12, 0.6, 2.2), ground: [wave(6, 0.25, 11)] });
const sGrab = move('quench', 'grab', 1.15, 3.3, 26, { fury: true, force: 1, down: true, arc: 0.8, lunge: lunge(4.5, 0.3) });
const sFury = move('whiteFall', 'slam', 1.2, 3.9, 26, { fury: true, force: 1, down: true, arc: 1.3, lunge: lunge(2.5, 0.3), ground: [coal(1.6, 12, 4)] });
const slag = (at: number[]): Volley => ({ kind: 'slag', speed: 11, damage: 13, radius: 0.4, gravity: 9, force: 0.5, at });
const lob = (name: string, windup: number, at: number[]) => move(name, 'throw', windup, 0, 0, { active: at[at.length - 1]! + 0.2, volley: slag(at) });
const sSlag = lob('slag', 0.9, [0, 0.65]);
const sRain = lob('slagRain', 0.95, [0, 0.4, 0.8, 1.7]);
const sForge = move('forge', 'cast', 1.0, 0, 0, { active: 0.3, ground: [{ kind: 'fire', where: 'hero', radius: 1.6, warn: 1.0, life: 2.5, damage: 11, extra: 3 }] });

export const smith: KindSpec = {
  name: 'Brasshand', health: 2050, radius: 1.0, height: 3.2, head: 0.4, worth: 750, boss: true, light: false,
  speed: 2.8, range: 3.4, poiseMul: 0.45,
  strings: [
    string('threeAndHeld', 0, 5, 4, 2.2, [step(sBeat, 0.16), step(sBeatL, 0.16), step(sBeatR, 0.45), step(sHeld)]),
    string('stroke', 0, 5, 2.5, 1.7, [step(sBeat, 0.4), step(sHeld)]),
    string('fist', 0, 5, 3, 1.6, [step(sPunch, 0.25), step(sHand)]),
    string('anvil', 0, 5, 1.5, 1.9, [step(sHeld)]),
    string('quench', 0, 6, 1.5, 1.9, [step(sHand, 0.25), step(sGrab)]),
    string('slag', 5.5, 30, 3, 1.4, [step(sSlag)], { punish: true }),
    string('forge', 3, 30, 1.5, 1.3, [step(sForge, 0.6), step(sPunch)]),
    string('bellows', 5.5, 30, 3, 1.6, [step(sLeap, 0.3), step(sBeatL)], { punish: true }),
    string('tongs', 0, 4, 0.6, 1.5, [step(sSpin)], { turn: true }),
    string('whiteSong', 0, 5, 4, 2.4, [step(sBeat, 0.15), step(sBeatL, 0.15), step(sBeatR, 0.15), step(sHand, 0.15), step(sBeatR, 0.5), step(sWhite)], { phase: 2 }),
    string('whiteFall', 0, 6, 2.5, 2.3, [step(sPunch, 0.25), step(sBeatL, 0.3), step(sFury)], { phase: 2 }),
    string('slagRain', 5, 30, 3, 1.8, [step(sRain)], { phase: 2, punish: true }),
    string('kiln', 3, 30, 2, 2, [step(sForge, 0.5), step(sLeap, 0.25), step(sWhite)], { phase: 2 }),
  ],
};

// ---- The Marble Huntress: never where she was. Long dashes in, twin cuts, a step back and an arrow.

const hDash = move('pounceCut', 'thrust', 0.75, 3.0, 29, { arc: 0.8, lunge: lunge(11, 0.35) });
const hDashQ = move('dartCut', 'thrust', 0.45, 3.0, 24, { arc: 0.8, lunge: lunge(8, 0.3) });
const hR = move('crescentR', 'slashR', 0.5, 2.8, 24, { lunge: lunge(2.0) });
const hL = move('crescentL', 'slashL', 0.36, 2.8, 22, { lunge: lunge(1.8) });
const hRq = move('quickCrescent', 'slashR', 0.36, 2.8, 22, { lunge: lunge(1.8) });
const hStab = move('horn', 'thrust', 0.4, 3.3, 24, { arc: 0.55, lunge: lunge(2.2) });
const hHeld = move('fullMoon', 'rise', 0.9, 3.0, 35, { force: 0.7, down: true, lunge: lunge(2.5, 0.25) });
const hSpin = move('moonWheel', 'spin', 0.55, 3.0, 24, { arc: Math.PI, push: 1.5 });
const hSkip = move('skip', 'leap', 0.4, 0, 0, { active: 0.25, hop: 6 });
const hRed = move('neverMissed', 'thrust', 1.1, 3.4, 50, { fury: true, force: 1, down: true, arc: 0.7, lunge: lunge(13, 0.35) });
const marble = (at: number[]): Volley => ({ kind: 'arrow', speed: 14, damage: 22, radius: 0.2, homing: 0.6, force: 0.4, at });
const loose = (name: string, windup: number, at: number[]) => move(name, 'shoot', windup, 0, 0, { active: at[at.length - 1]! + 0.2, volley: marble(at) });
const hVolley = loose('three', 0.75, [0, 0.34, 0.68]);
const hBroken = loose('broken', 0.75, [0, 0.34, 1.25]);
const hSnap = loose('parting', 0.45, [0, 0.36]);
const hRain = loose('skyfall', 0.85, [0, 0.34, 0.68, 1.45, 1.8, 2.7]);

export const huntress: KindSpec = {
  name: 'The Marble Huntress', health: 3800, radius: 0.5, height: 2.2, head: 0.25, worth: 850, boss: true, light: false,
  speed: 4.8, range: 4, poiseMul: 0.5, turnRate: 9,
  strings: [
    string('twin', 0, 4.5, 3, 0.85, [step(hR, 0.14), step(hL, 0.14), step(hStab)]),
    string('crescents', 0, 4.5, 3, 1.15, [step(hR, 0.14), step(hL, 0.14), step(hRq, 0.35), step(hHeld)]),
    string('dash', 4, 14, 3, 0.85, [step(hDash, 0.14), step(hL)], { punish: true }),
    string('skip', 0, 3.8, 2.5, 0.75, [step(hR, 0.14), step(hSkip, 0.1), step(hSnap)]),
    string('volley', 5, 30, 2.5, 0.75, [step(hVolley)], { punish: true }),
    string('broken', 5, 30, 2, 0.85, [step(hBroken)]),
    string('moon', 0, 4, 1.5, 0.95, [step(hSpin, 0.2), step(hStab)], { turn: true }),
    string('neverMissed', 3, 11, 1.5, 1.35, [step(hRed)]),
    string('golden', 0, 5, 4, 1.35, [step(hR, 0.12), step(hL, 0.12), step(hRq, 0.12), step(hStab, 0.12), step(hL, 0.4), step(hHeld)], { phase: 2 }),
    string('chase', 4, 14, 3, 1.15, [step(hDash, 0.1), step(hSkip, 0.1), step(hDashQ, 0.14), step(hRq)], { phase: 2, punish: true }),
    string('hail', 5, 30, 2.5, 1.25, [step(hRain)], { phase: 2 }),
    string('redMoon', 0, 6, 2.5, 1.35, [step(hR, 0.2), step(hSkip, 0.1), step(hRed)], { phase: 2 }),
  ],
};
