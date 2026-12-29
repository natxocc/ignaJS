/* ==========================================================================
   Build the publishable package into dist/:
   - compiled ESM JS per module (tsc keeps the flat module tree intact so
     ignajs/router and ignajs/tags share the same core instance)
   - .d.ts declarations generated from source
   Run via `bun run build` (also triggered automatically by npm publish).
   ========================================================================== */

import { rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });

const tsc = Bun.spawn(["bun", "x", "tsc", "-p", "tsconfig.build.json"], {
  stdout: "inherit",
  stderr: "inherit",
});
if ((await tsc.exited) !== 0) process.exit(1);

console.log("build OK → dist/");
