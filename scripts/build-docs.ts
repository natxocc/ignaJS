/* ============================================================================
 * build-docs.ts — static documentation site generator (dev-only pipeline)
 * Reads markdown from docs/, renders it with marked + highlight.js at build
 * time, and writes the final static SPA into docs-site/ — a self-contained,
 * gitignored folder ready to copy into any nginx location:
 *   index.html · app.js · style.css · demo.css · manifest.js · search-index.js · pages/** · lib/**
 * The client shell (site/app.ts, site/style.css) is written in ignaJS — the
 * docs site dogfoods the library it documents. Run: bun run build:docs
 * ========================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import hljs from 'highlight.js';
import xml from 'highlight.js/lib/languages/xml';

// highlight.js 1.12 ships no vue/svelte grammars; SFCs are XML-ish, so alias the
// xml grammar for them (embedded <script> blocks still highlight as JavaScript).
hljs.registerLanguage('vue', xml);
hljs.registerLanguage('svelte', xml);

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const docsDir = path.join(root, 'docs');
const distDir = path.join(root, 'dist');
const siteDir = path.join(root, 'site');
const outDir = path.join(root, 'docs-site');
const outPages = path.join(outDir, 'pages');

// Fresh output folder on every build: generated artifacts never mix with the
// tracked markdown sources in docs/ (same pattern as ignaui).
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// ============================================================================
// Helpers — escaping, slugs, plain-text extraction from marked tokens
// ============================================================================

const esc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// Strip HTML tags iteratively until stable: a single-pass tag regex can leave
// reassembled fragments (e.g. "<scr" + "<script>" → "<script>") when input is
// malformed or nested. Looping until no change guarantees full removal.
const stripTags = (html, repl = '') => {
  let prev, out = String(html);
  do { prev = out; out = out.replace(/<[^>]*>/g, repl); } while (out !== prev);
  return out;
};

// Remove <tag>…</tag> blocks iteratively until stable (same rationale as stripTags).
const stripBlock = (html, tag, repl = '') => {
  const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}[^>]*>`, 'gi');
  let prev, out = String(html);
  do { prev = out; out = out.replace(re, repl); } while (out !== prev);
  return out;
};

const slugify = s => stripTags(String(s)).toLowerCase().trim()
  .replace(/&[a-z#0-9]+;/g, '')     // strip entities
  .replace(/[^\p{L}\p{N}]+/gu, '-') // non-alphanumeric → dash
  .replace(/^-+|-+$/g, '') || 'section';

// marked v18 renderer tokens carry inline children in `tokens`; flatten to text.
const inlineText = tokens => (tokens || [])
  .map(t => (t.tokens ? inlineText(t.tokens) : (t.text ?? t.raw ?? '')))
  .join('');

// ============================================================================
// Markdown rendering — per-page renderer state (slug uniqueness, TOC collector,
// relative .md link resolution). Parsing is synchronous, so module-level state
// scoped per file is safe.
// ============================================================================

let pageCtx = null; // { dir, slugs: Map, toc: [] }

const renderer = {
  code({ text, lang }) {
    const info = (lang || '').trim();
    const language = info.split(/\s+/)[0];
    const labelToken = info.split(/\s+/).find(t => t.startsWith('label='));
    const label = labelToken ? labelToken.slice(6).replace(/^(['"])(.*)\1$/, '$2') : '';
    let body;
    if (language && hljs.getLanguage(language)) {
      try {
        body = hljs.highlight(text, { language, ignoreIllegals: true }).value;
      } catch {
        body = esc(text);
      }
    } else {
      body = esc(text);
    }
    const langAttr = language ? ` data-lang="${esc(language)}"` : '';
    const labelAttr = label ? ` data-label="${esc(label)}"` : '';
    // Info-string meta words (e.g. ```javascript noeval) opt a snippet out of
    // live evaluation; the demo runner skips blocks tagged data-norun.
    const norunAttr = /\bnoeval\b/.test(info) ? ' data-norun' : '';
    return `<pre${langAttr}${labelAttr}${norunAttr}><code>${body}</code></pre>\n`;
  },

  heading({ tokens, depth }) {
    const text = inlineText(tokens);
    let id = slugify(text);
    // Unique ids within the page.
    const n = pageCtx.slugs.get(id) || 0;
    pageCtx.slugs.set(id, n + 1);
    if (n) id = `${id}-${n}`;
    if (depth === 2 || depth === 3) pageCtx.toc.push({ id, text, depth });
    return `<h${depth} id="${esc(id)}">${text}</h${depth}>\n`;
  },

  link({ href, title, tokens }) {
    const text = inlineText(tokens);
    let out = href == null ? '' : String(href);
    // Internal markdown links become hash routes: api/signal.md → #/api/signal.
    if (out && !/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(out)) {
      const clean = out.split('#')[0].split('?')[0];
      if (/\.md$/i.test(clean)) {
        const target = path.resolve(pageCtx.dir, decodeURI(out));
        const rel = path.relative(docsDir, target).replace(/\\/g, '/');
        out = '#' + routeOf(rel);
      }
    }
    const t = title ? ` title="${esc(title)}"` : '';
    return `<a href="${esc(out)}"${t}>${text}</a>`;
  },
};

marked.use({ renderer });

// Route for a docs-relative markdown path: README.md → '/', api/signal.md → '/api/signal'.
const routeOf = relPath => {
  const noExt = relPath.replace(/\.md$/i, '');
  if (/^readme$/i.test(noExt)) return '/';
  return '/' + noExt;
};

// ============================================================================
// Content discovery — every .md under docs/ (except _sidebar.md) becomes a page.
// ============================================================================

const listMd = dir => fs.readdirSync(dir, { withFileTypes: true })
  .filter(e => (e.isFile() ? e.name.endsWith('.md') && e.name !== '_sidebar.md' : e.isDirectory()))
  .flatMap(e => (e.isDirectory() ? listMd(path.join(dir, e.name)) : [path.join(dir, e.name)]));

const mdFiles = listMd(docsDir);
const pages = [];   // { route, title, file }
const searchIndex = []; // { path, title, headings: [{id,text}], text }

fs.mkdirSync(outPages, { recursive: true });
// Clean previously generated page modules (source .md files are untouched).
for (const f of fs.readdirSync(outPages, { recursive: true })) {
  const p = path.join(outPages, f);
  if (fs.statSync(p).isFile()) fs.rmSync(p);
}

for (const file of mdFiles) {
  const rel = path.relative(docsDir, file).replace(/\\/g, '/');
  const route = routeOf(rel);
  const src = fs.readFileSync(file, 'utf8');

  pageCtx = { dir: path.dirname(file), slugs: new Map(), toc: [] };
  let html = marked.parse(src);
  const toc = pageCtx.toc;
  pageCtx = null;

  // Title: first h1 in the rendered html, fallback to route.
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const title = m ? stripTags(m[1]).trim() : route;

  // Search index entry: plain text with tags stripped (tags → space keeps words apart).
  const text = stripTags(stripBlock(html, 'pre', ' '), ' ').replace(/\s+/g, ' ').trim();
  searchIndex.push({ path: route, title, headings: toc.map(t => t.text), text });

  // Page module consumed by the client shell via dynamic import(). Named by
  // route so '/' → pages/index.js, '/api/signal' → pages/api/signal.js.
  const modPath = path.join(outPages, (route === '/' ? 'index' : route.slice(1)) + '.js');
  fs.mkdirSync(path.dirname(modPath), { recursive: true });
  fs.writeFileSync(modPath, `export default ${JSON.stringify({ title, html, toc })};\n`);

  pages.push({ route, title, file: rel });
}

// ============================================================================
// Sidebar — parse _sidebar.md into nav groups (headers are bold-only bullets).
// ============================================================================

const sidebar = fs.readFileSync(path.join(docsDir, '_sidebar.md'), 'utf8');
const nav = [];
let group = null;
for (const line of sidebar.split(/\r?\n/)) {
  const header = line.match(/^\s*\*\s+\*\*([^*]+)\*\*\s*$/);
  if (header) {
    group = { title: header[1].trim(), items: [] };
    nav.push(group);
    continue;
  }
  const item = line.match(/\[[^\]]*\]\(([^)\s]+)\)/);
  if (!item) continue;
  const href = item[1];
  const title = (line.match(/\[([^\]]*)\]/)?.[1] || '').replace(/\*\*/g, '').trim();
  const entry = /^\w+?:/.test(href)
    ? { title, href, external: true }                       // absolute URL → as-is
    : { title, path: '#' + routeOf(path.posix.normalize(href)), href }; // internal .md → hash route
  (group ? group.items : (nav[0] = nav[0] || { title: '', items: [] }).items).push(entry);
}

// ============================================================================
// Output — manifest, search index, library sources, shell assets, index.html.
// ============================================================================

const write = (rel, content) => {
  const p = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
};

// manifest.js — routes + nav for the client shell (page modules load lazily).
write('manifest.js', [
  '// Generated by scripts/build-docs.mjs — do not edit.',
  `export const pages = ${JSON.stringify(pages.map(p => ({ path: p.route, title: p.title })), null, 1)};`,
  '',
  `export const nav = ${JSON.stringify(nav, null, 1)};`,
  '',
].join('\n'));

// search-index.js — lazy-loaded on first search open.
write('search-index.js', [
  '// Generated by scripts/build-docs.mjs — do not edit.',
  `export default ${JSON.stringify(searchIndex)};`,
  '',
].join('\n'));

// Compiled library for the importmap → docs-site/lib/.
const libOut = path.join(outDir, 'lib');
fs.mkdirSync(libOut, { recursive: true });
for (const f of fs.readdirSync(distDir)) {
  if (f.endsWith('.js')) fs.copyFileSync(path.join(distDir, f), path.join(libOut, f));
}

// Hand-written assets the shell needs at runtime: legacy converter tools
// imported by app.js as ./src/*.js (tracked in docs/).
const srcOut = path.join(outDir, 'src');
fs.mkdirSync(srcOut, { recursive: true });
for (const f of fs.readdirSync(path.join(docsDir, 'src'))) {
  fs.copyFileSync(path.join(docsDir, 'src', f), path.join(srcOut, f));
}

// Client shell assets (site/app.ts is transpiled; imports stay untouched so
// the browser importmap resolves ignajs and generated docs modules).
const transpiler = new Bun.Transpiler({ loader: 'ts' });
const appSource = fs.readFileSync(path.join(siteDir, 'app.ts'), 'utf8');
fs.writeFileSync(path.join(outDir, 'app.js'), transpiler.transformSync(appSource));
fs.copyFileSync(path.join(siteDir, 'style.css'), path.join(outDir, 'style.css'));
fs.copyFileSync(path.join(siteDir, 'demo.css'), path.join(outDir, 'demo.css'));

// index.html — the SPA shell (no CDN, no framework runtime: just ignaJS).
write('index.html', `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ignaJS Docs</title>
  <meta name="description" content="ignaJS — the atomic unified reactive engine. Dependency-free vanilla JS reactivity: signals, h(), mount()." />
  <link rel="stylesheet" href="./style.css" />
  <link rel="stylesheet" href="./demo.css" />
  <script type="importmap">
  {
    "imports": {
      "ignajs": "./lib/ignajs.js",
      "ignajs/router": "./lib/ignajs.router.js",
      "ignajs/tags": "./lib/ignajs.tags.js"
    }
  }
  </script>
</head>
<body>
  <div id="app"></div>
  <noscript>ignaJS Docs requires JavaScript — the entire site is rendered by ignaJS itself.</noscript>
  <script type="module" src="./app.js"></script>
</body>
</html>
`);

console.log(`docs-site ready → docs-site/ (${pages.length} pages; copy to nginx; works from root or any subpath)`);