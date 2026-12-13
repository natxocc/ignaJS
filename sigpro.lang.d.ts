import type { Signal } from './sigpro';

/**
 * SigPro — i18n types (v2.1.x)
 *
 * Mirrors `src/sigpro.lang.js`. Source of truth is the JS: when an export
 * changes there, change it here too.
 *
 * Module map (see package.json "exports"):
 *   'sigpro/lang' → src/sigpro.lang.js  minimal reactive i18n layer
 */

/** Active locale signal (default `'en'`). */
export const currentLocale: Signal<string>;

/** Registers translations for one or more locales. @example addLang({ en: { hello: "Hello" }, es: { hello: "Hola" } }) */
export function addLang(obj: Record<string, Record<string, string>>): void;

/** Sets the active locale — no-op if that locale has no registered translations. */
export function setLocale(locale: string): void;

/** Reactive translation getter: `t('key')` returns a signal-like read function; falls back to the key itself. */
export function t(key: string): () => string;