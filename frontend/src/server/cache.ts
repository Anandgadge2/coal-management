interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 500;

const g = globalThis as typeof globalThis & {
  __coalFlowServerCache?: Map<string, CacheEntry<unknown>>;
  __coalFlowInflightCache?: Map<string, Promise<unknown>>;
};

function store(): Map<string, CacheEntry<unknown>> {
  if (!g.__coalFlowServerCache) {
    g.__coalFlowServerCache = new Map();
  }
  return g.__coalFlowServerCache;
}

function inflight(): Map<string, Promise<unknown>> {
  if (!g.__coalFlowInflightCache) {
    g.__coalFlowInflightCache = new Map();
  }
  return g.__coalFlowInflightCache;
}

function pruneIfNeeded(map: Map<string, CacheEntry<unknown>>, now: number): void {
  if (map.size < MAX_CACHE_ENTRIES) return;
  for (const [k, entry] of map.entries()) {
    if (entry.expiresAt <= now) {
      map.delete(k);
    }
  }
  // If still full, evict oldest inserted keys (Map preserves insertion order)
  while (map.size >= MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

/**
 * In-memory TTL cache with singleflight request deduplication so concurrent
 * cache misses coalesce into a single PostgreSQL query.
 */
export async function getOrSetCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const map = store();
  const now = Date.now();
  const hit = map.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  const pendingMap = inflight();
  const existing = pendingMap.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = loader()
    .then((value) => {
      pruneIfNeeded(map, Date.now());
      map.set(key, { value, expiresAt: Date.now() + ttlMs });
      return value;
    })
    .finally(() => {
      pendingMap.delete(key);
    });

  pendingMap.set(key, promise);
  return promise;
}

export function invalidateCachePrefix(prefix: string): void {
  const map = store();
  for (const key of map.keys()) {
    if (key.startsWith(prefix)) {
      map.delete(key);
    }
  }
  const pendingMap = inflight();
  for (const key of pendingMap.keys()) {
    if (key.startsWith(prefix)) {
      pendingMap.delete(key);
    }
  }
}
