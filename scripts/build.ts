/* ==========================================================================
   Build the publishable package into dist/:
   - compiled ESM JS per module (tsc keeps the flat module tree intact so
     sigpro/router and sigpro/tags share the same core instance)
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
// declarations so the virtual module is typed whenever sigpro or sigpro/vite is.
await cp("src/sigpro.virtual.d.ts", "dist/sigpro.virtual.d.ts");
const ref = '/// <reference path="./sigpro.virtual.d.ts" />\n';
for (const f of ["dist/sigpro.d.ts", "dist/sigpro.vite.d.ts"]) {
  await writeFile(f, ref + await readFile(f, "utf8"));
}

console.log("build OK → dist/");
