<div class="hero">
  <img src="./logo.svg" alt="SigPro logo" width="160" height="160" />
  <h1><span class="gradient-text">SigPro</span></h1>
  <p class="tagline"><strong>Atomic Unified Reactive Engine.</strong> The efficiency of direct DOM manipulation with the elegance of functional reactivity.</p>
  <div class="hero-actions">
    <a href="#/install" class="btn btn-primary">Get Started →</a>
    <a href="https://github.com/natxocc/sigpro" target="_blank" rel="noopener noreferrer" class="btn">GitHub</a>
  </div>
</div>

## Kill the Bloat.

Stop shipping 100KB of "Framework" for 2KB of business logic. SigPro gives you the tools to build ultra-fast, modern apps with **true vanilla performance**.

## Functional DOM Construction

SigPro replaces slow template parsing with high-efficiency function calls. While other frameworks force the browser to parse strings of HTML or execute complex JSX transformations, SigPro uses a direct functional approach.

| Feature | Standard HTML / JSX | SigPro Functional |
| --- | --- | --- |
| Syntax | `<div>Hello</div>` | `div("Hello")` (or `h('div', "Hello")`) |
| Processing | Parse → Diff → Patch | Direct API call |
| Overhead | High (V-DOM / Parser) | **Near-zero** |
| Reactivity | Component-wide | **Atomic (node-level)** |

<div class="feature-grid">
  <div class="feature-card"><h3>Functional</h3><p>No strings. No templates. Pure JS function calls for instant DOM mounting.</p></div>
  <div class="feature-card"><h3>Atomic</h3><p>Fine-grained signals update exactly what changes. No V-DOM diffing overhead.</p></div>
  <div class="feature-card"><h3>Ultra-thin</h3><p>Under 4KB runtime. A fraction of the size of React, Vue, or even Svelte.</p></div>
  <div class="feature-card"><h3>Compiler-free</h3><p>Standard vanilla JS. What you write is what the browser executes. Period.</p></div>
</div>

### Less code, more power

By sharing a minuscule runtime, your final application bundle is **a fraction of the size** of a typical framework build.

- **React/Vue:** You ship a heavy orchestrator (~30–90KB) just to say "Hello World".
- **Solid/Svelte:** You still require a compilation step and its associated tooling.
- **SigPro:** You ship pure vanilla JS with a runtime small enough to disappear in your bundle.

### Precision engineering

#### 1. Functional efficiency

`div()`, `button()`, `span()`… These aren't just wrappers; they are the same `h()` primitive without the tag name. When you call `div({ class: 'btn' }, "Click")`, SigPro creates the element and wires its event listeners in one call — with automatic cleanup tracking.

#### 2. The "no-bundle" bundle

Because SigPro is so small, your bundle grows only with your code — not with a framework runtime. Unlike compiled fine-grained frameworks, SigPro needs no build step to get atomic updates. The efficiency gap widens the more you build.

#### 3. Shared runtime

All components share the same atomic engine. One signal can update a single character in a paragraph across 100 components without ever re-evaluating the component functions themselves.

## VS Code Extension

Syntax highlighting and snippets for `div()`, `span()`, `input()`, `h()` and the rest of the render functions, right inside JavaScript and TypeScript. No build step, no server — just a TextMate grammar injected into the JS/TS grammar. Published on **Open VSX**, the open registry for VS Code extensions.

- [Install on Open VSX](https://open-vsx.org/extension/natxocc/sigpro-vscode)
- [Source code](https://github.com/natxocc/sigpro-vscode)

---

<div class="hero"><p class="tagline" style="opacity:.5">Precision Reactive Engine — NatxoCC</p></div>