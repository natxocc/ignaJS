# Application Mounter: `mount( )`

The `mount` function is the entry point of your reactive world. It bridges the gap between your SigPro logic and the browser's real DOM by rendering a component into a target element and managing its full reactive lifecycle.

## Function Signature

```typescript
mount(
  component: (props?: any) => Node | Node[] | null,
  target: string | Element
): () => void
```

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| **`component`** | `Function` | Yes | A component function that returns a node, an array of nodes, or `null`. |
| **`target`** | `string` or `Element` | Yes | CSS selector (e.g., `"#app"`) or DOM element where the app will be mounted. |

**Returns:** A **stop function**. Call it to dispose the app's root scope and clear the target. There is no runtime object, no `.destroy()` method, no `.container` property — just a plain function.

> **Availability:** `mount` is exported from the SigPro module. Import it (`import { mount } from 'sigpro'`). The tag helpers (`div`, `h1`, `button`, ...) become globals after calling `exposeTags()` once at startup.

---

## Usage Patterns

### 1. Main Application Entry Point

```javascript
import { mount, exposeTags } from 'sigpro';

exposeTags();

const App = () =>
  div({ class: 'app' }, [
    h1('Hello SigPro'),
    button('Click me')
  ]);

const stop = mount(App, '#app');
```

### 2. Reactive Widget (Island Architecture)

Mount small reactive components into static HTML pages.

```javascript
import { signal, mount, exposeTags } from 'sigpro';

exposeTags();

const Counter = () => {
  const count = signal(0);
  return button(
    { onclick: () => count(count() + 1) },
    () => `Clicks: ${count()}`
  );
};

const stop = mount(Counter, '#sidebar-widget');
```

### 3. Dynamic tag or pre-built node

`mount` accepts a component function. If you already have a node, wrap it in a function:

```javascript
const myDiv = div('I am already a node');
mount(() => myDiv, '#container');
```

Note: mounting a static node is possible but unusual — `h()` already lets you insert nodes anywhere in a tree. `mount` is designed for **component functions** that own their own reactive scope.

---

## How It Works (Lifecycle & Cleanup)

When you call `mount`, SigPro performs these steps:

1. **Resolve target**
   If `target` is a string, `document.querySelector(target)` finds the element. If it does not exist, `mount` returns a no-op function and does nothing — no error is thrown.

2. **Create root scope**
   An `effectScope()` wraps the component call. Every effect, event listener, and nested scope created during the render is registered inside this scope.

3. **Render component**
   `h(component, {})` is called. The result may be a single node, an array of nodes, or `null`. Arrays are filtered to remove falsy entries.

4. **Inject into target**
    The target's existing children are removed and their scopes/listeners cleaned up, then the new nodes are appended via `appendChild()`. This guarantees no orphaned listeners from a previous render.

5. **Return stop function**
   The function returned stops the root scope (cascading cleanup of all descendant effects and listeners) and clears the target with `el.replaceChildren()`.

---

## Manual Unmounting

Call the returned function to tear down the app at any time. This is essential for imperatively managed UI like **modals**, **toasts**, or **dynamic panels**.

```javascript noeval
const stop = mount(MyToast, '#toast-container');

// Later, remove it completely:
stop();
```

For a **single node** created outside the mount tree, use `unmount(node)` instead:

```javascript
import { unmount } from 'sigpro';

unmount(document.querySelector('.some-node'));
```

`unmount` recursively stops scopes and removes tracked listeners on the node and its descendants, then detaches it from the DOM.

---

## What Is Automatically Cleaned Up

When the stop function is called, everything created under the mount scope is purged:

- All `effect` and `computed` instances created inside components, including nested `effectScope()` calls.
- All event listeners registered via `h()` (`onclick`, `oninput`, ...). They are stored on each element's `_cln` array and executed on cleanup.
- All reactive child nodes created by passing functions as children.
- All nested component scopes.

> **You must clean up manually** for external resources not managed by SigPro: `setInterval`, `setTimeout`, WebSocket connections, third-party library instances, `IntersectionObserver`, etc.

**How to register cleanup:** return a function from an `effect()`, or use `onMount()`.

```javascript
const App = () => {
  effect(() => {
    const id = setInterval(() => console.log('tick'), 1000);
    return () => clearInterval(id);   // ← runs on dispose
  });
  return div('...');
};
```

---

## No Auto-Replace on Same Target

SigPro does **not** track mounted targets in a registry. If you call `mount` twice on the same target:

```javascript noeval
mount(LoginScreen, '#app');
// ...later
mount(Dashboard, '#app');
```

The second call cleans up the existing children (scopes and listeners) before rendering the new component, so **event listeners and scopes attached to those child nodes are disposed**. However, the root scope of the previous mount is not explicitly stopped.

For deterministic lifecycle management, keep the stop function and call it before mounting again:

```javascript noeval
let stop = mount(LoginScreen, '#app');

// ...later
stop();
stop = mount(Dashboard, '#app');
```

If you want a "one-liner" that handles this, wrap it yourself:

```javascript
const mounts = new WeakMap();

export function remount(component, target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return () => {};
  mounts.get(el)?.();
  const stop = mount(component, el);
  mounts.set(el, stop);
  return stop;
}
```

Ten lines. No hidden registry in the core.

---

## Complete Example

```javascript
import { signal, effect, mount, exposeTags } from 'sigpro';

exposeTags();

const App = () => {
  const count = signal(0);

  // External resource with cleanup
  effect(() => {
    const id = setInterval(() => console.log('app alive'), 5000);
    return () => clearInterval(id);
  });

  return div({ class: 'demo' }, [
    h1(() => `Count: ${count()}`),
    button({ onclick: () => count(count() + 1) }, 'Increment')
  ]);
};

const stop = mount(App, '#app');

// Destroy after 10 seconds
setTimeout(stop, 10000);
```

---

## Teleport: `teleport()`

`mount` renders into a target **inside the component tree**. Sometimes you need a node to live **outside** that tree — at the end of `<body>` — so it is not affected by the parent's `overflow`, `transform`, `z-index`, or `filter`. That is what `teleport` does: it renders a component into a different target (default `document.body`) and swaps the content reactively.

```javascript noeval
import { teleport } from 'sigpro';

const done = teleport(document.body); // target defaults to document.body

done(() => div({ class: "modal" }, "Rendered at the end of <body>"));

// Swap to different content
done(() => div({ class: "toast" }, "Notification"));

// Clear it
done(() => null);
```

`teleport` returns a setter function. Calling it with a new component function replaces the previous content in the target. The old content is cleaned up (scopes stopped, listeners removed) before the new one is inserted.

### Why teleport for modals and winboxes

A modal or draggable window should float over the entire tree, not be clipped by a parent container. With teleport:

- The overlay uses `position: fixed` against the viewport, not the parent.
- It is not truncated by `overflow: hidden` or distorted by `transform` on ancestors.
- You control it from anywhere — the DOM lives in `body`, but the `signal` that toggles it is global.

```javascript noeval
import { signal, effect, teleport } from 'sigpro';

const open = signal(false);
const done = teleport();

effect(() => {
  if (!open()) { done(() => null); return; }
  done(() => div({ class: "modal" }, [
    div({ class: "modal-box" }, "Content floats over the page"),
    button({ onclick: () => open(false) }, "Close")
  ]));
});
```

> **Note:** The target must exist in the DOM at the time of the first render. If it does not, the content is not inserted.

---

## Summary Cheat Sheet

| Goal | Code |
| :--- | :--- |
| Mount to a CSS selector | `const stop = mount(App, '#root')` |
| Mount to a DOM element | `const stop = mount(App, document.getElementById('root'))` |
| Stop the app | `stop()` |
| Remove an arbitrary node | `unmount(el)` |
| Render outside the tree (modals, winboxes) | `const done = teleport(); done(() => node)` |
| Register cleanup for a resource | `return () => cleanup` inside `effect()` or `onMount()` |

> **Note:** The target must exist in the DOM at the time of mounting. If it does not, `mount` returns a no-op function and logs nothing.
