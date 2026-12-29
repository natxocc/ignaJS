# Global State Management: Atomic & Modular

ignaJS leverages the native power and efficiency of **signals** to create robust global stores with **zero complexity**. While other frameworks force you into heavy libraries and rigid boilerplate (Redux, Pinia, or Svelte stores), ignaJS treats "the store" as a simple architectural choice: **defining a signal outside of a component.**

## Modular Organization (Zero Constraints)

You are not restricted to a single `store.js`. You can organize your state by **feature**, **domain**, or **page**. Since a ignaJS store is just a standard JavaScript module exporting signals, you can name your files whatever you like (`auth.js`, `cart.js`, `settings.js`) to keep your logic clean.

### 1. File-Based Stores (`<any-name>.js`)

Creating a dedicated file allows you to export only what you need. This modularity ensures **tree shaking** works perfectly – you never load state that isn't imported.

```javascript
// auth.js
import { signal, computed } from 'ignajs';

// A simple global signal
export const user = signal({ name: "Guest", loggedIn: false });

// A computed global signal that reacts to the 'user' signal
export const welcomeMessage = computed(() => `Welcome back, ${user().name}!`);
```

### 2. Cross-Component Consumption

Once exported, these signals act as a **single source of truth**. ignaJS ensures that if a signal changes in one file, every component importing it across the entire app updates **atomically** without a full re-render.

```javascript
// Profile.js
import 'ignajs/tags';
import { user } from "./auth.js";

const Profile = () => div({}, [
  h2(() => user().name),
  button(
    { onclick: () => user({ name: "John Doe", loggedIn: true }) },
    "Log In"
  )
]);
```

```javascript
// Navbar.js
import { welcomeMessage } from "./auth.js";

const Navbar = () => nav({ class: "navbar" }, [
  span({}, () => welcomeMessage())
]);
```

> The `div`, `h2`, `button`, `nav`, and `span` helpers are available as globals after `import 'ignajs/tags';`.

---

## Why ignaJS Stores Are Superior

| Feature               | ignaJS                          | Redux / Pinia / Svelte          |
| :-------------------- | :------------------------------ | :------------------------------ |
| **Boilerplate**       | **0%** (just a variable)        | High (actions, reducers, stores)|
| **Organization**      | **Unlimited** (any filename)    | Often strictly "store" files    |
| **Learning Curve**    | **Instant**                     | Steep / complex                 |
| **Bundle Size**       | **0KB** (part of core)          | 10KB – 30KB+                    |
| **Reactivity Model**  | Push-pull signals, lazy computed| Varies (diffing, stores, compiler) |

---

## Saving state to localStorage

Persistence is plain JavaScript: read once, then write in an effect.

```javascript
import { signal, effect } from 'ignajs';

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
};

export const cart = signal(read("session-cart", []));
effect(() => {
  try { localStorage.setItem("session-cart", JSON.stringify(cart())); } catch {}
});
```

---

## Summary of Scopes

| Scope           | Definition                                                                   | Behaviour                                          |
| :-------------- | :--------------------------------------------------------------------------- | -------------------------------------------------- |
| **Local**       | Signal defined **inside** a component                                        | Unique to every component instance                 |
| **Module**      | Signal defined **outside** a component (same file)                           | Shared by all instances within that file           |
| **Global**      | Signal defined in a **separate file** and imported                           | Shared across the entire application               |

> Signals are not scoped to components by default. A signal created inside a component body is **re-created on every render**, so if you want state that survives re-renders, define it **outside** the component body — either as a module-level constant or in the enclosing scope. Use `effectScope` when you need a detached lifetime that you dispose yourself.

---

## Complete Example – Todo Store

```javascript
// store/todos.js
import { signal, computed } from 'ignajs';

export const todos = signal([]);
export const filter = signal("all");

export const addTodo = (text) => {
  todos([...todos(), { id: Date.now(), text, done: false }]);
};

export const toggleTodo = (id) => {
  todos(todos().map(t => t.id === id ? { ...t, done: !t.done } : t));
};

export const filteredTodos = computed(() => {
  const all = todos();
  if (filter() === "active") return all.filter(t => !t.done);
  if (filter() === "completed") return all.filter(t => t.done);
  return all;
});
```

```javascript
// components/TodoApp.js
import { mount, signal } from 'ignajs';
import 'ignajs/tags';
import { filteredTodos, addTodo, toggleTodo, filter } from "../store/todos.js";

// Signal local al componente para el texto del input.
// Definida FUERA del cuerpo de render para no recrearla en cada cambio.
const draft = signal("");

const TodoApp = () =>
  div({ class: "todo-app" }, [
    input({
      placeholder: "Add todo...",
      value: () => draft(),
      oninput: (e) => draft(e.target.value),
      onkeydown: (e) => {
        if (e.key === "Enter" && draft().trim()) {
          addTodo(draft().trim());
          draft("");
        }
      }
    }),
    div({ class: "filters" }, [
      button({ onclick: () => filter("all") },       "All"),
      button({ onclick: () => filter("active") },    "Active"),
      button({ onclick: () => filter("completed") }, "Completed")
    ]),
    ul({}, () => filteredTodos().map(todo =>
      li({}, [
        input({
          type: "checkbox",
          checked: () => todo.done,
          onchange: () => toggleTodo(todo.id)
        }),
        span({}, todo.text)
      ])
    ))
  ]);

mount(TodoApp, "#app");
```