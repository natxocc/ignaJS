/// <reference path="./sigpro.virtual.d.ts" />
/* ============================================================================
 * sigpro.ts — SigPro core entry ('sigpro')
 * Fine-grained reactivity (alien-signals class push-pull graph) plus the h()
 * DOM renderer.
 * ========================================================================== */

// ============================================================================
// Public types
// ============================================================================

/** A reactive signal. Call with no args to read, with a value to write. */
export interface Signal<T> {
  (): T;
  (value: T): void;
}

/** A read-only derived value. Call with no args to read. */
export type ReadonlySignal<T> = () => T;

/** Static value or reactive getter. */
export type PropValue<T = any> = T | (() => T);

/**
 * Props accepted by `h()` and the tag helpers installed by importing 'sigpro/tags'.
 *
 * Special keys:
 * - `ref`: function or `{ current }` object, receives the element once.
 * - `bind`: two-way binding between a signal (or initial value) and a form
 *   control — input/textarea use the `input` event, checkbox/radio/select use
 *   `change`. Pitfall: `<select>` loses the initial signal value; also pass a
 *   `value` prop.
 * - `on*`: DOM listeners. The value goes straight to addEventListener — plain JS, no
 *   built-in modifiers. Wrap the handler yourself when you need preventDefault,
 *   stopPropagation, debounce, etc.; see the Event Helpers guide in the docs.
 * - `class` / `className`: element class.
 * - `style`: CSS string or object (camelCase keys; `--custom` keys go through
 *   setProperty; null/false removes the property).
 * - anything else: assigned as a property when present on the element,
 *   otherwise set as an attribute. Boolean HTML props (`disabled`, `checked`,
 *   ...) are set as properties + attributes.
 *
 * Security: `innerHTML`, `outerHTML` and `srcdoc` are always ignored. URL
 * props (`href`, `src`, `action`, `formaction`, `poster`, `data`,
 * `xlink:href`) only accept http(s), mailto, tel, blob, and data:image/* on
 * media tags; anything else is dropped.
 */
export type Props = {
  ref?: ((el: Element) => void) | { current: Element | null };
  class?: PropValue<string | null | undefined>;
  className?: PropValue<string | null | undefined>;
  style?: PropValue<
    string | Record<string, string | number | null | false> | null | undefined
  >;
  [key: string]: PropValue<any>;
};

/** Any valid child: node, primitive, array, or a reactive getter. `null`/`undefined`/booleans render nothing. */
export type Child =
  | Node
  | string
  | number
  | boolean
  | null
  | undefined
  | (() => Child | Child[])
  | Child[];

/** A component: receives props and the children array, returns rendered nodes. */
export type Component<P extends object = any> = (
  props: P,
  children: Child[]
) => Node | Node[] | null;

// Router types are also exported from this entry (legacy surface).
export type { RouteDefinition, RouterStatic } from './sigpro.router.js';

// ============================================================================
// Error handling
// ============================================================================

const None = 0, Mutable = 1, Watching = 2, RecursedCheck = 4,
  Recursed = 8, Dirty = 16, Pending = 32, HasChildEffect = 64;

let errorHandler: ((err: unknown, where?: unknown) => void) | undefined;

/** Sets the global error handler invoked when an effect/component throws. */
export function onError(handler: (err: unknown, where?: unknown) => void): void {
  errorHandler = handler;
}

/** Reports an error to the `onError` handler. Called internally; rarely used directly. */
export function reportError(err: unknown, where?: unknown): void {
  if (errorHandler) {
    try { errorHandler(err, where); } catch { }
  } else {
    console.error('[sigpro] error in', where, err);
  }
}

// ============================================================================
// Reactive core — internal dependency graph (alien-signals class)
// ============================================================================

function createReactiveSystem({ update, notify, unwatched }: {
  update: (node: any) => boolean;
  notify: (node: any) => void;
  unwatched: (node: any) => void;
}) {
  return { link, unlink, propagate, checkDirty, shallowPropagate };

  function link(dep: any, sub: any, version: number): void {
    const prevDep = sub.depsTail;
    if (prevDep !== undefined && prevDep.dep === dep) return;
    const nextDep = prevDep !== undefined ? prevDep.nextDep : sub.deps;
    if (nextDep !== undefined && nextDep.dep === dep) {
      nextDep.version = version; sub.depsTail = nextDep; return;
    }
    const prevSub = dep.subsTail;
    if (prevSub !== undefined && prevSub.version === version && prevSub.sub === sub) return;
    const newLink = sub.depsTail = dep.subsTail = {
      version, dep, sub, prevDep, nextDep, prevSub, nextSub: undefined,
    };
    if (nextDep !== undefined) nextDep.prevDep = newLink;
    if (prevDep !== undefined) prevDep.nextDep = newLink; else sub.deps = newLink;
    if (prevSub !== undefined) prevSub.nextSub = newLink; else dep.subs = newLink;
  }

  function unlink(link: any, sub: any = link.sub): any {
    const { dep, prevDep, nextDep, nextSub, prevSub } = link;
    if (nextDep !== undefined) nextDep.prevDep = prevDep; else sub.depsTail = prevDep;
    if (prevDep !== undefined) prevDep.nextDep = nextDep; else sub.deps = nextDep;
    if (nextSub !== undefined) nextSub.prevSub = prevSub; else dep.subsTail = prevSub;
    if (prevSub !== undefined) prevSub.nextSub = nextSub;
    else if ((dep.subs = nextSub) === undefined) unwatched(dep);
    return nextDep;
  }

  function propagate(link: any, innerWrite: boolean): void {
    let next = link.nextSub, stack: { value: any; prev: any } | undefined;
    top: do {
      const sub = link.sub;
      let flags = sub.flags;
      if (!(flags & (RecursedCheck | Recursed | Dirty | Pending))) {
        sub.flags = flags | Pending;
        if (innerWrite) sub.flags |= Recursed;
      } else if (!(flags & (RecursedCheck | Recursed))) {
        flags = None;
      } else if (!(flags & RecursedCheck)) {
        sub.flags = (flags & ~Recursed) | Pending;
      } else if (!(flags & (Dirty | Pending)) && isValidLink(link, sub)) {
        sub.flags = flags | Recursed | Pending;
        flags &= Mutable;
      } else flags = None;
      if (flags & Watching) notify(sub);
      if (flags & Mutable) {
        const subSubs = sub.subs;
        if (subSubs !== undefined) {
          const nextSub = (link = subSubs).nextSub;
          if (nextSub !== undefined) { stack = { value: next, prev: stack }; next = nextSub; }
          continue;
        }
      }
      if ((link = next) !== undefined) { next = link.nextSub; continue; }
      while (stack !== undefined) {
        link = stack.value; stack = stack.prev;
        if (link !== undefined) { next = link.nextSub; continue top; }
      }
      break;
    } while (true);
  }

  function checkDirty(link: any, sub: any): boolean {
    let stack: { value: any; prev: any } | undefined, checkDepth = 0, dirty = false;
    top: do {
      const dep = link.dep, flags = dep.flags;
      if (sub.flags & Dirty) dirty = true;
      else if ((flags & (Mutable | Dirty)) === (Mutable | Dirty)) {
        const subs = dep.subs;
        if (update(dep)) {
          if (subs.nextSub !== undefined) shallowPropagate(subs);
          dirty = true;
        }
      } else if ((flags & (Mutable | Pending)) === (Mutable | Pending)) {
        stack = { value: link, prev: stack };
        link = dep.deps; sub = dep; ++checkDepth; continue;
      }
      if (!dirty) {
        const nextDep = link.nextDep;
        if (nextDep !== undefined) { link = nextDep; continue; }
      }
      while (checkDepth--) {
        link = stack!.value; stack = stack!.prev;
        if (dirty) {
          const subs = sub.subs;
          if (update(sub)) {
            if (subs.nextSub !== undefined) shallowPropagate(subs);
            sub = link.sub; continue;
          }
          dirty = false;
        } else sub.flags &= ~Pending;
        sub = link.sub;
        const nextDep = link.nextDep;
        if (nextDep !== undefined) { link = nextDep; continue top; }
      }
      return dirty && !!sub.flags;
    } while (true);
  }

  function shallowPropagate(link: any): void {
    do {
      const sub = link.sub, flags = sub.flags;
      if ((flags & (Pending | Dirty)) === Pending) {
        sub.flags = flags | Dirty;
        if ((flags & (Watching | RecursedCheck)) === Watching) notify(sub);
      }
    } while ((link = link.nextSub) !== undefined);
  }

  function isValidLink(checkLink: any, sub: any): boolean {
    let link = sub.depsTail;
    while (link !== undefined) {
      if (link === checkLink) return true;
      link = link.prevDep;
    }
    return false;
  }
}

let cycle = 0, runDepth = 0, batchDepth = 0, notifyIndex = 0, queuedLength = 0;
let activeSub: any;
const queued: any[] = [];

const { link, unlink, propagate, checkDirty, shallowPropagate } = createReactiveSystem({
  update(node: any) {
    if ('getter' in node) return updateComputed(node);
    if ('currentValue' in node) return updateSignal(node);
    node.flags = Mutable; return true;
  },
  notify(effect: any) {
    let insertIndex = queuedLength, firstInsertedIndex = insertIndex;
    do {
      queued[insertIndex++] = effect;
      effect.flags &= ~Watching;
      effect = effect.subs?.sub;
      if (effect === undefined || !(effect.flags & Watching)) break;
    } while (true);
    queuedLength = insertIndex;
    while (firstInsertedIndex < --insertIndex) {
      const left = queued[firstInsertedIndex];
      queued[firstInsertedIndex++] = queued[insertIndex];
      queued[insertIndex] = left;
    }
  },
  unwatched(node: any) {
    if ('getter' in node) {
      if (node.depsTail !== undefined) {
        node.flags = Mutable | Dirty;
        disposeAllDepsInReverse(node);
      }
    } else if ('currentValue' in node) {
    } else if ('fn' in node) {
      effectOper.call(node);
    } else {
      effectScopeOper.call(node);
    }
  },
});

// ============================================================================
// Public reactivity API — signal, computed, effect, effectScope, batch
// ============================================================================

/** Creates a reactive signal. */
export function signal<T>(initialValue: T): Signal<T> {
  return signalOper.bind({
    currentValue: initialValue, pendingValue: initialValue,
    subs: undefined, subsTail: undefined, flags: Mutable,
  }) as unknown as Signal<T>;
}

/** Derived value, recomputed lazily on read after a dep changes. The getter receives the previous value. */
export function computed<T>(getter: (oldValue?: T) => T): ReadonlySignal<T> {
  return computedOper.bind({
    value: undefined, subs: undefined, subsTail: undefined,
    deps: undefined, depsTail: undefined, flags: None, getter,
  }) as unknown as ReadonlySignal<T>;
}

/**
 * Runs `fn` reactively; re-executes when tracked deps change. `fn` may return
 * a cleanup function, run before the next re-execution and on dispose.
 * Returns the disposer.
 */
export function effect(fn: () => void | (() => void)): () => void {
  if (typeof fn !== 'function') {
    console.error('[sigpro] effect() expects a function, got', typeof fn);
    return () => { };
  }
  const e: any = {
    fn, cleanup: undefined,
    subs: undefined, subsTail: undefined,
    deps: undefined, depsTail: undefined,
    flags: Watching | RecursedCheck,
  };
  const prevSub = activeSub;
  activeSub = e;
  if (prevSub !== undefined) { link(e, prevSub, 0); prevSub.flags |= HasChildEffect; }
  try {
    ++runDepth;
    const r = e.fn();
    e.cleanup = typeof r === 'function' ? r : undefined;
  } catch (err) {
    e.flags = None;
    disposeAllDepsInReverse(e);
    reportError(err, e.fn);
  } finally {
    --runDepth; activeSub = prevSub;
    e.flags &= ~RecursedCheck;
  }
  return effectOper.bind(e) as unknown as () => void;
}

/**
 * Groups everything created inside `fn` (effects, computed deps) under one
 * disposable scope. The return value of `fn` is discarded — use a closure if
 * you need it out. Returns the scope disposer.
 */
export function effectScope(fn: () => void): () => void {
  const e: any = {
    deps: undefined, depsTail: undefined,
    subs: undefined, subsTail: undefined, flags: Mutable,
  };
  const prevSub = activeSub;
  activeSub = e;
  if (prevSub !== undefined) { link(e, prevSub, 0); prevSub.flags |= HasChildEffect; }
  try { fn(); }
  catch (err) {
    activeSub = prevSub;
    effectScopeOper.call(e);
    throw err;
  }
  finally { activeSub = prevSub; }
  return effectScopeOper.bind(e) as unknown as () => void;
}

/** Batches signal writes into a single flush at the end of `fn`. */
export function batch<T>(fn: () => T): T {
  ++batchDepth;
  try { return fn(); }
  finally { if (!--batchDepth) flush(); }
}

// ============================================================================
// Scheduler & disposal — internal (update, run, flush, oper bindings)
// ============================================================================

function updateComputed(c: any): boolean {
  if (c.flags & HasChildEffect) {
    let link = c.depsTail;
    while (link !== undefined) {
      const prev = link.prevDep, dep = link.dep;
      if (!('getter' in dep) && !('currentValue' in dep)) unlink(link, c);
      link = prev;
    }
  }
  c.depsTail = undefined;
  c.flags = Mutable | RecursedCheck;
  const prevSub = activeSub;
  activeSub = c;
  try {
    ++cycle;
    const oldValue = c.value;
    return !Object.is(oldValue, (c.value = c.getter(oldValue)));
  } finally {
    activeSub = prevSub;
    c.flags &= ~RecursedCheck;
    purgeDeps(c);
  }
}

function updateSignal(s: any): boolean {
  s.flags = Mutable;
  return !Object.is(s.currentValue, (s.currentValue = s.pendingValue));
}

function run(e: any): void {
  const flags = e.flags;
  if (flags & Dirty || (flags & Pending && checkDirty(e.deps, e))) {
    if (flags & HasChildEffect) {
      let link = e.depsTail;
      while (link !== undefined) {
        const prev = link.prevDep, dep = link.dep;
        if (!('getter' in dep) && !('currentValue' in dep)) unlink(link, e);
        link = prev;
      }
    }
    if (e.cleanup) { runCleanup(e); if (!e.flags) return; }
    e.depsTail = undefined;
    e.flags = Watching | RecursedCheck;
    const prevSub = activeSub;
    activeSub = e;
    try {
      ++cycle; ++runDepth;
      const r = e.fn();
      e.cleanup = typeof r === 'function' ? r : undefined;
    } catch (err) {
      e.flags = None;
      disposeAllDepsInReverse(e);
      reportError(err, e.fn);
    } finally {
      --runDepth; activeSub = prevSub;
      e.flags &= ~RecursedCheck;
      purgeDeps(e);
    }
  } else if (e.deps !== undefined) {
    e.flags = Watching | (flags & HasChildEffect);
  }
}

function flush(): void {
  try {
    while (notifyIndex < queuedLength) {
      const effect = queued[notifyIndex];
      queued[notifyIndex++] = undefined;
      run(effect);
    }
  } finally {
    while (notifyIndex < queuedLength) {
      const effect = queued[notifyIndex];
      queued[notifyIndex++] = undefined;
      effect.flags |= Watching | Recursed;
    }
    notifyIndex = 0;
    queuedLength = 0;
    if (queued.length > 64) queued.length = 64;
  }
}

function computedOper(this: any): any {
  const flags = this.flags;
  if (flags & Dirty || (flags & Pending && (checkDirty(this.deps, this) || (this.flags = flags & ~Pending, false)))) {
    if (updateComputed(this)) {
      const subs = this.subs;
      if (subs !== undefined) shallowPropagate(subs);
    }
  } else if (!flags) {
    this.flags = Mutable | RecursedCheck;
    const prevSub = activeSub;
    activeSub = this;
    try { this.value = this.getter(); }
    finally { activeSub = prevSub; this.flags &= ~RecursedCheck; }
  }
  const sub = activeSub;
  if (sub !== undefined) link(this, sub, cycle);
  return this.value;
}

function signalOper(this: any, ...value: any[]): any {
  if (value.length) {
    if (!Object.is(this.pendingValue, (this.pendingValue = value[0]))) {
      this.flags = Mutable | Dirty;
      const subs = this.subs;
      if (subs !== undefined) {
        propagate(subs, !!runDepth);
        if (!batchDepth) flush();
      }
    }
  } else {
    if (this.flags & Dirty) {
      if (updateSignal(this)) {
        const subs = this.subs;
        if (subs !== undefined) shallowPropagate(subs);
      }
    }
    const sub = activeSub;
    if (sub !== undefined) link(this, sub, cycle);
    return this.currentValue;
  }
}

function runCleanup(e: any): void {
  const cleanup = e.cleanup;
  e.cleanup = undefined;
  const prevSub = activeSub;
  activeSub = undefined;
  try { cleanup(); }
  finally { activeSub = prevSub; }
}

function effectOper(this: any): void {
  effectScopeOper.call(this);
  if (this.cleanup) runCleanup(this);
}

function effectScopeOper(this: any): void {
  this.flags = None;
  disposeAllDepsInReverse(this);
  const sub = this.subs;
  if (sub !== undefined) unlink(sub);
}

function disposeAllDepsInReverse(sub: any): void {
  let link = sub.depsTail;
  while (link !== undefined) {
    const prev = link.prevDep;
    unlink(link, sub);
    link = prev;
  }
}

function purgeDeps(sub: any): void {
  const depsTail = sub.depsTail;
  let dep = depsTail !== undefined ? depsTail.nextDep : sub.deps;
  while (dep !== undefined) dep = unlink(dep, sub);
}

// ============================================================================
// Reactive utilities — untrack, onMount, watch, local
// ============================================================================

/** Runs `fn` without tracking its reads as dependencies. */
export function untrack<T>(fn: () => T): T {
  const prev = activeSub;
  activeSub = undefined;
  try { return fn(); }
  finally { activeSub = prev; }
}

/** Runs `fn` once, untracked, when the surrounding effect/scope is created. May return a cleanup run on dispose. Returns the disposer. */
export function onMount(fn: () => void | (() => void)): () => void {
  return effect(() => {
    const cleanup = untrack(fn);
    return typeof cleanup === 'function' ? cleanup : undefined;
  });
}

/**
 * Calls `cb(value, oldValue)` whenever the tracked source changes. Skips the
 * initial run unless `{ immediate: true }`. The callback runs untracked.
 * Returns the disposer.
 */
export function watch<T>(
  source: Signal<T> | ReadonlySignal<T>,
  cb: (value: T, oldValue: T | undefined) => void,
  { immediate = false }: { immediate?: boolean } = {},
): () => void {
  let prev: T | undefined, first = true;
  return effect(() => {
    const value = source();
    if (first) {
      first = false;
      prev = value;
      if (immediate) untrack(() => cb(value, undefined));
      return;
    }
    if (Object.is(prev, value)) return;
    const old = prev;
    prev = value;
    untrack(() => cb(value, old));
  });
}

/** Signal persisted to `localStorage` under `key` (JSON). Falls back to `initial` when missing/unparseable. */
export function local<T>(key: string, initial: T): Signal<T> {
  const store = typeof localStorage !== 'undefined' ? localStorage : null;
  let raw: string | null = null;
  if (store) { try { raw = store.getItem(key); } catch {} }
  let value = initial, last: string | null = null;
  if (raw !== null) { try { value = JSON.parse(raw); last = raw; } catch {} }

  const s = signal(value);
  return ((...args: any[]) => {
    if (!args.length) return s();
    const next = args[0];
    if (!Object.is(untrack(s), next)) s(next);
    try {
      const json = JSON.stringify(untrack(s));
      if (json !== last && store) { store.setItem(key, json as string); last = json; }
    } catch {}
  }) as Signal<T>;
}

// ============================================================================
// DOM rendering — h(), mount/unmount (tag helpers: sigpro/tags)
// URL attributes are sanitised (http/https/mailto/tel/blob only), innerHTML /
// outerHTML / srcdoc are ignored, event listeners are tracked and cleaned up
// with their node.
// ============================================================================

const DOC = (typeof document !== 'undefined' ? document : null) as Document;

const SVG_NS = 'http://www.w3.org/2000/svg';
const SVG_TAGS = new Set(
  ('svg path circle rect line polyline polygon g defs text textPath tspan use symbol image marker ellipse ' +
    'foreignObject clipPath mask linearGradient radialGradient pattern filter stop ' +
    'animate animateMotion animateTransform view desc metadata title switch ' +
    'feGaussianBlur feOffset feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix ' +
    'feDiffuseLighting feDisplacementMap feDistantLight feFlood feFuncA feFuncB feFuncG feFuncR ' +
    'feImage feMerge feMergeNode feMorphology fePointLight feSpecularLighting feSpotLight feTile feTurbulence'
  ).split(' ')
);

const BOOLEAN_PROPS = new Set([
  'allowFullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls',
  'defer', 'disabled', 'formNoValidate', 'hidden', 'inert', 'loop', 'multiple',
  'muted', 'noValidate', 'open', 'playsInline', 'readOnly', 'required', 'reversed', 'selected',
]);

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'poster', 'data', 'xlink:href']);

type AugNode = Node & {
  _stopScope?: (() => void) | null;
  _cln?: Array<() => void> | null;
};

type AugElement = Element & AugNode & {
  _lastStyle?: any;
  [key: string]: any;
};

function setAttr(el: AugElement, key: string, res: any, isSVG: boolean): void {
  const k = key.toLowerCase();
  if (k === 'innerhtml' || k === 'outerhtml' || k === 'srcdoc') return;
  if (k.startsWith('on') && res != null && res !== false) return;
  if (URL_ATTRS.has(k) && res != null && res !== false) {
    if (typeof res !== 'string') return;
    try {
      const proto = new URL(res, 'https://placeholder.invalid/').protocol;
      const safeData = proto === 'data:' && k === 'src' &&
        /^(img|source|video|audio|track|input)$/i.test(el.tagName) &&
        /^data:image\/(png|jpe?g|gif|webp|avif|bmp);/i.test(res.trim());
      if (!/^(https?|mailto|tel|blob):$/.test(proto) && !safeData) return;
    } catch { return; }
  }
  if (key === 'class' || key === 'className') {
    if (isSVG) {
      if (res == null || res === false) el.removeAttribute('class');
      else el.setAttribute('class', res === true ? '' : res);
    } else {
      el.className = res ?? '';
    }
    return;
  }
  if (BOOLEAN_PROPS.has(key) && !isSVG && key in el) {
    const on = res != null && res !== false;
    (el as any)[key] = on;
    if (on) el.setAttribute(key, '');
    else el.removeAttribute(key);
    return;
  }
  if (res == null || res === false) {
    if (key === 'style') el._lastStyle = undefined;
    el.removeAttribute(key);
    return;
  }
  if (key === 'style') {
    const prev = el._lastStyle;
    if (typeof res === 'string') {
      if (prev !== undefined) el.removeAttribute('style');
      el.setAttribute('style', res);
      el._lastStyle = res;
      return;
    }
    if (typeof res === 'object') {
      if (prev !== undefined && typeof prev !== 'object') {
        el.removeAttribute('style');
      } else if (prev) {
        for (const p in prev) if (!(p in res)) {
          if (p.startsWith('--')) el.style.removeProperty(p);
          else (el.style as any)[p] = '';
        }
      }
      for (const p in res) {
        const v = res[p];
        if (p.startsWith('--')) {
          if (v == null || v === false) el.style.removeProperty(p);
          else el.style.setProperty(p, String(v));
        } else {
          (el.style as any)[p] = v == null || v === false ? '' : String(v);
        }
      }
      el._lastStyle = { ...res };
      return;
    }
  }
  if (isSVG) {
    el.setAttribute(key, res === true ? '' : res);
    return;
  }
  if (key in el && typeof el[key] !== 'function') el[key] = res;
  else el.setAttribute(key, res === true ? '' : res);
}

function cleanupNode(n: any): void {
  const stack: any[] = [n];
  while (stack.length) {
    const node = stack.pop();
    if (node._stopScope) { node._stopScope(); node._stopScope = null; }
    if (node._cln) { for (const f of node._cln) f(); node._cln = null; }
    const children = node.childNodes;
    for (let i = 0, len = children.length; i < len; i++) stack.push(children[i]);
  }
}

/**
 * Creates an HTML/SVG element (string tag), renders a component (function
 * tag), or returns a ready-made node as-is. The second argument may be a
 * child (Node/array/primitive) instead of props.
 */
export function h(tag: string, props?: Props | Child | null, ...children: Child[]): Element;
export function h<P extends object>(tag: Component<P>, props?: P | Child | null, ...children: Child[]): Node | Node[] | null;
export function h(tag: Node): Node;
export function h(tag: any, props: any = {}, ...children: any[]): any {
  if (tag == null) {
    console.error('[sigpro] h() called with no tag');
    return DOC.createComment('invalid tag');
  }

  if (typeof Node !== 'undefined' && tag instanceof Node) return tag;

  if (typeof tag === 'function') {
    let element: any, failed = false;
    const stop = effectScope(() => {
      try {
        element = tag(props, children);
      } catch (err) {
        failed = true;
        reportError(err, tag);
        element = DOC.createComment('error');
      }
    });
    if (failed) {
      stop();
      return element;
    }
    const mark = (n: any): void => {
      if (n instanceof Node) (n as AugNode)._stopScope = stop;
      else if (Array.isArray(n)) n.forEach(mark);
    };
    mark(element);
    return element;
  }

  if (typeof tag !== 'string') {
    console.error('[sigpro] h() tag must be string or function, got', typeof tag);
    return DOC.createComment('invalid tag');
  }

  if (
    props instanceof Node ||
    Array.isArray(props) ||
    (props !== null && typeof props !== 'object')
  ) {
    children = [props, ...children];
    props = {};
  }

  const isSVG = SVG_TAGS.has(tag);
  const el: AugElement = isSVG ? DOC.createElementNS(SVG_NS, tag) : DOC.createElement(tag) as AugElement;

  let deferredSelectValue: any;
  const keepCleanup = (stop: () => void): void => {
    (el._cln || (el._cln = [])).push(stop);
  };

  for (const key of Object.keys(props || {})) {
    const val = props[key];

    if (key === 'ref') {
      if (typeof val === 'function') val(el);
      else if (val != null && typeof val === 'object') val.current = el;
      continue;
    }

    if (key === 'bind') {
      const s = typeof val === 'function' ? val : signal(val);
      const type = props.type;
      const isCheck = type === 'checkbox';
      const isRadio = type === 'radio';
      const isSelect = tag === 'select';
      const eventType = (isCheck || isRadio || isSelect) ? 'change' : 'input';
      const handler = (e: any) => s(e.target[isCheck ? 'checked' : 'value']);
      if (isRadio) {
        keepCleanup(effect(() => setAttr(el, 'checked', s() === el.value, isSVG)));
      } else {
        const attr = isCheck ? 'checked' : 'value';
        keepCleanup(effect(() => setAttr(el, attr, s(), isSVG)));
      }
      el.addEventListener(eventType, handler);
      (el._cln || (el._cln = [])).push(() => el.removeEventListener(eventType, handler));
      continue;
    }

    if (tag === 'select' && key === 'value') {
      deferredSelectValue = val;
      continue;
    }

    if (key.startsWith('on')) {
      const ev = key.slice(2).toLowerCase().split('.')[0];
      el.addEventListener(ev, val);
      (el._cln || (el._cln = [])).push(() => el.removeEventListener(ev, val));
    } else if (typeof val === 'function') {
      keepCleanup(effect(() => setAttr(el, key, val(), isSVG)));
    } else {
      setAttr(el, key, val, isSVG);
    }
  }

  if (tag === 'a' && el.target === '_blank' && !el.rel) {
    el.rel = 'noopener noreferrer';
  }

  const append = (c: any): void => {
    if (Array.isArray(c)) { for (const x of c) append(x); return; }
    if (c == null || c === false || c === true) return;

    if (typeof c === 'function') {
      const anchor = DOC.createComment('');
      el.appendChild(anchor);
      const stop = effect(() => {
        const res = c();
        const list = Array.isArray(res) ? res : [res];
        const nodes: Node[] = [];
        for (const item of list) {
          if (item == null || item === false || item === true) continue;
          nodes.push(item instanceof Node ? item : DOC.createTextNode(String(item)));
        }
        for (const n of nodes) el.insertBefore(n, anchor);
        return () => {
          for (const n of nodes) {
            cleanupNode(n);
            (n as any).remove();
          }
        };
      });
      (el._cln || (el._cln = [])).push(stop);
      return;
    }

    el.appendChild(c instanceof Node ? c : DOC.createTextNode(String(c)));
  };
  append(children);

  if (deferredSelectValue !== undefined) {
    if (typeof deferredSelectValue === 'function') {
      keepCleanup(effect(() => setAttr(el, 'value', deferredSelectValue(), isSVG)));
    } else {
      setAttr(el, 'value', deferredSelectValue, isSVG);
    }
  }

  return el;
}

/**
 * Mounts a component, node or tag string into a target (CSS selector or
 * element), replacing its content. Returns a disposer that stops the root
 * scope and clears the target. No-op disposer when the target is not found.
 */
export function mount(
  component: Component | Node | string,
  target: string | Element,
): () => void {
  const el = typeof target === 'string' ? DOC.querySelector(target) : target;
  if (!el) return () => { };

  let node: any;
  const stopRoot = effectScope(() => { node = (h as any)(component, {}); });

  const nodes = (Array.isArray(node) ? node : [node])
    .filter((n: any) => n != null && n !== false && n !== true)
    .map((n: any) => (n instanceof Node ? n : DOC.createTextNode(String(n))));

  while (el.firstChild) {
    cleanupNode(el.firstChild);
    el.removeChild(el.firstChild);
  }
  for (const n of nodes) el.appendChild(n);

  return () => {
    stopRoot();
    for (const n of nodes) cleanupNode(n);
    el.replaceChildren();
  };
}

/**
 * Recursively disposes scopes/listeners of a node tree and detaches it from
 * its parent. Needed for nodes created outside `h()`/`mount()`.
 */
export function unmount(node: Node): void {
  if (!(node instanceof Node)) return;
  cleanupNode(node);
  if (node.parentNode) node.parentNode.removeChild(node);
}
