import { el } from '../../lib/dom';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import { Sound } from './audio';
import { load, store } from './save';
import { createGame } from './sim/game';
import css from './style.css?inline';
import hudCss from './ui/hud.css?inline';
import menusCss from './ui/menus.css?inline';
import type { Game, GameEvent, GameView, Input, SpiritId, ViewPart } from './types';
import { craft } from './ui/craft';
import { Hud } from './ui/hud';
import { Controls } from './ui/input';
import { Menus } from './ui/menus';
import { ChaseCamera } from './view/camera';
import { Feel } from './view/feel';
import { FoeBodies } from './view/foes';
import { Fx } from './view/fx';
import { HeroBody } from './view/hero';
import { Renderer } from './view/render';
import { disposeLook } from './view/style';
import { WorldView } from './view/world';

/** How long the last moments stay on screen before their card. */
const LAST_LOOK = { dead: 2.4, won: 7 };

export function mount(stage: HTMLElement, { signal }: MountContext): () => void {
  useStyles(`${css}\n${hudCss}\n${menusCss}`, signal);
  const canvas = el('canvas', { className: 'unrung-bell-canvas' });
  const root = el('div', { className: 'unrung-bell' }, canvas);
  stage.append(root);
  craft(root, signal);

  const saved = load();
  const keep = () => store(saved);
  let game: Game = createGame({ save: saved.game });
  let playing = false, frozen = false, frame = 0, last = performance.now(), over = 0;
  /** Seconds shown so far, and seconds simulated: the second stands still in a hit-stop. */
  let clock = 0, simClock = 0;

  const screen = new Renderer(canvas);
  const chase = new ChaseCamera();
  const feel = new Feel();
  const sound = new Sound();
  const world = new WorldView(game.view.level, screen.scene);
  const hero = new HeroBody(), foes = new FoeBodies(), fx = new Fx();
  fx.setTargets({ heroTip: (out) => hero.tip(out), heroMuzzle: (out) => hero.muzzle(out) });
  const parts: ViewPart[] = [world, hero, foes, fx];
  screen.scene.add(world.group, hero.group, foes.group, fx.group);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const setCalm = () => void (feel.reduced = calm.matches);
  setCalm();
  calm.addEventListener('change', setCalm, { signal });

  const pause = () => {
    if (playing && !menus.current && game.view.mode === 'play') {
      controls.reset();
      menus.show('pause', { view: game.view });
      sound.setPaused(true);
      keepGame();
    }
  };
  const resume = () => {
    controls.reset();
    menus.hide();
    sound.setPaused(false);
  };
  const keepGame = () => {
    saved.game = game.save();
    keep();
  };

  const controls = new Controls(root, canvas, { pause }, signal);
  const hud = new Hud(root, signal);
  hud.show(false);
  const applySettings = () => {
    sound.setOn(saved.settings.sound);
    feel.shakeOn = saved.settings.shake;
    controls.sensitivity = saved.settings.sensitivity;
  };
  const menus: Menus = new Menus(
    root,
    {
      begin(fresh) {
        if (fresh) saved.game = null;
        sound.start();
        start();
      },
      resume,
      leaveShrine() {
        game.leaveShrine();
        controls.reset();
        menus.hide();
        keepGame();
      },
      kindle(id) {
        const done = game.kindle(id);
        if (done) keepGame();
        return done;
      },
      follow(id: SpiritId) {
        const done = game.follow(id);
        if (done) keepGame();
        return done;
      },
      revive() {
        game.revive();
        fresh();
        keepGame();
      },
      restart() {
        saved.game = null;
        sound.setPaused(false);
        start();
      },
      setting(name, value) {
        Object.assign(saved.settings, { [name]: value });
        applySettings();
        keep();
      },
      press: (kind) => sound.ui(kind),
    },
    { hasSave: !!saved.game, settings: saved.settings },
    signal,
  );
  applySettings();

  /** After a jump in place or time: nothing from before should linger. */
  function fresh(): void {
    over = 0;
    feel.reset();
    controls.reset();
    controls.setView(game.view);
    chase.snap(game.view);
    menus.hide();
  }
  function start(): void {
    game = createGame({ save: saved.game });
    playing = true;
    hud.show(true);
    fresh();
    keepGame();
  }

  function handle(events: readonly GameEvent[]): void {
    const { view } = game;
    sound.handle(events, view);
    for (const part of parts) part.handle?.(events, view);
    hud.handle(events, view);
    for (const event of events) {
      if (event.type === 'shrine') {
        controls.reset();
        menus.show('shrine', { view, sparks: game.sparks() });
        keepGame();
      } else if (event.type === 'pickup' || event.type === 'spiritgained' || (event.type === 'boss' && event.stage === 'beaten')) keepGame();
    }
  }

  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    // Slow phones catch up to a tenth of a second a frame: choppy, not slow motion.
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!frozen) tick(dt, true);
  }

  /** One frame of everything. `extra` is for scripted play in dev builds. */
  function tick(dt: number, draw: boolean, extra?: Partial<Input>): void {
    const { view } = game;
    const held = menus.current === 'pause' || menus.current === 'controls';
    const live = held ? 0 : dt;
    clock += live;

    controls.enabled = playing && !menus.current && view.mode === 'play';
    controls.setView(view);
    let simDt = live;
    if (playing) {
      const look = controls.look(dt);
      if (!menus.current) chase.turn(look.yaw, saved.settings.invertY ? -look.pitch : look.pitch);
      simDt = feel.step(live);
      // Even a held frame reads the controls, so a press inside a hit-stop isn't lost.
      if (!held) {
        const input = controls.read(chase.yaw, chase.pitch);
        if (extra && !menus.current) Object.assign(input, extra);
        game.step(simDt, input);
      }
      const events = game.drain();
      feel.handle(events, view);
      if (events.length) handle(events);
      if ((view.mode === 'dead' || view.mode === 'won') && !menus.current) {
        over += dt;
        if (over > LAST_LOOK[view.mode]) {
          controls.reset();
          if (view.mode === 'won') {
            saved.game = null;
            keep();
          } else keepGame();
          menus.show(view.mode, { view });
        }
      }
      chase.update(screen.camera, view, live, feel);
    } else chase.title(screen.camera, view, dt, calm.matches ? 0 : clock, root.clientWidth > root.clientHeight);

    simClock += simDt;
    hero.fade = playing ? chase.closeness : 0;
    for (const part of parts) part.update(view, simDt, simClock);
    if (draw) screen.render(clock, feel);
    else screen.camera.updateMatrixWorld();
    if (playing) hud.update(view, screen.camera, live, controls.device, controls.loose);
    sound.update(view, dt, playing ? chase.yaw : undefined);
  }

  const resize = new ResizeObserver(() => screen.resize(root.clientWidth, root.clientHeight));
  resize.observe(root);
  screen.resize(root.clientWidth, root.clientHeight);
  document.addEventListener(
    'visibilitychange',
    () => {
      last = performance.now();
      if (document.hidden) pause();
      sound.setPaused(document.hidden || menus.current === 'pause');
    },
    { signal },
  );

  if (import.meta.env.DEV) {
    /** Simulate without waiting: the whole loop at 60 steps a second, drawing only the last. Presses in `input` apply to the first step. */
    const advance = (seconds: number, input?: Partial<Input> | ((view: GameView) => Partial<Input> | undefined)) => {
      const n = Math.max(1, Math.round(seconds * 60));
      const once = typeof input === 'object' ? { ...input } : undefined;
      for (let i = 0; i < n; i++) {
        tick(1 / 60, i === n - 1, typeof input === 'function' ? input(game.view) : once);
        if (once) for (const key of Object.keys(once) as (keyof Input)[]) if (key.endsWith('Pressed') || key === 'tool' || key === 'nextTool' || key === 'lockShift') delete once[key];
      }
      last = performance.now();
    };
    Object.assign(window, {
      unrung: {
        get game() { return game; }, menus, chase, feel, screen, controls, advance,
        /** Stop real time from moving the game, so only `advance` does. */
        freeze(on = true) { frozen = on; },
      },
    });
  }
  chase.snap(game.view);
  menus.show('title');
  frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    if (playing && game.view.mode !== 'won') keepGame();
    menus.dispose();
    hud.dispose();
    sound.close();
    for (const part of parts) part.dispose();
    disposeLook();
    screen.dispose();
  };
}
