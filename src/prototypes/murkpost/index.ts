import * as THREE from 'three';
import { el } from '../../lib/dom';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import { Sound } from './audio';
import { Director, shadow } from './director';
import { load, store } from './save';
import { createGame } from './sim/game';
import css from './style.css?inline';
import type { Game } from './types';
import { Interface } from './ui';
import { StageCamera } from './view/camera';
import { Fx } from './view/fx';
import { createHero } from './view/hero';
import { disposeLofi } from './view/lofi';
import { Renderer } from './view/render';
import { createThumbs } from './view/thumbs';
import { World } from './view/world';

export function mount(stage: HTMLElement, { signal }: MountContext): () => void {
  useStyles(css, signal);
  const canvas = el('canvas', { className: 'murkpost-canvas' });
  const root = el('div', { className: 'murkpost' }, canvas);
  stage.append(root);

  const saved = load();
  let game: Game = createGame(saved.game ? { saved: saved.game } : {});
  let playing = false, frame = 0, last = performance.now(), time = 0;

  const screen = new Renderer(canvas), cam = new StageCamera(screen.camera);
  const world = new World(), hero = createHero(), fx = new Fx(), foes = new THREE.Group();
  hero.group.position.x = -1.7;
  hero.group.rotation.y = -0.55; // a little towards the camera, so the eyes always show
  const under = shadow(0.55);
  under.position.x = -1.7;
  screen.scene.add(under, world.group, hero.group, foes, fx.group);
  const sound = new Sound(), thumbs = createThumbs();

  const project = (p: THREE.Vector3) => {
    const v = p.clone().project(screen.camera), r = canvas.getBoundingClientRect(), o = root.getBoundingClientRect();
    return { x: r.left - o.left + ((v.x + 1) / 2) * r.width, y: r.top - o.top + ((1 - v.y) / 2) * r.height };
  };
  const keep = () => {
    const over = game.view.phase === 'dead' || game.view.phase === 'won';
    saved.game = over ? null : game.save();
    store(saved);
  };

  const ui = new Interface(root, () => game, {
    act(fn) {
      fn(game);
      director.push(game.drain());
      keep();
    },
    start(fresh) {
      sound.start();
      if (fresh || !saved.game) game = createGame();
      playing = true;
      fit();
      director.reset();
      const v = game.view;
      world.setPlace(v.district, v.rooms.find((r) => r.id === v.room)?.kind ?? 'start', v.seed * 31 + v.floor * 101 + v.room);
      hero.play('idle');
      sound.place(v.district, v.phase === 'battle' ? 'battle' : 'map');
      game.drain();
      director.settle();
      keep();
    },
    setting(name, on) {
      saved[name] = on;
      settings();
      store(saved);
    },
    sound: (name) => sound.play(name),
  }, (id, px) => thumbs.icon(id, px), signal);
  const director = new Director({ hero, fx, cam, sound, ui, world, foes, project }, () => game);

  function settings(): void {
    sound.setOn(saved.sound);
    cam.shakeOn = saved.shake;
  }
  settings();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const setCalm = () => {
    cam.reduced = world.reduced = fx.reduced = director.reduced = calm.matches;
  };
  setCalm();
  calm.addEventListener('change', setCalm, { signal });

  const fit = () => {
    const o = root.getBoundingClientRect(), r = playing ? ui.sceneRect() : o;
    if (r.width < 1 || r.height < 1) return;
    Object.assign(canvas.style, { left: `${r.left - o.left}px`, top: `${r.top - o.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    screen.resize(r.width, r.height);
    // Behind the title card, Blot stands above it in portrait and beside it in landscape.
    cam.slide = playing ? { x: 0, y: 0 } : r.width > r.height ? { x: -0.2, y: 0 } : { x: 0, y: -0.4 };
    cam.setAspect(r.width / r.height);
  };
  const watch = new ResizeObserver(fit);
  watch.observe(root);
  fit();

  hero.wear(game.view.outfit);
  world.setPlace(0, 'start', 7);
  cam.focus('hero', true);
  // The title has the whole window: Blot fills it behind the card.
  ui.title(saved.game !== null, { sound: saved.sound, shake: saved.shake });

  const at = new THREE.Vector3();
  const step = (dt: number) => {
    time += dt;
    const still = director.stop > 0;
    director.stop = Math.max(0, director.stop - dt);
    const live = still ? 0 : dt;
    director.update(live, time);
    hero.update(live, time);
    fx.update(live);
    world.update(dt, time);
    cam.update(dt, time);
    screen.render();
    if (!playing) return;
    for (const [uid, b] of director.bodies) {
      if (b.dying) continue;
      const foot = project(at.copy(b.model.group.position)), head = project(at.setY(b.model.height));
      ui.placeFoe(uid, foot.x, foot.y, head.y);
    }
    const p = project(at.copy(hero.group.position));
    ui.placeHero(p.x, p.y);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    step(dt);
  };
  frame = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => sound.setPaused(document.hidden), { signal });

  if (import.meta.env.DEV) Object.assign(window, { murkpost: { get game() { return game; }, director, screen, cam, world, hero, ui, sound } });

  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    director.dispose();
    ui.dispose();
    sound.dispose();
    hero.dispose();
    world.dispose();
    fx.dispose();
    thumbs.dispose();
    (under.material as THREE.Material).dispose();
    screen.dispose();
    disposeLofi();
    root.remove();
  };
}
