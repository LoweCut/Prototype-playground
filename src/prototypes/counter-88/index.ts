import { ArrowRight, CircleAlert, List, Pause, Play, RotateCcw } from 'lucide';
import * as THREE from 'three';
import { el } from '../../lib/dom';
import { icon } from '../../lib/icon';
import { libraryLink } from '../../lib/library';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import { Sound } from './audio';
import { ROUTES, type Route } from './routes';
import { FRAME_SIZE, FRAME_STEPS, Run, simulateClerk, type Recording } from './run';
import { STEP, type Input } from './sim';
import css from './style.css?inline';
import { Arms, createWorld, disposeTree, Ghost, type World } from './world';

const STORE = 'counter-88';
const FRAME = FRAME_STEPS * STEP;
const CLERK_PACE = 0.8; // the clerk knows the perfect line but isn't in a hurry
const GHOSTS = { clerk: 'The clerk', best: 'Your best', off: 'Nobody' };

type Mode = 'menu' | 'playing' | 'paused' | 'finished';
type GhostChoice = keyof typeof GHOSTS;

interface Saved {
  route: string;
  ghost: GhostChoice;
  sound: boolean;
  look: number;
  best: Record<string, Recording>;
}

export function mount(stage: HTMLElement, { signal }: MountContext): void | (() => void) {
  useStyles(css, signal);

  const canvas = el('canvas', { className: 'counter-88__canvas' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'First-person view of a concrete city above the fog');
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saved = load();
  const sound = new Sound();
  sound.setOn(saved.sound);

  // ---------- Game state ----------

  let mode: Mode = 'menu';
  let route = ROUTES.find((r) => r.id === saved.route) ?? ROUTES[0]!;
  let run = new Run(route);
  let world!: World;
  let arms!: Arms;
  const clerks = new Map<string, Recording | null>();
  let rival: Recording | null = null;
  let wasLocked = false;
  let settling = false; // the first mouse move after locking can be a huge jump

  const camera = new THREE.PerspectiveCamera(90, 1, 0.03, 700);
  const ghost = new Ghost();
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }),
  );

  const input: Input = { forward: 0, strafe: 0, yaw: 0, jump: false, slide: false };
  let pitch = 0;
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  const touch = { jump: false, slide: false };

  // Smoothed view values.
  const before = new THREE.Vector3();
  let eye = 1.62;
  let roll = 0;
  let stride = 0;
  let dip = 0;
  let lastFoot = 0;
  let pending = 0;
  let clock = 0;

  // ---------- Heads-up display ----------

  const timer = el('div', { className: 'counter-88__time' }, '0.00');
  const stamps = el('div', { className: 'counter-88__stamps' });
  const status = el('div', { className: 'counter-88__status' }, timer, stamps);
  const toast = el('div', { className: 'counter-88__toast' });
  toast.setAttribute('role', 'status');
  const hint = el('div', { className: 'counter-88__hint' });
  const speedo = el('div', { className: 'counter-88__speed' });

  const restartButton = button('Restart', RotateCcw, () => begin());
  const pauseButton = button('Pause', Pause, () => pause());
  const tools = el('div', { className: 'counter-88__tools' }, restartButton, pauseButton);

  const knob = el('div', { className: 'counter-88__knob' });
  const pad = el('div', { className: 'counter-88__pad' }, knob);
  const jumpPad = el('div', { className: 'counter-88__key counter-88__key--jump' }, 'Jump');
  const slidePad = el('div', { className: 'counter-88__key counter-88__key--slide' }, 'Slide');
  const thumbs = el('div', { className: 'counter-88__thumbs' }, pad, slidePad, jumpPad);
  thumbs.setAttribute('aria-hidden', 'true');

  const hud = el('div', { className: 'counter-88__hud' }, thumbs, status, speedo, toast, hint, tools);
  const panel = el('div', { className: 'counter-88__panel' });
  const sheet = el('div', { className: 'counter-88__sheet' }, panel);
  const root = el('div', { className: 'counter-88' }, canvas, hud, sheet);
  stage.append(root);

  function button(label: string, glyph: typeof Play, onClick: () => void, primary = false): HTMLButtonElement {
    const node = el('button', { type: 'button', className: primary ? 'btn btn--primary' : 'btn' }, icon(glyph), label);
    node.addEventListener('click', onClick);
    return node;
  }

  let toastTimer = 0;
  function say(text: string, tone = ''): void {
    toast.className = 'counter-88__toast';
    toast.textContent = text;
    void toast.offsetWidth; // restart the entrance
    toast.className = `counter-88__toast is-on ${tone}`;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-on'), 2200);
  }

  function showStamps(): void {
    const total = route.counters.length - 1;
    stamps.textContent = `${run.stamped} of ${total} stamps`;
  }

  // ---------- Panels ----------

  function segmented<K extends string>(legend: string, options: Record<K, string>, value: K, onPick: (key: K) => void, off: K[] = []): HTMLElement {
    const set = el('fieldset', { className: 'segmented' }, el('legend', { className: 'visually-hidden' }, legend));
    for (const key of Object.keys(options) as K[]) {
      const radio = el('input', {
        type: 'radio', name: `counter-88-${legend}`, className: 'visually-hidden', checked: key === value, disabled: off.includes(key),
      });
      radio.addEventListener('change', () => onPick(key));
      set.append(el('label', {}, radio, el('span', {}, options[key])));
    }
    const title = el('span', { className: 'counter-88__label' }, legend);
    title.setAttribute('aria-hidden', 'true');
    return el('div', { className: 'counter-88__field' }, title, set);
  }

  function showMenu(): void {
    mode = 'menu';
    root.dataset.mode = mode;
    clock = 0;
    const brief = el('p', { className: 'counter-88__brief' });
    const times = el('p', { className: 'counter-88__times' });
    const ghostSlot = el('div', {});
    const describe = () => {
      brief.textContent = route.brief;
      const best = saved.best[route.id];
      const clerk = clerkFor(route);
      times.textContent = `Your best: ${best ? format(best.time) : 'none yet'}${clerk ? ` · The clerk: ${format(clerk.time)}` : ''}`;
      // There's no best run to race until you've finished one.
      const choice = saved.ghost === 'best' && !best ? 'clerk' : saved.ghost;
      ghostSlot.replaceChildren(
        segmented('Race against', GHOSTS, choice, (key) => {
          saved.ghost = key;
          store();
        }, best ? [] : ['best']),
      );
    };
    const routes = Object.fromEntries(ROUTES.map((r) => [r.id, r.name]));
    const start = button('Start', Play, () => begin(), true);
    panel.replaceChildren(
      el('h2', {}, 'Counter 88'),
      el('p', {}, 'The Ministry has cancelled your ration card. Get the form stamped at every counter before the clerk gets there first.'),
      segmented('Route', routes, route.id, (id) => {
        openRoute(ROUTES.find((r) => r.id === id)!);
        describe();
      }),
      brief,
      times,
      ghostSlot,
      start,
      libraryLink(),
      settings(),
      controls(),
    );
    describe();
    enter();
  }

  function settings(): HTMLElement {
    const toggle = el('input', { type: 'checkbox', checked: saved.sound });
    toggle.setAttribute('role', 'switch');
    toggle.addEventListener('change', () => {
      saved.sound = toggle.checked;
      sound.setOn(saved.sound);
      store();
    });
    const value = el('output', {}, `${saved.look.toFixed(1)}×`);
    const range = el('input', { type: 'range', min: '0.3', max: '2.5', step: '0.1', value: String(saved.look) });
    range.addEventListener('input', () => {
      saved.look = Number(range.value);
      value.textContent = `${saved.look.toFixed(1)}×`;
      store();
    });
    return el(
      'div',
      { className: 'counter-88__settings' },
      el('label', { className: 'counter-88__switch' }, toggle, 'Sound'),
      el('label', { className: 'counter-88__range' }, 'Look speed', range, value),
    );
  }

  function controls(): HTMLElement {
    const list = el('dl', { className: 'counter-88__controls' });
    const rows = usesTouch()
      ? [['Run', 'Drag on the left half'], ['Look', 'Drag on the right half'], ['Jump and slide', 'Buttons, bottom right']]
      : [['Run', 'W A S D'], ['Look', 'Mouse, or ← →'], ['Jump', 'Space'], ['Slide', 'Shift or C'], ['Restart', 'R'], ['Pause', 'Esc']];
    for (const [action, how] of rows) list.append(el('div', {}, el('dt', {}, action!), el('dd', {}, how!)));
    return list;
  }

  function pause(): void {
    if (mode !== 'playing') return;
    mode = 'paused';
    root.dataset.mode = mode;
    release();
    sound.suspend();
    panel.replaceChildren(
      el('h2', {}, 'Paused'),
      el('p', {}, `${route.name}, ${format(run.time)} on the clock. ${run.stamped} of ${route.counters.length - 1} stamps.`),
      el(
        'div',
        { className: 'counter-88__actions' },
        button('Resume', Play, resume, true),
        button('Restart', RotateCcw, () => begin()),
        button('Change route', List, showMenu),
        libraryLink(),
      ),
      settings(),
      controls(),
    );
    enter();
  }

  function finish(): void {
    mode = 'finished';
    root.dataset.mode = mode;
    release();
    const mine = run.recording;
    const old = saved.best[route.id];
    const record = !old || mine.time < old.time;
    const clerk = clerkFor(route);
    if (record) {
      saved.best[route.id] = mine;
      store();
    }
    const beat = clerk && mine.time < clerk.time;
    const table = el('dl', { className: 'counter-88__splits' });
    const against = old ?? clerk;
    mine.splits.forEach((split, i) => {
      const last = i === mine.splits.length - 1;
      const compare = against?.splits[i];
      const delta = el('span', { className: compare !== undefined && split <= compare ? 'is-ahead' : 'is-behind' }, compare === undefined ? '' : gap(split - compare));
      table.append(el('div', {}, el('dt', {}, last ? 'Counter 88' : `Counter ${i + 1}`), el('dd', {}, format(split), ' ', delta)));
    });
    const following = ROUTES[ROUTES.indexOf(route) + 1];
    panel.replaceChildren(
      el('h2', {}, beat ? 'Approved' : 'Approved, eventually'),
      el('p', { className: 'counter-88__result' }, format(mine.time)),
      el(
        'p',
        {},
        [
          record ? (old ? `New best, ${(old.time - mine.time).toFixed(2)} s faster.` : 'Your first time on file.') : `Your best is still ${format(old!.time)}.`,
          clerk ? (beat ? `You beat the clerk by ${(clerk.time - mine.time).toFixed(2)} s.` : `The clerk was ${(mine.time - clerk.time).toFixed(2)} s faster.`) : '',
          run.falls ? `Falls: ${run.falls}.` : 'No falls.',
        ].join(' '),
      ),
      el('p', { className: 'counter-88__times' }, `Compared with ${old ? 'your previous best' : 'the clerk'}:`),
      table,
      el(
        'div',
        { className: 'counter-88__actions' },
        button('Run it again', RotateCcw, () => begin(), true),
        ...(following
          ? [button(`Next: ${following.name}`, ArrowRight, () => {
              openRoute(following);
              begin();
            })]
          : []),
        button('Change route', List, showMenu),
        libraryLink(),
      ),
    );
    enter();
  }

  /** Bring the panel in and put focus on its main action. */
  function enter(): void {
    sheet.scrollTop = 0;
    panel.classList.remove('enter');
    void panel.offsetWidth;
    panel.classList.add('enter');
    panel.querySelector<HTMLElement>('.btn--primary')?.focus({ preventScroll: true });
  }

  // ---------- Starting and stopping ----------

  function clerkFor(r: Route): Recording | null {
    let clerk = clerks.get(r.id);
    if (clerk === undefined) {
      const perfect = simulateClerk(r);
      clerk = perfect && { ...perfect, time: perfect.time / CLERK_PACE, splits: perfect.splits.map((s) => s / CLERK_PACE) };
      clerks.set(r.id, clerk);
    }
    return clerk;
  }

  function openRoute(next: Route): void {
    route = next;
    saved.route = next.id;
    store();
    if (world) {
      world.scene.remove(ghost.object, blob, camera);
      camera.remove(arms.object);
      disposeTree(arms.object);
      world.dispose();
    }
    world = createWorld(route);
    arms = new Arms(route.palette);
    camera.add(arms.object);
    world.scene.add(camera, ghost.object, blob);
    renderer.shadowMap.needsUpdate = true;
    run = new Run(route);
    world.setStamped(0);
    clock = 0;
  }

  function begin(): void {
    sound.start();
    run = new Run(route);
    input.yaw = run.sim.yaw;
    pitch = 0;
    pending = roll = dip = 0;
    before.set(run.sim.x, run.sim.y, run.sim.z);
    world.setStamped(0);
    showStamps();
    const best = saved.best[route.id];
    const choice = saved.ghost === 'best' && !best ? 'clerk' : saved.ghost;
    rival = choice === 'off' ? null : choice === 'best' ? best! : clerkFor(route);
    ghost.setColor(choice === 'best' ? 0x7fe0ae : 0xffffff);
    play();
    say('The clock starts when you move');
  }

  function resume(): void {
    sound.start();
    play();
  }

  function play(): void {
    mode = 'playing';
    root.dataset.mode = mode;
    release(false);
    (document.activeElement as HTMLElement | null)?.blur();
    lock();
  }

  function lock(): void {
    if (usesTouch() || document.pointerLockElement === canvas) return;
    // Refused right after Esc and in some embeds. Dragging still looks around.
    try {
      void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    } catch {
      /* Same as above, for browsers that throw. */
    }
  }

  /** Let go of every control, and of the mouse unless play goes on. */
  function release(unlock = true): void {
    keys.clear();
    stick.x = stick.y = 0;
    touch.jump = touch.slide = false;
    fingers.clear();
    jumpPad.classList.remove('is-down');
    slidePad.classList.remove('is-down');
    pad.classList.remove('is-on');
    if (unlock && document.pointerLockElement === canvas) {
      wasLocked = false;
      document.exitPointerLock();
    }
  }

  // ---------- Input ----------

  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Escape' && !event.repeat) {
      if (mode === 'playing') pause();
      else if (mode === 'paused') resume();
      return;
    }
    if (event.code === 'KeyR' && !event.repeat && mode !== 'menu') return begin();
    if (mode !== 'playing') {
      // Still holding jump from the run must not press the panel's focused button.
      if (event.code === 'Space' && event.repeat) event.preventDefault();
      return;
    }
    if (!GAME_KEYS.has(event.code)) return;
    // Leave Space alone while a button has focus, so it still presses it.
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
  }, { signal });
  window.addEventListener('keyup', (event) => keys.delete(event.code), { signal });
  window.addEventListener('blur', () => pause(), { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      cancelAnimationFrame(frame);
    } else {
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    }
  }, { signal });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked && mode !== 'playing') document.exitPointerLock();
    else if (!locked && wasLocked) pause(); // Esc while locked only reaches us this way
    wasLocked = settling = locked && mode === 'playing';
  }, { signal });

  function look(dx: number, dy: number, scale: number): void {
    input.yaw -= dx * scale * saved.look;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * scale * saved.look));
  }
  document.addEventListener('mousemove', (event) => {
    if (mode !== 'playing' || document.pointerLockElement !== canvas) return;
    if (!settling && Math.hypot(event.movementX, event.movementY) < 500) look(event.movementX, event.movementY, 0.0022);
    settling = false;
  }, { signal });

  // Touch: the left half is a stick that appears under your thumb, the rest looks
  // around. The keys look around too, so a thumb can jump and turn in one go.
  const fingers = new Map<number, { role: 'stick' | 'look'; x: number; y: number; key?: 'jump' | 'slide' }>();
  thumbs.addEventListener('pointerdown', (event) => {
    if (mode !== 'playing') return;
    event.preventDefault();
    thumbs.setPointerCapture(event.pointerId);
    const box = thumbs.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const key = event.target === jumpPad ? 'jump' : event.target === slidePad ? 'slide' : undefined;
    const isTouch = event.pointerType !== 'mouse';
    if (key) {
      touch[key] = true;
      (key === 'jump' ? jumpPad : slidePad).classList.add('is-down');
    }
    if (isTouch && !key && x < box.width / 2) {
      pad.style.transform = `translate(${x}px, ${y}px)`;
      pad.classList.add('is-on');
      knob.style.transform = '';
      fingers.set(event.pointerId, { role: 'stick', x: event.clientX, y: event.clientY });
    } else {
      fingers.set(event.pointerId, { role: 'look', x: event.clientX, y: event.clientY, key });
      if (!isTouch) lock();
    }
  }, { signal });
  thumbs.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger || document.pointerLockElement) return;
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    if (finger.role === 'look') {
      look(dx, dy, 0.0055);
      finger.x = event.clientX;
      finger.y = event.clientY;
      return;
    }
    const length = Math.hypot(dx, dy) || 1;
    const push = length < 8 ? 0 : Math.min(1, length / 40);
    stick.x = (dx / length) * push;
    stick.y = (-dy / length) * push;
    const reach = Math.min(length, 44);
    knob.style.transform = `translate(${(dx / length) * reach}px, ${(dy / length) * reach}px)`;
  }, { signal });
  const lift = (event: PointerEvent) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    fingers.delete(event.pointerId);
    if (finger.role === 'stick') {
      stick.x = stick.y = 0;
      pad.classList.remove('is-on');
    }
    if (finger.key) {
      touch[finger.key] = false;
      (finger.key === 'jump' ? jumpPad : slidePad).classList.remove('is-down');
    }
  };
  thumbs.addEventListener('lostpointercapture', lift, { signal });
  thumbs.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });

  function readInput(dt: number): void {
    const down = (...codes: string[]) => (codes.some((code) => keys.has(code)) ? 1 : 0);
    input.forward = clamp(down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + stick.y);
    input.strafe = clamp(down('KeyD') - down('KeyA') + stick.x);
    input.jump = keys.has('Space') || touch.jump;
    input.slide = down('ShiftLeft', 'ShiftRight', 'KeyC') === 1 || touch.slide;
    input.yaw += (down('ArrowLeft') - down('ArrowRight')) * 2.6 * dt;
  }

  // ---------- Loop ----------

  function advance(dt: number): void {
    readInput(dt);
    pending += dt;
    while (pending >= STEP && mode === 'playing') {
      pending -= STEP;
      before.set(run.sim.x, run.sim.y, run.sim.z);
      run.step(input);
      for (const event of run.sim.events) {
        sound.event(event, run.sim.impact);
        if (event === 'land') dip = Math.min(0.32, run.sim.impact * 0.022);
      }
      if (!run.news) continue;
      if (run.news === 'fall') {
        sound.fall();
        say(run.stamped ? `Back to counter ${run.stamped}` : 'Back to the entrance', 'is-behind');
        input.yaw = run.sim.yaw;
        pitch = 0;
        before.set(run.sim.x, run.sim.y, run.sim.z);
      } else {
        const done = run.news === 'finish';
        sound.stamp(done);
        world.setStamped(run.stamped);
        showStamps();
        if (done) return finish();
        const theirs = rival?.splits[run.stamped - 1];
        const delta = theirs === undefined ? null : run.time - theirs;
        say(`Stamped${delta === null ? '' : `  ${gap(delta)}`}`, delta !== null && delta > 0 ? 'is-behind' : 'is-ahead');
      }
    }
  }

  function followPlayer(dt: number): void {
    const { sim } = run;
    const calm = reduced.matches;
    const t = Math.min(1, pending / STEP);
    const x = before.x + (sim.x - before.x) * t;
    const y = before.y + (sim.y - before.y) * t;
    const z = before.z + (sim.z - before.z) * t;
    const ease = 1 - Math.exp(-12 * dt);

    const planted = sim.move === 'ground' || sim.move === 'wall';
    if (planted) stride += sim.speed * dt * 1.25;
    if (sim.move === 'climb') stride += 14 * dt;
    if (sim.move !== 'air' && sim.move !== 'slide' && Math.floor(stride / Math.PI) !== lastFoot) {
      lastFoot = Math.floor(stride / Math.PI);
      if (sim.speed > 1) sound.step();
    }
    sound.update(sim.speed + Math.abs(sim.vy) * 0.6, sim.move === 'slide');

    // Which side the wall is on, from the look direction.
    const side = sim.move === 'wall' ? Math.sign(-sim.wallX * Math.cos(input.yaw) + sim.wallZ * Math.sin(input.yaw)) : 0;
    const lean = side * 0.2 + (sim.move === 'slide' ? -0.05 : 0) - input.strafe * 0.015;
    roll += ((calm ? 0 : lean) - roll) * ease;
    eye += (sim.height - 0.13 - eye) * ease;
    dip *= Math.exp(-9 * dt);
    const effort = planted ? Math.min(1, sim.speed / 8) : 0;
    const bob = calm ? 0 : Math.abs(Math.sin(stride)) * 0.045 * effort;

    camera.position.set(x, y + eye + bob - (calm ? 0 : dip), z);
    camera.rotation.set(pitch, input.yaw, roll, 'YXZ');
    setFov(calm ? 0 : Math.max(0, sim.speed - 8) * 1.7, ease);

    arms.object.visible = true;
    arms.pose(sim.move, stride, effort, side, ease);
    const floor = sim.floorBelow();
    blob.visible = floor > -60;
    blob.position.set(x, floor + 0.02, z);
    blob.material.opacity = 0.4 * Math.max(0.25, 1 - (y - floor) / 8);

    timer.textContent = format(run.time);
    speedo.textContent = `${Math.round(sim.speed * 3.6)} km/h`;
    const advice = route.hints.find((h) => x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1 && z > h.z0 && z < h.z1);
    const text = advice ? (usesTouch() ? advice.touch : advice.keys) : '';
    if (text) hint.textContent = text;
    hint.classList.toggle('is-on', text !== '');

    const at = rival && sample(rival, rival === clerks.get(route.id) ? run.time * CLERK_PACE : run.time);
    if (at) ghost.pose(at.x, at.y, at.z, at.yaw, run.time, camera.position.distanceTo(new THREE.Vector3(at.x, at.y + 1, at.z)));
    else ghost.object.visible = false;
  }

  /** Behind the menu, the camera rides along on the clerk's run. */
  function followClerk(dt: number): void {
    arms.object.visible = ghost.object.visible = blob.visible = false;
    const clerk = clerkFor(route);
    if (!clerk) return;
    const length = (clerk.frames.length / FRAME_SIZE - 2) * FRAME;
    const at = sample(clerk, reduced.matches ? 0 : (clock * 0.7) % length)!;
    const cut = camera.position.distanceTo(new THREE.Vector3(at.x, at.y + 1.6, at.z)) > 4;
    const ease = cut ? 1 : 1 - Math.exp(-8 * dt);
    camera.position.lerp(new THREE.Vector3(at.x, at.y + 1.6, at.z), ease);
    const yaw = cut ? at.yaw : camera.rotation.y + Math.atan2(Math.sin(at.yaw - camera.rotation.y), Math.cos(at.yaw - camera.rotation.y)) * (1 - Math.exp(-4 * dt));
    camera.rotation.set(0, yaw, 0, 'YXZ');
    setFov(0, 1);
  }

  let fov = 0;
  /** 90° across on wide screens. Portrait gets a taller view instead of a keyhole. */
  function setFov(extra: number, ease: number): void {
    fov += (extra - fov) * ease;
    const across = ((92 + fov) * Math.PI) / 180;
    const vertical = (2 * Math.atan(Math.tan(across / 2) / camera.aspect) * 180) / Math.PI;
    camera.fov = Math.min(88 + fov * 0.5, Math.max(58 + fov * 0.5, vertical));
    camera.updateProjectionMatrix();
  }

  let frame = 0;
  let last = performance.now();
  function tick(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (mode === 'playing') advance(dt);
    if (mode === 'menu') {
      clock += dt;
      followClerk(dt);
    } else if (mode === 'playing') {
      clock += dt;
      followPlayer(dt);
    }
    world.update(camera, mode === 'paused' ? clock : now / 1000, dt, reduced.matches);
    renderer.render(world.scene, camera);
    frame = requestAnimationFrame(tick);
  }

  const resizer = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = root;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, usesTouch() ? 1.5 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  });
  resizer.observe(root);

  openRoute(route);
  showMenu();
  frame = requestAnimationFrame(tick);

  function store(): void {
    try {
      localStorage.setItem(STORE, JSON.stringify(saved));
    } catch {
      /* Private mode or full storage: this visit still works. */
    }
  }

  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(toastTimer);
    resizer.disconnect();
    mode = 'menu';
    wasLocked = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    sound.close();
    disposeTree(ghost.object);
    disposeTree(blob);
    world.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}

function load(): Saved {
  const fresh: Saved = { route: 'intake', ghost: 'clerk', sound: true, look: 1, best: {} };
  try {
    return { ...fresh, ...(JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<Saved>) };
  } catch {
    return fresh;
  }
}

/** Where a recording was at `time`, or null once it's over. */
function sample({ frames }: Recording, time: number): { x: number; y: number; z: number; yaw: number } | null {
  const at = time / FRAME;
  const i = Math.floor(at) * FRAME_SIZE;
  if (i + FRAME_SIZE * 2 > frames.length) return null;
  const mix = (k: number) => frames[i + k]! + (frames[i + FRAME_SIZE + k]! - frames[i + k]!) * (at % 1);
  return { x: mix(0), y: mix(1), z: mix(2), yaw: mix(3) };
}

function format(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = (seconds % 60).toFixed(2);
  return minutes ? `${minutes}:${rest.padStart(5, '0')}` : rest;
}

const gap = (seconds: number) => `${seconds > 0 ? '+' : '−'}${Math.abs(seconds).toFixed(2)}`;
const clamp = (value: number) => Math.max(-1, Math.min(1, value));
const usesTouch = () => matchMedia('(pointer: coarse)').matches;
