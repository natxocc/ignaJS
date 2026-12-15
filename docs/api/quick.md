# Quick Reference

The whole SigPro API at a glance. Each section links to its detail page, where the semantics, edge cases and complete examples live — this page only tells you **what exists**, not how it works.

## Core Reactivity

> 📎 Details: [Signals, Computed & Local](signal.md)

| API | What it does |
| :--- | :--- |
| `signal(value)` | Writable reactive value: call with no args to read, with a value to write. Writes notify only when the value changes (`Object.is`). |
| `computed(getter)` | Lazy derived value; recomputed on read, and only when deps actually changed. The getter receives the previous value as 1st arg. |
| `local(key, initial)` | Signal persisted to localStorage (JSON), write-through on every change. |

## Effects & Control Flow

> 📎 Details: [Effects](effects.md) · [watch](watch.md)

| API | What it does |
| :--- | :--- |
| `effect(fn)` | Runs immediately, then synchronously on dep change (unless batched). If `fn` returns a function it is the cleanup. Returns a disposer. A throwing effect is disposed and reports via `onError`. |
| `watch(source, cb, opts?)` | Untracked value watcher: `cb(newValue, oldValue)`. Skips the first run unless `{ immediate: true }`. |
| `batch(fn)` | Groups signal writes; effects flush once after `fn` completes. |
| `untrack(fn)` | Read signals without registering them as deps of the current effect. |
| `onMount(fn)` | Runs once per component instance, untracked; returned function is the cleanup on dispose. |
| `onError(handler)` | Global handler for render/effect errors (default: `console.error`). |

## DOM

> 📎 Details: [h](h.md) · [Tags](tags.md)

| API | What it does |
| :--- | :--- |
| `h(tag, props, ...children)` | The core builder: reactive attributes and children, `on*` events, `ref`, boolean props, SVG auto-namespacing, security defaults. |
| `import 'sigpro/tags';` | Installs the tag helpers (`div()`, `button()`, …) as globals on import. Optional `exposeTags(target)` named export for custom targets. Complete tag list: [Tags](tags.md). |

## Mounting

> 📎 Details: [mount](mount.md) · [unmount](unmount.md)

| API | What it does |
| :--- | :--- |
| `mount(component, target)` | Renders a component into a target and owns its root scope. Returns a **stop function**. No auto-replace on the same target — keep the stopper. |
| `unmount(node)` | Manual removal of hand-made nodes: stops subtree scopes, runs `_cln` cleanups, detaches. Only needed outside the `h()` tree. |

## Patterns — no primitives needed

Conditionals and lists are just reactive child functions:

```javascript noeval
div({}, () => user.loggedIn() ? span('Welcome') : button({ onclick: login }, 'Login'));
ul({}, () => items().map(i => li({}, i.text)));
```

Components are plain functions too — props, named content and per-instance state need no API beyond this: see the [Building Components](../components.md) guide.

For large reordering lists with DOM state (inputs, focus, scroll), keyed reconciliation is **not** in the core — use a userland helper. See [h → Reactive Children](h.md).

## Built-ins

> 📎 Details: [Router](../router.md)

| API | What it does |
| :--- | :--- |
| `router(routes)` | Hash-based router: `:param` segments, `*` fallback, static beats dynamic. Route components receive `params`. |
| `currentPath` / `routerParams` | Reactive signals with the current path / decoded params. |
| `setRouterMode(mode)` | Switches between `'hash'` (default) and `'history'` (clean URLs — needs server rewrite rules). |

## Events & forms

> 📎 Details: [Event Helpers](utils.md)

`on*` props are plain listeners (case-insensitive). Two-way binding via the `bind` prop auto-detects the input type. Modifier one-liners (`prevent`, `debounce`, …) live in **your** code — ready-made recipes on the [Event Helpers](utils.md) page.

---

## Full Example – Counter with Persistence

```javascript
import { local, computed, mount } from 'sigpro';
import 'sigpro/tags';

const App = () => {
  const count = local('counter', 0);
  const double = computed(() => count() * 2);

  return div({ class: 'counter' }, [
    h1(() => `Count: ${count()} (double: ${double()})`),
    button({ onclick: () => count(count() + 1) }, '+'),
    button({ onclick: () => count(count() - 1) }, '−'),
    button({ onclick: () => count(0) }, 'Reset')
  ]);
};

mount(App, '#app');
```
