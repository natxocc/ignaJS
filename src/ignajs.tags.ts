/* ============================================================================
 * ignajs.tags.ts — global tag helpers (entry 'ignajs/tags')
 * Importing this module installs a wrapper function per standard HTML and SVG
 * tag (div(), button(), svg(), path(), …) on window, so apps can write
 * declarative syntax instead of h('div', ...). Opt-in sugar over h(): the
 * helpers are plain functions, every node keeps ignajs's cleanup semantics.
 * SVG tags are namespaced automatically by h() (same detection list as core).
 *
 *   import 'ignajs/tags';        // that's it — div(), button(), svg(), … exist
 *
 * exposeTags() is also exported for custom targets (isolated test scopes,
 * SSR); calling it again with a different target is safe and idempotent.
 * ========================================================================== */

import { h } from './ignajs.js';
import type { Props, Child } from './ignajs.js';

/** Tag helper installed on `target` (default `window`) by importing 'ignajs/tags'. */
export type TagHelper = (props?: Props | Child | null, ...children: Child[]) => Element;

const htmlTags = "a abbr article aside audio b blockquote br button canvas caption cite code col colgroup datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr i iframe img input ins kbd label legend li main mark meter nav object ol optgroup option output p picture pre progress section select slot small source span strong sub summary sup table tbody td template textarea tfoot th thead time tr u ul video";

// Mirrors the SVG_TAGS detection list in ignajs.ts, minus `title` — window.title
// is the page title (document.title); overwriting it would break that contract.
// The SVG <title> element gets a dedicated helper instead: svgTitle().
const svgTags = "svg path circle rect line polyline polygon g defs text textPath tspan use symbol image marker ellipse foreignObject clipPath mask linearGradient radialGradient pattern filter stop animate animateMotion animateTransform view desc metadata switch feGaussianBlur feOffset feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feFlood feFuncA feFuncB feFuncG feFuncR feImage feMerge feMergeNode feMorphology fePointLight feSpecularLighting feSpotLight feTile feTurbulence";

const isProps = (value: unknown): value is Props =>
  value != null && typeof value === 'object' && !Array.isArray(value) &&
  !(typeof Node !== 'undefined' && value instanceof Node);

/** Registers all standard HTML tag names as globals on `target` (default `window`). Already called automatically on import; only needed for a custom target. */
export const exposeTags = (target: any = typeof window !== 'undefined' ? window : null): void => {
  if (!target) return;
  const make = (tag: string): TagHelper => (props?: Props | Child | null, ...children: Child[]) =>
    isProps(props)
      ? h(tag, props, ...children)
      : h(tag, {}, props as Child, ...children);
  for (const tag of htmlTags.split(' ').concat(svgTags.split(' '))) {
    target[tag] = make(tag);
  }
  // SVG <title> (accessible name + tooltip): no same-name helper because
  // window.title is the page title. h() always namespaces 'title' as SVG,
  // so svgTitle() is unambiguous.
  target.svgTitle = make('title');
};

// Auto-register on import: `import 'ignajs/tags';` is all an app needs.
exposeTags();

// ============================================================================
// Global augmentation — tag helpers exist on window after importing 'ignajs/tags'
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

    // SVG tags — namespaced automatically by h(). There is no `title` helper:
    // window.title is the page title (document.title). Use svgTitle() instead.
    svgTitle: TagHelper;
    svg: TagHelper; path: TagHelper; circle: TagHelper; rect: TagHelper;
    line: TagHelper; polyline: TagHelper; polygon: TagHelper; g: TagHelper;
    defs: TagHelper; text: TagHelper; textPath: TagHelper; tspan: TagHelper;
    use: TagHelper; symbol: TagHelper; image: TagHelper; marker: TagHelper;
    ellipse: TagHelper; foreignObject: TagHelper; clipPath: TagHelper;
    mask: TagHelper; linearGradient: TagHelper; radialGradient: TagHelper;
    pattern: TagHelper; filter: TagHelper;
    // @ts-ignore -- SVG <stop> collides with window.stop; runtime overwrites it
    stop: TagHelper; animate: TagHelper;
    animateMotion: TagHelper; animateTransform: TagHelper; view: TagHelper;
    desc: TagHelper; metadata: TagHelper; switch: TagHelper;
    feGaussianBlur: TagHelper; feOffset: TagHelper; feBlend: TagHelper;
    feColorMatrix: TagHelper; feComponentTransfer: TagHelper;
    feComposite: TagHelper; feConvolveMatrix: TagHelper;
    feDiffuseLighting: TagHelper; feDisplacementMap: TagHelper;
    feDistantLight: TagHelper; feFlood: TagHelper; feFuncA: TagHelper;
    feFuncB: TagHelper; feFuncG: TagHelper; feFuncR: TagHelper;
    feImage: TagHelper; feMerge: TagHelper; feMergeNode: TagHelper;
    feMorphology: TagHelper; fePointLight: TagHelper;
    feSpecularLighting: TagHelper; feSpotLight: TagHelper; feTile: TagHelper;
    feTurbulence: TagHelper;
  }
}
