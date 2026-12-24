import type { Box, Ramp, Solids } from './sim';

/**
 * Routes are laid out with east (x) and north (n) so they read like a map:
 * north is where you face at the start. three.js looks along -z, so z = -n.
 */
export interface Counter {
  x: number;
  y: number;
  z: number;
  /** Which way to face after respawning here. */
  yaw: number;
  /** Width of the gate you run through. */
  width: number;
}

export interface Hint extends Box {
  keys: string;
  touch: string;
}

export interface Sign {
  text: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
}

/** Where the clerk runs, and what it does on getting there. */
export interface Waypoint {
  x: number;
  z: number;
  jump: boolean;
  slide: boolean;
}

export interface Palette {
  sky: number;
  fog: number;
  fogDensity: number;
  sun: number;
  sunPower: number;
  ambient: number;
  ambientPower: number;
  concrete: number;
  paint: number;
  rain: boolean;
}

export interface Route extends Solids {
  id: string;
  name: string;
  brief: string;
  /** Counter 0 is the start; the last one is the finish. */
  counters: Counter[];
  hints: Hint[];
  signs: Sign[];
  stripes: Box[];
  path: Waypoint[];
  palette: Palette;
}

const DEEP = -70;
const NORTH = 0;
const WEST = Math.PI / 2;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;

class Draft implements Omit<Route, 'id' | 'name' | 'brief' | 'palette'> {
  boxes: Box[] = [];
  ramps: Ramp[] = [];
  counters: Counter[] = [];
  hints: Hint[] = [];
  signs: Sign[] = [];
  stripes: Box[] = [];
  path: Waypoint[] = [];

  /** A block from west to east, south to north, with its floor at `top`. */
  block(x0: number, x1: number, n0: number, n1: number, top: number, bottom = DEEP): this {
    this.boxes.push({ x0, x1, y0: bottom, y1: top, z0: -n1, z1: -n0 });
    return this;
  }
  /** A thin wall to run along, with a painted stripe at `stripe`. */
  wall(x0: number, x1: number, n0: number, n1: number, top: number, stripe: number, bottom = DEEP): this {
    this.block(x0, x1, n0, n1, top, bottom);
    return this.stripe(x0, x1, n0, n1, stripe);
  }
  stripe(x0: number, x1: number, n0: number, n1: number, y: number, tall = 0.35): this {
    const out = 0.02;
    this.stripes.push({ x0: x0 - out, x1: x1 + out, y0: y, y1: y + tall, z0: -n1 - out, z1: -n0 + out });
    return this;
  }
  /** Slope going north from height `from` to `to`, or east with axis 'x'. */
  ramp(x0: number, x1: number, n0: number, n1: number, from: number, to: number, axis: 'n' | 'x' = 'n'): this {
    this.ramps.push(
      axis === 'x'
        ? { x0, x1, z0: -n1, z1: -n0, axis: 'x', ya: from, yb: to }
        : { x0, x1, z0: -n1, z1: -n0, axis: 'z', ya: to, yb: from },
    );
    return this;
  }
  counter(x: number, n: number, y: number, yaw: number, width = 7): this {
    this.counters.push({ x, y, z: -n, yaw, width });
    return this;
  }
  hint(x0: number, x1: number, n0: number, n1: number, y: number, keys: string, touch: string): this {
    this.hints.push({ x0, x1, y0: y - 2, y1: y + 5, z0: -n1, z1: -n0, keys, touch });
    return this;
  }
  sign(text: string, x: number, n: number, y: number, yaw: number, width: number): this {
    this.signs.push({ text, x, y, z: -n, yaw, width });
    return this;
  }
  go(x: number, n: number, action = ''): this {
    this.path.push({ x, z: -n, jump: action.includes('jump'), slide: action.includes('slide') });
    return this;
  }
}

const intake = new Draft()
  .block(-4, 4, -8, 14, 0)
  .block(-4, 4, 17.5, 30, 0)
  .block(-4, 4, 23.5, 24.7, 1.1)
  .stripe(-4, 4, 23.5, 24.7, 0.85, 0.2)
  .block(-4, 4, 35, 60, -0.5)
  .block(-5, 5, 45, 48, 7, 0.65) // slide under this
  .stripe(-5, 5, 45, 48, 0.68, 0.3)
  .block(-5, 5, 60, 75, 3)
  .stripe(-5, 5, 60, 75, 2.6, 0.3)
  .wall(3.2, 4.4, 73, 91, 9, 4.6)
  .block(-5, 6, 88, 101, 2.4)
  .ramp(6, 28, 91, 99, 2.4, -5, 'x')
  .block(28, 31, 91, 99, -5)
  .block(39, 53, 90, 100, -6)
  .block(53, 57, 90, 100, -4.6)
  .block(57, 61, 90, 100, -2.2)
  .block(61, 76, 90, 100, 0.8)
  .stripe(53, 57, 90, 100, -4.9, 0.2)
  .stripe(57, 61, 90, 100, -2.5, 0.2)
  .stripe(61, 76, 90, 100, 0.5, 0.2)
  .block(-9, -5, 97, 101, 14)
  .counter(0, -4, 0, NORTH)
  .counter(0, 54, -0.5, NORTH)
  .counter(0, 95, 2.4, EAST)
  .counter(43, 95, -6, EAST)
  .counter(70, 95, 0.8, EAST)
  .hint(-5, 5, -8, 14, 0, 'WASD to run, mouse to look. Space jumps.', 'Left thumb runs, right thumb looks. Jump over the gap.')
  .hint(-5, 5, 17, 25, 0, 'Jump at a ledge to haul yourself over it.', 'Jump at a ledge to haul yourself over it.')
  .hint(-5, 5, 25, 34, 0, 'Hold Space to jump again the moment you land.', 'Hold Jump to jump again the moment you land.')
  .hint(-5, 5, 34, 49, 0, 'Hold Shift while running to slide.', 'Hold Slide while running to go under.')
  .hint(-5, 5, 49, 62, 0, 'Jump at the wall and keep running to climb.', 'Jump at the wall and keep pushing forward to climb.')
  .hint(-5, 5, 62, 88, 3, 'Jump alongside the striped wall to run along it.', 'Jump alongside the striped wall to run along it.')
  .hint(-5, 31, 88, 101, 0, 'Slide down the slope, then jump. Slides keep their speed.', 'Slide down the slope, then jump. Slides keep their speed.')
  .sign('TAKE A NUMBER', 0, 60 - 0.02, 1.7, NORTH, 5)
  .sign('KEEP LOW', 0, 45 - 0.02, 4, NORTH, 6)
  .sign('NOW SERVING 0,000,002', 61 - 0.02, 95, -0.7, EAST, 6.5)
  .go(0, 13, 'jump')
  .go(0, 21.6, 'jump')
  .go(0, 29.2, 'jump')
  .go(0, 42, 'slide')
  .go(0, 49.5)
  .go(0, 58.2, 'jump')
  .go(2, 70)
  .go(2.7, 74.3, 'jump')
  .go(2.6, 90)
  .go(1, 95)
  .go(6, 95, 'slide')
  .go(30.2, 95, 'jump')
  .go(51, 95, 'jump')
  .go(55.4, 95, 'jump')
  .go(59.2, 95, 'jump')
  .go(72, 95);

const records = new Draft()
  .block(-6, 6, -6, 6, 16.2) // the archive itself
  .stripe(-6, 6, -6, 6, 1.6)
  .stripe(-6, 6, -6, 6, 6.6)
  .stripe(-6, 6, -6, 6, 15.8, 0.3)
  .block(-10.5, -6, -20, -4.6, 0)
  .block(-10.5, -6, 3.6, 12, 0.2)
  .block(-6, 0, 6, 12, 3.7)
  .stripe(-6, 0, 6, 12, 3.4, 0.2)
  .block(2.8, 6, 6.5, 11, 4.4)
  .stripe(2.8, 6, 6.5, 11, 4.1, 0.2)
  .block(9, 14, 4, 12, 4.4)
  .block(6, 9, 4, 6.5, 4.4)
  .block(6, 12, -14, -6, 5)
  .block(-3, 6, -14, -7, 8.6)
  .stripe(-3, 6, -14, -7, 8.3, 0.2)
  .block(1, 3, -14.5, -6, 15, 9.7)
  .stripe(1, 3, -14.5, -6, 9.73, 0.3)
  .block(-12, -7, -14, -5, 8.6, 7.2)
  .wall(-7, -6, -6, 5, 15, 10.6, 8)
  .block(-12, -7, 5, 12, 9.2, 7.8)
  .block(-7, -1, 6, 12, 12.8, 7.4)
  .stripe(-7, -1, 6, 12, 12.5, 0.2)
  .block(3, 11, 8.3, 9.7, 12.8, 11.8)
  .stripe(3, 11, 8.3, 9.7, 12.5, 0.2)
  .block(11, 16, 1, 12, 12.8, 11)
  .block(6, 11, 1, 5.5, 12.8, 11)
  .counter(-8.2, -17, 0, NORTH, 4)
  .counter(11.5, 9, 4.4, SOUTH + 0.6, 4.6)
  .counter(-1.5, -10.5, 8.6, WEST, 6.4)
  .counter(13.5, 8, 12.8, SOUTH, 4.6)
  .counter(0, 0, 16.2, WEST, 6)
  .hint(-12, -6, -20, -5, 0, 'The way up is round the outside. Every stripe is a handhold.', 'The way up is round the outside. Every stripe is a handhold.')
  .hint(6, 12, -14, -6, 5, 'Turn right and climb.', 'Turn right and climb.')
  .hint(-12, -7, 5, 12, 9.2, 'Turn right and climb.', 'Turn right and climb.')
  .hint(6, 16, 1, 12, 12.8, 'One wall left. The last counter is on the roof.', 'One wall left. The last counter is on the roof.')
  .sign('ARCHIVE A–F', -6.02, 0, 4.4, EAST, 7)
  .sign('ARCHIVE G–P', 6.02, -1, 8.6, WEST, 7)
  .sign('SILENCE', 3.02, -10.5, 12, WEST, 5)
  .go(-6.6, -6, 'jump')
  .go(-6.7, 7)
  .go(-8.6, 8.6)
  .go(-7.4, 9, 'jump')
  .go(-1, 9, 'jump')
  .go(5, 9, 'jump')
  .go(11.5, 9)
  .go(7, 5.2)
  .go(6.7, 4.4, 'jump')
  .go(6.9, -8)
  .go(10.2, -9.5)
  .go(9.6, -10.8)
  .go(7.7, -10.5, 'jump')
  .go(4.6, -10.5, 'slide')
  .go(0, -10.5)
  .go(-2.3, -10.5, 'jump')
  .go(-8.6, -9.5)
  .go(-7.7, -5.8, 'jump')
  .go(-7.9, 6.5)
  .go(-9.6, 8.6)
  .go(-8.4, 9, 'jump')
  .go(-1.8, 9, 'jump')
  .go(10, 9)
  .go(13.5, 9)
  .go(13.5, 6)
  .go(9.5, 3.2)
  .go(7.3, 3, 'jump')
  .go(0, 0);

const appeals = new Draft()
  .block(-4, 4, -10, 6, 30)
  .ramp(-4, 4, 6, 30, 30, 22)
  .block(-4, 4, 30, 36, 22)
  .block(-5, 5, 46, 63, 19.4)
  .wall(2.3, 3.5, 61, 77, 27, 21)
  .wall(-3.5, -2.3, 74, 94, 27, 21.4)
  .wall(2.3, 3.5, 88, 106, 27, 21)
  .block(-5, 5, 96, 126, 18)
  .block(-5, 5, 117, 123, 24, 19.1)
  .stripe(-5, 5, 117, 123, 19.13, 0.3)
  .ramp(-4, 4, 126, 156, 18, 6)
  .block(-4, 4, 156, 159, 6)
  .block(-7, 7, 170, 188, 2)
  .block(-17, -7, 174, 188, 5.6)
  .stripe(-17, -7, 174, 188, 5.3, 0.2)
  .wall(-32, -14, 184, 185.2, 13, 7.6)
  .block(-44, -26.5, 172, 184, 5.2)
  .counter(0, -6, 30, NORTH)
  .counter(0, 51, 19.4, NORTH)
  .counter(0, 111, 18, NORTH)
  .counter(0, 175, 2, WEST - 0.5)
  .counter(-38, 179, 5.2, WEST)
  .hint(-5, 5, -10, 30, 26, 'Slide the whole slope. Jump at the very end.', 'Slide the whole slope. Jump at the very end.')
  .hint(-5, 5, 46, 70, 19.4, 'Jump from wall to wall. Look where you want to land.', 'Jump from wall to wall. Look where you want to land.')
  .sign('APPEALS', 0, 117 - 0.02, 21.8, NORTH, 7)
  .sign('YOUR WAIT IS IMPORTANT', -7 + 0.02, 181, 3.8, WEST, 7)
  .sign('ALL DECISIONS ARE FINAL', -44, 179, 9.5, WEST, 9)
  .go(0, 6, 'slide')
  .go(0, 35.2, 'jump')
  .go(0, 52)
  .go(1.5, 62, 'jump')
  .go(1.8, 73, 'jump')
  .go(-1.8, 80)
  .go(-1.8, 89, 'jump')
  .go(1.8, 95)
  .go(1.9, 103)
  .go(0.6, 115, 'slide')
  .go(0, 157.8, 'jump')
  .go(0, 176)
  .go(-5, 180, 'jump')
  .go(-12, 183)
  .go(-16, 183.4, 'jump')
  .go(-30, 182.5)
  .go(-40, 179);

export const ROUTES: Route[] = [
  {
    ...pick(intake),
    id: 'intake',
    name: 'Intake',
    brief: 'Learn the building. Four stamps, mostly on the level.',
    palette: {
      sky: 0x8d989d, fog: 0xb9bfbd, fogDensity: 0.0095, sun: 0xfff1d8, sunPower: 2.6,
      ambient: 0xaebbc4, ambientPower: 1.5, concrete: 0xb4b4b0, paint: 0xb3261e, rain: false,
    },
  },
  {
    ...pick(records),
    id: 'records',
    name: 'Records',
    brief: 'Twice round the archive tower, and all of it is up.',
    palette: {
      sky: 0x6f7480, fog: 0xd8b79a, fogDensity: 0.0105, sun: 0xffd2a4, sunPower: 3,
      ambient: 0x9aa3ba, ambientPower: 1.7, concrete: 0xb4b3b3, paint: 0x155e63, rain: false,
    },
  },
  {
    ...pick(appeals),
    id: 'appeals',
    name: 'Appeals',
    brief: 'Night shift. Downhill, in the rain, very fast.',
    palette: {
      sky: 0x0d151d, fog: 0x2d3e49, fogDensity: 0.012, sun: 0x9fc3de, sunPower: 1.7,
      ambient: 0x5f7b8e, ambientPower: 1.7, concrete: 0x8b9499, paint: 0xe0a21b, rain: true,
    },
  },
];

function pick({ boxes, ramps, counters, hints, signs, stripes, path }: Draft): Omit<Route, 'id' | 'name' | 'brief' | 'palette'> {
  return { boxes, ramps, counters, hints, signs, stripes, path };
}
