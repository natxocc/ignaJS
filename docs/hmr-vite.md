# Vite HMR

Use the built-in Vite plugin to update ignaJS components in development without reloading the page.

```js
// vite.config.js
import { defineConfig } from "vite";
import ignajs from "ignajs/vite";

export default defineConfig({
  plugins: [ignajs()],
});
```

Write components as usual:

```js
import { h, signal } from "ignajs";

export function Counter() {
  const count = signal(0);
  return h("div", {}, [
    h("p", {}, () => `Count: ${count()}`),
    h("button", { onclick: () => count(count() + 1) }, "Increment"),
  ]);
}
```

Edit `Counter.js` and save: the component DOM updates in place. The rest of the page, including module-level stores and the current route, stays mounted.

## What gets hot-updated

- Top-level PascalCase component functions (`export function Page()`, `export const Card = () => ...`), including components called directly or through `h()`.
- Components inside linked workspace sources (for example an aliased UI library), as long as they are served by Vite.
- CSS and static assets use Vite's native HMR.

## Options

```js
export default defineConfig({
  plugins: [
    ignajs({
      include: /\.(js|ts)$/,     // optional: only transform matching files
      exclude: /\/fixtures\//,   // optional: files to skip
    }),
  ],
});
```

`include` and `exclude` accept a `RegExp` or a `(id) => boolean` function. By default the plugin transforms JS/TS source modules served by Vite, skipping `node_modules`, Vite internals, and ignaJS/ignaUI/dare `dist` entries; when `include` is set, only matching files are transformed.

## Limitations

- Component-local `signal()` state is recreated when that component updates. Keep shared state in module-level stores to preserve it.
- Components exported with `export default function Page() {}` are not wrapped; use a named PascalCase export (`export function Page() {}` or `export const Page = () => ...`).
- Updates to modules without components (stores, config, entry files) are handled by Vite's default propagation and may trigger a full reload.
- The plugin only runs during `vite dev` (`apply: "serve"`). Production builds contain no HMR runtime.
