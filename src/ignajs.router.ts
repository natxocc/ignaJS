/* ============================================================================
 * ignajs.router.ts — history router (entry 'ignajs/router')
 * Exports: router(), currentPath.
 * ========================================================================== */

import { signal, effect, computed, h, untrack } from './ignajs.js';
import type { Signal } from './ignajs.js';

/** A route entry: predicate and the component/node rendered for it. */
export interface RouteDefinition {
  /** Predicate over the current pathname (query/hash stripped). First match wins. */
  when: (path: string) => boolean;
  /** Component receiving `{ path }`, or a ready-made node. */
  component: ((props: { path: string }) => Node | Node[] | null) | Node;
}

/**
 * The router factory. Calling it returns the hook element to mount into the
 * DOM (e.g. `mount(router(routes), '#app')` or as an `h()` tag). Navigation:
 * `router.to(path)`.
 */
export interface RouterStatic {
  (routes: RouteDefinition[]): HTMLElement;
  /** Navigate to a path with history.pushState and update `currentPath`. */
  to(path: string): void;
}

type AugNode = Node & {
  _stopScope?: (() => void) | null;
  _cln?: Array<() => void> | null;
};

function readPath(): string {
  if (typeof window === 'undefined') return '/';
  return location.pathname + location.search;
}

function onNavigate(): void { currentPath(readPath()); }

if (typeof window !== 'undefined') addEventListener('popstate', onNavigate);

/** Current path signal: pathname + search. */
export const currentPath: Signal<string> = signal(readPath());

// ============================================================================
// Route matching — routes are tried in order; the first `when(path)` that
// returns true wins. Use `() => true` as the last route for a fallback.
// ============================================================================

export const router = ((routes: RouteDefinition[]) => {
  const hook = document.createElement('div') as HTMLElement & AugNode;
  hook.classList.add('router-hook');
  let lastPath: string | undefined, lastComponent: any;

  const clearHook = () => {
    const stack: any[] = [...hook.childNodes];
    while (stack.length) {
      const n = stack.pop();
      if (n._stopScope) { n._stopScope(); n._stopScope = null; }
      if (n._cln) { for (const f of n._cln) f(); n._cln = null; }
      stack.push(...n.childNodes);
    }
    hook.replaceChildren();
  };

  // Route matching only depends on the pathname, not on ?query/#hash changes.
  // Reading a computed keeps the router effect from re-running (and disposing
  // its rendered subtree) when only the query string changes.
  const routePath = computed(() => currentPath().split(/[?#]/)[0]);

  const effectStop = effect(() => {
    const path = routePath();
    const matched = routes.find(route => route.when(path));
    const component: any = matched ? matched.component : null;

    if (path === lastPath && component === lastComponent) return;
    lastPath = path; lastComponent = component;

    clearHook();

    // Mount the component untracked: the router effect must depend only on the
    // route path, never on signals the page reads during its setup (user(),
    // timezone(), ...). h() wraps the component in an effectScope that owns the
    // page's effects for cleanup; without untrack() that scope links to the
    // router effect, so any setup read would subscribe it and every write would
    // re-run it — re-instantiating the page and resetting its state.
    const node: any = component == null
      ? null
      : untrack(() => typeof component === 'function' ? h(component, { path }) : component);
    const nodes = (Array.isArray(node) ? node.flat(Infinity) : [node])
      .filter((n: any) => n != null && n !== false && n !== true);
    hook.replaceChildren(...nodes);
  });

  hook._stopScope = () => {
    effectStop();
    clearHook();
  };
  return hook;
}) as unknown as RouterStatic;

// ============================================================================
// Navigation API — pushState fires no event, so currentPath is updated manually.
// ============================================================================

router.to = (path: string) => {
  const p = '/' + path.replace(/^\/+/, '');
  history.pushState({}, '', p);
  currentPath(readPath());
};
