# Router: `router( )`

`ignajs/router` is a small predicate-based router over the browser History API. Each route supplies a `when(path)` predicate and a component; the first matching predicate wins and its component renders in a hook node.

```javascript noeval
import { router, currentPath } from "ignajs/router";
import { h, mount } from "ignajs";

const App = router([
  { when: p => p === "/", component: Home },
  { when: p => p.startsWith("/settings/"), component: Settings },
  { when: () => true, component: NotFound }, // fallback, last
]);

mount(App, "#app");
```

## Route definitions

```ts
interface RouteDefinition {
  when: (path: string) => boolean;
  component: ((props: { path: string }) => Node | Node[] | null) | Node;
}
```

- **`when(path)`** receives the current **pathname** (query and hash stripped). Return `true` to match.
- **First match wins** — routes are tested in array order. Put exact routes before broad prefixes and the fallback (`when: () => true`) last.
- **`component`** receives `{ path }` as props and runs in its own `effectScope`, just like any `h()` component. Parse segments yourself when needed:

```javascript noeval
const Settings = ({ path }) => {
  const option = path.split("/")[2] ?? "perfil";
  return h("div", {}, option);
};

const routes = router([
  { when: p => p === "/settings" || p.startsWith("/settings/"), component: Settings },
  { when: () => true, component: () => h("p", {}, "Not found") },
]);
```

- The component may also be a ready-made `Node`.

## `router()` hook node

`router(routes)` returns a `<div class="router-hook">` element. Mount it directly, use it inside `h()`, or nest routers in the same tree. All routers share the single `popstate` listener and the `currentPath` signal.

```javascript noeval
const App = router([
  { when: p => p === "/login", component: LoginPage },
  { when: () => true, component: () => h("div", {}, protectedShell()) },
]);
```

## Navigation

### `router.to(path)`

```javascript noeval
router.to("/about");
router.to("/users?page=2");
```

`router.to` calls `history.pushState`, then updates `currentPath`. It does not reload the page. A leading `/` is added when missing.

### `currentPath`

```javascript noeval
import { currentPath } from "ignajs/router";

const query = new URLSearchParams(currentPath().split("?")[1] ?? "");
```

`currentPath` is a signal containing `location.pathname + location.search`. Read it in effects, reactive props or function children to react to navigation.

## Query strings

Route matching only depends on the pathname. `currentPath` keeps the query string, so a query-only navigation (`/users?page=2` → `/users?page=3`) does **not** dispose or re-create the route component. Read the query reactively from `currentPath()` inside the page when you need it.

```javascript noeval
const Page = ({ path }) => {
  const page = () => Number(new URLSearchParams(currentPath().split("?")[1] ?? "").get("page") ?? 1);
  return h("div", {}, () => `page ${page()}`);
};
```

## Route changes and state

Every pathname change re-renders the matched component from scratch: the previous component's scope is disposed (effects stop, listeners are removed) and a new instance is created. Local state inside the route component is lost; keep shared state in module-level signals or a store.

If nested state must survive parent re-renders, create it once in an `effectScope` and dispose it yourself:

```javascript noeval
import { effect, effectScope, h } from "ignajs";

const keep = effectScope(() => {
  // effects created here stay alive until keep() is called
});
```

## Server setup (history mode)

The router only uses history mode (`/about`, no `#`). Configure the server to serve `index.html` for unknown paths so deep links and reloads work:

- nginx: `try_files $uri $uri/ /index.html;`
- Vite dev server handles SPA fallback automatically.
- Bun/Node servers: return `index.html` for non-file, non-API GET requests.

## Before navigation

The browser does not provide a router-level guard hook. Check auth reactively and navigate when needed:

```javascript noeval
import { computed, effect } from "ignajs";
import { router } from "ignajs/router";

const signedIn = computed(() => Boolean(user()));
effect(() => {
  if (!signedIn()) router.to("/login");
});
```

## API summary

| Export | Purpose |
| :--- | :--- |
| `router(routes)` | Returns the hook node to mount. Attaches `router.to`. |
| `router.to(path)` | `history.pushState` + updates `currentPath`. |
| `currentPath` | Signal: current `pathname + search`. |
| `RouteDefinition` | Type for `{ when, component }`. |
| `RouterStatic` | Type of the `router` function. |
