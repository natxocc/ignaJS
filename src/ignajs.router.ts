/* ============================================================================
 * ignajs.router.ts — hash/history router (entry 'ignajs/router')
 * Exports: router(), currentPath, routerParams, setRouterMode.
 * ========================================================================== */

import { signal, effect, computed, h, untrack } from './ignajs.js';
import type { Signal } from './ignajs.js';

/** A route entry: path pattern and the component/node rendered for it. */
export interface RouteDefinition {
  /**
   * Path pattern: `/`, `/user/:id`, or `*` (fallback). Matching is by segment
   * count; `:name` segments capture (URI-decoded) into route params. Query and
   * hash are stripped before matching — read them from `currentPath()` in
   * history mode.
   */
  path: string;
  /** Component receiving the params object, or a ready-made node. */
  component: ((params: Record<string, string>) => Node | Node[] | null) | Node;
}

/**
 * The router factory. Calling it returns the hook element to mount into the
 * DOM (e.g. `mount(router(routes), '#app')` or as an `h()` tag). Navigation
 * helpers live on the factory itself: `router.to()`, `router.back()`,
 * `router.path()`.
 */
export interface RouterStatic {
  (routes: RouteDefinition[]): HTMLElement;
  /** Navigate to a path. History mode uses pushState + manual signal update; hash mode sets location.hash. */
  to(path: string): void;
  /** Go back in browser history. */
  back(): void;
  /** Current path as a plain read of the `currentPath` signal. */
  path(): string;
}

type AugNode = Node & {
  _stopScope?: (() => void) | null;
  _cln?: Array<() => void> | null;
};

// ============================================================================
// Navigation mode — hash by default; history uses pushState (no '#').
// Only one nav listener is active at a time; setRouterMode swaps modes without
// accumulating listeners and re-syncs currentPath.
// ============================================================================

let mode: 'hash' | 'history' = 'hash';
let navListener: { type: string; fn: EventListener } | undefined;

function readPath(): string {
  if (typeof window === 'undefined') return '/';
  return mode === 'hash' ? (location.hash.slice(1) || '/') : location.pathname + location.search;
}

function onNavigate(): void { currentPath(readPath()); }

function attachNav(): void {
  const type = mode === 'hash' ? 'hashchange' : 'popstate';
  navListener = { type, fn: onNavigate };
  addEventListener(type, navListener.fn);
}

/** Switches between `'hash'` (default, `#/...`) and `'history'` (clean URLs). Anything else is a no-op. Only one navigation listener is ever active. */
export function setRouterMode(next: 'hash' | 'history'): void {
  if ((next !== 'history' && next !== 'hash') || next === mode) return;
  mode = next;
  if (navListener) removeEventListener(navListener.type, navListener.fn);
  attachNav();
  currentPath(readPath());
}

/** Current path signal. Hash mode: without leading `#`. History mode: pathname + search. */
export const currentPath: Signal<string> = signal(readPath());
/** Params of the matched route (`:name` segments), replaced on every navigation. */
export const routerParams: Signal<Record<string, string>> = signal({});

if (typeof window !== 'undefined') attachNav();

// ============================================================================
// HMR support — the Vite plugin re-registers page components here on edit.
// ============================================================================

const hot = (import.meta as any).hot;
let hmrTick: Signal<number> | undefined, hmrRegistry: Map<string, any> | undefined;

if (hot) {
  hmrTick = signal(0);
  hmrRegistry = new Map();

  (window as any).__ignajs_hmr_page__ = (url: string, component: any) => {
    hmrRegistry!.set(url, component);
    hmrTick!(hmrTick!() + 1);
  };
}

// ============================================================================
// Route matching — routes are sorted so '*' always lands last and acts as the
// fallback for unmatched paths. Unknown paths render nothing unless an explicit
// catch-all exists. ':name' segments become URL-decoded params.
// ============================================================================

export const router = ((routes: RouteDefinition[]) => {
  // Precompute segments/params/wildcard once per route so navigation only compares arrays.
  const compiled = [...routes].map(route => {
    const segments = route.path.split('/').filter(Boolean);
    const params: Array<{ index: number; name: string }> = [];
    segments.forEach((p, i) => { if (p[0] === ':') params.push({ index: i, name: p.slice(1) }); });
    const star = segments[segments.length - 1] === '*' ? segments.length - 1 : -1;
    return { route, segments, params, star };
  }).sort((a, b) => {
    const aw = a.star !== -1, bw = b.star !== -1;
    if (aw !== bw) return aw ? 1 : -1;
    if (aw && a.star !== b.star) return b.star - a.star;
    return a.params.length - b.params.length;
  });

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

  // Route matching only depends on the path, not on ?query/#hash changes.
  // Reading a computed keeps the router effect from re-running (and disposing
  // its rendered subtree) when only the query string changes.
  const routePath = computed(() => currentPath().split(/[?#]/)[0]);

  const effectStop = effect(() => {
    if (hot) hmrTick!();

    const hash = routePath();
    const p2 = hash.split('/').filter(Boolean);

    let matched = compiled.find(r => {
      const prefix = r.star === -1 ? r.segments.length : r.star;
      if (r.star === -1 ? p2.length !== prefix : p2.length < prefix) return false;
      for (let i = 0; i < prefix; i++) {
        const p = r.segments[i];
        if (p[0] !== ':' && p !== p2[i]) return false;
      }
      return true;
    });

    const params: Record<string, string> = {};
    if (matched) {
      for (const q of matched.params) {
        try { params[q.name] = decodeURIComponent(p2[q.index]); }
        catch { params[q.name] = p2[q.index]; }
      }
    }

    const component: any = matched ? ((hot && hmrRegistry!.get(matched.route.path)) || matched.route.component) : null;

    if (hash === lastPath && component === lastComponent) return;
    lastPath = hash; lastComponent = component;

    clearHook();
    routerParams(params);

    // Mount the component untracked: the router effect must depend only on the
    // route path, never on signals the page reads during its setup (user(),
    // timezone(), ...). h() wraps the component in an effectScope that owns the
    // page's effects for cleanup; without untrack() that scope links to the
    // router effect, so any setup read would subscribe it and every write would
    // re-run it — re-instantiating the page and resetting its state.
    const node: any = component == null
      ? null
      : untrack(() => typeof component === 'function' ? h(component as any, params) : component);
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
// Navigation API — router.to/back/path. In history mode pushState fires no
// event, so currentPath is updated manually; hash mode relies on hashchange.
// ============================================================================

router.to = (path: string) => {
  const p = '/' + path.replace(/^\//, '');
  if (mode === 'history') { history.pushState({}, '', p); currentPath(readPath()); }
  else location.hash = '#' + p;
};
router.back = () => history.back();
router.path = () => currentPath();
