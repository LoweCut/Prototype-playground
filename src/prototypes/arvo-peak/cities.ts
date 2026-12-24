/**
 * City maps. To add a city, append to CITIES: everything else (menu card, best
 * score, weather) reads from here.
 *
 * `map` is ROWS strings of COLS characters on a square grid: `.` land, `^` bush (costs double), `~` water (needs
 * a bridge). Water that only touches at corners still joins up. `sites` are [name, column, row]; they're on land and never share a cell.
 * The first three suburbs, first work and first beach open the game, so
 * keep them close together. The rest open in random order.
 */
export const COLS = 16;
export const ROWS = 19;

export type Kind = 'work' | 'beach' | 'shops' | 'footy';
export const KINDS: Kind[] = ['work', 'beach', 'shops', 'footy'];
export type Weather = 'heat' | 'shower' | 'flood' | 'wind' | 'surf' | 'fog';
type Site = [name: string, col: number, row: number];

export interface City {
  id: string;
  name: string;
  blurb: string;
  weather: Weather;
  bridges: number;
  /** How keen people are on the beach. 1 if left out. */
  beachLove?: number;
  colors: { land: string; land2: string; bush: string; tree: string; sand: string; shallow: string; water: string };
  map: string[];
  suburbs: Site[];
  places: Record<Kind, Site[]>;
}

/** Shown in the menu as what's coming. Move one into CITIES when its map is drawn. */
export const PLANNED = ['Perth', 'Canberra', 'Darwin'];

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
];
