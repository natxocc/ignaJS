# Hyperscript Function: `h( )`

The `h` function is the **core DOM builder** of SigPro. It creates DOM elements from a tag name, props, and children. The global tag helpers (`div()`, `button()`, etc.) are thin wrappers around `h`, so anything you can do with them you can do with `h` directly — and vice versa.

> **Availability:** `h` is exported from the SigPro module (`import { h } from 'sigpro'`). The tag helpers (`div`, `button`, ...) are **not** named exports — they are installed as globals on `window` when you call `exposeTags()` once at startup. The examples below assume `exposeTags()` has been called and `h` is in scope via import.

## Function Signature

```typescript
h(
  tag: string | ((props: any, children: Child[]) => Node | Node[] | null),
  props?: object | Child | null,
  ...children: Child[]
): Element | SVGElement | Node | Node[] | null
```

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **`tag`** | `string` or `Function` | HTML/SVG tag name (e.g., `"div"`) or a component function. |
| **`props`** | `object` | Optional. Attributes, event handlers, `ref`, `style`, etc. If not a plain object, it is treated as the first child. |
| **`...children`** | `Child[]` | Optional. Text, nodes, arrays, or reactive functions. Variadic. |

**Returns:** A DOM node, or an array of nodes when the tag is a component that returns an array.

**SVG detection:** If `tag` is in the built-in SVG tag set (`svg`, `path`, `circle`, `g`, `defs`, `linearGradient`, ...), `h` uses `createElementNS` automatically. No `xmlns` prop required.

---

## Usage Patterns

### 1. Basic Element Creation

```javascript
// Simple div with text
h('div', {}, 'Hello world');

// With attributes
h('button', { class: 'btn', onclick: () => alert('clicked') }, 'Click me');
```

### 2. Nested Children

Children can be a single node, an array, or a mix. They are appended in order.

```javascript
h('div', { class: 'container' }, [
  h('h1', {}, 'Title'),
  h('p', {}, 'Paragraph text')
]);
```

### 3. Reactive Children

Pass a **function** as a child. It re-evaluates whenever any signal inside changes. On each run, the previous nodes are cleaned up (via `cleanupNode`) and removed, then the new nodes are inserted before the anchor comment. No diffing, no virtual tree.

```javascript
import { signal } from 'sigpro';

const count = signal(0);

div({}, [
  p(() => `Count: ${count()}`),
  button({ onclick: () => count(count() + 1) }, '+1')
]);
```

### 4. Reactive Attributes

Pass a function as an attribute value to keep it dynamic. The effect re-runs on dependency change and updates the DOM directly.

```javascript
import { signal } from 'sigpro';

const theme = signal('dark');

div({ class: () => `box ${theme()}` }, 'Themed box');
```

### 5. Form Inputs

SigPro offers two ways to bind form inputs to signals: the explicit pattern (wire both directions yourself) and the `bind` prop (auto-detects the input type).

**Explicit** — works identically for `input`, `textarea`, `select`, checkboxes, and radio groups. Deliberate and clear; breaks down the moment you need parse, format, or validation logic.

```javascript
import { signal } from 'sigpro';

const name = signal('');

input({
  type: 'text',
  value: () => name(),
  oninput: (e) => name(e.target.value),
  placeholder: 'Your name'
});

p(() => `Hello, ${name()}`);
```

**`bind`** — auto-detects the input type. Text, radio, and textarea use `value`/`input`; checkbox uses `checked`/`change`; `select` uses `value`/`change`. The value may be a signal or a getter function.

```javascript noeval
input({ type: 'text', bind: name });
input({ type: 'checkbox', bind: agree });
input({ type: 'radio', bind: color });
textarea({ bind: bio });
select({ bind: country }, [
  option({ value: 'AR' }, 'Argentina'),
  option({ value: 'ES' }, 'España'),
]);
```

> **Boolean props** (`checked`, `disabled`, `readOnly`, `required`, `selected`, `open`, ...) are handled via the element property + attribute in sync, so `checked: false` on a previously checked input actually unchecks it. For `select`, `value` is deferred until children are appended (so it works with dynamically created `<option>`s).

### 6. Component Functions as `tag`

A component is just a function that receives `(props, children[])` and returns a node, an array of nodes, or `null`.

```javascript
const Button = (props, children) =>
  button({ class: 'btn', onclick: props.onClick }, children);

const App = () =>
  div({}, [
    Button({ onClick: () => alert('clicked') }, 'Custom button')
  ]);
```

### 6. Event Modifiers

Attach modifiers with dot-notation after the event name. Multiple modifiers chain left to right. Each modifier is a higher-order function: `modifier(fn)` returns a new handler that wraps `fn`.

```javascript noeval
button({ 'onclick.prevent': saveForm })
button({ 'onclick.stop.once': closeModal })
input({ 'onkeydown.enter': submit })
input({ 'onkeydown.escape': cancel })
```

Available modifiers: `prevent`, `stop`, `self`, `once`, `enter`, `escape`, `contextmenu`, `rightclick`, `debounce`, `key`.

Modifiers chain left to right. `debounce` and `key` take an argument in parentheses:

```javascript noeval
button({ 'onclick.prevent': saveForm })
button({ 'onclick.stop.once': closeModal })
input({ 'onkeydown.enter': submit })
input({ 'onkeydown.escape': cancel })
input({ 'oninput.debounce(300)': save })
input({ 'onkeydown.key("Enter")': submit })
```

```javascript noeval
// Prevent default form submit
form({ 'onsubmit.prevent': save })

// Close a modal only when clicking the backdrop
div({ 'onclick.self': closeModal })
```

**No `emit` helper.** Events flow through props: the parent passes `onX` and the child calls `props.onX(...)` directly. Simpler, no magic.

**Cleanup:** Component functions run inside an `effectScope`. When the component is unmounted, all its effects, listeners, and nested scopes are disposed automatically. If the component throws, the error is reported via `onError` (or `console.error`) and an empty comment node is rendered in its place.

### 7. SVG Elements

SVG tags are detected by name. No namespace prop needed.

```javascript noeval
svg({ width: 100, height: 100 }, [
  circle({ cx: 50, cy: 50, r: 40, fill: 'red' })
]);
```

Attributes and reactive bindings work the same as HTML — everything goes through `setAttribute` for SVG, which is the correct path.

---

## Special Props

| Prop | Behaviour |
| :--- | :--- |
| **`ref`** | `ref: (el) => ...` or `ref: { current: null }`. Provides direct access to the DOM node after creation. If the node is unmounted, the reference is **not** automatically cleared — handle that yourself if needed. |
| **`bind`** | Two-way binds a signal to a form control. Auto-detects the input type: `value`/`input` for text, radio, and textarea; `checked`/`change` for checkbox; `value`/`change` for `select`. The value may be a signal or a getter function. |
| **`on*`** | Any prop starting with `on` is treated as an event listener. Case-insensitive: `onclick`, `onClick`, `onINPUT` all normalize to `addEventListener('click')`, `addEventListener('input')`. **Modifiers** via dot-notation: `onclick.prevent`, `onclick.stop.once`. Listeners are tracked and removed on cleanup. **Non-function values log a `console.error` and are skipped.** |
| **`class` / `className`** | Both aliases work. Accepts a string or a reactive function. For HTML, uses `el.className = ...`; for SVG, uses `setAttribute('class', ...)`. |
| **`style`** | Accepts a **string** or an **object** (reactive or static). String → `setAttribute('style', ...)`. Object → per-property diffing with `el.style[p] = v` (camelCase) and `el.style.setProperty('--var', v)` for CSS variables. Values of `null` or `false` remove the property. |
| **`value` / `checked`** | Plain attributes. No auto-binding. Assign directly or via a reactive getter, and wire `oninput` yourself for the reverse direction. `checked` is specially handled to sync the property + attribute. |

---

## Security Defaults

`h()` applies defensive defaults that you can't accidentally disable through props:

- **`innerHTML`, `outerHTML`, `srcdoc`** are **ignored**. Setting them via props has no effect. This prevents accidental XSS through reactive bindings.
- **URL attributes** (`href`, `src`, `action`, `formAction`, `poster`, `data`, `xlink:href`) are **validated**: only `http:`, `https:`, `mailto:`, `tel:`, `blob:`, and `data:image/*` (on `<img>`, `<source>`, `<video>`, `<audio>`, `<track>`, `<input>`) are allowed. Invalid URLs are silently skipped.
- **`<a target="_blank">`** automatically gets `rel="noopener noreferrer"` if no `rel` is set.
- **`on*` props** that are not functions log a `console.error` and are skipped.

If you genuinely need raw HTML insertion, do it manually with a `ref`:

```javascript noeval
div({ ref: el => { el.innerHTML = trustedHtmlString; } });
```

---

## `h` vs Tag Helpers

| Feature | `h('div', ...)` | `div(...)` (tag helper) |
| :--- | :--- | :--- |
| **Dynamic tag names** | ✅ `h(tagName, ...)` | ❌ Must know tag name at write time |
| **Explicit style** | More verbose | Cleaner, DSL-like |
| **Availability** | Import from `sigpro` | Global on `window` after `exposeTags()` (**not** a named export) |
| **Performance** | Identical | Identical (helpers call `h` internally) |

> **Recommendation:** Use tag helpers (`div()`, `button()`, etc.) for most cases — they are shorter and more readable. Use `h` directly only when the tag name is dynamic.

---

## Complete Example

```javascript
import { signal, mount, h, exposeTags } from 'sigpro';

exposeTags();

const dynamicTag = signal('h1');

const App = () =>
  div({ class: 'demo' }, [
    // Wrap in a reactive child so the entire h() call is re-evaluated
    // when dynamicTag changes. The old node is removed, the new one inserted.
    div(() => h(
      dynamicTag(),
      {},
      `Current tag: ${dynamicTag()}`
    )),
    button(
      { onclick: () => dynamicTag(dynamicTag() === 'h1' ? 'h2' : 'h1') },
      'Toggle heading size'
    )
  ]);

mount(App, '#app');
```

**Why the wrapper matters:** `h(dynamicTag(), ...)` evaluates `dynamicTag()` **once**, at the moment `h` is called. The tag name is fixed for that node's lifetime. To make the tag itself reactive, the entire `h` call must run inside a reactive child (the `div(() => ...)` above). Each signal change re-runs the function, which calls `h` fresh with the new tag, producing a new element and removing the previous one.

---

## Summary

- `h` is the low-level DOM builder used internally by all tag helpers.
- It supports reactive attributes, reactive children, event listeners, `ref`, reactive `style` (string or object), boolean props (`checked`, `disabled`, etc.), and SVG — all with automatic cleanup.
- Security defaults block `innerHTML`/`outerHTML`/`srcdoc`, validate URL props, and auto-set `rel="noopener noreferrer"` on `target="_blank"` links.
- **`bind` prop for two-way binding, no `emit` helper.** `bind` auto-detects input type (text/radio/textarea vs checkbox vs select). Data also flows in via props (`value: () => s()`) and out via `on*` handlers (`oninput: e => s(e.target.value)`).
- Use `h` directly when you need a **dynamic tag name**; otherwise, prefer the tag helpers.
- To make the tag name itself reactive, wrap the `h(...)` call in a reactive child function.
