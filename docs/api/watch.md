# Reactivity Control: `watch( )`

The `watch` function lets you run a callback when a signal (or computed) changes value. It is built on top of `effect`: internally it runs a reactive getter that reads `source()`, and compares the new value against the previous one with `Object.is`. It **skips the initial read by default** — only fires on actual changes.

## Function Signature

```typescript
watch<T>(
  source: Signal<T> | (() => T),
  cb: (value: T, oldValue: T | undefined) => void,
  options?: { immediate?: boolean }
): () => void
```

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| **`source`** | `Signal<T>` or `() => T` | Yes | Signal or getter to observe. |
| **`cb`** | `(value, oldValue) => void` | Yes | Called when `source` produces a new value. `oldValue` is `undefined` on the first `immediate` call. |
| **`options.immediate`** | `boolean` | No | If `true`, `cb` runs once at setup with `oldValue = undefined`. Default `false`. |

**Returns:** A stop function. Call it to dispose the watcher.

> **Availability:** `watch` is exported from the SigPro module. Import it (`import { watch } from 'sigpro'`). The examples below assume it is in scope.

> **Comparison with `effect`:** `watch` is sugar over `effect` for the specific case of "run a callback when a value changes". If you need full control (multiple dependencies, cleanup, side effects on every read), use `effect` directly.

---

## Usage Patterns

### 1. Watch a Signal

<div id="demo-watch-basic"></div>

```javascript
{
  const count = signal(0);
  const out = document.createElement("p");
  let fires = 0;
  let unwatch = null;

  const cb = (nuevo, viejo) => {
    fires++;
    out.textContent = `watch fired ${fires}× — last change: ${viejo} → ${nuevo}`;
  };
  unwatch = watch(count, cb);

  const App = () => div(
    out,
    button({ onclick: () => count(count() + 1) }, "count +1"),
    button({ onclick: () => count(7) }, "set to 7 (click twice — the second write is silent)"),
    button({ onclick: () => {
      if (unwatch) { unwatch(); unwatch = null; out.textContent = "watcher stopped — writes no longer fire it"; }
      else { unwatch = watch(count, cb); out.textContent = "watcher resumed"; }
    } }, "stop / resume")
  );

  setTimeout(() => mount(App, "#demo-watch-basic"), 50);
}
```

`watch` uses `Object.is` for equality. Writing the same value does **not** trigger the callback.

### 2. Watch a Getter (Composed Value)

If your value is derived from multiple signals, pass a getter:

<div id="demo-watch-getter"></div>

```javascript
{
  const firstNames = ["Ada", "Grace", "Marie"];
  const lastNames = ["Lovelace", "Turing", "Hopper"];
  let fi = 0;
  let li = 0;

  const first = signal(firstNames[fi]);
  const last = signal(lastNames[li]);
  const out = document.createElement("p");
  let fires = 0;

  watch(() => `${first()} ${last()}`, (fullName, oldFullName) => {
    fires++;
    out.textContent = `watch fired ${fires}× — "${oldFullName}" → "${fullName}"`;
  });

  const App = () => div(
    out,
    button({ onclick: () => first(firstNames[++fi % firstNames.length]) }, "change first name"),
    button({ onclick: () => last(lastNames[++li % lastNames.length]) }, "change last name")
  );

  setTimeout(() => mount(App, "#demo-watch-getter"), 50);
}
```

The getter is tracked inside an effect, so any signal it reads becomes a dependency.

> **⚠️ Reference equality gotcha.** `watch` compares the getter's return value with `Object.is`. If the getter returns a **new object or array** on every run (`() => ({ a: a(), b: b() })` or `() => [a(), b()]`), `Object.is` will always be `false` — the callback fires on **every change of any dependency**, even if the values inside are identical. To avoid this, either:
>
> - Return a primitive (string, number, boolean) from the getter, which compares by value.
> - Or serialize the result: `watch(() => JSON.stringify({ a: a(), b: b() }), ...)`.
> - Or track dependencies manually with `effect` and compare yourself.
>
> For signals of primitives (`watch(count, ...)`), this is a non-issue.

### 3. Immediate Run

By default `watch` skips the initial read. Use `immediate` to fire once at setup:

<div id="demo-watch-immediate"></div>

```javascript
{
  const theme = signal("dark");
  const out = document.createElement("p");
  let log = [];

  watch(
    theme,
    (value, oldValue) => {
      log.push(oldValue === undefined ? `immediate call: "${value}" (oldValue is undefined)` : `"${oldValue}" → "${value}"`);
      out.textContent = log.join(" · ");
    },
    { immediate: true }
  );

  const App = () => div(
    out,
    button({ onclick: () => theme(theme() === "dark" ? "light" : "dark") }, "toggle theme")
  );

  setTimeout(() => mount(App, "#demo-watch-immediate"), 50);
}
```

The first call receives `oldValue === undefined`, which lets you distinguish the initial invocation from real changes:

```javascript noeval
watch(source, (nuevo, viejo) => {
  if (viejo === undefined) {
    console.log('initial:', nuevo);
  } else {
    console.log(`${viejo} → ${nuevo}`);
  }
}, { immediate: true });
```

### 4. Stopping a Watcher

```javascript
const stop = watch(count, v => console.log(v));

// later
stop();
```

If you create the watcher **inside a component** (inside a component function body, or inside an `effect`), it is automatically disposed when the enclosing scope is disposed. If you create it **outside** any scope (module top-level, `setTimeout`, event handler), you own its lifecycle — call the stop function yourself.

### 5. Callback Runs Untracked

The callback is invoked inside `untrack`, so any signal read **inside the callback** does **not** become a dependency of the watcher. This prevents accidental loops and hidden dependencies:

<div id="demo-watch-untrack"></div>

```javascript
{
  const a = signal(0);
  const b = signal(0);
  const out = document.createElement("p");
  let fires = 0;

  watch(a, value => {
    // b() is read inside the callback — it does NOT create a dependency.
    fires++;
    out.textContent = `watcher fired ${fires}× — a changed to ${value}; callback also read b() = ${b()} without depending on it`;
  });

  const App = () => div(
    out,
    button({ onclick: () => a(a() + 1) }, "a +1 (watcher fires)"),
    button({ onclick: () => b(b() + 1) }, "b +1 (watcher stays silent)")
  );

  setTimeout(() => mount(App, "#demo-watch-untrack"), 50);
}
```

If you *want* the callback to re-run when another signal changes, use `effect` directly.

---

## `watch` vs `effect`

| Use case | Use |
| :--- | :--- |
| Run a callback when a value changes, skip initial | `watch` |
| React to changes and update the DOM | reactive child function `() => ...` |
| Run side effects, manage resources, register cleanup | `effect` |
| Watch multiple independent values | two `watch` calls, or one `effect` reading all of them |

`watch` is **narrower** than `effect`. It only gives you `(nuevo, viejo)` values. If you need to do something on every read, or want cleanup semantics per run, use `effect`:

```javascript
import { effect } from 'sigpro';

effect(() => {
  const id = setInterval(() => console.log('tick'), 1000);
  return () => clearInterval(id);
});
```

---

## Synchronous Flush

SigPro flushes effects **synchronously** by default. A signal write triggers dependent effects (including `watch` callbacks) before the next line of code runs.

```javascript
import { signal, watch } from 'sigpro';

const a = signal(0);

watch(a, v => console.log('a =', v));

a(1);
console.log('after');
// Output order:
//   a = 1
//   after
```

If you want to batch multiple writes into a single flush, use `batch`:

```javascript
import { signal, batch, watch } from 'sigpro';

const a = signal(0);
const b = signal(0);

watch(() => [a(), b()], ([na, nb]) => console.log(na, nb));

// Without batch: two logs
// a(1); b(2);

// With batch: one log
batch(() => {
  a(1);
  b(2);
});
// logs: "1 2"
```

> **Note:** the getter `() => [a(), b()]` returns a **new array** on every run. As explained in the reference-equality note above, this means the callback fires on **every** change of `a` or `b`, even if the array's contents are the same as before. For grouping unrelated writes, that's fine; if you want to skip identical tuples, serialize them (`JSON.stringify`) or compare manually.

`batch` defers the flush until the function returns. Effects run once at the end.

---

## Key Points

- **Signature:** `watch(source, cb, { immediate })`.
- **Built on `effect`.** It is sugar for "run a getter, compare with `Object.is`, call the callback on change".
- **Skips initial run** unless `{ immediate: true }`.
- **Callback receives** `(newValue, oldValue)`. On the immediate first call, `oldValue` is `undefined`.
- **Equality check** uses `Object.is`. Getters returning objects/arrays will always trigger (reference inequality).
- **Callback runs untracked.** Signals read inside `cb` do not become dependencies.
- **Stop function** returned. Call it to dispose.
- **Synchronous flush** by default. Use `batch` to group writes.
- **No "auto vs explicit" mode.** There is one signature. If you want to watch two signals together, use a getter that reads both (and be aware of the reference-equality caveat).

---

## Complete Example

```javascript
import { signal, computed, watch, batch } from 'sigpro';

const count = signal(0);
const step  = signal(1);
const total = computed(() => count() * step());

// Watch the raw signal — primitive, compares by value.
watch(count, (nuevo, viejo) => {
  console.log(`count: ${viejo} → ${nuevo}`);
});

// Watch a getter that returns an object — will fire on any dep change.
watch(
  () => ({ count: count(), total: total() }),
  (nuevo, viejo) => {
    console.log(`state: ${JSON.stringify(viejo)} → ${JSON.stringify(nuevo)}`);
  }
);

count(5);      // → "count: 0 → 5", then "state: {count:0,total:0} → {count:5,total:5}"
step(2);       // → "state: {count:5,total:5} → {count:5,total:10}" (count watcher silent)
batch(() => {
  count(10);
  step(3);
});            // → "count: 5 → 10", then one "state: {count:5,total:10} → {count:10,total:30}"
```

If the second watcher's object-comparison behavior is not what you want, switch its getter to a serialized string:

```javascript
watch(
  () => JSON.stringify({ count: count(), total: total() }),
  (nuevo, viejo) => console.log(`${viejo} → ${nuevo}`)
);
```

Now it only fires when the *contents* differ, not on every dependency change.
