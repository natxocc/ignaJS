/* ============================================================================
 * app.ts — ignaJS docs site client shell.
 * Dogfood: the entire UI (layout, sidebar, search, theme) is rendered by
 * ignaJS itself — signals + h()/tag helpers. The docs site keeps its own
 * hash-based route signal so it stays deployable under any static subpath.
 * Page content modules (./pages/**.js) are generated at build time by
 * scripts/build-docs.mjs and loaded lazily on navigation.
 * ========================================================================== */

import { signal, computed, effect, h, mount } from 'ignajs';
import * as Tags from 'ignajs/tags'; // importing auto-registers div(), button(), … on window
import * as ignaJS from 'ignajs';
import * as Router from 'ignajs/router';
import { nav } from './manifest.js';
// Legacy converter tools assign window.converter / window.converter2 at import
// time. Static imports guarantee they exist before runDemos executes the
// mount(...) demo blocks (dynamic imports raced against the microtask).
import './src/ignajs.convert.js';
import './src/ignajs.convert2.js';

// ============================================================================
// Bootstrap — expose the library as globals so live demos in the docs behave
// exactly like they did on the old Docsify site (bare div()/mount() calls).
// Legacy converter tools (convert.md / live.md) rely on window.ignaJS.
// ============================================================================

Object.assign(window, ignaJS);
window.ignaJS = ignaJS;
Object.assign(window, Router);      // router, currentPath — for docs demos
Object.assign(window, Tags);        // exposeTags — for docs demos that use a custom target

// ----------------------------------------------------------------------------
// Demo mount sandbox — doc examples conventionally call mount(App, '#app'),
// but here #app hosts the entire shell: mounting into it would wipe the site.
// The wrapper redirects '#app' (and any selector matching nothing) into a
// per-page stage box appended to .doc-page, so demos render visibly and
// safely. The shell's own mount() call at the bottom of this file uses the
// imported binding directly and is unaffected by the window override.
// ----------------------------------------------------------------------------

const realMount = mount;
let stageHost = null;          // current page's .doc-page element
const stages = new Map();      // selector → stage box

const ensureStage = sel => {
  if (!stageHost || !stageHost.isConnected) return null;
  let box = stages.get(sel);
  if (!box) {
    box = h('div', { class: 'demo-stage', 'data-demo-target': sel });
    stageHost.appendChild(box);
    stages.set(sel, box);
  }
  return box;
};

window.mount = (component, target) => {
  if (typeof target === 'string' && (!document.querySelector(target) || target === '#app')) {
    const box = ensureStage(target);
    if (box) return realMount(component, box);
  }
  return realMount(component, target);
};

// ============================================================================
// Global state — theme persisted to localStorage, UI signals below.
// ============================================================================

const prefersDark = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
const readTheme = () => {
  try {
    const saved = localStorage.getItem('ignajs-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { }
  return prefersDark ? 'dark' : 'light';
};
const theme = signal(readTheme());
const menuOpen = signal(false);     // mobile sidebar drawer
const searchOpen = signal(false);
const query = signal('');
const pageData = signal(null);      // { title, html, toc } of the current page

effect(() => {
  const value = theme();
  document.documentElement.dataset.theme = value;
  try { localStorage.setItem('ignajs-theme', value); } catch { }
});

const readHashRoute = () => {
  const raw = (typeof location !== 'undefined' ? location.hash.slice(1) : '') || '/';
  return raw.startsWith('/') ? raw : '/' + raw;
};
const routePath = signal(readHashRoute());
if (typeof window !== 'undefined') {
  addEventListener('hashchange', () => routePath(readHashRoute()));
}

// ============================================================================
// Page loading — lazy dynamic import per route, cached; stale responses are
// discarded by re-checking the current path before committing.
// ============================================================================

const norm = p => {
  const x = String(p || '/').split('?')[0].split('#')[0];
  return x.startsWith('/') ? (x.length > 1 ? x.replace(/\/+$/, '') : x) : '/' + x;
};

const cache = new Map();
const loadModule = route => {
  if (!cache.has(route)) {
    const file = route === '/' ? './pages/index.js' : `./pages${route}.js`;
    cache.set(route, import(file).catch(err => { cache.delete(route); throw err; }));
  }
  return cache.get(route);
};

effect(() => {
  const route = norm(routePath());
  pageData(null);
  menuOpen(false);
  window.scrollTo(0, 0);
  loadModule(route)
    .then(mod => { if (norm(routePath()) === route) pageData(mod.default); })
    .catch(() => { if (norm(routePath()) === route) pageData({ title: 'Not found', html: '', toc: [] }); });
});

effect(() => {
  const d = pageData();
  document.title = d && d.title ? `${d.title} · ignaJS Docs` : 'ignaJS Docs';
});

// ============================================================================
// Live demos — code blocks tagged data-lang="js|javascript" are executed
// against the window globals (same spirit as the old Docsify plugin). Imports
// from ignajs/ignajs/router are stripped (those names live on
// window); any other module syntax skips the block. Blocks on one page share a
// REPL-like scope: after each block runs, its top-level const/let names are
// mirrored onto a per-page scope object exposed via with(), so sequential
// examples can reference earlier ones. Declarations themselves stay lexically
// local to their own block — that is what makes deferred mounts (setTimeout)
// capture the right bindings when several blocks declare the same name (e.g.
// App). Fences whose info string contains `noeval` are tagged data-norun at
// build time and skipped entirely. Runs in a microtask so the page is attached.
// ============================================================================

const collectDecls = src => {
  const names = new Set();
  for (const m of src.matchAll(/^\s*(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=/gm)) names.add(m[1]);
  return [...names];
};

// Mirror top-level declarations onto the shared page scope so later blocks can
// reference them. Injected inside a bare `{ ... }` wrapper when present (block-
// scoped consts would otherwise be invisible out here); each mirror is try/catch'd
// because illustrative fragments may name things that were never declared.
const mirrorDecls = src => {
  const names = collectDecls(src);
  if (!names.length) return src;
  const mirrors = '\n' + names.map(n => `try{scope.${n}=${n}}catch(e){}`).join(' ');
  const first = src.search(/\S/);
  const last = src.lastIndexOf('}');
  if (first !== -1 && src[first] === '{' && last > first) {
    return src.slice(0, last) + mirrors + '\n' + src.slice(last);
  }
  return src + mirrors;
};

// Blocks that import from the library itself are runnable too: every ignajs
// export lives on window (bootstrap above), so those import lines are simply
// stripped and the rest executes. Any other module syntax (foreign imports,
// bare side-effect imports of non-ignajs modules, export, import.meta) still
// skips the block — it is illustrative or bundler-specific. Returns null when
// the block must be skipped.
const stripLibImports = src => {
  if (/import\.meta\b/.test(src)) return null;
  const kept = [];
  for (const line of src.split('\n')) {
    const m = /^\s*import\s+(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)\s+from\s+['"]([^'"]+)['"];?\s*$/.exec(line)
      || /^\s*import\s+['"]([^'"]+)['"];?\s*$/.exec(line); // bare side-effect import
    if (m) {
      if (!/^ignajs(\/router|\/tags)?$/.test(m[1])) return null; // foreign import → skip
      continue; // drop the line; names resolve via window globals
    }
    if (/^\s*(import|export)\b/.test(line)) return null;
    kept.push(line);
  }
  return kept.join('\n');
};

const runDemos = scopeEl => {
  if (!scopeEl || !scopeEl.isConnected) return;
  stageHost = scopeEl;   // demo mounts targeting '#app' land in boxes here
  stages.clear();
  const scope = Object.create(null);
  const blocks = scopeEl.querySelectorAll(
    'pre[data-lang="javascript"]:not([data-norun]) code, pre[data-lang="js"]:not([data-norun]) code',
  );
  for (const code of blocks) {
    const src = stripLibImports(code.textContent || '');
    if (src === null) continue;
    try {
      // with() is illegal in strict-mode functions — fall back to a plain IIFE.
      const body = /['"]use strict['"]/.test(src)
        ? `(function() { ${src}\n}).call(window);`
        : `with(scope) { ${mirrorDecls(src)}\n}`;
      // Async wrapper so top-level await in examples works; errors funnel here.
      new Function('scope', `return (async () => { ${body} })().catch(err => console.error('[ignajs docs] demo error:', err));`)(scope);
    } catch (err) {
      console.error('[ignajs docs] demo error:', err);
    }
  }
};

// ============================================================================
// Page view — the reactive content host. h() ignores innerHTML by design, so
// markdown HTML is parsed through a <template> and returned as function-child
// nodes; ignaJS's cleanup disposes the previous page on every navigation.
// ============================================================================

const PageView = () => div({ class: 'doc-page' },
  () => {
    const d = pageData();
    if (!d) return p({ class: 'page-loading' }, 'Loading…');
    const tpl = document.createElement('template');
    tpl.innerHTML = d.html;
    const nodes = [...tpl.content.childNodes];
    queueMicrotask(() => runDemos(document.querySelector('.doc-page')));
    return nodes;
  },
);

// ============================================================================
// Sidebar navigation — built from the generated manifest; active state is a
// reactive class per link reading routePath. External links open in a new tab
// (h() adds rel="noopener noreferrer" automatically for target="_blank").
// ============================================================================

const isActive = entry => !entry.external && norm(routePath()) === String(entry.path || '').slice(1);

const NavLink = entry => entry.external
  ? a({ href: entry.href, target: '_blank', class: 'nav-link external' }, entry.title)
  : a({ href: entry.path, class: () => 'nav-link' + (isActive(entry) ? ' active' : '') }, entry.title);

const Sidebar = () => aside({ class: () => 'sidebar' + (menuOpen() ? ' open' : '') },
  nav.map(group => [
    group.title ? div({ class: 'nav-group' }, group.title) : null,
    ...group.items.map(NavLink),
  ]),
);

// ============================================================================
// Search — the index module is lazy-loaded on first use; filtering is a simple
// client-side score over title / headings / body text.
// ============================================================================

const searchIndex = signal(null);
let indexPromise = null;

const openSearch = () => {
  searchOpen(true);
  query('');
  if (!indexPromise) indexPromise = import('./search-index.js').then(m => searchIndex(m.default));
};
const closeSearch = () => searchOpen(false);

const results = computed(() => {
  const q = query().trim().toLowerCase();
  const idx = searchIndex();
  if (!q || !idx) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const out = [];
  for (const entry of idx) {
    const title = entry.title.toLowerCase();
    const headings = entry.headings.map(x => x.toLowerCase());
    let score = 0;
    let ok = true;
    for (const t of terms) {
      let s = 0;
      if (title.includes(t)) s += 6;
      if (headings.some(x => x.includes(t))) s += 3;
      const i = entry.text.toLowerCase().indexOf(t);
      if (i >= 0) s += 1 + Math.min(entry.text.split(t).length - 1, 4) * 0.25;
      else s -= 2; // a term missing from the body penalises the page
      if (s <= 0) { ok = false; break; }
      score += s;
    }
    if (!ok) continue;
    // Snippet around the first match.
    const i = entry.text.toLowerCase().indexOf(terms[0]);
    const snippet = i >= 0
      ? (i > 40 ? '…' : '') + entry.text.slice(Math.max(0, i - 40), i + 90) + '…'
      : '';
    out.push({ path: entry.path, title: entry.title, snippet, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
});

let searchInput;

const SearchOverlay = () => div({
  class: () => 'search-overlay' + (searchOpen() ? ' open' : ''),
  onclick: e => { if (e.target === e.currentTarget) closeSearch(); },
},
  div({ class: 'search-panel', onclick: e => e.stopPropagation() },
    input({
      ref: el => { searchInput = el; },
      type: 'search',
      placeholder: 'Search the docs…',
      value: () => query(),
      oninput: e => query(e.currentTarget.value),
      onkeydown: e => { if (e.key === 'Escape') closeSearch(); },
    }),
    div({ class: 'search-results' },
      () => results().map(r =>
        a({ href: r.path, class: 'search-hit', onclick: closeSearch },
          span({ class: 'hit-title' }, r.title),
          r.snippet ? span({ class: 'hit-snippet' }, r.snippet) : null,
        ),
      ),
    ),
    div({ class: 'search-hint' }, 'esc to close'),
  ),
);

effect(() => {
  if (searchOpen()) queueMicrotask(() => searchInput && searchInput.focus());
});

document.addEventListener('keydown', e => {
  const typing = e.target && /^(input|textarea|select)$/i.test(e.target.tagName || '');
  if (e.key === 'Escape' && searchOpen()) closeSearch();
  else if (e.key === '/' && !searchOpen() && !typing) { e.preventDefault(); openSearch(); }
});

// ============================================================================
// Table of contents rail — anchors scroll without touching the hash route.
// ============================================================================

const scrollToId = id => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const TocRail = () => aside({ class: () => 'toc-rail' + (pageData() && pageData().toc.length ? '' : ' empty') },
  div({ class: 'toc-title' }, 'On this page'),
  () => {
    const d = pageData();
    if (!d || !d.toc.length) return null;
    return d.toc.map(t => button({ class: 'toc-link toc-h' + t.depth, onclick: () => scrollToId(t.id) }, t.text));
  },
);

// ============================================================================
// Topbar & shell assembly — mounted once into #app.
// ============================================================================

const Topbar = () => header({ class: 'topbar' },
  button({ class: 'icon-btn menu-btn', onclick: () => menuOpen(!menuOpen()), title: 'Menu' }, '☰'),
  a({ href: '#/', class: 'brand' },
    img({ src: './logo.svg', alt: '', class: 'brand-logo' }),
    span({ class: 'brand-name' }, 'ignaJS'),
  ),
  div({ class: 'topbar-spacer' }),
  button({ class: 'search-btn', onclick: openSearch, title: 'Search (press /)' }, 'Search', kbd({}, '/')),
  button({ class: 'icon-btn', onclick: () => theme(theme() === 'dark' ? 'light' : 'dark'), title: 'Toggle theme' },
    () => theme() === 'dark' ? '☾' : '☀'),
  a({ href: 'https://github.com/natxocc/ignajs', target: '_blank', class: 'icon-btn text-link' }, 'GitHub'),
);

mount(() => div({ class: 'site' },
  Topbar(),
  div({ class: 'layout' },
    Sidebar(),
    div({ class: 'backdrop', onclick: () => menuOpen(false) }),
    main({ class: 'content' }, PageView()),
    TocRail(),
  ),
  SearchOverlay(),
), '#app');