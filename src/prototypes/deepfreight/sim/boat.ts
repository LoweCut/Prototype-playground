/** Steering, drift, boost heat and running into things. */
import { BOAT_R, boostStarted, hurtBoat, solids } from './combat';
import { emit, type Derived, type Sim } from './state';

const BOOST = 1.75, HEAT_S = 4, COOL_S = 5;
/** Knocks gentler than this (m/s into the rock) only bounce. */
const HARD = 6;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const throttle = (sim: Sim): number => Math.min(1, Math.hypot(sim.input.moveX, sim.input.moveZ));

export function stepBoat(sim: Sim, d: Derived, dt: number): void {
  const { boat, input, world } = sim, fishing = sim.mode === 'fishing';
  const power = fishing ? 0 : throttle(sim), ramming = boat.ability.id === 'ram' && boat.invuln > 0 && Math.hypot(boat.vx, boat.vz) > 20;

  const boost = input.boost && power > 0.1 && !boat.overheated;
  if (boost !== boat.boosting) {
    boat.boosting = boost;
    emit(sim, { type: 'boost', on: boost });
    if (boost) boostStarted(sim, d);
  }
  boat.heat = Math.max(0, Math.min(1, boat.heat + (boost ? dt / HEAT_S : -dt / COOL_S)));
  if (boat.heat >= 1) {
    boat.overheated = true;
    boat.boosting = false;
    emit(sim, { type: 'overheat' });
    emit(sim, { type: 'boost', on: false });
  } else if (boat.heat === 0) boat.overheated = false;

  const off = power > 0.05 ? wrap(Math.atan2(input.moveX, input.moveZ) - boat.heading) : 0;
  const most = boat.boosting ? 1.7 : 2.3, want = Math.max(-most, Math.min(most, off * 3.5)) * Math.min(1, power * 1.5);
  boat.turn += (want - boat.turn) * (1 - Math.exp(-7 * dt));
  boat.heading = wrap(boat.heading + boat.turn * dt);

  const hx = Math.sin(boat.heading), hz = Math.cos(boat.heading);
  let ahead = boat.vx * hx + boat.vz * hz, side = boat.vx * hz - boat.vz * hx;
  if (!ramming) {
    // Facing away from where you're steering, the engine idles until the bow comes round.
    const target = d.speed * power * (boat.boosting ? BOOST : 1) * Math.max(0.2, Math.cos(off));
    const rate = fishing ? 3 : power > 0.05 ? (target > ahead ? (boat.boosting ? 2.6 : 1.7) : 1.3) : 0.8;
    ahead += (target - ahead) * (1 - Math.exp(-rate * dt));
    side *= Math.exp(-(fishing ? 4 : 2.3) * dt);
    boat.vx = hx * ahead + hz * side;
    boat.vz = hz * ahead - hx * side;
  }
  // Past the edge the sea leans on you, harder the further you go.
  const r = Math.hypot(boat.x, boat.z), past = r - world.radius;
  if (past > 0) {
    const push = Math.min(60, 6 + past * 5) * dt;
    boat.vx -= (boat.x / r) * push;
    boat.vz -= (boat.z / r) * push;
  }
  boat.x += boat.vx * dt;
  boat.z += boat.vz * dt;
  collide(sim, true);
  boat.speed = boat.vx * hx + boat.vz * hz;
}

/** Push the boat out of anything solid. `knock`: bounce, and hurt if it was hard. */
export function collide(sim: Sim, knock: boolean): void {
  const { boat } = sim, dock = sim.pois.find((p) => p.kind === 'dock') ?? { x: 1e4, z: 1e4, heading: 0 }, sx = Math.sin(dock.heading), sz = Math.cos(dock.heading);
  const hit = (cx: number, cz: number, cr: number): boolean => {
    let nx = boat.x - cx, nz = boat.z - cz;
    const min = cr + BOAT_R, dist = Math.hypot(nx, nz);
    if (dist >= min) return false;
    if (dist > 0.001) { nx /= dist; nz /= dist; } else { nx = 1; nz = 0; }
    boat.x = cx + nx * (min + 0.001);
    boat.z = cz + nz * (min + 0.001);
    const into = -(boat.vx * nx + boat.vz * nz);
    if (!knock || into <= 0) return true;
    boat.vx += nx * into * 1.35;
    boat.vz += nz * into * 1.35;
    if (into > 1.5) emit(sim, { type: 'bump', x: cx + nx * cr, z: cz + nz * cr, force: into });
    if (into > HARD) hurtBoat(sim, (into - HARD) * 2.2, 'rock', nx, nz);
    return true;
  };
  // A few rounds, because leaving one rock can push into its neighbour.
  for (let i = 0; i < 8; i++) {
    let touched = false;
    for (const c of solids(sim.world)) if (hit(c.x, c.z, c.r)) touched = true;
    for (const p of sim.phantomRocks) if (p.real && hit(p.x, p.z, p.r)) touched = true;
    for (const back of [3, 5, 7]) if (hit(dock.x - sx * back, dock.z - sz * back, 1.1)) touched = true;
    if (!touched) return;
  }
}
