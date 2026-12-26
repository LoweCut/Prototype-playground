import { RotateCcw } from 'lucide';
import { el } from '../lib/dom';
import { setBusy } from '../lib/feedback';
import { icon } from '../lib/icon';

/**
 * Home-screen shortcuts and tabs left open keep showing the version they were opened with. This looks for a newer one
 * on opening, on changing page and on coming back. Early on nothing can be lost, so it reloads; later it asks.
 */
const EARLY = 4000; // ms after a page opens
const TRIED = 'playground-updated-to';
const mine = new URL(import.meta.url).pathname.split('/').pop()!;

let opened = performance.now();
let bar: HTMLElement | null = null;

async function look(): Promise<void> {
  let latest: string | undefined;
  try {
    // 'reload' also freshens the browser's own copy, which is what the reload may be served.
    const page = await fetch(location.pathname + location.search, { cache: 'reload' });
    if (page.ok) latest = /assets\/(index-[\w-]+\.js)/.exec(await page.text())?.[1];
  } catch {
    return; // offline: what's here still works
  }
  if (!latest || latest === mine) return;
  if (performance.now() - opened < EARLY && tryOnce(latest)) location.reload();
  else offer();
}

/** False if reloading for this version has been tried already, or can't be remembered: it mustn't go round and round. */
function tryOnce(version: string): boolean {
  try {
    if (sessionStorage.getItem(TRIED) === version) return false;
    sessionStorage.setItem(TRIED, version);
    return true;
  } catch {
    return false;
  }
}

function offer(): void {
  if (bar) return;
  const reload = el('button', { type: 'button', className: 'btn btn--primary' }, icon(RotateCcw), 'Reload');
  const later = el('button', { type: 'button', className: 'btn' }, 'Not now');
  reload.addEventListener('click', () => {
    setBusy(reload, true);
    location.reload();
  });
  later.addEventListener('click', () => bar?.remove());
  bar = el('div', { className: 'update enter' }, el('p', {}, 'New version out'), reload, later);
  bar.setAttribute('role', 'status');
  document.body.append(bar);
}

export function keepUpToDate(): void {
  void look();
  window.addEventListener('hashchange', () => {
    opened = performance.now();
    void look();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (!location.hash.startsWith('#/') || location.hash === '#/') opened = performance.now(); // only the library is showing
    void look();
  });
}
