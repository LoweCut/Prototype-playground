/** One run of the game: puts the pieces of the simulation together, steps them, and answers the interface. */
import { FISH } from '../data/fish';
import { CAPTAIN, STAGES } from '../data/world';
import type { CaptainId, GameCommands, GameEvent, GameView, Input, World } from '../types';
import { collide, stepBoat, throttle } from './boat';
import { stepCombat, useAbility } from './combat';
import { cast, landed, press, stepLine } from './fishing';
import { autoStow, canPlace, findPiece, newHold, place, removePiece } from './hold';
import { derive } from './items';
import { changeDread, clockRate, earn, enterStage, giveItem, lootWreck, offerChoice, openPoi, passClock, refresh, salePrice, secondsToMorning, stepDread, stepPhantomRocks, stepPickups, stepRing, type Run } from './run';
import { emit, mulberry, type Derived, type Sim } from './state';

const STEP = 1 / 60;

export interface Game { view: GameView; commands: GameCommands; step(dt: number, input: Input): void; drain(): GameEvent[]; sim: Sim }

export function createGame(options: { seed: number; captain: CaptainId; stage?: number; immortal?: boolean }): Game {
  const cap = CAPTAIN[options.captain], index = Math.max(0, Math.min(4, options.stage ?? 0));
  let ids = 1;
  const hold = newHold(() => ids++);
  const run: Run = {
    mode: 'sail', seed: options.seed, time: 0, clock: 0, clockRunning: false, hour: 6, day: 1, phase: 'day', dark: 0, threat: 1, dread: 0, scrip: 0,
    captain: cap.id, captainDef: cap, stage: STAGES[index]!, world: {} as World,
    boat: { x: 0, z: 0, vx: 0, vz: 0, heading: 0, turn: 0, speed: 0, hull: cap.hull, maxHull: cap.hull, heat: 0, overheated: false, boosting: false, invuln: 0, ability: { id: cap.ability, left: 0, cooldown: 0, charges: 1 }, lamp: 14, lampOn: false, aim: 0, sinceShot: 99, boarders: 0, docked: false },
    enemies: [], shots: [], zones: [], pickups: [], buoys: [], phantomRocks: [], spots: [], pois: [],
    ring: { phase: 'cold', fed: 0, need: 8, charge: 0, radius: 26 }, hold, items: new Map(), minigame: null, choice: null, offers: [], repairCost: 0, prompt: null,
    stats: { time: 0, kills: 0, fish: 0, aberrant: 0, scrip: 0, damage: 0, topFish: null }, outcome: null, killer: null,
    input: { moveX: 0, moveZ: 0, boost: false }, events: [], rng: mulberry(options.seed), nextId: ids, clockDt: 0, bossDead: false, immortal: options.immortal,
    // Starting further in, as if the places before had taken the usual time.
    line: null, minutes: index * 5, greeted: false, bossPaid: false, dreadTick: 0, phantomIn: 3, arenaTime: 0, deadFor: 0,
  };
  enterStage(run, index);

  const deny = (reason: string) => emit(run, { type: 'denied', reason });
  const atSea = () => run.mode === 'sail' || run.mode === 'fishing';
  const fishAboard = () => run.hold.pieces.filter((p) => p.kind === 'fish');
  /** After a command, so nothing on show is stale while the sea is paused. */
  const settle = () => { if (run.mode !== 'over') refresh(run, derive(run)); };

  function endLine(): void {
    const spot = run.line?.spot;
    if (spot) {
      const wrong = run.phase === 'dusk' || run.phase === 'night' ? 'day' : 'night';
      if (spot.stock <= 0 || FISH[spot.fish].when === wrong) spot.up = false;
    }
    run.line = null;
    run.minigame = null;
    if (run.mode !== 'over') run.mode = 'sail';
  }
  /** Straight back in if the spot has more. */
  function castAgain(): void {
    const spot = run.line?.spot;
    if (!spot || spot.stock <= 0) return endLine();
    run.mode = 'fishing';
    run.line = cast(run, { spot });
  }
  function reelIn(d: Derived): void {
    const line = run.line!, { stats } = run;
    if (line.wreck) {
      lootWreck(run, line.wreck);
      return endLine();
    }
    const piece = landed(run, line), value = salePrice(run, d, piece), fish = piece.fish!, aberrant = !!piece.aberrant;
    line.spot!.stock--;
    stats.fish++;
    if (aberrant) {
      stats.aberrant++;
      changeDread(run, 6 * d.dread);
    }
    if (value > (stats.topFish?.value ?? 0)) stats.topFish = { fish, aberrant, value };
    emit(run, { type: 'caught', fish, aberrant, value });
    run.hold.pending = piece;
    run.minigame = null;
    if (autoStow(run)) castAgain();
    else run.mode = 'stow';
  }

  function tick(dt: number): void {
    run.time += dt;
    run.clockDt = 0;
    if (run.mode === 'over') return;
    const d = derive(run);
    if (run.mode === 'dock') changeDread(run, -12 * dt);
    if (!atSea()) return refresh(run, d);
    run.stats.time += dt;
    run.clockDt = dt * clockRate(run);
    passClock(run, d, run.clockDt);
    stepBoat(run, d, dt);
    stepDread(run, d, dt);
    stepPhantomRocks(run, dt);
    if (run.line && run.mode === 'fishing') {
      const { line } = run;
      line.pull = throttle(run) > 0.6 ? line.pull + dt : 0;
      if (line.pull > 0.3) endLine();
      else if (stepLine(run, d, line, dt)) reelIn(d);
    }
    stepPickups(run, dt);
    stepRing(run, dt);
    if (atSea()) stepCombat(run, d, dt);
    // Tar, mites and shoves move the boat too.
    collide(run, false);
    refresh(run, d);
  }

  function dockAt(): void {
    const dock = run.pois[0]!;
    Object.assign(run.boat, { docked: true, boosting: false, x: dock.x + Math.sin(dock.heading) * 2.5, z: dock.z + Math.cos(dock.heading) * 2.5, vx: 0, vz: 0, turn: 0, speed: 0 });
    run.mode = 'dock';
    emit(run, { type: 'dock' });
    if (run.greeted) return;
    run.greeted = true;
    offerChoice(run);
  }

  const commands: GameCommands = {
    interact() {
      const { prompt, boat } = run;
      if (run.mode !== 'sail' || !prompt) return;
      const spot = prompt.kind === 'spot' && run.spots.find((s) => s.id === prompt.id), poi = run.pois.find((p) => p.id === prompt.id);
      if (!prompt.affordable) {
        deny(prompt.kind === 'dock' ? 'The dock is shut while the Lift runs' : prompt.kind === 'ring' ? 'The Lift eats fish, and you have none' : `That costs ${prompt.cost} scrip, you have ${run.scrip}`);
      } else if (spot || poi?.kind === 'wreck') {
        run.line = cast(run, spot ? { spot } : { wreck: poi! });
        run.mode = 'fishing';
      } else if (poi?.kind === 'dock') dockAt();
      else if (poi && (poi.kind !== 'ring' || run.ring.phase === 'cold')) openPoi(run, poi);
      else if (poi && run.stage.id !== 'return') {
        boat.hull = Math.min(boat.maxHull, boat.hull + boat.maxHull * 0.75);
        changeDread(run, -run.dread / 2);
        enterStage(run, run.world.index + 1);
      } else if (poi) {
        run.outcome = 'won';
        run.mode = 'over';
        run.prompt = null;
        emit(run, { type: 'over', outcome: 'won' });
      }
      settle();
    },
    ability() { if (atSea()) useAbility(run, derive(run)); },
    reel() { if (run.mode === 'fishing' && run.line) press(run, run.line); },
    stopFishing() {
      if (run.mode !== 'fishing') return;
      endLine();
      settle();
    },
    openHold() {
      if (!atSea()) return;
      run.mode = 'stow';
      settle();
    },
    closeHold() {
      if (run.mode !== 'stow') return;
      if (run.hold.pending) return deny('Find room for the catch, or throw it back');
      run.mode = run.minigame ? 'fishing' : 'sail';
      if (run.line && !run.minigame) castAgain();
      settle();
    },
    place(id, x, y, rot) {
      const ok = run.mode !== 'over' && place(run, id, x, y, rot);
      if (ok) settle();
      return ok;
    },
    canPlace: (id, x, y, rot) => canPlace(run.hold, id, x, y, rot),
    autoStow: () => autoStow(run),
    discard(id) {
      const piece = findPiece(run.hold, id);
      if (run.mode === 'over' || piece?.kind !== 'fish') return;
      removePiece(run.hold, piece);
      emit(run, { type: 'discard' });
    },
    sellAll() {
      const fish = fishAboard(), total = commands.sellValue();
      if (run.mode !== 'dock' || !fish.length) return 0;
      run.hold.pieces = run.hold.pieces.filter((p) => p.kind !== 'fish');
      earn(run, total);
      emit(run, { type: 'sold', total, count: fish.length });
      settle();
      return total;
    },
    sellValue(id) {
      const d = derive(run), list = id === undefined ? fishAboard() : [findPiece(run.hold, id)];
      return list.reduce((sum, p) => sum + (p ? salePrice(run, d, p) : 0), 0);
    },
    repair() {
      const { hold, boat } = run;
      if (run.mode !== 'dock' || !run.repairCost) return;
      if (run.scrip < run.repairCost) return deny(`Repairs cost ${run.repairCost} scrip, you have ${run.scrip}`);
      run.scrip -= run.repairCost;
      boat.hull = boat.maxHull;
      hold.cells = hold.cells.map((c) => (c === 'broken' ? 'open' : c));
      emit(run, { type: 'repaired' });
      settle();
    },
    buyGear(i) {
      const offer = run.offers[i];
      if (run.mode !== 'dock' || !offer) return;
      if (run.scrip < offer.cost) return deny(`That costs ${offer.cost} scrip, you have ${run.scrip}`);
      run.scrip -= offer.cost;
      run.hold.pieces.find((p) => p.gear === offer.gear)!.tier = offer.tier;
      emit(run, { type: 'bought', gear: offer.gear, tier: offer.tier });
      settle();
    },
    sleep() {
      if (run.mode !== 'dock') return;
      const d = derive(run);
      // In small steps, so dusk still comes and goes for the sea.
      for (let left = secondsToMorning(run); left > 1e-6; left -= 5) passClock(run, d, Math.min(5, left));
      changeDread(run, -run.dread);
      settle();
    },
    leaveDock() {
      if (run.mode !== 'dock') return;
      const { heading } = run.pois[0]!;
      Object.assign(run.boat, { docked: false, heading, vx: Math.sin(heading) * 6, vz: Math.cos(heading) * 6 });
      run.mode = 'sail';
      emit(run, { type: 'undock' });
      settle();
    },
    choose(i) {
      const item = run.choice?.[i];
      if (run.mode !== 'choice' || !item) return;
      run.choice = null;
      run.mode = 'dock';
      giveItem(run, item);
      settle();
    },
  };

  return {
    view: run, commands, sim: run,
    step(dt, input) {
      run.input = { moveX: input.moveX || 0, moveZ: input.moveZ || 0, boost: input.boost };
      const n = Math.ceil(dt / STEP - 1e-6);
      for (let i = 0; i < n; i++) tick(dt / n);
    },
    drain() {
      const out = run.events;
      run.events = [];
      return out;
    },
  };
}
