/* ============================================================================
 * sigpro.vite.ts — file-based routing Vite plugin (entry 'sigpro/vite')
 * Exports: sigproRouter(). Generates the virtual module 'virtual:sigpro-routes'
 * from a pages directory ([param].js → :param, [...rest].js → *, files starting
 * with '_' and *.store.* excluded) and wires HMR for page edits.
 * ========================================================================== */

import fs from "fs";
import path from "path";

/**
 * File-based routes Vite plugin (returns a Vite plugin object). Scans
 * `pagesDir` (default `src/pages`) for .js/.jsx/.ts/.tsx files, skipping names
 * starting with `_` and any file containing `.store.`. Generates the virtual
 * module `virtual:sigpro-routes` exporting `routes`; `[param].js` becomes
 * `:param`, `[...rest].js` becomes `*`, and a catch-all 404 route is appended.
 * Page files also get HMR wiring (full-reload on add/unlink, hot-swap of the
 * active page in dev).
 */
export function sigproRouter({ pagesDir = "src/pages" }: { pagesDir?: string } = {}): any {
  const virtualModuleId = "virtual:sigpro-routes";
  const resolvedVirtualModuleId = "\0" + virtualModuleId;

  const root = process.cwd();
  const pagesRoot = path.resolve(root, pagesDir);
  const pagesRootPosix = pagesRoot.split(path.sep).join("/");

  const isPage = (f: string) =>
    /\.(js|jsx|ts|tsx)$/.test(f) &&
    !path.basename(f).startsWith("_") &&
    !f.includes(".store.");

  const getFiles = (dir: string): string[] => {
    if (!fs.existsSync(dir)) return [];
    return (fs
      .readdirSync(dir, { recursive: true }) as string[])
      .filter(isPage)
      .map((file) => path.resolve(dir, file));
  };

  // Replace [content] groups in a route path using linear scans instead of the
  // regexes /\[\.\.\.([^\]]+)\]/g and /\[([^\]]+)\]/g: those backtrack
  // quadratically on paths with many unclosed "[" (CodeQL js/polynomial-redos).
  // Semantics mirror the old regexes exactly: a group only matches when it has
  // at least one non-"]" character between the brackets.
  const replaceGroups = (s: string, open: string, to: (inner: string) => string) => {
    let out = "", i = 0, from = 0; // i = consumed prefix; from = next search pos
    while (from < s.length) {
      const at = s.indexOf(open, from);
      if (at === -1) break;
      const end = s.indexOf("]", at + open.length);
      if (end > at + open.length) {        // one or more chars inside → group
        out += s.slice(i, at) + to(s.slice(at + open.length, end));
        i = from = end + 1;
      } else from = at + 1;                 // empty/unclosed: retry, consume nothing
    }
    return out + s.slice(i);
  };

  const pathToUrl = (dir: string, filePath: string): string => {
    const relative = path
      .relative(dir, filePath)
      .replace(/\\/g, "/")
      .replace(/\.(js|jsx|ts|tsx)$/, "")
      .replace(/\/index$/, "")
      .replace(/^index$/, "");
    let url = ("/" + relative).replace(/\/+/g, "/");
    url = replaceGroups(url, "[...", () => "*"); // [...rest] → *
    url = replaceGroups(url, "[", c => ":" + c); // [param]  → :param
    return url.replace(/\/$/, "") || "/";
  };

  const sortRoutes = (dir: string, files: string[]) =>
    files.slice().sort((a, b) => {
      const ua = pathToUrl(dir, a), ub = pathToUrl(dir, b);
      const wa = ua.includes(":") || ua.includes("*");
      const wb = ub.includes(":") || ub.includes("*");
      if (wa !== wb) return wa ? 1 : -1;
      return ub.length - ua.length;
    });

  const generateModule = () => {
    const dir = pagesRoot;
    const files = sortRoutes(dir, getFiles(dir));

    let imports = "";
    let routes = "";

    files.forEach((fullPath, i) => {
      const url = pathToUrl(dir, fullPath);
      const importPath = "/" + path.relative(root, fullPath).replace(/\\/g, "/");
      const name = `Page${i}`;
      imports += `import ${name} from '${importPath}';\n`;
      routes += `  { path: '${url}', component: ${name} },\n`;
    });

    routes += `  { path: '*', component: () => { const d = document.createElement('div'); d.className = 'not-found'; d.textContent = '404 - Not Found'; return d; } },\n`;

    return `${imports}\nexport const routes = [\n${routes}];`;
  };

  return {
    name: "sigpro-router",
    resolveId(id: string) {
      if (id === virtualModuleId) return resolvedVirtualModuleId;
    },
    load(id: string) {
      if (id !== resolvedVirtualModuleId) return;
      return generateModule();
    },
    transform(code: string, id: string) {
      const clean = id.split("?")[0];
      const cleanPosix = clean.split(path.sep).join("/");

      if (!cleanPosix.startsWith(pagesRootPosix + "/")) return;
      if (!isPage(cleanPosix)) return;

      const url = pathToUrl(pagesRoot, clean);

      const hmr = `
;
if (import.meta.hot) {
  import.meta.hot.accept((newMod) => {
    if (newMod && typeof window !== 'undefined' && window.__sigpro_hmr_page__) {
      Promise.resolve().then(() => {
        window.__sigpro_hmr_page__(${JSON.stringify(url)}, newMod.default ?? newMod);
      });
    }
  });
}
`;
      return { code: code + hmr, map: null };
    },
    configureServer(server: any) {
      const onChange = (file: string) => {
        const posix = file.split(path.sep).join("/");
        if (!posix.startsWith(pagesRootPosix + "/")) return;
        if (!isPage(posix)) return;
        const vm = server.moduleGraph.getModuleById(resolvedVirtualModuleId);
        if (vm) {
          server.moduleGraph.invalidateModule(vm);
          server.ws.send({ type: "full-reload" });
        }
      };
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}


// ============================================================================
// Usage — vite.config.js
// ============================================================================

/*

import { defineConfig } from "vite";
import { sigproRouter } from "sigpro/vite";

const dev = process.env.NODE_ENV === "development";

export default defineConfig({
  plugins: [sigproRouter({ pagesDir: "src/pages" }), tailwindcss()],
});

*/

// ============================================================================
// Usage — main.js (HMR remount)
// ============================================================================

/*

import { mount } from 'sigpro'
import App from './pages/App.js'

let dispose = mount(App, '#root')

if (import.meta.hot) {
  import.meta.hot.accept('./pages/App.js', (newModule) => {
    dispose?.();
    dispose = mount(newModule.default, '#root');
  });
}

*/
