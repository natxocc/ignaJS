# Effects

Effects are the bridge between reactive state and side effects. SigPro has five primitives that together cover everything you'd want from a reactive runtime:

- **`effect`** — runs a function reactively and tracks what it reads.
- **`onMount`** — runs a function once when the effect is created (no tracking).
- **`onError`** — sets a global error handler for failing effects and components.
- **`batch`** — defers flushing until a group of writes finishes.
- **`untrack`** — reads a signal without registering it as a dependency.

All five are exported from the module. None require any setup — no tag helpers, no registration.

> **Note:** `effectScope` backs `h()`, `mount()`, and `router()` internally. It is exported (and typed) for advanced manual scope management, but you almost certainly don't need it — components already wrap every render in a scope and dispose it on unmount.

---

## `effect(fn)`

Runs `fn` immediately, tracks the signals it reads, and re-runs it whenever any of them change. `fn` may return a **cleanup function**, which runs before the next re-execution and again on stop.

```typescript
effect(fn: () => void | (() => void)): () => void
```

**Returns:** a stop function. Call it to dispose the effect.

If `fn` throws, the effect is disposed (`flags = None`), its dependencies are removed, and the error is forwarded to `onError` (or `console.error`). A dead effect does **not** re-run on subsequent signal changes.

### Basic Usage

<div id="demo-effect-basic"></div>

```js
{
  const count = signal(0);
  const out = document.createElement("p");

  effect(() => {
    out.textContent = `effect ran → count: ${count()}`;
  });

  const App = () => div(out, button({ onclick: () => count(count() + 1) }, "Increment"));

  mount(App, "#demo-effect-basic"), 50);;
}
```

Every time `count` changes, the effect re-runs. The signal read inside `fn` is the only dependency.

### Cleanup

The cleanup runs **before** the next re-execution (so you can undo the previous run) and **when the effect is stopped**.

<div id="demo-effect-cleanup"></div>

```js
{
  const out = document.createElement("p");
  let ticks = 0;

  const stop = effect(() => {
    const id = setInterval(() => {
      out.textContent = `tick ${++ticks} — every second`;
    }, 1000);
    return () => { clearInterval(id); out.textContent = `stopped after ${ticks} ticks`; };
  });

  document.querySelector("#demo-effect-cleanup").appendChild(out);
  setTimeout(stop, 5000); // cleanup runs on stop(): interval cleared, message updated
}
```

If you never return a cleanup, the effect has nothing to undo on re-run. Return one for timers, sockets, subscriptions, or any resource that needs explicit release.

### Stop

```js
const stop = effect(() => { /* reactive reads go here */ });

// later
stop();
```

Effects created **inside a component** are automatically bound to that component's scope and disposed on unmount. Effects created **outside any scope** (module top-level, `setTimeout`, event handler) live until you stop them.

---

## `onMount(fn)`

Runs `fn` once when the effect is created, without tracking any reads. `fn` may return a cleanup that runs on parent unmount. Returns the effect disposer.

```typescript
onMount(fn: () => void | (() => void)): () => void
```

**Returns:** a stop function (rarely needed — the parent unmount handles cleanup).

Use it to initialize external libraries (charts, maps, editors) whose lifecycle is tied to the component:

```js noeval
import { onMount } from 'sigpro';

onMount(() => {
  const chart = new Chart(el, config);
  return () => chart.destroy();   // cleanup on unmount
});
```

Inside a component, `onMount` is automatically tied to the component's scope. Outside a component, the effect lives until you call the returned stop.

---

## `onError(handler)`

Sets a global handler called when an `effect`, an `h()` component, or a router component throws. Without a handler, errors go to `console.error('[sigpro] error in', where, err)`.

```typescript
onError(handler: (err: unknown, where: unknown) => void): void
```

`where` is the throwing function (the effect's `fn`, the component function, or the router component). It is `undefined` if not available.

`onError` is entirely native — no dependencies. Without it, SigPro already reports errors via `console.error`; you only need a handler when you want your own behavior:

```js noeval
import { onError } from 'sigpro';

onError((err, where) => {
  // Your call: custom logging, a toast in the UI, metrics…
  console.error('[app] error in', where?.name, err);
});
```

If you do use an error-monitoring service, forward to it from the handler — e.g. Sentry:

```js noeval
import { onError } from 'sigpro';
import * as Sentry from '@sentry/browser'; // npm i @sentry/browser

onError((err, where) => {
  Sentry.captureException(err, { extra: { where: where?.name } });
});
```

Only **one** handler exists at a time — calling `onError` again replaces the previous one. Pass `null` or `undefined` to reset to the default `console.error` behavior.

`reportError(err, where)` is also exported: it is the dispatcher that invokes your handler (or falls back to `console.error`). Effects, components and router components call it internally — you only need it directly when building tooling on top of SigPro.

---

## `batch(fn)`

Defers the flush of effects until `fn` returns. Multiple writes inside the same batch trigger effects **once**, after all writes complete.

```typescript
batch<T>(fn: () => T): T
```

**Returns:** whatever `fn` returns.

### Without Batch

<div id="demo-batch-without"></div>

```js
{
  const a = signal(0);
  const b = signal(0);
  let runs = 0;
  const out = document.createElement("p");

  effect(() => {
    out.textContent = `effect ran ${++runs}× — a: ${a()}, b: ${b()}`;
  });

  // two separate writes = two runs per click
  const run = () => {
    a(a() + 1);
    b(b() + 1);
  };

  const App = () => div(out, button({ onclick: run }, "Both +1"));

  mount(App, "#demo-batch-without"), 50);;
}
```

### With Batch

<div id="demo-batch-with"></div>

```js
{
  const a = signal(0);
  const b = signal(0);
  let runs = 0;
  const out = document.createElement("p");

  effect(() => {
    out.textContent = `effect ran ${++runs}× — a: ${a()}, b: ${b()}`;
  });

  // one batched flush = one run per click
  const run = () => batch(() => {
    a(a() + 1);
    b(b() + 1);
  });

  const App = () => div(out, button({ onclick: run }, "Both +1"));

  mount(App, "#demo-batch-with"), 50);;
}
```

In the first example, the effect runs twice per click. In the second, once. The values the effect sees are the same in both — `batch` only eliminates the intermediate run.

### What Batch Does Not Do

- It does not defer the effects to a microtask. Flush happens **synchronously** at the end of `fn`.
- It does not coalesce across ticks. `setTimeout` or `queueMicrotask` between writes breaks the batch.
- Nested batches are supported. The flush happens when the outermost batch ends.

> **If `fn` throws, the batch is flushed anyway** in a `finally` block. Signal writes made before the throw are **not rolled back** — the effects fire with the partial state, and the error propagates to the caller. This matches the general behavior: signal writes are synchronous and immediately visible. `batch` only coalesces the *flush*, not the writes themselves.

---

## `untrack(fn)`

Runs `fn` and prevents any signal reads inside it from registering as dependencies of the current effect.

```typescript
untrack<T>(fn: () => T): T
```

**Returns:** whatever `fn` returns.

<div id="demo-untrack"></div>

```js
{
  const a = signal(0);
  const b = signal(0);
  let runs = 0;
  const out = document.createElement("p");

  effect(() => {
    runs++;
    out.textContent = `effect ran ${runs}× — a: ${a()}, b (untracked): ${untrack(() => b())}`;
  });

  const App = () => div(out, button({ onclick: () => a(a() + 1) }, "a +1"), button({ onclick: () => b(b() + 1) }, "b +1 (no effect re-run)"));

  mount(App, "#demo-untrack"), 50);;
}
```

Clicking the first button re-runs the effect. Clicking the second updates `b` but does **not** re-run the effect, because `b` was read inside `untrack`.

### When You Need It

- Reading configuration, feature flags, or other "static" values that happen to live in signals.
- Logging from inside an effect without adding the logged signal as a dependency.
- Calling a function that reads signals but whose reactivity you don't want to inherit.

### When You Don't

If you're never inside an effect or computed, `untrack` is a no-op. Don't sprinkle it defensively — it hides intent.

---

## How They Fit Together

| Primitive | Purpose | Returns |
| :--- | :--- | :--- |
| `effect` | Run a reactive function | Stop function |
| `onMount` | Run once on mount, no tracking | Stop function |
| `onError` | Global error handler | — |
| `batch` | Coalesce writes into one flush | `fn`'s return value |
| `untrack` | Read without subscribing | `fn`'s return value |

Typical composition inside a component:

<div id="demo-combined"></div>

```js
{
  const items = signal([]);
  const query = signal("");
  let logRuns = 0, filterRuns = 0;
  const out = document.createElement("p");
  const render = () => { out.textContent = `items effect ran ${logRuns}× · filtered effect ran ${filterRuns}×`; };

  const App = () => {
    effect(() => {
      // Tracks items: re-runs when the list changes.
      logRuns++;
      render();
    });

    effect(() => {
      // Tracks query only — items is read untracked, so list changes don't re-run it.
      filterRuns++;
      const filtered = untrack(() => items()).filter(i => i.includes(query()));
      console.log("filtered:", filtered);
      render();
    });

    const addAndSearch = () => batch(() => {
      items([...items(), "new"]);
      query(query() === "" ? "n" : "");
    });

    return div(out, button({ onclick: addAndSearch }, "Add + Search"));
  };

  mount(App, "#demo-combined"), 50);;
}
```

Both effects are owned by the component's internal scope and disposed when the component unmounts. No manual `effectScope` call needed.

---

## Summary

- `effect` tracks reads and re-runs on change. Return a cleanup to release resources.
- `onMount` runs once on mount. Use it for external libraries with a teardown.
- `onError` sets a global handler for failing effects and components.
- `batch` coalesces multiple writes into a single flush. Synchronous.
- `untrack` reads a signal without subscribing. Use it deliberately, not defensively.
- Effects created inside a component are disposed automatically on unmount. Effects created outside are your responsibility.
- `effectScope` is exported but effectively internal — components manage their own scopes; leave it alone unless you are building scope machinery yourself.
