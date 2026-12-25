import type { FishDef, FishId } from '../types';

const list: FishDef[] = [
  // Parcel Shallows
  { id: 'mudskip', name: 'Mudskip', quip: 'I skipped mud for this.', aberrant: { name: 'Mudwalk', quip: 'It has worked out legs. It is not finished.' }, stage: 'shallows', when: 'day', game: 'ring', shape: ['#'], value: 6, reel: 7, colors: ['#8a9a4b', '#e6dca0', '#4d5a2a'], body: 'fish' },
  { id: 'parcelperch', name: 'Parcel Perch', quip: 'Signed for!', aberrant: { name: 'Return to Sender', quip: 'The label has my name on it.' }, stage: 'shallows', when: 'day', game: 'ring', shape: ['##'], value: 12, reel: 8, colors: ['#c98f52', '#f0d9ac', '#d8452e'], body: 'fish' },
  { id: 'stampray', name: 'Stamp Ray', quip: 'Postage paid.', aberrant: { name: 'Franked Ray', quip: 'Every eye is cancelled.' }, stage: 'shallows', when: 'any', game: 'pendulum', shape: ['##', '##'], value: 26, reel: 10, colors: ['#5a98a3', '#dff0e4', '#e8604a'], body: 'flat' },
  { id: 'lampsprat', name: 'Lamp Sprat', quip: 'A light snack.', aberrant: { name: 'Porch Light', quip: 'Someone left it on for me.' }, stage: 'shallows', when: 'night', game: 'catcher', shape: ['##'], value: 24, reel: 9, colors: ['#3f4a78', '#a9b7ea', '#ffd866'], body: 'fish' },
  { id: 'boxcrab', name: 'Box Crab', quip: 'This side up. It disagrees.', aberrant: { name: 'Tenant', quip: 'It is not a shell. It is a room.' }, stage: 'shallows', when: 'night', game: 'pendulum', shape: ['##', '#.'], value: 34, reel: 11, colors: ['#d0683f', '#f3c692', '#6b3a2a'], body: 'crab' },
  // Rookery Stacks
  { id: 'spirepike', name: 'Spire Pike', quip: 'I made a point of it.', aberrant: { name: 'Steeple', quip: 'It rings if you tap it.' }, stage: 'stacks', when: 'day', game: 'pendulum', shape: ['####'], value: 44, reel: 11, colors: ['#7c8f9e', '#dfe7e4', '#f2b84b'], body: 'long' },
  { id: 'fogherring', name: 'Fog Herring', quip: 'Mist it the first time.', aberrant: { name: 'Breath', quip: 'I can see the deck through it.' }, stage: 'stacks', when: 'any', game: 'ring', shape: ['##'], value: 20, reel: 8, colors: ['#a9b7b5', '#eef3f0', '#6f858f'], body: 'fish' },
  { id: 'chalkcod', name: 'Chalk Cod', quip: 'Chalk it up as a win.', aberrant: { name: 'Lesson', quip: 'There is writing inside.' }, stage: 'stacks', when: 'day', game: 'ring', shape: ['##', '.#'], value: 34, reel: 10, colors: ['#d9ddd6', '#ffffff', '#8c9aa5'], body: 'round' },
  { id: 'moonjelly', name: 'Moon Jelly', quip: 'No toast, sadly.', aberrant: { name: 'Eclipse', quip: 'It is wearing something else’s eye.' }, stage: 'stacks', when: 'night', game: 'catcher', shape: ['##', '##'], value: 58, reel: 11, colors: ['#9fe0d8', '#e6fffa', '#7e6bd0'], body: 'jelly' },
  { id: 'nestler', name: 'Nestler', quip: 'It tucked itself in.', aberrant: { name: 'Broodmother', quip: 'They all looked up at once.' }, stage: 'stacks', when: 'night', game: 'pendulum', shape: ['###', '.#.'], value: 66, reel: 12, colors: ['#6b5876', '#d9c2c8', '#f2b84b'], body: 'round' },
  // Kiln Trench
  { id: 'cinderbass', name: 'Cinder Bass', quip: 'All about that.', aberrant: { name: 'Backdraught', quip: 'Do not let it breathe in.' }, stage: 'kiln', when: 'day', game: 'ring', shape: ['##', '##'], value: 62, reel: 10, colors: ['#a8472a', '#f5b06a', '#2b1a18'], body: 'round' },
  { id: 'slagfluke', name: 'Slag Fluke', quip: 'Total fluke.', aberrant: { name: 'Pour', quip: 'It is setting in the shape of my hand.' }, stage: 'kiln', when: 'any', game: 'pendulum', shape: ['###', '###'], value: 96, reel: 13, colors: ['#5a4646', '#c98a6a', '#ff7a3c'], body: 'flat' },
  { id: 'ventshrimp', name: 'Vent Shrimp', quip: 'Pre-cooked.', aberrant: { name: 'Whistler', quip: 'It knows the tune I was humming.' }, stage: 'kiln', when: 'any', game: 'catcher', shape: ['#'], value: 26, reel: 7, colors: ['#ff8f5a', '#ffd9b0', '#7fe0e0'], body: 'shrimp' },
  { id: 'emberling', name: 'Emberling', quip: 'I’m keeping this one warm. Or it me.', aberrant: { name: 'Pilot Flame', quip: 'It has never gone out. It says so.' }, stage: 'kiln', when: 'night', game: 'ring', shape: ['##', '#.'], value: 88, reel: 11, colors: ['#ff6a2f', '#ffe08a', '#5a1a20'], body: 'fish' },
  { id: 'crucible', name: 'Crucible Crab', quip: 'Handle with tongs.', aberrant: { name: 'Foreman', quip: 'It checked its watch.' }, stage: 'kiln', when: 'night', game: 'pendulum', shape: ['#.#', '###'], value: 118, reel: 13, colors: ['#3c2f34', '#ff9a4a', '#7fe0e0'], body: 'crab' },
  // The Quiet Below
  { id: 'starsardine', name: 'Star Sardine', quip: 'Packed like stars.', aberrant: { name: 'Constellation', quip: 'It is the wrong sky.' }, stage: 'quiet', when: 'any', game: 'catcher', shape: ['##'], value: 56, reel: 8, colors: ['#46307a', '#dce6f2', '#f7e08a'], body: 'fish' },
  { id: 'hushray', name: 'Hush Ray', quip: 'Shh.', aberrant: { name: 'Listener', quip: '' }, stage: 'quiet', when: 'any', game: 'pendulum', shape: ['###', '.#.'], value: 110, reel: 12, colors: ['#2a1b4a', '#8a6fd0', '#f07bd8'], body: 'flat' },
  { id: 'inkcod', name: 'Ink Cod', quip: 'I’ll write home about this.', aberrant: { name: 'Correspondence', quip: 'Dear you, it begins.' }, stage: 'quiet', when: 'any', game: 'ring', shape: ['##', '##'], value: 100, reel: 11, colors: ['#1d1c33', '#5d6a94', '#dce6f2'], body: 'round' },
  { id: 'voidlantern', name: 'Void Lantern', quip: 'It makes the dark brighter.', aberrant: { name: 'Exit Sign', quip: 'It is pointing down.' }, stage: 'quiet', when: 'any', game: 'catcher', shape: ['##', '##', '.#'], value: 150, reel: 13, colors: ['#5a2470', '#f07bd8', '#c9fff4'], body: 'jelly' },
  { id: 'oldname', name: 'Old Name', quip: 'I nearly remembered it.', aberrant: { name: 'Your Name', quip: 'It answered first.' }, stage: 'quiet', when: 'any', game: 'ring', shape: ['#####', '..#..'], value: 210, reel: 14, colors: ['#dce6f2', '#ffffff', '#f07bd8'], body: 'long' },
];

export const FISH = Object.fromEntries(list.map((f) => [f.id, f])) as Record<FishId, FishDef>;
export const FISH_LIST: readonly FishDef[] = list;
/** An aberrant sells for this many times its plain self. */
export const ABERRANT_VALUE = 2.5;
