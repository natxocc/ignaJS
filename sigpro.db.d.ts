/**
 * SigPro — HTTP fetch helper types (v2.1.x)
 *
 * Mirrors `src/sigpro.db.js`. Source of truth is the JS: when an export
 * changes there, change it here too.
 *
 * Module map (see package.json "exports"):
 *   'sigpro/db' → src/sigpro.db.js  fetch helper (GET/POST, JSON/multipart/binary)
 */

/** Error thrown on non-2xx responses, augmented with `status` and `statusText`. */
export interface DbError extends Error {
  status: number;
  statusText: string;
}

/**
 * Fetch helper. GET when `data` is null/undefined, POST otherwise. Calls
 * `loading(true/false)` around the request (finally). Pass an AbortSignal to cancel.
 *
 * `data` encoding: plain object/array/primitive → JSON; FormData → multipart;
 * Blob/File → binary; URLSearchParams → urlencoded. Response parsed as JSON;
 * 204/205 resolve to `null`.
 */
export function db<T = any>(
  url: string,
  data?: any | null,
  loading?: ((loading: boolean) => void) | null,
  abortSignal?: AbortSignal | null
): Promise<T>;
