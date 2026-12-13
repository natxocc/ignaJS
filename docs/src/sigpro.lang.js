/* ============================================================================
 * sigpro.lang.js — minimal reactive i18n (entry 'sigpro/lang')
 * Exports: addLang, setLocale, t, currentLocale. Key → string lookup with
 * reactivity; no ICU, no plural engine. Source of truth for sigpro.lang.d.ts.
 * ========================================================================== */

import { signal } from 'sigpro';

// ============================================================================
// Translations — register dictionaries, switch locale, read keys reactively
// ============================================================================

export const currentLocale = signal('en');

const translations = {};

export const addLang = obj => {
  for (const locale of Object.keys(obj)) {
    translations[locale] ||= {};
    Object.assign(translations[locale], obj[locale]);
  }
};

export const setLocale = locale => {
  if (locale && translations[locale]) currentLocale(locale);
};

export const t = key => () =>
  translations[currentLocale()]?.[key] ?? key;