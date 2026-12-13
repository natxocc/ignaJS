/// <reference path="./sigpro.virtual.d.ts" />

/**
 * SigPro — Type Definitions (v2.1.x)
 *
 * Mirrors the real runtime API in `src/*.js`. Source of truth is the JS:
 * when an export changes there, change it here too.
 *
 * Module map (see package.json "exports"):
 *   'sigpro'        → src/sigpro.js         core reactivity + h() renderer
 *   'sigpro/router' → src/sigpro.router.js  hash/history router
 *   'sigpro/lang'   → src/sigpro.lang.js    i18n
 *   'sigpro/db'     → src/sigpro.db.js      fetch helper
 *   'sigpro/drag'   → src/sigpro.drag.js    free-move drag + sortable lists
 *   'sigpro/vite'   → src/sigpro.vite.js    file-based routes Vite plugin
 */

// ============================================================================
// Core reactivity — import { ... } from 'sigpro'
// ============================================================================

/** A reactive signal. Call with no args to read, with a value to write. */
export interface Signal<T> {
  (): T;
  (value: T): void;
}

/** A read-only derived value. Call with no args to read. */
export type ReadonlySignal<T> = () => T;

export function signal<T>(initialValue: T): Signal<T>;

/** Derived value, recomputed lazily on read after a dep changes. The getter receives the previous value. */
export function computed<T>(getter: (oldValue?: T) => T): ReadonlySignal<T>;

/**
 * Runs `fn` reactively; re-executes when tracked deps change. `fn` may return
 * a cleanup function, run before the next re-execution and on dispose.
 * Returns the disposer.
 */
export function effect(fn: () => void | (() => void)): () => void;

/**
 * Groups everything created inside `fn` (effects, computed deps) under one
 * disposable scope. The return value of `fn` is discarded — use a closure if
 * you need it out. Returns the scope disposer.
 */
export function effectScope(fn: () => void): () => void;

/** Batches signal writes into a single flush at the end of `fn`. */
export function batch<T>(fn: () => T): T;

/** Runs `fn` without tracking its reads as dependencies. */
export function untrack<T>(fn: () => T): T;

/** Runs `fn` once, untracked, when the surrounding effect/scope is created. May return a cleanup run on dispose. Returns the disposer. */
export function onMount(fn: () => void | (() => void)): () => void;

/**
 * Calls `cb(value, oldValue)` whenever the tracked source changes. Skips the
 * initial run unless `{ immediate: true }`. The callback runs untracked.
 * Returns the disposer.
 */
export function watch<T>(
  source: Signal<T> | ReadonlySignal<T>,
  cb: (value: T, oldValue: T | undefined) => void,
  options?: { immediate?: boolean }
): () => void;

/** Signal persisted to `localStorage` under `key` (JSON). Falls back to `initial` when missing/unparseable. */
export function local<T>(key: string, initial: T): Signal<T>;

/** Sets the global error handler invoked when an effect/component throws. */
export function onError(handler: (err: unknown, where?: unknown) => void): void;

/** Reports an error to the `onError` handler. Called internally; rarely used directly. */
export function reportError(err: unknown, where?: unknown): void;

// ============================================================================
// DOM rendering — h(), mount(), unmount(), teleport(), slots()
// ============================================================================

/** Static value or reactive getter. */
export type PropValue<T = any> = T | (() => T);

/**
 * Props accepted by `h()` and the tag helpers installed by `exposeTags()`.
 *
 * Special keys:
 * - `ref`: function or `{ current }` object, receives the element once.
 * - `bind`: two-way binding between a signal (or initial value) and a form
 *   control — input/textarea use the `input` event, checkbox/radio/select use
 *   `change`. Pitfall: `<select>` loses the initial signal value; also pass a
 *   `value` prop.
 * - `on*`: DOM listeners. The key may carry dot-suffix modifiers that wrap the
 *   handler, e.g. `'onclick.prevent'`, `'oninput.debounce(300)'`,
 *   `'onkeydown.key(\'Enter\')'`. Available: prevent, stop, self, once,
 *   contextmenu, rightclick, enter, escape, debounce(ms), key(name). Args in
 *   parentheses are parsed as a JSON array (quote string args with ').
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

/**
 * Creates an HTML/SVG element (string tag), renders a component (function
 * tag), or returns a ready-made node as-is. The second argument may be a
 * child (Node/array/primitive) instead of props.
 */
export function h(tag: string, props?: Props | Child | null, ...children: Child[]): Element;
export function h<P extends object>(tag: Component<P>, props?: P | Child | null, ...children: Child[]): Node | Node[] | null;
export function h(tag: Node): Node;

/**
 * Normalizes children into a `Slots` map.
 *
 * - An array with a single plain-object element passes that object through as
 *   the slots map: `slots([{ header: fn, footer: fn }])`.
 * - Anything else is wrapped as `{ default: () => children }`.
 *
 * Pitfall: passing a named map directly (`slots({ header })`) wraps it into
 * `default` instead of passing through — wrap it in an array.
 */
export function slots(children: Child[] | Slots): Slots;

/** A slot: a function returning the rendered content when called. */
export type Slot = () => Child | Child[];

/** Map of slot names to slot functions. */
export type Slots = Record<string, Slot>;

/** Tag helper installed on `target` (default `window`) by `exposeTags()`. */
export type TagHelper = (props?: Props | Child | null, ...children: Child[]) => Element;

/** Registers all standard HTML tag names as globals on `target` (default `window`). Call once at startup. */
export function exposeTags(target?: any): void;

/**
 * Mounts a component, node or tag string into a target (CSS selector or
 * element), replacing its content. Returns a disposer that stops the root
 * scope and clears the target. No-op disposer when the target is not found.
 */
export function mount(
  component: Component | Node | string,
  target: string | Element
): () => void;

/**
 * Recursively disposes scopes/listeners of a node tree and detaches it from
 * its parent. Needed for nodes created outside `h()`/`mount()`.
 */
export function unmount(node: Node): void;

/**
 * Renders content into a floating target (default `document.body`), replacing
 * it on every call. Returns the setter: pass a component function to render,
 * or anything falsy-producing to clear. Target must be an Element (not a
 * selector). Useful for modals/toasts that must escape parent overflow.
 */
export function teleport(target?: HTMLElement): (fn: () => Node | Node[] | null) => void;

// ============================================================================
// Gesture / interaction helpers — exported from 'sigpro'
// ============================================================================

/**
 * Swipe detector (touch + mouse). Returns a directive: call it with an element
 * to attach listeners. `fn` is required at runtime despite the optional type.
 */
export function onSwipe(
  dir: 'x' | 'y',
  opts?: { distance?: number; threshold?: number },
  fn?: (e: Event) => void
): (el: Element) => void;

/** Pull-down refresh detector (touch). Returns a directive. `fn` is required at runtime. */
export function onPullRefresh(threshold?: number, fn?: (e: Event) => void): (el: Element) => void;

/**
 * Mouse-drag resizer for an element. Returns reactive size signals.
 * When `handle` is given, only drags starting inside it count.
 */
export function resize(
  el: Element,
  opts?: {
    axis?: 'x' | 'y' | 'both';
    min?: number;
    max?: number;
    handle?: Element;
    onStart?: () => void;
    onResize?: (size: { w: number; h: number }) => void;
    onEnd?: () => void;
  }
): { w: Signal<number>; h: Signal<number> };

// ============================================================================
// Router — import { ... } from 'sigpro/router'
// ============================================================================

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

export const router: RouterStatic;

/**
 * Switches between `'hash'` (default, `#/...`) and `'history'` (clean URLs).
 * Anything else is a no-op. Only one navigation listener is ever active.
 */
export function setRouterMode(mode: 'hash' | 'history'): void;

/** Current path signal. Hash mode: without leading `#`. History mode: pathname + search. */
export const currentPath: Signal<string>;

/** Params of the matched route (`:name` segments), replaced on every navigation. */
export const routerParams: Signal<Record<string, string>>;

// ============================================================================
// i18n — import { ... } from 'sigpro/lang'
// ============================================================================

/** Active locale signal (default `'en'`). */
export const currentLocale: Signal<string>;

/** Registers translations for one or more locales. @example addLang({ en: { hello: "Hello" }, es: { hello: "Hola" } }) */
export function addLang(obj: Record<string, Record<string, string>>): void;

/** Sets the active locale — no-op if that locale has no registered translations. */
export function setLocale(locale: string): void;

/** Reactive translation getter: `t('key')` returns a signal-like read function; falls back to the key itself. */
export function t(key: string): () => string;

// ============================================================================
// HTTP — import { db } from 'sigpro/db'
// ============================================================================

/** Error thrown on non-2xx responses, augmented with `status` and `statusText`. */
export interface DbError extends Error {
  status: number;
  statusText: string;
}

/**
 * Fetch helper. GET when `data` is null/undefined, POST otherwise. Calls
 * `loading(true/false)` around the request (finally). Pass an AbortSignal to cancel.
 *
 * `data` encoding: plain object/array/primitive → JSON; FormData → multipart;
 * Blob/File → binary; URLSearchParams → urlencoded. Response parsed as JSON;
 * 204/205 resolve to `null`.
 */
export function db<T = any>(
  url: string,
  data?: any | null,
  loading?: ((loading: boolean) => void) | null,
  abortSignal?: AbortSignal | null
): Promise<T>;

// ============================================================================
// Drag & drop — import { ... } from 'sigpro/drag'
// ============================================================================

/** Handle selector for drag interactions: CSS selector, element, or predicate `(target, root) => boolean`. */
export type HandleMatcher = string | Element | ((target: EventTarget, root: Element) => boolean);

/** Options for free-move dragging (`drag` without `items`). */
export interface DragOptions {
  /** Only drags starting on this handle count. Default: whole element. */
  handle?: HandleMatcher;
  /** Static or reactive disable. Default false. */
  disabled?: boolean | (() => boolean);
  /** Px of movement before a drag starts. Default 4. */
  threshold?: number;
  /** Clamp the dragged position to these bounds. Default null (unbounded). */
  bounds?: 'window' | 'parent' | string | Element | null;
  /** Constrain movement axis. Default 'both'. */
  axis?: 'x' | 'y' | 'both';
  /** Snap to a grid: number for both axes, or [gx, gy]. Default null. */
  grid?: number | [number, number] | null;
  /** true (default): position via style.translate; false: left/top (forces position:relative if static). */
  useTransform?: boolean;
  /** Default 'grab'. */
  cursor?: string;
  /** Default 'grabbing'. */
  activeCursor?: string;
  /** Class added while dragging. Default 'dragging'; falsy disables it. */
  dragClass?: string;
  /** Initial position. Default { x: 0, y: 0 }. */
  initial?: { x?: number; y?: number };
  /** stopPropagation on pointerdown. Default true. */
  stopPropagation?: boolean;
  /** Return false to cancel the drag before it starts. */
  onStart?: (pos: { x: number; y: number }, el: Element) => void | false;
  onMove?: (pos: { x: number; y: number }, el: Element) => void;
  onEnd?: (pos: { x: number; y: number }, el: Element) => void;
}

/** Handle returned by `drag()`: reactive position + lifecycle. */
export interface DragHandle {
  /** X position signal (px). */
  x: Signal<number>;
  /** Y position signal (px). */
  y: Signal<number>;
  /** True while actively dragging. */
  dragging: Signal<boolean>;
  /** Jump to an absolute position (clamped to bounds). */
  setPosition(nx: number, ny: number): void;
  /** Detach the pointerdown listener. Position effects keep running until their scope stops. */
  destroy(): void;
}

/** Free-move drag: positions `el` reactively via translate/left-top. Returns null for invalid elements. */
export function drag(el: Element | null | undefined, opts?: DragOptions): DragHandle | null;

/** h()-style directive wrapper around `drag()`; also registers the disposer on the element's cleanup list. */
export const vDrag: (opts?: DragOptions) => (el: Element) => DragHandle | null;

/** Session object passed to sortable callbacks. */
export interface SortableSession<T = any> {
  item: T;
  fromIdx: number;
  targetIdx: number;
  fromList: Element;
  targetList: Element;
  keyVal: any;
}

/** Options for reorderable lists (`sortable`, or `drag()` when `items` is set). */
export interface SortableOptions<T = any> {
  /** Required: read/write signal holding the item array. It is mutated in place on drop (new array written back). */
  items: Signal<T[]>;
  /** Item identity: property name or function `(item, idx) => key`. Default 'id'. */
  key?: string | ((item: T, idx: number) => PropertyKey);
  /** Containers sharing a group can exchange items. Default 'default'. */
  group?: string;
  handle?: HandleMatcher;
  disabled?: boolean | (() => boolean);
  threshold?: number;
  stopPropagation?: boolean;
  onStart?: (session: SortableSession<T>) => void;
  onMove?: (session: SortableSession<T>, e: PointerEvent) => void;
  onEnd?: (session: SortableSession<T>) => void;
  /** Fired after the items signal is written. Cross-list moves fire it on both containers (with `otherList`). */
  onChange?: (info: { item: T; from: number; to: number; list: Element; otherList?: Element }) => void;
}

/** Sortable list reorderer. Items must carry the `data-drag-item` attribute to be draggable — render them with it. Returns a disposer. */
export function sortable<T = any>(container: Element, opts: SortableOptions<T>): { destroy(): void };

// ============================================================================
// Vite plugin — import { sigproRouter } from 'sigpro/vite'
// ============================================================================

/**
 * File-based routes Vite plugin (returns a Vite plugin object). Scans
 * `pagesDir` (default `src/pages`) for .js/.jsx/.ts/.tsx files, skipping names
 * starting with `_` and any file containing `.store.`. Generates the virtual
 * module `virtual:sigpro-routes` exporting `routes`; `[param].js` becomes
 * `:param`, `[...rest].js` becomes `*`, and a catch-all 404 route is appended.
 * Page files also get HMR wiring (full-reload on add/unlink, hot-swap of the
 * active page in dev).
 */
export function sigproRouter(opts?: { pagesDir?: string }): any;

// The `virtual:sigpro-routes` ambient module lives in sigpro.virtual.d.ts
// (TypeScript only registers ambient modules from script-type files).

// ============================================================================
// Global augmentation — tag helpers exist on window after exposeTags()
// ============================================================================

declare global {
  interface Window {
    a: TagHelper; abbr: TagHelper; article: TagHelper; aside: TagHelper;
    audio: TagHelper; b: TagHelper; blockquote: TagHelper; br: TagHelper;
    button: TagHelper; canvas: TagHelper; caption: TagHelper; cite: TagHelper;
    code: TagHelper; col: TagHelper; colgroup: TagHelper; datalist: TagHelper;
    dd: TagHelper; del: TagHelper; details: TagHelper; dfn: TagHelper;
    dialog: TagHelper; div: TagHelper; dl: TagHelper; dt: TagHelper;
    em: TagHelper; embed: TagHelper; fieldset: TagHelper; figcaption: TagHelper;
    figure: TagHelper; footer: TagHelper; form: TagHelper; h1: TagHelper;
    h2: TagHelper; h3: TagHelper; h4: TagHelper; h5: TagHelper; h6: TagHelper;
    header: TagHelper; hr: TagHelper; i: TagHelper; iframe: TagHelper;
    img: TagHelper; input: TagHelper; ins: TagHelper; kbd: TagHelper;
    label: TagHelper; legend: TagHelper; li: TagHelper; main: TagHelper;
    mark: TagHelper; meter: TagHelper; nav: TagHelper; object: TagHelper;
    ol: TagHelper; optgroup: TagHelper; option: TagHelper; output: TagHelper;
    p: TagHelper; picture: TagHelper; pre: TagHelper; progress: TagHelper;
    section: TagHelper; select: TagHelper; slot: TagHelper; small: TagHelper;
    source: TagHelper; span: TagHelper; strong: TagHelper; sub: TagHelper;
    summary: TagHelper; sup: TagHelper; table: TagHelper;
    tbody: TagHelper; td: TagHelper; template: TagHelper; textarea: TagHelper;
    tfoot: TagHelper; th: TagHelper; thead: TagHelper; time: TagHelper;
    tr: TagHelper; u: TagHelper; ul: TagHelper; video: TagHelper;
  }
}
