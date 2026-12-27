/* ==========================================================================
   Build the publishable package into dist/:
   - compiled ESM JS per module (tsc keeps the flat module tree intact so
     ignajs/router and ignajs/tags share the same core instance)
   - .d.ts declarations generated from source
   - ambient virtual-module declaration copied alongside
   Run via `bun run build` (also triggered automatically by npm publish).
   ========================================================================== */

import { rm, cp, readFile, writeFile } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });

const tsc = Bun.spawn(["bun", "x", "tsc", "-p", "tsconfig.build.json"], {
  stdout: "inherit",
  stderr: "inherit",
});
if ((await tsc.exited) !== 0) process.exit(1);

// Ambient script declaration (not emitted by tsc); reference it from the entry
// declarations so the virtual module is typed whenever ignajs or ignajs/vite is.
await cp("src/ignajs.virtual.d.ts", "dist/ignajs.virtual.d.ts");
const ref = '/// <reference path="./ignajs.virtual.d.ts" />\n';
for (const f of ["dist/ignajs.d.ts", "dist/ignajs.vite.d.ts"]) {
  await writeFile(f, ref + await readFile(f, "utf8"));
}

console.log("build OK → dist/");
