// sigpro.router.js
import { signal, effect } from 'sigpro';

// Hash o History (pushState, sin "#"). Modo por defecto: hash. Cambia con setRouterMode('history').
let mode = 'hash';
let navListener;

function readPath() {
  if (typeof window === 'undefined') return '/';
  return mode === 'hash' ? (location.hash.slice(1) || '/') : location.pathname + location.search;
}

function onNavigate() { currentPath(readPath()); }

function attachNav() {
  const type = mode === 'hash' ? 'hashchange' : 'popstate';
  navListener = { type, fn: onNavigate };
  addEventListener(type, navListener.fn);
}

// Conmutea entre hash e history sin acumular listeners (uno solo activo).
export function setRouterMode(next) {
  if ((next !== 'history' && next !== 'hash') || next === mode) return;
  mode = next;
  if (navListener) removeEventListener(navListener.type, navListener.fn);
  attachNav();
  currentPath(readPath());
}

export const currentPath = signal(readPath());
export const routerParams = signal({});

if (typeof window !== 'undefined') attachNav();

let hmrTick, hmrRegistry;

if (import.meta.hot) {
  hmrTick = signal(0);
  hmrRegistry = new Map();
  
  window.__sigpro_hmr_page__ = (url, component) => {
    hmrRegistry.set(url, component);
    hmrTick(hmrTick() + 1);
  };
}

export const router = (routes) => {
  // '*' always sorts last so it becomes the fallback (sorted[length-1]) for unmatched paths.
  const rank = r => r.path === '*' ? Infinity : r.path.split('/').filter(p => p[0] === ':').length;
  const sorted = [...routes].sort((a, b) => (rank(a) - rank(b)) || 0); // NaN (two '*') → 0, stable

  const hook = document.createElement('div');
  hook.classList.add('router-hook');
  let scopeStop, lastPath, lastComponent;

  const clearHook = () => {
    const stack = [...hook.childNodes];
    while (stack.length) {
      const n = stack.pop();
      if (n._stopScope) { n._stopScope(); n._stopScope = null; }
      if (n._cln) { for (const f of n._cln) f(); n._cln = null; }
      stack.push(...n.childNodes);
    }
    hook.replaceChildren();
  };

  const effectStop = effect(() => {
    if (import.meta.hot) hmrTick();

    const hash = currentPath().split(/[?#]/)[0];
    const p2 = hash.split('/').filter(Boolean);

    let route = sorted.find(r =>
      r.path.split('/').filter(Boolean).length === p2.length &&
      r.path.split('/').filter(Boolean).every((p, i) => p[0] === ':' || p === p2[i])
    );
    // Unknown paths only fall through to an explicit catch-all '*' route; without
    // one, nothing renders instead of silently reusing the last sorted route.
    if (!route && sorted[sorted.length - 1]?.path === '*') route = sorted[sorted.length - 1];

    const params = {};
    if (route) {
      route.path.split('/').filter(Boolean).reduce((acc, p, i) => {
        if (p[0] === ':') {
          try { params[p.slice(1)] = decodeURIComponent(p2[i]); }
          catch { params[p.slice(1)] = p2[i]; }
        }
        return acc;
      }, null);
    }

    const component = route ? ((import.meta.hot && hmrRegistry.get(route.path)) || route.component) : null;

    if (hash === lastPath && component === lastComponent) return;
    lastPath = hash; lastComponent = component;

    if (scopeStop) { scopeStop(); scopeStop = undefined; }
    clearHook();
    routerParams(params);

    scopeStop = effect(() => {
      const node = typeof component === 'function' ? component(params) : component;
      hook.replaceChildren(...(node == null ? [] : Array.isArray(node) ? node : [node]));
    });
  });

  hook._stopScope = () => {
    if (scopeStop) { scopeStop(); scopeStop = undefined; }
    effectStop();
  };
  return hook;
};

router.to = path => {
  const p = '/' + path.replace(/^\//, '');
  // pushState fires no event: update the signal manually. Hash mode needs no manual
  // update (location.hash fires hashchange), and '#' + p avoids a double slash.
  if (mode === 'history') { history.pushState({}, '', p); currentPath(readPath()); }
  else location.hash = '#' + p;
};
router.back = () => history.back();
router.path = () => currentPath();