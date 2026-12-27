import * as THREE from 'three';
import { el } from '../../lib/dom';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import { Sound } from './audio';
import { createGame } from './sim/game';
import css from './style.css?inline';
import { keepGame, keepSettings, loadGame, loadSettings } from './store';
import type { Frame, Game, GameEvent, Input, State, Vec, ViewPart } from './types';
import { Ui } from './ui/ui';
import { ChaseCamera } from './view/camera';
import { Environment } from './view/env/index';
import { Feel } from './view/feel';
import { FoeBodies } from './view/foes/index';
import { Effects } from './view/fx/index';
import { HeroBody } from './view/hero/index';
import { Icons } from './view/icons';
import { Mirror } from './view/mirror';
import { People } from './view/people';
import { Screen } from './view/screen';

const AUTOSAVE = 25;                                 // seconds
/** Worth writing down straight away. */
const KEEP = new Set<GameEvent['type']>(['relic', 'learn', 'housed', 'respawn', 'dawn', 'dusk']);

export function mount(stage: HTMLElement, { signal }: MountContext): () => void {
  useStyles(css, signal);
  const canvas = el('canvas'), root = el('div', { className: 'ufp' }, canvas);
  stage.append(root);
  // Nothing in the game is a picture to save or drag off: the browser's own menu must never open over it, canvas included.
  for (const type of ['contextmenu', 'dragstart'] as const) stage.addEventListener(type, (e) => e.preventDefault(), { signal });

  const settings = loadSettings();
  const screen = new Screen(canvas), chase = new ChaseCamera(), feel = new Feel(), sound = new Sound();
  const icons = new Icons(screen.renderer), mirror = new Mirror(screen.renderer);
  const tip = new THREE.Vector3();
  let env: Environment | null = null;
  const lamp = (x: number, y: number, z: number, radius: number, hex: string, strength: number): void => env?.addLamp(x, y, z, radius, hex, strength);
  const hero = new HeroBody(), foes = new FoeBodies(lamp), people = new People(lamp);
  const effects = new Effects({ iconOf: (id) => icons.get(id as never), addLamp: lamp, tip: (out) => { hero.tip(tip); out.x = tip.x; out.y = tip.y; } });
  const bodies: ViewPart[] = [people, foes, hero, effects];
  for (const part of bodies) screen.scene.add(part.group);

  // The title drifts over the saved world, or a new one that "New game" then begins in.
  const text = loadGame();
  let game: Game = createGame(text), saved = text !== null && game.state.time > 0;
  let playing = false, frozen = false, sinceSave = 0, clock = 0, last = performance.now(), frame = 0, lifted = 0;
  let aim: Vec = { x: game.state.hero.x, y: game.state.hero.y };

  function enter(next: Game): void {
    game = next;
    if (env) { screen.scene.remove(env.group); env.dispose(); }
    env = new Environment(game.state.world); screen.scene.add(env.group);
    effects.clear(); feel.reset(); chase.snap(game.state); aim = { x: game.state.hero.x, y: game.state.hero.y };
  }
  function keep(): void { sinceSave = 0; if (playing) { saved = true; keepGame(game.save()); } }
  const saveInfo = () => (saved ? { day: game.state.day, biome: game.state.biome, time: game.state.time } : null);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applySettings = (): void => { sound.setOn(settings.sound); feel.shakeOn = settings.shake; feel.reduced = calm.matches; };
  calm.addEventListener('change', applySettings, { signal });

  const ui = new Ui({
    root, canvas, signal, settings,
    icon: (id) => icons.get(id), power: (id) => icons.power(id), relic: (id) => icons.relic(id),
    project: (x, y) => screen.project(x, y), doll: mirror,
    hooks: {
      start(fresh) {
        sound.start(); applySettings();
        if (fresh && (saved || game.state.time > 0)) enter(createGame());
        playing = true; chase.snap(game.state); lifted = 0; ui.play(game); keep();
      },
      quit() { keep(); playing = false; ui.showTitle(saveInfo()); },
      settings(next) { Object.assign(settings, next); keepSettings(settings); applySettings(); },
      menu(open) { sound.setPaused(open); if (!open) last = performance.now(); },
      sound: (kind) => sound.ui(kind),
      say: (npc, words) => sound.say(npc, words),
      changed: keep,
    },
  });

  /** One frame of everything. `extra` is scripted input, for tests. */
  function tick(realDt: number, draw = true, extra?: Partial<Input>): void {
    clock += realDt;
    const running = playing && !ui.paused, live = running ? feel.step(realDt) : 0;
    if (live > 0) {
      const input = ui.read((x, y) => screen.pick(x, y));
      if (extra) Object.assign(input, extra);
      if (input.precise) { aim.x = input.aimX; aim.y = input.aimY; } else { aim.x = chase.x; aim.y = chase.y; }
      game.step(live, input);
    }
    const s: State = game.state, events = game.drain();
    if (events.length && playing) { sound.handle(events, s); ui.handle(events); feel.handle(events, s); if (events.some((e) => KEEP.has(e.type) || (e.type === 'boss' && e.stage === 'beaten'))) sinceSave = AUTOSAVE; }
    for (const e of events) if (e.type === 'hurt') screen.hurt = Math.min(1, 0.5 + e.power * 0.5);
    if (playing) { if (running) chase.update(s, realDt, feel, aim); } else chase.title(calm.matches ? 0 : clock);
    lifted = Math.min(1, lifted + realDt / 0.6);
    screen.fade = 1 - lifted; screen.low = playing && s.mode === 'play' ? Math.max(0, 1 - s.hero.health / s.hero.maxHealth / 0.3) : 0;
    screen.setZoom(chase.zoom); screen.place(chase.x, chase.y, chase.shakeX, chase.shakeY);
    // Behind a menu the picture stands still, so it's only drawn when something in it changed. The bag needs its doll.
    const view: Frame = { state: s, events, dt: playing ? live : 0, realDt, time: clock, calm: calm.matches, camera: screen.view };
    env!.update(view); for (const part of bodies) part.update(view);
    if (draw) { mirror.update(realDt); screen.render(view); }
    if (playing) { ui.update(realDt); sound.update(s, realDt); }
    if (running && s.mode === 'play' && (sinceSave += realDt) > AUTOSAVE && s.boss === null) keep();
  }
  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!frozen) tick(dt);
  }

  const resize = new ResizeObserver(() => { screen.resize(root.clientWidth, root.clientHeight); chase.halfW = screen.view.halfW / chase.zoom; chase.halfH = screen.view.halfH / chase.zoom; effects.lines = screen.rows; });
  resize.observe(root);
  screen.resize(root.clientWidth, root.clientHeight);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (document.hidden) { ui.pause(); keep(); }
    sound.setPaused(document.hidden || ui.paused);
  }, { signal });
  window.addEventListener('pagehide', keep, { signal });

  if (import.meta.env.DEV) {
    /** Play without waiting: 60 steps a second, drawing only the last. */
    const advance = (seconds: number, input?: Partial<Input> | ((s: State) => Partial<Input>)): void => {
      const n = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < n; i++) tick(1 / 60, i === n - 1, typeof input === 'function' ? input(game.state) : input);
      last = performance.now();
    };
    Object.assign(window, { peaks: { get game() { return game; }, get env() { return env; }, screen, chase, feel, ui, effects, advance, freeze(on = true) { frozen = on; } } });
  }

  enter(game); applySettings(); ui.showTitle(saveInfo());
  frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame); resize.disconnect(); keep();
    sound.close(); env?.dispose(); for (const part of bodies) part.dispose();
    icons.dispose(); mirror.dispose(); screen.dispose();
  };
}
