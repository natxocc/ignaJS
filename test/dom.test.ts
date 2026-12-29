// DOM layer: h(), props/events, security sanitising, mount/unmount lifecycle,
// exposeTags.
import './helpers/dom.ts'; // must precede ignajs import (DOC captured at evaluation)
import { describe, test, expect } from 'bun:test';
import {
  signal, effect, h, mount, unmount,
} from '../src/ignajs.ts';
import { exposeTags } from '../src/ignajs.tags.ts';

const win = globalThis.window;
const doc = globalThis.document;

describe('h() basics', () => {
  test('creates elements with props and children', () => {
    const el = h('div', { class: 'box' }, 'hello');
    expect(el.tagName).toBe('DIV');
    expect(el.className).toBe('box');
    expect(el.textContent).toBe('hello');
  });

  test('second argument is always props: non-object values are ignored', () => {
    const el = h('div', 'not props' as any);
    expect(el.textContent).toBe('');
    const arr = h('ul', null, ['a', 'b']); // null props + array flattened
    expect(arr.querySelectorAll('li').length).toBe(0);
    expect(arr.textContent).toBe('ab');
    const text = h('div', {}, 'just text');
    expect(text.textContent).toBe('just text');
  });

  test('ref is callback-only; object refs are ignored', () => {
    let seen: Element | null = null;
    const el = h('div', { ref: node => { seen = node; } });
    expect(seen).toBe(el);
    const refObj = { current: null as Element | null };
    h('div', { ref: refObj as any });
    expect(refObj.current).toBe(null);
  });

  test('Node tags are returned as-is', () => {
    const node = doc.createElement('span');
    expect(h(node)).toBe(node);
  });

  test('boolean-ish props set DOM properties', () => {
    const el = h('input', { disabled: true, value: 'x' });
    expect(el.disabled).toBe(true);
    expect(el.value).toBe('x');
  });

  test('function-valued props are reactive', () => {
    const v = signal('a');
    const el = h('input', { value: () => v() });
    expect(el.value).toBe('a');
    v('b');
    expect(el.value).toBe('b');
  });

  test('style object supports camelCase and custom properties', () => {
    const el = h('div', { style: { color: 'red', '--x': '1' } });
    expect(el.style.color).toBe('red');
    expect(el.style.getPropertyValue('--x')).toBe('1');
  });

  test('reactive style switches cleanly between string and object', () => {
    const mode = signal(true);
    const el = h('div', {
      style: () => mode() ? 'color: red; background: green' : { color: 'blue' },
    });
    expect(el.style.color).toBe('red');
    expect(el.style.backgroundColor).toBe('green');

    mode(false);
    expect(el.style.color).toBe('blue');
    expect(el.style.backgroundColor).toBe('');
    expect(el.getAttribute('style')).not.toContain('background');

    mode(true);
    expect(el.style.color).toBe('red');
    expect(el.style.backgroundColor).toBe('green');
  });

  test('style object diff handles removed keys even with a reused object', () => {
    const styles = { color: 'red', backgroundColor: 'green' } as Record<string, string>;
    const tick = signal(0);
    const el = h('div', { style: () => { tick(); return styles; } });
    delete styles.backgroundColor;
    tick(1);
    expect(el.style.color).toBe('red');
    expect(el.style.backgroundColor).toBe('');
  });

  test('SVG tags get the SVG namespace', () => {
    const el = h('circle', { cx: 1 });
    expect(el.tagName.toLowerCase()).toBe('circle');
    expect(el.getAttribute('cx')).toBe('1');
  });
});

describe('h() events and explicit form wiring', () => {
  test('on* props attach listeners; unmount removes them', () => {
    let clicks = 0;
    const el = h('button', { onclick: () => clicks++ }, 'go');
    el.dispatchEvent(new win.Event('click'));
    expect(clicks).toBe(1);
    unmount(el);
    el.dispatchEvent(new win.Event('click'));
    expect(clicks).toBe(1); // listener cleaned up with the node
  });

  test('input: reactive value prop + oninput', () => {
    const s = signal('');
    const el = h('input', { value: () => s(), oninput: (e: Event) => s((e.target as HTMLInputElement).value) });
    el.value = 'typed';
    el.dispatchEvent(new win.Event('input'));
    expect(s()).toBe('typed');
    s('external');
    expect(el.value).toBe('external');
  });

  test('checkbox: reactive checked prop + onchange', () => {
    const s = signal(false);
    const el = h('input', {
      type: 'checkbox',
      checked: () => s(),
      onchange: (e: Event) => s((e.target as HTMLInputElement).checked),
    });
    expect(s()).toBe(false);
    el.checked = true;
    el.dispatchEvent(new win.Event('change'));
    expect(s()).toBe(true);
  });

  test('select: value prop is deferred until options exist', () => {
    const s = signal('b');
    const el = h('select', { value: () => s() }, [
      h('option', { value: 'a' }, 'A'),
      h('option', { value: 'b' }, 'B'),
    ]);
    expect(el.value).toBe('b');
  });
});

describe('h() security (silent sanitising)', () => {
  test('javascript: URLs are dropped, safe schemes kept', () => {
    const bad = h('a', { href: 'javascript:alert(1)' }, 'x');
    expect(bad.getAttribute('href')).toBe(null);
    const good = h('a', { href: 'https://example.com' }, 'x');
    expect(good.getAttribute('href')).toBe('https://example.com');
  });

  test('data: URLs only allowed as images on media tags', () => {
    const img = h('img', { src: 'data:image/png;base64,AAA' });
    expect(img.getAttribute('src')).toBe('data:image/png;base64,AAA');
    const badImg = h('img', { src: 'data:text/html,<script>' });
    expect(badImg.getAttribute('src')).toBe(null);
    const a = h('a', { href: 'data:image/png;base64,AAA' }, 'x');
    expect(a.getAttribute('href')).toBe(null); // data: only whitelisted on src of media tags
  });

  test('innerHTML / outerHTML / srcdoc props are ignored', () => {
    const el = h('div', { innerHTML: '<b>x</b>', outerHTML: '<i>y</i>' });
    expect(el.innerHTML).toBe('');
  });

  test('target=_blank links get rel=noopener noreferrer', () => {
    const el = h('a', { href: 'https://example.com', target: '_blank' }, 'x');
    expect(el.rel).toBe('noopener noreferrer');
  });
});

describe('reactive children (function children)', () => {
  test('render as a list at a comment anchor and update on signal change', () => {
    const items = signal(['a']);
    const el = h('ul', {}, () => items().map(i => h('li', {}, i)));
    expect(el.querySelectorAll('li').length).toBe(1);
    items([...items(), 'b']);
    expect(el.querySelectorAll('li').length).toBe(2);
    items([]);
    expect(el.querySelectorAll('li').length).toBe(0);
  });

  test('null / false / true entries are skipped; arrays flattened', () => {
    const el = h('div', {}, [null, false, 'text', true, ['more']]);
    expect(el.textContent).toBe('textmore');
  });
});

describe('mount / unmount lifecycle', () => {
  test('mount clears the target (with cleanup) and returns a disposer', () => {
    const target = doc.createElement('main');
    doc.body.appendChild(target);
    const oldChild = doc.createElement('p');
    target.appendChild(oldChild);

    const count = signal(0);
    let renders = 0;
    const App = () => { renders++; return h('span', {}, () => `n:${count()}`); };
    const dispose = mount(App, target);

    expect(target.children.length).toBe(1);
    expect(oldChild.parentNode).toBe(null); // previous content cleaned
    expect(target.textContent).toBe('n:0');
    count(1);
    expect(target.textContent).toBe('n:1');

    dispose();
    expect(target.children.length).toBe(0);
    count(2); // effects stopped — no DOM writes, no leaks
    expect(renders).toBe(1);
  });

  test('mount accepts a string selector', () => {
    const target = doc.createElement('div');
    target.id = 'sel-target';
    doc.body.appendChild(target);
    mount(() => h('b', {}, 'x'), '#sel-target');
    expect(target.textContent).toBe('x');
  });

  test('unmount stops effects created inside the subtree (pitfall #2)', () => {
    const s = signal(0);
    let runs = 0;
    const el = h('div', {}, () => { runs++; return String(s()); });
    doc.body.appendChild(el);
    expect(runs).toBe(1);
    unmount(el);
    s(1);
    expect(runs).toBe(1); // effect disposed with the node
    expect(el.parentNode).toBe(null);
  });

  test('unmount stops effects from reactive props and select value', () => {
    const s = signal('a');
    let runs = 0;
    const el = h('div', { title: () => { s(); runs++; return s(); } });
    expect(runs).toBe(1);
    unmount(el);
    s('b');
    expect(runs).toBe(1); // reactive prop effect cleaned up

    const choice = signal('a');
    const select = h('select', { value: () => choice() }, [
      h('option', { value: 'a' }, 'A'),
      h('option', { value: 'b' }, 'B'),
    ]);
    expect(select.value).toBe('a');
    unmount(select);
    choice('b');
    expect(select.value).toBe('a'); // deferred select value effect cleaned up
  });

  test('component errors are logged and render an error comment', () => {
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...args: unknown[]) => { errors.push(args); };
    try {
      const el = h(() => { throw new Error('render-boom'); });
      expect(errors.length).toBe(1);
      expect(String(errors[0]?.[2])).toContain('render-boom');
      expect(el.nodeType).toBe(8); // comment placeholder
    } finally {
      console.error = orig;
    }
  });

  test('component errors dispose effects created before throwing', () => {
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...args: unknown[]) => { errors.push(args); };
    try {
      const s = signal(0);
      let runs = 0, cleanups = 0;
      const Broken = () => {
        effect(() => { s(); runs++; return () => { cleanups++; }; });
        throw new Error('broken-component');
      };
      const el = h(Broken);
      expect(errors.length).toBe(1);
      expect(String(errors[0]?.[2])).toContain('broken-component');
      expect(el.nodeType).toBe(8);
      expect(runs).toBe(1);
      expect(cleanups).toBe(1); // scope disposed on failure

      s(1);
      expect(runs).toBe(1); // effect no longer subscribed
      expect(cleanups).toBe(1);
    } finally {
      console.error = orig;
    }
  });
});


describe('exposeTags', () => {
  test('exposeTags installs tag helpers on the target object', () => {
    const fake: any = {};
    exposeTags(fake);
    expect(typeof fake.div).toBe('function');
    const el = fake.div({ class: 'x' }, 'y');
    expect(el.tagName).toBe('DIV');
    expect(el.className).toBe('x');
    expect(el.textContent).toBe('y');
    // Tag helpers still accept a child in the first position.
    expect(fake.span('text').textContent).toBe('text');
  });

});
