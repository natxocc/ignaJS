# Signals & Computed

ignaJS's reactivity is built on **two explicit primitives**: `signal()` for writable state and `computed()` for derived state. For complex nested objects you **compose signals** — no proxies, no magic.

## Function signatures

```typescript
signal<T>(initialValue: T): Signal<T>
computed<T>(getter: (oldValue?: T) => T): () => T

interface Signal<T> {
  (): T;
  (value: T): void;
}
```

| Function | Purpose |
| :--- | :--- |
| **`signal(v)`** | Writable state. |
| **`computed(fn)`** | Read-only derived value. Lazy. |

> **No updater functions.** Signals accept a plain value, not a `(prev) => next` callback. To update based on the previous value, read first, then write: `list([...list(), newItem])`. This is deliberate — the setter has zero dispatch overhead and stays predictable.

---

## Usage patterns

### 1. Simple state — `signal(value)`

Creates a writable signal. Returns a function that is both **getter** and **setter**.

```javascript noeval
const count = signal(0);

const App = () => div({ class: "example" }, [
  p({}, () => `Count: ${count()}`),
  button({ onclick: () => count(count() + 1) }, "+1")
]);

mount(App, '#app');
```

### 2. Computed (derived) state — `computed(fn)`

Creates a **lazy** read-only value. It recomputes on read and only when its dependencies actually changed. If nothing downstream depends on it, nothing runs. On re-evaluation the getter receives the previous value as 1st argument.

```javascript noeval
const price = signal(100);
const tax = signal(0.21);
const total = computed(() => price() * (1 + tax()));

const App = () => div({}, [
  p({}, () => `Price: €${price()}`),
  p({}, () => `Tax rate: ${tax() * 100}%`),
  p({}, () => `Total: €${total().toFixed(2)}`),
  button({ onclick: () => price(price() + 10) }, "+€10"),
  button({ onclick: () => price(price() - 10) }, "-€10")
]);

mount(App, '#app');
```

`computed` is **not** a signal. It's a read-only getter with no setter. If you need to write, write to the underlying signals.

---

## Updating based on the previous value

Signals do not accept updater callbacks. To update based on the current value, **read it, compute the next value, then write it**:

```javascript noeval
const list = signal(["A", "B"]);

const App = () => div({}, [
  ul({}, () => list().map(item => li({}, item))),
  button({ onclick: () => list([...list(), "C"]) }, "Add C")
]);

mount(App, '#app');
```

For an increment, the pattern is the same: `count(count() + 1)`. A signal write is synchronous and effects flush synchronously, so reading the current value right before writing is safe and always reflects the latest state.

---

## Composing signals for complex state

For nested objects, **compose signals** instead of using magic proxies. This gives you explicit control over reactivity and memory.

### 1. Simple object

```javascript noeval
const count = signal(0);
const name = signal("Juan");

// Optional: a derived combined value
const state = computed(() => ({ count: count(), name: name() }));

const App = () => div({}, [
  p({}, () => `Count: ${count()}, Name: ${name()}`),
  button({ onclick: () => count(count() + 1) }, "Increment count"),
  button({ onclick: () => name(name() === "Juan" ? "Ana" : "Juan") }, "Toggle name")
]);

mount(App, '#app');
```

### 2. Deeply nested state

```javascript noeval
const profileName = signal("Juan");
const profileCity = signal("Madrid");
const profileZip  = signal("28001");

const fullAddress = computed(() => `${profileCity()}, ${profileZip()}`);

const App = () => div({}, [
  p({}, () => `Name: ${profileName()}`),
  p({}, () => `City: ${profileCity()}`),
  p({}, () => `Full address: ${fullAddress()}`),
  button({ onclick: () => profileCity("Barcelona") }, "Change to Barcelona")
]);

mount(App, '#app');
```

### 3. Arrays

```javascript noeval
const todos = signal([
  { id: 1, text: "Learn ignaJS", done: false },
  { id: 2, text: "Build an app",  done: false }
]);

const todoCount = computed(() => todos().length);

const App = () => div({}, [
  ul({}, () => todos().map(todo => li({}, todo.text + (todo.done ? " ✓" : "")))),
  button({
    onclick: () => todos([...todos(), { id: Date.now(), text: "New todo", done: false }])
  }, "Add todo"),
  button({
    onclick: () => {
      const updated = [...todos()];
      updated[0] = { ...updated[0], done: !updated[0].done };
      todos(updated);
    }
  }, "Toggle first todo")
]);

mount(App, '#app');
```

### 4. Complete form example

```javascript noeval
const email = signal("");
const password = signal("");
const isValid = computed(() => email().includes("@") && password().length > 6);

const App = () => div({}, [
  input({
    type: "email",
    placeholder: "Email",
    value: () => email(),
    oninput: e => email(e.target.value)
  }),
  input({
    type: "password",
    placeholder: "Password",
    value: () => password(),
    oninput: e => password(e.target.value)
  }),
  p({}, () => `Form valid: ${isValid() ? "Yes" : "No"}`)
]);

mount(App, '#app');
```

Note the **explicit two-way wiring**: `value: () => email()` for the forward direction, `oninput: e => email(e.target.value)` for the reverse. ignaJS does not auto-bind. This is deliberate.

---

## Best practices for complex state

### ✅ DO: Compose signals explicitly

```javascript noeval
// Clear, predictable, memory-safe
const user = {
  name: signal("Juan"),
  email: signal("juan@example.com"),
  preferences: {
    theme: signal("dark"),
    notifications: signal(true)
  }
};

// Derived values from composition
const userDisplay = computed(() => `${user.name()} <${user.email()}>`);
```

### ✅ DO: Create store patterns

```javascript noeval
const createUserStore = () => {
  const name = signal("");
  const email = signal("");

  const isValid = computed(() => name().length > 0 && email().includes("@"));

  const actions = {
    setName:  (value) => name(value),
    setEmail: (value) => email(value),
    reset: () => { name(""); email(""); }
  };

  return { name, email, isValid, ...actions };
};

const userStore = createUserStore();
```

### ✅ DO: Destructure the composed object, not the signal's return value

Because a signal **is** a function, destructuring a plain object that holds signals works fine:

```javascript noeval
const { name, email } = user;   // name and email are still signals (functions)
name();                          // ✅ reactive read
name("Ana");                     // ✅ write
```

What you must **not** do is store a signal's *result* and expect it to stay reactive:

```javascript noeval
const n = user.name();   // ❌ `n` is a snapshot, not a signal
```

Rule: keep the signal reference. Call it only when you want the current value.

### ❌ DON'T: Try to wrap objects with a single signal

```javascript noeval
// Wrong — nested property changes are invisible to the reactive system
const user = signal({ name: "Juan", email: "..." });
user().name = "Ana"; // ❌ Not reactive

// Correct — each property gets its own signal
const userName  = signal("Juan");
const userEmail = signal("...");
```

### ❌ DON'T: Mutate in place

```javascript noeval
// ❌ Mutating the object returned by the signal is invisible to the runtime
user().name = "Ana";
todos().push(newTodo);

// ✅ Replace the reference — this is what triggers reactivity
user({ ...user(), name: "Ana" });
todos([...todos(), newTodo]);
```

---

## Cleanup

Effects and computations created during a component's render are disposed automatically when the component is unmounted. If you create an effect **outside** a component (in a module, in a `setTimeout`, in an event handler), you own its lifecycle:

```javascript noeval
const name = signal("Juan");

// Inside a component — auto-cleanup on unmount
const App = () => {
  effect(() => console.log("Name:", name()));
  return div({}, "...");
};

// Outside — must be stopped manually
const stop = effect(() => console.log("Name:", name()));
// later:
stop();
```

For **external resources** (`setInterval`, WebSocket, third-party libs), return a cleanup from the effect:

```javascript noeval
effect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
});
```

---

## Complete example

```javascript noeval
// All state as explicit signals
const sidebarOpen   = signal(true);
const userName      = signal("");
const userEmail     = signal("");
const notifications = signal(true);
const language      = signal("es");

// Computed
const isLoggedIn = computed(() => !!userName() && !!userEmail());

// Actions as plain functions
const login = (name, email) => {
  userName(name);
  userEmail(email);
};

const logout = () => {
  userName("");
  userEmail("");
  notifications(true);
};

const LoginForm = () => div({}, [
  input({ placeholder: "Name",  value: () => userName(),  oninput: e => userName(e.target.value) }),
  input({ placeholder: "Email", value: () => userEmail(), oninput: e => userEmail(e.target.value) }),
  button({ onclick: () => login(userName(), userEmail()) }, "Login")
]);

const UserProfile = () => div({}, [
  h2({}, () => `Welcome ${userName()}`),
  p({}, () => `Email: ${userEmail()}`),
  p({}, () => `Notifications: ${notifications() ? "ON" : "OFF"}`),
  p({}, () => `Language: ${language()}`),
  button({ onclick: () => notifications(!notifications()) }, "Toggle Notifications"),
  button({ onclick: logout }, "Logout")
]);

const App = () => div({ class: "complete-example" }, [
  // Reactive conditional — no `when()` primitive needed
  () => isLoggedIn() ? UserProfile() : LoginForm()
]);

mount(App, '#app');
```

---

## Summary

With **two primitives** — `signal` and `computed`:

- ✅ **Explicit** — you know exactly what's reactive.
- ✅ **Memory safe** — no hidden proxies, no WeakMap caches.
- ✅ **Lazy computed** — recomputation is verified against dirty state.
- ✅ **Predictable** — no argument-type dispatch, no overloaded `$()`.
- ✅ **Debuggable** — clear data flow.

Complex state is built by **composing signals**, not by wrapping objects. This gives you the same power as reactive proxies with better control and fewer surprises.

Signals are plain getter/setters. There is **no updater callback** — always read the current value, compute the next one, and write it back. This is one extra character in the common case (`count(count() + 1)`) and avoids a whole category of bugs around stale closures and accidental function values.
