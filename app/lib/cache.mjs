/**
 * Tiny TTL cache with in-flight de-duplication.
 * CoinGecko's public API is rate limited (~30 calls/min), so every upstream
 * request goes through here.
 */
const store = new Map();
const inflight = new Map();

export async function cached(key, ttlMs, fn) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires > now) return hit.value;
  if (inflight.has(key)) return inflight.get(key);

  const promise = Promise.resolve()
    .then(fn)
    .then((value) => {
      store.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    })
    .finally(() => inflight.delete(key));

  inflight.set(key, promise);
  return promise;
}

export function clearCache() {
  store.clear();
}
