/* ============================================================================
 * ignajs.hmr.ts — development-only HMR runtime for the ignajs Vite plugin
 *
 * The Vite plugin wraps top-level component functions in stable proxies keyed
 * by module URL + function name. When a module is updated, the proxy keeps its
 * identity (so router tables and existing imports stay valid) while its
 * implementation points at the new module code. Mounted instances of that
 * component are then re-rendered in place without reloading the page.
 *
 * This module is never imported by production builds.
 * ========================================================================== */

import { effectScope } from './ignajs.js';

type AnyFn = (...args: any[]) => any;

interface Instance {
  proxy: HotComponent;
  args: any[];
  nodes: Node[];
  stop: () => void;
  disposed: boolean;
}

export interface HotComponent {
  (...args: any[]): any;
  __ignajsHmrId: string;
  __ignajsImpl?: AnyFn;
  __ignajsInstances: Set<Instance>;
}

const registry = new Map<string, HotComponent>();

function normalizeUrl(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

function createProxy(id: string): HotComponent {
  const proxy = ((...args: any[]) => {
    return render(proxy, args).result;
  }) as HotComponent;
  proxy.__ignajsHmrId = id;
  proxy.__ignajsInstances = new Set();
  return proxy;
}

/**
 * Registers (or updates) the implementation of a hot component and returns
 * its stable proxy. Called by transformed modules both on initial load and on
 * every HMR re-evaluation.
 */
export function __hot(url: string, name: string, impl: AnyFn): HotComponent {
  const id = `${normalizeUrl(url)}::${name}`;
  let proxy = registry.get(id);
  if (!proxy) {
    proxy = createProxy(id);
    registry.set(id, proxy);
  }
  proxy.__ignajsImpl = impl;
  return proxy;
}

function flattenNodes(value: any): Node[] {
  if (Array.isArray(value)) {
    const out: Node[] = [];
    for (const item of value) out.push(...flattenNodes(item));
    return out;
  }
  if (typeof Node !== 'undefined' && value instanceof Node) return [value];
  return [];
}

function render(proxy: HotComponent, args: any[]): { result: any; instance?: Instance } {
  const impl = proxy.__ignajsImpl;
  if (!impl) {
    console.error('[ignajs/hmr] missing implementation for', proxy.__ignajsHmrId);
    return { result: null };
  }

  let result: any;
  let failed = false;
  const stop = effectScope(() => {
    try {
      result = impl(...args);
    } catch (err) {
      failed = true;
      throw err;
    }
  });

  if (failed) {
    stop();
    return { result: null };
  }

  const nodes = flattenNodes(result);
  if (nodes.length === 0) {
    // Not a DOM component (or rendered nothing): keep behavior transparent.
    stop();
    return { result };
  }

  const instance: Instance = { proxy, args, nodes, stop, disposed: false };
  proxy.__ignajsInstances.add(instance);

  const cleanup = () => disposeInstance(instance);
  for (const node of nodes) {
    const aug = node as any;
    (aug._cln || (aug._cln = [])).push(cleanup);
  }

  return { result, instance };
}

function disposeInstance(instance: Instance): void {
  if (instance.disposed) return;
  instance.disposed = true;
  instance.proxy.__ignajsInstances.delete(instance);
  try {
    instance.stop();
  } catch (err) {
    console.error('[ignajs/hmr] scope disposal failed', err);
  }
}

function cleanupTree(node: Node): void {
  const stack: any[] = [node];
  while (stack.length) {
    const current = stack.pop();
    if (current._stopScope) {
      const stop = current._stopScope;
      current._stopScope = null;
      try { stop(); } catch (err) { console.error('[ignajs/hmr] node scope disposal failed', err); }
    }
    if (current._cln) {
      const cleanups = current._cln;
      current._cln = null;
      for (const fn of cleanups) {
        try { fn(); } catch (err) { console.error('[ignajs/hmr] node cleanup failed', err); }
      }
    }
    const children = current.childNodes;
    for (let i = 0; i < children.length; i++) stack.push(children[i]);
  }
}

function toNode(value: any): Node {
  if (typeof Node !== 'undefined' && value instanceof Node) return value;
  return document.createTextNode(String(value));
}

function replaceInstance(instance: Instance): void {
  if (instance.disposed) return;
  const oldNodes = instance.nodes.filter((node) => node.parentNode);
  if (oldNodes.length === 0) return;

  const parent = oldNodes[0].parentNode!;
  const anchor = document.createComment('ignajs-hmr');

  // Render the new version first so a throwing component does not leave the
  // page empty / broken. Old UI stays alive until the new tree succeeds.
  let rendered: { result: any; instance?: Instance };
  try {
    rendered = render(instance.proxy, instance.args);
  } catch (err) {
    console.error('[ignajs/hmr] re-render failed for', instance.proxy.__ignajsHmrId, err);
    return;
  }

  parent.insertBefore(anchor, oldNodes[0]);
  for (const node of oldNodes) {
    cleanupTree(node);
    node.parentNode?.removeChild(node);
  }
  disposeInstance(instance);

  const newValue = rendered.result;
  const list = Array.isArray(newValue) ? newValue.flat(Infinity) : [newValue];
  for (const item of list) {
    if (item == null || item === false || item === true) continue;
    parent.insertBefore(toNode(item), anchor);
  }
  anchor.parentNode?.removeChild(anchor);
}

/**
 * Applies an HMR update after a module has been re-evaluated. Replaces every
 * mounted instance of every component defined in that module.
 */
export function __update(url: string): void {
  const prefix = `${normalizeUrl(url)}::`;
  for (const [id, proxy] of registry) {
    if (!id.startsWith(prefix)) continue;
    const instances = [...proxy.__ignajsInstances];
    for (const instance of instances) replaceInstance(instance);
  }
}
