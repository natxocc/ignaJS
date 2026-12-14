# Installation & Setup

SigPro is designed to be drop-in ready. Whether you are building a complex application with a bundler or a simple reactive widget in a single HTML file, SigPro scales with your needs.

## 1. Installation

Choose the method that best fits your workflow:

<div class="tabs">
<input type="radio" id="install-npm" name="install-method" checked />
<input type="radio" id="install-cdn" name="install-method" />
<div class="tab-radios"><label for="install-npm">npm / bun</label><label for="install-cdn">CDN</label></div>
<div class="tab-panels">
<div class="tab-panel" data-tab="install-npm">

```bash
npm install sigpro
# or
bun add sigpro
```

</div>
<div class="tab-panel" data-tab="install-cdn">

```html
<script type="module">
  import { signal, h, mount } from "https://cdn.jsdelivr.net/npm/sigpro/+esm";

  const count = signal(0);
  mount(() => h("h1", {}, () => `Count: ${count()}`), "#app");
</script>
```

</div>
</div>
</div>

---

## 2. Quick Start Examples

SigPro uses **lowercase** Tag Helpers (e.g., `div`, `button`) to keep the syntax close to raw HTML, while still being pure JavaScript functions. They are installed as globals on `window` when you call `exposeTags()` once at startup — details and the complete list: [Tag Helpers](api/tags.md). If you prefer to avoid globals, use the `h()` primitive directly: `h('div', { ... }, ...)`.

<div class="tabs">
<input type="radio" id="quick-esm" name="quick-tabs" checked />
<input type="radio" id="quick-cdn" name="quick-tabs" />
<div class="tab-radios"><label for="quick-esm">ESM project</label><label for="quick-cdn">Single HTML file</label></div>
<div class="tab-panels">
<div class="tab-panel" data-tab="quick-esm">

```javascript
// App.js
import { signal, mount } from "sigpro";
import { exposeTags } from "sigpro/tags";

exposeTags();   // installs div, h1, button, ... as globals

const App = () => {
  const count = signal(0);
  return div({ class: "card p-4" }, [
    h1(() => `Count is: ${count()}`),
    button(
      { class: "btn btn-primary", onclick: () => count(count() + 1) },
      "Increment",
    ),
  ]);
};

mount(App, "#app");
```

</div>
<div class="tab-panel" data-tab="quick-cdn">

```html
<!DOCTYPE html>
<html lang="en">
  <body>
    <div id="app"></div>

    <script type="module">
      import { signal, mount } from "https://esm.sh/sigpro";
      import { exposeTags } from "https://esm.sh/sigpro/tags";

      exposeTags();

      const name = signal("Developer");

      const App = () =>
        section({ class: "container" }, [
          h2(() => `Welcome, ${name()}`),
          input({
            type: "text",
            value: () => name(),
            oninput: (e) => name(e.target.value),
            placeholder: "Type your name...",
          }),
        ]);

      mount(App, "#app");
    </script>
  </body>
</html>
```

</div>
</div>
</div>

> **No build step required.** SigPro ships as plain ES Modules. You can import it from a CDN with no bundler at all, or run it through Vite/esbuild/whatever you already use. Only add a build step if you want minification and tree-shaking for production.

---

## 3. Why no build step?

Because SigPro uses **native ES Modules** and standard JavaScript functions to generate the DOM, you don't actually _need_ a compiler like Babel or a transformer for JSX.

- **Development:** Just save and refresh. Pure JS, no "transpilation" required.
- **Performance:** Extremely lightweight. Use any modern bundler (Vite, esbuild) only when you are ready to minify and tree-shake for production.

## 4. Key Advantages

- **Extreme Performance**: No Virtual DOM reconciliation. SigPro updates the specific node or attribute instantly when a signal changes.
- **Fine-Grained Reactivity**: State changes only trigger updates where the data is actually used, not on the entire component.
- **Lazy Computed**: `computed()` recomputes on read and only when dependencies actually changed. No wasted work.
- **Native Web Standards**: Everything is a standard JS function. No custom template syntax to learn.
- **Zero Magic**: No hidden compilers, no overloaded operators. What you write is what runs in the browser.
- **Globals Optional**: Tag helpers become globals when you call `exposeTags()`. If you prefer no globals, use `h('div', ...)` directly. You choose.

---

## 5. Summary

SigPro isn't just another framework; it's a bridge to the native web. By using standard ES Modules and functional DOM generation, you get the benefits of a modern reactive library with the weight of a utility script.

**Because, in the end... why fight the web when we can embrace it?**