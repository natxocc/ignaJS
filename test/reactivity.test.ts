// Reactivity core: signal / computed / effect / batch / watch / untrack / local / scope.
import './helpers/dom.ts'; // must precede sigpro import (DOC captured at evaluation)
import { describe, test, expect } from 'bun:test';
import {
  signal, computed, effect, batch, watch, untrack, local, effectScope, onError,
} from '../src/sigpro.ts';

describe('signal', () => {
  test('reads and writes; effects re-run synchronously on change', () => {
    const s = signal(1);
    let runs = 0;
    effect(() => { s(); runs++; });
    expect(runs).toBe(1);
    s(2);
    expect(runs).toBe(2);
    expect(s()).toBe(2);
  });

  test('writing an equal value (Object.is) does not notify', () => {
    const s = signal(1);
    let runs = 0;
    effect(() => { s(); runs++; });
    s(1); // same
    expect(runs).toBe(1);
    const nan = signal(NaN);
    nan(NaN); // Object.is(NaN, NaN) === true
    expect(nan()).toBeNaN();
  });

  test('disposer stops updates', () => {
    const s = signal(0);
    let runs = 0;
    const stop = effect(() => { s(); runs++; });
    s(1);
    stop();
    s(2);
    expect(runs).toBe(2); // initial + one change, nothing after dispose
  });
});

describe('computed', () => {
  test('lazy: getter not called until read; cached while deps unchanged', () => {
    const a = signal(1);
    let calls = 0;
    const c = computed(() => { calls++; return a() * 2; });
    expect(calls).toBe(0);
    expect(c()).toBe(2);
    expect(c()).toBe(2);
    expect(calls).toBe(1);
  });

  test('re-evaluates on dep change and receives previous value as first arg', () => {
    const a = signal(1);
    const seen = [];
    const c = computed(prev => { seen.push(prev); return a() * 2; });
    expect(c()).toBe(2);   // getter(undefined)
    a(3);
    expect(c()).toBe(6);   // getter(2) — previous computed value
    expect(seen).toEqual([undefined, 2]);
  });

  test('computed feeds effects', () => {
    const a = signal(1), b = signal(2);
    const sum = computed(() => a() + b());
    let last;
    effect(() => { last = sum(); });
    expect(last).toBe(3);
    batch(() => { a(10); b(20); });
    expect(last).toBe(30);
  });
});

describe('effect', () => {
  test('returned function is cleanup: runs before each re-run and on dispose', () => {
    const s = signal(0);
    const log = [];
    const stop = effect(() => {
      const v = s();
      log.push(`run:${v}`);
      return () => log.push(`cleanup:${v}`);
    });
    s(1);
    s(2);
    stop(); // dispose also runs the pending cleanup
    expect(log).toEqual(['run:0', 'cleanup:0', 'run:1', 'cleanup:1', 'run:2', 'cleanup:2']);
  });

  test('errors are reported via onError and the effect is disposed', () => {
    const errors = [];
    onError((err, where) => errors.push([err.message, typeof where]));
    const s = signal(0);
    let runs = 0;
    effect(() => { s(); runs++; throw new Error('boom'); });
    expect(runs).toBe(1);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0][0]).toBe('boom');
    s(1); // disposed after error — no further runs
    expect(runs).toBe(1);
  });
});

describe('batch', () => {
  test('groups writes: effect flushes once after fn completes; returns fn result', () => {
    const a = signal(0), b = signal(0);
    let runs = 0;
    effect(() => { a(); b(); runs++; });
    expect(runs).toBe(1);
    const out = batch(() => { a(1); b(1); return 'done'; });
    expect(out).toBe('done');
    expect(runs).toBe(2); // one flush, not two
  });

  test('nested batches flush only at the outermost level', () => {
    const s = signal(0);
    let runs = 0;
    effect(() => { s(); runs++; });
    batch(() => {
      s(1);
      batch(() => { s(2); });
      expect(runs).toBe(1); // still inside outer batch
    });
    expect(runs).toBe(2);
  });
});

describe('watch', () => {
  test('cb(value, old); skipped on first run unless immediate; stopper works', () => {
    const s = signal('a');
    const calls = [];
    const stop = watch(s, (v, old) => calls.push([v, old]));
    expect(calls).toEqual([]); // first run skipped by default
    s('b');
    s('c');
    stop();
    s('d');
    expect(calls).toEqual([['b', 'a'], ['c', 'b']]);
  });

  test('immediate fires on setup', () => {
    const s = signal(1);
    const calls = [];
    watch(s, (v, old) => calls.push([v, old]), { immediate: true });
    expect(calls).toEqual([[1, undefined]]);
  });

  test('cb is untracked: writing the source inside cb does not cascade', () => {
    const s = signal(0);
    const calls = [];
    watch(s, v => { calls.push(v); if (v < 3) s(v + 1); });
    s(1); // first run skipped by design; this write triggers cb once
    expect(calls).toEqual([1]); // internal writes don't re-trigger synchronously (no loop)
    expect(s()).toBe(2);        // ...but they do apply to the signal
    s(10);                      // external writes fire normally
    expect(calls).toEqual([1, 10]);
  });
});

describe('untrack', () => {
  test('reads inside untrack create no dependency', () => {
    const tracked = signal(0), hidden = signal(0);
    let runs = 0;
    effect(() => { tracked(); untrack(() => hidden()); runs++; });
    expect(runs).toBe(1);
    hidden(99); // not a dep — no re-run
    expect(runs).toBe(1);
    tracked(1);
    expect(runs).toBe(2);
  });
});

describe('local', () => {
  test('persists to localStorage as JSON and restores on next creation', () => {
    const key = `test-local-${Date.now()}`;
    const s = local(key, 'initial');
    expect(s()).toBe('initial');
    s('saved');
    expect(JSON.parse(globalThis.localStorage.getItem(key))).toBe('saved');
    const restored = local(key, 'fallback');
    expect(restored()).toBe('saved');
  });

  test('is reactive like a signal', () => {
    const key = `test-local-reactive-${Date.now()}`;
    const s = local(key, 0);
    let last;
    effect(() => { last = s(); });
    s(7);
    expect(last).toBe(7);
  });

  test('writing inside an effect does not track the local signal or clobber values', () => {
    const key = `test-local-effect-${Date.now()}`;
    const s = local(key, 0);
    const source = signal(1);
    let runs = 0;
    effect(() => { runs++; s(source()); });
    expect(s()).toBe(1);
    expect(runs).toBe(1);

    s(99);
    expect(s()).toBe(99);
    expect(runs).toBe(1); // writing local does not re-run the effect

    source(2);
    expect(s()).toBe(2);
    expect(runs).toBe(2);
  });
});

describe('effectScope', () => {
  test('disposer stops everything created inside', () => {
    const s = signal(0);
    let runs = 0;
    const scope = effectScope(() => {
      effect(() => { s(); runs++; });
    });
    expect(runs).toBe(1);
    s(1);
    expect(runs).toBe(2);
    scope();
    s(2);
    expect(runs).toBe(2); // stopped
  });

  test('throwing inside disposes child effects and rethrows', () => {
    const s = signal(0);
    let runs = 0;
    expect(() => effectScope(() => {
      effect(() => { s(); runs++; });
      throw new Error('scope-boom');
    })).toThrow('scope-boom');
    expect(runs).toBe(1);
    s(1);
    expect(runs).toBe(1); // child effect disposed despite the throw
  });
});
