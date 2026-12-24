import type { Counter, Route } from './routes';
import { Sim, STEP, type Input } from './sim';

export const FRAME_STEPS = 4; // ghosts store one frame per 4 steps, 30 a second
export const FRAME_SIZE = 4; // x, y, z, yaw

export interface Recording {
  time: number;
  /** Time at each counter after the start. The last one equals `time`. */
  splits: number[];
  frames: number[];
}

/** One attempt at a route: the player's body plus the clock, stamps and respawns. */
export class Run {
  sim: Sim;
  steps = 0;
  started = false;
  /** Index of the last counter reached. */
  stamped = 0;
  splits: number[] = [];
  frames: number[] = [];
  falls = 0;
  /** What happened in the last step. */
  news: 'stamp' | 'fall' | 'finish' | null = null;

  constructor(readonly route: Route) {
    this.sim = new Sim(route);
    this.respawn();
  }

  get time(): number {
    return this.steps * STEP;
  }
  get finished(): boolean {
    return this.stamped === this.route.counters.length - 1;
  }
  get next(): Counter | undefined {
    return this.route.counters[this.stamped + 1];
  }

  respawn(): void {
    const counter = this.route.counters[this.stamped]!;
    this.sim.place(counter.x, counter.y, counter.z, counter.yaw);
  }

  step(input: Input): void {
    this.news = null;
    if (this.finished) return;
    // The clock waits for your first move.
    this.started ||= input.forward !== 0 || input.strafe !== 0 || input.jump;
    this.sim.step(input);
    if (!this.started) return;
    if (this.steps % FRAME_STEPS === 0) this.record();
    this.steps++;

    const next = this.next!;
    const { x, y, z } = this.sim;
    if (Math.hypot(x - next.x, z - next.z) < next.width / 2 && y > next.y - 0.5 && y < next.y + 3.5) {
      this.stamped++;
      this.splits.push(this.time);
      this.news = this.finished ? 'finish' : 'stamp';
      if (this.finished) this.record();
    } else if (y < Math.min(next.y, this.route.counters[this.stamped]!.y) - 9) {
      this.falls++;
      this.respawn();
      this.news = 'fall';
    }
  }

  private record(): void {
    const { x, y, z, yaw } = this.sim;
    this.frames.push(round(x), round(y), round(z), round(yaw));
  }

  get recording(): Recording {
    return { time: this.time, splits: [...this.splits], frames: this.frames };
  }
}

/** Run the route's waypoints through the same physics the player gets. */
export function simulateClerk(route: Route, trace?: (run: Run, target: number) => void): Recording | null {
  const run = new Run(route);
  const input: Input = { forward: 1, strafe: 0, yaw: run.sim.yaw, jump: false, slide: false };
  let target = 0;
  let from = { x: run.sim.x, z: run.sim.z };
  for (let i = 0; i < 120 / STEP && !run.finished; i++) {
    const point = route.path[target] ?? route.path.at(-1)!;
    const { x, z } = run.sim;
    const dx = point.x - x;
    const dz = point.z - z;
    const passed = dx * (point.x - from.x) + dz * (point.z - from.z) <= 0;
    input.jump = false;
    if (target < route.path.length && (passed || Math.hypot(dx, dz) < 0.35)) {
      input.jump = point.jump;
      input.slide = point.slide;
      from = point;
      target++;
    }
    const aim = route.path[Math.min(target, route.path.length - 1)]!;
    const want = Math.atan2(-(aim.x - x), -(aim.z - z));
    const turn = Math.atan2(Math.sin(want - input.yaw), Math.cos(want - input.yaw));
    input.yaw += Math.sign(turn) * Math.min(Math.abs(turn), 9 * STEP);
    run.step(input);
    trace?.(run, target);
    if (run.falls > 0) return null;
  }
  return run.finished ? run.recording : null;
}

const round = (value: number) => Math.round(value * 1000) / 1000;
