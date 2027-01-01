# Quick Reference

The whole ignaJS API at a glance. Each section links to its detail page, where the semantics, edge cases and complete examples live — this page only tells you **what exists**, not how it works.

## Core Reactivity

> 📎 Details: [Signals & Computed](signal.md)

| API | What it does |
| :--- | :--- |
| `signal(value)` | Writable reactive value: call with no args to read, with a value to write. Writes notify only when the value changes (`Object.is`). |
| `computed(getter)` | Lazy derived value; recomputed on read, and only when deps actually changed. The getter receives the previous value as 1st arg. |

## Effects & Scopes

> 📎 Details: [Effects](effects.md)

| API | What it does |
| :--- | :--- |
| `effect(fn)` | Runs immediately, then synchronously on dep change. If `fn` returns a function it is the cleanup. Returns a disposer. Errors are logged with `console.error` and dispose the effect. |
| `effectScope(fn)` | Runs `fn` in a fresh scope; returns a disposer that stops every effect created inside. Useful for detached state that survives parent re-renders. |
| `untrack(fn)` | Read signals without registering them as deps of the current effect. |
| `onMount(fn)` | Runs once per component instance, untracked; returned function is the cleanup on dispose. |

## DOM

> 📎 Details: [h](h.md) · [Tags](tags.md)

| API | What it does |
| :--- | :--- |
| `h(tag, props?, ...children)` | The core builder: reactive attributes and children, `on*` events, callback `ref`, boolean props, SVG auto-namespacing, security defaults. The second argument is always props (or `null`/`{}`). |
| `import 'ignajs/tags';` | Installs the tag helpers (`div()`, `button()`, …) as globals on import. Optional `exposeTags(target)` named export for custom targets. Complete tag list: [Tags](tags.md). |

## Mounting

> 📎 Details: [mount](mount.md) · [unmount](unmount.md)

| API | What it does |
| :--- | :--- |
| `mount(component, target)` | Renders a component function, ready-made `Node`, or tag name string into a target and owns its root scope. Returns a **stop function**. No auto-replace on the same target — keep the stopper. |
| `unmount(node)` | Manual removal of hand-made nodes: stops subtree scopes, runs `_cln` cleanups, detaches. Only needed outside the `h()` tree. |

## Patterns — no primitives needed

Conditionals and lists are just reactive child functions:

```javascript noeval
div({}, () => user.loggedIn() ? span({}, 'Welcome') : button({ onclick: login }, 'Login'));
ul({}, () => items().map(i => li({}, i.text)));
```

Components are plain functions too — props, named content and per-instance state need no API beyond this: see the [Building Components](../components.md) guide.

For large reordering lists with DOM state (inputs, focus, scroll), keyed reconciliation is **not** in the core — use a userland helper. See [h → Reactive Children](h.md).

## Built-ins

> 📎 Details: [Router](../router.md)

| API | What it does |
| :--- | :--- |
| `router(routes)` | History router: `{ when: (path) => boolean, component }`, first match wins. Components receive `{ path }`. |
| `router.to(path)` | `history.pushState` + updates `currentPath`. |
| `currentPath` | Signal with the current `pathname + search`. |

## Events & forms

> 📎 Details: [Event Helpers](utils.md)

`on*` props are plain listeners (case-insensitive). Wire form controls explicitly: reactive `value`/`checked` props for the signal → DOM direction and `oninput`/`onchange` for DOM → signal. Modifier one-liners (`prevent`, `debounce`, …) live in **your** code — ready-made recipes on the [Event Helpers](utils.md) page.

---

## Full Example – Counter

```javascript noeval
import { signal, computed, mount } from 'ignajs';
import 'ignajs/tags';

const App = () => {
  const count = signal(0);
  const double = computed(() => count() * 2);

  return div({ class: 'counter' }, [
    h1({}, () => `Count: ${count()} (double: ${double()})`),
    button({ onclick: () => count(count() + 1) }, '+'),
    button({ onclick: () => count(count() - 1) }, '−'),
    button({ onclick: () => count(0) }, 'Reset')
  ]);
};

mount(App, '#app');
```
