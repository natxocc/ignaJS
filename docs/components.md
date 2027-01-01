# Building Components

A ignaJS component is a plain function that returns `Node | Node[] | null`. No classes, no registration, no compiler — composition is just JavaScript. If a function can return nodes, it is a component.

## 1. The Basics

```javascript
import { h } from 'ignajs';

const Badge = (props, children) => h('span', { class: 'badge' }, children);

Badge({}, ['new']); // → <span class="badge">new</span>
```

Use a component wherever you would use `h()`:

```javascript
// Direct call — it is just a function
const node = Badge({}, ['new']);

// As an h() tag — the component runs inside an effect scope tied to its output,
// so unmount() cleans it up like any other ignaJS node
h(Badge, {}, 'new');
```

## 2. Props

Destructure what you need; everything else is ignored:

```javascript
const Card = ({ title }) => section({ class: 'card' }, [h2({}, title)]);

Card({ title: 'Hello' }); // → <section class="card"><h2>Hello</h2></section>
```

Prop values can be functions. Used inside the component as children or attribute values, they are reactive like any other ignaJS child:

```javascript
const Label = ({ text }) => span({}, [text]);

Label({ text: () => `Count: ${count()}` }); // re-renders when count changes
```

## 3. Children

Used as an `h()` tag, a component receives `(props, children)` — the array of remaining arguments:

```javascript
const List = (props, children) => ul({}, children);

h(List, {}, li({}, 'a'), li({}, 'b')); // → <ul><li>a</li><li>b</li></ul>
```

Children can be static nodes or reactive child functions — the same rules as any `h()` call apply (see [h](api/h.md)).

## 4. Named Content

Framework "slots" are unnecessary here: pass an object of functions as props and destructure it inside the component. This is the whole pattern:

```javascript
const Card = ({ header, footer }) => section({ class: 'card' }, [
  header?.(),
  p({}, 'Body goes here'),
  footer?.()
]);

Card({
  header: () => h1({}, 'Title'),
  footer: () => button({ onclick: save }, 'Save')
});
```

Optional content is simply an absent key — guard with `?.()` as above.

## 5. State & Reactivity

- **Per-instance state**: signals created inside the component body. Used as an `h()` tag, the body runs once per mount, so each instance gets its own state:

```javascript
import { signal } from 'ignajs';

const Counter = () => {
  const count = signal(0); // this instance's state
  return div({ class: 'counter' }, [
    p(() => `Count: ${count()}`),
    button({ onclick: () => count(count() + 1) }, '+1')
  ]);
};
```

- **Shared state**: module-level signals (see [Global Store](api/global.md)).
- **Persisted state**: read `localStorage` once into a `signal` and write it back in an `effect`.

## 6. Rules of Thumb

- Keep components pure functions of their inputs; put state in signals, not in closures that outlive the mount.
- Conditionals are reactive child functions: `() => user.loggedIn() ? Welcome() : Login()`.
- Lists are `.map()` to arrays. For large reordering lists with DOM state (inputs, focus), keyed reconciliation is not in the core — use a userland helper (see [h → Reactive Children](api/h.md)).
- Never call plain `.remove()` on ignaJS-rendered nodes — use `unmount()` so effects and listeners are cleaned up (see [unmount](api/unmount.md)).
