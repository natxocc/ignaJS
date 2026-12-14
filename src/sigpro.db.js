/* ============================================================================
 * sigpro.db.js — HTTP fetch helper (entry 'sigpro/db')
 * db() covers the common cases: GET/POST, JSON / FormData / Blob / File /
 * URLSearchParams bodies, loading callback and AbortSignal. Not a full HTTP
 * client — just enough for 90% of app requests in one call. Standalone: it
 * does not depend on the reactive core, so apps that only need fetching can
 * import just this entry.
 * ========================================================================== */

export const db = async (url, data = null, loading = null, abortSignal = null) => {
  if (loading) loading(true);
  try {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    const isBlob = typeof Blob !== 'undefined' && data instanceof Blob;
    const isParams = typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams;
    const raw = isFormData || isBlob || isParams;

    const res = await fetch(url, {
      method: data != null ? 'POST' : 'GET',
      headers: raw ? undefined : { 'Content-Type': 'application/json' },
      body: data == null ? undefined : raw ? data : JSON.stringify(data),
      credentials: 'include',
      signal: abortSignal,
    });

    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, statusText: res.statusText });
    if (res.status === 204 || res.status === 205) return null;
    return await res.json();
  } finally {
    if (loading) loading(false);
  }
};
