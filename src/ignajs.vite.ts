/* ============================================================================
 * ignajs.vite.ts — development-only Vite plugin for ignaJS HMR
 *
 * It wraps top-level PascalCase component functions in stable hot proxies and
 * registers a per-module HMR accept handler. Production builds are untouched:
 * the plugin uses `apply: 'serve'`.
 * ========================================================================== */

import type { Plugin } from 'vite';

export interface IgnajsViteOptions {
  /** Extra files to transform (in addition to default JS/TS sources). */
  include?: RegExp | ((id: string) => boolean);
  /** Files to skip. */
  exclude?: RegExp | ((id: string) => boolean);
}

interface Edit {
  start: number;
  end: number;
  text: string;
}

const SOURCE_RE = /\.(?:[cm]?[jt]sx?)$/;
const RUNTIME_IMPORT = 'import { __hot as __ignajsHmrHot, __update as __ignajsHmrUpdate } from "ignajs/hmr";\n';

function matchesRule(rule: RegExp | ((id: string) => boolean) | undefined, id: string): boolean {
  if (!rule) return false;
  return typeof rule === 'function' ? rule(id) : rule.test(id);
}

function shouldTransform(id: string, options: IgnajsViteOptions): boolean {
  if (!id || id.startsWith('\0')) return false;
  if (!SOURCE_RE.test(id)) return false;
  if (id.includes('/node_modules/')) return false;
  if (id.includes('/.vite/') || id.includes('/@vite/')) return false;
  if (/\/ignaJS\/dist\/(?:ignajs|ignajs\.hmr|ignajs\.vite)\.js$/.test(id)) return false;
  if (/\/dare\/dist\//.test(id) || /\/ignaUI\/dist\//.test(id)) return false;
  if (options.exclude && matchesRule(options.exclude, id)) return false;
  if (options.include) return matchesRule(options.include, id);
  return true;
}

function skipWhitespace(text: string, index: number): number {
  let i = index;
  while (i < text.length && /\s/.test(text[i]!)) i++;
  return i;
}

/** True when the text right after `=` starts with a function expression or arrow. */
function isFunctionInitializer(rest: string): boolean {
  let i = skipWhitespace(rest, 0);
  if (rest.startsWith('async', i) && /\s/.test(rest[i + 5] ?? '')) {
    i = skipWhitespace(rest, i + 5);
  }
  if (/^function\b/.test(rest.slice(i))) return true;
  // Bare arrow parameter: `props => ...`
  if (/^[A-Za-z_$][\w$]*\s*=>/.test(rest.slice(i))) return true;
  if (rest[i] !== '(') return false;

  // Find the `)` matching this opening `(` so an IIFE like
  // `(() => { ... })()` is not mistaken for an arrow component.
  let depth = 0;
  let quote: string | null = null;
  let escaped = false;
  let end = -1;
  for (let j = i; j < rest.length; j++) {
    const ch = rest[j]!;
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) {
        end = j;
        break;
      }
    }
  }
  if (end === -1) return false;

  let k = skipWhitespace(rest, end + 1);
  if (rest.startsWith('=>', k)) return true;
  if (rest[k] !== ':') return false;

  // Optional TypeScript return type: `(props): JSX.Element => ...`
  let nested = 0;
  for (k++; k < rest.length; k++) {
    if (rest.startsWith('=>', k)) return true;
    const ch = rest[k]!;
    if (ch === '(' || ch === '{' || ch === '[' || ch === '<') nested++;
    else if (ch === ')' || ch === '}' || ch === ']' || ch === '>') {
      if (nested === 0) return false;
      nested--;
    } else if ((ch === ';' || ch === '\n') && nested === 0) {
      return false;
    }
  }
  return false;
}

/**
 * Finds top-level PascalCase function declarations / arrow consts and returns
 * the source edits needed to make arrow consts reassignable.
 */
function scanComponents(code: string): { names: string[]; edits: Edit[] } {
  const names: string[] = [];
  const seen = new Set<string>();
  const edits: Edit[] = [];

  let depth = 0;
  let lineStart = 0;
  let i = 0;
  let quote: string | null = null;
  let inLineComment = false;
  let inBlockComment = false;
  let inTemplate = false;

  const handleLine = (end: number): void => {
    if (depth !== 0 || quote || inLineComment || inBlockComment || inTemplate) return;
    const line = code.slice(lineStart, end);
    if (!line.trim()) return;

    const fnMatch = /^(\s*(?:export\s+)?)(?:default\s+)?(?:async\s+)?function\s+([A-Z][A-Za-z0-9_$]*)\s*[<(]/.exec(line);
    if (fnMatch && !/^\s*(?:export\s+)?default\s+/.test(line)) {
      const name = fnMatch[2];
      if (!seen.has(name)) { seen.add(name); names.push(name); }
      return;
    }

    const constMatch = /^(\s*(?:export\s+)?)const\s+([A-Z][A-Za-z0-9_$]*)\s*(?::[^=]+)?=\s*/.exec(line);
    if (!constMatch) return;
    const afterEq = code.slice(lineStart + constMatch[0].length, lineStart + constMatch[0].length + 500);
    if (!isFunctionInitializer(afterEq)) return;
    const name = constMatch[2];
    if (!seen.has(name)) { seen.add(name); names.push(name); }
    const constStart = lineStart + constMatch[1].length;
    edits.push({ start: constStart, end: constStart + 5, text: 'let' });
  };

  while (i < code.length) {
    if (inLineComment) {
      if (code[i] === '\n') { inLineComment = false; lineStart = i + 1; }
      i++;
      continue;
    }
    if (inBlockComment) {
      if (code[i] === '*' && code[i + 1] === '/') { inBlockComment = false; i += 2; continue; }
      if (code[i] === '\n') lineStart = i + 1;
      i++;
      continue;
    }
    if (quote) {
      const ch = code[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (inTemplate) {
      const ch = code[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') inTemplate = false;
      i++;
      continue;
    }

    if (i === lineStart) handleLine(code.indexOf('\n', i) === -1 ? code.length : code.indexOf('\n', i));

    const ch = code[i];
    if (ch === '/' && code[i + 1] === '/') { inLineComment = true; i += 2; continue; }
    if (ch === '/' && code[i + 1] === '*') { inBlockComment = true; i += 2; continue; }
    if (ch === '"' || ch === "'") { quote = ch; i++; continue; }
    if (ch === '`') { inTemplate = true; i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === '\n') lineStart = i + 1;
    i++;
  }

  // Also process the final line if it has no trailing newline (handled by
  // handleLine only when i === lineStart; last line start was reached during
  // the scan, so it's covered as long as the line has content).
  return { names, edits };
}

function transformModule(code: string, id: string, options: IgnajsViteOptions): string | null {
  if (!shouldTransform(id, options)) return null;
  const { names, edits } = scanComponents(code);
  if (names.length === 0) return null;

  let out = code;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }

  const registrations = names
    .map((name) => `${name} = __ignajsHmrHot(import.meta.url, ${JSON.stringify(name)}, ${name});`)
    .join('\n');

  const accept = `
if (import.meta.hot) {
  import.meta.hot.accept(() => { __ignajsHmrUpdate(import.meta.url); });
}
`;

  return `${RUNTIME_IMPORT}${out}\n${registrations}\n${accept}`;
}

export default function ignajs(options: IgnajsViteOptions = {}): Plugin {
  return {
    name: 'ignajs:hmr',
    apply: 'serve',
    enforce: 'post',
    transform(code: string, id: string) {
      const next = transformModule(code, id, options);
      if (next == null) return null;
      return { code: next, map: null };
    },
  };
}

export type { Plugin };
