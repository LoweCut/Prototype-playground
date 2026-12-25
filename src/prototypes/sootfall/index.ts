import { CircleAlert } from 'lucide';
import * as THREE from 'three';
import { el } from '../../lib/dom';
import { icon } from '../../lib/icon';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import { Sound } from './audio';
import { Fx } from './fx';
import { createFoe, disposeFoes, type FoeModel } from './models/foes';
import { HeroModel } from './models/hero';
import { ease } from './models/kit';
import { World } from './models/world';
import { load, store } from './save';
import { Game, forgePrice, newProgress, type Progress } from './sim/game';
import { buildLevel } from './sim/level';
import css from './style.css?inline';
import { Thumbs } from './thumbs';
import type { Controls, GameEvent, Vec } from './types';
import { Input } from './ui/input';
import { Ui } from './ui/ui';
import { View } from './view';

const LEAN = Math.SQRT1_2; // the camera is turned 45°

export function mount(stage: HTMLElement, { signal }: MountContext): void | (() => void) {
  useStyles(css, signal);
  const canvas = el('canvas', { className: 'sootfall__view' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A smoke creature in a buried town of crockery, seen from above');
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    stage.append(
      el(
        'div',
        { className: 'notice enter' },
        icon(CircleAlert, 24),
        el('h2', {}, 'This one needs 3D graphics'),
        el('p', {}, 'WebGL is off or unavailable in this browser. Turn on hardware acceleration, or try another browser.'),
        el('a', { className: 'btn btn--primary', href: '#/' }, 'Browse the library'),
      ),
    );
    return;
  }

  const root = el('div', { className: 'sootfall' }, canvas);
  stage.append(root);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saved = load();
  const view = new View(renderer);
  const thumbs = new Thumbs(renderer);
  const sound = new Sound();
  sound.setOn(saved.settings.sound);
  const hero = new HeroModel();
  view.scene.add(hero.root);

  let game!: Game;
  let world!: World;
  let fx!: Fx;
  const foes = new Map<number, FoeModel>();
  let clock = 0; // seconds of play this run
  let ambient = 0; // always runs, for idle motion
  let stop = 0; // hit-stop left
  let slow = 0; // slow motion left
  let paused = false;
  let ended = false;

  function build(progress: Progress): void {
    if (game) {
      view.scene.remove(world.group, fx.group);
      world.dispose();
      fx.dispose();
      for (const model of foes.values()) {
        view.scene.remove(model.root);
        model.dispose();
      }
      foes.clear();
    }
    const level = buildLevel(Math.floor(Math.random() * 2 ** 31), saved.threat);
    game = new Game(level, progress);
    world = new World(level);
    fx = new Fx();
    view.scene.add(world.group, fx.group);
    hero.equip(game.loadout);
    view.snap(game.hero.at);
    clock = stop = slow = 0;
    ended = false;
  }

  function keep(): void {
    saved.progress = game.progress();
    store(saved);
  }

  function title(): void {
    ui.showTitle({ hasSave: saved.progress !== null, threat: saved.threat, bestTime: saved.best });
  }

  function play(progress: Progress): void {
    build(progress);
    input.clear();
    sound.start();
    ui.play();
    paused = false;
  }

  const ui: Ui = new Ui(
    root,
    {
      start(fresh) {
        if (fresh) Object.assign(saved, { progress: null, threat: 1 });
        play(saved.progress ?? newProgress());
        keep();
      },
      resume: () => sound.start(),
      restart: () => play(game.progress()),
      next() {
        saved.threat++;
        play(game.progress());
        keep();
      },
      quit() {
        keep();
        build(saved.progress ?? newProgress());
        title();
      },
      equip(uid, slot) {
        const done = game.equip(uid, slot);
        if (done) changed();
        return done;
      },
      temper(uid, slot, option) {
        const done = game.temper(uid, slot, option);
        if (done) changed();
        return done;
      },
      salvage(uid) {
        const done = game.salvage(uid);
        if (done) changed();
        return done;
      },
      forge(kind) {
        const done = game.forge(kind);
        if (done) changed();
        return done;
      },
      forgePrice: () => forgePrice(saved.threat),
      thumb: (def) => thumbs.get(def),
      settings(settings) {
        saved.settings = settings;
        sound.setOn(settings.sound);
        store(saved);
      },
      menu(open) {
        paused = open;
        input.clear();
      },
    },
    saved.settings,
    signal,
  );
  const input = new Input(canvas, ui.touch, signal, (action) => {
    if (action === 'bag') ui.toggleBag();
    else if (action === 'pause') ui.closeMenus() || ui.pause();
    else ui.wear();
  });

  function changed(): void {
    hero.equip(game.loadout);
    keep();
  }

  const controls: Controls = {
    move: { x: 0, z: 0 }, aim: null, attack: false, shoot: false, dodge: false, flask: false, keepsake: -1,
  };
  function readControls(): void {
    const now = input.poll();
    controls.move.x = (now.move.x - now.move.y) * LEAN;
    controls.move.z = (-now.move.x - now.move.y) * LEAN;
    controls.aim = now.aiming && input.pointer ? view.pick(input.pointer.x, input.pointer.y) : null;
    controls.attack = now.attack;
    controls.shoot = now.shoot;
    // One-shot presses survive a hit-stop: they stay set until a step has seen them.
    controls.dodge ||= now.dodge;
    controls.flask ||= now.flask;
    if (now.keepsake >= 0) controls.keepsake = now.keepsake;
  }

  function react(events: GameEvent[]): void {
    const calm = reduced.matches;
    for (const event of events) {
      switch (event.type) {
        case 'hit':
          if (event.by !== 'melee' && !event.crit) break;
          stop = Math.max(stop, event.weight > 0.6 ? 0.05 + 0.05 * event.weight : 0.022);
          view.impact(0.15 + 0.5 * event.weight * event.weight, event.dir);
          break;
        case 'block':
          view.impact(0.25, event.dir);
          break;
        case 'kill':
          if (event.elite) {
            stop = Math.max(stop, 0.14);
            view.impact(0.75, event.dir);
          }
          break;
        case 'blast':
          view.impact(Math.min(0.85, event.radius * 0.24));
          break;
        case 'hurt':
          stop = Math.max(stop, 0.04 + 0.05 * event.weight);
          view.impact(0.4 + 0.5 * event.weight, event.dir);
          break;
        case 'boss':
          view.impact(1);
          stop = Math.max(stop, event.what === 'dead' ? 0.3 : 0.12);
          if (event.what === 'dead' && !calm) slow = 1.4;
          break;
        case 'lamp':
          keep();
          break;
        case 'pickup':
          if (event.kind === 'item') keep();
          break;
        case 'respawn':
          view.snap(event.at);
          break;
        case 'end':
          finish(event.won);
          break;
      }
    }
  }

  function finish(won: boolean): void {
    if (ended) return;
    ended = true;
    if (won && (saved.best === null || clock < saved.best)) saved.best = clock;
    keep();
    paused = true;
    ui.showEnd(won, game, { time: clock });
  }

  const goal: Vec = { x: 0, z: 0 };
  let zoom = 1;
  let redness = 0; // screen edges, when hurt or nearly out
  function frameShot(): void {
    const { at, vel } = game.hero;
    goal.x = at.x + vel.x * 0.16;
    goal.z = at.z + vel.z * 0.16;
    if (ui.mode === 'title') {
      // Aim down-screen of the hero, so they stand above the title card.
      goal.x = at.x + 1.9;
      goal.z = at.z + 1.9;
      zoom = 0.62;
      return;
    }
    zoom = game.boss ? 1.22 : game.encounter ? 1.1 : 1;
    // Lean towards the fight so threats show before they arrive.
    let n = 0;
    let x = 0;
    let z = 0;
    for (const foe of game.foes) {
      const d = Math.hypot(foe.at.x - at.x, foe.at.z - at.z);
      if (d > 12 || foe.state === 'dying') continue;
      n++;
      x += foe.at.x - at.x;
      z += foe.at.z - at.z;
    }
    if (n) {
      goal.x += (x / n) * 0.22;
      goal.z += (z / n) * 0.22;
    }
  }

  function syncFoes(dt: number): void {
    for (const foe of game.foes) {
      let model = foes.get(foe.uid);
      if (!model) {
        model = createFoe(foe.id, foe.elite);
        foes.set(foe.uid, model);
        view.scene.add(model.root);
      }
      model.update(foe, dt, ambient, reduced.matches);
    }
    if (foes.size === game.foes.length) return;
    const alive = new Set(game.foes.map((foe) => foe.uid));
    for (const [uid, model] of foes) {
      if (alive.has(uid)) continue;
      view.scene.remove(model.root);
      model.dispose();
      foes.delete(uid);
    }
  }

  function advance(dt: number): void {
    readControls();
    if (paused || ui.mode !== 'play') return;
    clock += dt;
    if (stop > 0) {
      stop -= dt;
      return;
    }
    if (slow > 0) slow -= dt;
    const span = slow > 0 ? dt * 0.3 : dt;
    const steps = Math.max(1, Math.ceil(span / (1 / 50)));
    for (let i = 0; i < steps; i++) {
      game.step(span / steps, controls);
      controls.dodge = controls.flask = false;
      controls.keepsake = -1;
    }
  }

  let frame = 0;
  let last = performance.now();
  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const calm = reduced.matches;
    ambient += dt;
    advance(dt);
    const events = game.drain();
    fx.events(events, game);
    sound.events(events, game);
    ui.events(events, game);
    react(events);

    const held = paused || stop > 0;
    const moving = held ? 0 : slow > 0 ? dt * 0.3 : dt;
    hero.update(game.hero, game.loadout, moving, ambient, calm);
    syncFoes(moving);
    frameShot();
    view.follow(goal, zoom, dt);
    const at = { x: view.target.x, z: view.target.z };
    world.update(game, at, moving, ambient, calm);
    fx.update(game, view.camera, moving, ambient, calm);
    view.light(game.hero, world.lampLights, dt, calm);
    ui.update(game, dt);
    sound.update(ui.mode === 'title' ? null : game, dt);
    const { hp, maxHp, hurt } = game.hero;
    redness = ease(redness, hurt > 0 ? 0.75 : hp / maxHp < 0.3 && ui.mode === 'play' ? 0.5 : 0, dt, hurt > 0 ? 0.03 : 0.25);
    view.render(dt, redness, saved.settings.shake && !calm);
  }

  const resize = new ResizeObserver(() => view.resize(root.clientWidth, root.clientHeight));
  resize.observe(root);
  view.resize(root.clientWidth, root.clientHeight);

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (ui.mode === 'play') ui.pause();
        sound.suspend();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
        if (ui.mode !== 'title') sound.start();
      }
    },
    { signal },
  );

  build(saved.progress ?? newProgress());
  title();
  frame = requestAnimationFrame(tick);
  if (import.meta.env.DEV) Object.assign(window, { sootfall: { get game() { return game; }, view, ui, input } });

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    sound.close();
    world.dispose();
    fx.dispose();
    hero.dispose();
    for (const model of foes.values()) model.dispose();
    disposeFoes();
    thumbs.dispose();
    view.dispose();
    renderer.dispose();
  };
}
