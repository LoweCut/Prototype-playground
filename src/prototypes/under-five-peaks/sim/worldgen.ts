/** Builds the mountain from a seed. Same seed, same mountain. The parts live in `gen/`. */
import type { Vec } from '../types';
import { WORLD } from '../data/tune';
import { Gen, type End, type Layer } from './gen/base';
import { forest, furnish, ores, pools, rests, silk } from './gen/fill';
import { altar, caveMouth, court, home, nest, throne, type Arena } from './gen/places';
import { deepRuins, surfaceRuins } from './gen/ruins';
import { kilnHalls, lay, loessChambers, rootTunnels, silkHollows, surfaceLine, tidy } from './gen/terrain';
import { World } from './grid';

export function generate(seed: number, id: () => number): World {
  const world = new World(), g = new Gen(world, seed, id), side = g.chance(0.5) ? 1 : -1;
  surfaceLine(g);
  lay(g);
  home(g);
  const mouth = caveMouth(g);

  // Built places go in first; caves then have to find their way round them.
  const hall = court(g, WORLD.home + side * g.int(44, 74)), web = nest(g, WORLD.home - side * g.int(30, 70)), fire = throne(g, WORLD.home + side * g.int(5, 50));
  const mid = (a: Arena) => a.box.x + a.box.w / 2;
  const cloud = { x: mouth.x + g.int(-20, 18), y: 158 + g.int(0, 4) }, bind = { x: mid(hall) - side * g.int(28, 40), y: 131 };
  const hairs = { x: mid(hall) - side * g.int(48, 60), y: 90 + g.int(0, 3) }, ring = { x: mid(web) + side * g.int(46, 60), y: 60 + g.int(0, 4) }, stone = { x: mid(fire) - side * g.int(42, 56), y: 31 };
  altar(g, cloud, 'cloudstep'); altar(g, bind, 'bind'); altar(g, hairs, 'hairs'); altar(g, ring, 'firering'); altar(g, stone, 'boulder');

  rootTunnels(g); loessChambers(g); silkHollows(g); kilnHalls(g);

  // One way down that can be walked, past every altar and arena in turn.
  const by = (a: Vec, to: number): End => { const out = to > a.x ? 1 : -1; return { x: a.x + out * 9, y: a.y + 2, out }; };
  const door = (a: Arena, x: number): End => (Math.abs(a.left.x - x) < Math.abs(a.right.x - x) ? a.left : a.right);
  const turns: Vec[] = [];
  const way = (a: End, b: End, round?: Arena) => {              // `round`: keep to this side of its walls
    const left = round && b.x < mid(round);
    turns.push(...g.zigzag(a, b, 2.1, round && !left ? round.right.x : 12, left ? round.left.x : WORLD.w - 12));
  };
  const court1 = door(hall, bind.x), court2 = door(hall, hairs.x), nest1 = door(web, ring.x), throne1 = door(fire, stone.x);
  g.dry = true;
  way(mouth, by(cloud, mouth.x)); way(by(cloud, bind.x), by(bind, cloud.x)); way(by(bind, court1.x), court1, hall);
  way(court2, by(hairs, court2.x)); way(by(hairs, ring.x), by(ring, hairs.x)); way(by(ring, nest1.x), nest1, web);
  way(by(ring, stone.x), by(stone, ring.x)); way(by(stone, throne1.x), throne1, fire);
  g.dry = false;
  // Side doors: every altar and arena also opens on the caves about it.
  const join = (layer: Layer, a: Vec) => {
    let best: Vec | null = null, far = 70;
    for (const r of g.rooms) { const p = { x: a.x < r.x ? r.x + 1 : r.x + r.w - 2, y: r.y + (layer === 'silk' ? r.h / 2 : 2) }, d = Math.hypot(p.x - a.x, p.y - a.y); if (r.layer === layer && d < far) { far = d; best = p; } }
    if (best) g.tunnel(a.x, a.y, best.x, best.y, 1.9, 2);
  };
  for (const s of [-1, 1]) { join('loess', by(hairs, hairs.x + s)); join('silk', by(ring, ring.x + s)); join('kiln', by(stone, stone.x + s)); }
  for (const [layer, a] of [['loess', hall], ['silk', web], ['kiln', fire]] as const) { join(layer, a.left); join(layer, a.right); }
  // Two more holes in the ground, far out on the snow and the sand.
  for (const [x, low] of [[g.int(84, 98), 140], [g.int(302, 314), 138]] as const) { const y = world.surface[x]!; g.tunnel(x, y + 1, x, y - 5, 1.8, 0); g.zigzag({ x, y: y - 5 }, { x: x + g.int(-14, 14), y: low }); }
  tidy(g);

  surfaceRuins(g); deepRuins(g);
  ores(g); silk(g); pools(g);
  rests(g, turns); forest(g); furnish(g);
  world.dirty.length = 0; world.version = 1;
  return world;
}
