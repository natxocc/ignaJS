---
name: sigpro
description: How to program with SigPro, a vanilla JS reactive renderer (signals + h() hyperscript + mount lifecycle). Use when writing code that imports from 'sigpro', 'sigpro/router', 'sigpro/lang', 'sigpro/db', 'sigpro/drag' or 'sigpro/vite'.
---

# SigPro

Dependency-free ESM reactive renderer: fine-grained signals, an `h()` hyperscript that wires reactivity to the DOM, and submodules for routing, i18n, HTTP and drag & drop. Source of truth is `src/*.js`; `sigpro.d.ts` is stale (declares non-existent exports like `bindvalue`, `onPrevent`).

## Imports

```js
import { signal, computed, effect, watch, batch, untrack, local,
         h, mount, unmount, teleport, slots, exposeTags, onMount, onError } from 'sigpro';
import { router, currentPath, routerParams, setRouterMode } from 'sigpro/router';
import { addLang, setLocale, t, currentLocale } from 'sigpro/lang';
import { db } from 'sigpro/db';
import { drag, vDrag, sortable } from 'sigpro/drag';
```

## Reactivity rules

- `signal(initial)` → function: call with no args to read, call with a value to write. Writes notify only when the value changes (`Object.is`).
- Deps are tracked **only** where signals are *read* inside a tracked context (effect / computed / render getter / reactive child fn). Reads in event handlers are untracked — writing from a handler is fine; UI reads must live in an effect or function child.
- `computed(getter)` — lazy + dirty-checked; on re-evaluation the getter receives the previous value as 1st arg (undefined on first run).
- `effect(fn)` — runs immediately, then synchronously on dep change (unless inside `batch()`). If fn returns a function it is used as cleanup: called before each re-run and on dispose. Returns a disposer.
- `watch(source, cb, { immediate })` — cb(value, old), untracked; skipped on first run unless `immediate`. Returns a stopper.
- `batch(fn)` — groups writes; effects flush once after fn completes.
- `untrack(fn)` — read signals without creating deps.
- `local(key, initial)` — signal persisted to localStorage as JSON.
- `effectScope(fn)` — runs fn in a fresh scope; returns a disposer stopping everything created inside (effects + listeners). Components render in an automatic scope.
- `onMount(fn)` — runs fn once per component instance, untracked; if it returns a function, that is the cleanup on dispose.
- `onError(handler)` — global handler for render/effect errors (default: console.error).

## h() and components

`h(tag, props?, ...children)`:

- **tag**: string (SVG tags auto-detected), component fn, or an existing Node (returned as-is — this is how router hooks mount).
- Non-object/array/Node `props` is treated as the first child.
- **Component** = plain fn `(props, children) => Node | Node[] | null`; `children` is the array of remaining h() args. Rendered in an effectScope; its disposer runs on unmount.
- Function-valued props become reactive effects (re-set on every change).
- **Events**: `onclick`, `oninput`, … with modifier suffixes parsed from the key: `.prevent .stop .self .once .debounce(ms) .enter .escape .key(name) .rightclick .contextmenu`. Example: `{ 'onclick.debounce(300)': fn, 'onkeydown.enter': fn }`.
- **`bind` prop**: two-way binding between a signal and form controls — input/textarea (input event), checkbox/radio (change + reactive `checked`), select (change). Pitfall: `<select>` loses the initial signal value (options are appended after props processing); also pass a `value` prop.
- **Function children** render as a reactive list at a comment anchor; null/false/true skipped; arrays flattened.
- `style`: string or object (camelCase keys, `--custom` via setProperty). Boolean-ish props are set as DOM properties when possible.
- Silent security: `innerHTML`/`outerHTML`/`srcdoc` props ignored; URL attrs (`href src action formaction poster data xlink:href`) allow only http(s)/mailto/tel/blob (+ safe `data:image/*` on media tags); `<a target="_blank">` auto-gets `rel="noopener noreferrer"`.

## Mounting & lifecycle

- Call `exposeTags(window)` once at startup → global tag helpers: `div(props, ...children)`, `span()`, …
- `mount(component, target)` — clears the target (with cleanup), renders, returns a disposer. component may be a fn or a Node.
- `unmount(node)` — cleans scopes/listeners in the subtree, then removes it. **Never use plain `.remove()`** on SigPro-rendered nodes: effects and listeners leak.
- `teleport(target = document.body)` → `set(fn)`: each call disposes previous content, clears target, renders fn() (modals/toasts).
- `slots(children)` — array of nodes → `{ default: () => nodes }`. Pitfall: a plain-object arg is wrapped into `default` instead of passing through; wrap named maps in an array: `slots([{ header: fn }])`.

## Submodules

### Router (`sigpro/router`)

```js
const App = router([
  { path: '/', component: Home },
  { path: '/user/:id', component: User },   // params URL-decoded, passed as 1st arg to the component fn
  { path: '*', component: NotFound },        // fallback for unmatched paths
]);
mount(App, '#app');                          // router() returns a hook Node — mount it directly
```

- `router.to(path)` / `.back()` / `.path()`; `currentPath`, `routerParams` are signals. Default mode is hash (`#/user/42`); `setRouterMode('history')` uses pathname+search (pushState updates the signal manually).
- Every navigation re-renders the route component from scratch — local state inside a route component is lost; keep shared state in module-level signals.

### i18n (`sigpro/lang`)

```js
addLang({ en: { hello: 'Hello' }, es: { hello: 'Hola' } });
setLocale('es');   // no-op if the locale was not registered
t('hello');         // reactive getter; falls back to the key itself
```

### HTTP (`sigpro/db`)

`db(url, data = null, loading = null, abortSignal = null)` → Promise. POSTs when `data != null`, GETs otherwise. Plain objects JSON-encoded; FormData/Blob/URLSearchParams sent raw (no Content-Type). Cookies included (`credentials: 'include'`). Non-2xx throws an Error with `.status`/`.statusText`; 204/205 resolve to null.

### Drag (`sigpro/drag`)

- `drag(el, opts)` → `{ x, y, dragging }` signals + `setPosition`, `destroy`. opts: `handle` (selector), `disabled`, `threshold`, `bounds` ('window'|'parent'|selector|Element), `axis`, `grid`, `useTransform`, `initial`, `onStart/onMove/onEnd`.
- `vDrag(opts)` — ref-style version for reactive elements; auto-cleans via `_cln`.
- `sortable(container, { items, key = 'id', group, handle, onChange })` — items is a signal getter; cross-container moves only within the same `group`.

### Vite plugin (`sigpro/vite`)

`sigproRouter({ pagesDir = 'src/pages' })` in vite.config plugins: file-based routing (`[param].js` → `:param`, `[...rest].js` → `*`), virtual module `virtual:sigpro-routes` exports `routes`; files starting with `_` and `*.store.*` are excluded; HMR re-renders the current page.

### Extras (main entry)

- `onSwipe(dir, opts, fn)` / `onPullRefresh(threshold, fn)` — use as ref callbacks: `{ ref: onSwipe('x', {}, fn) }`.
- `resize(el, opts)` → `{ w, h }` signals.

## Pitfalls (quick reference)

1. Signal reads in event handlers don't track — move UI reads into effects or function children.
2. Plain `.remove()` / `replaceChildren()` on SigPro nodes leaks effects and listeners — use `unmount()`.
3. `<select bind={signal}>` ignores the initial signal value — also pass a `value` prop.
4. Route components are fully re-created on every navigation — hoist shared state to module-level signals.
5. `slots({ named })` gets wrapped into `default`; use `slots([{ named }])`.
6. Trust `src/*.js`, not `sigpro.d.ts`.

## Recipes

Counter + reactive list (after `exposeTags(window)`):

```js
const count = signal(0);
const items = signal(['a']);
mount(() => div({ class: 'app' },
  button({ onclick: () => count(count() + 1) }, () => `count: ${count()}`),
  ul({}, () => items().map(i => li({}, i))),
  button({ onclick: () => items([...items(), 'x']) }, 'add'),
), '#app');
```

Fetch a list with loading state:

```js
const rows = signal([]); const loading = signal(true);
db('/api/items', null, loading)
  .then(data => { rows(data || []); loading(false); })
  .catch(e => { console.error(e.status, e.message); loading(false); });
mount(() => ul({}, () => loading() ? 'loading…' : rows().map(r => li({}, r.name))), '#app');
```

Two-way form binding:

```js
const name = signal('');
mount(() => div({}, input({ bind: name }), p({}, () => `hello ${name()}`)), '#app');
```
