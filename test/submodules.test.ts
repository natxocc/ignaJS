// Submodule: sigpro/router (hash + history modes).
import './helpers/dom.ts'; // must precede sigpro import (DOC captured at evaluation)
import { describe, test, expect } from 'bun:test';
import { router, currentPath, routerParams, setRouterMode } from '../src/sigpro.router.ts';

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

  test('duplicate patterns: first registration wins (stable rank order)', () => {
    const hook = router([
      { path: '/dup/:id', component: p => 'first:' + p.id },
      { path: '/dup/:id', component: p => 'second:' + p.id },
    ]);
    doc.body.appendChild(hook);
    currentPath('/dup/7');
    expect(hook.textContent).toBe('first:7');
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
