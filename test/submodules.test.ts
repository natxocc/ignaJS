// Submodule: ignajs/router (predicate-based history router).
import './helpers/dom.ts'; // must precede ignajs import (DOC captured at evaluation)
import { afterEach, describe, test, expect } from 'bun:test';
import { unmount } from '../src/ignajs.ts';
import { router, currentPath } from '../src/ignajs.router.ts';

const doc = globalThis.document;

afterEach(() => {
  while (doc.body.firstChild) unmount(doc.body.firstChild);
  currentPath('/');
});

describe('router', () => {
  test('first matching predicate wins and receives the pathname', () => {
    const Home = () => 'home';
    const Settings = ({ path }: { path: string }) => `settings:${path.split('/')[2] ?? ''}`;
    const NotFound = () => '404';
    const hook = router([
      { when: p => p === '/', component: Home },
      { when: p => p.startsWith('/settings/'), component: Settings },
      { when: () => true, component: NotFound },
    ]);
    doc.body.appendChild(hook);

    currentPath('/');
    expect(hook.textContent).toBe('home');
    currentPath('/settings/perfil?tab=x');
    expect(hook.textContent).toBe('settings:perfil');
    currentPath('/nope/deep');
    expect(hook.textContent).toBe('404');
  });

  test('first registration wins for overlapping predicates', () => {
    const hook = router([
      { when: p => p.startsWith('/dup/'), component: () => 'first' },
      { when: p => p.startsWith('/dup/'), component: () => 'second' },
    ]);
    doc.body.appendChild(hook);
    currentPath('/dup/7');
    expect(hook.textContent).toBe('first');
  });

  test('unmatched path renders nothing without a fallback', () => {
    const hook = router([{ when: p => p === '/', component: () => 'home' }]);
    doc.body.appendChild(hook);
    currentPath('/');
    expect(hook.textContent).toBe('home');
    currentPath('/missing');
    expect(hook.textContent).toBe('');
  });

  test('route components are re-created per navigation', () => {
    let creations = 0;
    const Page = () => { creations++; return 'page'; };
    const hook = router([
      { when: p => p === '/a', component: Page },
      { when: p => p === '/b', component: Page },
    ]);
    doc.body.appendChild(hook);
    currentPath('/a');
    currentPath('/b');
    currentPath('/a');
    expect(creations).toBe(3);
  });

  test('query-only changes do not re-create the page', () => {
    let creations = 0;
    const Page = () => { creations++; return 'page'; };
    const hook = router([{ when: p => p === '/page', component: Page }]);
    doc.body.appendChild(hook);
    currentPath('/page');
    expect(creations).toBe(1);
    currentPath('/page?tab=2');
    expect(creations).toBe(1);
    expect(hook.textContent).toBe('page');
  });

  test('router.to uses pushState and updates currentPath', () => {
    const hook = router([
      { when: p => p === '/about', component: () => 'about' },
      { when: () => true, component: () => 'other' },
    ]);
    doc.body.appendChild(hook);
    router.to('/about');
    expect(currentPath()).toBe('/about');
    expect(location.pathname).toBe('/about');
    expect(hook.textContent).toBe('about');

    router.to('/about?tab=1');
    expect(currentPath()).toBe('/about?tab=1');
    expect(hook.textContent).toBe('about');
  });
});
