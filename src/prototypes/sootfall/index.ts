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
import { LOOKS } from './models/biomes';
import { HubView } from './models/hub';
import { ease } from './models/kit';
import { WayOut } from './models/wayout';
import { World } from './models/world';
import { load, store } from './save';
import { Game, newProgress, type Progress } from './sim/game';
import { buildHub } from './sim/hub';
import { buildLevel } from './sim/level';
import css from './style.css?inline';
import { Thumbs } from './thumbs';
import type { Controls, GameEvent, Station, Vec } from './types';
import { Input } from './ui/input';
import { dress } from './ui/skin';
import { Ui, WAY_OUT } from './ui/ui';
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
  dress(root, signal);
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
  let hub: HubView | null = null; // only at the Pilot Light
  let near: Station | null = null;
  let wayOut: WayOut | null = null; // only once a boss is down
  let winTime = 0; // the clock when it fell
  const foes = new Map<number, FoeModel>();
  let clock = 0; // seconds of play this run
  let ambient = 0; // always runs, for idle motion
  let stop = 0; // hit-stop left
  let slow = 0; // slow motion left
  let paused = false;
  let ended = false;

  /** Load a dungeon at a depth, or the hub. */
  function build(progress: Progress, depth: number | 'hub'): void {
    if (game) {
      view.scene.remove(world.group, fx.group);
      world.dispose();
      fx.dispose();
      if (hub) {
        view.scene.remove(hub.group);
        hub.dispose();
        hub = null;
      }
      if (wayOut) {
        view.scene.remove(wayOut.group);
        wayOut.dispose();
        wayOut = null;
      }
      for (const model of foes.values()) {
        view.scene.remove(model.root);
        model.dispose();
      }
      foes.clear();
    }
    const seed = Math.floor(Math.random() * 2 ** 31);
    const level = depth === 'hub' ? buildHub(saved.threat, seed) : buildLevel(seed, depth);
    game = new Game(level, progress);
    world = new World(level);
    const look = LOOKS[level.biome];
    view.mood(look);
    fx = new Fx(look.weather);
    view.scene.add(world.group, fx.group);
    if (level.stations) {
      hub = new HubView(level.stations);
      view.scene.add(hub.group);
    }
    near = null;
    ui.approach(null);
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

  function play(progress: Progress, depth: number | 'hub'): void {
    build(progress, depth);
    input.clear();
    sound.start();
    ui.play();
    paused = false;
  }

  /** What to carry home. A proper run also gets the stall new stock. */
  function haul(): Progress {
    const progress = game.progress();
    if (!game.level.stations && game.kills >= 25) progress.stock = [];
    return progress;
  }

  function goHome(): void {
    play(haul(), 'hub');
    keep();
  }

  const ui: Ui = new Ui(
    root,
    {
      start(fresh) {
        if (fresh) Object.assign(saved, { progress: null, threat: 1 });
        // The first descent starts straight away; the hub is where you come back to.
        if (saved.progress) play(saved.progress, 'hub');
        else play(newProgress(), 1);
        keep();
      },
      resume: () => sound.start(),
      leave: () => game.leave(),
      restart: () => play(game.progress(), game.threat),
      next() {
        play(haul(), saved.threat);
        keep();
      },
      descend(depth) {
        play(game.progress(), depth);
        keep();
      },
      home: goHome,
      quit() {
        saved.progress = haul();
        store(saved);
        build(saved.progress, 'hub');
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
      buy(index) {
        const done = game.buy(index);
        if (done) changed();
        return done;
      },
      upgrade(id) {
        const done = game.upgrade(id);
        if (done) changed();
        return done;
      },
      forge(kind, fine) {
        const done = game.forge(kind, fine);
        if (done) changed();
        return done;
      },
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
          if (event.what === 'dead') {
            record();
            if (!calm) slow = 1.4;
          }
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

  /** The win counts the moment the boss falls, however the player then leaves. */
  function record(): void {
    winTime = clock;
    if (saved.best === null || clock < saved.best) saved.best = clock;
    saved.threat = Math.max(saved.threat, game.threat + 1);
    keep();
  }

  function finish(won: boolean): void {
    if (ended) return;
    ended = true;
    keep();
    paused = true;
    ui.showEnd(won, game, { time: won ? winTime : clock });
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
    zoom = hub ? 0.92 : game.boss && game.boss.state !== 'dying' ? 1.22 : game.encounter ? 1.1 : 1;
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

  function lookAround(dt: number, calm: boolean): void {
    const { at } = game.hero;
    if (!hub) {
      const out = game.wayOut;
      if (!out) return;
      if (!wayOut) {
        wayOut = new WayOut(out);
        view.scene.add(wayOut.group);
      }
      const close = !game.over && Math.hypot(at.x - out.x, at.z - out.z) < 2.1;
      if (ui.mode === 'play') ui.approach(close ? WAY_OUT : null);
      wayOut.update(close, dt, ambient, calm);
      return;
    }
    let closest = 1.7; // from the edge of what you'd be talking to
    near = null;
    for (const s of game.level.stations ?? []) {
      const dx = Math.max(0, Math.abs(at.x - s.at.x) - (s.half?.x ?? 0.6));
      const dz = Math.max(0, Math.abs(at.z - s.at.z) - (s.half?.z ?? 0.6));
      const d = Math.hypot(dx, dz);
      if (d < closest) [closest, near] = [d, s];
    }
    if (ui.mode === 'play') ui.approach(near);
    hub.update(near, dt, ambient, calm);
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
    lookAround(dt, calm);
    fx.update(game, view.camera, moving, ambient, calm);
    view.light(game.hero, hub ? [...world.lampLights, ...hub.lights] : wayOut ? [...world.lampLights, wayOut.at] : world.lampLights, dt, calm);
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
        if (game.won) keep(); // the tab may not come back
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

  if (saved.progress) build(saved.progress, 'hub');
  else build(newProgress(), 1);
  title();
  frame = requestAnimationFrame(tick);
  if (import.meta.env.DEV) Object.assign(window, { sootfall: { get game() { return game; }, view, ui, input } });

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    sound.close();
    world.dispose();
    fx.dispose();
    hub?.dispose();
    wayOut?.dispose();
    hero.dispose();
    for (const model of foes.values()) model.dispose();
    disposeFoes();
    thumbs.dispose();
    view.dispose();
    renderer.dispose();
  };
}
