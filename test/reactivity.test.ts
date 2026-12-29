// Reactivity core: signal / computed / effect / untrack / effectScope.
import './helpers/dom.ts'; // must precede ignajs import (DOC captured at evaluation)
import { describe, test, expect } from 'bun:test';
import {
  signal, computed, effect, untrack, effectScope,
} from '../src/ignajs.ts';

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
    a(10);
    expect(last).toBe(12);
    b(20);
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

  test('errors are logged and the effect is disposed', () => {
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...args: unknown[]) => { errors.push(args); };
    try {
      const s = signal(0);
      let runs = 0;
      effect(() => { s(); runs++; throw new Error('boom'); });
      expect(runs).toBe(1);
      expect(String(errors[0]?.[2])).toContain('boom');
      s(1); // disposed after error — no further runs
      expect(runs).toBe(1);
    } finally {
      console.error = orig;
    }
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
