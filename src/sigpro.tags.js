/* ============================================================================
 * sigpro.tags.js — global tag helpers (entry 'sigpro/tags')
 * exposeTags() installs a wrapper function per standard HTML tag (div(),
 * button(), …) on a target object (default: window), so apps can write
 * declarative syntax instead of h('div', ...). Opt-in sugar over h(): the
 * helpers are plain functions, every node keeps sigpro's cleanup semantics.
 * ========================================================================== */

import { h } from './sigpro.js';

const htmlTags = "a abbr article aside audio b blockquote br button canvas caption cite code col colgroup datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr i iframe img input ins kbd label legend li main mark meter nav object ol optgroup option output p picture pre progress section select slot small source span strong sub summary sup table tbody td template textarea tfoot th thead time tr u ul video";

export const exposeTags = (target = typeof window !== 'undefined' ? window : null) => {
  if (!target) return;
  for (const tag of htmlTags.split(' ')) {
    target[tag] = (props, ...children) => h(tag, props, ...children);
  }
};
