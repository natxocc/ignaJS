---
name: ignajs
description: How to program with ignaJS, a vanilla JS reactive renderer (signals + h() hyperscript + mount lifecycle). Use when writing code that imports from 'ignajs', 'ignajs/router' or 'ignajs/tags', or configuring the dev-only Vite HMR plugin from 'ignajs/vite'.
---

# ignaJS

Dependency-free ESM reactive renderer: fine-grained signals, an `h()` hyperscript that wires reactivity to the DOM, plus submodules for routing and tag helpers. Source of truth is `src/*.ts`; `bun run build` compiles JS and `.d.ts` declarations into `dist/` (published to npm).

## Imports

```js
import { signal, computed, effect, effectScope, untrack, onMount,
         h, mount, unmount } from 'ignajs';
import 'ignajs/tags'; // installs div(), span(), … on window
import { router, currentPath } from 'ignajs/router';
```

Vite config (development only; never imported by app code):

```js
import { defineConfig } from 'vite';
import ignajs from 'ignajs/vite';
export default defineConfig({ plugins: [ignajs()] });
```

## Reactivity rules

- `signal(initial)` → function: call with no args to read, call with a value to write. Writes notify only when the value changes (`Object.is`).
- Deps are tracked **only** where signals are *read* inside a tracked context (effect / computed / render getter / reactive child fn). Reads in event handlers are untracked — writing from a handler is fine; UI reads must live in an effect or function child.
- `computed(getter)` — lazy + dirty-checked; on re-evaluation the getter receives the previous value as 1st arg (undefined on first run).
- `effect(fn)` — runs immediately, then synchronously on dep change. If fn returns a function it is used as cleanup: called before each re-run and on dispose. Returns a disposer. Errors are logged with `console.error` and dispose the effect.
- To react only when a value actually changes, use `effect` with a previous-value guard:
  ```js
  let prev;
  effect(() => {
    const value = source();
    if (Object.is(prev, value)) return;
    const old = prev;
    prev = value;
    if (old !== undefined) callback(value, old);
  });
  ```
- `untrack(fn)` — read signals without creating deps.
- `effectScope(fn)` — runs fn in a fresh scope; returns a disposer stopping everything created inside (effects + listeners). Components render in an automatic scope. Useful to detach nested state so it survives parent re-renders: create the scope once and keep its disposer for teardown.
- `onMount(fn)` — runs fn once per component instance, untracked; if it returns a function, that is the cleanup on dispose.

## h() and components

`h(tag, props?, ...children)`:

- **tag**: string (SVG tags auto-detected), component fn, or an existing Node (returned as-is — this is how router hooks mount).
- **The second argument is always the props object** (or `{}` / `null`). Children go after it: `h('div', {}, 'text')`, never `h('div', 'text')`.
- **Component** = plain fn `(props, children) => Node | Node[] | null`; `children` is the array of remaining h() args. Rendered in an effectScope; its disposer runs on unmount.
- Function-valued props become reactive effects (re-set on every change).
- **`ref`** is callback-only: `ref: el => { ... }`. Called once with the element; `{ current }` objects are ignored.
- **Events**: `onclick`, `oninput`, … passed straight to `addEventListener` — plain JS, no built-in modifiers. Wrap the handler yourself when needed: `const prevent = fn => e => { e.preventDefault(); fn(e); }`.
- **Form controls are wired explicitly**:
  ```js
  input({ value: () => name(), oninput: e => name(e.target.value) })
  input({ type: 'checkbox', checked: () => agree(), onchange: e => agree(e.target.checked) })
  select({ value: () => country(), onchange: e => country(e.target.value) }, options)
  ```
  `value` on `<select>` is deferred until options exist, so it works with a function prop.
- **Function children** render as a reactive list at a comment anchor; null/false/true skipped; arrays flattened.
- `style`: string or object (camelCase keys, `--custom` via setProperty). Boolean-ish props are set as DOM properties when possible.
- Silent security: `innerHTML`/`outerHTML`/`srcdoc` props ignored; URL attrs (`href src action formaction poster data xlink:href`) allow only http(s)/mailto/tel/blob (+ `data:image/(png|jpeg|jpg|gif|webp|avif|bmp)` on `src` of media tags); `<a target="_blank">` auto-gets `rel="noopener noreferrer"`.

## Mounting & lifecycle

- Importing `ignajs/tags` installs global tag helpers on `window`: `div(props, ...children)`, `span()`, … Tag helpers also accept a child as the first argument (`span('text')`) as sugar; `h()` itself does not. For a custom target (tests/SSR) use the exported `exposeTags(target)`.
- `mount(component, target)` — clears the target (with cleanup), renders, returns a disposer. component may be a fn, a Node, or a tag name string.
- `unmount(node)` — cleans scopes/listeners in the subtree, then removes it. **Never use plain `.remove()`** on ignaJS-rendered nodes: effects and listeners leak.
- Named content ("slots") is userland, not an API: pass an object of functions as props — `Card({ header: () => h1('T') })` — and destructure inside the component. Guard optional ones with `?.()`.

## Submodules

### Router (`ignajs/router`)

```js
const App = router([
  { when: p => p === '/', component: Home },
  { when: p => p.startsWith('/settings/'), component: Settings }, // receives { path }
  { when: () => true, component: NotFound },                      // fallback, last
]);
mount(App, '#app'); // router() returns a hook Node — mount it directly
```

- First matching predicate wins. `when(path)` receives the pathname with query/hash stripped, so query-only changes do not re-create the page.
- Route components receive `{ path }` as props. Parse segments yourself when needed (`path.split('/')[2]`).
- `router.to(path)` uses `history.pushState` (history mode only; configure the server to fall back to `index.html`). `currentPath` is a signal with pathname + search.
- Every route change re-renders the route component from scratch — local state inside a route component is lost; keep shared state in module-level signals. Components have an effectScope; use `effectScope` if nested state must survive parent re-renders.

## Pitfalls (quick reference)

1. Signal reads in event handlers don't track — move UI reads into effects or function children.
2. Plain `.remove()` / `replaceChildren()` on ignaJS nodes leaks effects and listeners — use `unmount()`.
3. `h('tag', 'text')` does not create a text child — the second argument is props; use `h('tag', {}, 'text')`.
4. Route components are fully re-created on every navigation — hoist shared state to module-level signals.
5. Trust `src/*.ts`; declarations in `dist/` are generated by `tsc`.

## Recipes

Counter + reactive list (after `import 'ignajs/tags'`):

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
fetch('/api/items')
  .then((r) => r.json())
  .then((data) => { rows(data || []); loading(false); })
  .catch((e) => { console.error(e); loading(false); });
mount(() => ul({}, () => loading() ? 'loading…' : rows().map(r => li({}, r.name))), '#app');
```

Two-way form binding:

```js
const name = signal('');
mount(() => div({},
  input({ value: () => name(), oninput: e => name(e.target.value) }),
  p({}, () => `hello ${name()}`),
), '#app');
```

## Vite HMR (development only)

- Add `ignajs()` from `ignajs/vite` to Vite's `plugins`. The plugin uses `apply: 'serve'`, so production builds use plain `ignajs` with no HMR code in the bundle.
- It wraps top-level PascalCase component functions (`export function Page()`, `export const Card = () => ...`), including components called directly instead of through `h()`. On save it replaces only that component's DOM subtree; module-level signals/stores, router state and session remain mounted.
- Works with linked workspace sources served by Vite (aliased component libraries) and relies on Vite's native CSS/asset HMR.
- Component-local `signal()` state is recreated when that component updates; keep shared state in module-level signals.
- Modules without components (stores, config, entry files) still follow Vite's normal HMR propagation and may trigger a full reload.

## Scaffold & tests

- New app: `bun scripts/new-app.ts <name> [--local /path/to/ignajs]` generates a verified SPA skeleton (zero-build dev server via importmap, `bun build` for prod, happy-dom harness) and runs install+test — exits non-zero if not green. Default dep is npm `latest`; use `--local` to develop against source.
- Test pattern (repo suite lives in `test/`, run with `bun test`): set up happy-dom globals **before** importing ignajs — the core captures `document` at module evaluation time (`test/helpers/dom.js` singleton). Use `import { exposeTags } from 'ignajs/tags'; exposeTags(globalThis)` in tests so tag helpers resolve as bare identifiers too.
- Route components re-create on every navigation; query-only changes do not re-create them.
