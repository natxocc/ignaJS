# Event Helpers

SigPro passes the native event object straight to your handlers: `onclick: fn` is literally `el.addEventListener('click', fn)`. There are **no built-in modifiers** — when you need `preventDefault`, key filtering, or debouncing, write a small helper function yourself. They are plain JS one-liners that compose with any SigPro prop (and anywhere else in your app).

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

Helpers compose left to right, exactly like function composition anywhere in JS. There is no registry, no string parsing, and nothing SigPro-specific about them — `prevent(save)` works with plain `addEventListener` too.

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
window.addEventListener('scroll', throttle(onScroll, 100));   // works outside SigPro props too
```

> **Migration note:** dot-notation modifiers (`'onclick.prevent'`, `'oninput.debounce(300)'`) were removed in 2.1.13. Any dotted suffix on an `on*` prop is now ignored — the event fires with your handler as-is. Replace them with the helpers above.

---

## 2. Form Binding (`bind`)

`bind` is a special prop on `h()`. It auto-detects the input type: text, radio, and textarea use `value`/`input`; checkbox uses `checked`/`change`; `select` uses `value`/`change`. The value may be a signal or a getter function.

```javascript
import { signal } from 'sigpro';

const name = signal("");
const agree = signal(false);
const color = signal("red");
const bio = signal("");
const country = signal("AR");

input({ type: "text", bind: name });
input({ type: "checkbox", bind: agree });
input({ type: "radio", bind: color });
textarea({ bind: bio });
select({ bind: country }, [
  option({ value: "AR" }, "Argentina"),
  option({ value: "ES" }, "España"),
]);
```

`bind` applies to `input`, `checkbox`, `radio`, `select`, and `textarea`.

**Radio groups.** The signal holds the selected value, not a boolean. Put `type` before `bind` so `el.type` is set when `bind` runs:

```javascript
input({ type: "radio", bind: color });
```

**Checkboxes.** `bind` toggles a boolean signal.

**Select.** `bind` holds the selected option's value.

---

> **Note:** `bind` is a built-in prop on `h()` (and all tag helpers), not an exported helper.
