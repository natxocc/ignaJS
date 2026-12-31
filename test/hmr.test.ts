// HMR runtime + Vite transform tests.
import './helpers/dom.ts';
import { describe, test, expect } from 'bun:test';
import { h, mount, signal, effect } from '../src/ignajs.ts';
import { __hot, __update } from '../src/ignajs.hmr.ts';
import ignajs from '../src/ignajs.vite.ts';

const doc = globalThis.document;

describe('ignajs HMR runtime', () => {
  test('__hot returns a stable proxy and updates its implementation', () => {
    const url = 'file:///test/Stable.ts';
    const p1 = __hot(url, 'Stable', () => 'one');
    const p2 = __hot(url, 'Stable', () => 'two');
    expect(p1).toBe(p2);
    expect(p1()).toBe('two');
  });

  test('replaces a mounted component DOM in place on update', () => {
    const url = 'file:///test/Counter.ts';
    const v1 = __hot(url, 'Counter', () => h('p', { class: 'v1' }, 'hello v1'));
    const host = doc.createElement('div');
    doc.body.appendChild(host);
    host.appendChild(v1());

    __hot(url, 'Counter', () => h('span', { class: 'v2' }, 'hello v2'));
    __update(url);

    expect(host.querySelector('.v1')).toBeNull();
    const updated = host.querySelector('.v2');
    expect(updated?.tagName).toBe('SPAN');
    expect(updated?.textContent).toBe('hello v2');
    host.remove();
  });

  test('calls old scope cleanup and keeps host siblings intact', () => {
    const url = 'file:///test/Lifecycle.ts';
    let cleaned = 0;
    const v1 = __hot(url, 'Lifecycle', () => {
      effect(() => () => { cleaned++; });
      return h('div', { class: 'life' }, 'v1');
    });
    const host = doc.createElement('div');
    host.appendChild(h('header', {}, 'stay'));
    host.appendChild(v1());
    host.appendChild(h('footer', {}, 'stay too'));

    __hot(url, 'Lifecycle', () => h('div', { class: 'life' }, 'v2'));
    __update(url);

    expect(cleaned).toBe(1);
    expect(host.querySelector('header')?.textContent).toBe('stay');
    expect(host.querySelector('footer')?.textContent).toBe('stay too');
    expect(host.querySelector('.life')?.textContent).toBe('v2');
    host.remove();
  });

  test('updates every mounted instance of a component', () => {
    const url = 'file:///test/Multi.ts';
    const v1 = __hot(url, 'Multi', () => h('i', {}, 'old'));
    const host = doc.createElement('div');
    host.appendChild(v1());
    host.appendChild(v1());

    __hot(url, 'Multi', () => h('b', {}, 'new'));
    __update(url);

    expect(host.querySelectorAll('b').length).toBe(2);
    expect(host.querySelectorAll('i').length).toBe(0);
    host.remove();
  });

  test('works when mounted through h(component)', () => {
    const url = 'file:///test/ViaH.ts';
    const v1 = __hot(url, 'ViaH', () => h('em', {}, 'one'));
    const host = doc.createElement('div');
    host.appendChild(h(v1, {}));

    __hot(url, 'ViaH', () => h('strong', {}, 'two'));
    __update(url);

    expect(host.querySelector('strong')?.textContent).toBe('two');
    host.remove();
  });
});

describe('ignajs Vite plugin transform', () => {
  const plugin = ignajs();
  const transform = (plugin as any).transform as (code: string, id: string) => any;

  test('wraps exported PascalCase function declarations', () => {
    const id = '/tmp/app/src/Page.ts';
    const code = 'export function Page() { return h("div", {}, "hi"); }\n';
    const res = transform(code, id);
    expect(res).not.toBeNull();
    expect(res.code).toContain('from "ignajs/hmr"');
    expect(res.code).toContain('Page = __ignajsHmrHot(import.meta.url, "Page", Page);');
    expect(res.code).toContain('import.meta.hot.accept');
  });

  test('turns PascalCase arrow component consts into let and wraps them', () => {
    const id = '/tmp/app/src/Card.ts';
    const code = 'export const Card = (props) => h("div", {}, props.title);\n';
    const res = transform(code, id);
    expect(res).not.toBeNull();
    expect(res.code).toContain('export let Card =');
    expect(res.code).toContain('Card = __ignajsHmrHot(import.meta.url, "Card", Card);');
  });

  test('does not wrap PascalCase const IIFEs with arrow functions inside', () => {
    const id = '/tmp/app/src/zip.ts';
    const code = [
      'const CRC_TABLE = (() => {',
      '  const table = new Uint32Array(256);',
      '  for (let n = 0; n < 256; n++) table[n] = n;',
      '  return table;',
      '})();',
      '',
    ].join('\n');
    expect(transform(code, id)).toBeNull();
  });

  test('keeps wrapping async and typed arrow components', () => {
    const id = '/tmp/app/src/Widget.ts';
    const code = [
      'export const Widget = async (props: { id: string }): Promise<string> => props.id;',
      'const Other = (value: number) => value + 1;',
      '',
    ].join('\n');
    const res = transform(code, id);
    expect(res).not.toBeNull();
    expect(res.code).toContain('export let Widget =');
    expect(res.code).toContain('Widget = __ignajsHmrHot(import.meta.url, "Widget", Widget);');
    expect(res.code).toContain('let Other =');
    expect(res.code).toContain('Other = __ignajsHmrHot(import.meta.url, "Other", Other);');
  });

  test('leaves modules without components untouched', () => {
    const id = '/tmp/app/src/store.ts';
    const code = 'export const user = signal(null);\nexport function login() {}\n';
    expect(transform(code, id)).toBeNull();
  });

  test('skips node_modules and built ignajs files', () => {
    const code = 'export function Foo() { return h("div"); }\n';
    expect(transform(code, '/tmp/app/node_modules/pkg/index.js')).toBeNull();
    expect(transform(code, '/workspace/ignaJS/dist/ignajs.js')).toBeNull();
  });
});
