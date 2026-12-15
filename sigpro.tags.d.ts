import type { Props, Child } from './sigpro';

/**
 * SigPro — tag helper types (v2.1.x)
 *
 * Mirrors `src/sigpro.tags.js`. Source of truth is the JS: when an export
 * changes there, change it here too.
 *
 * Module map (see package.json "exports"):
 *   'sigpro/tags' → src/sigpro.tags.js  global tag helpers (div(), button(), …)
 *
 * Importing 'sigpro/tags' auto-registers the helpers on window — a bare
 * `import 'sigpro/tags';` is all an app needs. exposeTags() stays exported
 * for custom targets (isolated test scopes, SSR).
 */

/** Tag helper installed on `target` (default `window`) by importing 'sigpro/tags'. */
export type TagHelper = (props?: Props | Child | null, ...children: Child[]) => Element;

/** Registers all standard HTML tag names as globals on `target` (default `window`). Already called automatically on import; only needed for a custom target. */
export function exposeTags(target?: any): void;

// ============================================================================
// Global augmentation — tag helpers exist on window after importing 'sigpro/tags'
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
    pattern: TagHelper; filter: TagHelper; stop: TagHelper; animate: TagHelper;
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
