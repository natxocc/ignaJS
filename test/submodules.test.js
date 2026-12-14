// Submodules: sigpro/router, sigpro/lang, and the db() fetch helper.
import './helpers/dom.js'; // must precede sigpro import (DOC captured at evaluation)
import { describe, test, expect, afterAll } from 'bun:test';
import { signal, effect } from '../src/sigpro.js';
import { router, currentPath, routerParams, setRouterMode } from '../src/sigpro.router.js';
import { addLang, setLocale, t, currentLocale } from '../src/sigpro.lang.js';
import { db } from '../src/sigpro.db.js';

const doc = globalThis.document;

describe('router (hash mode default)', () => {
  const Home = () => 'home';
  const User = params => `user:${params.id}`;
  const NotFound = () => '404';

  test('matches static, param and catch-all routes as currentPath changes', () => {
    const hook = router([
      { path: '/', component: Home },
      { path: '/user/:id', component: User },
      { path: '*', component: NotFound },
    ]);
    doc.body.appendChild(hook);

    currentPath('/');
    expect(hook.textContent).toBe('home');
    currentPath('/user/42');
    expect(hook.textContent).toBe('user:42');
    expect(routerParams().id).toBe('42');
    currentPath('/nope/deep'); // '*' fallback
    expect(hook.textContent).toBe('404');
  });

  test('URL-decodes params', () => {
    const hook = router([{ path: '/q/:term', component: p => `q:${p.term}` }]);
    doc.body.appendChild(hook);
    currentPath('/q/hola%20mundo');
    expect(hook.textContent).toBe('q:hola mundo');
  });

  test('unmatched path renders nothing without a catch-all', () => {
    const hook = router([{ path: '/', component: Home }]);
    doc.body.appendChild(hook);
    currentPath('/');
    expect(hook.textContent).toBe('home');
    currentPath('/missing');
    expect(hook.textContent).toBe('');
  });

  test('route components are re-created per navigation (pitfall #4)', () => {
    let creations = 0;
    const Page = () => { creations++; return 'page'; };
    const hook = router([{ path: '/a', component: Page }, { path: '/b', component: Page }]);
    doc.body.appendChild(hook);
    currentPath('/a');
    currentPath('/b');
    currentPath('/a');
    expect(creations).toBe(3); // fresh instance every navigation — hoist shared state
  });

  test('history mode: router.to uses pushState and updates currentPath', () => {
    setRouterMode('history');
    const hook = router([{ path: '/about', component: () => 'about' }]);
    doc.body.appendChild(hook);
    router.to('/about');
    expect(currentPath()).toBe('/about');
    expect(router.path()).toBe('/about');
    expect(hook.textContent).toBe('about');
    setRouterMode('hash'); // restore default for any later suite
  });
});

describe('lang (i18n)', () => {
  test('t() is reactive on locale changes and falls back to the key', () => {
    addLang({ en: { hello: 'Hello' }, es: { hello: 'Hola' } });
    expect(currentLocale()).toBe('en'); // default
    let last;
    effect(() => { last = t('hello')(); });
    expect(last).toBe('Hello');
    setLocale('es');
    expect(last).toBe('Hola');
    expect(t('missing.key')()).toBe('missing.key'); // fallback to key itself
  });

  test('setLocale with an unregistered locale is a no-op', () => {
    setLocale('en');
    setLocale('klingon');
    expect(currentLocale()).toBe('en');
  });
});

describe('db (fetch helper)', () => {
  const realFetch = globalThis.fetch;
  afterAll(() => { globalThis.fetch = realFetch; });

  test('GET when data is null; POST + JSON body otherwise', async () => {
    const calls = [];
    globalThis.fetch = async (url, opts) => {
      calls.push([url, opts]);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    expect(await db('/api/get')).toEqual({ ok: true });
    expect(calls[0][1].method).toBe('GET');
    expect(calls[0][1].body).toBe(undefined);
    await db('/api/post', { a: 1 });
    expect(calls[1][1].method).toBe('POST');
    expect(calls[1][1].body).toBe(JSON.stringify({ a: 1 }));
    expect(calls[1][1].headers['Content-Type']).toBe('application/json');
    expect(calls[0][1].credentials).toBe('include');
  });

  test('FormData / URLSearchParams are sent raw (no Content-Type)', async () => {
    let opts;
    globalThis.fetch = async (_, o) => { opts = o; return new Response('{}', { status: 200 }); };
    const fd = new FormData();
    fd.set('k', 'v');
    await db('/api/upload', fd);
    expect(opts.headers).toBe(undefined);
    expect(opts.body).toBe(fd);
    const params = new URLSearchParams({ q: 'x' });
    await db('/api/search', params);
    expect(opts.body).toBe(params);
  });

  test('non-2xx throws an Error carrying status/statusText', async () => {
    globalThis.fetch = async () => new Response(null, { status: 404, statusText: 'Not Found' });
    const err = await db('/api/missing').catch(e => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.status).toBe(404);
    expect(err.statusText).toBe('Not Found');
  });

  test('204 resolves to null', async () => {
    globalThis.fetch = async () => new Response(null, { status: 204 });
    expect(await db('/api/empty')).toBe(null);
  });

  test('loading signal toggles true → false around the request', async () => {
    const loading = signal(false);
    const seen = [];
    effect(() => { seen.push(loading()); });
    globalThis.fetch = async () => new Response('{}', { status: 200 });
    await db('/api/x', null, loading);
    expect(seen).toEqual([false, true, false]); // initial + write(true) + write(false)
    expect(loading()).toBe(false);
  });
});
