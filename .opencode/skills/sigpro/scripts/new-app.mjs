#!/usr/bin/env bun
// new-app — scaffolds a SigPro + Bun SPA with a happy-dom test harness.
//
// Usage:
//   bun new-app.mjs <name>                      → sigpro from npm (latest)
//   bun new-app.mjs <name> --local /path/sigpro → sigpro linked to local source
//
// Generates: package.json, index.html (importmap, zero-build dev), server.js
// (Bun.serve static), src/app.js (reactive demo), test/ harness, README.
// Runs `bun install` + `bun test` at the end so a green scaffold is verified.

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const name = args.find(a => !a.startsWith('--'));
if (!name) {
  console.error('usage: bun new-app.mjs <name> [--local /path/to/sigpro]');
  process.exit(1);
}

let sigproSpec = 'latest'; // published npm version; use --local to develop against source
const localIdx = args.indexOf('--local');
if (localIdx !== -1) {
  const localDir = resolve(args[localIdx + 1] ?? '');
  if (!existsSync(join(localDir, 'src'))) {
    console.error(`error: ${localDir} does not look like the sigpro repo`);
    process.exit(1);
  }
  sigproSpec = `link:${localDir}`;
}

const dir = resolve(name);
if (existsSync(dir)) {
  console.error(`error: ${name} already exists`);
  process.exit(1);
}
mkdirSync(join(dir, 'src'), { recursive: true });
mkdirSync(join(dir, 'test', 'helpers'), { recursive: true });

const write = (path, content) => writeFileSync(join(dir, path), content);

// ---------------------------------------------------------------- package.json
write('package.json', JSON.stringify({
  name,
  version: '0.1.0',
  type: 'module',
  private: true,
  scripts: {
    dev: 'bun run server.js',
    build: 'bun build src/app.js --outdir=dist --minify',
    test: 'bun test',
  },
  dependencies: { sigpro: sigproSpec },
  devDependencies: { 'happy-dom': '^21.0.4' },
}, null, 2) + '\n');

// ---------------------------------------------------------------- index.html (zero-build dev via importmap)
write('index.html', `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${name}</title>
  <script type="importmap">
  { "imports": {
      "sigpro": "/node_modules/sigpro/src/sigpro.js",
      "sigpro/router": "/node_modules/sigpro/src/sigpro.router.js",
      "sigpro/lang": "/node_modules/sigpro/src/sigpro.lang.js",
      "sigpro/tags": "/node_modules/sigpro/src/sigpro.tags.js",
      "sigpro/db": "/node_modules/sigpro/src/sigpro.db.js"
  } }
  </script>
  <script type="module" src="/src/app.js"></script>
</head>
<body>
  <main id="app"></main>
</body>
</html>
`);

// ---------------------------------------------------------------- server.js (dev static server)
write('server.js', `// Zero-build dev server: serves the project root; bare imports resolve via the
// importmap in index.html. Production: \`bun run build\` → dist/, serve statically.
import { join, normalize } from 'node:path';

const root = import.meta.dir;
const server = Bun.serve({
  port: Number(process.env.PORT) || 3000,
  async fetch(req) {
    const pathname = new URL(req.url).pathname;
    const full = normalize(join(root, pathname === '/' ? '/index.html' : pathname));
    if (!full.startsWith(root)) return new Response('Forbidden', { status: 403 });
    const file = Bun.file(full);
    if (await file.exists()) return new Response(file);
    return new Response('Not found', { status: 404 });
  },
});
console.log(\`dev → http://localhost:\${server.port}\`);
`);

// ---------------------------------------------------------------- src/app.js (reactive demo)
write('src/app.js', `import { signal, mount } from 'sigpro';
import { exposeTags } from 'sigpro/tags';

// globalThis (=== window in browsers) so the tag helpers also resolve as bare
// identifiers inside happy-dom test runs.
exposeTags(globalThis); // global tag helpers: div(), span(), button(), …

const count = signal(0);
const items = signal(['first item']);

mount(() => main({ class: 'app' },
  h1({}, () => \`count: \${count()}\`),
  button({ onclick: () => count(count() + 1) }, '+1'),
  ul({}, () => items().map(i => li({}, i))),
  button({ onclick: () => items([...items(), 'new item']) }, 'add item'),
), '#app');
`);

// ---------------------------------------------------------------- test harness (same pattern as the sigpro repo)
write('test/helpers/dom.js', `// Single happy-dom environment. Import BEFORE anything that touches sigpro:
// the core captures \`document\` at module evaluation time.
import { Window } from 'happy-dom';

export const win = new Window({ url: 'https://example.com/' });

function setGlobal(key, value) {
  try { globalThis[key] = value; }
  catch { Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }); }
}

setGlobal('window', win);
setGlobal('document', win.document);
setGlobal('Node', win.Node);
setGlobal('localStorage', win.localStorage);
setGlobal('location', win.location);
setGlobal('history', win.history);
setGlobal('addEventListener', win.addEventListener.bind(win));
setGlobal('removeEventListener', win.removeEventListener.bind(win));
setGlobal('dispatchEvent', win.dispatchEvent.bind(win));

export default win;
`);

write('test/app.test.js', `// Verification harness: proves the whole stack works (reactivity + events +
// DOM) through real package resolution. Add one test per feature you build.
import './helpers/dom.js'; // must precede any sigpro import
import { describe, test, expect } from 'bun:test';

const doc = globalThis.document;
doc.body.appendChild(Object.assign(doc.createElement('main'), { id: 'app' }));

describe('app', () => {
  test('renders the initial state', async () => {
    await import('../src/app.js'); // side-effect mount into #app
    expect(doc.querySelector('#app').textContent).toContain('count: 0');
    expect(doc.querySelectorAll('li').length).toBe(1);
  });

  test('clicking +1 updates the DOM reactively', () => {
    const btn = [...doc.querySelectorAll('button')].find(b => b.textContent === '+1');
    btn.dispatchEvent(new globalThis.window.Event('click'));
    expect(doc.querySelector('#app').textContent).toContain('count: 1');
  });

  test('adding an item grows the reactive list', () => {
    const btn = [...doc.querySelectorAll('button')].find(b => b.textContent === 'add item');
    btn.dispatchEvent(new globalThis.window.Event('click'));
    expect(doc.querySelectorAll('li').length).toBe(2);
  });
});
`);

// ---------------------------------------------------------------- README + .gitignore
write('README.md', `# ${name}

SigPro SPA + Bun. Load the \`sigpro\` skill in OpenCode for API reference, pitfalls and recipes.

\`\`\`sh
bun run dev    # zero-build dev server → http://localhost:3000
bun test       # happy-dom verification harness (keep it green)
bun run build  # production bundle → dist/
\`\`\`
`);

write('.gitignore', 'node_modules/\ndist/\n');

// ---------------------------------------------------------------- install + verify
console.log(`→ installing dependencies in ${name} …`);
let proc = Bun.spawn(['bun', 'install', '--silent'], { cwd: dir, stdout: 'inherit', stderr: 'inherit' });
await proc.exited;
if (proc.exitCode) process.exit(proc.exitCode);

console.log('→ running test harness …');
proc = Bun.spawn(['bun', 'test'], { cwd: dir, stdout: 'inherit', stderr: 'inherit' });
await proc.exited;
if (proc.exitCode) {
  console.error('✗ scaffold created but tests failed — fix before building on it');
  process.exit(proc.exitCode);
}

console.log(`\n✓ app ready: cd ${name} && bun run dev`);
