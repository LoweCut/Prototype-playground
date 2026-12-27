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

// ---- stand-ins until their own strings are written

export const warden: KindSpec = { ...howler, name: 'Chain Warden', health: 170, radius: 0.5, height: 1.9, worth: 80, light: false, speed: 2.4 };
export const hound: KindSpec = { ...howler, name: 'Cinder Hound', health: 55, radius: 0.45, height: 1.0, worth: 40, speed: 5 };
export const archer: KindSpec = { ...lantern, name: 'Marble Archer', health: 110, height: 2.0, worth: 70 };
export const oarsman: KindSpec = { ...drummer, name: 'The Oarsman', health: 420, radius: 0.6, height: 2.6, worth: 200 };
