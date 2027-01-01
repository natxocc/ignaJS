# Advanced Examples

Three harder examples, same rules as the [Simple Examples](simple.md) page: each framework is shown in its current idiomatic form — Vue 3 (`<script setup>`), React (hooks), Svelte 5 (runes). Every block shows the complete code needed to run that version (imports + component + entry point); ignaJS blocks are plain JavaScript and **run live on this page**.

## Todo App

Add, toggle, remove, and filter a list of todos. This is the classic benchmark app — every framework solves it with the same shape: state, derived state, a loop over the visible items.

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './Todo.vue'

createApp(App).mount('#app')

<!-- Todo.vue -->
<script setup>
import { ref, computed } from 'vue'

const text = ref('')
const todos = ref([])
const filter = ref('all')

const add = () => {
  if (!text.value.trim()) return
  todos.value.push({ id: Date.now(), title: text.value.trim(), done: false })
  text.value = ''
}
const toggle = todo => todos.value = todos.value.map(t => t === todo ? { ...t, done: !t.done } : t)
const remove = todo => todos.value = todos.value.filter(t => t !== todo)

const visible = computed(() =>
  filter.value === 'all' ? todos.value :
  filter.value === 'active' ? todos.value.filter(t => !t.done) :
  todos.value.filter(t => t.done)
)
</script>

<template>
  <form @submit.prevent="add">
    <input v-model="text" placeholder="What needs doing?" />
    <button type="submit">Add</button>
  </form>

  <ul>
    <li v-for="todo in visible" :key="todo.id">
      <label><input type="checkbox" v-model="todo.done" /> {{ todo.title }}</label>
      <button @click="remove(todo)">✕</button>
    </li>
  </ul>

  <footer>
    <button @click="filter = 'all'">All</button>
    <button @click="filter = 'active'">Active</button>
    <button @click="filter = 'done'">Done</button>
    {{ todos.filter(t => !t.done).length }} left
  </footer>
</template>
```

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './Todo';

createRoot(document.querySelector('#app')).render(<App />);

// Todo.jsx
import { useState } from 'react';

export default function TodoApp() {
  const [text, setText] = useState('');
  const [todos, setTodos] = useState([]);
  const [filter, setFilter] = useState('all');

  const add = e => {
    e.preventDefault();
    if (!text.trim()) return;
    setTodos([...todos, { id: Date.now(), title: text.trim(), done: false }]);
    setText('');
  };
  const toggle = id => setTodos(todos.map(t => t.id === id ? { ...t, done: !t.done } : t));
  const remove = id => setTodos(todos.filter(t => t.id !== id));

  const visible = todos.filter(t =>
    filter === 'all' ? true : filter === 'active' ? !t.done : t.done
  );

  return (
    <>
      <form onSubmit={add}>
        <input value={text} onChange={e => setText(e.target.value)} placeholder="What needs doing?" />
        <button type="submit">Add</button>
      </form>
      <ul>
        {visible.map(t => (
          <li key={t.id}>
            <label><input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} /> {t.title}</label>
            <button onClick={() => remove(t.id)}>✕</button>
          </li>
        ))}
      </ul>
      <footer>
        {['all', 'active', 'done'].map(f => (
          <button key={f} onClick={() => setFilter(f)}>{f}</button>
        ))}
        {todos.filter(t => !t.done).length} left
      </footer>
    </>
  );
}
```

```svelte
<!-- main.js -->
import App from './Todo.svelte';

new App({ target: document.querySelector('#app') });

<!-- Todo.svelte -->
<script>
  let text = $state('');
  let todos = $state([]);
  let filter = $state('all');

  function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    todos = [...todos, { id: Date.now(), title: text.trim(), done: false }];
    text = '';
  }
  const toggle = id => todos = todos.map(t => t.id === id ? { ...t, done: !t.done } : t);
  const remove = id => todos = todos.filter(t => t.id !== id);

  const visible = $derived(
    filter === 'all' ? todos :
    filter === 'active' ? todos.filter(t => !t.done) :
    todos.filter(t => t.done)
  );
</script>

<form onsubmit={add}>
  <input bind:value={text} placeholder="What needs doing?" />
  <button type="submit">Add</button>
</form>

<ul>
  {#each visible as todo (todo.id)}
    <li>
      <label><input type="checkbox" checked={todo.done} onchange={() => toggle(todo.id)} /> {todo.title}</label>
      <button onclick={() => remove(todo.id)}>✕</button>
    </li>
  {/each}
</ul>

<footer>
  <button onclick={() => filter = 'all'}>All</button>
  <button onclick={() => filter = 'active'}>Active</button>
  <button onclick={() => filter = 'done'}>Done</button>
  {todos.filter(t => !t.done).length} left
</footer>
```

<div id="demo-cmp-todo"></div>

```javascript label=ignaJS
// main.js
import { signal, computed } from 'ignajs';

const text = signal('');
const todos = signal([]);
const filter = signal('all');

const add = e => {
  e.preventDefault();
  if (!text().trim()) return;
  todos([...todos(), { id: Date.now(), title: text().trim(), done: false }]);
  text('');
};
const toggle = id => todos(todos().map(t => t.id === id ? { ...t, done: !t.done } : t));
const remove = id => todos(todos().filter(t => t.id !== id));

const visible = computed(() =>
  filter() === 'all' ? todos() :
  filter() === 'active' ? todos().filter(t => !t.done) :
  todos().filter(t => t.done),
);

const App = () => div(
  form({ onsubmit: add },
    input({ type: 'text', placeholder: 'What needs doing?', value: () => text(), oninput: e => text(e.target.value) }),
    button({ type: 'submit' }, 'Add'),
  ),
  ul(() => visible().map(t => li(
    label(input({ type: 'checkbox', checked: () => t.done, onchange: () => toggle(t.id) }), ` ${t.title}`),
    button({ onclick: () => remove(t.id) }, '✕'),
  ))),
  footer(['all', 'active', 'done'].map(f => button({ onclick: () => filter(f) }, f)),
    () => `${todos().filter(t => !t.done).length} left`),
);

mount(App, '#demo-cmp-todo');
```

## Fetching Data

Load a user profile from an API and handle the three states every real app has: loading, error, success. Same logic in all four — state for each phase, one request on mount.

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './UserProfile.vue'

createApp(App).mount('#app')

<!-- UserProfile.vue -->
<script setup>
import { ref, onMounted } from 'vue'

const user = ref(null)
const error = ref('')

onMounted(async () => {
  try {
    const r = await fetch('https://jsonplaceholder.typicode.com/users/1')
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    user.value = await r.json()
  } catch (e) {
    error.value = e.message
  }
})
</script>

<template>
  <p v-if="error">Failed to load: {{ error }}</p>
  <p v-else-if="!user">Loading…</p>
  <div v-else>
    <h3>{{ user.name }}</h3>
    <p>{{ user.email }}</p>
  </div>
</template>
```

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './UserProfile';

createRoot(document.querySelector('#app')).render(<App />);

// UserProfile.jsx
import { useEffect, useState } from 'react';

export default function UserProfile() {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('https://jsonplaceholder.typicode.com/users/1')
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
      .then(setUser)
      .catch(e => setError(e.message));
  }, []);

  if (error) return <p>Failed to load: {error}</p>;
  if (!user) return <p>Loading…</p>;
  return (<div><h3>{user.name}</h3><p>{user.email}</p></div>);
}
```

```svelte
<!-- main.js -->
import App from './UserProfile.svelte';

new App({ target: document.querySelector('#app') });

<!-- UserProfile.svelte -->
<script>
  let user = $state(null);
  let error = $state('');

  $effect(() => {
    fetch('https://jsonplaceholder.typicode.com/users/1')
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
      .then(u => user = u)
      .catch(e => error = e.message);
  });
</script>

{#if error}<p>Failed to load: {error}</p>{/if}
{#if !user && !error}<p>Loading…</p>{/if}
{#if user}
  <div><h3>{user.name}</h3><p>{user.email}</p></div>
{/if}
```

<div id="demo-cmp-fetch"></div>

```javascript label=ignaJS
// main.js
import { signal } from 'ignajs';

const user = signal(null);
const error = signal('');

fetch('https://jsonplaceholder.typicode.com/users/1')
  .then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
  .then(u => user(u))
  .catch(e => error(String(e.message || e)));

const App = () => div(
  () => error() ? p(`Failed to load: ${error()}`) : null,
  () => !user() && !error() ? p('Loading…') : null,
  () => user() ? div(h3(user().name), p(user().email)) : null,
);

mount(App, '#demo-cmp-fetch');
```

## Reusable Component

A `Stepper` component used twice, each instance with its own state. React and Svelte pass callbacks as props; Vue uses props + emitted events; ignaJS components are plain functions — you call them like functions, because that's all they are. No JSX, no `.svelte`/`.vue` files, no compiler step between your code and the DOM.

```jsx label=REACT
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.querySelector('#app')).render(<App />);

// App.jsx
import { useState } from 'react';

function Stepper({ value, onStep }) {
  return (
    <div className="stepper">
      <button onClick={() => onStep(-1)}>−</button>
      <span>{value}</span>
      <button onClick={() => onStep(1)}>+</button>
    </div>
  );
}

export default function App() {
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(10);
  return (
    <>
      <Stepper value={left} onStep={d => setLeft(c => c + d)} />
      <Stepper value={right} onStep={d => setRight(c => c + d)} />
    </>
  );
}
```

```vue
<!-- main.js -->
import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')

<!-- Stepper.vue -->
<script setup>
defineProps(['value'])
const emit = defineEmits(['step'])
</script>

<template>
  <div class="stepper">
    <button @click="emit('step', -1)">−</button>
    <span>{{ value }}</span>
    <button @click="emit('step', 1)">+</button>
  </div>
</template>

<!-- App.vue -->
<script setup>
import { ref } from 'vue'
import Stepper from './Stepper.vue'

const left = ref(0)
const right = ref(10)
</script>

<template>
  <Stepper :value="left" @step="d => left += d" />
  <Stepper :value="right" @step="d => right += d" />
</template>
```

```svelte
<!-- main.js -->
import App from './App.svelte';

new App({ target: document.querySelector('#app') });

<!-- Stepper.svelte -->
<script>
  let { value, onstep } = $props();
</script>

<div class="stepper">
  <button onclick={() => onstep(-1)}>−</button>
  <span>{value}</span>
  <button onclick={() => onstep(1)}>+</button>
</div>

<!-- App.svelte -->
<script>
  import Stepper from './Stepper.svelte';
  let left = $state(0);
  let right = $state(10);
</script>

<Stepper value={left} onstep={d => left += d} />
<Stepper value={right} onstep={d => right += d} />
```

<div id="demo-cmp-stepper"></div>

```javascript label=ignaJS
// main.js
import { signal } from 'ignajs';

const Stepper = ({ value, onStep }) => div({ class: 'stepper' },
  button({ onclick: () => onStep(-1) }, '−'),
  span(() => String(value())),
  button({ onclick: () => onStep(1) }, '+'),
);

const left = signal(0);
const right = signal(10);

const App = () => div(
  Stepper({ value: left, onStep: d => left(left() + d) }),
  Stepper({ value: right, onStep: d => right(right() + d) }),
);

mount(App, '#demo-cmp-stepper');
```

## Lines of Code

Non-blank lines you write, per example — every column counts the same categories (imports + component + entry point; file-separator comments excluded):

| Example | Vue | React | Svelte | ignaJS |
| :--- | ---: | ---: | ---: | ---: |
| Todo app | 39 | 42 | 38 | 30 |
| Fetching data | 25 | 17 | 17 | 13 |
| Reusable component | 24 | 23 | 17 | 13 |

The line counts are close — that's the point. The difference is what surrounds them: ignaJS needs no compiler, no build step, no file conventions, and its core is **5.6 KB brotli**. Every ignaJS block on this page is executing in your browser right now.

Back to the basics → [Simple Examples](simple.md)
