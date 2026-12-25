// npm run new <slug>: create src/prototypes/<slug> with a minimal prototype.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const slug = process.argv[2] ?? '';
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: npm run new <slug>   (lowercase words joined by hyphens, e.g. paper-boats)');
  process.exit(1);
}

const dir = new URL(`../src/prototypes/${slug}/`, import.meta.url);
if (existsSync(dir)) {
  console.error(`src/prototypes/${slug} already exists.`);
  process.exit(1);
}

const words = slug.replaceAll('-', ' ');
const title = words[0].toUpperCase() + words.slice(1);
const files = {
  'meta.ts': `import type { PrototypeMeta } from '../../shell/types';

export default {
  title: '${title}',
  description: 'Say what it does in one sentence.',
  emoji: '🧪',
  created: '${new Date().toISOString().slice(0, 10)}',
} satisfies PrototypeMeta;
`,
  'style.css': `.${slug} {
  padding: var(--edge-top) var(--edge-right) var(--edge-bottom) var(--edge-left);
}
`,
  'index.ts': `import { el } from '../../lib/dom';
import { libraryLink } from '../../lib/library';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import css from './style.css?inline';

export function mount(stage: HTMLElement, { signal }: MountContext): void {
  useStyles(css, signal);
  stage.append(el('div', { className: '${slug}' }, el('p', {}, 'Start here.'), libraryLink()));
}
`,
};

mkdirSync(dir, { recursive: true });
for (const [name, content] of Object.entries(files)) writeFileSync(new URL(name, dir), content);
console.log(`Created src/prototypes/${slug}. Open it at #/${slug}`);
