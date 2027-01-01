# Global Tag Helpers

In ignaJS you don't need to type `h('div', ...)` for every element. To keep your code declarative and readable, the engine ships a **tag helper factory** for all standard HTML5 and SVG tags.

## 1. How It Works

ignaJS creates a wrapper function for each standard HTML and SVG tag, all pointing to `h`.

- **Under the hood:** `h('button', { onclick: ... }, 'Click')`
- **ignaJS style:** `button({ onclick: ... }, 'Click')`

Tag helpers are installed on `window` as soon as you import the module — one line, no setup call:

```javascript
import 'ignajs/tags'; // now div(), button(), span(), etc. exist as globals

// Use them like HTML tags — each call returns a real DOM node:
const el = div({ class: 'card' }, [
  h1('Hello ignaJS'),
  p('Pure JavaScript, no compiler.')
]);
button({ onclick: () => console.log('clicked') }, 'Click me');
```

After that, you can write `div(...)`, `button(...)`, `span(...)` directly in any script that runs in the same global context.

Need the helpers on an object other than `window` (an isolated test scope, SSR)? Call `exposeTags(target)` explicitly — for normal apps the import alone is all you need. In a browser, importing the module has already installed them on `window`; in a non-DOM environment only the target gets them:

```javascript
import { exposeTags } from 'ignajs/tags';

const myScope = {};                // any object you own
exposeTags(myScope);              // optional: extra custom target

myScope.div({ class: 'card' }, 'Hello'); // helpers are also available on myScope
```

If you prefer to avoid globals, use `h('div', ...)` — it's the underlying primitive and works identically:

```javascript
import { h } from 'ignajs';

h('div', { class: 'box' }, 'Hello');
```

> **Auto-cleanup:** All tag helpers and `h` automatically track effects and event listeners on their nodes. When the node is removed via `unmount()`, a reactive child swap, or a scope dispose, its listeners and scopes are cleaned up. For external resources (`setInterval`, sockets), return a cleanup from an `effect()`.

---

## 2. The Complete List of Tag Helpers

HTML helpers are **lowercase** and follow HTML5 tag names; SVG helpers follow the SVG element names (camelCase where SVG does, e.g. `linearGradient`).

| Category | Available functions |
| :--- | :--- |
| **Structure** | `div`, `span`, `p`, `section`, `nav`, `main`, `header`, `footer`, `article`, `aside` |
| **Typography** | `h1`…`h6`, `ul`, `ol`, `li`, `dl`, `dt`, `dd`, `strong`, `em`, `code`, `pre`, `small`, `b`, `u`, `mark` |
| **Interactive** | `button`, `a`, `label`, `br`, `hr`, `details`, `summary`, `dialog` |
| **Forms** | `form`, `input`, `select`, `option`, `textarea`, `fieldset`, `legend` |
| **Tables** | `table`, `thead`, `tbody`, `tr`, `th`, `td`, `tfoot`, `caption` |
| **Media** | `img`, `canvas`, `video`, `audio`, `iframe`, `picture`, `source` |
| **SVG shapes** | `svg`, `path`, `circle`, `rect`, `line`, `polyline`, `polygon`, `ellipse`, `g`, `defs`, `text`, `tspan`, `textPath`, `use`, `symbol`, `image`, `marker` |
| **SVG paint & effects** | `linearGradient`, `radialGradient`, `stop`, `pattern`, `filter`, `clipPath`, `mask`, `foreignObject`, `animate`, `animateMotion`, `animateTransform`, `feGaussianBlur`, … (full filter-primitive set) |

Full list: `a`, `abbr`, `article`, `aside`, `audio`, `b`, `blockquote`, `br`, `button`, `canvas`, `caption`, `cite`, `code`, `col`, `colgroup`, `datalist`, `dd`, `del`, `details`, `dfn`, `dialog`, `div`, `dl`, `dt`, `em`, `embed`, `fieldset`, `figcaption`, `figure`, `footer`, `form`, `h1`…`h6`, `header`, `hr`, `i`, `iframe`, `img`, `input`, `ins`, `kbd`, `label`, `legend`, `li`, `main`, `mark`, `meter`, `nav`, `object`, `ol`, `optgroup`, `option`, `output`, `p`, `picture`, `pre`, `progress`, `section`, `select`, `slot`, `small`, `source`, `span`, `strong`, `sub`, `summary`, `sup`, `table`, `tbody`, `td`, `template`, `textarea`, `tfoot`, `th`, `thead`, `time`, `tr`, `u`, `ul`, `video`.

> **The SVG `<title>` is `svgTitle()`:** there is no global `title()` because `window.title` is the page title (`document.title`). The SVG `<title>` element gives an accessible name (screen readers) and a hover tooltip — e.g. `svg({ viewBox: '0 0 24 24' }, [svgTitle('Close'), path({ d: '...' })])`. It is unambiguous: `h()` always namespaces `title` as SVG, never the HTML `<head>` one.

---

## 3. Usage Patterns

### A. Attributes + Children

```javascript
div({ class: 'container', id: 'main' }, [
  h1('Welcome to ignaJS'),
  p('The zero-VDOM library.')
]);
```

Children are **variadic**. Both styles are equivalent:

```javascript
// Array as the last argument (flattened)
div({ class: 'container' }, [h1('Title'), p('Body')]);

// Variadic
div({ class: 'container' }, h1('Title'), p('Body'));
```

### B. Children Only

Tag helpers accept content directly as the first argument when it is not a props object (this is tag-helper sugar; `h()` itself always takes props as its second argument):

```javascript
section(
  h2('Clean Syntax'),
  button('I have no props!')
);
```

Or with an array:

```javascript
section([
  h2('Clean Syntax'),
  button('I have no props!')
]);
```

With `h()` pass `{}` (or `null`) as props: `h('section', {}, h('h2', {}, 'Clean Syntax'))`.

### C. Reactive Attributes

Pass a function as an attribute value to keep it dynamic. The effect updates the DOM directly.

```javascript
const count = signal(0);

div({
  class: () => `badge ${count() > 0 ? 'active' : ''}`,
  style: () => count() > 10 ? 'color: red' : ''
});
```

For `style`, both forms work: a reactive **string** (`'color: red'`) or a reactive **object** with camelCase keys, which is diffed per property:

```javascript
div({
  style: () => ({
    backgroundColor: count() > 10 ? 'red' : 'blue',
    '--progress': `${count()}%`   // CSS variables via setProperty
  })
});
```

### D. Reactive Children

Pass a function as a child. It re-runs on dependency change. The previous nodes are cleaned up (via `cleanupNode`) and removed, then the new nodes are inserted before the anchor comment.

```javascript
div({}, () => count() > 0 ? span('positive') : span('zero or negative'));
```

---

## 4. Custom Components with `h()` or Tag Helpers

Tag helpers cover all standard HTML tags. Reusable components are just functions that return nodes.

### Basic Component

```javascript
const UserCard = (props, children) =>
  div({ class: 'card p-4', 'data-id': props.id }, children);

UserCard({ id: 123 }, [h3('John Doe'), p('john@example.com')]);
```

- **`props`** is the first argument (the object you pass when calling `h(UserCard, {...})` or `UserCard({...})`).
- **`children`** is the second argument, always an **array**, even when empty.

### Reactive Component

```javascript
import { signal } from 'ignajs';

const Counter = () => {
  const count = signal(0);
  return div({ class: 'flex gap-2' }, [
    button({ onclick: () => count(count() - 1) }, '-'),
    span(() => count()),
    button({ onclick: () => count(count() + 1) }, '+')
  ]);
};
```

Note that the component function itself does **not** re-execute when `count` changes. Only the reactive child `() => count()` updates the DOM.

### Cleanup for External Resources

For intervals, sockets, third-party libraries, register a cleanup by returning a function from an `effect()`:

```javascript
import { signal, effect } from 'ignajs';

const Timer = () => {
  const time = signal(new Date().toLocaleTimeString());

  effect(() => {
    const id = setInterval(() => {
      time(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(id); // ← runs on scope dispose
  });

  return span(() => time());
};
```

`effect` inside a component is bound to that component's scope. When the component is unmounted, the effect is disposed, the cleanup runs, and the interval is cleared.

---

## 5. Event Handlers

Event props are ordinary props whose name starts with `on`. The suffix is case-insensitive:

- `onclick`, `onClick`, `onCLICK` — all become `addEventListener('click', fn)`.

**Recommended style**: use **lowercase** (`onclick`, `oninput`, `onkeydown`) to match the DOM spec and HTML convention. It also keeps consistency across all handlers.

```javascript
button({ onclick: () => count(count() + 1) }, '+1');

input({ oninput: e => name(e.target.value) });

textarea({ onkeydown: e => e.key === 'Tab' && e.preventDefault() });
```

Listeners are stored on the element (`el._cln`) and removed automatically when the node is cleaned up via `unmount()`, a reactive child swap, or a scope dispose.

> **Handler value:** the value is passed straight to `addEventListener`, so pass a function (or an object with `handleEvent`).

---

## 6. Summary Cheat Sheet

| Goal | Code |
| :--- | :--- |
| Register tag helpers as globals | `import 'ignajs/tags';` |
| Use a specific tag | `div(props, ...children)` |
| Use only children | `div('Hello')` or `div([a, b])` |
| Reactive attribute | `class: () => active() ? 'on' : 'off'` |
| Reactive style (string) | `style: () => open() ? '' : 'display:none'` |
| Reactive style (object) | `style: () => ({ backgroundColor: active() ? 'red' : 'blue' })` |
| Reactive child | `div({}, () => cond() ? A() : B())` |
| Event handler | `onclick: fn`, `oninput: fn` (lowercase) |
| Custom component | `const Card = (props, children) => div(props, children)` |
| External cleanup | `effect(() => { ...; return () => cleanup() })` |
| SVG element | `path({ d: '...' })` or `h('path', { d: '...' })` (auto-namespaced) |
