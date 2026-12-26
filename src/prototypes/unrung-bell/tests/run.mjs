// Headless checks of the simulation, run through vite so TypeScript imports work.
//   node src/prototypes/unrung-bell/tests/run.mjs rules
//   node src/prototypes/unrung-bell/tests/run.mjs players [player,..|all] [seeds] [encounter,..]
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const [suite = 'rules', ...rest] = process.argv.slice(2);
globalThis.simArgs = rest;
const server = await createServer({ root: fileURLToPath(new URL('../../../..', import.meta.url)), configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
try {
  await server.ssrLoadModule(`/src/prototypes/unrung-bell/tests/${suite}.ts`);
} finally {
  await server.close();
}
