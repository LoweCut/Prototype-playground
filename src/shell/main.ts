import { CircleAlert, FolderPlus, LoaderCircle, RotateCcw } from 'lucide';
import { el } from '../lib/dom';
import { icon } from '../lib/icon';
import { libraryLink } from '../lib/library';
import './shell.css';
import { keepUpToDate } from './update';
import type { PrototypeMeta, PrototypeModule } from './types';

const SITE = 'Prototype playground';

const metas = import.meta.glob<PrototypeMeta>('../prototypes/*/meta.ts', {
  eager: true,
  import: 'default',
});
const loaders = import.meta.glob<PrototypeModule>('../prototypes/*/index.ts');

const prototypes = Object.entries(metas)
  .map(([path, meta]) => ({
    meta,
    slug: path.split('/').at(-2) ?? '',
    load: loaders[path.replace(/meta\.ts$/, 'index.ts')],
  }))
  .sort((a, b) => b.meta.created.localeCompare(a.meta.created));

type Prototype = (typeof prototypes)[number];

const app = document.querySelector<HTMLElement>('#app')!;

/** Closes the open view. Also makes a load that's still running give up. */
let closeView = () => {};

function route(): void {
  closeView();
  closeView = () => {};
  const slug = /^#\/([^/]+)$/.exec(location.hash)?.[1];
  if (slug === undefined) return showLibrary();
  const prototype = prototypes.find((p) => p.slug === slug);
  if (prototype) void showPrototype(prototype);
  else showMissing();
}

function showLibrary(): void {
  document.title = SITE;
  const main = el('main', { className: 'library' }, el('h1', { tabIndex: -1 }, SITE));

  if (prototypes.length === 0) {
    main.append(
      el(
        'div',
        { className: 'notice' },
        icon(FolderPlus, 24),
        el('h2', {}, 'No prototypes yet'),
        el(
          'p',
          {},
          'Add a folder in ',
          el('code', {}, 'src/prototypes'),
          ' with a ',
          el('code', {}, 'meta.ts'),
          ' and an ',
          el('code', {}, 'index.ts'),
          ', and it will show up here.',
        ),
      ),
    );
  } else {
    const list = el('ul', { className: 'cards' });
    list.setAttribute('role', 'list'); // Safari drops list semantics with list-style: none
    for (const { slug, meta } of prototypes) {
      const emoji = el('span', { className: 'card__emoji' }, meta.emoji);
      emoji.setAttribute('aria-hidden', 'true');
      const text = el('div', {}, el('h2', {}, meta.title), el('p', {}, meta.description));
      list.append(el('li', {}, el('a', { className: 'card', href: `#/${slug}` }, emoji, text)));
    }
    main.append(list);
  }
  app.replaceChildren(main);
}

/** An empty stage that fills the window. The title is there for screen readers; the way back is the prototype's own. */
function showFrame(title: string): HTMLElement {
  document.title = `${title} · ${SITE}`;
  const stage = el('main', { className: 'prototype__stage' });
  app.replaceChildren(
    el(
      'div',
      { className: 'prototype' },
      el('h1', { className: 'visually-hidden', tabIndex: -1 }, title),
      stage,
    ),
  );
  return stage;
}

function showMissing(): void {
  showFrame('Not found').append(
    el(
      'div',
      { className: 'notice enter' },
      icon(CircleAlert, 24),
      el('h2', {}, 'There’s no prototype at this address'),
      el('p', {}, 'It may have been renamed or removed.'),
      el('a', { className: 'btn btn--primary', href: '#/' }, 'Browse the library'),
    ),
  );
}

async function showPrototype({ meta, load }: Prototype): Promise<void> {
  const stage = showFrame(meta.title);
  const controller = new AbortController();
  const { signal } = controller;
  let unmount: void | (() => void);
  closeView = () => {
    controller.abort();
    unmount?.();
  };

  const spinner = icon(LoaderCircle, 24);
  spinner.classList.add('spinner');
  const loading = el('div', { className: 'notice enter' }, spinner, el('p', {}, `Opening ${meta.title}…`), libraryLink());
  loading.setAttribute('role', 'status');
  stage.append(loading);

  try {
    if (!load) throw new Error('This prototype has no index.ts');
    const prototype = await load();
    if (signal.aborted) return;
    stage.replaceChildren();
    unmount = prototype.mount(stage, { signal });
  } catch (error) {
    console.error(error);
    if (signal.aborted) return;
    controller.abort(); // undo whatever a half-finished mount set up
    // Browsers remember a failed import, so only a reload really tries again.
    const retry = el('button', { type: 'button', className: 'btn btn--primary' }, icon(RotateCcw), 'Retry');
    retry.addEventListener('click', () => location.reload());
    const notice = el(
      'div',
      { className: 'notice enter' },
      icon(CircleAlert, 24),
      el('h2', {}, `${meta.title} didn’t open`),
      el('p', {}, 'Check your connection and try again. If it keeps failing, the browser console has the details.'),
      retry,
      libraryLink(),
    );
    notice.setAttribute('role', 'alert');
    stage.replaceChildren(notice);
  }
}

window.addEventListener('hashchange', () => {
  route();
  window.scrollTo(0, 0);
  // Tell screen readers about the new view, and start Tab from its top.
  app.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
});
route();
if (import.meta.env.PROD) keepUpToDate();
