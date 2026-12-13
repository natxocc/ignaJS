# Event Helpers

SigPro passes the native event object straight to your handlers. Event modifiers attach via dot-notation (`onclick.prevent`). Gesture helpers (`onSwipe`, `onPullRefresh`) are exported and wire their own listeners.

```javascript
import { onSwipe } from 'sigpro';
```

---

## 1. Event Modifiers

Modifiers attach via dot-notation after the event name. Multiple modifiers chain left to right. Each modifier is a higher-order function: `modifier(fn)` returns a new handler that wraps `fn`.

```javascript
button({ onclick.prevent: saveForm })
button({ onclick.stop.once: closeModal })
input({ onkeydown.enter: submit })
input({ onkeydown.escape: cancel })
```

Available modifiers: `prevent`, `stop`, `self`, `once`, `enter`, `escape`, `contextmenu`, `rightclick`, `debounce`, `key`.

Modifiers chain left to right. `debounce` and `key` take an argument in parentheses:

```javascript
button({ onclick.prevent: saveForm })
button({ onclick.stop.once: closeModal })
input({ onkeydown.enter: submit })
input({ onkeydown.escape: cancel })
input({ oninput.debounce(300): save })
input({ onkeydown.key("Enter"): submit })
```

### Usage

```javascript
// Prevent default form submit
form({ onsubmit.prevent: saveForm }, [
  button({ type: "submit" }, "Save")
]);

// Close a modal only when clicking the backdrop (not the content inside it)
div({ class: "modal-overlay", onclick.self: closeModal }, [
  div({ class: "modal-content" }, "...")
]);

// Block the native context menu and show your own
div({ oncontextmenu.prevent: openMenu }, "Right-click me");

// Debounce an input, or fire only on a specific key
input({ oninput.debounce(300): save });
input({ onkeydown.key("Enter"): submit });
```

---

## 2. Gesture Helpers

`onSwipe` and `onPullRefresh` are **not** attached via `h()` event keys. They return a function that takes the element and wires its own listeners. Call it once on setup.

```javascript
export const onSwipe = (dir, { distance = 50, threshold = 0.7 } = {}, fn) => {
  let sx, sy, active;
  const start = e => { const t = e.changedTouches || [e]; sx = t[0].clientX; sy = t[0].clientY; active = true; };
  const end = e => {
    if (!active) return;
    const t = e.changedTouches || [e];
    const dx = t[0].clientX - sx, dy = t[0].clientY - sy;
    if (dir === 'x' && Math.abs(dx) > distance && Math.abs(dx) > Math.abs(dy) * threshold) { active = false; fn(e); }
    if (dir === 'y' && Math.abs(dy) > distance && Math.abs(dy) > Math.abs(dx) * threshold) { active = false; fn(e); }
  };
  return h => {
    h.addEventListener('touchstart', start, { passive: true });
    h.addEventListener('touchend', end, { passive: true });
    h.addEventListener('mousedown', start);
    h.addEventListener('mouseup', end);
  };
};

export const onPullRefresh = (threshold = 60, fn) => {
  let startY, pulling;
  const start = e => { const t = e.changedTouches || [e]; startY = t[0].clientY; pulling = true; };
  const move = e => {
    if (!pulling) return;
    const t = e.changedTouches || [e];
    if (t[0].clientY - startY > threshold) { pulling = false; fn(e); }
  };
  return h => {
    h.addEventListener('touchstart', start, { passive: true });
    h.addEventListener('touchmove', move, { passive: true });
  };
};
```

### Usage

```javascript
// Swipe left/right to reveal actions
const swipeEl = div({ class: "card" }, "Swipe me");
onSwipe('x', { distance: 50 }, e => console.log('swiped right'));

// Swipe down to dismiss a modal
onSwipe('y', { distance: 60 }, () => closeModal());

// Pull-to-refresh on a scrollable container
const list = div({ class: "scroll-list" }, "...");
onPullRefresh(60, () => refresh());
```

---

## 3. Form Binding (`bind`)

`bind` is a special prop on `h()`. It auto-detects the input type: text, radio, and textarea use `value`/`input`; checkbox uses `checked`/`change`; `select` uses `value`/`change`. The value may be a signal or a getter function.

```javascript
import { signal } from 'sigpro';

const name = signal("");
const agree = signal(false);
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

```javascript
export const onSwipe = (dir, { distance = 50, threshold = 0.7 } = {}, fn) => { /* ... */ };
export const onPullRefresh = (threshold = 60, fn) => { /* ... */ };
```

> **Note:** `bind` is a built-in prop on `h()` (and all tag helpers), not an exported helper.
