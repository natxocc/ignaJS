<div class="hero">
  <img src="./logo.svg" alt="ignaJS logo" width="160" height="160" />
  <h1><span class="gradient-text">ignaJS</span></h1>
  <p class="tagline"><strong>Atomic Unified Reactive Engine.</strong> The efficiency of direct DOM manipulation with the elegance of functional reactivity.</p>
  <div class="hero-actions">
    <a href="#/install" class="btn btn-primary">Get Started →</a>
    <a href="https://github.com/natxocc/ignajs" target="_blank" rel="noopener noreferrer" class="btn">GitHub</a>
  </div>
</div>

## Kill the Bloat.

Stop shipping 100KB of "Framework" for 2KB of business logic. ignaJS gives you the tools to build ultra-fast, modern apps with **true vanilla performance**.

## Functional DOM Construction

ignaJS replaces slow template parsing with high-efficiency function calls. While other frameworks force the browser to parse strings of HTML or execute complex JSX transformations, ignaJS uses a direct functional approach.

| Feature | Standard HTML / JSX | ignaJS Functional |
| --- | --- | --- |
| Syntax | `<div>Hello</div>` | `div("Hello")` (or `h('div', {}, "Hello")`) |
| Processing | Parse → Diff → Patch | Direct API call |
| Overhead | High (V-DOM / Parser) | **Near-zero** |
| Reactivity | Component-wide | **Atomic (node-level)** |

<div class="feature-grid">
  <div class="feature-card"><h3>Functional</h3><p>No strings. No templates. Pure JS function calls for instant DOM mounting.</p></div>
  <div class="feature-card"><h3>Atomic</h3><p>Fine-grained signals update exactly what changes. No V-DOM diffing overhead.</p></div>
  <div class="feature-card"><h3>Ultra-thin</h3><p>Under 4KB runtime. A fraction of the size of React, Vue, or even Svelte.</p></div>
  <div class="feature-card"><h3>Compiler-free</h3><p>Standard vanilla JS. What you write is what the browser executes. Period.</p></div>
</div>

<div class="strike-grid">
  <div class="strike-card"><s>Vue</s></div>
  <div class="strike-card"><s>React</s></div>
  <div class="strike-card"><s>Svelte</s></div>
  <div class="strike-card"><s>Others…</s></div>
</div>

<p class="virtue-row">Ergonomics · Performance · No build step · No compiler · Zero dependencies · Atomic reactivity · Pure JavaScript · Under 4 KB</p>

## ignaUI

Need ready-made components? **ignaUI** is a self-styling component library built on ignaJS: buttons, forms, dialogs, tables, charts and more, with zero CSS frameworks.

```bash
npm install ignaui
```

- [Documentation & demos](https://ignaui.natxocc.com/#/)
- [Source code](https://github.com/natxocc/ignaui)

## VS Code Extension

Syntax highlighting and snippets for `div()`, `span()`, `input()`, `h()` and the rest of the render functions, right inside JavaScript and TypeScript. No build step, no server — just a TextMate grammar injected into the JS/TS grammar. Published on **Open VSX**, the open registry for VS Code extensions.

- [Install on Open VSX](https://open-vsx.org/extension/natxocc/ignajs-vscode)
- [Source code](https://github.com/natxocc/ignajs-vscode)

---

<div class="hero"><p class="tagline" style="opacity:.5">Precision Reactive Engine — NatxoCC</p></div>