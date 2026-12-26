import { Mail } from 'lucide';
import * as THREE from 'three';
import type { MountContext } from '../../shell/types';
import { el } from '../../lib/dom';
import { useStyles } from '../../lib/styles';
import { Sound } from './audio';
import panelsCss from './panels.css?inline';
import { beats, load, store, type Best } from './save';
import { createGame, type Game } from './sim/game';
import skinCss from './skin.css?inline';
import css from './style.css?inline';
import type { CaptainId, GameCommands, GameView } from './types';
import { Hud } from './ui/hud';
import { furnish } from './ui/pixels';
import { Controls } from './ui/input';
import { button } from './ui/kit';
import { Menus } from './ui/menus';
import { Panels } from './ui/panels';
import { BoatView } from './view/boat';
import { ChaseCamera } from './view/camera';
import { Creatures } from './view/creatures';
import { Environment } from './view/environment';
import { Feel } from './view/feel';
import { Fx } from './view/fx';
import { easeColor, tintFor } from './view/hour';
import { lights } from './view/kit';
import type { ViewPart } from './view/ports';
import { PixelRenderer } from './view/render';
import { sea } from './view/waves';

/** How long the wreck, or the ride home, stays on screen before the end card. */
const LAST_LOOK = { sunk: 2.6, won: 5.5 };
/** After this long the ride home can be skipped, not before: the press that took the Lift may still be bouncing. */
const SKIP_AFTER = 1.5;

export function mount(stage: HTMLElement, { signal }: MountContext): () => void {
  useStyles(css, signal);
  useStyles(panelsCss, signal);
  useStyles(skinCss, signal);
  const canvas = el('canvas', { className: 'deepfreight-canvas' });
  const root = el('div', { className: 'deepfreight' }, canvas);
  furnish(root, signal);
  stage.append(root);

  const saved = load();
  const keep = () => store(saved);
  let game: Game = createGame({ seed: newSeed(), captain: saved.captain });
  let playing = false, sinceOver = 0, frame = 0, last = performance.now(), looped = 0;
  /** The captain on show before a run starts: the same sea with someone else at the wheel. */
  let shown: GameView = game.view;

  const pixel = new PixelRenderer(canvas);
  const chase = new ChaseCamera();
  const feel = new Feel();
  const sound = new Sound();
  const boat = new BoatView(), creatures = new Creatures(), environment = new Environment(), fx = new Fx();
  // The boat goes first so its lamp is never the one dropped.
  const parts: ViewPart[] = [boat, environment, creatures, fx];
  for (const part of parts) pixel.scene.add(part.group);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const setCalm = () => void (feel.reduced = calm.matches);
  setCalm();
  calm.addEventListener('change', setCalm, { signal });
  feel.shakeOn = saved.shake;
  sound.setOn(saved.sound);

  /** Always the current run's commands, though the panels outlive runs. */
  const commands = new Proxy({} as GameCommands, { get: (_, key: keyof GameCommands) => game.commands[key] });
  const paused = () => !playing || !!menus.current;
  const pause = () => {
    if (menus.current === 'pause') menus.hide();
    else if (playing && !menus.current && !game.view.outcome) {
      controls.reset();
      menus.show('pause', { view: game.view });
    }
  };
  const actions = { interact: () => game.commands.interact(), ability: () => game.commands.ability(), openHold: () => game.commands.openHold(), pause };
  const hud = new Hud(root, actions, {
    learned: saved.learned,
    onLearned(id) {
      saved.learned = [...new Set([...saved.learned, id])];
      keep();
    },
  });
  const panels = new Panels(root, commands, signal);
  const controls = new Controls(root, canvas, actions, signal);
  const menus: Menus = new Menus(
    root,
    {
      captain(id) {
        saved.captain = id;
        shown = Object.create(game.view, { captain: { value: id } }) as GameView;
      },
      sail,
      resume: () => menus.hide(),
      restart: () => sail(saved.captain),
      sound(on) {
        saved.sound = on;
        sound.setOn(on);
        keep();
      },
      shake(on) {
        saved.shake = feel.shakeOn = on;
        keep();
      },
      screen(screen) {
        sound.setPaused(playing && screen === 'pause');
        if (screen) controls.reset();
        // Back at the title or choosing again after a run: a fresh morning behind it, not the wreck.
        if ((screen === 'title' || screen === 'captains') && playing) lobby();
      },
    },
    { captain: saved.captain, sound: saved.sound, shake: saved.shake, best: saved.best },
  );

  // The ride home is worth watching once; after a moment a press anywhere goes to the letter.
  const skip = button('Read the letter', { icon: Mail, className: 'deepfreight-skip' });
  skip.hidden = true;
  root.append(skip);
  root.addEventListener('click', () => void (skip.hidden || finish()), { signal });
  window.addEventListener('keydown', (event) => {
    if (skip.hidden || event.repeat || event.code !== 'KeyE') return;
    event.preventDefault();
    finish();
  }, { signal });

  // `?check` in the address shows what the phone is sending, for when something works everywhere but there.
  const check = new URLSearchParams(location.search).has('check') ? el('pre', { className: 'deepfreight-check' }) : null;
  let fps = 60;
  if (check) root.append(check);

  function begin(captain: CaptainId, stage = 0): void {
    game = createGame({ seed: newSeed(), captain, stage });
    shown = game.view;
    sinceOver = 0;
    chase.snap(game.view);
    skip.hidden = true;
    controls.reset();
  }
  function lobby(): void {
    playing = false;
    begin(saved.captain);
  }
  function sail(captain: CaptainId): void {
    saved.captain = captain;
    keep();
    sound.start();
    // The captain on show sails the sea they were shown on; after a run, a new one.
    if (playing || game.view.captain !== captain) begin(captain);
    else chase.snap(game.view);
    playing = true;
    menus.hide();
  }
  function finish(): void {
    const { view } = game;
    // The skip press and the timer can both get here in one frame: the run is scored once.
    if (menus.current || !view.outcome) return;
    const best: Best = { outcome: view.outcome!, stage: view.world.index, time: view.stats.time, fish: view.stats.fish, kills: view.stats.kills };
    const newBest = beats(best, saved.best);
    if (newBest) {
      saved.best = best;
      menus.setBest(best);
      keep();
    }
    skip.hidden = true;
    controls.reset();
    menus.show('end', { view, newBest });
  }

  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    // Up to a fifth of a second is caught up on, so a slow phone gets a choppy sea and not a slow boat.
    const dt = Math.max(0, Math.min(0.2, (now - last) / 1000));
    last = now;
    looped += dt;
    const view = playing ? game.view : shown;
    const still = paused();
    const atSea = view.mode === 'sail' || view.mode === 'fishing';
    controls.enabled = !still && atSea;
    controls.onReel = view.mode === 'fishing' ? commands.reel : null;

    chase.thumb = controls.thumb;
    const input = controls.read(chase.yaw), look = controls.lookDelta();
    chase.idle = !input.moveX && !input.moveZ;
    if (!still) {
      chase.turn(look.yaw, look.pitch);
      game.step(feel.step(dt), input);
    }
    const events = playing ? game.drain() : [];
    if (events.length) {
      feel.yaw = chase.yaw;
      feel.handle(events, view);
      sound.handle(events, view);
      for (const part of parts) part.handle?.(events, view);
      for (const event of events) if (event.type === 'caught') boat.present(event.fish, event.aberrant);
      for (const event of events) if (event.type === 'stage') chase.snap(view);
      hud.handle(events, view);
      panels.handle(events, view);
    }
    if (view.outcome && !menus.current) {
      sinceOver += dt;
      if (sinceOver > LAST_LOOK[view.outcome]) finish();
      else if (view.outcome === 'won' && sinceOver > SKIP_AFTER && skip.hidden) {
        skip.hidden = false;
        skip.focus({ preventScroll: true });
      }
    }

    // The sea keeps rolling behind menus; only the pause menu holds it.
    const live = menus.current === 'pause' ? 0 : dt;
    const storm = 0.75 + view.world.index * 0.12 + Math.min(0.6, (view.threat - 1) * 0.12) + view.dark * 0.15;
    sea.rough += (storm - sea.rough) * (1 - Math.exp(-dt / 4));
    if (playing) chase.update(pixel.camera, view, live, feel.offset);
    else {
      const wide = root.clientWidth > root.clientHeight, choosing = menus.current === 'captains';
      // Beside the menu on wide screens, above it on tall ones.
      chase.orbit(pixel.camera, view, calm.matches ? 0 : looped, choosing ? (wide ? 1 : 0.62) : wide ? 0.7 : 0.4, wide ? shift.set(0.24, 0.02) : shift.set(0, choosing ? 0.31 : 0.1), dt);
    }
    easeColor(pixel.tint, (out) => tintFor(view, out), events.some((e) => e.type === 'stage') ? 1 : 1 - Math.exp(-dt / 0.5));
    pixel.dread.value += (Math.max(0, (view.dread - 25) / 75) - pixel.dread.value) * (1 - Math.exp(-dt / 0.6));

    lights.begin();
    for (const part of parts) part.update(view, live, looped, pixel.camera);
    pixel.render(calm.matches ? 0 : looped);
    if (playing) {
      hud.update(view, pixel.camera);
      panels.update(view, dt);
    }
    sound.update(view, dt);
    if (check) {
      fps += (1 / Math.max(dt, 0.001) - fps) * 0.05;
      const { boat: b } = view;
      check.textContent = `Check ${Math.round(fps)} fps · ${view.mode}${still ? ' held' : ''} · ${root.clientWidth}×${root.clientHeight}\n${controls.report}\n`
        + `steer ${input.moveX.toFixed(2)}, ${input.moveZ.toFixed(2)} · speed ${b.speed.toFixed(1)} · at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}\n${navigator.userAgent}`;
    }
  }

  const resize = new ResizeObserver(() => pixel.resize(root.clientWidth, root.clientHeight));
  resize.observe(root);
  pixel.resize(root.clientWidth, root.clientHeight);
  document.addEventListener(
    'visibilitychange',
    () => {
      last = performance.now();
      sound.setPaused(document.hidden || menus.current === 'pause');
      if (document.hidden) pause();
    },
    { signal },
  );

  if (import.meta.env.DEV || import.meta.env.MODE === 'test') Object.assign(window, { deepfreight: { get game() { return game; }, menus, pixel, chase,
    /** Tests only: straight into place 0-4. */
    start(index: number) { playing = true; begin(saved.captain, index); menus.hide(); } } });
  chase.snap(game.view);
  menus.show('title');
  frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    keep();
    menus.dispose();
    hud.dispose();
    panels.dispose();
    sound.close();
    for (const part of parts) part.dispose();
    pixel.dispose();
  };
}

const newSeed = (): number => Math.floor(Math.random() * 2 ** 31);
const shift = new THREE.Vector2();
