# Event Helpers

ignaJS passes the native event object straight to your handlers: `onclick: fn` is literally `el.addEventListener('click', fn)`. There are **no built-in modifiers** — when you need `preventDefault`, key filtering, or debouncing, write a small helper function yourself. They are plain JS one-liners that compose with any ignaJS prop (and anywhere else in your app).

---

## 1. Writing Your Own Helpers

A "modifier" is just a higher-order function: it receives your handler and returns a wrapped one. Define them once in a utils module of your project:

```javascript
const prevent = fn => e => { e.preventDefault(); fn(e); };
const stop    = fn => e => { e.stopPropagation(); fn(e); };
const self    = fn => e => { if (e.target === e.currentTarget) fn(e); };
const once    = fn => { let done = false; return e => { if (!done) { done = true; fn(e); } }; };
```

Use them directly as prop values — composing is just calling functions:

```javascript noeval
button({ onclick: prevent(saveForm) }, 'Save');            // no page reload on submit-style clicks
button({ onclick: stop(once(closeModal)) }, 'Close');      // stop propagation, fire only once
div({ class: 'modal-overlay', onclick: self(closeModal) }); // close only when the backdrop itself is clicked
form({ onsubmit: prevent(saveForm) }, [ button({ type: 'submit' }, 'Save') ]);
```

Helpers compose left to right, exactly like function composition anywhere in JS. There is no registry, no string parsing, and nothing ignaJS-specific about them — `prevent(save)` works with plain `addEventListener` too.

### Key filtering

Filtering by key is a one-liner as well:

```javascript
const onKey = (key, fn) => e => { if (e.key === key) fn(e); };
```

```javascript noeval
input({ onkeydown: onKey('Enter', submit) });
input({ onkeydown: onKey('Escape', cancel) });
```

### Debounce & throttle

Same story — standard utilities you own, not library magic:

```javascript
const debounce = (fn, ms) => { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; };
const throttle = (fn, ms) => { let last = 0; return (...args) => { const now = Date.now(); if (now - last >= ms) { last = now; fn(...args); } }; };
```

```javascript noeval
input({ oninput: debounce(save, 300) });                    // fires 300ms after typing stops
window.addEventListener('scroll', throttle(onScroll, 100));   // works outside ignaJS props too
```

---

## 2. Form Wiring (explicit)

Form controls are plain props plus native events — no auto-binding. Return the state with a reactive prop and write it back in the event handler:

```javascript
import { signal } from 'ignajs';

const name = signal("");
const agree = signal(false);
const color = signal("red");
const bio = signal("");
const country = signal("AR");

input({
  type: "text",
  value: () => name(),
  oninput: (e) => name(e.target.value),
});
textarea({
  value: () => bio(),
  oninput: (e) => bio(e.target.value),
});
input({
  type: "checkbox",
  checked: () => agree(),
  onchange: (e) => agree(e.target.checked),
});
input({
  type: "radio",
  name: "color",
  value: "red",
  checked: () => color() === "red",
  onchange: () => color("red"),
});
select({
  value: () => country(),
  onchange: (e) => country(e.target.value),
}, [
  option({ value: "AR" }, "Argentina"),
  option({ value: "ES" }, "España"),
]);
```

This works identically for every control and leaves parse, format and validation logic in your handler where you can see it. For `select`, the `value` prop is deferred until the options exist.
