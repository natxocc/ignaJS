# `ignaJS`

Blazing fast, zero-overhead, vanilla JS renderer with atomic reactivity.

[![npm version](https://img.shields.io/npm/v/ignajs.svg)](https://www.npmjs.com/package/ignajs)
![js size](https://img.shields.io/badge/js_size-~4_kB_brotli-blue)
[![license](https://img.shields.io/npm/l/ignajs)](https://github.com/natxocc/ignajs/blob/main/LICENSE)

---

![igna](./igna.png)

---

## Why ignaJS?

After years of building within closed ecosystems like **React, Vue, or Svelte**—spending countless hours mastering their internal rules and extra development time on abstractions—we must face an inevitable truth: all those complex "wrappers" must ultimately be translated back into Pure JavaScript for the browser to understand.

That extra development time and the cognitive load of "learning the framework" instead of "learning the language" is exactly what **ignaJS** eliminates. If the final destination is always JS, why not use a Pure JS-based system that drastically simplifies coding with a readable, vanilla, and remarkably fast architecture?

* **Atomic Precision:** Powered by an **alien-signals**-class push-pull reactive core. State is bound directly to DOM nodes—when a value changes, **only that specific node updates**. No diffing, no virtual tree, no wasted work.
* **Zero-Hydration Bottlenecks:** No 100KB bundles or complex build steps. ignaJS is pure, optimized JavaScript tailored for the browser's native engine.
* **Lazy Computation:** `computed()` is lazy and verified with `checkDirty`. Effects don't re-run when a dependency's value didn't actually change.
* **Build-Tool Agnostic:** Total freedom. Use it with **Vite, Webpack, or Rollup** for enterprise projects, or simply import it via a **`<script type="module">` tag** for rapid prototyping. No tooling required.
* **Zero-Scale Bloat:** Unlike other frameworks where the bundle grows exponentially, ignaJS's footprint remains **flat and predictable**.
* **Premium DX:** Forget boilerplate imports. ignaJS injects an elegant, functional syntax (`div()`, `button()`, `span()`) directly into your scope (via `exposeTags()`) for a **"Zero-Import"** workflow.
* **Fully Loaded:** Built-in History Routing, **SVG support**, and automatic cleanup of listeners and scopes—all in a single file.
* **No Memory Leaks:** Scopes cascade idempotently. Event listeners are tracked and removed with the node. Computeds die with their owners.

-----

## Elegance in Action

Create reactive components with a syntax that feels like Vanilla JS, but works like magic:

```html
<div id="app"></div>
```

```javascript
import { signal, computed, mount } from "ignajs";
import { exposeTags } from "ignajs/tags";

exposeTags();

const Counter = () => {
  const count = signal(0);
  const step = signal(1);
  const doubleCount = computed(() => count() * step());

  return div({ class: "card" }, [
    h1({}, () => `Count: ${count()}, Double: ${doubleCount()}`),
    p("Atomic updates. Zero re-renders of the parent tree."),
    button({ onclick: () => count(count() + 1) }, "Increment +1")
  ]);
};

mount(Counter, "#app");
```

-----

## Core API

### Reactivity

```javascript
import {
  signal, computed, effect, effectScope, untrack, onMount
} from "ignajs";

const count = signal(0);
count();        // read
count(1);       // write

const double = computed(() => count() * 2);
double();       // → 2, lazily evaluated

// Effect with cleanup
const stop = effect(() => {
  const v = count();
  console.log(v);
  return () => console.log("cleanup");
});

// Run once on mount (great for 3rd party libs)
const dispose = onMount(() => {
  const chart = new Chart(el);
  return () => chart.destroy();
});

// Untrack: read without subscribing
untrack(() => count());

// Group effects so they can be disposed together
const disposeAll = effectScope(() => {
  effect(() => console.log(count()));
});

// React only to actual changes with an effect + previous-value guard
let prev;
effect(() => {
  const value = count();
  if (Object.is(prev, value)) return;
  const old = prev;
  prev = value;
  if (old !== undefined) console.log(old, "→", value);
});
```

### Rendering

```javascript
import { h, mount } from "ignajs";
import { exposeTags } from "ignajs/tags";

exposeTags(); // → window.div, window.span, window.button, etc.

// Static
div({ class: "card" }, "Hello");

// Reactive props
div({ class: () => active() ? "card active" : "card" });

// Reactive style (string or object)
div({ style: () => open() ? "" : "display:none" });

// Reactive children
div({}, () => items().map(i => li({}, i.name)));

// Events (tracked and cleaned up automatically)
button({ onclick: () => count(count() + 1) }, "+1");

// ref
input({ ref: el => el.focus() });

// Two-way binding
input({ value: () => username(), oninput: e => username(e.target.value) })
```

### SVG

```javascript
h('svg', { viewBox: "0 0 24 24" }, [
  h('path', { d: "M9 12l2 2 4-4", stroke: "currentColor", fill: "none" })
]);
```

SVG tags are detected automatically. `class`, `style`, and every attribute go through `setAttribute` correctly.

### Router

```javascript
import { router } from "ignajs/router";

const App = router([
  { when: p => p === "/", component: Home },
  { when: p => p === "/about", component: About },
  { when: p => p.startsWith("/blog/"), component: BlogPost }, // receives { path }
  { when: () => true, component: NotFound }
]);

router.to("/about"); // history.pushState + updates currentPath
currentPath();       // pathname + search
```

-----

## Performance Without Compromise

| Feature | **ignaJS** | React / Vue | Svelte |
| :--- | :--- | :--- | :--- |
| **Payload (Brotli)** | **~4KB** | ~30KB - 50KB | ~5KB (Compiled Runtime) |
| **State Logic** | **Push-pull Signals** | Virtual DOM Diffing | Compiler Dirty Bits |
| **Update Speed** | **Direct Node Access** | Component Re-render | Block Reconciliation |
| **Dependencies** | **Zero** | Many | Build Toolchain |
| **Lifecycle Mgmt** | **Automatic (Scopes + `_cln`)** | Manual / Hook-based | Manual / Hook-based |
| **Routing** | **Predicate History Router** | Virtual Router (External) | File-based / External |
| **Learning Curve** | **Zero (Vanilla JS)** | Steep (JSX/Templates) | Medium (Directives) |

-----

## Quick Start

```bash
npm install ignajs

or

bun install ignajs
```

**With Vite:**
```bash
npm create vite@latest my-app -- --template vanilla
cd my-app
npm install ignajs
```

Add dev-only hot reload for ignaJS components in `vite.config.js`:

```js
import { defineConfig } from "vite";
import ignajs from "ignajs/vite";

export default defineConfig({ plugins: [ignajs()] });
```

See [Vite HMR](docs/hmr-vite.md) for details.

**Or without build tools (Native ES Modules):**
```html
<script type="module">
  import { signal, mount } from "https://esm.sh/ignajs";
  import { exposeTags } from "https://esm.sh/ignajs/tags";
  // ...
</script>
```

> **Note:** subpath imports (`ignajs/router`, `ignajs/tags`) require a CDN that resolves export maps — use [esm.sh](https://esm.sh). jsdelivr does not resolve them.

-----

## What ignaJS Is Not

ignaJS has **not** a custom compiler, no virtual DOM and no JSX transform — but its h() is shaped exactly like a JSX createElement, so JSX works if you bring your own transform. It is:

- **Vanilla JS** with a reactive core.
- **Explicit**: `signal()`, `computed()`, `effect()` — no overloaded operators, no magic argument-type dispatch.
- **Minimal**: only the primitives needed to build UIs, not a kitchen sink.

If you want to compile, force bundled builds, or assemble elaborate application structures, ignaJS is not that. If you want the rawest, smallest reactive renderer that stays out of your way, it is.

-----

## License

MIT © 2026 **ignaJS Team**.
*Engineered for speed, designed for clarity, built for the modern web.*
