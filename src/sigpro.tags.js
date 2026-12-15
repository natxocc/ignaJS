/* ============================================================================
 * sigpro.tags.js — global tag helpers (entry 'sigpro/tags')
 * Importing this module installs a wrapper function per standard HTML and SVG
 * tag (div(), button(), svg(), path(), …) on window, so apps can write
 * declarative syntax instead of h('div', ...). Opt-in sugar over h(): the
 * helpers are plain functions, every node keeps sigpro's cleanup semantics.
 * SVG tags are namespaced automatically by h() (same detection list as core).
 *
 *   import 'sigpro/tags';        // that's it — div(), button(), svg(), … exist
 *
 * exposeTags() is also exported for custom targets (isolated test scopes,
 * SSR); calling it again with a different target is safe and idempotent.
 * ========================================================================== */

import { h } from './sigpro.js';

const htmlTags = "a abbr article aside audio b blockquote br button canvas caption cite code col colgroup datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr i iframe img input ins kbd label legend li main mark meter nav object ol optgroup option output p picture pre progress section select slot small source span strong sub summary sup table tbody td template textarea tfoot th thead time tr u ul video";

// Mirrors the SVG_TAGS detection list in sigpro.js, minus `title` — window.title
// is the page title (document.title); overwriting it would break that contract.
// The SVG <title> element gets a dedicated helper instead: svgTitle().
const svgTags = "svg path circle rect line polyline polygon g defs text textPath tspan use symbol image marker ellipse foreignObject clipPath mask linearGradient radialGradient pattern filter stop animate animateMotion animateTransform view desc metadata switch feGaussianBlur feOffset feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feFlood feFuncA feFuncB feFuncG feFuncR feImage feMerge feMergeNode feMorphology fePointLight feSpecularLighting feSpotLight feTile feTurbulence";

export const exposeTags = (target = typeof window !== 'undefined' ? window : null) => {
  if (!target) return;
  for (const tag of htmlTags.split(' ').concat(svgTags.split(' '))) {
    target[tag] = (props, ...children) => h(tag, props, ...children);
  }
  // SVG <title> (accessible name + tooltip): no same-name helper because
  // window.title is the page title. h() always namespaces 'title' as SVG,
  // so svgTitle() is unambiguous.
  target.svgTitle = (props, ...children) => h('title', props, ...children);
};

// Auto-register on import: `import 'sigpro/tags';` is all an app needs.
exposeTags();
