/**
 * Starts the docs server and a public Cloudflare quick tunnel together, so
 * `bun run tunnel` always has something to forward to (a bare tunnel with no
 * local server on 4174 answers visitors with Bad Gateway). Ctrl+C stops both.
 *
 * The trycloudflare.com subdomain is random on every start: Cloudflare quick
 * tunnels cannot be named without an account and a domain/zone of your own.
 */

// Build the static docs once up front so the tunnel never serves stale output.
const build = Bun.spawnSync(["bun", "run", "docs:build"], { stdout: "inherit", stderr: "inherit" });
if (build.exitCode !== 0) process.exit(build.exitCode ?? 1);

const docs = Bun.spawn(["bun", "x", "serve", "docs", "-l", "4174"], {
  stdout: "inherit",
  stderr: "inherit",
});

const tunnel = Bun.spawn(["bunx", "cloudflared", "tunnel", "--url", "http://localhost:4174"], {
  stdout: "inherit",
  stderr: "inherit",
});

let closing = false;
function shutdown(code = 0): void {
  if (closing) return;
  closing = true;
  try {
    tunnel.kill();
  } catch {}
  try {
    docs.kill();
  } catch {}
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

// If the tunnel drops, stop everything so the user notices instead of serving
// a dead URL. If only the docs server exits (e.g. port already in use by
// another instance), keep the tunnel alive — something is still listening.
tunnel.exited.then((code) => shutdown(code ?? 0));
docs.exited.then(() => {
  if (!closing) console.warn("docs server exited — keeping tunnel alive");
});