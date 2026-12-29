# Effects

Effects are the bridge between reactive state and side effects. ignaJS exposes four primitives:

- **`effect`** — runs a function reactively and tracks what it reads.
- **`effectScope`** — groups effects so they can be disposed together.
- **`untrack`** — reads signals without registering them as dependencies.
- **`onMount`** — runs a function once when created (no tracking).

All are exported from `ignajs`. None require any setup.

---

## `effect(fn)`

Runs `fn` immediately, tracks the signals it reads, and re-runs it whenever any of them change. `fn` may return a **cleanup function**, which runs before the next re-execution and again on dispose.

```typescript
effect(fn: () => void | (() => void)): () => void
```

**Returns:** a stop function. Call it to dispose the effect.

If `fn` throws, the effect is disposed (`flags = None`), its dependencies are removed, and the error is logged with `console.error('[ignajs] error in', where, err)`. A dead effect does **not** re-run on subsequent signal changes.

### Basic usage

```js
const count = signal(0);

const stop = effect(() => {
  console.log(`count: ${count()}`);
});
```

Every time `count` changes, the effect re-runs synchronously. The signal read inside `fn` is the only dependency.

### Cleanup

The cleanup runs **before** the next re-execution (so you can undo the previous run) and **when the effect is stopped**.

```js
const stop = effect(() => {
  const id = setInterval(() => console.log("tick"), 1000);
  return () => clearInterval(id);
});

// later
stop(); // cleanup runs: interval cleared
```

If you never return a cleanup, the effect has nothing to undo on re-run. Return one for timers, sockets, subscriptions, or any resource that needs explicit release.

### Reacting only to changes

There is no separate watcher helper; use `effect` with a previous-value guard:

```js
let prev;
const stop = effect(() => {
  const value = count();
  if (Object.is(prev, value)) return;
  const old = prev;
  prev = value;
  if (old !== undefined) console.log(`${old} → ${value}`);
});
```

`count` starts at 0, so the initial run stores `prev = 0` without calling the callback. The next distinct write logs the transition.

### Stop

```js
const stop = effect(() => { /* reactive reads go here */ });

// later
stop();
```

Effects created **inside a component** are automatically bound to that component's scope and disposed on unmount. Effects created **outside any scope** (module top-level, `setTimeout`, event handler) live until you stop them.

---

## `effectScope(fn)`

Runs `fn` inside a fresh scope. Every effect created synchronously inside `fn` belongs to that scope, and the returned disposer stops them all (running their cleanups).

```typescript
effectScope(fn: () => void): () => void
```

**Returns:** a scope disposer. The return value of `fn` is discarded — use a closure if you need it outside.

### Example

```js
import { effect, effectScope, signal } from "ignajs";

const s = signal(0);
const dispose = effectScope(() => {
  effect(() => console.log("a", s()));
  effect(() => console.log("b", s()));
});

s(1);       // both effects run
dispose();  // both effects stop
s(2);       // nothing runs
```

### Detached state that survives parent re-renders

Components render inside their own scope. When a parent re-renders or navigates, everything a child created inside its render is disposed. If nested state must outlive the parent's render, create that state once in an `effectScope` and dispose it explicitly when the owner goes away:

```js
import { effect, effectScope, h } from "ignajs";

const createNestedState = () => {
  const count = signal(0);
  const stop = effectScope(() => {
    effect(() => console.log(count()));
  });
  return { count, dispose: stop };
};

const state = createNestedState(); // owned outside the parent render
const Child = () => h("span", {}, () => `count: ${state.count()}`);
```

`h()` and `mount()` already wrap component renders in a scope and attach the disposer to the returned node; `unmount(node)` triggers it. Call `effectScope` yourself only when you need a lifetime independent of the DOM tree.

### Errors

If `fn` throws inside `effectScope`, the scope is disposed (child effects are stopped) and the error is rethrown to the caller.

---

## `untrack(fn)`

Runs `fn` and prevents any signal reads inside it from registering as dependencies of the current effect.

```typescript
untrack<T>(fn: () => T): T
```

**Returns:** whatever `fn` returns.

```js
const a = signal(0);
const b = signal(0);

effect(() => {
  console.log("a:", a(), "b (untracked):", untrack(() => b()));
});
```

Changing `a` re-runs the effect. Changing `b` does **not**, because `b` was read inside `untrack`.

### When you need it

- Reading configuration, feature flags, or other "static" values that happen to live in signals.
- Logging from inside an effect without adding the logged signal as a dependency.
- Calling a function that reads signals but whose reactivity you don't want to inherit.

If you're never inside an effect or computed, `untrack` is a no-op. Don't sprinkle it defensively — it hides intent.

---

## `onMount(fn)`

Runs `fn` once when the effect is created, without tracking any reads. `fn` may return a cleanup that runs on parent unmount. Returns the effect disposer.

```typescript
onMount(fn: () => void | (() => void)): () => void
```

**Returns:** a stop function (rarely needed — the parent unmount handles cleanup).

Use it to initialize external libraries (charts, maps, editors) whose lifecycle is tied to the component:

```js noeval
import { onMount } from 'ignajs';

onMount(() => {
  const chart = new Chart(el, config);
  return () => chart.destroy(); // cleanup on unmount
});
```

Inside a component, `onMount` is automatically tied to the component's scope. Outside a component, the effect lives until you call the returned stop.

---

## How they fit together

| Primitive | Purpose | Returns |
| :--- | :--- | :--- |
| `effect` | Run a reactive function | Stop function |
| `effectScope` | Group effects under one disposer | Scope disposer |
| `untrack` | Read without subscribing | `fn`'s return value |
| `onMount` | Run once on mount, no tracking | Stop function |

- `effect` tracks reads and re-runs on change. Return a cleanup to release resources.
- `effectScope` groups effects so one call stops them all; useful for detached state that must survive parent re-renders.
- `untrack` reads a signal without subscribing. Use it deliberately, not defensively.
- `onMount` runs once when created. Use it for external libraries with a teardown.
- Effects created inside a component are disposed automatically on unmount. Effects created outside are your responsibility.
- Errors in effects and components are logged with `console.error` and the failing effect/component is disposed.
