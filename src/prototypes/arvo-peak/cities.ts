/**
 * City maps. To add a city, append to CITIES: everything else (menu card, best
 * score, weather) reads from here.
 *
 * `map` is ROWS strings of COLS characters on a square grid: `.` land, `^` bush (costs double), `~` water (needs
 * a bridge). Water that only touches at corners still joins up. `sites` are [name, column, row]; they're on land and never share a cell.
 * `suburbs` are where people live: towns or whole cities on the bigger maps.
 * The first three suburbs, first work and first beach open the game, so
 * keep them close together. The rest open in random order.
 */
export const COLS = 16;
export const ROWS = 19;

export type Kind = 'work' | 'beach' | 'shops' | 'footy';
export const KINDS: Kind[] = ['work', 'beach', 'shops', 'footy'];
export type Weather = 'heat' | 'shower' | 'flood' | 'wind' | 'surf' | 'fog' | 'cyclone' | 'blizzard' | 'doctor' | 'sitting' | 'lightning';
export type Glyph = Kind | 'flag' | 'mountain' | 'mug' | 'glass' | 'tree';
export type Site = [name: string, col: number, row: number];

export interface City {
  id: string;
  name: string;
  blurb: string;
  weather: Weather;
  bridges: number;
  /** Surrounded by sea. Otherwise the map's edges carry on past it. */
  island?: boolean;
  /** Roads to start with. 26 if left out. */
  roads?: number;
  /** Roundabouts to start with. 1 if left out. */
  roundabouts?: number;
  /** How many of `suburbs` always open before the rest. 3 if left out. */
  majors?: number;
  /** What to call the places people live. "suburb" if left out. */
  home?: string;
  /** Other names and pictures for kinds of trip. Their time of day stays the same. */
  kinds?: Partial<Record<Kind, { name: string; glyph: Glyph }>>;
  /** How keen people are on the beach. 1 if left out. */
  beachLove?: number;
  colors: { land: string; land2: string; bush: string; tree: string; sand: string; shallow: string; water: string };
  map: string[];
  suburbs: Site[];
  places: Record<Kind, Site[]>;
}

const KIND_NAMES: Record<Kind, string> = { work: 'Work', beach: 'Beach', shops: 'Shops', footy: 'Footy' };
export const kindName = (kind: Kind, city?: City): string => city?.kinds?.[kind]?.name ?? KIND_NAMES[kind];
/** What later places are called, after the nearest town: "Morley Oval". */
const EXTRA_NAMES: Record<Kind, string> = { work: 'Offices', beach: 'Beach', shops: 'Shops', footy: 'Oval' };
export const extraName = (kind: Kind, city: City): string => city.kinds?.[kind]?.name ?? EXTRA_NAMES[kind];
export const homeName = (city: City): string => city.home ?? 'suburb';

/** Shown in the menu as what's coming. Move one into CITIES when its map is drawn. */
export const PLANNED: string[] = [];

export const CITIES: City[] = [
  {
    id: 'sydney',
    name: 'Sydney',
    blurb: 'A harbour through the middle. Hot days send everyone to the beach.',
    weather: 'heat',
    bridges: 4,
    colors: {
      land: '#ecd3a4', land2: '#e7cb98', bush: '#a9b77c', tree: '#6f8a55',
      sand: '#fbeecb', shallow: '#5fb3b8', water: '#2f8595',
    },
    map: [
      '^^^...^^^^^^..~~',
      '^....^^..^^^..~~',
      '.......^^.^^..~~',
      '..........^~..~~',
      '...........~..~~',
      '...........~~.~~',
      '............~^~~',
      '....~~~~~~~~~~~~',
      '.............^~~',
      '..............~~',
      '.............~~~',
      '.............~~~',
      '.............~~~',
      '.......~~~..~~~~',
      '...~~~~~~~^~~~~~',
      '..~....~~^^~~~~~',
      '.........~~~~~~~',
      '.........~~~~~~~',
      '^^^~~~~~~~~~~~~~',
    ],
    suburbs: [
      ['Newtown', 8, 10], ['Coogee', 12, 11], ['Mosman', 11, 6], ['Dee Why', 13, 2],
      ['Chatswood', 9, 4], ['Ryde', 6, 5], ['Strathfield', 5, 9], ['Bankstown', 2, 11],
      ['Hurstville', 5, 12], ['Sutherland', 4, 16], ['Hornsby', 5, 0], ['Castle Hill', 1, 2],
      ['Mascot', 9, 12], ['Epping', 4, 3], ['Auburn', 2, 8], ['St Ives', 9, 2],
    ],
    places: {
      work: [['The CBD', 10, 8], ['Parramatta', 1, 6], ['Macquarie Park', 7, 3]],
      beach: [['Bondi', 13, 9], ['Manly', 13, 4], ['Cronulla', 8, 17], ['Maroubra', 11, 13]],
      shops: [['Paddy’s Markets', 7, 8], ['Miranda', 6, 15], ['Warringah', 12, 1]],
      footy: [['Moore Park', 11, 10], ['Homebush', 4, 6], ['Belmore', 4, 10]],
    },
  },
  {
    id: 'melbourne',
    name: 'Melbourne',
    blurb: 'Flat and wide, wrapped around the bay. Sudden showers slow every road.',
    weather: 'shower',
    bridges: 3,
    colors: {
      land: '#d3d6cf', land2: '#cacfc7', bush: '#97ab93', tree: '#5e7c66',
      sand: '#f1ecdc', shallow: '#7fa3bd', water: '#4d7696',
    },
    map: [
      '..............^^',
      '.............^^^',
      '............^^^^',
      '............~~~^',
      '...~......~~~.^^',
      '...~.....~......',
      '....~....~......',
      '....~~~~~.......',
      '....~~..........',
      '..~~~~..........',
      '~~~~~~~.........',
      '~~~~~~~.........',
      '~~~~~~~~........',
      '~~~~~~~~........',
      '~~~~~~~~~.......',
      '~~~~~~~~~.......',
      '~~~~~~~~~~......',
      '~~~~~~~~~~......',
      '~~~~~~~~~~~.....',
    ],
    suburbs: [
      ['Brunswick', 5, 4], ['Fitzroy', 8, 5], ['Caulfield', 8, 9], ['Footscray', 3, 7],
      ['Preston', 7, 2], ['Doncaster', 11, 5], ['Glen Waverley', 12, 9], ['Williamstown', 3, 8],
      ['Sunshine', 1, 5], ['Box Hill', 11, 7], ['Tullamarine', 2, 1], ['Dandenong', 14, 14],
      ['Bentleigh', 9, 11], ['Ringwood', 14, 6], ['Bundoora', 9, 1], ['Keysborough', 12, 16],
    ],
    places: {
      work: [['The CBD', 6, 6], ['Clayton', 11, 11], ['Essendon', 4, 2]],
      beach: [['St Kilda', 6, 9], ['Brighton', 7, 11], ['Mordialloc', 9, 14], ['Altona', 1, 8]],
      shops: [['Chadstone', 10, 9], ['Queen Vic Market', 5, 5], ['Eastland', 14, 8]],
      footy: [['The G', 8, 6], ['Heidelberg', 9, 3], ['Moorabbin', 10, 12]],
    },
  },
  {
    id: 'brisbane',
    name: 'Brisbane',
    blurb: 'The river cuts it in two. Arvo storms flood low roads beside the water.',
    weather: 'flood',
    bridges: 5,
    colors: {
      land: '#e6d2cf', land2: '#dfc8c6', bush: '#a3b586', tree: '#8a6fa8',
      sand: '#f8e8d2', shallow: '#a89f78', water: '#54808a',
    },
    map: [
      '^^.......~~~~~~~',
      '^^........~~~~~~',
      '^^^.......~~~~~~',
      '^^^........~~~~~',
      '^^^.........~~~~',
      '^^........~~~~~~',
      '^^.......~~..~~~',
      '^^......~.....~~',
      '^^^.....~......~',
      '^^....~~.......~',
      '^.....~.....^..~',
      '....~~......^^..',
      '...~~......^^...',
      '.~~......^......',
      '~~.......^^.....',
      '................',
      '..........^^^...',
      '^^........^^^^..',
      '^^^........^^^..',
    ],
    suburbs: [
      ['Toowong', 4, 9], ['Bulimba', 9, 7], ['Newstead', 7, 7], ['Indooroopilly', 3, 10],
      ['Carindale', 10, 10], ['Ashgrove', 3, 7], ['Stafford', 5, 4], ['Mt Gravatt', 8, 13],
      ['Sunnybank', 7, 15], ['Wynnum', 13, 8], ['Kenmore', 1, 11], ['Aspley', 5, 1],
      ['Capalaba', 14, 12], ['Inala', 3, 16], ['Nundah', 8, 3], ['Yeronga', 6, 12],
    ],
    places: {
      work: [['The CBD', 6, 8], ['The Airport', 10, 3], ['Rocklea', 5, 14]],
      beach: [['South Bank', 7, 10], ['Sandgate', 8, 0], ['Manly Harbour', 13, 9], ['Wellington Point', 15, 11]],
      shops: [['Chermside', 6, 3], ['Garden City', 9, 15], ['Mt Ommaney', 2, 14]],
      footy: [['The Gabba', 9, 11], ['Lang Park', 5, 7], ['Nathan', 7, 13]],
    },
  },
  {
    id: 'adelaide',
    name: 'Adelaide',
    blurb: 'Squeezed between the gulf and the Hills. Evening gully winds slow roads through the bush.',
    weather: 'wind',
    bridges: 4,
    colors: {
      land: '#e3d5a0', land2: '#dccc92', bush: '#9aa468', tree: '#5d7340',
      sand: '#fdf3d6', shallow: '#74bfc4', water: '#3c7fa3',
    },
    map: [
      '~~~~~.........^^',
      '~~..~.........^^',
      '~..~~........^^^',
      '~..~........^^^^',
      '~..~.........^^^',
      '~..~.........^^^',
      '~..........~..^^',
      '~.........~..^^^',
      '~.........~.^^^^',
      '~.....~~~~..^^^^',
      '~....~~.....^^^^',
      '~~~~~.......^^^^',
      '~~..........^^^^',
      '~~.........^^^^^',
      '~~~........^..^^',
      '~~~.......^^...^',
      '~~~~.....^^....^',
      '~~~.....^^^...^^',
      '~~~~...^^^^..^^^',
    ],
    suburbs: [
      ['Norwood', 9, 11], ['Prospect', 6, 7], ['Unley', 7, 13], ['Port Adelaide', 4, 5],
      ['Largs Bay', 2, 2], ['Woodville', 3, 7], ['Salisbury', 9, 0], ['Golden Grove', 12, 2],
      ['Ingle Farm', 9, 3], ['Klemzig', 8, 7], ['Magill', 11, 9], ['Burnside', 10, 12],
      ['Mitcham', 8, 14], ['Edwardstown', 6, 14], ['Blackwood', 7, 16], ['Stirling', 12, 16],
    ],
    places: {
      work: [['The CBD', 7, 11], ['Mawson Lakes', 7, 3], ['The Airport', 4, 12]],
      beach: [['Glenelg', 3, 14], ['Henley Beach', 1, 10], ['Semaphore', 1, 4], ['Brighton', 3, 17]],
      shops: [['Central Market', 6, 12], ['Tea Tree Plaza', 12, 5], ['Marion', 5, 16]],
      footy: [['Adelaide Oval', 7, 8], ['Alberton', 3, 6], ['Norwood Oval', 10, 10]],
    },
  },
  {
    id: 'gold-coast',
    name: 'Gold Coast',
    blurb: 'One long strip of sand, cut up by creeks. When the surf’s up, work can wait.',
    weather: 'surf',
    bridges: 5,
    beachLove: 1.25,
    colors: {
      land: '#f0dfae', land2: '#ebd79f', bush: '#8fb07a', tree: '#4f8a5e',
      sand: '#fff6d8', shallow: '#6fd0c9', water: '#2a9db0',
    },
    map: [
      '^....~~~~.~~~~~~',
      '^.....~~~.~~~~~~',
      '^......~~.~~~~~~',
      '^^.....~~~~~~~~~',
      '^^......~.~~~~~~',
      '^^......~.~~~~~~',
      '^^......~.~~~~~~',
      '^^.....~~.~~~~~~',
      '^^....~~..~~~~~~',
      '^^...~~...~~~~~~',
      '^^.~~~....~~~~~~',
      '^^........~~~~~~',
      '^^....~~...~~~~~',
      '^^^........~~~~~',
      '^^^^....~~~~~~~~',
      '^^^^^........~~~',
      '^^^^^^..~~~~~~~~',
      '^^^^^^^.......~~',
      '^^^^^^^........~',
    ],
    suburbs: [
      ['Labrador', 6, 4], ['Ashmore', 5, 7], ['Isle of Capri', 7, 9], ['Nerang', 3, 8],
      ['Runaway Bay', 6, 2], ['Coomera', 3, 0], ['Hope Island', 4, 1], ['Pacific Pines', 2, 4],
      ['Merrimac', 4, 11], ['Varsity Lakes', 8, 13], ['Mudgeeraba', 3, 12], ['Palm Beach', 11, 15],
      ['Elanora', 8, 15], ['Tugun', 10, 17], ['Miami', 10, 12], ['Main Beach', 9, 6],
    ],
    places: {
      work: [['Southport', 7, 5], ['The Airport', 11, 18], ['Griffith Uni', 4, 5]],
      beach: [['Surfers Paradise', 9, 8], ['Burleigh Heads', 10, 13], ['Coolangatta', 13, 17], ['Broadbeach', 9, 10]],
      shops: [['Pacific Fair', 8, 11], ['Robina', 5, 12], ['Helensvale', 3, 2]],
      footy: [['Carrara', 6, 10], ['Robina Stadium', 4, 13], ['Pizzey Park', 9, 12]],
    },
  },
  {
    id: 'hobart',
    name: 'Hobart',
    blurb: 'Pinned between kunanyi and the Derwent. Morning fog rolls downriver and slows every bridge.',
    weather: 'fog',
    bridges: 5,
    colors: {
      land: '#d9d8b8', land2: '#d0d0ab', bush: '#8ba58a', tree: '#46695c',
      sand: '#f4efdc', shallow: '#6f9fb0', water: '#335f7d',
    },
    map: [
      '^^~~....^^^^^...',
      '^..~....^^^^^...',
      '^..~.....^^^....',
      '^...~....^^^....',
      '^^..~~...^^^....',
      '^^...~....^^^...',
      '^^....~..^^^....',
      '^^^...~...^^....',
      '^^^...~~..^....~',
      '^^^^...~......~~',
      '^^^^...~~....~~~',
      '^^^^...~~~....~~',
      '^^^^....~~~~~.~~',
      '^^^^....~~~~~.~~',
      '^^^.....~~~~~.~~',
      '^^......~~~~~..~',
      '^^.....~~~~...~~',
      '^......~~~...~~~',
      '^^....~~~~~~~~~~',
    ],
    suburbs: [
      ['Sandy Bay', 6, 11], ['New Town', 5, 8], ['Lindisfarne', 8, 7], ['Glenorchy', 4, 6],
      ['Claremont', 2, 3], ['Bridgewater', 2, 1], ['Old Beach', 5, 2], ['Risdon Vale', 8, 5],
      ['Howrah', 10, 10], ['Rokeby', 10, 11], ['Taroona', 7, 13], ['Kingston', 4, 15],
      ['South Hobart', 5, 10], ['Cambridge', 12, 7], ['Opossum Bay', 11, 17], ['Margate', 3, 17],
    ],
    places: {
      work: [['The CBD', 6, 9], ['The Airport', 14, 7], ['Derwent Park', 4, 7]],
      beach: [['Bellerive', 9, 10], ['Kingston Beach', 6, 16], ['Seven Mile Beach', 13, 9], ['Lauderdale', 12, 11]],
      shops: [['Salamanca', 6, 10], ['Eastlands', 9, 8], ['Northgate', 3, 5]],
      footy: [['Bellerive Oval', 10, 9], ['North Hobart Oval', 5, 9], ['KGV Oval', 4, 5]],
    },
  },
  {
    id: 'perth',
    name: 'Perth',
    blurb: 'Long and thin, split by the Swan. The Fremantle Doctor blows in to cool tempers.',
    weather: 'doctor',
    bridges: 5,
    colors: {
      land: '#efdcb4', land2: '#e8d2a3', bush: '#a8ae7e', tree: '#66804f',
      sand: '#fffaf0', shallow: '#5cc3cf', water: '#1f7fa8',
    },
    map: [
      '~~~..........^^^',
      '~~~...........^^',
      '~~............^^',
      '~~..........~.^^',
      '~~..........~.^^',
      '~~.........~..^^',
      '~~........~...^^',
      '~~......~~....^^',
      '~~.....~~.....^^',
      '~~..~~~~.......^',
      '~~~~~..~~......^',
      '~~.......~....^^',
      '~~........~...^^',
      '~~............^^',
      '~~~...........^^',
      '~~~...........^^',
      '~~............^^',
      '~.............^^',
      '~~...........^^^',
    ],
    suburbs: [
      ['Subiaco', 5, 7], ['Claremont', 4, 8], ['Victoria Park', 9, 9], ['Joondalup', 4, 1],
      ['Wanneroo', 6, 1], ['Ellenbrook', 11, 1], ['Morley', 9, 5], ['Midland', 13, 5],
      ['Kalamunda', 13, 8], ['Cannington', 10, 10], ['Applecross', 6, 10], ['Cockburn', 6, 13],
      ['Armadale', 13, 13], ['Rockingham', 3, 17], ['Kwinana', 5, 16], ['Canning Vale', 9, 13],
    ],
    places: {
      work: [['The CBD', 7, 7], ['The Airport', 12, 7], ['Henderson', 3, 14]],
      beach: [['Cottesloe', 2, 9], ['Scarborough', 2, 5], ['Hillarys', 2, 2], ['Coogee Beach', 2, 13]],
      shops: [['Fremantle Markets', 2, 11], ['Karrinyup', 4, 4], ['Booragoon', 5, 11]],
      footy: [['Perth Stadium', 10, 7], ['Leederville Oval', 6, 6], ['Fremantle Oval', 3, 12]],
    },
  },
  {
    id: 'canberra',
    name: 'Canberra',
    blurb: 'Towns in the bush around a lake. When Parliament sits, everyone heads to work.',
    weather: 'sitting',
    bridges: 5,
    roundabouts: 4,
    kinds: { beach: { name: 'Park', glyph: 'tree' } },
    colors: {
      land: '#e3d9a8', land2: '#dacd96', bush: '#a3ad7c', tree: '#b0653a',
      sand: '#f6f0d6', shallow: '#7fb0b4', water: '#4b8296',
    },
    map: [
      '^^....^^.....^^^',
      '^.........^..^^^',
      '^............^^.',
      '...........^.^^.',
      '..~~.......^^^..',
      '..~~~......^^^..',
      '.......^...^^...',
      '^.....^^....^...',
      '^....~..~~......',
      '^^..~~~~~~~~....',
      '^^.~..~~..~.....',
      '^.~.............',
      '^~......^.....^^',
      '~^.....^^.....^.',
      '^^..........^...',
      '^^^...~.........',
      '^^^..~~......^^.',
      '^^^^.~......^^^^',
      '^^^^.......^^^^^',
    ],
    suburbs: [
      ['Yarralumla', 6, 11], ['Braddon', 10, 5], ['Kingston', 11, 11], ['Belconnen', 4, 2],
      ['Gungahlin', 8, 1], ['Dickson', 9, 3], ['Woden', 5, 13], ['Weston Creek', 3, 12],
      ['Kambah', 3, 14], ['Tuggeranong', 4, 17], ['Theodore', 8, 18], ['Mawson', 7, 14],
      ['Narrabundah', 12, 13], ['Queanbeyan', 14, 11], ['Jerrabomberra', 12, 15], ['Watson', 11, 2],
    ],
    places: {
      work: [['Parliament', 8, 11], ['Russell Offices', 12, 8], ['The Airport', 14, 7]],
      beach: [['Commonwealth Park', 9, 7], ['The Arboretum', 3, 7], ['Weston Park', 4, 11], ['John Knight Park', 1, 4]],
      shops: [['Bus Depot Markets', 13, 9], ['Belconnen Markets', 5, 3], ['Fyshwick Markets', 13, 12]],
      footy: [['Manuka Oval', 10, 13], ['Canberra Stadium', 7, 5], ['Viking Park', 8, 15]],
    },
  },
  {
    id: 'darwin',
    name: 'Darwin',
    blurb: 'Tropical and nearly all coast. Lightning slows the roads it hits, so build a second way round.',
    weather: 'lightning',
    bridges: 4,
    colors: {
      land: '#dfc08c', land2: '#d6b47c', bush: '#8fae6c', tree: '#3f7a4a',
      sand: '#fbeed0', shallow: '#6cc0b4', water: '#2c8a8f',
    },
    map: [
      '~~~~~~~~~..~~~~~',
      '~~~~~.......~~~~',
      '~~~~.........~~~',
      '~~~~..........^~',
      '~~~~~.....^....^',
      '~~~~......^....^',
      '~~~.............',
      '~~~.............',
      '~~..........^...',
      '~~.........^^...',
      '~~....~.........',
      '~~...~~~........',
      '~~..~~~~~.......',
      '~~~~~~~~~~......',
      '~~~~~~~~~.......',
      '..~~~~~~....^...',
      '...~~~~....^^...',
      '^..~~~....^.....',
      '^^..~~.....^....',
    ],
    suburbs: [
      ['Stuart Park', 5, 9], ['Fannie Bay', 3, 7], ['Parap', 5, 7], ['Nightcliff', 6, 3],
      ['Rapid Creek', 6, 5], ['Casuarina', 9, 3], ['Leanyer', 11, 2], ['Karama', 12, 4],
      ['Winnellie', 7, 8], ['Berrimah', 10, 8], ['Palmerston', 13, 11], ['Howard Springs', 14, 7],
      ['Bellamack', 10, 13], ['Humpty Doo', 14, 15], ['Mandorah', 1, 15], ['Wagait Beach', 1, 17],
    ],
    places: {
      work: [['The CBD', 3, 11], ['The Airport', 8, 6], ['East Arm Port', 9, 11]],
      beach: [['Mindil Beach', 2, 9], ['Casuarina Beach', 7, 1], ['Nightcliff Foreshore', 4, 2]],
      shops: [['Parap Markets', 4, 5], ['Palmerston Markets', 14, 9], ['Leanyer Shops', 10, 1]],
      footy: [['Marrara Oval', 11, 6], ['Nightcliff Oval', 8, 4], ['Freds Pass Oval', 12, 14]],
    },
  },
  {
    id: 'australia',
    name: 'Australia',
    blurb: 'The whole country, with its cities as outposts. Cyclones roll in off the coast and slow roads in their path.',
    weather: 'cyclone',
    bridges: 4,
    island: true,
    roads: 40,
    majors: 10,
    home: 'city',
    colors: {
      land: '#e0a070', land2: '#d9945f', bush: '#a9a068', tree: '#6d7a45',
      sand: '#f8e3bd', shallow: '#62bcc2', water: '#2b7f9e',
    },
    map: [
      '~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~.~~~~',
      '~~~~~~....~..~~~',
      '~~~~~..^^.~..~~~',
      '~~~~.........~~~',
      '~~~...........~~',
      '~..............~',
      '............^..~',
      '.............^..',
      '~............^..',
      '~...........^...',
      '~.^..~~~.......~',
      '~..~~~~~~~.....~',
      '~~~~~~~~~~~...~~',
      '~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~..~~',
      '~~~~~~~~~~~~^.~~',
      '~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~',
    ],
    suburbs: [
      ['Sydney', 14, 11], ['Canberra', 13, 12], ['Melbourne', 12, 13], ['Brisbane', 15, 8],
      ['Adelaide', 9, 11], ['Perth', 1, 10], ['Hobart', 13, 16], ['Darwin', 6, 2],
      ['Gold Coast', 15, 9], ['Newcastle', 15, 10], ['Townsville', 13, 5], ['Cairns', 12, 4],
      ['Alice Springs', 8, 7], ['Broome', 4, 4], ['Kalgoorlie', 4, 10], ['Geraldton', 1, 8],
    ],
    places: {
      work: [['Hunter Valley', 12, 9], ['The Pilbara', 3, 6], ['Olympic Dam', 9, 9], ['Mount Isa', 10, 6]],
      beach: [['Jervis Bay', 14, 12], ['Cottesloe', 1, 11], ['The Whitsundays', 13, 6], ['Cable Beach', 3, 5]],
      shops: [['Wagga Wagga', 12, 11], ['Toowoomba', 14, 7], ['Katherine', 7, 4], ['Bunbury', 2, 12]],
      footy: [['The MCG', 11, 13], ['Perth Stadium', 2, 9], ['Adelaide Oval', 10, 11], ['Cazalys', 11, 3]],
    },
  },
  {
    id: 'perisher',
    name: 'Perisher',
    blurb: 'Snow country. Get skiers from the villages to the slopes, and mind the blizzards.',
    weather: 'blizzard',
    bridges: 4,
    home: 'village',
    kinds: {
      work: { name: 'Lessons', glyph: 'flag' },
      beach: { name: 'Slopes', glyph: 'mountain' },
      shops: { name: 'Lunch', glyph: 'mug' },
      footy: { name: 'Pub', glyph: 'glass' },
    },
    colors: {
      land: '#e6edf3', land2: '#d9e4ed', bush: '#b7cbd0', tree: '#5d7d7b',
      sand: '#ffffff', shallow: '#a5cde0', water: '#6a9fbe',
    },
    map: [
      '^^^^^^........^^',
      '^^^^..~~~~~~~...',
      '^^^..~.....~~~..',
      '^^..~......~~~..',
      '^^.........~~~..',
      '^^......^^.~~~..',
      '^^^.....^...~~..',
      '^^.........~~...',
      '^^^......~~.....',
      '^^^^...~~.......',
      '^^^...~......^^.',
      '^^...~.....^^^..',
      '^...~......^^...',
      '^..~......^^....',
      '^^~...^^^.......',
      '^^~..^^^^.......',
      '^^^..^^^........',
      '^^^^^^^.........',
      '^^^^^^^^........',
    ],
    suburbs: [
      ['Perisher Valley', 5, 6], ['Smiggin Holes', 7, 4], ['Bullocks Flat', 6, 8], ['Guthega', 4, 4],
      ['Charlotte Pass', 2, 7], ['Thredbo', 2, 12], ['Jindabyne', 12, 8], ['East Jindabyne', 14, 4],
      ['Crackenback', 8, 11], ['Sawpit Creek', 9, 3], ['Island Bend', 7, 0], ['Wilsons Valley', 7, 2],
      ['Kalkite', 13, 0], ['Moonbah', 10, 11], ['Berridale', 15, 6], ['Dalgety', 15, 13],
    ],
    places: {
      work: [['Ski School', 3, 8], ['Thredbo Lessons', 3, 11], ['Snow Centre', 13, 9]],
      beach: [['Front Valley', 8, 7], ['Blue Cow', 3, 5], ['Mt Perisher', 4, 9], ['Eagles Nest', 1, 13]],
      shops: [['Skiers’ Canteen', 10, 6], ['Lake Bakery', 11, 9], ['River Hut', 3, 10]],
      footy: [['Smiggins Tavern', 8, 3], ['The Jindy Pub', 13, 8], ['Alpine Bar', 5, 10]],
    },
  },
];
