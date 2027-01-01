# Simple Examples

The same four classic examples, written idiomatically in each framework: Vue 3 (`<script setup>`), React (hooks), Svelte 5 (runes), and ignaJS. No straw men — every snippet is the shortest idiomatic form we could write for its framework.

**Equal conditions.** Every block shows the complete code needed to run that version: imports, component, and entry point (`main.js`). Two framework-specific notes:

- Svelte 5 runes (`$state`, `$derived`) are compiler globals — Svelte blocks legitimately need zero imports.
- ignaJS blocks **run live on this page**. They mount into a demo container (in your app that line would be `mount(App, '#app')`) and use the global tag helpers installed by `import 'ignajs/tags';`.

## Counter

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './Counter.vue'

createApp(App).mount('#app')

<!-- Counter.vue -->
<script setup>
import { ref } from 'vue'
const count = ref(0)
</script>

<template>
  <button @click="count++">{{ count }}</button>
</template>
```

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './Counter';

createRoot(document.querySelector('#app')).render(<App />);

// Counter.jsx
import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

```svelte
<!-- main.js -->
import App from './Counter.svelte';

new App({ target: document.querySelector('#app') });

<!-- Counter.svelte -->
<script>
  let count = $state(0);
</script>

<button onclick={() => count++}>{count}</button>
```

<div id="demo-cmp-counter"></div>

```javascript label=ignaJS
// main.js
import { signal } from 'ignajs';

const count = signal(0);
const App = () => button({ onclick: () => count(count() + 1) }, () => String(count()));

mount(App, '#demo-cmp-counter');
```

## Conditional Rendering

Show and hide a paragraph on click. Vue uses `v-if`, React re-renders conditionally, Svelte uses `{#if}` blocks — ignaJS is just a JavaScript ternary inside a reactive child.

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './Toggle.vue'

createApp(App).mount('#app')

<!-- Toggle.vue -->
<script setup>
import { ref } from 'vue'
const open = ref(false)
</script>

<template>
  <button @click="open = !open">{{ open ? 'Hide' : 'Show' }}</button>
  <p v-if="open">Now you see me.</p>
</template>
```

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './Toggle';

createRoot(document.querySelector('#app')).render(<App />);

// Toggle.jsx
import { useState } from 'react';

export default function Toggle() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</button>
      {open && <p>Now you see me.</p>}
    </>
  );
}
```

```svelte
<!-- main.js -->
import App from './Toggle.svelte';

new App({ target: document.querySelector('#app') });

<!-- Toggle.svelte -->
<script>
  let open = $state(false);
</script>

<button onclick={() => open = !open}>{open ? 'Hide' : 'Show'}</button>
{#if open}<p>Now you see me.</p>{/if}
```

<div id="demo-cmp-toggle"></div>

```javascript label=ignaJS
// main.js
import { signal } from 'ignajs';

const open = signal(false);
const App = () => div(
  button({ onclick: () => open(!open()) }, () => open() ? 'Hide' : 'Show'),
  () => open() ? p('Now you see me.') : null,
);

mount(App, '#demo-cmp-toggle');
```

## List Rendering

Render an array as a list. Every framework has a loop construct for this (`v-for`, `.map()` + `key`, `{#each}`); ignaJS is a plain `.map()` — no key syntax, the runtime tracks the nodes for you. All four versions render the same static array; none of them needs state imports here.

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './NameList.vue'

createApp(App).mount('#app')

<!-- NameList.vue -->
<template>
  <ul>
    <li v-for="name in ['Ada', 'Grace', 'Linus']" :key="name">{{ name }}</li>
  </ul>
</template>
```

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './NameList';

createRoot(document.querySelector('#app')).render(<App />);

// NameList.jsx
const names = ['Ada', 'Grace', 'Linus'];

export default function NameList() {
  return (
    <ul>
      {names.map(name => <li key={name}>{name}</li>)}
    </ul>
  );
}
```

```svelte
<!-- main.js -->
import App from './NameList.svelte';

new App({ target: document.querySelector('#app') });

<!-- NameList.svelte -->
<script>
  const names = ['Ada', 'Grace', 'Linus'];
</script>

<ul>
  {#each names as name (name)}
    <li>{name}</li>
  {/each}
</ul>
```

<div id="demo-cmp-list"></div>

```javascript label=ignaJS
// main.js
const names = ['Ada', 'Grace', 'Linus'];
const App = () => ul(names.map(name => li(name)));

mount(App, '#demo-cmp-list');
```

## Two-Way Binding

Bind a text input to state. Vue has `v-model`, Svelte has `bind:value`, React needs the controlled-input ritual (`value` + `onChange`). ignaJS wires the same two directions explicitly: a reactive `value` prop and an `oninput` handler. Here all four versions need real state, so each shows its state import (Svelte needs none).

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './Greeter.vue'

createApp(App).mount('#app')

<!-- Greeter.vue -->
<script setup>
import { ref } from 'vue'
const name = ref('')
</script>

<template>
  <input v-model="name" type="text" placeholder="Your name…" />
  <p v-if="name">Hello, {{ name }}!</p>
</template>
```

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './Greeter';

createRoot(document.querySelector('#app')).render(<App />);

// Greeter.jsx
import { useState } from 'react';

export default function Greeter() {
  const [name, setName] = useState('');
  return (
    <>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name…" />
      {name && <p>Hello, {name}!</p>}
    </>
  );
}
```

```svelte
<!-- main.js -->
import App from './Greeter.svelte';

new App({ target: document.querySelector('#app') });

<!-- Greeter.svelte -->
<script>
  let name = $state('');
</script>

<input bind:value={name} type="text" placeholder="Your name…" />
{#if name}<p>Hello, {name}!</p>{/if}
```

<div id="demo-cmp-bind"></div>

```javascript label=ignaJS
// main.js
import { signal } from 'ignajs';

const name = signal('');
const App = () => div(
  input({ type: 'text', placeholder: 'Your name…', value: () => name(), oninput: e => name(e.target.value) }),
  () => name() ? p({}, `Hello, ${name()}!`) : null,
);

mount(App, '#demo-cmp-bind');
```

## Lines of Code

Non-blank lines you write, per example — every column counts the same categories (imports + component + entry point; file-separator comments excluded):

| Example | Vue | React | Svelte | ignaJS |
| :--- | ---: | ---: | ---: | ---: |
| Counter | 10 | 8 | 6 | 4 |
| Conditional rendering | 11 | 13 | 7 | 7 |
| List rendering | 8 | 11 | 10 | 3 |
| Two-way binding | 11 | 13 | 7 | 7 |

Line counts are only part of the story. The ignaJS column is plain JavaScript you can run in a bare `<script type="module">` tag — no compiler, no JSX transform, no single-file-component conventions, no framework CLI. The core library is **5.6 KB brotli** (measured in this repo), and every block on this page executes right here in your browser.

Ready for harder problems? → [Advanced Examples](advanced.md)
