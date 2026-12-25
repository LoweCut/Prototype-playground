import { Pause, Play, Wind } from 'lucide';
import { el } from '../../lib/dom';
import { icon, setIcon } from '../../lib/icon';
import { libraryLink } from '../../lib/library';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import css from './style.css?inline';

const SPEEDS = { Slow: 0.4, Normal: 1, Fast: 2.5 };
const REACH = 90; // px around the pointer that gets pushed
const MAX_DOTS = 260;

interface Dot {
  x: number;
  y: number;
  r: number;
  /** Constant drift, px/s. */
  dx: number;
  dy: number;
  /** Velocity from pushes, px/s. Fades out. */
  vx: number;
  vy: number;
  accent: boolean;
}

export function mount(stage: HTMLElement, { signal }: MountContext): () => void {
  useStyles(css, signal);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const darkMode = matchMedia('(prefers-color-scheme: dark)');

  // Ambient motion is off by default under reduced motion. Play still starts it.
  let playing = !reducedMotion.matches;
  let speed = SPEEDS.Normal;
  let pointer: { x: number; y: number } | null = null;
  let dots: Dot[] = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let colors = { dot: '', accent: '' };

  const canvas = el('canvas', { className: 'drift__canvas' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Drifting dots that move away from your pointer');
  const ctx = canvas.getContext('2d')!;

  const playButton = el('button', { type: 'button', className: 'btn btn--primary btn--icon' });
  const playIcon = icon(playing ? Pause : Play, 20);
  playIcon.classList.add('icon--media');
  playButton.append(playIcon);
  const labelPlayButton = () => playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  labelPlayButton();
  playButton.addEventListener('click', () => {
    playing = !playing;
    setIcon(playButton, playing ? Pause : Play);
    labelPlayButton();
    wake();
  });

  const speedControl = el(
    'fieldset',
    { className: 'segmented' },
    el('legend', { className: 'visually-hidden' }, 'Speed'),
  );
  for (const [name, value] of Object.entries(SPEEDS)) {
    const radio = el('input', {
      type: 'radio',
      name: 'drift-speed',
      className: 'visually-hidden',
      checked: value === speed,
    });
    radio.addEventListener('change', () => (speed = value));
    speedControl.append(el('label', {}, radio, el('span', {}, name)));
  }

  const scatterButton = el('button', { type: 'button', className: 'btn' }, icon(Wind), 'Scatter');
  scatterButton.addEventListener('click', () => {
    for (const dot of dots) {
      if (reducedMotion.matches) {
        dot.x = Math.random() * width;
        dot.y = Math.random() * height;
      } else {
        const angle = Math.random() * Math.PI * 2;
        const force = 200 + Math.random() * 500;
        dot.vx += Math.cos(angle) * force;
        dot.vy += Math.sin(angle) * force;
      }
    }
    wake();
  });

  stage.append(
    canvas,
    el('div', { className: 'drift__controls' }, playButton, speedControl, scatterButton, libraryLink()),
  );

  function createDot(): Dot {
    const angle = Math.random() * Math.PI * 2;
    const drift = 8 + Math.random() * 18;
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: 2 + Math.random() ** 3 * 12,
      dx: Math.cos(angle) * drift,
      dy: Math.sin(angle) * drift,
      vx: 0,
      vy: 0,
      accent: Math.random() < 0.2,
    };
  }

  /** Move everything by `dt` seconds. Returns whether pushed dots are still moving. */
  function step(dt: number): boolean {
    const drift = playing ? speed : 0;
    const fade = Math.exp(-2.5 * dt);
    let moving = false;
    for (const dot of dots) {
      if (pointer) {
        const x = dot.x - pointer.x;
        const y = dot.y - pointer.y;
        const distance = Math.hypot(x, y) || 1;
        if (distance < REACH) {
          const push = (1 - distance / REACH) * 2400 * dt;
          dot.vx += (x / distance) * push;
          dot.vy += (y / distance) * push;
        }
      }
      dot.vx *= fade;
      dot.vy *= fade;
      if (Math.abs(dot.vx) + Math.abs(dot.vy) > 1) moving = true;
      dot.x = wrap(dot.x + (dot.dx * drift + dot.vx) * dt, width, dot.r);
      dot.y = wrap(dot.y + (dot.dy * drift + dot.vy) * dt, height, dot.r);
    }
    return moving;
  }

  function draw(): void {
    ctx.clearRect(0, 0, width, height);
    for (const dot of dots) {
      ctx.fillStyle = dot.accent ? colors.accent : colors.dot;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (pointer) {
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, REACH / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function tick(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const moving = step(dt);
    draw();
    frame = playing || pointer || moving ? requestAnimationFrame(tick) : 0;
  }

  /** Start the loop if it's stopped. It stops by itself once nothing moves. */
  function wake(): void {
    if (frame || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function sleep(): void {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function readColors(): void {
    const style = getComputedStyle(stage);
    colors = {
      dot: style.getPropertyValue('--control-line'),
      accent: style.getPropertyValue('--accent'),
    };
    wake();
  }

  const setPointer = (event: PointerEvent) => {
    pointer = { x: event.offsetX, y: event.offsetY };
    wake();
  };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    setPointer(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer) setPointer(event);
  });
  canvas.addEventListener('lostpointercapture', () => (pointer = null));

  const resizer = new ResizeObserver(() => {
    const oldWidth = width;
    const oldHeight = height;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Keep the arrangement when the screen rotates.
    for (const dot of dots) {
      dot.x *= width / (oldWidth || width || 1);
      dot.y *= height / (oldHeight || height || 1);
    }
    const count = Math.min(MAX_DOTS, Math.round((width * height) / 3000));
    dots = dots.slice(0, count);
    while (dots.length < count) dots.push(createDot());
    draw(); // resizing clears the canvas
    wake();
  });
  resizer.observe(canvas);

  const onVisibility = () => (document.hidden ? sleep() : wake());
  document.addEventListener('visibilitychange', onVisibility, { signal });
  darkMode.addEventListener('change', readColors, { signal });
  readColors();

  return () => {
    sleep();
    resizer.disconnect();
  };
}

/** Leave one edge, come back at the other. */
function wrap(value: number, size: number, margin: number): number {
  const span = size + margin * 2;
  return ((((value + margin) % span) + span) % span) - margin;
}
